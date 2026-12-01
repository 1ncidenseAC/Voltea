import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  LIMITE_SEMANAL,
  leerEstado,
  marcarPro,
  quitarPro,
  registrarConversion,
} from './limite';

/**
 * Pruebas del limite de conversiones.
 *
 * Es la logica que decide si el usuario puede convertir o tiene que pagar,
 * asi que las aristas (reinicio de semana, Pro, agotamiento) van cubiertas.
 */

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('limite de conversiones', () => {
  it('empieza con el limite completo', async () => {
    const estado = await leerEstado();

    expect(estado.usadas).toBe(0);
    expect(estado.limite).toBe(LIMITE_SEMANAL);
    expect(estado.restantes).toBe(LIMITE_SEMANAL);
    expect(estado.pro).toBe(false);
    expect(estado.puedeConvertir).toBe(true);
  });

  it('descuenta una conversion por cada uso', async () => {
    await registrarConversion();
    await registrarConversion();

    const estado = await leerEstado();

    expect(estado.usadas).toBe(2);
    expect(estado.restantes).toBe(LIMITE_SEMANAL - 2);
    expect(estado.puedeConvertir).toBe(true);
  });

  it('bloquea cuando se agota el limite', async () => {
    for (let i = 0; i < LIMITE_SEMANAL; i++) {
      await registrarConversion();
    }

    const estado = await leerEstado();

    expect(estado.usadas).toBe(LIMITE_SEMANAL);
    expect(estado.restantes).toBe(0);
    expect(estado.puedeConvertir).toBe(false);
  });

  it('no deja pasar del limite, aunque se registre de más', async () => {
    for (let i = 0; i < LIMITE_SEMANAL + 5; i++) {
      await registrarConversion();
    }

    const estado = await leerEstado();

    expect(estado.restantes).toBe(0);
    expect(estado.puedeConvertir).toBe(false);
  });

  it('el usuario Pro no gasta conversiones', async () => {
    await marcarPro();

    const antes = await registrarConversion();
    const despues = await registrarConversion();

    expect(antes.pro).toBe(true);
    expect(despues.usadas).toBe(0);
    expect(despues.restantes).toBe(LIMITE_SEMANAL);
    expect(despues.puedeConvertir).toBe(true);
  });

  it('volver a ser gratis restaura el limite', async () => {
    await marcarPro();
    await quitarPro();

    const estado = await leerEstado();

    expect(estado.pro).toBe(false);
    expect(estado.puedeConvertir).toBe(true);
  });

  it('el contador se reinicia cuando cambia el periodo', async () => {
    await registrarConversion();

    // Se simula que el contador es de la semana pasada.
    await AsyncStorage.multiSet([
      ['voltea.contador', '7'],
      ['voltea.periodo.contador', '2000-01-03T00:00:00.000Z'],
    ]);

    const estado = await leerEstado();

    expect(estado.usadas).toBe(0);
    expect(estado.restantes).toBe(LIMITE_SEMANAL);
  });
});
