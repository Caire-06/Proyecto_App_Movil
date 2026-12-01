import AsyncStorage from '@react-native-async-storage/async-storage';
import { obtenerSesion } from '../guardado/guardadoAcceso';
import { listarProductos, URL_BASE } from './api';
import { fuenteImagen } from '../utilidades/imagenesProducto';

// El correo evita reutilizar un carrito ajeno si Render reinicia los IDs.
export async function claveCarrito() {
  const s = await obtenerSesion();
  if (!s?.id || !s?.correo || s.rol !== 'cliente') throw new Error('Inicia sesión como cliente.');
  return `@productos_carrito_${encodeURIComponent(URL_BASE)}_${s.id}_${s.correo.trim().toLowerCase()}`;
}
export async function leerCarrito(clave) {
  const texto = await AsyncStorage.getItem(clave);
  return texto ? JSON.parse(texto) : [];
}
export async function sincronizarCarrito(clave) {
  const items = await leerCarrito(clave);
  if (!items.length) return {items, cambio: false};
  const productos = await listarProductos();
  if (!Array.isArray(productos)) throw new Error('No se pudo verificar el catálogo.');
  const mapa = new Map(productos.map(p => [String(p.id), p]));
  const nuevos = items.flatMap(i => {
    const p = mapa.get(String(i.id));
    if (!p || !p.activo || Number(p.stock) <= 0) return [];
    return [{...i, ...p, id: String(p.id), cantidad: Math.min(Number(i.cantidad), Number(p.stock)), foto: fuenteImagen(p.imagen) || require('../../assets/logo-sautex.png')}];
  });
  const cambio = nuevos.length !== items.length || nuevos.some((p, n) => p.id !== items[n].id || p.cantidad !== items[n].cantidad || Number(p.precio) !== Number(items[n].precio));
  await AsyncStorage.setItem(clave, JSON.stringify(nuevos));
  return {items: nuevos, cambio};
}
