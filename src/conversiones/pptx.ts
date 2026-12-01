import { getSlides, loadPresentation } from '@office-kit/pptx';
import { renderSlideToSvg } from '@office-kit/pptx-preview';

import { leerBytes } from './archivos';

/**
 * Conversion de presentaciones (.pptx) a PDF.
 *
 * Cada diapositiva se renderiza a SVG y se mete en una pagina HTML. El SVG
 * usa `foreignObject` para el texto, que es lo que permite que el motor de
 * render de expo-print maquetase el texto igual que en el navegador.
 *
 * Lo que se pierde: animaciones y transiciones (PDF es estatico), videos
 * incrustados (se conservan como parte no visible) y la fuente original si
 * no esta instalada en el telefono (se sustituye por una metricamente
 * compatible).
 */

/** Una diapositiva renderizada. */
export type Diapositiva = {
  svg: string;
};

/** Renderiza todas las diapositivas de un .pptx a SVG. */
export async function pptxADiapositivas(uri: string): Promise<Diapositiva[]> {
  return pptxBytesADiapositivas(await leerBytes(uri));
}

/** Renderiza a SVG las diapositivas de los bytes de un .pptx. */
export async function pptxBytesADiapositivas(
  bytes: Uint8Array
): Promise<Diapositiva[]> {
  const presentacion = await loadPresentation(bytes);
  const diapositivas = getSlides(presentacion);

  return diapositivas.map((diapositiva) => ({
    svg: renderSlideToSvg(presentacion, diapositiva),
  }));
}

/**
 * Convierte las diapositivas a un cuerpo HTML, una por pagina.
 *
 * Cada diapositiva va en su propio div con `break-after: page` para que
 * expo-print la separe en una pagina nueva.
 */
export function diapositivasAHtml(diapositivas: Diapositiva[]): string {
  return diapositivas
    .map(
      (diapositiva) =>
        `<div class="diapositiva">${diapositiva.svg}</div>`
    )
    .join('\n');
}

/** CSS especifico para las diapositivas. */
export const CSS_DIAPOSITIVA = `
  .diapositiva {
    break-after: page;
    page-break-after: always;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .diapositiva:last-child {
    break-after: auto;
    page-break-after: auto;
  }

  .diapositiva svg {
    width: 100%;
    height: 100%;
  }
`;
