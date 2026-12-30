import { useState, useMemo } from 'react'
import { useHistorialTemporadas } from '../../hooks/useHistorialTemporadas'
import { GraficoLinea } from './GraficoLinea'
import { Cargando } from '../ui/Cargando'
import { temporadaDeFecha } from '../../utils/fecha'
import { agregarPorDia, redondearMax, DIAS_DE_TEMPORADA, temporadaActual, etiquetaTemporada } from '../../utils/series'
import type { RegistroHistorial } from '../../types'

// Las series se agrupan por temporada (septiembre a agosto), identificada por su año de inicio.
// Los primeros registros de la red son de septiembre de 2021.
const TEMPORADA_ACTUAL = temporadaActual()
const TEMPORADA_INICIO_RED = 2021
const TEMPORADAS_DISPONIBLES = Array.from(
  { length: TEMPORADA_ACTUAL - TEMPORADA_INICIO_RED + 1 },
  (_, i) => TEMPORADA_INICIO_RED + i
)
// Estaciones cuyo historial vale recién desde una temporada posterior: las anteriores no se muestran.
const PRIMERA_TEMPORADA_POR_ESTACION: Record<string, number> = {
  IALUMI4: 2023, // Aluminé: datos válidos desde el 08/09/2023
}
// Paleta cualitativa: colores de familias (hue) bien separadas entre sí,
// no variaciones de tono de un mismo color, para que cada temporada se distinga
// de un vistazo aunque haya varias curvas superpuestas.
const PALETA = ['#0ea5e9', '#f59e0b', '#16a34a', '#7c3aed', '#dc2626', '#0891b2']
const COLORES: Record<number, string> = Object.fromEntries(
  TEMPORADAS_DISPONIBLES.map((t, i) => [t, PALETA[i % PALETA.length]])
)

export interface ConfigGrafico {
  titulo: string
  unidad: string
  getter: (r: RegistroHistorial) => number | null
  esSuma?: boolean
  dominioFijo?: [number, number]
}

interface Props {
  id: string
  titulo?: string
  graficos: ConfigGrafico[]
  homologarEscalas?: boolean
  disposicion?: 'vertical' | 'horizontal'
  escalaFija?: boolean
}

