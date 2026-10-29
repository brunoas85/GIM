interface FechaPartes {
  anio: number
  mes: number
  dia: number
}

function parsearFecha(fecha: string): FechaPartes | null {
  if (!fecha) return null
  // La API devuelve las fechas como YYYYMMDD sin separadores
  if (/^\d{8}$/.test(fecha)) {
    return {
      anio: parseInt(fecha.slice(0, 4), 10),
      mes: parseInt(fecha.slice(4, 6), 10) - 1,
      dia: parseInt(fecha.slice(6, 8), 10),
    }
  }
  const partes = fecha.split(/[-/]/)
  if (partes.length >= 3 && partes[0].length === 4) {
    // YYYY-MM-DD o YYYY/MM/DD
    return { anio: parseInt(partes[0], 10), mes: parseInt(partes[1], 10) - 1, dia: parseInt(partes[2], 10) }
  }
  if (partes.length >= 3 && partes[2].length === 4) {
    // DD-MM-YYYY o DD/MM/YYYY
    return { anio: parseInt(partes[2], 10), mes: parseInt(partes[1], 10) - 1, dia: parseInt(partes[0], 10) }
  }
  return null
}

export function formatearFecha(fecha: string): string {
  const p = parsearFecha(fecha)
  if (!p) return fecha
  const dd = String(p.dia).padStart(2, '0')
  const mm = String(p.mes + 1).padStart(2, '0')
  return `${dd}/${mm}/${p.anio}`
}

export function claveDiaMes(fecha: string): string | null {
  const p = parsearFecha(fecha)
  if (!p || p.mes < 0 || p.mes > 11 || p.dia < 1) return null
  return `${String(p.mes + 1).padStart(2, '0')}-${String(p.dia).padStart(2, '0')}`
}

// La temporada de incendios va de septiembre a agosto del año siguiente
// (no es año calendario). Se identifica por el año en que empieza.
export const MES_INICIO_TEMPORADA = 9

// Año de inicio de la temporada a la que pertenece la fecha
export function temporadaDeFecha(fecha: string): number | null {
  const p = parsearFecha(fecha)
  if (!p) return null
  return p.mes + 1 >= MES_INICIO_TEMPORADA ? p.anio : p.anio - 1
}

function fechaHoraADate(fecha: string, hora: string): Date | null {
  const p = parsearFecha(fecha)
  if (!p) return null
  const [horas, minutos, segundos] = hora.split(':').map(n => parseInt(n, 10))
  if (isNaN(horas) || isNaN(minutos)) return null
  return new Date(p.anio, p.mes, p.dia, horas, minutos, isNaN(segundos) ? 0 : segundos)
}

// Horas transcurridas desde una fecha+hora informadas por la API hasta ahora.
// Se usa para detectar estaciones con datos desactualizados (ver `horasDesde > 24`).
export function horasDesde(fecha: string, hora: string): number | null {
  const d = fechaHoraADate(fecha, hora)
  if (!d) return null
  return (Date.now() - d.getTime()) / 3_600_000
}
