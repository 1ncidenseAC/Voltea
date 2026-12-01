import readXlsxFile from 'read-excel-file/browser';

import { aArrayBuffer, leerBytes } from './archivos';
import { escapar } from './texto';

/**
 * Conversion de hojas de calculo (.xlsx) a PDF, CSV o texto.
 *
 * read-excel-file lee el .xlsx y devuelve un arreglo de filas (cada fila, un
 * arreglo de celdas). Solo soporta .xlsx: los .xls antiguos y .ods no.
 *
 * Lo que se pierde: formato de celda (colores, negritas, anchos), formulas
 * (se lee el valor calculado), graficos, hojas ocultas e imagenes.
 */

export type Hoja = {
  nombre: string;
  filas: unknown[][];
};

/** Lee todas las hojas de un .xlsx. */
export async function leerLibro(uri: string): Promise<Hoja[]> {
  return leerLibroBytes(await leerBytes(uri));
}

/**
 * Lee todas las hojas de los bytes de un .xlsx.
 *
 * Se usa `readXlsxFile` (el export por defecto) y no `readSheet`: `readSheet`
 * devuelve las filas de la primera hoja, no la lista de hojas.
 */
export async function leerLibroBytes(bytes: Uint8Array): Promise<Hoja[]> {
  const arrayBuffer = aArrayBuffer(bytes);
  const hojas = await readXlsxFile(arrayBuffer);
  return hojas.map((hoja) => ({
    nombre: hoja.sheet,
    filas: hoja.data as unknown as unknown[][],
  }));
}

/** Convierte las filas de una hoja a HTML de tabla. */
export function filasAHtml(filas: unknown[][]): string {
  if (filas.length === 0) return '<p>(La hoja esta vacia)</p>';

  const [encabezado, ...cuerpo] = filas;

  const celdasEncabezado = encabezado
    .map((celda) => `<th>${escapar(textoCelda(celda))}</th>`)
    .join('');

  const filasCuerpo = cuerpo
    .map(
      (fila) =>
        `<tr>${fila
          .map((celda) => `<td>${escapar(textoCelda(celda))}</td>`)
          .join('')}</tr>`
    )
    .join('');

  return `
    <table>
      <thead><tr>${celdasEncabezado}</tr></thead>
      <tbody>${filasCuerpo}</tbody>
    </table>`;
}

/** Convierte las filas de una hoja a CSV. */
export function filasACsv(filas: unknown[][]): string {
  return filas
    .map((fila) =>
      fila
        .map((celda) => {
          const texto = textoCelda(celda);
          // El CSV escapa el separador y las comillas; los saltos de linea
          // se encierran entre comillas.
          const escapado = texto.replace(/"/g, '""');
          return /[",\n\r]/.test(escapado) ? `"${escapado}"` : escapado;
        })
        .join(',')
    )
    .join('\n');
}

/** Convierte las filas de una hoja a texto plano, tabulado. */
export function filasATexto(filas: unknown[][]): string {
  return filas
    .map((fila) => fila.map((celda) => textoCelda(celda)).join('\t'))
    .join('\n');
}

/**
 * Texto de una celda.
 *
 * Las fechas llegan como objetos Date; se formatean en formatoiso local para
 * que no pierdan el dia. Los booleanos van como Si/No.
 */
function textoCelda(celda: unknown): string {
  if (celda === null || celda === undefined) return '';
  if (celda instanceof Date) {
    const anio = celda.getFullYear();
    const mes = String(celda.getMonth() + 1).padStart(2, '0');
    const dia = String(celda.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
  }
  if (typeof celda === 'boolean') return celda ? 'Si' : 'No';
  if (typeof celda === 'number') return String(celda);
  return String(celda);
}
