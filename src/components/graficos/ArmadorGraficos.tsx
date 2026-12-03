import { useState, useMemo, type ReactNode } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { useHistoriales } from '../../hooks/useHistoriales'
import { GraficoLinea, type SerieGrafico } from './GraficoLinea'
import { Cargando } from '../ui/Cargando'
import { TooltipSeries } from './TooltipSeries'
import { agregarPorDia, DIAS_DE_TEMPORADA, temporadaActual, etiquetaTemporada } from '../../utils/series'
import { temporadaDeFecha } from '../../utils/fecha'
import type { RegistroHistorial, ResumenEstacion } from '../../types'

// ---------- Opciones ----------

interface Variable {
  clave: string
  etiqueta: string
  unidad: string
  getter: (r: RegistroHistorial) => number | null
  // La lluvia se suma (por día y por mes); el resto se promedia
  esLluvia?: boolean
  dominio?: [number, number]
}

const numero = (v: unknown) => {
  const n = parseFloat(String(v ?? ''))
  return isNaN(n) ? null : n
}

const VARIABLES: Variable[] = [
  { clave: 'FWI', etiqueta: 'FWI', unidad: '', getter: r => numero(r.FWI) },
  { clave: 'ISI', etiqueta: 'ISI', unidad: '', getter: r => numero(r.ISI) },
  { clave: 'BUI', etiqueta: 'BUI', unidad: '', getter: r => numero(r.BUI) },
  { clave: 'FFMC', etiqueta: 'FFMC', unidad: '', getter: r => numero(r.FFMC) },
  { clave: 'DMC', etiqueta: 'DMC', unidad: '', getter: r => numero(r.DMC) },
  { clave: 'DC', etiqueta: 'DC', unidad: '', getter: r => numero(r.DC) },
  { clave: 'Temp', etiqueta: 'Temperatura', unidad: '°C', getter: r => numero(r.Temp) },
  { clave: 'HR', etiqueta: 'Humedad relativa', unidad: '%', getter: r => numero(r.HR), dominio: [0, 100] },
  { clave: 'WS', etiqueta: 'Viento en sup.', unidad: 'km/h', getter: r => numero(r.WS) },
  { clave: 'W10', etiqueta: 'Viento a 10 mts de altura', unidad: 'km/h', getter: r => numero(r['W 10']) },
  { clave: 'PPT', etiqueta: 'Precipitación', unidad: 'mm', getter: r => numero(r.PPT), esLluvia: true },
]

type Tipo = 'diaria' | 'mensual' | 'acumulado'

const TIPOS: { clave: Tipo; etiqueta: string }[] = [
  { clave: 'diaria', etiqueta: 'Línea diaria' },
  { clave: 'mensual', etiqueta: 'Promedio mensual' },
  { clave: 'acumulado', etiqueta: 'Acumulado' },
]

// Las temporadas van de septiembre a agosto; los primeros registros de la red son de septiembre de 2021
const TEMPORADA_ACTUAL = temporadaActual()
const TEMPORADAS = Array.from({ length: TEMPORADA_ACTUAL - 2021 + 1 }, (_, i) => 2021 + i)