export function GraficosSeriesAnuales({ id, titulo, graficos, homologarEscalas = true, disposicion = 'vertical', escalaFija = false }: Props) {
  const primeraTemporada = PRIMERA_TEMPORADA_POR_ESTACION[id] ?? TEMPORADA_INICIO_RED
  const temporadasDisponibles = TEMPORADAS_DISPONIBLES.filter(t => t >= primeraTemporada)

  const [temporadasSeleccionadas, setTemporadasSeleccionadas] = useState<number[]>([
    TEMPORADA_ACTUAL - 1,
    TEMPORADA_ACTUAL,
  ])

  const { resultados, cargando, registrosCompletos } = useHistorialTemporadas(id, temporadasSeleccionadas)

  const alternarTemporada = (t: number) => {
    setTemporadasSeleccionadas(prev =>
      prev.includes(t)
        ? prev.filter(a => a !== t)
        : [...prev, t].sort()
    )
  }

  const conteos = useMemo(() =>
    Object.fromEntries(
      Object.entries(resultados).map(([k, v]) => [Number(k), v.registros.length])
    ),
    [resultados]
  )

  const errorGlobal = useMemo(() =>
    Object.values(resultados).find(v => v.error)?.error ?? null,
    [resultados]
  )

  const datosGraficos = useMemo(() => {
    return graficos.map(cfg => {
      const agregadosPorTemporada: Record<number, Record<string, number | null>> = {}
      temporadasSeleccionadas.forEach(t => {
        const res = resultados[t]
        if (res?.registros?.length) {
          agregadosPorTemporada[t] = agregarPorDia(res.registros, cfg.getter, cfg.esSuma)
        }
      })

      const puntos = DIAS_DE_TEMPORADA.map(dia => {
        const punto: Record<string, string | number | null> = { dia }
        temporadasSeleccionadas.forEach(t => {
          const raw = agregadosPorTemporada[t]?.[dia] ?? null
          punto[String(t)] = raw !== null ? parseFloat(raw.toFixed(2)) : null
        })
        return punto
      })

      const tieneDatos = puntos.some(p =>
        temporadasSeleccionadas.some(t => p[String(t)] !== null)
      )

      return {
        titulo: cfg.titulo,
        unidad: cfg.unidad,
        esSuma: cfg.esSuma,
        dominioFijo: cfg.dominioFijo,
        puntos,
        tieneDatos,
      }
    })
  }, [resultados, temporadasSeleccionadas, graficos])

  const maxComunResto = useMemo(() => {
    if (!homologarEscalas) return 0
    let max = 0
    datosGraficos.forEach(g => {
      if (g.dominioFijo) return
      g.puntos.forEach(p => {
        temporadasSeleccionadas.forEach(t => {
          const v = p[String(t)]
          if (typeof v === 'number' && v > max) max = v
        })
      })
    })
    return redondearMax(max)
  }, [datosGraficos, temporadasSeleccionadas, homologarEscalas])

  // Dominio fijo por gráfico calculado sobre todas las temporadas disponibles (no solo las tildadas),
  // para que la escala de cada índice no cambie al activar/desactivar temporadas.
  const dominiosFijosPorGrafico = useMemo(() => {
    if (!escalaFija) return {}
    const doms: Record<string, [number, number]> = {}
    graficos.forEach(cfg => {
      if (cfg.dominioFijo) return
      let max = 0
      registrosCompletos.forEach(r => {
        const temporada = temporadaDeFecha(String(r.Date ?? ''))
        if (temporada !== null && temporada < primeraTemporada) return
        const v = cfg.getter(r)
        if (v !== null && v > max) max = v
      })
      doms[cfg.titulo] = [0, redondearMax(max)]
    })
    return doms
  }, [escalaFija, graficos, registrosCompletos, primeraTemporada])

  // Botones de temporada reutilizables (se pasan al modal de cada gráfico)
  const botonesTemporada = (
    <>
      {temporadasDisponibles.map(t => {
        const activo = temporadasSeleccionadas.includes(t)
        const conteo = conteos[t]
        return (
          <button
            key={t}
            onClick={() => alternarTemporada(t)}
            title={conteo !== undefined ? `${conteo} registros` : undefined}
            className="tag"
            style={{
              border: '1px solid var(--color-divider)',
              background: activo ? 'var(--color-neutral-100)' : 'transparent',
              color: activo ? 'var(--color-text)' : 'var(--color-neutral-500)',
              fontWeight: activo ? 600 : 400,
              gap: 6,
            }}
          >
            <span
              className="w-2 h-2 shrink-0"
              style={{ background: activo ? COLORES[t] : 'var(--color-neutral-300)' }}
            />
            {etiquetaTemporada(t)}
            {conteo === 0 && (
              <span className="text-[10px]" style={{ color: 'var(--color-neutral-400)' }}>sin datos</span>
            )}
          </button>
        )
      })}
    </>
  )

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        {titulo && (
          <h2 className="font-heading font-extrabold text-lg tracking-[-0.01em]">
            {titulo}
          </h2>
        )}
        <div className="flex flex-wrap gap-1.5 ml-auto">
          {botonesTemporada}
        </div>
      </div>

      {errorGlobal && (
        <div className="mb-4 text-xs px-3 py-2" style={{ color: 'var(--color-accent-700)', background: 'var(--color-accent-100)' }}>
          {errorGlobal}
        </div>
      )}

      {cargando ? (
        <Cargando mensaje="Cargando datos históricos..." />
      ) : temporadasSeleccionadas.length === 0 ? (
        <p className="text-sm text-center py-10" style={{ color: 'var(--color-neutral-500)' }}>
          Seleccioná al menos una temporada.
        </p>
      ) : (
        <div className={disposicion === 'horizontal' ? 'grid grid-cols-1 lg:grid-cols-3 gap-5' : 'space-y-5'}>
          {datosGraficos.map(g => (
            <div key={g.titulo}>
              {g.tieneDatos ? (
                <GraficoLinea
                  titulo={g.titulo}
                  unidad={g.unidad}
                  datos={g.puntos}
                  series={temporadasSeleccionadas.map(t => ({
                    clave: String(t),
                    nombre: etiquetaTemporada(t),
                    color: COLORES[t],
                  }))}
                  esSuma={g.esSuma}
                  dominio={
                    escalaFija
                      ? (g.dominioFijo ?? dominiosFijosPorGrafico[g.titulo])
                      : homologarEscalas ? (g.dominioFijo ?? [0, maxComunResto]) : g.dominioFijo
                  }
                  controles={botonesTemporada}
                />
              ) : (
                <div className="border-2 border-(--color-divider) p-4">
                  <p className="text-sm font-semibold mb-1">{g.titulo}</p>
                  <p className="text-xs" style={{ color: 'var(--color-neutral-500)' }}>
                    Sin datos para las temporadas seleccionadas.
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
