import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
export function usePaginacion(lista, filtro = '', limite = 12) {
  const [estado, setEstado] = useState({ filtro, pagina: 1 });
  useEffect(() => { setEstado({ filtro, pagina: 1 }); }, [filtro]);
  const total = Math.max(1, Math.ceil(lista.length / limite));
  const pagina = Math.min(total, estado.filtro === filtro ? estado.pagina : 1);
  const cambiar = (n) => setEstado({ filtro, pagina: Math.max(1, Math.min(total, n)) });
  return { datos: lista.slice((pagina - 1) * limite, pagina * limite), pagina, total, cambiar, cantidad: lista.length };
}
export function Paginacion({ pagina, total, cambiar, cantidad }) {
  if (total <= 1) return null;
  return <View style={s.contenedor}>
    <TouchableOpacity disabled={pagina === 1} onPress={() => cambiar(pagina - 1)} style={[s.boton, pagina === 1 && s.inactivo]}><Text style={s.texto}>Anterior</Text></TouchableOpacity>
    <View><Text style={s.centro}>Página {pagina} de {total}</Text><Text style={s.detalle}>{cantidad} registros</Text></View>
    <TouchableOpacity disabled={pagina === total} onPress={() => cambiar(pagina + 1)} style={[s.boton, pagina === total && s.inactivo]}><Text style={s.texto}>Siguiente</Text></TouchableOpacity>
  </View>;
}
const s=StyleSheet.create({contenedor:{width:'100%',flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6,paddingVertical:16,paddingHorizontal:8},boton:{backgroundColor:'#E4EEFC',padding:10,borderRadius:10},inactivo:{opacity:.35},texto:{color:'#1E65C0',fontWeight:'600',fontSize:12},centro:{color:'#0D1B3E',fontSize:12,textAlign:'center',fontWeight:'600'},detalle:{color:'#64748B',fontSize:11,textAlign:'center'}});
