import { usePaginacion, Paginacion } from '../../utilidades/Paginacion';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { listarCategorias, listarProductos } from '../../servicios/api';
import { fuenteImagen } from '../../utilidades/imagenesProducto';

import { claveCarrito } from '../../servicios/carritoService';
const imagenPorDefecto = require('../../../assets/logo-sautex.png');

let colaCarrito = Promise.resolve();
export function agregarAlCarrito(producto, cantidad = 1) {
  const tarea = colaCarrito.then(() => agregarInterno(producto, cantidad));
  colaCarrito = tarea.catch(() => {});
  return tarea;
}
async function agregarInterno(producto, cantidad) {
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > Number(producto?.stock ?? 0)) return {ok:false,mensaje:'Cantidad no disponible.'};
  if (!producto || Number(producto.stock ?? 0) <= 0) {
    return { ok: false, mensaje: 'Este producto no tiene stock disponible.' };
  }

  try {
    const clave = await claveCarrito();
    const datosActuales = await AsyncStorage.getItem(clave);
    const carrito = datosActuales ? JSON.parse(datosActuales) : [];
    const idProd = String(producto.id);
    const indice = carrito.findIndex((item) => String(item.id) === idProd);

    const fotoResuelta =
      producto.foto || fuenteImagen(producto.imagen) || imagenPorDefecto;

    if (indice >= 0) {
      const nuevaCantidad = Number(carrito[indice].cantidad || 1) + cantidad;
      if (nuevaCantidad > Number(producto.stock)) {
        return {
          ok: false,
          mensaje: `Solo hay ${producto.stock} unidades disponibles en stock.`,
        };
      }
      carrito[indice] = {
        ...carrito[indice],
        ...producto,
        id: idProd,
        foto: fotoResuelta,
        cantidad: nuevaCantidad,
      };
    } else {
      carrito.push({
        ...producto,
        id: idProd,
        unidad: producto.unidad || producto.presentacion || producto.categoria || 'Unidad',
        foto: fotoResuelta,
        cantidad,
      });
    }

    await AsyncStorage.setItem(clave, JSON.stringify(carrito));
    return { ok: true, mensaje: `${producto.nombre} se agregó al carrito.` };
  } catch (error) {
    console.error('Error al agregar el producto al carrito:', error);
    return { ok: false, mensaje: 'No se pudo agregar el producto. Inténtalo nuevamente.' };
  }
}

