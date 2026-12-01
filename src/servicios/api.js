import { NativeModules, Platform } from 'react-native';
import { obtenerSesion, borrarSesionLocal } from '../guardado/guardadoAcceso';

let alExpirar = null;
export function configurarSesionExpirada(fn) { alExpirar = fn; }
const PUERTO = 8080;

// Si la detección automática no funciona (por ejemplo, con Expo en modo túnel),
// escribe aquí la IP de tu PC. Ejemplo: '192.168.1.25'
const IP_MANUAL = '';

// Busca la IP de la PC donde está corriendo el backend.
// En el emulador suele ser 10.0.2.2 y en el celular es la IP de la red local.
function obtenerHost() {
  if (IP_MANUAL.trim() !== '') {
    return IP_MANUAL.trim();
  }

  const sourceCode = NativeModules.SourceCode;
  const scriptURL = sourceCode?.scriptURL || sourceCode?.getConstants?.().scriptURL;

  if (typeof scriptURL === 'string' && scriptURL.startsWith('http')) {
    const autoridad = scriptURL.split('://')[1]?.split('/')[0] || '';
    const host = autoridad.split(':')[0];

    if (host && host !== 'localhost' && host !== '127.0.0.1' && !host.startsWith('[')) {
      return host;
    }
  }

  return Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
}

export const URL_BASE =
  'https://proyecto-app-movil-backend.onrender.com';

// Lee el token guardado dentro de la sesión.
export async function obtenerToken() {
  try {
    const sesion = await obtenerSesion();
    return sesion?.token || null;
  } catch (error) {
    return null;
  }
}

// Solo se admiten respuestas JSON; nunca mostramos HTML ni texto de un proxy.
async function leerRespuesta(respuesta) {
  const texto = await respuesta.text();
  if (!texto.trim()) return { datos: null, valido: respuesta.status === 204 || respuesta.status === 205 };
  try {
    return { datos: JSON.parse(texto), valido: true };
  } catch {
    return { datos: null, valido: false };
  }
}

function mensajeSeguro(datos, estado) {
  if (estado >= 500) return 'El servidor no está disponible temporalmente. Inténtalo nuevamente más tarde.';
  if (estado === 429) return 'Demasiadas solicitudes. Inténtalo nuevamente más tarde.';
  const mensaje = datos?.mensaje || datos?.message || datos?.error;
  if (typeof mensaje === 'string' && mensaje.trim() && mensaje.length <= 300 && !/[<>]/.test(mensaje) && !/stack trace|exception|java\.|org\.springframework|jdbc:|SQLSTATE/i.test(mensaje)) {
    return mensaje.trim();
  }
  if (estado === 401) return 'No se pudo autenticar. Verifica tus credenciales o inicia sesión nuevamente.';
  if (estado === 403) return 'No tienes permiso para realizar esta operación.';
  if (estado === 404) return 'No se encontró el recurso solicitado.';
  return 'No se pudo completar la operación. Inténtalo nuevamente.';
}

// Función general para llamar al backend.
export async function solicitar(ruta, opciones = {}) {
  const { metodo = 'GET', cuerpo = null, conToken = true } = opciones;
  const cabeceras = { 'Content-Type': 'application/json', Accept: 'application/json' };

  let token = null;
  if (conToken) {
    token = await obtenerToken();
    if (token) cabeceras.Authorization = `Bearer ${token}`;
  }

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), 90000);
  let respuesta, lectura;
  try {
    respuesta = await fetch(`${URL_BASE}${ruta}`, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo === null ? undefined : JSON.stringify(cuerpo),
      signal: controlador.signal,
    });
    lectura = await leerRespuesta(respuesta);
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('El servidor tardó demasiado en responder. Inténtalo nuevamente.');
    }
    throw new Error('No se pudo conectar con SAUTEX. Verifica tu conexión a internet e inténtalo nuevamente.');
  } finally {
    clearTimeout(temporizador);
  }

  const { datos, valido } = lectura;
  if (!respuesta.ok || !valido) {
    if (respuesta.status === 401 && valido && conToken && token && token === await obtenerToken()) {
      await borrarSesionLocal();
      alExpirar?.();
    }
    const mensaje = !valido
      ? 'El servidor de SAUTEX no está disponible o devolvió una respuesta inesperada. Inténtalo nuevamente más tarde.'
      : mensajeSeguro(datos, respuesta.status);
    const error = new Error(mensaje);
    error.estado = respuesta.status;
    error.datos = valido && respuesta.status < 500 ? datos : null;
    throw error;
  }
  return datos;
}

// Inicia sesión con correo y contraseña.
export function iniciarSesion(correo, clave) {
  return solicitar('/api/auth/login', {
    metodo: 'POST',
    cuerpo: { correo, clave },
    conToken: false,
  });
}

// Registra un cliente nuevo en el backend.
export function registrarUsuario(datos) {
  return solicitar('/api/auth/registro', {
    metodo: 'POST',
    cuerpo: datos,
    conToken: false,
  });
}

// Lista los usuarios. Solo funciona con una sesión de administrador.
export function listarUsuarios() {
  return solicitar('/api/usuarios');
}

