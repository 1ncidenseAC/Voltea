import { File, Paths } from 'expo-file-system';

/**
 * Lectura de archivos locales.
 *
 * expo-file-system de SDK 58 tiene dos APIs: la nueva (File / Directory / Paths)
 * y la legacy. Se usa la nueva, que es la que la documentacion soporta.
 */

export type ArchivoLocal = {
  /** Nombre con extension, tal como lo eligio el usuario. */
  nombre: string;
  /** Extension sin punto, en minusculas. */
  extension: string;
  /** Uri del archivo (file:// en Android/iOS). */
  uri: string;
  /** Tamano en bytes. */
  tamano: number;
};

/**
 * Lee un archivo como texto (utf-8). Se usa para PDF/CSV y para HTML generado.
 */
export async function leerTexto(uri: string): Promise<string> {
  return new File(uri).text();
}

/**
 * Lee un archivo como bytes crudos.
 *
 * En vez de pasar por base64 (que duplica la memoria y es lento con archivos
 * grandes), se usa el acceso directo a bytes que expo-file-system ofrece.
 */
export async function leerBytes(uri: string): Promise<Uint8Array> {
  return new File(uri).bytes();
}

/**
 * Convierte bytes a un ArrayBuffer, que es lo que mammoth espera.
 *
 * Se copia porque el Uint8Array de expo puede tener un byteOffset distinto
 * del inicio de su buffer, y mammoth lee el ArrayBuffer entero.
 */
export function aArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
}

/**
 * Guarda texto en un archivo del cache y devuelve su uri.
 * El cache se limpia solo cuando el sistema necesita espacio.
 */
export async function guardarTexto(
  nombre: string,
  contenido: string
): Promise<string> {
  const archivo = new File(Paths.cache, nombre);
  await archivo.write(contenido);
  return archivo.uri;
}

/**
 * Guarda bytes en un archivo del cache y devuelve su uri.
 */
export async function guardarBytes(
  nombre: string,
  bytes: Uint8Array
): Promise<string> {
  const archivo = new File(Paths.cache, nombre);
  await archivo.write(bytes);
  return archivo.uri;
}

/**
 * Copia un archivo ya existente al cache con otro nombre.
 * Se usa para renombrar la salida de expo-print, que genera un nombre propio.
 */
export async function copiarAlCache(
  uriOrigen: string,
  nombre: string
): Promise<string> {
  const origen = new File(uriOrigen);
  const destino = new File(Paths.cache, nombre);
  await origen.copy(destino);
  return destino.uri;
}
