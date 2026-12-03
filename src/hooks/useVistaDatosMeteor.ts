import { useState, useEffect, useCallback } from 'react'
import { obtenerVistaDatosMeteor, obtenerClimaActualWu, obtenerClimaActualSmn, obtenerConfigEstaciones } from '../api/fwi'
import type { VistaMeteorItem } from '../types'

// Únicas estaciones SMN activas: Chapelco y Bariloche.
export const IDS_SMN = new Set(['87761', '87765'])

interface ValorVivo {
  temperatura: number
  humedad: number
  viento_kmh: number
  // Intensidad de lluvia actual en mm/h (precipRate de WU). El SMN no la informa: null.
  precipitacionActual: number | null
  direccion: string
  fecha: string
  hora: string
}

export function useVistaDatosMeteor() {
  const [datos, setDatos] = useState<VistaMeteorItem[]>([])
  const [actualizadoEn, setActualizadoEn] = useState<Date | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const cargar = useCallback(() => {
    setCargando(true)
    setError(null)
    Promise.all([
      obtenerVistaDatosMeteor(),
      obtenerClimaActualWu().catch(() => null),
      obtenerClimaActualSmn().catch(() => null),
      obtenerConfigEstaciones().catch(() => null),
    ])
      .then(([reporte, vivoWu, vivoSmn, config]) => {
        // El reporte periódico cubre todas las estaciones (WU + SMN); lo pisamos
        // con los valores en vivo de WU y SMN, consultados a cada API externa en este momento.
        const ahora = new Date()
        const fechaAhora = ahora.toISOString().slice(0, 10)
        const horaAhora = ahora.toTimeString().slice(0, 5)
        // El viento a 10 m se calcula igual que en el servidor: viento en superficie × calculo_viento
        // de cada estación (1,48 en las WU, 1 en las SMN, que ya miden a 10 m). Así las dos columnas
        // son de la misma consulta en vivo. Si no hay config, se queda el valor del reporte.
        const a10m = (id: string, viento: number, delReporte: number) => {
          const factor = config?.[id]?.calculo_viento
          return factor ? viento * factor : delReporte
        }
        const vivoPorId = new Map<string, ValorVivo>()
        for (const v of vivoWu?.data ?? []) {
          // WU no informa su propia fecha/hora de observación: al ser una
          // consulta en vivo a la API externa, usamos el momento de la consulta.
          vivoPorId.set(v.estacion, {
            temperatura: v.temperatura,
            humedad: v.humedad,
            viento_kmh: v.velocidad_viento,
            precipitacionActual: v.precipitacion_actual ?? null,
            direccion: v.direccion_viento,
            fecha: fechaAhora,
            hora: horaAhora,
          })
        }
        for (const v of vivoSmn?.data ?? []) {
          if (!IDS_SMN.has(v.id)) continue
          // El SMN sí informa la fecha/hora real de su medición (se actualiza
          // cada 1 hora): se usa esa, no el momento de la consulta.
          vivoPorId.set(v.id, {
            temperatura: v.temperatura,
            humedad: v.humedad_relativa,
            viento_kmh: v.viento_intensidad,
            precipitacionActual: null,
            direccion: v.viento_direccion,
            fecha: v.fecha,
            hora: v.hora,
          })
        }
        const combinados = reporte.data.map(d => {
          const v = vivoPorId.get(d.estacion_id)
          if (!v) return { ...d, llueve: null }
          return {
            ...d,
            temperatura: v.temperatura,
            humedad: v.humedad,
            viento_kmh: v.viento_kmh,
            viento_10m: a10m(d.estacion_id, v.viento_kmh, d.viento_10m),
            // precipitaciones_total no sirve acá: es la lluvia de 24 hs hasta las 9:00 (para el FWI)
            llueve: v.precipitacionActual == null ? null : v.precipitacionActual > 0,
            direccion: v.direccion,
            fecha: v.fecha,
            hora: v.hora,
          }
        })
        setDatos(combinados)
        setActualizadoEn(ahora)
      })
      .catch(() => setError('No se pudieron cargar los datos meteorológicos'))
      .finally(() => setCargando(false))
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  return { datos, actualizadoEn, cargando, error, recargar: cargar }
}
