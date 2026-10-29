import { useState, useEffect, useMemo } from 'react'
import { obtenerHistorial } from '../api/fwi'
import { temporadaDeFecha } from '../utils/fecha'
import type { RegistroHistorial } from '../types'

export interface ResultadoTemporada {
  registros: RegistroHistorial[]
  error: string | null
}

// Carga el historial completo de la estación una sola vez y filtra por temporada
// (septiembre a agosto) en memoria. Esto evita race conditions y problemas con el endpoint /rango.
export function useHistorialTemporadas(id: string, temporadas: number[]) {
  const [todosLosRegistros, setTodosLosRegistros] = useState<RegistroHistorial[]>([])
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  useEffect(() => {
    if (!id) { setTodosLosRegistros([]); setErrorCarga(null); return }
    let cancelado = false
    setCargando(true)
    setErrorCarga(null)

    obtenerHistorial(id)
      .then(res => { if (!cancelado) setTodosLosRegistros(res.datos ?? []) })
      .catch(err => { if (!cancelado) setErrorCarga(err?.message ?? 'Error al cargar historial') })
      .finally(() => { if (!cancelado) setCargando(false) })

    return () => { cancelado = true }
  }, [id])

  const resultados = useMemo((): Record<number, ResultadoTemporada> => {
    if (errorCarga) {
      return Object.fromEntries(
        temporadas.map(t => [t, { registros: [], error: errorCarga }])
      )
    }
    return Object.fromEntries(
      temporadas.map(t => {
        const registros = todosLosRegistros.filter(r => temporadaDeFecha(String(r.Date ?? '')) === t)
        return [t, { registros, error: null }]
      })
    )
  }, [todosLosRegistros, temporadas, errorCarga])

  return { resultados, cargando, registrosCompletos: todosLosRegistros }
}
