import { obtenerConfigEstado, RANGOS_FWI } from '../../utils/fwi'

// Tarjeta con los rangos de peligrosidad del FWI. Ocupa el espacio libre
// que queda en la grilla de estaciones del panel.
export function TarjetaReferencias() {
  return (
    <div
      className="w-full h-full px-4.5 pt-4 pb-4.5"
      style={{
        background: 'var(--color-bg)',
        borderTop: '4px solid var(--color-divider)',
        borderRight: '1px solid var(--color-divider)',
        borderBottom: '1px solid var(--color-divider)',
      }}
    >
      <p className="text-[11px] font-semibold tracking-[0.12em] uppercase" style={{ color: 'var(--color-neutral-700)' }}>
        Referencias · FWI
      </p>
      <ul className="mt-2.5 flex flex-col gap-1">
        {RANGOS_FWI.map(({ estado, rango }) => {
          const config = obtenerConfigEstado(estado)
          return (
            <li key={estado} className="grid grid-cols-[10px_1fr_auto] items-center gap-2 text-xs">
              <span className="w-2.5 h-2.5" style={{ background: config.tono, border: '1px solid var(--color-text)' }} />
              <span className="font-semibold uppercase tracking-wide">{config.etiqueta}</span>
              <span className="tabular-nums" style={{ color: 'var(--color-neutral-700)' }}>{rango}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
