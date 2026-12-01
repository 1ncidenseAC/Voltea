import { pptxDePrueba } from './pruebas/archivosPptx';
import {
  CSS_DIAPOSITIVA,
  diapositivasAHtml,
  pptxBytesADiapositivas,
} from './pptx';

/**
 * Pruebas de la conversion de .pptx.
 *
 * El archivo se genera con la propia libreria (ver pruebas/archivosPptx.ts),
 * asi que es un .pptx de verdad: se lee, se renderiza a SVG y se arma el
 * HTML que despues expo-print convierte en PDF.
 */
describe('conversion de .pptx', () => {
  it('lee la diapositiva del archivo', async () => {
    const diapositivas = await pptxBytesADiapositivas(await pptxDePrueba());

    expect(diapositivas).toHaveLength(1);
  });

  it('renderiza la diapositiva a SVG', async () => {
    const diapositivas = await pptxBytesADiapositivas(await pptxDePrueba());
    const svg = diapositivas[0].svg;

    expect(svg).toContain('<svg');
    expect(svg).toContain('Diapositiva de prueba');
  });

  it('arma el HTML con una pagina por diapositiva', async () => {
    const diapositivas = await pptxBytesADiapositivas(await pptxDePrueba());
    const html = diapositivasAHtml(diapositivas);

    expect(html).toContain('<div class="diapositiva">');
    expect(html).toContain('<svg');
  });

  it('el CSS de diapositiva corta la pagina entre laminas', () => {
    expect(CSS_DIAPOSITIVA).toContain('break-after: page');
    expect(CSS_DIAPOSITIVA).toContain('page-break-after: always');
  });
});
