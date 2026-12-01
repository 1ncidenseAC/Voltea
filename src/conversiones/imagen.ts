import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';

import { guardarBytes } from './archivos';
import type { FormatoSalida } from './formatos';

/**
 * Conversion de imagenes entre JPG, PNG y WEBP.
 *
 * expo-image-manipulator decodifica la imagen y la vuelve a guardar en el
 * formato pedido. El decode y el encode ocurren de forma nativa, asi que
 * una foto de 12 MP no pasa por el heap de JavaScript.
 */

const FORMATO_SALIDA = {
  png: SaveFormat.PNG,
  jpg: SaveFormat.JPEG,
  webp: SaveFormat.WEBP,
} as const;

/**
 * Convierte una imagen al formato pedido.
 *
 * Devuelve el uri del archivo nuevo en el cache.
 */
export async function convertirImagen(
  uri: string,
  formato: FormatoSalida,
  nombre: string
): Promise<{ uri: string; ancho: number; alto: number }> {
  const contexto = ImageManipulator.manipulate(uri);
  const imagen = await contexto.renderAsync();
  const resultado = await imagen.saveAsync({
    format: FORMATO_SALIDA[formato as keyof typeof FORMATO_SALIDA],
    compress: 0.9,
  });

  // saveAsync deja el resultado en el cache con un nombre propio; se copia
  // al nombre final para que el archivo compartido se llame como corresponde.
  const bytes = await new File(resultado.uri).bytes();
  const destino = await guardarBytes(nombre, bytes);

  return {
    uri: destino,
    ancho: resultado.width,
    alto: resultado.height,
  };
}
