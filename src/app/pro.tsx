import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as IAP from 'expo-iap';

import {
  buscarProductoPro,
  comprarPro,
  precio,
} from '@/compras';
import { useLimite } from '@/hooks/useLimite';

/**
 * Pantalla de compra del desbloqueo permanente.
 *
 * Es un no consumible: se paga una vez y no hay suscripcion ni renovacion.
 *
 * La conexion con la tienda la abre `ProveedorLimite`, no esta pantalla: si
 * cada pantalla abriera la suya, al volver de aca se cerraria la conexion de
 * la pantalla principal y la compra no se podria finalizar.
 */
export default function PantallaPro() {
  const { estado, conexion, recargar } = useLimite();
  const insets = useSafeAreaInsets();

  const [producto, setProducto] = useState<IAP.Product | null>(null);
  const [comprando, setComprando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (conexion !== 'conectado') return;

    let vigente = true;

    (async () => {
      try {
        const encontrado = await buscarProductoPro();
        if (vigente) {
          setProducto(encontrado);
        }
      } catch (fallo) {
        console.warn(fallo);
        if (vigente) setError('No se pudo cargar el producto.');
      }
    })();

    return () => {
      vigente = false;
    };
  }, [conexion]);

  const comprar = useCallback(async () => {
    setComprando(true);
    setError(null);
    try {
      await comprarPro();
    } catch (fallo) {
      console.error(fallo);
      const mensaje =
        fallo instanceof Error ? fallo.message : 'No se pudo completar la compra.';
      // El usuario cancelando no es un error que valga la pena mostrar.
      if (!/cancel/i.test(mensaje)) {
        setError(mensaje);
      }
    } finally {
      setComprando(false);
    }
  }, []);

  useEffect(() => {
    if (estado?.pro) {
      recargar();
    }
  }, [estado?.pro, recargar]);

  return (
    <ScrollView
      style={styles.pantalla}
      contentContainerStyle={[
        styles.contenido,
        { paddingBottom: insets.bottom + 24 },
      ]}
    >
      <Text style={styles.titulo}>Voltea Pro</Text>
      <Text style={styles.subtitulo}>
        Una sola compra. Conversiones ilimitadas, sin suscripcion ni
        renovaciones.
      </Text>

      {estado?.pro ? (
        <View style={styles.bloque}>
          <Text style={styles.valor}>Ya tenes Pro activado.</Text>
          <Text style={styles.nota}>
            Las compras se guardan en tu cuenta de Google, asi que tu
            desbloqueo vuelve en cualquier telefono donde inicies sesion.
          </Text>
        </View>
      ) : (
        <View style={styles.bloque}>
          {conexion === 'iniciando' ? (
            <ActivityIndicator />
          ) : conexion === 'sin-tienda' ? (
            <Text style={styles.nota}>Este dispositivo no tiene Google Play.</Text>
          ) : conexion === 'error' ? (
            <Text style={styles.nota}>No se pudo conectar con Google Play.</Text>
          ) : producto ? (
            <>
              <Text style={styles.etiqueta}>Precio</Text>
              <Text style={styles.precio}>{precio(producto)}</Text>
            </>
          ) : (
            <Text style={styles.nota}>Producto no disponible.</Text>
          )}

          <Pressable
            style={({ pressed }) => [
              styles.boton,
              pressed && styles.botonPulsado,
              (conexion !== 'conectado' || comprando || !producto) &&
                styles.botonInactivo,
            ]}
            onPress={comprar}
            disabled={conexion !== 'conectado' || comprando || !producto}
          >
            <Text style={styles.botonTexto}>
              {comprando ? 'Procesando...' : 'Desbloquear todo'}
            </Text>
          </Pressable>
        </View>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  contenido: {
    padding: 20,
    paddingTop: 12,
  },
  titulo: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
  },
  subtitulo: {
    fontSize: 15,
    color: '#555555',
    marginBottom: 24,
    lineHeight: 21,
  },
  bloque: {
    marginTop: 16,
  },
  etiqueta: {
    fontSize: 13,
    fontWeight: '700',
    color: '#666666',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  valor: {
    fontSize: 16,
    marginBottom: 4,
  },
  precio: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 16,
  },
  nota: {
    fontSize: 13,
    color: '#666666',
    marginTop: 4,
    lineHeight: 19,
  },
  boton: {
    borderWidth: 1,
    borderColor: '#111111',
    borderRadius: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginTop: 16,
  },
  botonPulsado: {
    backgroundColor: '#f0f0f0',
  },
  botonInactivo: {
    borderColor: '#cccccc',
  },
  botonTexto: {
    fontSize: 15,
    fontWeight: '600',
  },
  error: {
    marginTop: 20,
    fontSize: 14,
    color: '#b00020',
    lineHeight: 20,
  },
});