const MESES = ['Sep', 'Oct', 'Nov', 'Dic', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago']
// "MM" de cada mes de la temporada, en el mismo orden que MESES
const NUM_MESES = ['09', '10', '11', '12', '01', '02', '03', '04', '05', '06', '07', '08']

// Más líneas que esto no se leen: se bloquean los botones que lo superarían
const MAX_SERIES = 8

// Paleta categórica de 8 colores, validada sobre el fondo del GIM (daltonismo y visión normal).
// El color sigue a la estación (o a la temporada, si hay una sola estación), nunca al orden de la lista.
const PALETA = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']
// Con varias estaciones y varias temporadas, la temporada se distingue por el trazo (líneas) o el relleno (barras)
const TRAZOS = [undefined, '7 4', '2 3', '10 3 2 3']
const RELLENOS = [1, 0.6, 0.35, 0.18]

// Mezcla un color con el fondo del GIM: las barras más claras siguen siendo del mismo color,
// y la leyenda y el tooltip las muestran tal cual (la opacidad no llega a la leyenda)
const FONDO = [0xf3, 0xf2, 0xf2]
function aclarar(hex: string, factor: number): string {
  if (factor >= 1) return hex
  const c = [1, 3, 5].map((i, k) => Math.round(FONDO[k] + (parseInt(hex.slice(i, i + 2), 16) - FONDO[k]) * factor))
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('')
}

// ---------- Cálculos ----------

interface Serie extends SerieGrafico {
  idEstacion: string
  temporada: number
  relleno: number
  registros: number
}

// Valores por día "MM-DD" de la temporada (suma para lluvia, promedio para el resto)
function valoresPorDia(registros: RegistroHistorial[], temporada: number, variable: Variable) {
  const deLaTemporada = registros.filter(r => temporadaDeFecha(String(r.Date ?? '')) === temporada)
  return { porDia: agregarPorDia(deLaTemporada, variable.getter, variable.esLluvia), cantidad: deLaTemporada.length }
}

// Suma corrida a lo largo de la temporada. Termina en el último día con datos, para que la temporada
// en curso no siga como una línea plana hacia el futuro.
function acumular(porDia: Record<string, number | null>): Record<string, number | null> {
  const ultimo = DIAS_DE_TEMPORADA.reduce((u, dia, i) => (porDia[dia] != null ? i : u), -1)
  let suma = 0
  return Object.fromEntries(DIAS_DE_TEMPORADA.map((dia, i) => {
    if (i > ultimo) return [dia, null]
    suma += porDia[dia] ?? 0
    return [dia, suma]
  }))
}

// Un valor por mes de la temporada: suma (lluvia) o promedio de los días con datos
function resumenMensual(porDia: Record<string, number | null>, esLluvia?: boolean): (number | null)[] {
  return NUM_MESES.map(mes => {
    const valores = Object.entries(porDia)
      .filter(([dia, v]) => dia.startsWith(`${mes}-`) && v != null)
      .map(([, v]) => v as number)
    if (!valores.length) return null
    const suma = valores.reduce((a, b) => a + b, 0)
    return esLluvia ? suma : suma / valores.length
  })
}

const redondear = (v: number | null) => (v == null ? null : parseFloat(v.toFixed(2)))

// ---------- Componentes ----------

function BotonOpcion({ activo, deshabilitado, titulo, onClick, children }: {
  activo: boolean
  deshabilitado?: boolean
  titulo?: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      onClick={onClick}
      disabled={deshabilitado}
      title={titulo}
      className="tag"
      style={{
        border: '1px solid var(--color-divider)',
        background: activo ? 'var(--color-text)' : 'transparent',
        color: activo ? '#fff' : 'var(--color-text)',
        fontWeight: activo ? 600 : 400,
        opacity: deshabilitado ? 0.4 : 1,
        cursor: deshabilitado ? 'not-allowed' : 'pointer',
        gap: 6,
      }}
    >
      {children}
    </button>
  )
}

function GrupoOpciones({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] items-start gap-3">
      <p className="text-[11px] font-semibold tracking-[0.12em] uppercase pt-1" style={{ color: 'var(--color-neutral-700)' }}>
        {titulo}
      </p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  )
}

interface Props {
  // Estaciones en el orden en que se muestran (de norte a sur)
  estaciones: ResumenEstacion[]
}

