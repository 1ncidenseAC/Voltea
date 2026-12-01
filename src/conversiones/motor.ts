import { copiarAlCache, guardarTexto } from './archivos';
import { docxAHtml, docxAMarkdown, docxATexto } from './docx';
import {
  extensionDe,
  nombreSalida,
  type Conversion,
  type FormatoEntrada,
  type FormatoSalida,
} from './formatos';
import { convertirImagen } from './imagen';
import { htmlAPdf } from './pdf';
import { pdfATexto } from './pdfTexto';
import { CSS_DIAPOSITIVA, diapositivasAHtml, pptxADiapositivas } from './pptx';
import { filasACsv, filasAHtml, filasATexto, leerLibro } from './xlsx';

/**
 * Motor de conversion de Voltea.
 *
 * Todo se resuelve en el telefono: ningun archivo del usuario sale del
 * dispositivo. Cada conversor devuelve el uri del archivo generado en el
 * cache, listo para compartir o previsualizar.
 */

export type ResultadoConversion = {
  /** Uri del archivo generado. */
  uri: string;
  /** Nombre final del archivo. */
  nombre: string;
  /** Cantidad de paginas, si el formato lo tiene. */
  paginas?: number;
  /** Avisos de la conversion (por ejemplo, contenido que se perdio). */
  avisos?: string[];
};

/**
 * Ejecuta una conversion.
 *
 * @param uriOrigen Uri del archivo elegido por el usuario.
 * @param nombreOrigen Nombre del archivo, con su extension.
 * @param conversion Que conversion hacer.
 */
export async function convertir(
  uriOrigen: string,
  nombreOrigen: string,
  conversion: Conversion
): Promise<ResultadoConversion> {
  const destino = nombreSalida(nombreOrigen, conversion.hacia);

  if (conversion.hacia === 'pdf') {
    return convertirAPdf(uriOrigen, nombreOrigen, conversion.desde, destino);
  }

  if (conversion.hacia === 'md') {
    if (conversion.desde === 'docx') {
      const markdown = await docxAMarkdown(uriOrigen);
      return {
        uri: await guardarTexto(destino, markdown),
        nombre: destino,
      };
    }
    if (conversion.desde === 'pdf') {
      const texto = await pdfATexto(uriOrigen);
      const markdown = `# ${nombreOrigen.replace(/\.[^.]+$/, '')}\n\n${texto}`;
      return {
        uri: await guardarTexto(destino, markdown),
        nombre: destino,
      };
    }
  }

  if (conversion.hacia === 'txt') {
    const texto = await textoPlano(uriOrigen, conversion.desde);
    return {
      uri: await guardarTexto(destino, texto),
      nombre: destino,
    };
  }

  if (conversion.hacia === 'csv') {
    const libro = await leerLibro(uriOrigen);
    const csv = filasACsv(libro[0]?.filas ?? []);
    return {
      uri: await guardarTexto(destino, csv),
      nombre: destino,
    };
  }

  if (conversion.hacia === 'png' || conversion.hacia === 'jpg' || conversion.hacia === 'webp') {
    const resultado = await convertirImagen(uriOrigen, conversion.hacia, destino);
    return {
      uri: resultado.uri,
      nombre: destino,
    };
  }

  throw new Error(`Conversion no soportada: ${conversion.desde} a ${conversion.hacia}`);
}

/** Conversion hacia PDF, segun el formato de origen. */
async function convertirAPdf(
  uriOrigen: string,
  nombreOrigen: string,
  desde: FormatoEntrada,
  destino: string
): Promise<ResultadoConversion> {
  if (desde === 'docx') {
    const html = await docxAHtml(uriOrigen);
    const { uri, paginas } = await htmlAPdf(html, { titulo: nombreOrigen });
    return {
      uri: await copiarAlCache(uri, destino),
      nombre: destino,
      paginas,
    };
  }

  if (desde === 'xlsx') {
    const libro = await leerLibro(uriOrigen);
    const cuerpo = libro
      .map((hoja) => `<h1>${hoja.nombre}</h1>${filasAHtml(hoja.filas)}`)
      .join('');
    const { uri, paginas } = await htmlAPdf(cuerpo, {
      titulo: nombreOrigen,
      orientacion: 'landscape',
      cssExtra: 'body { font-size: 9pt; }',
    });
    return {
      uri: await copiarAlCache(uri, destino),
      nombre: destino,
      paginas,
    };
  }

  if (desde === 'pptx') {
    const diapositivas = await pptxADiapositivas(uriOrigen);
    const { uri, paginas } = await htmlAPdf(diapositivasAHtml(diapositivas), {
      titulo: nombreOrigen,
      orientacion: 'landscape',
      cssExtra: CSS_DIAPOSITIVA,
    });
    return {
      uri: await copiarAlCache(uri, destino),
      nombre: destino,
      paginas,
    };
  }

  throw new Error(`No se puede convertir ${desde} a PDF`);
}

/** Texto plano, segun el formato de origen. */
async function textoPlano(
  uriOrigen: string,
  desde: FormatoEntrada
): Promise<string> {
  if (desde === 'docx') return docxATexto(uriOrigen);
  if (desde === 'pdf') return pdfATexto(uriOrigen);
  if (desde === 'xlsx') {
    const libro = await leerLibro(uriOrigen);
    return libro
      .map((hoja) => `${hoja.nombre}\n${filasATexto(hoja.filas)}`)
      .join('\n\n');
  }
  throw new Error(`No se puede extraer texto de ${desde}`);
}

/** Extension final, expuesta para la UI. */
export { extensionDe };
