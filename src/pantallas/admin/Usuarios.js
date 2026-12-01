import { usePaginacion, Paginacion } from '../../utilidades/Paginacion';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, FlatList, Modal } from 'react-native';
import { listarUsuarios, crearUsuario, actualizarUsuario, eliminarUsuario, restaurarUsuario } from '../../servicios/api';

const roles = [
  { valor: 'cliente', texto: 'Cliente' },
  { valor: 'almacen', texto: 'Almacén' },
  { valor: 'admin', texto: 'Administrador' },
];

const rolesPersonal = [
  { valor: 'almacen', texto: 'Almacén' },
  { valor: 'admin', texto: 'Administrador' },
];

const rolesClientes = [{ valor: 'cliente', texto: 'Cliente' }];

const nombreRol = (valor) => {
  const encontrado = roles.find((r) => r.valor === valor);
  return encontrado ? encontrado.texto : valor;
};

export default function Usuarios() {
  const [usuarios, setUsuarios] = useState([]);
  const [grupo, setGrupo] = useState('personal');
  const [modalAgregar, setModalAgregar] = useState(false);
  const [modalEditar, setModalEditar] = useState(false);
  const [usuarioEditado, setUsuarioEditado] = useState(null);

  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [clave, setClave] = useState('');
  const [rol, setRol] = useState('almacen');
  const [mensaje, setMensaje] = useState('');

  const [editNombre, setEditNombre] = useState('');
  const [editApellido, setEditApellido] = useState('');
  const [editTelefono, setEditTelefono] = useState('');
  const [editDireccion, setEditDireccion] = useState('');
  const [editClave, setEditClave] = useState('');
  const [editRol, setEditRol] = useState('cliente');

  const cargar = useCallback(async () => {
    try {
      const lista = await listarUsuarios();
      setUsuarios(lista);
    } catch (error) {
      setMensaje(error.message || 'No se pudieron cargar los usuarios');
    }
  }, []);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const agregar = async () => {
    setMensaje('');
    if (nombre.trim().length < 2 || apellido.trim().length < 2) {
      setMensaje('Ingrese nombre y apellido');
      return;
    }
    if (!correo.includes('@') || !correo.includes('.')) {
      setMensaje('Correo inválido');
      return;
    }
    if (clave.length < 8) {
      setMensaje('La clave debe tener al menos 8 caracteres');
      return;
    }
    if (direccion.trim().length < 5) {
      setMensaje('Ingrese la dirección');
      return;
    }

    try {
      await crearUsuario({
        nombre: nombre.trim(),
        apellido: apellido.trim(),
        correo: correo.trim(),
        telefono,
        direccion: direccion.trim(),
        clave,
        rol,
      });
      setNombre('');
      setApellido('');
      setCorreo('');
      setTelefono('');
      setDireccion('');
      setClave('');
      setMensaje('');
      setModalAgregar(false);
      await cargar();
    } catch (error) {
      setMensaje(error.message || 'No se pudo crear el usuario');
    }
  };

  const abrirEditar = (usuario) => {
    setMensaje('');
    setEditNombre(usuario.nombre);
    setEditApellido(usuario.apellido);
    setEditTelefono(usuario.telefono || '');
    setEditDireccion(usuario.direccion || '');
    setEditClave('');
    setEditRol(usuario.rol);
    setUsuarioEditado(usuario);
    setModalEditar(true);
  };

  const guardarEdicion = async () => {
    if (!usuarioEditado) {
      return;
    }
    setMensaje('');
    if (editNombre.trim().length < 2 || editApellido.trim().length < 2) {
      setMensaje('Ingrese nombre y apellido');
      return;
    }
    if (editClave !== '' && editClave.length < 8) {
      setMensaje('La clave debe tener al menos 8 caracteres');
      return;
    }

    const cambios = {
      nombre: editNombre.trim(),
      apellido: editApellido.trim(),
      telefono: editTelefono,
      direccion: editDireccion.trim(),
      rol: editRol,
    };
    if (editClave !== '') {
      cambios.clave = editClave;
    }

    try {
      await actualizarUsuario(usuarioEditado.id, cambios);
      setModalEditar(false);
      setUsuarioEditado(null);
      setEditClave('');
      setMensaje('');
      await cargar();
    } catch (error) {
      setMensaje(error.message || 'No se pudo actualizar el usuario');
    }
  };

  const eliminar = async (usuario) => {
    if (usuario.correo === 'admin@sautex.com') {
      setMensaje('La cuenta principal del administrador no se puede eliminar');
      return;
    }
    setMensaje('');
    try {
      if (usuario.estado === 'Inactivo') await restaurarUsuario(usuario.id);
      else await eliminarUsuario(usuario.id);
      await cargar();
    } catch (error) {
      setMensaje(error.message || 'No se pudo eliminar el usuario');
    }
  };

  const personal = usuarios.filter((u) => u.rol === 'admin' || u.rol === 'almacen');
  const clientes = usuarios.filter((u) => u.rol === 'cliente');
  const visibles = grupo === 'personal' ? personal : clientes;
  const paginacion = usePaginacion(visibles, grupo);
  const rolesDisponibles = grupo === 'personal' ? rolesPersonal : rolesClientes;

  return (
    <View style={styles.fondo}>
      <View style={styles.cabecera}>
        <Text style={styles.titulo}>Gestión de usuarios</Text>
      </View>

      <View style={styles.segmento}>
        <TouchableOpacity
          style={[styles.segmentoBoton, grupo === 'personal' && styles.segmentoActivo]}
          onPress={() => {
            setMensaje('');
            setGrupo('personal');
          }}
        >
          <Text style={grupo === 'personal' ? styles.segmentoTextoActivo : styles.segmentoTexto}>
            Personal ({personal.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentoBoton, grupo === 'clientes' && styles.segmentoActivo]}
          onPress={() => {
            setMensaje('');
            setGrupo('clientes');
          }}
        >
          <Text style={grupo === 'clientes' ? styles.segmentoTextoActivo : styles.segmentoTexto}>
            Clientes ({clientes.length})
          </Text>
        </TouchableOpacity>
      </View>

      {grupo === 'personal' && (
        <TouchableOpacity
          style={styles.botonAgregar}
          onPress={() => {
            setMensaje('');
            setRol('almacen');
            setModalAgregar(true);
          }}
        >
          <Text style={styles.textoBoton}>+ Agregar personal</Text>
        </TouchableOpacity>
      )}

      {mensaje !== '' && <Text style={styles.mensaje}>{mensaje}</Text>}

      <FlatList
        data={paginacion.datos}
          ListFooterComponent={<Paginacion {...paginacion} />} 
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={
          <Text style={styles.vacio}>
            {grupo === 'personal'
              ? 'No hay personal registrado.'
              : 'No hay clientes registrados.'}
          </Text>
        }
        renderItem={({ item }) => (
          <View style={styles.tarjeta}>
            <View style={styles.info}>
              <Text style={styles.nombre}>{item.nombre} {item.apellido}</Text>
              <Text style={styles.dato}>{item.correo} - {nombreRol(item.rol)} · {item.estado}</Text>
            </View>
            <TouchableOpacity style={styles.botonIconoAzul} onPress={() => abrirEditar(item)}>
              <Ionicons name="pencil" size={18} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.botonIconoRojo} onPress={() => eliminar(item)}>
              <Ionicons name={item.estado === "Inactivo" ? "refresh" : "trash"} size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        )}
      />

      <Modal visible={modalAgregar} animationType="slide" transparent={true}>
        <View style={styles.modalFondo}>
          <View style={styles.modalCaja}>
            <Text style={styles.modalTitulo}>Nuevo usuario</Text>
            <TextInput style={styles.input} placeholder="Nombres" value={nombre} onChangeText={setNombre} />
            <TextInput style={styles.input} placeholder="Apellidos" value={apellido} onChangeText={setApellido} />
            <TextInput style={styles.input} placeholder="Correo" value={correo} onChangeText={setCorreo} keyboardType="email-address" />
            <TextInput style={styles.input} placeholder="Teléfono" value={telefono} onChangeText={setTelefono} keyboardType="numeric" maxLength={9} />
            <TextInput style={styles.input} placeholder="Dirección" value={direccion} onChangeText={setDireccion} />
            <TextInput style={styles.input} placeholder="Clave" value={clave} onChangeText={setClave} placeholderTextColor="#8290A4" secureTextEntry={true} />
            <View style={styles.fila}>
              {rolesDisponibles.map((r) => (
                <TouchableOpacity
                  key={r.valor}
                  style={[styles.rol, rol === r.valor && styles.rolActivo]}
                  onPress={() => setRol(r.valor)}
                >
                  <Text style={rol === r.valor ? styles.rolTextoActivo : styles.rolTexto}>{r.texto}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {mensaje !== '' && <Text style={styles.mensaje}>{mensaje}</Text>}
            <View style={styles.filaBotones}>
              <TouchableOpacity style={styles.botonGuardar} onPress={agregar}>
                <Text style={styles.textoBotonPequeno}>Guardar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.botonCancelar} onPress={() => setModalAgregar(false)}>
                <Text style={styles.textoBotonPequeno}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={modalEditar} animationType="slide" transparent={true}>
        <View style={styles.modalFondo}>
          <View style={styles.modalCaja}>
            <Text style={styles.modalTitulo}>Editar usuario</Text>
            <Text style={styles.correoFijo}>{usuarioEditado?.correo}</Text>
            <TextInput style={styles.input} placeholder="Nombres" value={editNombre} onChangeText={setEditNombre} />
            <TextInput style={styles.input} placeholder="Apellidos" value={editApellido} onChangeText={setEditApellido} />
            <TextInput style={styles.input} placeholder="Teléfono" value={editTelefono} onChangeText={setEditTelefono} keyboardType="numeric" maxLength={9} />
            <TextInput style={styles.input} placeholder="Dirección" value={editDireccion} onChangeText={setEditDireccion} />
            <TextInput style={styles.input} placeholder="Nueva contraseña" value={editClave} onChangeText={setEditClave} placeholderTextColor="#8290A4" secureTextEntry={true} />
            <View style={styles.fila}>
              {rolesDisponibles.map((r) => (
                <TouchableOpacity
                  key={r.valor}
                  style={[styles.rol, editRol === r.valor && styles.rolActivo]}
                  onPress={() => setEditRol(r.valor)}
                >
                  <Text style={editRol === r.valor ? styles.rolTextoActivo : styles.rolTexto}>{r.texto}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {mensaje !== '' && <Text style={styles.mensaje}>{mensaje}</Text>}
            <View style={styles.filaBotones}>
              <TouchableOpacity style={styles.botonGuardar} onPress={guardarEdicion}>
                <Text style={styles.textoBotonPequeno}>Guardar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.botonCancelar} onPress={() => setModalEditar(false)}>
                <Text style={styles.textoBotonPequeno}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    backgroundColor: '#F0F3F8',
    paddingTop: 45,
    paddingHorizontal: 15,
  },
  cabecera: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  titulo: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0D1B3E',
  },
  segmento: {
    flexDirection: 'row',
    backgroundColor: '#E8ECF4',
    borderRadius: 10,
    padding: 4,
    marginBottom: 12,
  },
  segmentoBoton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  segmentoActivo: {
    backgroundColor: '#1E65C0',
  },
  segmentoTexto: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#8A93A6',
  },
  segmentoTextoActivo: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#fff',
  },
  vacio: {
    fontSize: 12,
    color: '#8A93A6',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    textAlign: 'center',
  },
  botonAgregar: {
    backgroundColor: '#1E65C0',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  textoBoton: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  info: {
    flex: 1,
  },
  nombre: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#0D1B3E',
  },
  dato: {
    fontSize: 12,
    color: '#8A93A6',
    marginTop: 2,
  },
  botonIconoAzul: {
    backgroundColor: '#1E65C0',
    borderRadius: 8,
    padding: 8,
    marginLeft: 8,
  },
  botonIconoRojo: {
    backgroundColor: '#E53935',
    borderRadius: 8,
    padding: 8,
    marginLeft: 8,
  },
  input: {
    color: '#0D1B3E',
    borderWidth: 1,
    borderColor: '#E8ECF4',
    backgroundColor: '#F8FAFD',
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    marginBottom: 8,
  },
  fila: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  rol: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E8ECF4',
    backgroundColor: '#F8FAFD',
    borderRadius: 8,
    padding: 8,
    alignItems: 'center',
  },
  rolActivo: {
    backgroundColor: '#1E65C0',
    borderColor: '#1E65C0',
  },
  rolTexto: {
    fontSize: 12,
    color: '#8A93A6',
  },
  rolTextoActivo: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#fff',
  },
  mensaje: {
    textAlign: 'center',
    color: '#E53935',
    fontSize: 12,
    marginBottom: 6,
  },
  filaBotones: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  botonGuardar: {
    flex: 1,
    backgroundColor: '#2E9E5B',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
  },
  botonCancelar: {
    flex: 1,
    backgroundColor: '#8A93A6',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
  },
  textoBotonPequeno: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  modalFondo: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 20,
  },
  modalCaja: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 18,
  },
  modalTitulo: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#0D1B3E',
    textAlign: 'center',
    marginBottom: 5,
  },
  correoFijo: {
    fontSize: 13,
    color: '#8A93A6',
    textAlign: 'center',
    marginBottom: 10,
  },
});
