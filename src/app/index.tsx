import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLimite } from '@/hooks/useLimite';
import { diasParaRenovar, registrarConversion } from '@/limite';
import { convertir, type ResultadoConversion } from '@/conversiones/motor';
import {
  conversionesDesde,
  formatoDesdeExtension,
  type Conversion,
  type FormatoEntrada,
} from '@/conversiones/formatos';

/**
 * Pantalla principal: elegir un archivo, ver a que se puede convertir y
 * convertirlo.
 *
 * Todo el estilo es funcional: tipografia del sistema, alineacion y
 * separaciones. Sin paleta propia ni decoraciones.
 */
export default function PantallaInicio() {
  const { estado, recargar } = useLimite();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [archivo, setArchivo] = useState<{
    uri: string;
    nombre: string;
    extension: string;
  } | null>(null);
  const [formato, setFormato] = useState<FormatoEntrada | null>(null);
  const [convertiendo, setConvirtiendo] = useState(false);
  const [resultado, setResultado] = useState<ResultadoConversion | null>(null);
  const [error, setError] = useState<string | null>(null);

  const opciones = formato ? conversionesDesde(formato) : [];

  const elegirArchivo = useCallback(async () => {
    setError(null);
    setResultado(null);

    const picked = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (picked.canceled) return;

    const elegido = picked.assets[0];
    const extension = (elegido.name.split('.').pop() ?? '').toLowerCase();
    const detectado = formatoDesdeExtension(extension);

    if (!detectado) {
      setArchivo(null);
      setFormato(null);
      setError(
        `El formato .${extension} todavia no esta soportado. ` +
          'Voltea convierte Word, Excel, PowerPoint, PDF e imagenes.'
      );
      return;
    }

    setArchivo({
      uri: elegido.uri,
      nombre: elegido.name,
      extension,
    });
    setFormato(detectado);
  }, []);

  const hacerConversion = useCallback(
    async (conversion: Conversion) => {
      if (!archivo) return;

      if (estado && !estado.puedeConvertir) {
        Alert.alert(
          'Limite alcanzado',
          `Usaste tus ${estado.limite} conversiones de la semana. ` +
            'Desbloquea el uso ilimitado con una sola compra.'
        );
        return;
      }

      setConvirtiendo(true);
      setError(null);
      setResultado(null);

      try {
        const salida = await convertir(archivo.uri, archivo.nombre, conversion);
        setResultado(salida);

        // El limite se descuenta recien cuando la conversion funciono.
        await registrarConversion();
        await recargar();
      } catch (fallo) {
        console.error(fallo);
        setError(
          fallo instanceof Error
            ? fallo.message
            : 'No se pudo convertir el archivo.'
        );
      } finally {
        setConvirtiendo(false);
      }
    },
    [archivo, estado, recargar]
  );

  return (
    <ScrollView
      style={styles.pantalla}
      contentContainerStyle={[
        styles.contenido,
        { paddingBottom: insets.bottom + 24 },
      ]}
    >
      <Text style={styles.titulo}>Voltea</Text>
      <Text style={styles.subtitulo}>
        Convierte tus archivos en el telefono. No se suben a ningun servidor.
      </Text>

      <Pressable
        style={({ pressed }) => [styles.boton, pressed && styles.botonPulsado]}
        onPress={elegirArchivo}
        disabled={convertiendo}
      >
        <Text style={styles.botonTexto}>Elegir archivo</Text>
      </Pressable>

      {archivo ? (
        <View style={styles.bloque}>
          <Text style={styles.etiqueta}>Archivo</Text>
          <Text style={styles.valor}>{archivo.nombre}</Text>
        </View>
      ) : null}

      {opciones.length > 0 ? (
        <View style={styles.bloque}>
          <Text style={styles.etiqueta}>Convertir a</Text>
          {opciones.map((conversion) => (
            <Pressable
              key={`${conversion.desde}-${conversion.hacia}`}
              style={({ pressed }) => [
                styles.opcion,
                pressed && styles.opcionPulsada,
              ]}
              onPress={() => hacerConversion(conversion)}
              disabled={convertiendo}
            >
              <Text style={styles.opcionTexto}>{conversion.etiqueta}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {convertiendo ? (
        <View style={styles.bloque}>
          <ActivityIndicator />
          <Text style={styles.nota}>Convirtiendo...</Text>
        </View>
      ) : null}

      {resultado ? (
        <View style={styles.bloque}>
          <Text style={styles.etiqueta}>Listo</Text>
          <Text style={styles.valor}>{resultado.nombre}</Text>
          {resultado.paginas ? (
            <Text style={styles.nota}>{resultado.paginas} paginas</Text>
          ) : null}
          <Resultado uri={resultado.uri} />
        </View>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {estado ? (
        <View style={styles.bloque}>
          <Text style={styles.etiqueta}>Uso</Text>
          <Text style={styles.valor}>
            {estado.pro
              ? 'Ilimitado (Pro)'
              : `${estado.usadas} de ${estado.limite} esta semana`}
          </Text>
          {!estado.pro ? (
            <Text style={styles.nota}>
              {estado.restantes === 1
                ? 'Te queda 1 conversion'
                : `Te quedan ${estado.restantes} conversiones`}
              {` · Se renueva en ${diasParaRenovar()} dias.`}
            </Text>
          ) : null}

          {!estado.pro ? (
            <Pressable
              style={({ pressed }) => [
                styles.enlace,
                pressed && styles.enlacePulsado,
              ]}
              onPress={() => router.push('/pro')}
            >
              <Text style={styles.enlaceTexto}>
                Quitar el limite con una sola compra
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

/** Botones para previsualizar y compartir el archivo generado. */
function Resultado({ uri }: { uri: string }) {
  const [mensaje, setMensaje] = useState<string | null>(null);

  return (
    <View style={styles.acciones}>
      <Pressable
        style={({ pressed }) => [styles.boton, pressed && styles.botonPulsado]}
        onPress={async () => {
          const { File } = await import('expo-file-system');
          try {
            await File.preview(new File(uri));
          } catch (fallo) {
            console.warn(fallo);
            setMensaje('No se pudo abrir la vista previa.');
          }
        }}
      >
        <Text style={styles.botonTexto}>Abrir</Text>
      </Pressable>

      <Pressable
        style={({ pressed }) => [styles.boton, pressed && styles.botonPulsado]}
        onPress={async () => {
          const Sharing = await import('expo-sharing');
          try {
            if (!(await Sharing.isAvailableAsync())) {
              setMensaje('Compartir no esta disponible en este dispositivo.');
              return;
            }
            await Sharing.shareAsync(uri);
          } catch (fallo) {
            console.warn(fallo);
            setMensaje('No se pudo compartir.');
          }
        }}
      >
        <Text style={styles.botonTexto}>Compartir</Text>
      </Pressable>

      {mensaje ? <Text style={styles.nota}>{mensaje}</Text> : null}
    </View>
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
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 4,
  },
  subtitulo: {
    fontSize: 15,
    color: '#555555',
    marginBottom: 24,
    lineHeight: 21,
  },
  boton: {
    borderWidth: 1,
    borderColor: '#111111',
    borderRadius: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 8,
  },
  botonPulsado: {
    backgroundColor: '#f0f0f0',
  },
  botonTexto: {
    fontSize: 15,
    fontWeight: '600',
  },
  bloque: {
    marginTop: 24,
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
  nota: {
    fontSize: 13,
    color: '#666666',
    marginTop: 4,
  },
  opcion: {
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#dddddd',
    borderRadius: 6,
    marginBottom: 8,
  },
  opcionPulsada: {
    backgroundColor: '#f7f7f7',
  },
  opcionTexto: {
    fontSize: 15,
  },
  acciones: {
    marginTop: 16,
  },
  enlace: {
    marginTop: 12,
    paddingVertical: 10,
  },
  enlacePulsado: {
    opacity: 0.6,
  },
  enlaceTexto: {
    fontSize: 15,
    color: '#111111',
    textDecorationLine: 'underline',
  },
  error: {
    marginTop: 20,
    fontSize: 14,
    color: '#b00020',
    lineHeight: 20,
  },
});
