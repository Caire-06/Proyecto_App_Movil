import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useState, useEffect, useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { obtenerReporte } from '../../servicios/api';

const escaparHtml = (texto) =>
  String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export default function ReportesAdmin() {
  const [filtro, setFiltro] = useState('Mes');
  const [info, setInfo] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [generandoPdf, setGenerandoPdf] = useState(false);
  const [error, setError] = useState('');

  // Consulta los reportes del período seleccionado.
  const cargarReporte = useCallback(async () => {
    try {
      setError('');

      const respuesta = await obtenerReporte(filtro);
      setInfo(respuesta);
    } catch (e) {
      setError(e.message || 'No se pudieron cargar los reportes.');
    } finally {
      setCargando(false);
      setActualizando(false);
    }
  }, [filtro]);

  // Actualiza los datos cuando cambia el período.
  useEffect(() => {
    cargarReporte();
  }, [cargarReporte]);

  const actualizar = () => {
    setActualizando(true);
    cargarReporte();
  };

  const formatoMoneda = (valor) => {
    return `S/ ${Number(valor || 0).toFixed(2)}`;
  };

  const construirHtmlReporte = () => {
    const ahora = new Date();
    const fechaEmision = ahora.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const horaEmision = ahora.toLocaleTimeString('es-PE', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const categorias = Array.isArray(info?.ventasPorCategoria)
      ? info.ventasPorCategoria
      : [];

    const filasCategorias =
      categorias.length > 0
        ? categorias
            .map((c) => {
              const porcentaje = Math.min(
                Math.max(Number(c.porcentaje) || 0, 0),
                100
              );
              return `
                <tr>
                  <td style="font-weight: 600; color: #0D1B3E;">${escaparHtml(c.nombre)}</td>
                  <td style="width: 55%;">
                    <div class="barra-fondo">
                      <div class="barra-llena" style="width: ${porcentaje.toFixed(0)}%;"></div>
                    </div>
                  </td>
                  <td style="text-align: right; font-weight: 700; color: #1E65C0;">${porcentaje.toFixed(0)}%</td>
                </tr>
              `;
            })
            .join('')
        : `
          <tr>
            <td colspan="3" style="text-align: center; color: #68758B; padding: 14px;">
              No se registraron ventas por categoría en este período.
            </td>
          </tr>
        `;

    return `
      <!DOCTYPE html>
      <html lang="es">
        <head>
          <meta charset="UTF-8" />
          <title>Reporte de Ventas - SAUTEX E.I.R.L.</title>
          <style>
            * {
              box-sizing: border-box;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            body {
              font-family: Arial, Helvetica, sans-serif;
              margin: 0;
              padding: 28px;
              color: #0D1B3E;
              background: #ffffff;
            }
            .cabecera {
              background: #0A1440;
              color: #ffffff;
              padding: 22px 24px;
              border-radius: 12px;
              display: flex;
              justify-content: space-between;
              align-items: center;
              margin-bottom: 22px;
            }
            .empresa {
              font-size: 22px;
              font-weight: 700;
              letter-spacing: 0.5px;
              margin: 0;
            }
            .subempresa {
              font-size: 12px;
              color: #90CAF9;
              margin: 4px 0 0 0;
            }
            .meta {
              text-align: right;
              font-size: 12px;
              line-height: 1.5;
            }
            .etiqueta-periodo {
              display: inline-block;
              background: #1E65C0;
              color: #ffffff;
              padding: 4px 10px;
              border-radius: 20px;
              font-weight: 700;
              font-size: 11px;
              margin-bottom: 4px;
            }
            .titulo-doc {
              font-size: 17px;
              font-weight: 700;
              color: #0D1B3E;
              margin: 0 0 14px 0;
              border-bottom: 2px solid #E8ECF4;
              padding-bottom: 8px;
            }
            .grid-kpi {
              display: flex;
              flex-wrap: wrap;
              gap: 12px;
              margin-bottom: 24px;
            }
            .kpi {
              flex: 1 1 45%;
              background: #F4F7FC;
              border: 1px solid #DCE4F2;
              border-radius: 10px;
              padding: 14px 16px;
            }
            .kpi-label {
              font-size: 11px;
              text-transform: uppercase;
              color: #68758B;
              font-weight: 700;
              margin-bottom: 6px;
            }
            .kpi-valor {
              font-size: 20px;
              font-weight: 700;
              color: #1E65C0;
            }
            .kpi-valor-texto {
              font-size: 15px;
              font-weight: 700;
              color: #0D1B3E;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 8px;
              border: 1px solid #E8ECF4;
              border-radius: 8px;
              overflow: hidden;
            }
            th {
              background: #EBF2FC;
              color: #0D1B3E;
              font-size: 12px;
              text-align: left;
              padding: 10px 12px;
              border-bottom: 1px solid #DCE4F2;
            }
            td {
              padding: 10px 12px;
              font-size: 12px;
              border-bottom: 1px solid #F0F3F8;
            }
            .barra-fondo {
              width: 100%;
              height: 10px;
              background: #E8ECF4;
              border-radius: 6px;
              overflow: hidden;
            }
            .barra-llena {
              height: 10px;
              background: #1E65C0;
              border-radius: 6px;
            }
            .pie {
              margin-top: 30px;
              padding-top: 12px;
              border-top: 1px solid #E8ECF4;
              font-size: 11px;
              color: #8A93A6;
              display: flex;
              justify-content: space-between;
            }
          </style>
        </head>
        <body>
          <div class="cabecera">
            <div>
              <p class="empresa">SAUTEX E.I.R.L.</p>
              <p class="subempresa">Comercialización de Hilos Industriales · RUC: 20601234567</p>
              <p class="subempresa">Jr. América 751, Urb. San Pablo, La Victoria, Lima</p>
            </div>
            <div class="meta">
              <div class="etiqueta-periodo">PERÍODO: ${escaparHtml(filtro.toUpperCase())}</div>
              <div>Fecha: ${fechaEmision}</div>
              <div>Hora: ${horaEmision}</div>
            </div>
          </div>

          <h2 class="titulo-doc">Reporte Comercial y Resumen de Ventas</h2>

          <div class="grid-kpi">
            <div class="kpi">
              <div class="kpi-label">Total Ventas (${escaparHtml(filtro)})</div>
              <div class="kpi-valor">${formatoMoneda(info?.totalVentas)}</div>
            </div>
            <div class="kpi">
              <div class="kpi-label">Cantidad de Pedidos</div>
              <div class="kpi-valor">${Number(info?.cantidadPedidos || 0)}</div>
            </div>
            <div class="kpi">
              <div class="kpi-label">Ticket Promedio</div>
              <div class="kpi-valor">${formatoMoneda(info?.ticketPromedio)}</div>
            </div>
            <div class="kpi">
              <div class="kpi-label">Producto Más Vendido</div>
              <div class="kpi-valor-texto">${escaparHtml(info?.productoMasVendido || 'Sin ventas registradas')}</div>
            </div>
          </div>

          <h2 class="titulo-doc">Distribución de Ventas por Categoría</h2>

          <table>
            <thead>
              <tr>
                <th>Categoría</th>
                <th>Participación visual</th>
                <th style="text-align: right;">Porcentaje</th>
              </tr>
            </thead>
            <tbody>
              ${filasCategorias}
            </tbody>
          </table>

          <div class="pie">
            <span>Generado desde la App Móvil SAUTEX E.I.R.L.</span>
            <span>Módulo de Administración · Reporte PDF</span>
          </div>
        </body>
      </html>
    `;
  };

  const imprimirEnWeb = (html) => {
    const ventana = window.open('', '_blank', 'width=850,height=700');
    if (ventana) {
      ventana.document.open();
      ventana.document.write(html);
      ventana.document.close();
      ventana.focus();
      setTimeout(() => {
        ventana.print();
      }, 300);
      return;
    }

    // Respaldo con iframe si el navegador bloquea ventanas emergentes.
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    iframe.contentDocument.open();
    iframe.contentDocument.write(html);
    iframe.contentDocument.close();
    iframe.contentWindow.focus();
    setTimeout(() => {
      iframe.contentWindow.print();
      setTimeout(() => document.body.removeChild(iframe), 1000);
    }, 300);
  };

  const verOGuardarPdf = async () => {
    if (!info || generandoPdf) {
      return;
    }

    const html = construirHtmlReporte();

    if (Platform.OS === 'web') {
      imprimirEnWeb(html);
      return;
    }

    try {
      setGenerandoPdf(true);
      await Print.printAsync({ html });
    } catch (e) {
      Alert.alert(
        'Error al generar PDF',
        e.message || 'No se pudo mostrar la vista previa del reporte PDF.'
      );
    } finally {
      setGenerandoPdf(false);
    }
  };

  const compartirPorWhatsApp = async () => {
    if (!info || generandoPdf) {
      return;
    }

    const html = construirHtmlReporte();

    if (Platform.OS === 'web') {
      imprimirEnWeb(html);
      Alert.alert(
        'Vista PDF en navegador',
        'Guarda el archivo como PDF desde el diálogo de impresión. En celular Android este botón abre directamente WhatsApp y otras apps para compartir el PDF.'
      );
      return;
    }

    try {
      setGenerandoPdf(true);
      const { uri } = await Print.printToFileAsync({
        html,
        base64: false,
      });

      const puedeCompartir = await Sharing.isAvailableAsync();
      if (puedeCompartir) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: `Compartir Reporte SAUTEX (${filtro})`,
          UTI: 'com.adobe.pdf',
        });
      } else {
        Alert.alert(
          'PDF generado',
          'Tu dispositivo no admite el menú de compartir. Se abrirá la vista de impresión.'
        );
        await Print.printAsync({ html });
      }
    } catch (e) {
      Alert.alert(
        'No se pudo exportar',
        e.message || 'Ocurrió un error al generar o compartir el archivo PDF.'
      );
    } finally {
      setGenerandoPdf(false);
    }
  };

  return (
    <View style={styles.fondo}>
      <Text style={styles.titulo}>Reportes</Text>

      <View style={styles.fila}>
        {['Semana', 'Mes', 'Año'].map((f) => (
          <TouchableOpacity
            key={f}
            style={[
              styles.filtro,
              filtro === f && styles.filtroActivo,
            ]}
            onPress={() => setFiltro(f)}
          >
            <Text
              style={[
                styles.textoFiltro,
                filtro === f && styles.textoFiltroActivo,
              ]}
            >
              {f}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContenido}
        refreshControl={
          <RefreshControl
            refreshing={actualizando}
            onRefresh={actualizar}
          />
        }
      >
        {cargando ? (
          <View style={styles.estado}>
            <ActivityIndicator size="large" color="#1E65C0" />
            <Text style={styles.mensaje}>Cargando reportes...</Text>
          </View>
        ) : error ? (
          <View style={styles.estado}>
            <Text style={styles.error}>{error}</Text>
            <TouchableOpacity
              style={styles.botonReintentar}
              onPress={actualizar}
            >
              <Text style={styles.textoBoton}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : info ? (
          <>
            <View style={styles.filaCajas}>
              <View style={styles.caja}>
                <Text style={styles.numero}>
                  {formatoMoneda(info.totalVentas)}
                </Text>
                <Text style={styles.texto}>
                  Ventas {filtro.toLowerCase()}
                </Text>
              </View>

              <View style={styles.caja}>
                <Text style={styles.numero}>
                  {info.cantidadPedidos}
                </Text>
                <Text style={styles.texto}>Pedidos</Text>
              </View>
            </View>

            <View style={styles.filaCajas}>
              <View style={styles.caja}>
                <Text style={styles.numero}>
                  {formatoMoneda(info.ticketPromedio)}
                </Text>
                <Text style={styles.texto}>Ticket promedio</Text>
              </View>

              <View style={styles.caja}>
                <Text style={styles.numeroTop}>
                  {info.productoMasVendido || 'Sin ventas'}
                </Text>
                <Text style={styles.texto}>Más vendido</Text>
              </View>
            </View>

            <Text style={styles.seccion}>
              Ventas por categoría
            </Text>

            {info.ventasPorCategoria?.length > 0 ? (
              info.ventasPorCategoria.map((c, index) => {
                const porcentaje = Math.min(
                  Math.max(Number(c.porcentaje) || 0, 0),
                  100
                );

                return (
                  <View key={`${c.nombre}-${index}`} style={styles.barraFila}>
                    <Text style={styles.barraNombre}>
                      {c.nombre}
                    </Text>

                    <View style={styles.barraFondo}>
                      <View
                        style={[
                          styles.barraLlena,
                          { width: `${porcentaje}%` },
                        ]}
                      />
                    </View>

                    <Text style={styles.barraValor}>
                      {porcentaje.toFixed(0)}%
                    </Text>
                  </View>
                );
              })
            ) : (
              <Text style={styles.mensaje}>
                No hay ventas por categoría en este período.
              </Text>
            )}

            <Text style={styles.seccion}>Exportar reporte</Text>

            <View style={styles.accionesPdf}>
              <TouchableOpacity
                style={[styles.botonPdf, generandoPdf && styles.botonDeshabilitado]}
                onPress={verOGuardarPdf}
                disabled={generandoPdf}
              >
                {generandoPdf ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="document-text-outline" size={18} color="#fff" />
                )}
                <Text style={styles.textoAccionPdf}>Ver / PDF</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.botonCompartir,
                  generandoPdf && styles.botonDeshabilitado,
                ]}
                onPress={compartirPorWhatsApp}
                disabled={generandoPdf}
              >
                {generandoPdf ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="share-social-outline" size={18} color="#fff" />
                )}
                <Text style={styles.textoAccionPdf}>Enviar WhatsApp</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <Text style={styles.mensaje}>
            No hay información disponible.
          </Text>
        )}
      </ScrollView>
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
  scrollContenido: {
    paddingBottom: 28,
  },
  titulo: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0D1B3E',
    marginBottom: 12,
  },
  fila: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  filtro: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
  },
  filtroActivo: {
    backgroundColor: '#1E65C0',
  },
  textoFiltro: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#8A93A6',
  },
  textoFiltroActivo: {
    color: '#fff',
  },
  filaCajas: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  caja: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 85,
  },
  numero: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#1E65C0',
  },
  numeroTop: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1E65C0',
    textAlign: 'center',
  },
  texto: {
    fontSize: 12,
    color: '#8A93A6',
    textAlign: 'center',
  },
  seccion: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#0D1B3E',
    marginTop: 12,
    marginBottom: 8,
  },
  barraFila: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  barraNombre: {
    width: 95,
    fontSize: 12,
    fontWeight: 'bold',
    color: '#0D1B3E',
  },
  barraFondo: {
    flex: 1,
    height: 10,
    backgroundColor: '#E8ECF4',
    borderRadius: 5,
    overflow: 'hidden',
  },
  barraLlena: {
    height: 10,
    backgroundColor: '#1E65C0',
    borderRadius: 5,
  },
  barraValor: {
    width: 38,
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1E65C0',
    textAlign: 'right',
  },
  accionesPdf: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  botonPdf: {
    flex: 1,
    backgroundColor: '#0A1440',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  botonCompartir: {
    flex: 1,
    backgroundColor: '#1E8E5A',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  botonDeshabilitado: {
    opacity: 0.65,
  },
  textoAccionPdf: {
    color: '#fff',
    fontSize: 13,
    fontWeight: 'bold',
  },
  estado: {
    alignItems: 'center',
    padding: 30,
  },
  mensaje: {
    fontSize: 13,
    color: '#8A93A6',
    textAlign: 'center',
    marginTop: 12,
  },
  error: {
    fontSize: 13,
    color: '#D32F2F',
    textAlign: 'center',
    marginBottom: 12,
  },
  botonReintentar: {
    backgroundColor: '#1E65C0',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  textoBoton: {
    color: '#fff',
    fontWeight: 'bold',
  },
});