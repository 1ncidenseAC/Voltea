import { File, Paths } from 'expo-file-system';

import { convertir } from './motor';
import { docxDePrueba, xlsxDePrueba } from './pruebas/archivosOoxml';

/**
 * Pruebas del motor de conversion.
 *
 * Se comprueba el despacho por formato: que cada entrada llegue al conversor
 * correcto y que el archivo de salida se llame como corresponde. Las
 * conversiones a PDF no se prueban acá porque expo-print necesita un
 * WebView real.
 */

async function guardarEnCache(nombre: string, bytes: Uint8Array): Promise<string> {
  const archivo = new File(Paths.cache, nombre);
  await archivo.write(bytes);
  return archivo.uri;
}

describe('motor de conversion', () => {
  it('convierte un .docx a Markdown', async () => {
    const uri = await guardarEnCache('notas.docx', docxDePrueba());

    const resultado = await convertir(uri, 'notas.docx', {
      desde: 'docx',
      hacia: 'md',
      etiqueta: 'Word → Markdown',
    });

    expect(resultado.nombre).toBe('notas.md');

    const contenido = await new File(resultado.uri).text();
    expect(contenido).toContain('# Titulo del documento');
    expect(contenido).toContain('| Nombre | Edad |');
  });

  it('convierte un .docx a texto plano', async () => {
    const uri = await guardarEnCache('notas.docx', docxDePrueba());

    const resultado = await convertir(uri, 'notas.docx', {
      desde: 'docx',
      hacia: 'txt',
      etiqueta: 'Word → Texto',
    });

    expect(resultado.nombre).toBe('notas.txt');

    const contenido = await new File(resultado.uri).text();
    expect(contenido).toContain('Titulo del documento');
    expect(contenido).not.toContain('<');
  });

  it('convierte un .xlsx a CSV', async () => {
    const uri = await guardarEnCache('datos.xlsx', xlsxDePrueba());

    const resultado = await convertir(uri, 'datos.xlsx', {
      desde: 'xlsx',
      hacia: 'csv',
      etiqueta: 'Excel → CSV',
    });

    expect(resultado.nombre).toBe('datos.csv');

    const contenido = await new File(resultado.uri).text();
    expect(contenido).toBe('Nombre,Edad\nAna,30');
  });

  it('convierte un .xlsx a texto', async () => {
    const uri = await guardarEnCache('datos.xlsx', xlsxDePrueba());

    const resultado = await convertir(uri, 'datos.xlsx', {
      desde: 'xlsx',
      hacia: 'txt',
      etiqueta: 'Excel → Texto',
    });

    const contenido = await new File(resultado.uri).text();
    expect(contenido).toContain('Nombre\tEdad');
    expect(contenido).toContain('Ana\t30');
  });

  it('rechaza una conversion que no existe', async () => {
    const uri = await guardarEnCache('notas.docx', docxDePrueba());

    await expect(
      convertir(uri, 'notas.docx', {
        desde: 'docx',
        hacia: 'png',
        etiqueta: 'Word → PNG',
      })
    ).rejects.toThrow();
  });
});
