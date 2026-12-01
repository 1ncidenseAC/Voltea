/**
 * Configuracion de Jest.
 *
 * Solo se mockea lo que no funciona en un entorno de pruebas: el
 * almacenamiento y el Keystore.
 */

// AsyncStorage trae su propio mock oficial.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// SecureStore depende del Keystore del sistema: se reemplaza por un mapa en
// memoria con la misma interfaz.
jest.mock('expo-secure-store', () => {
  let almacen = new Map();

  return {
    getItemAsync: jest.fn(async (clave) => almacen.get(clave) ?? null),
    setItemAsync: jest.fn(async (clave, valor) => {
      almacen.set(clave, valor);
    }),
    deleteItemAsync: jest.fn(async (clave) => {
      almacen.delete(clave);
    }),
    __reset: () => {
      almacen = new Map();
    },
  };
});
