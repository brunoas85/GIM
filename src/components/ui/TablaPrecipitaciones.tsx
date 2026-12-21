import { useState, useEffect, useMemo } from 'react'
import * as XLSX from 'xlsx'
import { Cargando } from './Cargando'
import { obtenerEstaciones, obtenerHistorialRango } from '../../api/fwi'
import { normalizarNombre } from '../../utils/nombreEstacion'
import { estiloTitulo, BORDE_INTERIOR } from '../../utils/estiloTablas'

interface FilaEstacion {
  nombre: string
  valores: Record<number, number>
}

interface DatosTabla {
  años: number[]
  filas: FilaEstacion[]
}

interface RegistroCalculado {
  nombre: string
  desde: number
  porAño: Record<number, number>
}

// Desde este año los totales se calculan sumando la precipitación diaria del historial
// de cada estación. Los años anteriores salen del Excel (registros históricos cerrados);
// sus columnas de este año en adelante se ignoran porque son una foto desactualizada.
const AÑO_INICIO_CALCULO = 2026

// Última columna que se muestra aunque el año todavía no haya empezado
// (queda con "—" hasta que haya datos). Después se usa el año en curso.
const ÚLTIMO_AÑO_MOSTRADO = 2027

// Estaciones que no están en el Excel: sus años anteriores también se calculan
// desde el historial de la BD (id de estación → primer año a calcular).
const INICIO_CALCULO_POR_ESTACION: Record<string, number> = {
  '87765': 2024, // Bariloche (SMN)
}

// Estaciones con datos de fuente SMN (además de Chapelco, que ya trae el
// sufijo en el Excel): se agrega la marca para que quede igual de clara.
const ESTACIONES_SMN = ['bariloche']

function agregarSufijoSmn(nombre: string): string {
  if (ESTACIONES_SMN.includes(normalizarNombre(nombre)) && !/smn/i.test(nombre)) {
    return `${nombre} (SMN)`
  }
  return nombre
}

function añoDeFecha(fecha: string): number {
  return parseInt(String(fecha).replace(/-/g, '').slice(0, 4), 10)
}

