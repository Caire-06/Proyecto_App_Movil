import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { listarProductos, solicitar } from '../../servicios/api';
import { usePaginacion, Paginacion } from '../../utilidades/Paginacion';
import { fuenteImagen } from '../../utilidades/imagenesProducto';
import { agregarAlCarrito } from './Catalogo';
import { claveCarrito, leerCarrito } from '../../servicios/carritoService';

const imagenPorDefecto = require('../../../assets/logo-sautex.png');

export default function Inicio({ navigation }) {
  const [productos, setProductos] = useState([]);
  const [cantidadCarrito,setCantidadCarrito] = useState(0);
  const cargarCantidad = useCallback(async()=>{try{const items=await leerCarrito(await claveCarrito());setCantidadCarrito(items.reduce((n,i)=>n+Number(i.cantidad||0),0));}catch{setCantidadCarrito(0);}},[]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');
  const [pedidosCamino, setPedidosCamino] = useState([]);
  const [notificaciones, setNotificaciones] = useState(false);
  const [errorAvisos, setErrorAvisos] = useState('');
  const [cargandoAvisos, setCargandoAvisos] = useState(false);
  const [confirmando, setConfirmando] = useState(null);
  const paginaAvisos = usePaginacion(pedidosCamino, '', 8);
  const cargarAvisos = useCallback(async (mostrar = false) => {
    if (mostrar) setCargandoAvisos(true);
    try {
      const datos = await solicitar('/api/pedidos/mis-pedidos');
      setPedidosCamino((Array.isArray(datos) ? datos : []).filter(p => p.estado === 'en camino').sort((a,b) => b.idPedido - a.idPedido));
      setErrorAvisos('');
    } catch (e) {
      setErrorAvisos('No se pudieron actualizar tus pedidos. Inténtalo nuevamente.');
    } finally { if (mostrar) setCargandoAvisos(false); }
  }, []);
  const confirmarEntrega = (pedido) => Alert.alert('Confirmar entrega', `¿Recibiste el pedido #${pedido.idPedido}?`, [
    {text:'Aún no', style:'cancel', onPress:()=>Alert.alert('Pedido en camino','El pedido seguirá en camino hasta que confirmes su recepción.')},
    {text:'Sí, lo recibí', onPress:async()=>{
      setConfirmando(pedido.idPedido);
      try {
        await solicitar(`/api/pedidos/${pedido.idPedido}/estado`, {metodo:'PATCH', cuerpo:{estado:'entregado'}});
        setPedidosCamino(prev=>prev.filter(p=>p.idPedido!==pedido.idPedido));
        await cargarAvisos();
        Alert.alert('Entrega confirmada','Gracias por confirmar la recepción de tu pedido.');
      } catch(e) { Alert.alert('No se pudo confirmar',e.message || 'Inténtalo nuevamente.'); await cargarAvisos(); }
      finally { setConfirmando(null); }
    }}
  ]);


  const cargarProductos = useCallback(async (mostrarCarga = false) => {
    if (mostrarCarga) {
      setCargando(true);
    }
    try {
      setError('');
      const respuesta = await listarProductos();
      const lista = Array.isArray(respuesta) ? respuesta : respuesta?.productos || [];
      setProductos(lista);
    } catch (e) {
      setError(e.message || 'No se pudieron cargar los productos del servidor.');
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      cargarProductos(true);
      cargarAvisos(); cargarCantidad();
      const intervalo = setInterval(() => cargarAvisos(), 30000);
      return () => clearInterval(intervalo);
    }, [cargarProductos, cargarAvisos, cargarCantidad])
  );

  const refrescar = async () => {
    setRefrescando(true);
    await Promise.all([cargarProductos(false), cargarAvisos(), cargarCantidad()]);
  };

  const manejarAgregarRapido = async (producto) => {
    const prodNormalizado = {
      ...producto,
      id: String(producto.id),
      unidad: producto.unidad || producto.presentacion || producto.categoria || 'Unidad',
      foto: fuenteImagen(producto.imagen || producto.foto) || imagenPorDefecto,
    };
    const resultado = await agregarAlCarrito(prodNormalizado);
    await cargarCantidad();
    Alert.alert(resultado.ok ? 'Producto agregado' : 'Aviso', resultado.mensaje);
  };

  const destacados = productos.slice(0, 6);

  return (
    <View style={styles.fondo}>
      <View style={styles.cabecera}>
        <View style={styles.filaCabecera}>
          <Image source={require('../../../assets/logo-sautex.png')} style={styles.logo} />
          <View>
            <Text style={styles.textoSautex}>SAUTEX E.I.R.L.</Text>
            <Text style={styles.textoHilos}>Hilos industriales</Text>
          </View>
        </View>
        <View style={{flexDirection:'row',alignItems:'center',gap:7}}><TouchableOpacity style={styles.campana} accessibilityLabel={`Carrito, ${cantidadCarrito} unidades`} onPress={()=>navigation.navigate('Carrito')}><Ionicons name="cart-outline" size={22} color="#0D1B3E"/>{cantidadCarrito>0&&<View style={avisos.badge}><Text style={avisos.badgeTexto}>{cantidadCarrito>99?'99+':cantidadCarrito}</Text></View>}</TouchableOpacity>
        <TouchableOpacity
          style={styles.campana}
          accessibilityLabel="Notificaciones de pedidos"
          onPress={() => { setNotificaciones(true); cargarAvisos(true); }}
        >
          <Ionicons name={pedidosCamino.length ? 'notifications' : 'notifications-outline'} size={20} color="#0D1B3E" />
          {pedidosCamino.length > 0 && <View style={avisos.badge}><Text style={avisos.badgeTexto}>{pedidosCamino.length > 99 ? '99+' : pedidosCamino.length}</Text></View>}
        </TouchableOpacity></View>
      </View>

      <Modal visible={notificaciones} transparent animationType="fade" onRequestClose={()=>setNotificaciones(false)}>
        <View style={avisos.fondo}>
          <View style={avisos.panel}>
            <View style={avisos.cabecera}>
              <View style={{flex:1}}><Text style={avisos.titulo}>Notificaciones</Text><Text style={avisos.secundario}>Seguimiento de tus pedidos</Text></View>
              <TouchableOpacity onPress={()=>setNotificaciones(false)} accessibilityLabel="Cerrar notificaciones"><Ionicons name="close" size={26} color="#0D1B3E"/></TouchableOpacity>
            </View>
            <ScrollView style={{maxHeight:440}} showsVerticalScrollIndicator={false}>
              {cargandoAvisos && <ActivityIndicator color="#1E65C0"/>}
              {!!errorAvisos && <TouchableOpacity onPress={()=>cargarAvisos(true)}><Text style={avisos.error}>{errorAvisos} Toca para reintentar.</Text></TouchableOpacity>}
              {!cargandoAvisos && !errorAvisos && pedidosCamino.length===0 && <View style={avisos.vacio}><Ionicons name="notifications-off-outline" size={38} color="#8A93A6"/><Text style={avisos.tituloItem}>Estás al día</Text><Text style={avisos.secundario}>Te avisaremos aquí cuando tu pedido salga a reparto.</Text></View>}
              {paginaAvisos.datos.map(p=><View key={p.idPedido} style={avisos.item}>
                <View style={avisos.cabecera}><View style={avisos.icono}><Ionicons name="car-outline" size={22} color="#1E65C0"/></View><View style={{flex:1}}><Text style={avisos.tituloItem}>Tu pedido está en camino</Text><Text style={avisos.secundario}>Pedido #{p.idPedido} · S/ {Number(p.total||0).toFixed(2)}</Text></View></View>
                {!!p.fechaGeneracion && <Text style={avisos.secundario}>Pedido registrado: {String(p.fechaGeneracion).replace('T',' ').slice(0,16)}</Text>}
                <Text style={avisos.secundario}>Confirma la recepción únicamente cuando hayas recibido tus productos.</Text>
                <TouchableOpacity disabled={confirmando!==null} style={[avisos.boton,confirmando!==null&&{opacity:.6}]} onPress={()=>confirmarEntrega(p)}><Text style={avisos.botonTexto}>{confirmando===p.idPedido?'Confirmando…':'Confirmar recepción'}</Text></TouchableOpacity>
              </View>)}
              <Paginacion {...paginaAvisos}/>
            </ScrollView>
            <TouchableOpacity style={avisos.enlace} onPress={()=>{setNotificaciones(false);navigation.navigate('Compras');}}><Text style={avisos.enlaceTexto}>Ver mis compras</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refrescando} onRefresh={refrescar} colors={['#1E65C0']} />
        }
      >
        <View style={styles.banner}>
          <Text style={styles.bannerHola}>Bienvenido a SAUTEX</Text>
          <Text style={styles.bannerTitulo}>Encuentra los hilos para tu producción</Text>
          <Text style={styles.bannerSubtitulo}>
            {productos.length} {productos.length === 1 ? 'producto registrado' : 'productos disponibles'} en stock
          </Text>
          <TouchableOpacity
            style={styles.botonBanner}
            onPress={() => navigation.navigate('Catalogo')}
          >
            <Text style={styles.textoBotonBanner}>Ver catálogo</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.filaSeccion}>
          <Text style={styles.seccion}>Destacados</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Catalogo')}>
            <Text style={styles.verTodos}>Ver todos</Text>
          </TouchableOpacity>
        </View>

        {cargando ? (
          <View style={styles.estadoCaja}>
            <ActivityIndicator size="large" color="#1E65C0" />
            <Text style={styles.textoEstado}>Cargando productos del servidor...</Text>
          </View>
        ) : error !== '' ? (
          <View style={styles.estadoCaja}>
            <Text style={styles.textoError}>{error}</Text>
            <TouchableOpacity style={styles.botonReintentar} onPress={() => cargarProductos(true)}>
              <Text style={styles.textoReintentar}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : destacados.length === 0 ? (
          <View style={styles.estadoCaja}>
            <Text style={styles.textoEstado}>No hay productos registrados en el servidor.</Text>
          </View>
        ) : (
          <View style={styles.grilla}>
            {destacados.map((h) => {
              const sinStock = Number(h.stock ?? 0) <= 0;
              const imgSource = fuenteImagen(h.imagen || h.foto) || imagenPorDefecto;

              return (
                <TouchableOpacity
                  key={String(h.id)}
                  style={styles.tarjetaHilo}
                  onPress={() => navigation.navigate('Catalogo')}
                >
                  <Image source={imgSource} style={styles.fotoHilo} resizeMode="cover" />
                  <Text style={styles.nombreHilo} numberOfLines={2}>
                    {h.nombre}
                  </Text>
                  <Text style={styles.unidadHilo}>
                    {h.unidad || h.presentacion || h.categoria || 'Cono industrial'}
                  </Text>
                  <Text style={[styles.stockHilo, sinStock && styles.sinStockTexto]}>
                    {sinStock ? 'Sin stock' : `Stock: ${h.stock} unid.`}
                  </Text>
                  <View style={styles.filaPrecio}>
                    <Text style={styles.precio}>S/ {Number(h.precio || 0).toFixed(2)}</Text>
                    <TouchableOpacity
                      style={[styles.botonMas, sinStock && styles.botonDeshabilitado]}
                      onPress={() => manejarAgregarRapido(h)}
                      disabled={sinStock}
                    >
                      <Text style={styles.textoMas}>{sinStock ? '×' : '+'}</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
      <StatusBar style="dark" />
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    backgroundColor: '#F0F3F8',
    paddingTop: 45,
  },
  cabecera: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  filaCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 38,
    height: 38,
    borderRadius: 10,
    marginRight: 10,
  },
  textoSautex: {
    fontSize: 11,
    color: '#8A93A6',
  },
  textoHilos: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#0D1B3E',
  },
  campana: {
    width: 38,
    height: 38,
    backgroundColor: '#F8FAFD',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  puntoNotificacion: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#1E65C0',
  },
  banner: {
    backgroundColor: '#0A1440',
    borderRadius: 20,
    margin: 18,
    padding: 20,
  },
  bannerHola: {
    color: '#4FC3F7',
    fontSize: 12,
    fontWeight: 'bold',
  },
  bannerTitulo: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 5,
  },
  bannerSubtitulo: {
    color: '#B0BEC5',
    fontSize: 12,
    marginTop: 4,
    marginBottom: 15,
  },
  botonBanner: {
    backgroundColor: '#4FC3F7',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignSelf: 'flex-start',
  },
  textoBotonBanner: {
    color: '#0A1440',
    fontWeight: 'bold',
    fontSize: 13,
  },
  filaSeccion: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 18,
    marginTop: 5,
    marginBottom: 10,
  },
  seccion: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#0D1B3E',
  },
  verTodos: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1E65C0',
  },
  grilla: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginHorizontal: 18,
    marginBottom: 20,
  },
  tarjetaHilo: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 12,
    marginBottom: 4,
  },
  fotoHilo: {
    width: '100%',
    height: 90,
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
  stockHilo: {
    fontSize: 11,
    color: '#2E9E5B',
    marginTop: 4,
    marginBottom: 8,
    fontWeight: '600',
  },
  sinStockTexto: {
    color: '#E53935',
  },
  filaPrecio: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  precio: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1E65C0',
  },
  botonMas: {
    width: 28,
    height: 28,
    backgroundColor: '#1E65C0',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonDeshabilitado: {
    backgroundColor: '#AAB3C2',
  },
  textoMas: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  estadoCaja: {
    backgroundColor: '#fff',
    marginHorizontal: 18,
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoEstado: {
    color: '#68758B',
    fontSize: 13,
    marginTop: 8,
    textAlign: 'center',
  },
  textoError: {
    color: '#D32F2F',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
  },
  botonReintentar: {
    backgroundColor: '#1E65C0',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  textoReintentar: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
});
const avisos=StyleSheet.create({badge:{position:'absolute',right:-5,top:-5,minWidth:19,height:19,borderRadius:10,backgroundColor:'#1E65C0',alignItems:'center',justifyContent:'center',paddingHorizontal:3},badgeTexto:{color:'#fff',fontSize:10,fontWeight:'700'},fondo:{flex:1,backgroundColor:'rgba(7,24,61,.45)',justifyContent:'center',padding:18},panel:{backgroundColor:'#fff',borderRadius:22,padding:18,maxHeight:'85%'},cabecera:{flexDirection:'row',alignItems:'center',gap:10,marginBottom:12},titulo:{fontSize:21,fontWeight:'800',color:'#0D1B3E'},secundario:{fontSize:13,color:'#64748B',lineHeight:19},tituloItem:{fontSize:15,fontWeight:'700',color:'#0D1B3E'},item:{padding:13,backgroundColor:'#F4F8FD',borderRadius:14,marginBottom:10},icono:{width:42,height:42,borderRadius:12,backgroundColor:'#E4EEFC',alignItems:'center',justifyContent:'center'},boton:{backgroundColor:'#1E65C0',borderRadius:10,padding:12,alignItems:'center',marginTop:10},botonTexto:{color:'#fff',fontWeight:'700',fontSize:13},vacio:{alignItems:'center',gap:8,paddingVertical:25},error:{color:'#A52C32',padding:10},enlace:{padding:12,alignItems:'center'},enlaceTexto:{color:'#1E65C0',fontWeight:'700'}});
