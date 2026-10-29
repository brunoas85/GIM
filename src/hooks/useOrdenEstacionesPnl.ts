import { useState, useEffect, useMemo } from 'react'
import * as XLSX from 'xlsx'
import { normalizarNombre } from '../utils/nombreEstacion'

export interface EstacionOrden {
  nombre: string
  normalizado: string
}

// Orden de estaciones tal como figuran en EstacionesAnual.xlsx (mismo orden que
// la tabla de Precipitaciones anuales), para reutilizar en otras vistas.
export function useOrdenEstacionesPnl(): EstacionOrden[] {
  const [orden, setOrden] = useState<EstacionOrden[]>([])

  useEffect(() => {
    let cancelado = false
    fetch('/EstacionesAnual.xlsx')
      .then(r => r.arrayBuffer())
      .then(buf => {
        if (cancelado) return
        const wb = XLSX.read(buf, { type: 'array' })
        const ws = wb.Sheets[wb.SheetNames[0]]
        const rows = XLSX.utils.sheet_to_json<(string | number)[]>(ws, { header: 1, defval: '' })
        const nombres = rows.slice(2)
          .filter(row => row[0])
          .map(row => {
            const nombre = String(row[0])
            return { nombre, normalizado: normalizarNombre(nombre) }
          })
          .filter(o => o.normalizado !== 'meliquina')
        setOrden(nombres)
      })
      .catch(() => {})
    return () => { cancelado = true }
  }, [])

  return orden
}

// Ordena estaciones de norte a sur según el Excel (mismo orden que la barra lateral).
// Las que no figuran en el Excel van al final, en el orden en que llegaron.
export function ordenarSegunPnl<T>(items: T[], orden: EstacionOrden[], nombreDe: (item: T) => string): T[] {
  if (orden.length === 0) return items
  const posicion = new Map(orden.map((o, i) => [o.normalizado, i]))
  const pos = (item: T) => posicion.get(normalizarNombre(nombreDe(item))) ?? orden.length
  return [...items].sort((a, b) => pos(a) - pos(b))
}

export function useEstacionesOrdenadas<T>(items: T[], nombreDe: (item: T) => string): T[] {
  const orden = useOrdenEstacionesPnl()
  return useMemo(() => ordenarSegunPnl(items, orden, nombreDe), [items, orden, nombreDe])
}
