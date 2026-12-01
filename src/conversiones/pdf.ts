import * as Print from 'expo-print';

import { escapar } from './texto';

/**
 * Plantilla HTML para los PDF que genera Voltea.
 *
 * expo-print renderiza el HTML en un WebView y lo imprime como PDF. El
 * resultado depende por completo del CSS que se le pase, asi que aca se
 * define una hoja de estilos de impression sobria: A4, margenes de 20mm,
 * tipografia del sistema y saltos de pagina controlados.
 *
 * Nota: en Android los margenes salen del bloque `@page`; en iOS se pasan
 * por la opcion `margins` de printToFileAsync (ver imprimirPdf).
 */

export type OpcionesHtml = {
  /** Titulo que aparece en los metadatos y en la pestana del visor. */
  titulo: string;
  /** CSS extra para el documento concreto. */
  cssExtra?: string;
  /** Orientacion de la pagina. */
  orientacion?: 'portrait' | 'landscape';
};

const BASE_CSS = `
  @page {
    size: A4 portrait;
    margin: 20mm;
  }

  html, body {
    margin: 0;
    padding: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 11pt;
    line-height: 1.5;
    color: #111;
    background: #fff;
  }

  h1 { font-size: 18pt; margin: 0 0 10pt; }
  h2 { font-size: 14pt; margin: 16pt 0 6pt; }
  h3 { font-size: 12pt; margin: 12pt 0 4pt; }

  p { margin: 0 0 8pt; }

  ul, ol { margin: 0 0 8pt; padding-left: 20pt; }

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 0 0 10pt;
    font-size: 9.5pt;
  }

  th, td {
    border: 1px solid #999;
    padding: 4pt 6pt;
    text-align: left;
    vertical-align: top;
  }

  th { background: #f0f0f0; font-weight: 600; }

  /* Una tabla larga no debe cortarse a la mitad entre dos paginas. */
  tr { break-inside: avoid; page-break-inside: avoid; }

  /* Un encabezado no deberia quedar solo al pie de una pagina. */
  h1, h2, h3 { break-after: avoid; page-break-after: avoid; }

  img { max-width: 100%; height: auto; }

  pre {
    white-space: pre-wrap;
    word-wrap: break-word;
    font-family: ui-monospace, Menlo, Consolas, monospace;
    font-size: 9pt;
  }

  code {
    font-family: ui-monospace, Menlo, Consolas, monospace;
    font-size: 9.5pt;
  }

  blockquote {
    margin: 0 0 8pt;
    padding-left: 10pt;
    border-left: 3px solid #ddd;
    color: #444;
  }
`;

/** Envuelve contenido en una pagina HTML completa. */
export function paginaHtml(contenido: string, opciones: OpcionesHtml): string {
  const orientacion =
    opciones.orientacion === 'landscape' ? 'landscape' : 'portrait';
  const cssExtra = opciones.cssExtra ?? '';

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapar(opciones.titulo)}</title>
<style>
${BASE_CSS}
@page { size: A4 ${orientacion}; }
${cssExtra}
</style>
</head>
<body>
${contenido}
</body>
</html>`;
}

/** Escapa texto para insertarlo en HTML. */
export { escapar };

/**
 * Convierte HTML en un PDF y devuelve el uri del archivo en el cache.
 */
export async function htmlAPdf(
  contenido: string,
  opciones: OpcionesHtml
): Promise<{ uri: string; paginas: number }> {
  const html = paginaHtml(contenido, opciones);
  const resultado = await Print.printToFileAsync({
    html,
    width: 595, // A4 a 72 PPI
    height: 842,
  });
  return { uri: resultado.uri, paginas: resultado.numberOfPages };
}
