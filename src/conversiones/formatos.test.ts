import {
  conversionesDesde,
  formatoDesdeExtension,
  nombreSalida,
} from './formatos';

/**
 * Pruebas del catalogo de formatos.
 *
 * Es la logica que decide que conversiones se ofrecen, asi que un error
 * aca muestra en pantalla una conversion que no existe.
 */
describe('formatos', () => {
  it('reconoce las extensiones soportadas', () => {
    expect(formatoDesdeExtension('.docx')).toBe('docx');
    expect(formatoDesdeExtension('XLSX')).toBe('xlsx');
    expect(formatoDesdeExtension('.pdf')).toBe('pdf');
  });

  it('rechaza las extensiones que no soporta', () => {
    expect(formatoDesdeExtension('.doc')).toBeNull();
    expect(formatoDesdeExtension('.mp4')).toBeNull();
    expect(formatoDesdeExtension('')).toBeNull();
  });

  it('ofrece las conversiones de cada formato de documento', () => {
    const docx = conversionesDesde('docx').map((c) => c.hacia);
    const xlsx = conversionesDesde('xlsx').map((c) => c.hacia);
    const pptx = conversionesDesde('pptx').map((c) => c.hacia);

    expect(docx).toEqual(['pdf', 'md', 'txt']);
    expect(xlsx).toEqual(['pdf', 'csv', 'txt']);
    expect(pptx).toEqual(['pdf']);
  });

  it('no ofrece convertir un PDF a DOCX', () => {
    const pdf = conversionesDesde('pdf').map((c) => c.hacia);

    expect(pdf).not.toContain('docx');
    expect(pdf).toEqual(['txt', 'md']);
  });

  it('ofrece las conversiones de imagen sin repetir el formato', () => {
    const desdePng = conversionesDesde('png');

    expect(desdePng.map((c) => c.hacia)).toEqual(['jpg', 'webp']);
    expect(desdePng.every((c) => c.desde === 'png')).toBe(true);
  });

  it('normaliza .jpeg a .jpg', () => {
    const desdeJpeg = conversionesDesde('jpeg');

    expect(desdeJpeg.every((c) => c.desde === 'jpg')).toBe(true);
  });

  it('arma el nombre del archivo de salida', () => {
    expect(nombreSalida('notas.docx', 'pdf')).toBe('notas.pdf');
    expect(nombreSalida('datos.hoja.xlsx', 'csv')).toBe('datos.hoja.csv');
    expect(nombreSalida('imagen.png', 'webp')).toBe('imagen.webp');
  });
});
