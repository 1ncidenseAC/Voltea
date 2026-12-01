import { deflateSync } from 'node:zlib';

import { textoDePdf } from './pdfTexto';

/**
 * Pruebas de la extraccion de texto de PDF.
 *
 * Se arman PDFs reales (con flujo comprimido zlib) porque la parte fragile
 * del motor es justamente descomprimir y leer los operadores de texto. Un
 * mock de "devuelve el texto" no probaria nada.
 */

/** Arma un PDF de una pagina con las lineas de texto dadas. */
function construirPdf(lineas: string[]): Uint8Array {
  const contenido =
    'BT /F1 12 Tf 72 720 Td 14 TL\n' +
    lineas
      .map(
        (linea, i) =>
          `${i === 0 ? '' : 'T* '}(${linea.replace(/([()\\])/g, '\\$1')}) Tj`
      )
      .join('\n') +
    '\nET';

  const comprimido = deflateSync(Buffer.from(contenido, 'latin1'));

  const objetos: string[] = [];
  objetos[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objetos[2] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
  objetos[3] =
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ' +
    '/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>';
  objetos[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  objetos[5] = `<< /Length ${comprimido.length} /Filter /FlateDecode >>\nstream\n`;

  const partes: Buffer[] = [];
  partes.push(Buffer.from('%PDF-1.4\n', 'latin1'));
  const offsets: number[] = [];
  let posicion = partes[0].length;

  for (let i = 1; i <= 5; i++) {
    offsets[i] = posicion;
    const cuerpo =
      i === 5
        ? Buffer.concat([
            Buffer.from(objetos[5], 'latin1'),
            comprimido,
            Buffer.from('\nendstream\nendobj\n', 'latin1'),
          ])
        : Buffer.from(`${objetos[i]}\nendobj\n`, 'latin1');
    partes.push(cuerpo);
    posicion += cuerpo.length;
  }

  partes.push(
    Buffer.from(
      `xref\n0 6\n0000000000 65535 f \n` +
        offsets
          .slice(1)
          .map((o) => `${String(o).padStart(10, '0')} 00000 n \n`)
          .join('') +
        `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${posicion}\n%%EOF\n`,
      'latin1'
    )
  );

  return new Uint8Array(Buffer.concat(partes));
}

describe('extraccion de texto de PDF', () => {
  it('extrae las lineas de un PDF con texto', () => {
    const pdf = construirPdf([
      'Material de estudio',
      'Segunda linea del documento',
    ]);

    const texto = textoDePdf(pdf);

    expect(texto).toContain('Material de estudio');
    expect(texto).toContain('Segunda linea del documento');
  });

  it('resuelve los escapes de los parentesis', () => {
    const pdf = construirPdf(['Texto con (parentesis) adentro']);

    const texto = textoDePdf(pdf);

    expect(texto).toContain('Texto con (parentesis) adentro');
  });

  it('decodifica las secuencias octales', () => {
    // \101 es 'A' en octal.
    const pdf = construirPdf(['\\101lfa']);

    const texto = textoDePdf(pdf);

    expect(texto).toContain('Alfa');
  });

  it('no explota con un archivo que no es un PDF', () => {
    const basura = new TextEncoder().encode('esto no es un pdf en absoluto');

    expect(() => textoDePdf(basura)).not.toThrow();
    expect(textoDePdf(basura)).toBe('');
  });

  it('no explota con un PDF vacio', () => {
    expect(() => textoDePdf(new Uint8Array())).not.toThrow();
    expect(textoDePdf(new Uint8Array())).toBe('');
  });
});
