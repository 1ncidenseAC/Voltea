/**
 * Formatos que Voltea sabe convertir, y en que dirección.
 *
 * El motor es 100% local: mammoth (DOCX -> HTML), read-excel-file (XLSX -> filas),
 * @office-kit/pptx + preview (PPTX -> SVG) y expo-print (HTML -> PDF).
 * Ningun archivo del usuario sale del telefono.
 */

/** Formatos de salida que la app produce. */
export type FormatoSalida = 'pdf' | 'md' | 'txt' | 'csv' | 'png' | 'jpg' | 'webp';

/** Formatos de entrada que la app acepta. */
export type FormatoEntrada =
  | 'docx'
  | 'xlsx'
  | 'pptx'
  | 'pdf'
  | 'jpg'
  | 'jpeg'
  | 'png'
  | 'webp';

export type Conversion = {
  /** De que formato se parte. */
  desde: FormatoEntrada;
  /** A que formato se llega. */
  hacia: FormatoSalida;
  /** Etiqueta corta para la lista de la pantalla. */
  etiqueta: string;
};

const FORMATOS_ENTRADA: FormatoEntrada[] = [
  'docx',
  'xlsx',
  'pptx',
  'pdf',
  'jpg',
  'jpeg',
  'png',
  'webp',
];

/** Formatos de imagen que se pueden convertir entre si. */
const FORMATOS_IMAGEN: FormatoEntrada[] = ['jpg', 'jpeg', 'png', 'webp'];

/**
 * Convierte una extension (con o sin punto) a formato de entrada conocido.
 * Devuelve null si el formato no esta soportado.
 */
export function formatoDesdeExtension(extension: string): FormatoEntrada | null {
  const limpia = extension.replace(/^\./, '').toLowerCase();
  if (!FORMATOS_ENTRADA.includes(limpia as FormatoEntrada)) return null;
  return limpia as FormatoEntrada;
}

/** Los formatos de imagen se guardan bajo un nombre canonico. */
function canonico(formato: FormatoEntrada): FormatoEntrada {
  return formato === 'jpeg' ? 'jpg' : formato;
}

/**
 * Devuelve las conversiones disponibles desde un formato de entrada.
 *
 * Nota sobre PDF de entrada: convertir PDF a DOCX con calidad de layout no se
 * puede lograr on-device en JS puro. La ruta honesta es PDF -> texto plano o
 * PDF -> Markdown (extraccion de texto).
 */
export function conversionesDesde(formato: FormatoEntrada): Conversion[] {
  switch (formato) {
    case 'docx':
      return [
        { desde: 'docx', hacia: 'pdf', etiqueta: 'Word → PDF' },
        { desde: 'docx', hacia: 'md', etiqueta: 'Word → Markdown' },
        { desde: 'docx', hacia: 'txt', etiqueta: 'Word → Texto' },
      ];
    case 'xlsx':
      return [
        { desde: 'xlsx', hacia: 'pdf', etiqueta: 'Excel → PDF' },
        { desde: 'xlsx', hacia: 'csv', etiqueta: 'Excel → CSV' },
        { desde: 'xlsx', hacia: 'txt', etiqueta: 'Excel → Texto' },
      ];
    case 'pptx':
      return [{ desde: 'pptx', hacia: 'pdf', etiqueta: 'PowerPoint → PDF' }];
    case 'pdf':
      return [
        { desde: 'pdf', hacia: 'txt', etiqueta: 'PDF → Texto' },
        { desde: 'pdf', hacia: 'md', etiqueta: 'PDF → Markdown' },
      ];
    default: {
      if (!FORMATOS_IMAGEN.includes(formato)) return [];
      const origen = canonico(formato);
      const salidas: Array<{ hacia: FormatoSalida; nombre: string }> = [
        { hacia: 'png', nombre: 'PNG' },
        { hacia: 'jpg', nombre: 'JPG' },
        { hacia: 'webp', nombre: 'WEBP' },
      ];
      return salidas
        .filter((s) => s.hacia !== origen)
        .map((s) => ({
          desde: origen,
          hacia: s.hacia,
          etiqueta: `Imagen → ${s.nombre}`,
        }));
    }
  }
}

/** Extension de salida para un formato, con el nombre de archivo final. */
export function extensionDe(formato: FormatoSalida): string {
  return formato;
}

/** Nombre de archivo de salida: mismo nombre de origen con otra extension. */
export function nombreSalida(nombreOriginal: string, formato: FormatoSalida): string {
  const sinExtension = nombreOriginal.replace(/\.[^.]+$/, '');
  return `${sinExtension}.${extensionDe(formato)}`;
}
