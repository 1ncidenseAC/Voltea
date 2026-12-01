import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import {
  conectar,
  desconectar,
  escucharCompras,
  restaurarCompras,
  type EstadoConexion,
} from '@/compras';
import {
  leerEstado,
  marcarPro,
  quitarPro,
  type EstadoLimite,
} from '@/limite';

/**
 * Estado del limite y de la compra Pro, compartido por toda la app.
 *
 * La conexion con la tienda vive ACA, en un solo lugar, y no en cada
 * pantalla. Si cada pantalla abriera su propia conexion, al volver de la
 * pantalla de compra se cerraria la conexion de la pantalla principal:
 * `finishTransaction` fallaria y Android devolveria el dinero de la compra a
 * los 72 horas. Ademas, con dos listeners la transaccion se finalizaria dos
 * veces.
 */

type ContextoLimite = {
  /** Estado actual del limite. Null mientras se lee. */
  estado: EstadoLimite | null;
  /** Estado de la conexion con la tienda. */
  conexion: EstadoConexion;
  /** Si se pudo conectar con la tienda. */
  conectado: boolean;
  /** Vuelve a leer el estado. */
  recargar: () => Promise<void>;
};

const Contexto = createContext<ContextoLimite | null>(null);

/**
 * Abre la conexion con la tienda, restaura compras previas y escucha las
 * compras que se confirmen.
 */
export function ProveedorLimite({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoLimite | null>(null);
  const [conexion, setConexion] = useState<EstadoConexion>('iniciando');

  const conectado = conexion === 'conectado';

  const recargar = useCallback(async () => {
    setEstado(await leerEstado());
  }, []);

  useEffect(() => {
    let vigente = true;

    (async () => {
      const resultado = await conectar();
      if (!vigente) return;
      setConexion(resultado);

      if (resultado === 'conectado') {
        try {
          // Si el usuario ya habia comprado Pro en otro dispositivo, la
          // compra se restaura sola al abrir la app.
          const compras = await restaurarCompras();
          if (compras.length > 0) {
            await marcarPro();
          } else {
            await quitarPro();
          }
        } catch (error) {
          console.warn('No se pudieron restaurar las compras:', error);
        }
      }

      if (vigente) await recargar();
    })();

    return () => {
      vigente = false;
      void desconectar();
    };
  }, [recargar]);

  // Las compras confirmadas en segundo plano actualizan el estado.
  useEffect(() => {
    if (!conectado) return;

    const quitar = escucharCompras(async () => {
      await marcarPro();
      await recargar();
    });

    return quitar;
  }, [conectado, recargar]);

  return (
    <Contexto.Provider value={{ estado, conexion, conectado, recargar }}>
      {children}
    </Contexto.Provider>
  );
}

/**
 * Devuelve el estado del limite.
 *
 * Solo se puede usar dentro de `ProveedorLimite`, que es quien abre la
 * conexion con la tienda.
 */
export function useLimite(): ContextoLimite {
  const contexto = useContext(Contexto);

  if (!contexto) {
    throw new Error('useLimite se uso fuera de ProveedorLimite.');
  }

  return contexto;
}
