import { useCallback, useRef, useState } from 'react'

// Cantidad de columnas de una grilla con repeat(auto-fit, minmax(anchoMinimo, 1fr)) y sin gap.
// Devuelve un ref para la grilla: se recalcula cada vez que cambia su ancho.
export function useColumnasGrilla(anchoMinimo: number) {
  const [columnas, setColumnas] = useState(1)
  const observador = useRef<ResizeObserver | null>(null)

  const ref = useCallback((elemento: HTMLElement | null) => {
    observador.current?.disconnect()
    observador.current = null
    if (!elemento) return
    const medir = () => setColumnas(Math.max(1, Math.floor(elemento.clientWidth / anchoMinimo)))
    medir()
    observador.current = new ResizeObserver(medir)
    observador.current.observe(elemento)
  }, [anchoMinimo])

  return { ref, columnas }
}
