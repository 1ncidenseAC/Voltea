/**
 * Genera los iconos de Voltea (PNG) sin dependencias externas.
 *
 *   node scripts/generar-iconos.mjs
 *
 * PNG: firma + IHDR + IDAT (zlib de scanlines con filtro 0) + IEND.
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const AZUL = [37, 99, 235]; // #2563EB

// ---------- codificador PNG ----------
const CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = t[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
})();

function trozo(tipo, datos) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(CRC(cuerpo));
  return Buffer.concat([largo, cuerpo, crc]);
}

function png(ancho, alto, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0);
  ihdr.writeUInt32BE(alto, 4);
  ihdr[8] = 8; // profundidad
  ihdr[9] = 6; // RGBA
  const filas = Buffer.alloc((ancho * 4 + 1) * alto);
  for (let y = 0; y < alto; y++) {
    const off = y * (ancho * 4 + 1);
    filas[off] = 0; // filtro None
    rgba.copy(filas, off + 1, y * ancho * 4, (y + 1) * ancho * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    trozo('IHDR', ihdr),
    trozo('IDAT', deflateSync(filas, { level: 9 })),
    trozo('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- dibujo ----------
const Lienzo = (lado) => {
  const buf = Buffer.alloc(lado * lado * 4);
  return {
    lado,
    pintar(x, y, color, alfa = 1) {
      if (x < 0 || y < 0 || x >= lado || y >= lado) return;
      const i = (Math.round(y) * lado + Math.round(x)) * 4;
      buf[i] = color[0];
      buf[i + 1] = color[1];
      buf[i + 2] = color[2];
      buf[i + 3] = Math.round(alfa * 255);
    },
    buffer: buf,
  };
};

/** Distancia de un punto al segmento AB. */
function distSegmento(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

/** Rellena un triangulo por coordenadas baricentricas. */
function pintarTriangulo(lienzo, a, b, c, color) {
  const minX = Math.floor(Math.min(a[0], b[0], c[0])) - 1;
  const maxX = Math.ceil(Math.max(a[0], b[0], c[0])) + 1;
  const minY = Math.floor(Math.min(a[1], b[1], c[1])) - 1;
  const maxY = Math.ceil(Math.max(a[1], b[1], c[1])) + 1;
  const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  if (den === 0) return;
  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      const l1 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / den;
      const l2 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / den;
      const l3 = 1 - l1 - l2;
      if (l1 >= 0 && l2 >= 0 && l3 >= 0) lienzo.pintar(x, y, color);
    }
  }
}

/**
 * Flecha circular de giro: un arco de ~290 grados con punta triangular.
 * Manda la "V" de Voltea: dar vuelta un archivo.
 */
function flechaGiro(lienzo, color, escala = 1, centro = 0.5) {
  const L = lienzo.lado;
  const cx = L * centro;
  const cy = L * centro;
  const r = L * 0.26 * escala;
  const grosor = L * 0.075 * escala;

  const inicio = -Math.PI * 0.78;
  const fin = Math.PI * 0.44;
  const pasos = Math.ceil(Math.abs(fin - inicio) * r * 2);

  for (let i = 0; i <= pasos; i++) {
    const a = inicio + ((fin - inicio) * i) / pasos;
    for (let g = -grosor / 2; g <= grosor / 2; g += 0.4) {
      lienzo.pintar(cx + (r + g) * Math.cos(a), cy + (r + g) * Math.sin(a), color);
    }
  }

  // Punta: triangulo sobre el extremo del arco, orientado por la tangente.
  const px = cx + r * Math.cos(fin);
  const py = cy + r * Math.sin(fin);
  const tx = -Math.sin(fin); // tangente (sentido de avance)
  const ty = Math.cos(fin);
  const nx = Math.cos(fin); // radial
  const ny = Math.sin(fin);

  const largo = L * 0.155 * escala;
  const medio = L * 0.075 * escala;

  const punta = [px + tx * largo * 0.55, py + ty * largo * 0.55];
  const base1 = [px - tx * largo * 0.45 + nx * medio, py - ty * largo * 0.45 + ny * medio];
  const base2 = [px - tx * largo * 0.45 - nx * medio, py - ty * largo * 0.45 - ny * medio];

  pintarTriangulo(lienzo, punta, base1, base2, color);
}

// ---------- salida ----------
mkdirSync(join(RAIZ, 'assets'), { recursive: true });

const escribir = (nombre, buf) => {
  writeFileSync(join(RAIZ, 'assets', nombre), buf);
  console.log('  assets/' + nombre);
};

console.log('generando iconos...');

// icono principal 1024: azul solido + flecha blanca
{
  const L = 1024;
  const lienzo = Lienzo(L);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) lienzo.pintar(x, y, AZUL);
  flechaGiro(lienzo, [255, 255, 255], 0.95);
  escribir('icon.png', png(L, L, lienzo.buffer));
}

// adaptive-icon: fondo transparente, flecha azul (Android recorta al centro ~66%)
{
  const L = 1024;
  const lienzo = Lienzo(L);
  flechaGiro(lienzo, AZUL, 0.85);
  escribir('adaptive-icon.png', png(L, L, lienzo.buffer));
}

// monochrome: mismo motivo en negro sobre transparente
{
  const L = 1024;
  const lienzo = Lienzo(L);
  flechaGiro(lienzo, [0, 0, 0], 0.85);
  escribir('monochrome-icon.png', png(L, L, lienzo.buffer));
}

// splash: 512 con la flecha
{
  const L = 512;
  const lienzo = Lienzo(L);
  flechaGiro(lienzo, AZUL, 0.95);
  escribir('splash-icon.png', png(L, L, lienzo.buffer));
}

// favicon 48
{
  const L = 48;
  const lienzo = Lienzo(L);
  flechaGiro(lienzo, AZUL, 0.95);
  escribir('favicon.png', png(L, L, lienzo.buffer));
}

console.log('listo.');
