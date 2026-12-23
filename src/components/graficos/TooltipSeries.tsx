// Contenido del tooltip para gráficos con varias series: texto en la tinta normal
// y, al lado, una muestra del color (y del trazo) de cada serie.
interface ItemTooltip {
  name?: string | number
  dataKey?: unknown
  value?: unknown
  color?: string
  fill?: string
  stroke?: string
  strokeDasharray?: string | number
}

interface Props {
  active?: boolean
  label?: string | number
  payload?: ItemTooltip[]
  unidad: string
  formatearEtiqueta?: (label: string) => string
  // Color y trazo de cada serie, por su clave (dataKey)
  series?: { clave: string; color: string; trazo?: string }[]
}

export function TooltipSeries({ active, label, payload, unidad, formatearEtiqueta, series }: Props) {
  if (!active || !payload?.length) return null
  const items = payload.filter(p => typeof p.value === 'number')
  if (!items.length) return null
  const titulo = typeof label === 'string' && formatearEtiqueta ? formatearEtiqueta(label) : label

  return (
    <div
      className="px-3 py-2 text-xs"
      style={{ background: 'var(--color-bg)', border: '2px solid var(--color-divider)', fontFamily: 'var(--font-body)' }}
    >
      <p className="font-semibold mb-1">{titulo}</p>
      {items.map(p => {
        const serie = series?.find(s => s.clave === String(p.dataKey))
        const color = serie?.color ?? p.stroke ?? p.fill ?? p.color ?? 'var(--color-text)'
        const trazo = serie ? serie.trazo : (p.strokeDasharray ? String(p.strokeDasharray) : undefined)
        return (
          <p key={String(p.name)} className="flex items-center gap-2 leading-5">
            <svg width="18" height="8" aria-hidden className="shrink-0">
              <line x1="0" y1="4" x2="18" y2="4" stroke={color} strokeWidth="3" strokeDasharray={trazo} />
            </svg>
            <span className="flex-1">{p.name}</span>
            <span className="tabular-nums font-semibold">{(p.value as number).toFixed(1)}{unidad ? ` ${unidad}` : ''}</span>
          </p>
        )
      })}
    </div>
  )
}
