import type { CSSProperties } from 'react'

// Estilo común de las celdas de títulos (fila de encabezado y columna de estaciones):
// sombreado ladrillo, texto blanco y bordes interiores gris claro.
export const COLOR_LADRILLO = '#a4442b'
export const BORDE_INTERIOR = '1px solid var(--color-neutral-300)'

// text-align va en línea: la regla .table th del CSS global pisa a las clases de Tailwind
export function estiloTitulo(alineacion: 'left' | 'center' = 'center'): CSSProperties {
  return {
    textAlign: alineacion,
    background: COLOR_LADRILLO,
    color: '#fff',
    borderColor: 'var(--color-neutral-300)',
  }
}
