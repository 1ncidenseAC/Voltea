import { htmlAMarkdown } from './texto';

/**
 * Pruebas de la conversion de HTML a Markdown.
 *
 * mammoth produce un subconjunto acotado de HTML (encabezados, parrafos,
 * listas, tablas, emphasis). Estas pruebas fijan ese comportamiento.
 */
describe('html a Markdown', () => {
  it('convierte encabezados', () => {
    expect(htmlAMarkdown('<h1>Titulo</h1><h2>Subtitulo</h2>')).toBe(
      '# Titulo\n\n## Subtitulo'
    );
  });

  it('convierte parrafos', () => {
    expect(htmlAMarkdown('<p>Primero</p><p>Segundo</p>')).toBe(
      'Primero\n\nSegundo'
    );
  });

  it('convierte listas', () => {
    expect(htmlAMarkdown('<ul><li>Uno</li><li>Dos</li></ul>')).toBe(
      '- Uno\n- Dos'
    );
  });

  it('convierte tablas en pipes', () => {
    const html =
      '<table><tr><th>Nombre</th><th>Edad</th></tr>' +
      '<tr><td>Ana</td><td>30</td></tr></table>';

    expect(htmlAMarkdown(html)).toContain('| Nombre | Edad |');
    expect(htmlAMarkdown(html)).toContain('| Ana | 30 |');
  });

  it('convierte emphasis', () => {
    expect(htmlAMarkdown('<p><strong>negrita</strong> y <em>cursiva</em></p>')).toBe(
      '**negrita** y *cursiva*'
    );
  });

  it('decodifica las entidades HTML', () => {
    expect(htmlAMarkdown('<p>caf&eacute; &amp; leche</p>')).toContain(
      'caf&eacute; & leche'
    );
  });

  it('no confunde &amp;lt; con un parentesis angular', () => {
    // &amp;lt; es el texto "&lt;", no "<".
    expect(htmlAMarkdown('<p>&amp;lt;tag&amp;gt;</p>')).toBe('&lt;tag&gt;');
  });

  it('descarta scripts y estilos', () => {
    const html = '<style>p { color: red; }</style><p>Texto</p>';

    expect(htmlAMarkdown(html)).toBe('Texto');
  });
});
