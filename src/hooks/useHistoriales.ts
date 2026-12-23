import { useState, useEffect } from 'react'
import { obtenerHistorial } from '../api/fwi'
import type { RegistroHistorial } from '../types'

// Historiales ya pedidos, compartidos entre montajes: volver a elegir una estación no repite la consulta.
const cache = new Map<string, Promise<RegistroHistorial[]>>()

function pedirHistorial(id: string): Promise<RegistroHistorial[]> {
  let pedido = cache.get(id)
  if (!pedido) {
    pedido = obtenerHistorial(id).then(res => res.datos ?? [])
    // Si falla, se saca de la caché para poder reintentar
    pedido.catch(() => cache.delete(id))
    cache.set(id, pedido)
  }
  return pedido
}

// Carga el historial completo de varias estaciones. Cada una se pide una sola vez.
export function useHistoriales(ids: string[]) {
  const [registros, setRegistros] = useState<Record<string, RegistroHistorial[]>>({})
  const [errores, setErrores] = useState<Record<string, string>>({})
  const clave = ids.join(',')

  useEffect(() => {
    let cancelado = false
    clave.split(',').filter(Boolean).forEach(id => {
      pedirHistorial(id)
        .then(datos => { if (!cancelado) setRegistros(prev => (prev[id] ? prev : { ...prev, [id]: datos })) })
        .catch(err => { if (!cancelado) setErrores(prev => ({ ...prev, [id]: err?.message ?? 'Error al cargar el historial' })) })
    })
    return () => { cancelado = true }
  }, [clave])

  const cargando = ids.some(id => !(id in registros) && !(id in errores))
  return { registros, errores, cargando }
}
