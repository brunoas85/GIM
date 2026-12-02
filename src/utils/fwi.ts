interface ConfigEstado {
  tono: string
  texto: string
  etiqueta: string
}

const CONFIG_ESTADO_FWI: Record<string, ConfigEstado> = {
  BAJO:      { tono: '#3f8f4a', texto: '#fff', etiqueta: 'Bajo' },
  MODERADO:  { tono: '#d6a800', texto: '#201e1d', etiqueta: 'Moderado' },
  ALTO:      { tono: '#e2740b', texto: '#fff', etiqueta: 'Alto' },
  'MUY ALTO':{ tono: '#ec3013', texto: '#fff', etiqueta: 'Muy Alto' },
  EXTREMO:   { tono: '#4d170e', texto: '#fff', etiqueta: 'Extremo' },
}

// Rangos de FWI que se muestran como referencia en el panel (de mayor a menor peligro)
export const RANGOS_FWI: { estado: string; rango: string }[] = [
  { estado: 'EXTREMO',  rango: 'más de 59,8' },
  { estado: 'MUY ALTO', rango: '39,4 a 59,8' },
  { estado: 'ALTO',     rango: '20,8 a 39,3' },
  { estado: 'MODERADO', rango: '8,3 a 20,7' },
  { estado: 'BAJO',     rango: '0 a 8,2' },
]

const DEFAULT_CONFIG: ConfigEstado = {
  tono: '#9b9797',
  texto: '#fff',
  etiqueta: 'Sin datos',
}

export function obtenerConfigEstado(estado: string): ConfigEstado {
  return CONFIG_ESTADO_FWI[estado?.toUpperCase()] ?? DEFAULT_CONFIG
}
