import {
  addSlide,
  addSlideTextBox,
  cm,
  createPresentation,
  getSlideLayouts,
  savePresentation,
} from '@office-kit/pptx';

/**
 * Genera un .pptx real usando la propia libreria.
 *
 * Asi el archivo es exactamente lo que PowerPoint entenderia, sin depender
 * de un fixture externo que se puede quedar viejo.
 */
export async function pptxDePrueba(): Promise<Uint8Array> {
  const presentacion = createPresentation();
  const layouts = getSlideLayouts(presentacion);

  const diapositiva = addSlide(presentacion, {
    layout: layouts[0],
  });

  addSlideTextBox(diapositiva, {
    x: cm(2.5),
    y: cm(2.5),
    w: cm(15),
    h: cm(3),
    text: 'Diapositiva de prueba',
  });

  return savePresentation(presentacion);
}
