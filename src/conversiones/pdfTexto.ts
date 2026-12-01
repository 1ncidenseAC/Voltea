import { decompressSync, inflateSync, unzlibSync } from 'fflate';

import { leerBytes } from './archivos';
import { bytesATexto } from './texto';

/**
 * Extraccion de texto de un PDF.
 *
 * No se usa pdfjs-dist: en React Native el worker de pdf.js necesita un
 * entorno de DOM y un canvas que Hermes no tiene. Como el PDF es un archivo
 * comprimido con operadores de flujo, se descomprime con fflate y se buscan
 * los operadores de texto directamente en los flujos.
 *
 * Lo que se pierde: el orden visual de lectura (se conserva el orden de los
 * operadores en el archivo, que suele coincidir con el orden de lectura),
 * las paginas (el texto sale corrido) y el texto que este codificado con
 * fuentes embebidas (se pierde). Para un PDF de texto normal funciona bien;
 * para un PDF escaneado hay que usar OCR, que ya es otra conversacion.
 */

/** Una cadena hexadecimal del PDF solo tiene digitos hexadecimales. */
const HEX = /^[0-9a-fA-F]+$/;

/** Extrae el texto plano de un PDF. */
export async function pdfATexto(uri: string): Promise<string> {
  const bytes = await leerBytes(uri);
  return textoDePdf(bytes);
}

/**
 * Texto plano a partir de los bytes de un PDF.
 *
 * Se expone aparte para poder probarlo sin tocar el sistema de archivos.
 */
export function textoDePdf(bytes: Uint8Array): string {
  const descomprimido = descomprimirFlujos(bytes);
  const partes: string[] = [];

  for (const flujo of descomprimido) {
    partes.push(...textoDeFlujo(flujo));
  }

  return partes.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Descomprime los flujos de un PDF.
 *
 * Se recorre el archivo en crudo buscando los objetos de flujo: cada uno
 * tiene un dictionary `<< /Length N ... >>` seguido de los bytes del flujo,
 * que pueden estar comprimidos con FlateDecode (zlib).
 *
 * El recorrido se hace sobre los BYTES, no sobre el texto decodificado: el
 * contenido comprimido es binario y sus indices en el string decodificado no
 * coinciden con los indices reales del archivo.
 */
function descomprimirFlujos(bytes: Uint8Array): Uint8Array[] {
  const flujos: Uint8Array[] = [];
  const largoArchivo = bytes.length;

  let indice = 0;
  while (indice < largoArchivo) {
    const inicio = buscarBytes(bytes, 'stream', indice);

    // La palabra "stream" tambien aparece dentro de "endstream": se saltea
    // el que sea parte de un cierre, para no tomar el flujo dos veces.
    if (inicio === -1) break;
    if (inicio >= 3 && bytes[inicio - 1] === 0x64 && bytes[inicio - 2] === 0x6e && bytes[inicio - 3] === 0x65) {
      indice = inicio + 'stream'.length;
      continue;
    }

    // El dictionary del objeto esta justo antes de "stream".
    const desdeDictionary = Math.max(0, inicio - 400);
    const dictionary = bytesATexto(bytes.subarray(desdeDictionary, inicio));
    const largo = Number(dictionary.match(/\/Length\s+(\d+)/)?.[1] ?? 0);
    const sinComprimir = !/FlateDecode/.test(dictionary);

    // El contenido arranca despues de "stream" y su salto de linea.
    let cursor = inicio + 'stream'.length;
    if (bytes[cursor] === 0x0d) cursor += 1;
    if (bytes[cursor] === 0x0a) cursor += 1;

    if (largo > 0 && cursor + largo <= largoArchivo) {
      const flujo = bytes.subarray(cursor, cursor + largo);
      if (sinComprimir) {
        flujos.push(flujo);
      } else {
        const inflado = descomprimirFlate(flujo);
        if (inflado) flujos.push(inflado);
      }
      indice = cursor + largo;
    } else {
      indice = cursor;
    }
  }

  return flujos;
}

/** Busca una cadena ASCII dentro de los bytes y devuelve su indice. */
function buscarBytes(
  bytes: Uint8Array,
  needle: string,
  desde: number
): number {
  const objetivo = new TextEncoder().encode(needle);
  const limite = bytes.length - objetivo.length;

  for (let i = desde; i <= limite; i++) {
    let coincide = true;
    for (let j = 0; j < objetivo.length; j++) {
      if (bytes[i + j] !== objetivo[j]) {
        coincide = false;
        break;
      }
    }
    if (coincide) return i;
  }

  return -1;
}

/**
 * Descomprime un flujo FlateDecode.
 *
 * PDF usa zlib (header CMF/FLG) en la practica siempre, pero algunos
 * productores emiten deflate crudo. Se prueban en orden y se devuelve null si
 * ninguno funciona, en cuyo caso ese flujo simplemente se omite.
 */
function descomprimirFlate(flujo: Uint8Array): Uint8Array | null {
  const intentos: Array<() => Uint8Array> = [
    () => unzlibSync(flujo),
    () => inflateSync(flujo),
    () => decompressSync(flujo),
  ];

  for (const intento of intentos) {
    try {
      return intento();
    } catch {
      // Se prueba el siguiente formato.
    }
  }

  return null;
}

/**
 * Texto de un flujo de contenido de PDF.
 *
 * Se buscan los operadores de texto: `(texto) Tj` y `[(a) -1 (b)] TJ`, mas
 * las cadenas hexadecimales `<48656C6C6F> Tj`.
 *
 * El texto va entre parentesis, con escapes de barra invertida.
 */
function textoDeFlujo(flujo: Uint8Array): string[] {
  const contenido = bytesATexto(flujo);
  const lineas: string[] = [];

  const reemplazar = (texto: string): string =>
    texto
      .replace(/\\([nrtbf()\\])/g, (_, caracter: string) => {
        switch (caracter) {
          case 'n':
            return '\n';
          case 'r':
            return '\r';
          case 't':
            return '\t';
          case 'b':
            return '\b';
          case 'f':
            return '\f';
          default:
            return caracter;
        }
      })
      .replace(/\\([0-7]{1,3})/g, (_, octal: string) =>
        String.fromCharCode(parseInt(octal, 8))
      );

  // Operador Tj: (texto) Tj
  const tj = /\(((?:\\.|[^\\()])*)\)\s*Tj/g;
  for (const coincidencia of contenido.matchAll(tj)) {
    const texto = reemplazar(coincidencia[1]);
    if (texto.trim()) lineas.push(texto);
  }

  // Operador TJ: [ (a) -20 (b) ] TJ
  const tjArray = /\[[^\]]*\]\s*TJ/g;
  for (const coincidencia of contenido.matchAll(tjArray)) {
    const partes = [...coincidencia[0].matchAll(/\(((?:\\.|[^\\()])*)\)/g)];
    const texto = partes
      .map((p) => reemplazar(p[1]))
      .join('');
    if (texto.trim()) lineas.push(texto);
  }

  // Cadena hexadecimal: <48656C6C6F> Tj
  const hex = /<([0-9a-fA-F\s]+)>\s*Tj/g;
  for (const coincidencia of contenido.matchAll(hex)) {
    const digitos = coincidencia[1].replace(/\s+/g, '');
    if (digitos.length % 2 !== 0 || !HEX.test(digitos)) continue;

    let texto = '';
    for (let i = 0; i < digitos.length; i += 2) {
      texto += String.fromCharCode(parseInt(digitos.slice(i, i + 2), 16));
    }
    if (texto.trim()) lineas.push(texto);
  }

  return lineas;
}
