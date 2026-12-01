import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const CLAVE_SESION = 'sautex_sesion';
const CLAVE_TOKEN = 'sautex_token';
let tokenWeb = null;
async function leerToken() { return Platform.OS === 'web' ? tokenWeb : SecureStore.getItemAsync(CLAVE_TOKEN); }
async function guardarToken(token) { if (Platform.OS === 'web') tokenWeb = token; else await SecureStore.setItemAsync(CLAVE_TOKEN, token); }
async function borrarToken() { if (Platform.OS === 'web') tokenWeb = null; else await SecureStore.deleteItemAsync(CLAVE_TOKEN); }
export async function guardarSesion(usuario) {
  const { token, ...datos } = usuario;
  if (!token) throw new Error('Sesión inválida. Inicia sesión nuevamente.');
  await guardarToken(token);
  await AsyncStorage.setItem(CLAVE_SESION, JSON.stringify(datos));
}
export async function obtenerSesion() {
  const texto = await AsyncStorage.getItem(CLAVE_SESION);
  if (!texto) return null;
  const datos = JSON.parse(texto);
  // Migra el token antiguo una sola vez al almacenamiento seguro.
  if (datos.token) { await guardarSesion(datos); }
  const token = await leerToken();
  return token ? {...datos, token} : null;
}
export async function borrarSesionLocal() {
  await AsyncStorage.removeItem(CLAVE_SESION);
  await borrarToken();
}
export async function cerrarSesion() {
  const sesion = await obtenerSesion();
  await borrarSesionLocal();
  if (sesion?.token) {
    const { URL_BASE } = await import('../servicios/api');
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 3000);
    try { await fetch(`${URL_BASE}/api/auth/logout`, {method:'POST', headers:{Authorization:`Bearer ${sesion.token}`}, signal:c.signal}); } catch (_) {} finally { clearTimeout(t); }
  }
}
export async function limpiarUsuariosLocales() {
  await AsyncStorage.multiRemove(['sautex_usuarios', 'sautex_recuperacion_local', '@productos_carrito']);
}