export default function Catalogo() {
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState(['Todos']);
  const [busqueda, setBusqueda] = useState('');
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('Todos');
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');
  const [detalle,setDetalle] = useState(null);
  const [cantidad,setCantidad] = useState(1);
  const [agregando,setAgregando] = useState(false);
  const abrirDetalle = p => {setCantidad(1);setDetalle(p);};
  const agregarDetalle = async()=>{if(agregando || !detalle)return;setAgregando(true);try{const r=await agregarAlCarrito(detalle,cantidad);if(r.ok)setDetalle(null);Alert.alert(r.ok?'Producto agregado':'No se pudo agregar',r.mensaje);}finally{setAgregando(false);}};

  const cargarCatalogo = useCallback(async (mostrarCarga = false) => {
    if (mostrarCarga) {
      setCargando(true);
    }
    try {
      setError('');
      const [respProductos, respCategorias] = await Promise.all([
        listarProductos(),
        listarCategorias().catch(() => []),
      ]);

      const listaProd = Array.isArray(respProductos)
        ? respProductos
        : respProductos?.productos || [];
      setProductos(listaProd);

      const listaCatRaw = Array.isArray(respCategorias)
        ? respCategorias
        : respCategorias?.categorias || [];
      const nombresCat = listaCatRaw
        .map((c) => (typeof c === 'string' ? c : c?.nombre || c?.categoria))
        .filter(Boolean);

      if (nombresCat.length > 0) {
        setCategorias(['Todos', ...new Set(nombresCat)]);
      } else {
        const extraidas = listaProd.map((p) => p.categoria).filter(Boolean);
        setCategorias(['Todos', ...new Set(extraidas)]);
      }
    } catch (e) {
      setError(e.message || 'No se pudo conectar con el servidor para cargar el catálogo.');
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      cargarCatalogo(true);
    }, [cargarCatalogo])
  );

  const refrescar = async () => {
    setRefrescando(true);
    await cargarCatalogo(false);
  };

  const productosFiltrados = useMemo(() => {
    const normalizar = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const texto = normalizar(busqueda.trim());

    return productos.filter((producto) => {
      const nombre = normalizar([producto.nombre,producto.categoria,producto.descripcion].filter(Boolean).join(' '));
      const coincideNombre = nombre.includes(texto);
      const coincideCategoria =
        categoriaSeleccionada === 'Todos' ||
        producto.categoria === categoriaSeleccionada;

      return coincideNombre && coincideCategoria;
    });
  }, [productos, busqueda, categoriaSeleccionada]);

  const manejarAgregar = async (producto) => {
    const resultado = await agregarAlCarrito(producto);
    Alert.alert(resultado.ok ? 'Producto agregado' : 'No se pudo agregar', resultado.mensaje);
  };

  const paginacion = usePaginacion(productosFiltrados, JSON.stringify([busqueda, categoriaSeleccionada]));

  return (
    <View style={styles.fondo}>
      <Text style={styles.titulo}>Catálogo</Text>
      <Text style={styles.subtitulo}>Encuentra los hilos que necesitas</Text>

      <View style={styles.buscador}>
        <Ionicons name="search-outline" size={20} color="#8A93A6" />
        <TextInput
          style={styles.campoBusqueda}
          placeholder="Buscar hilos o categorías..."
          placeholderTextColor="#8A93A6"
          value={busqueda}
          onChangeText={setBusqueda}
          autoCapitalize="none"
          returnKeyType="search"
        />
        {busqueda.length > 0 && (
          <TouchableOpacity onPress={() => setBusqueda('')}>
            <Ionicons name="close-circle" size={20} color="#8A93A6" />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        horizontal
        style={styles.scrollCategorias}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listaCategorias}
      >
        {categorias.map((categoria) => {
          const seleccionada = categoriaSeleccionada === categoria;

          return (
            <TouchableOpacity
              key={categoria}
              style={[styles.chipCategoria, seleccionada && styles.chipSeleccionado]}
              onPress={() => setCategoriaSeleccionada(categoria)}
            >
              <Text
                style={[
                  styles.textoCategoria,
                  seleccionada && styles.textoCategoriaSeleccionada,
                ]}
              >
                {categoria}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {(busqueda.length>0 || categoriaSeleccionada!=='Todos')&&<TouchableOpacity style={{alignSelf:'flex-end',paddingHorizontal:16,paddingVertical:5}} onPress={()=>{setBusqueda('');setCategoriaSeleccionada('Todos');}}><Text style={{color:'#1E65C0',fontWeight:'600'}}>Limpiar filtros</Text></TouchableOpacity>}
      <Text style={styles.contador}>
        {productosFiltrados.length}{' '}
        {productosFiltrados.length === 1 ? 'producto encontrado' : 'productos encontrados'}
      </Text>

      {cargando ? (
        <View style={styles.vacio}>
          <ActivityIndicator size="large" color="#1E65C0" />
          <Text style={styles.mensajeEstado}>Cargando catálogo desde el servidor...</Text>
        </View>
      ) : error !== '' ? (
        <View style={styles.vacio}>
          <Ionicons name="cloud-offline-outline" size={38} color="#D32F2F" />
          <Text style={styles.textoVacio}>Error de conexión</Text>
          <Text style={styles.subtextoVacio}>{error}</Text>
          <TouchableOpacity
            style={styles.botonReintentar}
            onPress={() => cargarCatalogo(true)}
          >
            <Text style={styles.textoReintentar}>Volver a intentar</Text>
          </TouchableOpacity>
        </View>
      ) : productosFiltrados.length === 0 ? (
        <View style={styles.vacio}>
          <Ionicons name="search-outline" size={36} color="#8A93A6" />
          <Text style={styles.textoVacio}>No encontramos productos</Text>
          <Text style={styles.subtextoVacio}>Prueba con otro nombre o categoría.</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.grilla}
          refreshControl={
            <RefreshControl
              refreshing={refrescando}
              onRefresh={refrescar}
              colors={['#1E65C0']}
            />
          }
        >
          {paginacion.datos.map((producto) => {
            const stockActual = Number(producto.stock ?? 0);
            const sinStock = stockActual <= 0;
            const imgSource =
              fuenteImagen(producto.imagen || producto.foto) || imagenPorDefecto;

            return (
              <View key={String(producto.id)} style={styles.tarjetaHilo}>
                <TouchableOpacity accessibilityLabel={`Ver detalle de ${producto.nombre}`} onPress={()=>abrirDetalle(producto)}><Image source={imgSource} style={styles.fotoHilo} resizeMode="cover" /></TouchableOpacity>
                <Text onPress={()=>abrirDetalle(producto)} style={styles.nombreHilo} numberOfLines={2}>
                  {producto.nombre}
                </Text>
                <Text style={styles.unidadHilo}>
                  {producto.unidad || producto.presentacion || producto.categoria || 'Cono industrial'}
                </Text>
                <Text style={[styles.stock, sinStock && styles.sinStock]}>
                  {sinStock ? 'Sin stock' : `Stock: ${stockActual}`}
                </Text>

                <View style={styles.filaPrecio}>
                  <Text style={styles.precio}>
                    S/ {Number(producto.precio || 0).toFixed(2)}
                  </Text>
                  <TouchableOpacity
                    style={[styles.botonMas, sinStock && styles.botonDeshabilitado]}
                    onPress={() => manejarAgregar(producto)}
                    disabled={sinStock}
                  >
                    <Ionicons
                      name={sinStock ? 'close' : 'add'}
                      size={20}
                      color="#fff"
                    />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        <Paginacion {...paginacion} />
        </ScrollView>
      )}
      <Modal visible={!!detalle} transparent animationType="fade" onRequestClose={()=>{if(!agregando)setDetalle(null);}}>
        <View style={{flex:1,backgroundColor:'#0008',justifyContent:'center',padding:22}}>
          {detalle && <View style={{backgroundColor:'#fff',borderRadius:18,padding:18,maxHeight:'90%'}}>
            <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={{fontWeight:'bold',color:'#0D1B3E',fontSize:17}}>Detalle del producto</Text><TouchableOpacity disabled={agregando} onPress={()=>setDetalle(null)}><Ionicons name="close" size={26} color="#0D1B3E"/></TouchableOpacity></View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Image source={fuenteImagen(detalle.imagen || detalle.foto)||imagenPorDefecto} style={{height:180,width:'100%',borderRadius:12,marginVertical:12}} resizeMode="contain"/>
              <Text style={{fontSize:20,fontWeight:'bold',color:'#0D1B3E'}}>{detalle.nombre}</Text>
              {!!detalle.descripcion&&<Text style={{color:'#64748B',marginVertical:8}}>{detalle.descripcion}</Text>}
              <Text style={{fontSize:18,color:'#1E65C0',fontWeight:'bold',marginVertical:8}}>S/ {Number(detalle.precio||0).toFixed(2)}</Text>
              <Text style={{color:'#64748B'}}>Disponibles: {Number(detalle.stock||0)}</Text>
              <View style={{flexDirection:'row',alignItems:'center',gap:18,marginVertical:16}}><TouchableOpacity disabled={cantidad<=1||agregando} onPress={()=>setCantidad(n=>Math.max(1,n-1))}><Ionicons name="remove-circle-outline" size={30} color="#1E65C0"/></TouchableOpacity><Text style={{fontSize:17,color:'#0D1B3E'}}>{cantidad}</Text><TouchableOpacity disabled={cantidad>=Number(detalle.stock)||agregando} onPress={()=>setCantidad(n=>Math.min(Number(detalle.stock),n+1))}><Ionicons name="add-circle-outline" size={30} color="#1E65C0"/></TouchableOpacity></View>
              <TouchableOpacity disabled={agregando||Number(detalle.stock)<=0} style={{backgroundColor:'#1E65C0',padding:14,borderRadius:10,opacity:Number(detalle.stock)<=0?.5:1}} onPress={agregarDetalle}><Text style={{color:'#fff',fontWeight:'bold',textAlign:'center'}}>{agregando?'Agregando…':'Agregar al carrito'}</Text></TouchableOpacity>
            </ScrollView>
          </View>}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    backgroundColor: '#F0F3F8',
    paddingTop: 48,
  },
  titulo: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#0D1B3E',
    marginHorizontal: 18,
  },
  subtitulo: {
    fontSize: 13,
    color: '#8A93A6',
    marginTop: 4,
    marginHorizontal: 18,
  },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 18,
    marginTop: 18,
    paddingHorizontal: 12,
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  campoBusqueda: {
    flex: 1,
    color: '#0D1B3E',
    fontSize: 14,
    marginLeft: 8,
    paddingVertical: 10,
  },
  scrollCategorias: {
    flexGrow: 0,
    flexShrink: 0,
    marginTop: 10,
    marginBottom: 4,
  },
  listaCategorias: {
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 8,
  },
  chipCategoria: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#1E65C0',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  chipSeleccionado: {
    backgroundColor: '#1E65C0',
    borderColor: '#1E65C0',
  },
  textoCategoria: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1E65C0',
  },
  textoCategoriaSeleccionada: {
    color: '#fff',
  },
  contador: {
    fontSize: 12,
    color: '#68758B',
    marginHorizontal: 18,
    marginTop: 12,
    marginBottom: 8,
  },
  grilla: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 24,
    gap: 10,
  },
  tarjetaHilo: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 10,
    marginBottom: 2,
  },
  fotoHilo: {
    width: '100%',
    height: 100,
    borderRadius: 10,
    marginBottom: 8,
    backgroundColor: '#F8FAFD',
  },
  nombreHilo: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#0D1B3E',
    minHeight: 32,
  },
  unidadHilo: {
    fontSize: 11,
    color: '#8A93A6',
    marginTop: 2,
  },
  stock: {
    fontSize: 11,
    color: '#2E9E5B',
    fontWeight: '600',
    marginTop: 5,
    marginBottom: 8,
  },
  sinStock: {
    color: '#E53935',
  },
  filaPrecio: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
  },
  precio: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1E65C0',
    flexShrink: 1,
  },
  botonMas: {
    width: 30,
    height: 30,
    backgroundColor: '#1E65C0',
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonDeshabilitado: {
    backgroundColor: '#AAB3C2',
  },
  mensajeEstado: {
    textAlign: 'center',
    color: '#68758B',
    marginTop: 12,
  },
  vacio: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 60,
  },
  textoVacio: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0D1B3E',
    marginTop: 10,
  },
  subtextoVacio: {
    fontSize: 13,
    color: '#8A93A6',
    marginTop: 4,
    textAlign: 'center',
  },
  botonReintentar: {
    marginTop: 14,
    backgroundColor: '#1E65C0',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  textoReintentar: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 13,
  },
});