// Armador de gráficos: elegís variable, tipo de gráfico, estaciones y temporadas,
// y se dibuja una serie por cada combinación estación × temporada.
export function ArmadorGraficos({ estaciones }: Props) {
  const [claveVariable, setClaveVariable] = useState('FWI')
  const [tipo, setTipo] = useState<Tipo>('diaria')
  const [idsEstaciones, setIdsEstaciones] = useState<string[]>(() => (estaciones[0] ? [estaciones[0].id] : []))
  const [temporadas, setTemporadas] = useState<number[]>([TEMPORADA_ACTUAL - 1, TEMPORADA_ACTUAL])
  const [verTabla, setVerTabla] = useState(false)

  const variable = VARIABLES.find(v => v.clave === claveVariable) ?? VARIABLES[0]
  // El acumulado solo tiene sentido para la lluvia
  const tipoEfectivo: Tipo = tipo === 'acumulado' && !variable.esLluvia ? 'diaria' : tipo

  const { registros, errores, cargando } = useHistoriales(idsEstaciones)

  const cantidadSeries = idsEstaciones.length * temporadas.length

  const alternarEstacion = (id: string) =>
    setIdsEstaciones(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id)
      // Se mantiene el orden norte → sur
      return estaciones.map(e => e.id).filter(x => x === id || prev.includes(x))
    })
  const alternarTemporada = (t: number) =>
    setTemporadas(prev => (prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t].sort()))

  const varias = idsEstaciones.length > 1

  // Series y sus valores por día, ya según el tipo de gráfico
  const { series, porSerie } = useMemo(() => {
    const series: Serie[] = []
    const porSerie: Record<string, Record<string, number | null>> = {}
    idsEstaciones.forEach(id => {
      const est = estaciones.find(e => e.id === id)
      const indiceEstacion = estaciones.findIndex(e => e.id === id)
      temporadas.forEach((t, i) => {
        const clave = `${id}_${t}`
        const { porDia, cantidad } = valoresPorDia(registros[id] ?? [], t, variable)
        porSerie[clave] = tipoEfectivo === 'acumulado' ? acumular(porDia) : porDia
        series.push({
          clave,
          nombre: `${est?.nombre ?? id} · ${etiquetaTemporada(t)}`,
          // Varias estaciones: color por estación y trazo por temporada. Una sola: color por temporada.
          color: varias ? PALETA[indiceEstacion % PALETA.length] : PALETA[TEMPORADAS.indexOf(t) % PALETA.length],
          trazo: varias ? TRAZOS[i % TRAZOS.length] : undefined,
          relleno: varias ? RELLENOS[i % RELLENOS.length] : 1,
          idEstacion: id,
          temporada: t,
          registros: cantidad,
        })
      })
    })
    return { series, porSerie }
  }, [idsEstaciones, temporadas, registros, variable, tipoEfectivo, estaciones, varias])

  const datosDiarios = useMemo(() => DIAS_DE_TEMPORADA.map(dia => {
    const punto: Record<string, string | number | null> = { dia }
    series.forEach(s => { punto[s.clave] = redondear(porSerie[s.clave]?.[dia] ?? null) })
    return punto
  }), [series, porSerie])

  // Resumen mensual de cada serie: lo usan las barras y la tabla
  const mensual = useMemo(() => Object.fromEntries(series.map(s => {
    const base = tipoEfectivo === 'acumulado'
      // En el acumulado, la tabla muestra el total al cierre de cada mes
      ? NUM_MESES.map(mes => {
          const dias = DIAS_DE_TEMPORADA.filter(d => d.startsWith(`${mes}-`) && porSerie[s.clave]?.[d] != null)
          return dias.length ? porSerie[s.clave][dias[dias.length - 1]] : null
        })
      : resumenMensual(porSerie[s.clave] ?? {}, variable.esLluvia)
    return [s.clave, base.map(redondear)]
  })), [series, porSerie, tipoEfectivo, variable])

  const datosMensuales = useMemo(() => MESES.map((mes, i) => {
    const punto: Record<string, string | number | null> = { mes }
    series.forEach(s => { punto[s.clave] = mensual[s.clave]?.[i] ?? null })
    return punto
  }), [series, mensual])

  const sinDatos = series.filter(s => !cargando && !errores[s.idEstacion] && s.registros === 0)
  const estacionesConError = idsEstaciones.filter(id => errores[id])

  const resumenTipo = tipoEfectivo === 'mensual'
    ? (variable.esLluvia ? 'total mensual' : 'promedio mensual')
    : tipoEfectivo === 'acumulado' ? 'acumulado de la temporada' : (variable.esLluvia ? 'total diario' : 'valor diario')

  const titulo = `${variable.etiqueta} — ${resumenTipo}`
  const tituloTabla = tipoEfectivo === 'acumulado' ? 'Acumulado al fin de mes' : variable.esLluvia ? 'Total mensual' : 'Promedio mensual'
  const unidad = variable.unidad

  return (
    <section className="border-t-2 border-(--color-divider) pt-6 mt-8">
      <h2 className="font-heading font-extrabold text-lg tracking-[-0.01em] mb-1">Armá tu gráfico</h2>
      <p className="text-sm mb-4" style={{ color: 'var(--color-neutral-700)' }}>
        Elegí una variable y combiná estaciones y temporadas (septiembre a agosto). Se dibuja una serie por cada
        combinación, hasta {MAX_SERIES}.
      </p>

      <div className="flex flex-col gap-3 mb-5">
        <GrupoOpciones titulo="Variable">
          {VARIABLES.map(v => (
            <BotonOpcion key={v.clave} activo={v.clave === variable.clave} onClick={() => setClaveVariable(v.clave)}>
              {v.etiqueta}
            </BotonOpcion>
          ))}
        </GrupoOpciones>

        <GrupoOpciones titulo="Gráfico">
          {TIPOS.map(t => {
            const deshabilitado = t.clave === 'acumulado' && !variable.esLluvia
            return (
              <BotonOpcion
                key={t.clave}
                activo={t.clave === tipoEfectivo}
                deshabilitado={deshabilitado}
                titulo={deshabilitado ? 'El acumulado solo está disponible para la precipitación' : undefined}
                onClick={() => setTipo(t.clave)}
              >
                {t.clave === 'mensual' && variable.esLluvia ? 'Total mensual' : t.etiqueta}
              </BotonOpcion>
            )
          })}
        </GrupoOpciones>

        <GrupoOpciones titulo="Estaciones">
          {estaciones.map((e, i) => {
            const activo = idsEstaciones.includes(e.id)
            const excede = !activo && (idsEstaciones.length + 1) * Math.max(temporadas.length, 1) > MAX_SERIES
            return (
              <BotonOpcion
                key={e.id}
                activo={activo}
                deshabilitado={excede}
                titulo={excede ? `Máximo ${MAX_SERIES} series: quitá una temporada o una estación` : undefined}
                onClick={() => alternarEstacion(e.id)}
              >
                {varias && activo && <span className="w-2 h-2 shrink-0" style={{ background: PALETA[i % PALETA.length] }} />}
                {e.nombre}
              </BotonOpcion>
            )
          })}
        </GrupoOpciones>

        <GrupoOpciones titulo="Temporadas">
          {TEMPORADAS.map(t => {
            const activo = temporadas.includes(t)
            const excede = !activo && Math.max(idsEstaciones.length, 1) * (temporadas.length + 1) > MAX_SERIES
            return (
              <BotonOpcion
                key={t}
                activo={activo}
                deshabilitado={excede}
                titulo={excede ? `Máximo ${MAX_SERIES} series: quitá una estación o una temporada` : undefined}
                onClick={() => alternarTemporada(t)}
              >
                {!varias && activo && <span className="w-2 h-2 shrink-0" style={{ background: PALETA[TEMPORADAS.indexOf(t) % PALETA.length] }} />}
                {etiquetaTemporada(t)}
              </BotonOpcion>
            )
          })}
        </GrupoOpciones>
      </div>

      {estacionesConError.length > 0 && (
        <div className="mb-4 text-xs px-3 py-2" style={{ color: 'var(--color-accent-700)', background: 'var(--color-accent-100)' }}>
          No se pudo cargar el historial de: {estacionesConError.map(id => estaciones.find(e => e.id === id)?.nombre ?? id).join(', ')}.
        </div>
      )}

      {cantidadSeries === 0 ? (
        <p className="text-sm text-center py-10" style={{ color: 'var(--color-neutral-500)' }}>
          Elegí al menos una estación y una temporada.
        </p>
      ) : cargando ? (
        <Cargando mensaje="Cargando historiales..." />
      ) : (
        <>
          {tipoEfectivo === 'mensual' ? (
            <div className="border-2 border-(--color-divider) p-4">
              <div className="flex items-baseline justify-between mb-3">
                <h3 className="font-heading font-extrabold text-sm">{titulo}</h3>
                {unidad && <span className="text-xs" style={{ color: 'var(--color-neutral-600)' }}>{unidad}</span>}
              </div>
              <ResponsiveContainer width="100%" height={420}>
                <BarChart data={datosMensuales} margin={{ top: 4, right: 16, left: 0, bottom: 4 }} barCategoryGap="18%" barGap={2}>
                  <CartesianGrid vertical={false} stroke="var(--color-neutral-300)" />
                  <XAxis dataKey="mes" tick={{ fontSize: 11, fill: 'var(--color-neutral-600)' }} tickLine={false} />
                  <YAxis
                    domain={variable.dominio ?? [0, 'auto']}
                    tick={{ fontSize: 11, fill: 'var(--color-neutral-600)' }}
                    tickLine={false}
                    axisLine={false}
                    width={52}
                    tickFormatter={v => `${v}${unidad}`}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--color-neutral-200)' }}
                    content={<TooltipSeries unidad={unidad} series={series.map(s => ({ clave: s.clave, color: aclarar(s.color, s.relleno) }))} />}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} itemSorter={null} formatter={valor => <span style={{ color: 'var(--color-text)' }}>{valor}</span>} />
                  {series.map(s => (
                    <Bar
                      key={s.clave}
                      dataKey={s.clave}
                      name={s.nombre}
                      fill={aclarar(s.color, s.relleno)}
                      stroke={s.relleno < 1 ? s.color : undefined}
                      strokeWidth={s.relleno < 1 ? 1.5 : 0}
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <GraficoLinea
              titulo={titulo}
              unidad={unidad}
              subtitulo={tipoEfectivo === 'acumulado' ? 'acumulado desde el 1/9' : 'valor diario · clic para ampliar con zoom'}
              datos={datosDiarios}
              series={series}
              dominio={variable.dominio}
              alto={420}
            />
          )}

          {sinDatos.length > 0 && (
            <p className="text-xs mt-2" style={{ color: 'var(--color-neutral-600)' }}>
              Sin datos: {sinDatos.map(s => s.nombre).join(', ')}.
            </p>
          )}

          <button onClick={() => setVerTabla(v => !v)} className="btn btn-ghost text-xs mt-3 px-0">
            {verTabla ? 'Ocultar tabla' : 'Ver valores en tabla'}
          </button>

          {verTabla && (
            <div className="overflow-x-auto border-2 border-(--color-divider) mt-2">
              <table className="table" style={{ whiteSpace: 'nowrap' }}>
                <thead>
                  <tr>
                    <th className="text-left align-middle">
                      {tituloTabla}
                      {unidad ? ` (${unidad})` : ''}
                    </th>
                    {MESES.map(m => <th key={m} className="text-center align-middle">{m}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {series.map(s => (
                    <tr key={s.clave}>
                      <td className="font-medium align-middle">
                        <span className="inline-block w-2.5 h-2.5 mr-2 align-middle" style={{ background: aclarar(s.color, s.relleno), border: s.relleno < 1 ? `1px solid ${s.color}` : undefined }} />
                        {s.nombre}
                      </td>
                      {(mensual[s.clave] ?? []).map((v, i) => (
                        <td key={i} className="text-center align-middle tabular-nums">{v == null ? '—' : v.toFixed(1)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  )
}
