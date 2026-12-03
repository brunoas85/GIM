import { useState, useMemo, useEffect, useRef, useCallback, type ReactNode, type MouseEvent } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, ReferenceArea,
  useYAxisInverseScale, type InverseScaleFunction, type MouseHandlerDataParam,
} from 'recharts'
import { ModalAmpliado } from '../ui/ModalAmpliado'
import { TooltipSeries } from './TooltipSeries'

export interface SerieGrafico {
  clave: string
  nombre: string
  color: string
  // Patrón de trazo (strokeDasharray); sin valor, línea continua
  trazo?: string
}

interface Props {
  titulo: string
  unidad: string
  datos: Record<string, string | number | null>[]
  series: SerieGrafico[]
  esSuma?: boolean
  dominio?: [number, number]
  controles?: ReactNode
  // Reemplaza el texto "valor diario" / "acumulado diario" de la tarjeta
  subtitulo?: string
  // Alto del gráfico en la tarjeta compacta (px)
  alto?: number
}

// Punto donde empieza o termina el arrastre: índice del día (eje X) y valor del eje Y
interface PuntoSeleccion {
  indice: number
  valor: number | null
}

interface Zoom {
  izq: number
  der: number
  // Rango del eje Y; null si el arrastre fue casi horizontal y solo se acota el eje X
  dominioY: [number, number] | null
}

// Por debajo de este desplazamiento vertical (px) el arrastre se toma como zoom solo en X
const MIN_ARRASTRE_Y_PX = 8

function formatearEtiquetaDia(valor: string) {
  const [mes, dia] = valor.split('-')
  return `${dia}/${mes}`
}

// Expone la escala inversa del eje Y (píxel → valor) fuera del gráfico.
// Se renderiza como hijo de LineChart porque el hook necesita el contexto del gráfico.
function CapturaEscalaY({ alCambiar }: { alCambiar: (escala: InverseScaleFunction | undefined) => void }) {
  const escala = useYAxisInverseScale()
  useEffect(() => { alCambiar(escala) }, [alCambiar, escala])
  return null
}

