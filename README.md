# Voltea

App de React Native (Expo) que convierte archivos **sin que nada salga del teléfono**: Word, Excel, PowerPoint, PDF e imágenes a PDF, Markdown, texto, CSV o entre imágenes.

- Paquete Android / iOS: `cl.voltea.app`
- Versión: `1.0.0` (v1 inicial, sin backend y sin cuentas)
- Stack: Expo SDK 58 · React Native 0.88 · React 19.3 · TypeScript estricto · expo-router

## Conversiones soportadas

| Entrada | Salidas |
| --- | --- |
| Word (`.docx`) | PDF · Markdown · Texto |
| Excel (`.xlsx`) | PDF · CSV · Texto |
| PowerPoint (`.pptx`) | PDF |
| PDF (`.pdf`) | Texto · Markdown |
| Imágenes (`.jpg` `.jpeg` `.png` `.webp`) | PNG · JPG · WEBP |

**Limitación conocida:** PDF → DOCX con calidad de layout no es posible on-device en JS puro. La ruta honesta es PDF → texto plano o PDF → Markdown (extracción de texto).

## Privacidad

Todo el procesamiento ocurre en el dispositivo: el archivo se lee, se convierte y se entrega en la misma pantalla. En la v1 no hay backend, así que ningún archivo del usuario sale del teléfono.

| Librería | Rol |
| --- | --- |
| `mammoth` | DOCX → HTML |
| `read-excel-file` | XLSX → filas |
| `@office-kit/pptx` + `@office-kit/pptx-preview` | PPTX → SVG |
| `expo-print` | HTML → PDF |
| `fflate` | Descompresión de los flujos del PDF (extracción de texto) |
| `expo-image-manipulator` | Conversión entre formatos de imagen |

## Modelo de monetización

- La versión gratuita permite **10 conversiones por semana**. El contador vive en `AsyncStorage` y el período arranca cada lunes.
- **Voltea Pro** es una compra única (`voltea_pro` en Google Play) que elimina el límite para siempre. El estado Pro se guarda en `SecureStore`, que lo cifra en el dispositivo.
- El contador se consume **después** de una conversión exitosa: una conversión fallida no gasta ninguna.
- La compra siempre se finaliza con `finishTransaction`, incluso sin backend de verificación. Android reembolsa automáticamente toda compra no confirmada dentro de las 72 horas.
- En la v1 el límite es blando: reinstalar la app o borrar sus datos lo reinicia. Cuando sume el backend, el contador pasa a ser autoridad del servidor y esto queda como caché local.

## Requisitos

- **Node.js 22.13 o superior** (mínimo de Expo SDK 58). Probado con Node 24.
- **pnpm 12** — el repo usa `pnpm-lock.yaml` y `pnpm-workspace.yaml`.
- Android Studio o Xcode, solo para las builds nativas.

## Puesta en marcha

```bash
pnpm install
pnpm android        # compila la app nativa y la instala (o `pnpm ios`)
```

| Script | Qué hace |
| --- | --- |
| `pnpm start` | Levanta Metro, el dev server |
| `pnpm android` / `pnpm ios` | Compila la app nativa y la corre en el emulador o dispositivo |
| `pnpm web` | Levanta la app en web |
| `pnpm prebuild` | Genera las carpetas nativas `android/` e `ios/` |
| `pnpm test` | Corre la suite de Jest |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm iconos` | Regenera los PNG de `assets/` sin dependencias externas |

### Expo Go no alcanza

`expo-iap` requiere un dev client nativo, así que la app **no** funciona en Expo Go. Para probar compras hay que compilar la app (`pnpm android` / `pnpm ios`) o generar un build de desarrollo con EAS.

En web, `expo-print` abre el diálogo de impresión del navegador en vez de escribir el archivo, y no hay compras: la app queda en estado "sin tienda".

## Tests

```bash
pnpm test
pnpm typecheck
```

La suite son **45 tests en 7 suites**, sobre el motor de conversión (formatos, motor, DOCX/PPTX/XLSX, extracción de texto de PDF) y el límite semanal.

Las conversiones **a PDF no tienen cobertura automatizada**: `expo-print` necesita un WebView real, que no existe en Jest. Las demás rutas se prueban con archivos reales: las pruebas arman el OOXML (ZIP con XML adentro) y un `.pptx` generado con la propia librería.

## Estructura

```
src/
  app/             Pantallas (expo-router): _layout.tsx, index.tsx y pro.tsx
  conversiones/    Motor de conversión y sus pruebas
  hooks/           useLimite.tsx: conexión con la tienda y estado del límite
  compras.ts       Compra única de Pro con expo-iap
  limite.ts        Contador semanal y estado Pro
scripts/           Generación de iconos
types/             Declaraciones de tipos de terceros
```

## Builds (EAS)

`eas.json` define tres perfiles:

| Perfil | Formato | Uso |
| --- | --- | --- |
| `development` | APK | Build de desarrollo con dev client |
| `preview` | APK | Distribución interna |
| `production` | App Bundle | Publicación en Play Store |

```bash
eas build --profile preview --platform android
```

> El perfil `development` activa `developmentClient: true`, y eso exige `expo-dev-client` en las dependencias. Hoy no está instalado: agregalo con `npx expo install expo-dev-client` antes de usar ese perfil.

## Licencia

MIT — ver [LICENSE](LICENSE).
