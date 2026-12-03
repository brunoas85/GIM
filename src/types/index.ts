export interface ResumenEstacion {
  id: string
  nombre: string
  fecha: string
  hora: string
  estado_fwi: string
  fwi: string
  temperatura: string
  humedad: string
  viento: string
  ppt: string
  api: string
}

export interface DetalleEstacion {
  Date: string
  Hora: string
  Temp: string
  HR: string
  WS: string
  'W 10': string
  WD: string
  PPT: string
  Acum: string
  FFMC: string
  DMC: string
  DC: string
  ISI: string
  BUI: string
  FWI: string
  'Estado FWI': string
  nombre: string
  api: string
}

export interface RegistroHistorial {
  Date: string
  Hora: string
  Temp: string
  HR: string
  WS: string
  'W 10'?: string
  WD?: string
  PPT: string
  Acum?: string
  FFMC: string
  DMC: string
  DC: string
  ISI: string
  BUI: string
  FWI: string
  'Estado FWI': string
}

export interface RespuestaHistorial {
  status: string
  estacion_id: string
  nombre_estacion: string
  total_registros: number
  primer_registro: string
  ultimo_registro: string
  datos: RegistroHistorial[]
}

export interface RespuestaHistorialRango extends RespuestaHistorial {
  fecha_inicio: string
  fecha_fin: string
}

export interface ConfiguracionEstacion {
  nombre: string
  latitud: string
  longitud: string
  api: string
  calculo_viento: number
  precipitaciones: string
  activa: boolean
  altitud?: string
}

export interface VistaFwiItem {
  estacion: string
  estacion_id: string
  ffmc: number
  dmc: number
  dc: number
  isi: number
  bui: number
  fwi: number
  fecha: string
  hora: string
}

export interface VistaMeteorItem {
  estacion: string
  estacion_id: string
  temperatura: number
  humedad: number
  viento_kmh: number
  viento_10m: number
  direccion: string
  lluvia_ayer: number
  // Solo en la vista en vivo: si llueve en este momento; null si no hay dato (SMN, estación caída, backend sin el campo)
  llueve?: boolean | null
  acumulado: number
  fecha: string
  hora: string
}

export interface ClimaActualWuItem {
  estacion: string
  nombre: string
  temperatura: number
  humedad: number
  velocidad_viento: number
  // Lluvia de 24 hs hasta las 9:00 (la que usa el FWI), no la del día
  precipitaciones_total: number
  // Intensidad de lluvia actual en mm/h (precipRate de WU). Los servidores sin actualizar no la mandan.
  precipitacion_actual?: number | null
  direccion_viento: string
  latitud: number
  mes: number
}

export interface RespuestaClimaActualWu {
  status: string
  timestamp: string
  total: number
  errores: string[]
  data: ClimaActualWuItem[]
}

export interface ClimaActualSmnItem {
  id: string
  nombre: string
  fecha: string
  hora: string
  temperatura: number
  humedad_relativa: number
  viento_intensidad: number
  viento_direccion: string
  estado_nuboso: string
  presion_superficie: number
  sensacion_termica: number | null
  visibilidad: string
}

export interface RespuestaClimaActualSmn {
  status: string
  timestamp: string
  total: number
  errores: string[]
  actualizado_ahora: boolean
  data: ClimaActualSmnItem[]
}
