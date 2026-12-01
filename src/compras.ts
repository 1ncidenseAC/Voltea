import * as IAP from 'expo-iap';

/**
 * Compra unica permanente que elimina el limite de conversiones.
 *
 * expo-iap es un producto no consumible: se paga una vez y desbloquea para
 * siempre. El backend de Play no es obligatorio para un no consumible: la
 * misma documentacion de Google acepta apps "client-only" usando
 * `BillingClient.acknowledgePurchase()`, que es lo que hace `finishTransaction`
 * con `isConsumable: false`.
 *
 * IMPORTANTE: si no se llama a `finishTransaction` dentro de las 72 horas,
 * Android reembolsa la compra automaticamente. Por eso se finaliza siempre,
 * incluso sin backend de verificacion.
 */

/** Id del producto en Google Play Console. */
export const ID_PRODUCTO_PRO = 'voltea_pro';

/** Tipo de conexion con la tienda. */
export type EstadoConexion = 'iniciando' | 'conectado' | 'error' | 'sin-tienda';

/** Se llama cuando una compra se confirma. */
export type AlConfirmar = (producto: IAP.Purchase) => void | Promise<void>;

/**
 * Registra el listener de compras.
 *
 * Se registra una sola vez, al arrancar la app, y no dentro de la funcion de
 * compra: las compras pueden completarse en segundo plano (por ejemplo, el
 * usuario confirmo con Google Pay y volvio a la app mas tarde), y ese evento
 * llega al listener aunque la app se haya cerrado.
 */
export function escucharCompras(alConfirmar: AlConfirmar): () => void {
  const subscription = IAP.purchaseUpdatedListener((compra) => {
    void (async () => {
      try {
        // Finalizar es lo que evita el reembolso automatico de Android a las
        // 72 horas. Se hace siempre, incluso sin backend.
        await IAP.finishTransaction({ purchase: compra, isConsumable: false });
        await alConfirmar(compra);
      } catch (error) {
        console.warn('No se pudo finalizar la compra:', error);
      }
    })();
  });

  return () => subscription.remove();
}

/**
 * Inicia la conexion con la tienda.
 *
 * Devuelve 'sin-tienda' cuando el dispositivo no tiene Play Store (o el
 * build no lo incluye), que es un caso normal en emulador.
 */
export async function conectar(): Promise<EstadoConexion> {
  try {
    const ok = await IAP.initConnection();
    return ok ? 'conectado' : 'error';
  } catch {
    return 'sin-tienda';
  }
}

/** Cierra la conexion con la tienda. */
export async function desconectar(): Promise<void> {
  try {
    await IAP.endConnection();
  } catch {
    // Si nunca se conecto, no hay nada que cerrar.
  }
}

/**
 * Precio formateado del producto, listo para mostrar.
 *
 * Android e iOS exponen `displayPrice` con el precio ya formateado en la
 * moneda local.
 */
export function precio(producto: IAP.Product): string {
  return producto.displayPrice ?? '';
}

/**
 * Busca el producto de Pro en la tienda.
 *
 * `fetchProducts` devuelve el mismo tipo para productos y suscripciones, asi
 * que se filtra por `type === 'in-app'`: lo que se busca es un producto
 * comprable una vez, no una suscripcion.
 */
export async function buscarProductoPro(): Promise<IAP.Product | null> {
  const productos = await IAP.fetchProducts({
    skus: [ID_PRODUCTO_PRO],
    type: 'in-app',
  });

  if (!productos) return null;

  const encontrado = productos.find(
    (p) => 'id' in p && p.id === ID_PRODUCTO_PRO && p.type === 'in-app'
  );

  return (encontrado as IAP.Product) ?? null;
}

/**
 * Lanza la compra del desbloqueo permanente.
 *
 * La compra se resuelve por el listener registrado con `escucharCompras`.
 */
export async function comprarPro(): Promise<void> {
  const producto = await buscarProductoPro();
  if (!producto) {
    throw new Error('El producto no esta disponible en la tienda.');
  }

  await IAP.requestPurchase({
    request: {
      apple: { sku: ID_PRODUCTO_PRO },
      google: { skus: [ID_PRODUCTO_PRO] },
    },
    type: 'in-app',
  });
}

/**
 * Busca compras previas del usuario (restaurar compras).
 *
 * Devuelve las compras ya pagadas. Se usa al abrir la app: si el usuario
 * compro Pro en otro dispositivo, el estado se restaura.
 */
export async function restaurarCompras(): Promise<IAP.Purchase[]> {
  const compras = await IAP.getAvailablePurchases();
  return compras.filter(
    (compra) =>
      'productId' in compra && compra.productId === ID_PRODUCTO_PRO
  );
}