export function TablaPrecipitaciones() {
  const [datos, setDatos] = useState<DatosTabla | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [calculadoPorEstacion, setCalculadoPorEstacion] = useState<Record<string, RegistroCalculado>>({})

  const añoActual = new Date().getFullYear()

  useEffect(() => {
    let cancelado = false
    fetch('/EstacionesAnual.xlsx')
      .then(r => r.arrayBuffer())
      .then(buf => {
        if (cancelado) return
        const wb = XLSX.read(buf, { type: 'array' })
        const ws = wb.Sheets[wb.SheetNames[0]]
        const rows = XLSX.utils.sheet_to_json<(string | number)[]>(ws, { header: 1, defval: '' })

        // Fila 1 (índice 1): ["", año1, año2, ...]
        const añoRow = rows[1] as (string | number)[]
        const columnas = añoRow.slice(1)
        const años = columnas.filter(
          v => typeof v === 'number' && v > 2000 && v < AÑO_INICIO_CALCULO
        ) as number[]

        // Filas 2+: [nombre, val1, val2, ...]
        const filas: FilaEstacion[] = rows.slice(2)
          .filter(row => row[0])
          .filter(row => normalizarNombre(String(row[0])) !== 'meliquina')
          .map(row => {
            const nombre = agregarSufijoSmn(String(row[0]))
            const valores: Record<number, number> = {}
            columnas.forEach((año, i) => {
              const v = row[i + 1]
              if (typeof año === 'number' && años.includes(año) && typeof v === 'number') valores[año] = v
            })
            return { nombre, valores }
          })

        setDatos({ años, filas })
        setCargando(false)
      })
      .catch(err => {
        if (!cancelado) { setError(err?.message ?? 'Error al cargar datos'); setCargando(false) }
      })
    return () => { cancelado = true }
  }, [])

  // Totales desde AÑO_INICIO_CALCULO: suma de la precipitación diaria del historial,
  // consultada en vivo para que el año en curso se actualice día a día.
  useEffect(() => {
    let cancelado = false
    const fin = `${añoActual}1231`
    obtenerEstaciones()
      .then(estaciones => Promise.all(estaciones.map(e => {
        const desde = INICIO_CALCULO_POR_ESTACION[e.id] ?? AÑO_INICIO_CALCULO
        return obtenerHistorialRango(e.id, `${desde}0101`, fin)
          .then(res => {
            const porAño: Record<number, number> = {}
            res.datos.forEach(r => {
              const año = añoDeFecha(r.Date)
              const ppt = parseFloat(String(r.PPT))
              if (isNaN(año) || isNaN(ppt)) return
              porAño[año] = (porAño[año] ?? 0) + ppt
            })
            return { nombre: e.nombre, desde, porAño }
          })
          .catch(() => null)
      })))
      .then(resultados => {
        if (cancelado) return
        const mapa: Record<string, RegistroCalculado> = {}
        resultados.forEach(r => {
          if (r) mapa[normalizarNombre(r.nombre)] = r
        })
        setCalculadoPorEstacion(mapa)
      })
      .catch(() => {})
    return () => { cancelado = true }
  }, [añoActual])

  const añosCalculados = useMemo(() => {
    const último = Math.max(añoActual, ÚLTIMO_AÑO_MOSTRADO)
    return Array.from({ length: último - AÑO_INICIO_CALCULO + 1 }, (_, i) => AÑO_INICIO_CALCULO + i)
  }, [añoActual])

  const años = useMemo(
    () => [...(datos?.años ?? []), ...añosCalculados],
    [datos, añosCalculados]
  )

  const filas = useMemo(() => {
    const base = datos?.filas ?? []
    const clavesBase = new Set(base.map(f => normalizarNombre(f.nombre)))

    const valoresCalculados = (c: RegistroCalculado) =>
      Object.fromEntries(
        Object.keys(c.porAño)
          .map(Number)
          .filter(año => año >= c.desde && año <= añoActual)
          .map(año => [año, Math.round(c.porAño[año])])
      )

    const actualizadas = base.map(f => {
      const calculado = calculadoPorEstacion[normalizarNombre(f.nombre)]
      if (!calculado) return f
      return { ...f, valores: { ...f.valores, ...valoresCalculados(calculado) } }
    })

    const nuevas: FilaEstacion[] = Object.entries(calculadoPorEstacion)
      .filter(([clave]) => !clavesBase.has(clave))
      .map(([, c]) => ({ nombre: agregarSufijoSmn(c.nombre), valores: valoresCalculados(c) }))

    return [...actualizadas, ...nuevas]
  }, [datos, calculadoPorEstacion, añoActual])

  const estiloEncabezado = (primera: boolean) => ({
    ...estiloTitulo(primera ? 'left' : 'center'),
    borderLeft: primera ? undefined : BORDE_INTERIOR,
  })

  return (
    <div className="flex flex-col h-full">
      <h2 className="font-heading font-extrabold text-lg tracking-[-0.01em] mb-1">
        Precipitación anual <span className="font-body font-normal text-[13px]" style={{ color: 'var(--color-neutral-700)' }}>mm acumulados</span>
      </h2>

      <div className="flex-1 overflow-auto border-2 border-(--color-divider) mt-3" style={{ maxHeight: 472 }}>
        {cargando && <Cargando mensaje="Cargando..." />}

        {error && (
          <div className="flex items-center justify-center h-full">
            <p className="text-sm text-center px-6" style={{ color: 'var(--color-neutral-500)' }}>{error}</p>
          </div>
        )}

        {!cargando && !error && (
          <table className="table">
            <thead>
              <tr>
                <th className="sticky top-0 z-[2]" style={estiloEncabezado(true)}>
                  Estación
                </th>
                {años.map(año => (
                  <th key={año} className="sticky top-0 z-[2] tabular-nums" style={estiloEncabezado(false)}>
                    {año}
                    {año === añoActual && (
                      <span
                        title="Se actualiza día a día"
                        className="inline-block w-1.5 h-1.5 ml-1.5 align-middle"
                        style={{ background: '#fff' }}
                      />
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.map((f, i) => (
                <tr key={i}>
                  <td className="whitespace-nowrap font-medium">
                    {f.nombre}
                  </td>
                  {años.map(año => (
                    <td key={año} className="text-center tabular-nums whitespace-nowrap">
                      {f.valores[año] != null ? (
                        f.valores[año]
                      ) : (
                        <span style={{ color: 'var(--color-neutral-400)' }}>—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
