import {
  BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer,
} from 'recharts'
import type { ResumenEstacion } from '../../types'
import { obtenerConfigEstado } from '../../utils/fwi'
import { f1 } from '../../utils/formato'

interface Props {
  estaciones: ResumenEstacion[]
}

interface Punto {
  nombre: string
  fwi: number
  estado: string
}

// Límites inferiores de cada nivel (Moderado, Alto, Muy alto, Extremo).
// Las líneas permiten leer el nivel por la altura de la barra, sin depender solo del color.
const LIMITES_FWI = [8.3, 20.8, 39.4, 59.8]

const TINTA_EJE = 'var(--color-neutral-700)'

function TooltipFwi({ active, payload }: { active?: boolean; payload?: { payload: Punto }[] }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  const config = obtenerConfigEstado(p.estado)
  return (
    <div
      className="px-3 py-2 text-xs"
      style={{ background: 'var(--color-bg)', border: '1px solid var(--color-divider)', boxShadow: 'var(--shadow-md)' }}
    >
      <p className="font-semibold">{p.nombre}</p>
      <p className="flex items-center gap-1.5 mt-1">
        <span className="w-2.5 h-2.5" style={{ background: config.tono, border: '1px solid var(--color-text)' }} />
        <span className="tabular-nums font-semibold">FWI {f1(p.fwi)}</span>
        <span style={{ color: 'var(--color-neutral-700)' }}>· {config.etiqueta}</span>
      </p>
    </div>
  )
}

// Gráfico de barras con el FWI actual de cada estación, en el mismo orden que las tarjetas.
export function GraficoFwiEstaciones({ estaciones }: Props) {
  const datos: Punto[] = estaciones
    .map(e => ({ nombre: e.nombre, fwi: parseFloat(e.fwi), estado: e.estado_fwi }))
    .filter(p => !isNaN(p.fwi))

  return (
    <div className="w-full h-full flex flex-col">
      <p className="text-[11px] font-semibold tracking-[0.12em] uppercase" style={{ color: 'var(--color-neutral-700)' }}>
        FWI actual por estación
      </p>
      <div className="flex-1 min-h-0 mt-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={datos} margin={{ top: 6, right: 4, bottom: 0, left: -18 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="var(--color-neutral-300)" strokeWidth={1} />
            {LIMITES_FWI.map(limite => (
              <ReferenceLine key={limite} y={limite} stroke="var(--color-neutral-500)" strokeDasharray="3 3" />
            ))}
            <XAxis
              dataKey="nombre"
              interval={0}
              tick={{ fontSize: 11, fill: TINTA_EJE }}
              tickLine={false}
              axisLine={{ stroke: 'var(--color-neutral-500)' }}
            />
            <YAxis
              tick={{ fontSize: 11, fill: TINTA_EJE }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip content={<TooltipFwi />} cursor={{ fill: 'var(--color-neutral-200)' }} />
            <Bar dataKey="fwi" radius={[4, 4, 0, 0]} isAnimationActive={false}>
              {datos.map(p => (
                <Cell key={p.nombre} fill={obtenerConfigEstado(p.estado).tono} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
