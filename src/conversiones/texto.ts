/**
 * Utilidades de texto puras.
 *
 * Este modulo no importa nada de Expo ni de React Native: son funciones
 * sobre strings y bytes, asi que se pueden probar en Node sin mocks.
 */

/**
 * Escapa los caracteres que tienen significado en HTML.
 */
export function escapar(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Decodifica bytes como Latin-1 (ISO-8859-1): cada byte es un caracter.
 *
 * No se usa `TextDecoder('latin1')` a proposito: Hermes implementa
 * TextDecoder, pero el conjunto de codificaciones que soporta depende de la
 * version (algunas solo aceptan UTF-8 y tiran RangeError con 'latin1').
 * Como el PDF guarda el texto en Latin-1 o UTF-16, y el caso comun de este
 * motor es texto plano, la conversion byte -> caracter se hace a mano.
 *
 * Los bloques se procesan por partes porque `String.fromCharCode` con miles
 * de argumentos revienta la pila.
 */
export function bytesATexto(bytes: Uint8Array): string {
  const TROZO = 4096;
  if (bytes.length <= TROZO) {
    return String.fromCharCode.apply(null, Array.from(bytes));
  }

  let salida = '';
  for (let i = 0; i < bytes.length; i += TROZO) {
    const fin = Math.min(i + TROZO, bytes.length);
    salida += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, fin)));
  }
  return salida;
}

/**
 * Convierte el HTML semantico de mammoth a Markdown.
 *
 * No es un parser de HTML completo: trabaja sobre el subconjunto que
 * mammoth genera, que ya viene normalizado (sin estilos inline ni scripts).
 */
export function htmlAMarkdown(html: string): string {
  const sinEstilos = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '');

  // El formato en linea se convierte primero: si se hiciera despues, el
  // bloque ya habria borrado las etiquetas y el ** nunca apareceria.
  const conMarcas = sinEstilos
    .replace(/<\/?(strong|b)[^>]*>/gi, '**')
    .replace(/<\/?(em|i)[^>]*>/gi, '*')
    .replace(/<\/?code[^>]*>/gi, '`');

  // Solo bloques "hoja": las envoltorias (ul, ol, table, div) se dejan
  // abiertas para que el interior se procese por separado.
  const bloques = conMarcas.replace(
    /<(h[1-6]|p|li|tr|blockquote|pre)[\s\S]*?<\/\1>/gi,
    (bloque) => `\n${transformarBloque(bloque)}\n`
  );

  const lineas = bloques
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .split('\n')
    .map((linea) => linea.trimEnd());

  return unirLineas(lineas)
    .replace(/\n{3,}/g, '\n\n')
    // Los items de lista y las filas de tabla van uno pegado al otro, no
    // separados por una linea en blanco (en Markdown eso es un parrafo).
    .replace(/^((?:- |\| ).*)\n\n(?=(?:- |\| ))/gm, '$1\n')
    .trim();
}

/**
 * Une las lineas del documento.
 *
 * Las tablas de Markdown necesitan una fila separadora (`| --- |`) despues de
 * la fila de encabezado; sin ella, los renderizadores muestran pipes sueltos
 * en vez de una tabla.
 */
function unirLineas(lineas: string[]): string {
  const salida: string[] = [];
  let enTabla = false;

  for (const linea of lineas) {
    const esFila = linea.startsWith('| ');

    if (esFila && !enTabla) {
      // Primera fila de la tabla: va la separadora justo despues.
      salida.push(linea);
      salida.push(separadorDeTabla(linea));
      enTabla = true;
      continue;
    }

    if (!esFila) enTabla = false;
    salida.push(linea);
  }

  return salida.join('\n');
}

/** Arma la fila separadora de una tabla, con una columna por celda. */
function separadorDeTabla(fila: string): string {
  const columnas = Math.max(1, fila.split('|').length - 2);
  return `| ${Array.from({ length: columnas }, () => '---').join(' | ')} |`;
}

/** Convierte un bloque HTML de mammoth a su equivalente Markdown. */
function transformarBloque(bloque: string): string {
  const etiqueta = bloque.match(/^<([a-z0-9]+)/i)?.[1]?.toLowerCase();

  switch (etiqueta) {
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6': {
      const nivel = Number(etiqueta[1]);
      return `${'#'.repeat(nivel)} ${limpiar(bloque)}`;
    }
    case 'li':
      return `- ${limpiar(bloque)}`;
    case 'tr': {
      // Cada fila se convierte en una linea separada por pipes.
      const celdas = bloque.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) ?? [];
      const valores = celdas.map((celda) => limpiar(celda).replace(/\|/g, '\\|'));
      return `| ${valores.join(' | ')} |`;
    }
    case 'blockquote':
      return limpiar(bloque)
        .split('\n')
        .map((linea) => `> ${linea}`)
        .join('\n');
    case 'pre':
      return `\`\`\`\n${limpiar(bloque)}\n\`\`\``;
    default:
      return limpiar(bloque);
  }
}

/**
 * Quita etiquetas y decodifica las entidades HTML.
 *
 * `&amp;` se decodifica al final, para que `&amp;lt;` quede como `&lt;` y no
 * como `<`.
 */
function limpiar(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, numero: string) =>
      String.fromCharCode(Number(numero))
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .trim();
}
