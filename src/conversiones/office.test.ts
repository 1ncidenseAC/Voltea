import { docxBytesAHtml, docxBytesATexto } from './docx';
import { docxDePrueba, xlsxDePrueba } from './pruebas/archivosOoxml';
import { htmlAMarkdown } from './texto';
import { filasACsv, filasAHtml, leerLibroBytes } from './xlsx';

/**
 * Pruebas de los conversores de Office contra archivos OOXML reales.
 *
 * Los archivos se arman en memoria (ver pruebas/archivosOoxml.ts) con el
 * mismo formato que produce Word y Excel. Esto prueba de verdad la cadena
 * completa: mammoth y read-excel-file leyendo un ZIP, el XML adentro y
 * devolviendo filas o etiquetas.
 */
describe('conversion de .docx', () => {
  it('extrae el texto del documento', async () => {
    const texto = await docxBytesATexto(docxDePrueba());

    expect(texto).toContain('Titulo del documento');
    expect(texto).toContain('Parrafo con');
    expect(texto).toContain('negrita');
  });

  it('genera HTML semantico con encabezados', async () => {
    const html = await docxBytesAHtml(docxDePrueba());

    expect(html).toContain('<h1>Titulo del documento</h1>');
    expect(html).toContain('<strong>negrita</strong>');
  });

  it('genera HTML con la tabla', async () => {
    const html = await docxBytesAHtml(docxDePrueba());

    expect(html).toContain('<table>');
    expect(html).toContain('<thead>');
    expect(html).toMatch(/<th[^>]*>.*Nombre/);
    expect(html).toMatch(/<td[^>]*>.*Ana/);
  });

  it('convierte a Markdown con el formato correcto', async () => {
    const html = await docxBytesAHtml(docxDePrueba());
    const markdown = htmlAMarkdown(html);

    expect(markdown).toContain('# Titulo del documento');
    expect(markdown).toContain('**negrita**');
    expect(markdown).toContain('| Nombre | Edad |');
    // La tabla de Markdown necesita la fila separadora.
    expect(markdown).toContain('| --- | --- |');
    expect(markdown).toContain('| Ana | 30 |');
  });

  it('falla con un archivo que no es un .docx', async () => {
    await expect(
      docxBytesAHtml(new TextEncoder().encode('esto no es un docx'))
    ).rejects.toBeDefined();
  });
});

describe('conversion de .xlsx', () => {
  it('lee las filas de la hoja', async () => {
    const libro = await leerLibroBytes(xlsxDePrueba());

    expect(libro).toHaveLength(1);
    expect(libro[0].filas).toHaveLength(2);
    expect(libro[0].filas[0]).toEqual(['Nombre', 'Edad']);
    expect(libro[0].filas[1]).toEqual(['Ana', 30]);
  });

  it('arma la tabla HTML', async () => {
    const libro = await leerLibroBytes(xlsxDePrueba());
    const html = filasAHtml(libro[0].filas);

    expect(html).toContain('<th>Nombre</th>');
    expect(html).toContain('<td>Ana</td>');
    expect(html).toContain('<td>30</td>');
  });

  it('arma el CSV con los valores', async () => {
    const libro = await leerLibroBytes(xlsxDePrueba());
    const csv = filasACsv(libro[0].filas);

    expect(csv).toBe('Nombre,Edad\nAna,30');
  });

  it('escapa las comas y los saltos de linea del CSV', async () => {
    const csv = filasACsv([['a,b', 'linea\ncon salto']]);

    expect(csv).toBe('"a,b","linea\ncon salto"');
  });
});