// Crea un usuario con el rol indicado. Solo administrador.
export function crearUsuario(datos) {
  return solicitar('/api/usuarios', {
    metodo: 'POST',
    cuerpo: datos,
  });
}

// Actualiza los datos de un usuario por su id. Solo administrador.
export function actualizarUsuario(id, datos) {
  return solicitar(`/api/usuarios/${id}`, {
    metodo: 'PUT',
    cuerpo: datos,
  });
}

// Elimina un usuario por su id. Solo administrador.
export function eliminarUsuario(id) {
  return solicitar(`/api/usuarios/${id}`, {
    metodo: 'DELETE',
  });
}

// Datos del usuario que tiene la sesión iniciada.
export function obtenerPerfil() {
  return solicitar('/api/perfil');
}

// Actualiza nombre, apellido, teléfono, dirección o foto del usuario actual.
export function actualizarPerfil(datos) {
  return solicitar('/api/perfil', {
    metodo: 'PUT',
    cuerpo: datos,
  });
}

// Cambia la contraseña del usuario actual.
export function cambiarClave(claveActual, claveNueva) {
  return solicitar('/api/perfil/clave', {
    metodo: 'PUT',
    cuerpo: { claveActual, claveNueva },
  });
}

// Lista los productos activos. Puede filtrar por categoría o por nombre.
export function listarProductos(categoria, buscar) {
  const parametros = [];
  if (categoria) {
    parametros.push(`categoria=${encodeURIComponent(categoria)}`);
  }
  if (buscar) {
    parametros.push(`buscar=${encodeURIComponent(buscar)}`);
  }
  const consulta = parametros.length > 0 ? `?${parametros.join('&')}` : '';
  return solicitar(`/api/productos${consulta}`, { conToken: false });
}

// Lista las categorías que existen en la base de datos.
export function listarCategorias() {
  return solicitar('/api/productos/categorias', { conToken: false });
}

// Lista las categorías con su descripción. Solo admin o almacén.
export function listarCategoriasCompletas() {
  return solicitar('/api/categorias');
}

// Crea una categoría nueva. Solo administrador.
export function crearCategoria(datos) {
  return solicitar('/api/categorias', {
    metodo: 'POST',
    cuerpo: datos,
  });
}

// Lista todos los productos, incluidos los dados de baja. Solo administrador.
export function listarTodosLosProductos() {
  return solicitar('/api/productos/todos');
}

// Crea un producto nuevo. Solo admin o almacén.
export function crearProducto(datos) {
  return solicitar('/api/productos', {
    metodo: 'POST',
    cuerpo: datos,
  });
}

// Actualiza un producto existente. Solo admin o almacén.
export function actualizarProducto(id, datos) {
  return solicitar(`/api/productos/${id}`, {
    metodo: 'PUT',
    cuerpo: datos,
  });
}

// Da de baja un producto. Solo admin o almacén.
export function eliminarProducto(id) {
  return solicitar(`/api/productos/${id}`, {
    metodo: 'DELETE',
  });
}

// Resumen real del almacén para el panel principal.
export function obtenerResumenAlmacen() {
  return solicitar('/api/almacen/resumen');
}

// Registra una entrada de productos y actualiza el stock.
export function registrarEntrada(datos) {
  return solicitar('/api/almacen/entradas', {
    metodo: 'POST',
    cuerpo: datos,
  });
}

// Lista el kardex de entradas y salidas. Puede filtrar por producto o tipo.
export function listarMovimientos(productoId, tipo) {
  const parametros = [];
  if (productoId) {
    parametros.push(`productoId=${encodeURIComponent(productoId)}`);
  }
  if (tipo) {
    parametros.push(`tipo=${encodeURIComponent(tipo)}`);
  }
  const consulta = parametros.length > 0 ? `?${parametros.join('&')}` : '';
  return solicitar(`/api/almacen/movimientos${consulta}`);
}

// Obtiene los datos reales del panel principal. Solo administrador.
export function obtenerResumenDashboard() {
  return solicitar('/api/dashboard/resumen');
}


// Lista todas las ventas registradas. Solo administrador o almacén.

export function listarPedidos(estado) {
  const consulta = estado
    ? `?estado=${encodeURIComponent(estado)}`
    : '';

  return solicitar(`/api/pedidos${consulta}`);
}

// Obtiene el detalle de una venta.
export function obtenerPedido(id) {
  return solicitar(`/api/pedidos/${id}`);
}

// Cambia el estado de una venta.
export function cambiarEstadoPedido(id, estado) {
  return solicitar(`/api/pedidos/${id}/estado`, {
    metodo: 'PATCH',
    cuerpo: { estado },
  });
}

// Obtiene los reportes reales según el período seleccionado.
export function obtenerReporte(periodo) {
  return solicitar(
    `/api/reportes/resumen?periodo=${encodeURIComponent(periodo.toLowerCase())}`
  );
}

export function restaurarUsuario(id) { return solicitar(`/api/usuarios/${id}/restaurar`, {metodo:'PATCH'}); }
