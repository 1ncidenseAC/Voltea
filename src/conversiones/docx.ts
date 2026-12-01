import mammoth from 'mammoth/mammoth.browser';

import { aArrayBuffer, leerBytes } from './archivos';
import { htmlAMarkdown } from './texto';

/**
 * Conversion de documentos Word (.docx) a HTML, Markdown o texto.
 *
 * mammoth convierte el .docx a HTML semantico: mapea estilos de Word a
 * etiquetas (Heading 1 -> h1, etc.) e ignora el formato exacto (fuente, color,
 * tamano). Se elige el build de navegador porque es el unico que no usa
 * `fs` de Node y funciona dentro de React Native.
 *
 * Lo que se pierde: columnas, saltos de pagina, estilos de fuente y las
 * tablas con celdas combinadas quedan como tablas simples. Es una
 * reconstruccion semantica, no una replica del diseno original.
 */

/** Convierte un .docx a HTML semantico. */
export async function docxAHtml(uri: string): Promise<string> {
  return docxBytesAHtml(await leerBytes(uri));
}

/** Convierte los bytes de un .docx a HTML semantico. */
export async function docxBytesAHtml(bytes: Uint8Array): Promise<string> {
  const resultado = await mammoth.convertToHtml({
    arrayBuffer: aArrayBuffer(bytes),
  });
  return resultado.value;
}

/** Convierte un .docx a texto plano (un parrafo por linea, separados en blanco). */
export async function docxATexto(uri: string): Promise<string> {
  return docxBytesATexto(await leerBytes(uri));
}

/** Convierte los bytes de un .docx a texto plano. */
export async function docxBytesATexto(bytes: Uint8Array): Promise<string> {
  const resultado = await mammoth.extractRawText({
    arrayBuffer: aArrayBuffer(bytes),
  });
  return resultado.value;
}

/**
 * Convierte un .docx a Markdown.
 *
 * Se usa el HTML semantico de mammoth y se transforma a Markdown con una
 * conversion propia y acotada: cubre las etiquetas que mammoth produce
 * (encabezados, parrafos, listas, tablas, emphasis) que es exactamente el
 * subconjunto util para estos documentos.
 */
export async function docxAMarkdown(uri: string): Promise<string> {
  const html = await docxAHtml(uri);
  return htmlAMarkdown(html);
}
