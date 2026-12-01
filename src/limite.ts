import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

/**
 * Limite de conversiones y compra unica que lo elimina.
 *
 * El contador vive en el dispositivo (AsyncStorage) y el estado "Pro" en
 * SecureStore, que guarda el dato cifrado. En la v1 no hay backend, asi que
 * el limite es blando: reinstalar la app o borrar los datos lo reinicia.
 * Cuando se sume el backend, el contador pasa a ser autoridad del servidor y
 * esto queda como cache local.
 */

const CLAVE_CONTADOR = 'voltea.contador';
const CLAVE_PRO = 'voltea_pro';
const CLAVE_PERIODO = 'voltea.periodo.contador';

/** Cuantas conversiones gratis se permiten por semana. */
export const LIMITE_SEMANAL = 10;

/** Cuando se renueva el limite. */
const DIAS_POR_SEMANA = 7;

export type EstadoLimite = {
  /** Cuantas conversiones se usaron en el periodo actual. */
  usadas: number;
  /** Cuantas se permiten en total. */
  limite: number;
  /** Si el usuario ya compro el desbloqueo permanente. */
  pro: boolean;
  /** Cuantas le quedan. */
  restantes: number;
  /** Si ya puede convertir (o sea, le quedan o es pro). */
  puedeConvertir: boolean;
};

/** Clave del periodo: semana en curso, en ISO. */
function periodoActual(): string {
  const ahora = new Date();
  // Arranco de la semana (lunes) para que el periodo sea estable.
  const diaSemana = (ahora.getDay() + 6) % 7;
  const inicio = new Date(ahora);
  inicio.setDate(ahora.getDate() - diaSemana);
  inicio.setHours(0, 0, 0, 0);
  return inicio.toISOString();
}

/** Lee el estado actual del limite. */
export async function leerEstado(): Promise<EstadoLimite> {
  const [contador, periodo, pro] = await Promise.all([
    AsyncStorage.getItem(CLAVE_CONTADOR),
    AsyncStorage.getItem(CLAVE_PERIODO),
    leerPro(),
  ]);

  const esPro = pro;

  // Si cambio la semana (o no hay dato), el contador vuelve a cero.
  const periodoVigente = periodoActual();
  const usadas = periodo === periodoVigente ? Number(contador ?? 0) : 0;

  const restantes = Math.max(0, LIMITE_SEMANAL - usadas);

  return {
    usadas,
    limite: LIMITE_SEMANAL,
    pro: esPro,
    restantes,
    puedeConvertir: esPro || restantes > 0,
  };
}

/**
 * Registra una conversion y devuelve el estado resultante.
 *
 * Se llama DESPUES de convertir con exito: si la conversion falla, el
 * usuario no gasta una conversion.
 */
export async function registrarConversion(): Promise<EstadoLimite> {
  const estado = await leerEstado();

  if (estado.pro) return estado;

  const periodo = periodoActual();
  const usadas = estado.usadas + 1;

  await AsyncStorage.multiSet([
    [CLAVE_CONTADOR, String(usadas)],
    [CLAVE_PERIODO, periodo],
  ]);

  return { ...estado, usadas, restantes: Math.max(0, LIMITE_SEMANAL - usadas) };
}

/** Marca al usuario como Pro (tras una compra verificada). */
export async function marcarPro(): Promise<void> {
  await SecureStore.setItemAsync(CLAVE_PRO, 'true');
}

/** Borra el estado de Pro. Se usa al restaurar compras sin resultado. */
export async function quitarPro(): Promise<void> {
  await SecureStore.deleteItemAsync(CLAVE_PRO);
}

/**
 * Lee el estado Pro.
 *
 * SecureStore puede fallar si el dispositivo no esta desbloqueado o si el
 * keystore no esta disponible: en ese caso se trata como "no Pro", que es el
 * estado conservative (el usuario tiene que volver a comprar).
 */
async function leerPro(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(CLAVE_PRO)) === 'true';
  } catch (error) {
    console.warn('No se pudo leer el estado Pro:', error);
    return false;
  }
}

/** Dias que faltan para que se renueve el limite. */
export function diasParaRenovar(): number {
  const diasTranscurridos = (new Date().getDay() + 6) % 7;
  return DIAS_POR_SEMANA - diasTranscurridos;
}
