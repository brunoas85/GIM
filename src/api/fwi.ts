import type {
  ResumenEstacion,
  DetalleEstacion,
  RespuestaHistorial,
  RespuestaHistorialRango,
  ConfiguracionEstacion,
  VistaFwiItem,
  VistaMeteorItem,
  RespuestaClimaActualWu,
  RespuestaClimaActualSmn,
} from '../types'

// Por defecto se usa /api, que el proxy de Vite (desarrollo) y el rewrite de Vercel
// (producción) redirigen al servidor. La IP directa la bloquea el navegador (CORS).
const BASE_URL = import.meta.env.VITE_API_URL ?? '/api'

function manejarRespuesta(respuesta: Response) {
  if (!respuesta.ok) throw new Error(`Error ${respuesta.status}: ${respuesta.statusText}`)
}

async function get<T>(ruta: string): Promise<T> {
  const respuesta = await fetch(`${BASE_URL}${ruta}`)
  manejarRespuesta(respuesta)
  return respuesta.json()
}

export const obtenerConfigEstaciones = () =>
  get<Record<string, ConfiguracionEstacion>>('/estaciones/config')

// /estaciones lista todos los CSV de la carpeta del server (incluidos backups como "87765_viejo"),
// así que se filtra por las estaciones configuradas. Si la config falla, se muestran todas.
export const obtenerEstaciones = async () => {
  const [estaciones, config] = await Promise.all([
    get<ResumenEstacion[]>('/estaciones'),
    obtenerConfigEstaciones().catch(() => null),
  ])
  return config ? estaciones.filter((e) => e.id in config) : estaciones
}

export const obtenerEstacion = (id: string) =>
  get<DetalleEstacion>(`/estacion/${id}`)

export const obtenerHistorial = (id: string) =>
  get<RespuestaHistorial>(`/estacion/${id}/historial`)

export const obtenerHistorialRango = async (
  id: string,
  fechaInicio: string,
  fechaFin: string
): Promise<RespuestaHistorialRango> => {
  const respuesta = await fetch(
    `${BASE_URL}/estacion/${id}/historial/rango?fecha_inicio=${fechaInicio}&fecha_fin=${fechaFin}`
  )
  // La API responde 404 cuando no hay registros en el rango (no es un error real)
  if (respuesta.status === 404) {
    return {
      status: 'success',
      estacion_id: id,
      nombre_estacion: '',
      total_registros: 0,
      primer_registro: '',
      ultimo_registro: '',
      fecha_inicio: fechaInicio,
      fecha_fin: fechaFin,
      datos: [],
    }
  }
  manejarRespuesta(respuesta)
  return respuesta.json()
}

export const obtenerVistaFwi = () =>
  get<{ status: string; fecha_reporte: { fecha: string; hora: string }; data: VistaFwiItem[] }>(
    '/vista_fwi'
  )

export const obtenerVistaDatosMeteor = () =>
  get<{ status: string; fecha_reporte: { fecha: string; hora: string }; data: VistaMeteorItem[] }>(
    '/vista_datos_meteorologicos'
  )

// Consulta en vivo a Weather Underground: puede tardar unos segundos porque
// el backend interroga la API externa en el momento (no es un reporte cacheado).
export const obtenerClimaActualWu = () =>
  get<RespuestaClimaActualWu>('/clima_actual_wu')

// Consulta en vivo al SMN (Chapelco y Bariloche), análoga a obtenerClimaActualWu.
export const obtenerClimaActualSmn = () =>
  get<RespuestaClimaActualSmn>('/clima_actual_smn')