export function GraficoLinea({ titulo, unidad, datos, series, esSuma, dominio, controles, subtitulo, alto = 300 }: Props) {
  const [expandido, setExpandido] = useState(false)

  const [inicioSel, setInicioSel] = useState<PuntoSeleccion | null>(null)
  const [finSel, setFinSel] = useState<PuntoSeleccion | null>(null)
  const [pixelInicioY, setPixelInicioY] = useState(0)
  const [pixelFinY, setPixelFinY] = useState(0)
  const [zoom, setZoom] = useState<Zoom | null>(null)
  const contenedorRef = useRef<HTMLDivElement>(null)
  const escalaYRef = useRef<InverseScaleFunction | undefined>(undefined)
  const guardarEscalaY = useCallback((escala: InverseScaleFunction | undefined) => { escalaYRef.current = escala }, [])

  const seleccionando = inicioSel !== null
  const zoomed = zoom !== null

  // Con zoom se grafica solo el tramo elegido; los índices de los eventos son relativos a ese tramo.
  // Los días se ordenan por temporada (septiembre → agosto): se comparan por índice, no por texto.
  const desplazamiento = zoom?.izq ?? 0
  const datosVisibles = useMemo(
    () => zoom ? datos.slice(zoom.izq, zoom.der + 1) : datos,
    [datos, zoom]
  )
  const etiquetaDia = (indice: number) => String(datos[indice]?.dia ?? '')

  const ticksMes = useMemo(
    () => datos.map(d => String(d.dia)).filter(dia => dia.endsWith('-01')),
    [datos]
  )

  const resetearZoom = () => {
    setInicioSel(null); setFinSel(null)
    setZoom(null)
  }

  const cancelarSeleccion = () => { setInicioSel(null); setFinSel(null) }

  // Posición vertical del mouse relativa al gráfico, en píxeles
  const pixelY = (e: MouseEvent) => {
    const rect = contenedorRef.current?.getBoundingClientRect()
    return rect ? e.clientY - rect.top : 0
  }

  const valorY = (px: number) => {
    const v = escalaYRef.current?.(px)
    return typeof v === 'number' && isFinite(v) ? v : null
  }

  // Recharts 3 informa el índice activo como texto ("123"); se convierte a número
  const indiceActivo = (estado: MouseHandlerDataParam) => {
    const i = Number(estado?.activeIndex)
    return estado?.activeIndex != null && Number.isInteger(i) ? desplazamiento + i : null
  }

  const alPresionar = (estado: MouseHandlerDataParam, e: MouseEvent) => {
    const indice = indiceActivo(estado)
    if (indice === null) return
    const px = pixelY(e)
    setInicioSel({ indice, valor: valorY(px) })
    setFinSel(null)
    setPixelInicioY(px)
  }

  const alMover = (estado: MouseHandlerDataParam, e: MouseEvent) => {
    const indice = indiceActivo(estado)
    if (!seleccionando || indice === null) return
    const px = pixelY(e)
    setFinSel({ indice, valor: valorY(px) })
    setPixelFinY(px)
  }

  const aplicarZoom = () => {
    if (!inicioSel || !finSel || inicioSel.indice === finSel.indice) { cancelarSeleccion(); return }
    const izq = Math.min(inicioSel.indice, finSel.indice)
    const der = Math.max(inicioSel.indice, finSel.indice)

    let dominioY: [number, number] | null = zoom?.dominioY ?? null
    const arrastreVertical = Math.abs(pixelFinY - pixelInicioY) >= MIN_ARRASTRE_Y_PX
    if (arrastreVertical && inicioSel.valor !== null && finSel.valor !== null) {
      const min = Math.min(inicioSel.valor, finSel.valor)
      const max = Math.max(inicioSel.valor, finSel.valor)
      dominioY = ajustarDominio(min, max)
    }

    setZoom({ izq, der, dominioY })
    cancelarSeleccion()
  }

  // Rectángulo de selección: abarca solo X si el arrastre fue casi horizontal
  const areaSeleccion = () => {
    if (!inicioSel || !finSel) return null
    const vertical = Math.abs(pixelFinY - pixelInicioY) >= MIN_ARRASTRE_Y_PX
    const y = vertical && inicioSel.valor !== null && finSel.valor !== null
      ? { y1: inicioSel.valor, y2: finSel.valor }
      : {}
    return (
      <ReferenceArea
        x1={etiquetaDia(inicioSel.indice)}
        x2={etiquetaDia(finSel.indice)}
        {...y}
        fill="var(--color-accent)"
        fillOpacity={0.15}
        stroke="var(--color-accent)"
        strokeOpacity={0.5}
        ifOverflow="hidden"
      />
    )
  }

  // Ticks del eje X de la vista ampliada: densidad según la cantidad de días visibles
  const ticksAmpliado = useMemo(() => {
    const dias = datosVisibles.length
    let cadaDias: number
    if (dias <= 21) cadaDias = 1
    else if (dias <= 90) cadaDias = 7
    else if (dias <= 180) cadaDias = 14
    else return ticksMes
    return datosVisibles.map(d => String(d.dia)).filter((_, i) => i % cadaDias === 0)
  }, [datosVisibles, ticksMes])

  const dominioY = zoom?.dominioY ?? dominio ?? ['auto', 'auto']
  // Decimales de las marcas del eje Y con zoom: los mismos que tenga el paso entre marcas
  const decimalesY = zoom?.dominioY
    ? (String(pasoLindo(zoom.dominioY[1] - zoom.dominioY[0])).split('.')[1] ?? '').length
    : 0

  const conTrazos = series.some(s => s.trazo)
  const lineas = series.map(s => (
    <Line
      key={s.clave}
      type="monotone"
      dataKey={s.clave}
      name={s.nombre}
      stroke={s.color}
      strokeWidth={2}
      strokeDasharray={s.trazo}
      // La leyenda dibuja una línea con el mismo trazo, así la temporada se distingue también ahí
      legendType={conTrazos ? 'plainline' : undefined}
      dot={false}
      connectNulls
      activeDot={{ r: 4 }}
    />
  ))

  const tooltip = (
    <Tooltip content={<TooltipSeries unidad={unidad} series={series} formatearEtiqueta={formatearEtiquetaDia} />} />
  )

  const ejeYAmpliado = (
    <YAxis
      domain={dominioY}
      allowDataOverflow={!!zoom?.dominioY}
      ticks={zoom?.dominioY ? marcasDominio(zoom.dominioY) : undefined}
      tick={{ fontSize: 11, fill: 'var(--color-neutral-600)' }}
      width={52}
      tickFormatter={v => `${typeof v === 'number' ? v.toFixed(decimalesY) : v}${unidad}`}
    />
  )

  const eventosArrastre = {
    style: { cursor: seleccionando ? 'crosshair' : 'zoom-in' },
    onMouseDown: alPresionar,
    onMouseMove: alMover,
    onMouseUp: aplicarZoom,
    onMouseLeave: () => { if (seleccionando) cancelarSeleccion() },
  }

  return (
    <>
      {/* Tarjeta compacta */}
      <div
        onClick={() => setExpandido(true)}
        title="Clic para ampliar con zoom"
        className="border-2 border-(--color-divider) p-4 cursor-pointer"
      >
        <div className="flex items-baseline justify-between mb-3">
          <h3 className="font-heading font-extrabold text-sm">{titulo}</h3>
          <span className="text-xs" style={{ color: 'var(--color-neutral-600)' }}>
            {subtitulo ?? (esSuma ? 'acumulado diario' : 'valor diario')}{unidad ? ` · ${unidad}` : ''}
          </span>
        </div>
        <ResponsiveContainer width="100%" height={alto}>
          <LineChart data={datos} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-neutral-300)" />
            <XAxis
              dataKey="dia"
              tick={{ fontSize: 11, fill: 'var(--color-neutral-600)' }}
              tickFormatter={formatearEtiquetaDia}
              ticks={ticksMes}
            />
            <YAxis
              domain={dominio ?? ['auto', 'auto']}
              tick={{ fontSize: 11, fill: 'var(--color-neutral-600)' }}
              width={48}
              tickFormatter={v => `${v}${unidad}`}
            />
            {tooltip}
            <Legend wrapperStyle={{ fontSize: 12 }} itemSorter={null} formatter={valor => <span style={{ color: 'var(--color-text)' }}>{valor}</span>} />
            {lineas}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Modal ampliado con controles de temporada y zoom por arrastre en ambos ejes */}
      {expandido && (
        <ModalAmpliado
          titulo={titulo}
          onClose={() => { setExpandido(false); resetearZoom() }}
        >
          <div className="select-none">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 min-h-[24px]">
              <div className="flex flex-wrap gap-1.5">
                {controles}
              </div>
              {zoomed ? (
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs" style={{ color: 'var(--color-neutral-600)' }}>Arrastrá un recuadro para hacer más zoom</span>
                  <button onClick={resetearZoom} className="btn btn-ghost text-xs">
                    ↺ Restablecer
                  </button>
                </div>
              ) : (
                <span className="text-xs shrink-0" style={{ color: 'var(--color-neutral-600)' }}>
                  Arrastrá un recuadro para hacer zoom
                </span>
              )}
            </div>

            {/* Con zoom se grafica solo el tramo elegido, con ambos ejes acotados al recuadro */}
            <div ref={contenedorRef}>
              <ResponsiveContainer width="100%" height={540}>
                <LineChart
                  data={datosVisibles}
                  margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
                  {...eventosArrastre}
                >
                  <CapturaEscalaY alCambiar={guardarEscalaY} />
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-neutral-300)" />
                  <XAxis
                    dataKey="dia"
                    tick={{ fontSize: 11, fill: 'var(--color-neutral-600)' }}
                    tickFormatter={formatearEtiquetaDia}
                    ticks={ticksAmpliado}
                  />
                  {ejeYAmpliado}
                  {tooltip}
                  <Legend wrapperStyle={{ fontSize: 12 }} itemSorter={null} formatter={valor => <span style={{ color: 'var(--color-text)' }}>{valor}</span>} />
                  {areaSeleccion()}
                  {lineas}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </ModalAmpliado>
      )}
    </>
  )
}

// Paso "lindo" (1, 2, 2.5 o 5 × 10^n) para dividir el rango del zoom vertical en ~8 marcas
function pasoLindo(rango: number): number {
  const bruto = (rango || 1) / 8
  const potencia = Math.pow(10, Math.floor(Math.log10(bruto)))
  const factor = [1, 2, 2.5, 5, 10].find(f => f * potencia >= bruto) ?? 10
  return factor * potencia
}

// Ajusta los límites del zoom vertical a múltiplos del paso, para que las marcas queden redondas
function ajustarDominio(min: number, max: number): [number, number] {
  const paso = pasoLindo(max - min)
  const redondear = (v: number) => parseFloat(v.toFixed(6))
  return [redondear(Math.floor(min / paso) * paso), redondear(Math.ceil(max / paso) * paso)]
}

function marcasDominio([min, max]: [number, number]): number[] {
  const paso = pasoLindo(max - min)
  const marcas: number[] = []
  for (let v = min; v <= max + paso / 1000; v += paso) marcas.push(parseFloat(v.toFixed(6)))
  return marcas
}
