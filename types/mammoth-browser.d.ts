/**
 * Tipos del build de navegador de mammoth.
 *
 * `mammoth/mammoth.browser` no trae declaracion propia: el paquete solo
 * tipa su entrada principal (la de Node). El build de navegador expone la
 * misma API, asi que se declara a mano.
 */
declare module 'mammoth/mammoth.browser' {
  export type Message = {
    type: string;
    message: string;
  };

  export type Input = {
    arrayBuffer: ArrayBuffer;
  };

  export type Result = {
    value: string;
    messages: Message[];
  };

  export function convertToHtml(
    input: Input,
    options?: Record<string, unknown>
  ): Promise<Result>;

  export function extractRawText(
    input: Input,
    options?: Record<string, unknown>
  ): Promise<Result>;

  export const images: {
    imgElement: unknown;
    dataUri: unknown;
  };

  export const embedStyleMap: unknown;
  export const readEmbeddedStyleMap: unknown;
  export const styleMapping: unknown;
  export const underline: unknown;
  export const transforms: unknown;
}
