import {
  Activity,
  ChartNoAxesCombined,
  ChartScatter,
  ChevronDown,
  ChevronUp,
  Download,
  Grid2X2,
  ListTree,
  Monitor,
  ScanLine,
} from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { Part } from '../lab/catalog'
import { detectorList, measurement, qualityPlot, type Measurement } from '../lab/measurement'
import { deg, mm, nm } from '../physics/math'
import { features, spectrum, statistics } from '../physics/measure'
import type { Trace } from '../physics/trace'
import { cx, format, IconButton, lab, powerText, Select, useLab } from './common'
import { lineChart, plot } from './plots'
import { SpatialPlot } from './SpatialPlot'
export { detectorFor, detectorList } from '../lab/measurement'

export function DetectorPicker({
  value,
  change,
  parts,
}: {
  value: string
  change: (v: string) => void
  parts: Part[]
}) {
  return (
    <div className="detector-select">
      <Monitor size={14} />
      <Select label="Detector" value={value} change={change}>
        {detectorList(parts).map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
    </div>
  )
}
function Log({ trace, parts }: { trace: Trace; parts: Part[] }) {
  const [limit, setLimit] = useState(120)
  const names = new Map(parts.map((c) => [c.id, c.name]))
  if (!trace.segments.length) return <div className="empty">Add or enable a source to inspect its rays.</div>
  return (
    <div className="log">
      <table>
        <thead>
          <tr>
            <th>Surface</th>
            <th>Event</th>
            <th>λ (nm)</th>
            <th>In °</th>
            <th>Out °</th>
            <th>X (mm)</th>
            <th>Y (mm)</th>
            <th>Z (mm)</th>
            <th>OPL (mm)</th>
            <th>µW</th>
          </tr>
        </thead>
        <tbody onMouseLeave={() => lab.bench?.inspectRay()}>
          {trace.segments.slice(0, limit).map((s, i) => (
            <tr
              key={i}
              onMouseEnter={() => {
                if (lab.read().mode !== 'Analysis') lab.bench?.inspectRay(i)
              }}
              onClick={() => s.target && lab.choose(s.target)}
            >
              <td title={s.face}>{names.get(s.target) ?? (s.face || 'Air')}</td>
              <td>{s.event}</td>
              <td>{format(s.wavelength / nm, 1)}</td>
              <td>{s.target ? format(s.incidence / deg, 2) : '—'}</td>
              <td>
                {['escaped', 'detected', 'absorbed'].includes(s.event) ? '—' : format(s.exitAngle / deg, 2)}
              </td>
              {s.end.map((v, j) => (
                <td key={j}>{format(v / mm, 2)}</td>
              ))}
              <td>{format(s.opl / mm, 2)}</td>
              <td>{format(s.power * 1e6, 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {limit < trace.segments.length && (
        <button className="text-action" onClick={() => setLimit(limit + 200)}>
          Show more intersections
        </button>
      )}
    </div>
  )
}
type DetectorProps = { det: Part; trace: Trace; chart: string }
export function DetectorChart(props: DetectorProps) {
  const { chart } = props
  return chart === 'spot' || chart === 'heatmap' ? (
    <SpatialPlot {...props} chart={chart} />
  ) : (
    <LinePlot {...props} />
  )
}
function LinePlot({ det, trace, chart }: DetectorProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { pinnedRay } = useLab()
  const hits = trace.readings[det.id] ?? []
  const canProbe = chart === 'spectrum' && hits.length > 1 && lab.read().mode !== 'Analysis'
  useLayoutEffect(() => {
    const canvas = ref.current!
    const bins = canProbe ? spectrum(hits) : []
    const probe = canProbe && bins.length === hits.length
    let px: number | undefined, cursor: number | undefined
    const pinned =
      probe && pinnedRay != null
        ? bins.findIndex((p) => Math.abs(p.x - trace.segments[pinnedRay]?.wavelength / nm) < 1e-6)
        : -1
    const draw = (pin = false) => {
      const marker = px == null && cursor === undefined && pinned >= 0 ? pinned : cursor
      const sample = plot(canvas, chart, hits, det, px, undefined, undefined, trace.fields[det.id], marker)
      if (!probe || lab.read().mode === 'Analysis') return
      if (!sample || (px == null && cursor == null)) lab.bench?.inspectRay()
      else {
        const closest = hits.find((h) => Math.abs(h.wavelength / nm - sample.x) < 1e-6)
        lab.bench?.inspectRay(closest?.segment, pin)
      }
    }
    const observer = new ResizeObserver(() => draw())
    observer.observe(canvas)
    const move = (e: MouseEvent) => {
      cursor = undefined
      px = e.type === 'mouseleave' ? undefined : e.clientX - canvas.getBoundingClientRect().left
      draw(e.type === 'click')
    }
    const key = (e: KeyboardEvent) => {
      if (!probe || !['Home', 'End', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.key)) return
      e.preventDefault()
      e.stopPropagation()
      cursor ??= pinned >= 0 ? pinned : bins.indexOf(bins.reduce((a, b) => (a.y > b.y ? a : b)))
      if (e.key === 'Home') cursor = 0
      if (e.key === 'End') cursor = bins.length - 1
      if (e.key === 'ArrowLeft') cursor = Math.max(0, cursor - 1)
      if (e.key === 'ArrowRight') cursor = Math.min(bins.length - 1, cursor + 1)
      px = undefined
      draw(e.key === 'Enter')
    }
    const blur = () => {
      cursor = undefined
      px = undefined
      draw()
    }
    canvas.addEventListener('mousemove', move)
    canvas.addEventListener('mouseleave', move)
    canvas.addEventListener('click', move)
    canvas.addEventListener('keydown', key)
    canvas.addEventListener('blur', blur)
    draw()
    return () => {
      observer.disconnect()
      canvas.removeEventListener('mousemove', move)
      canvas.removeEventListener('mouseleave', move)
      canvas.removeEventListener('click', move)
      canvas.removeEventListener('keydown', key)
      canvas.removeEventListener('blur', blur)
      if (probe) lab.bench?.inspectRay()
    }
  }, [det, trace, chart, canProbe, pinnedRay])
  const hint =
    canProbe && spectrum(hits).length === hits.length
      ? 'Follow a wavelength with the pointer or arrow keys. Click or press Enter to pin. Escape clears the probe.'
      : undefined
  return (
    <canvas
      ref={ref}
      className="plot-canvas"
      tabIndex={hint ? 0 : undefined}
      title={hint}
      role="img"
      aria-label={chart + ' plot for ' + det.name}
      aria-description={hint}
    />
  )
}
function QualityChart({ m, chart }: { m: Measurement; chart: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const data = qualityPlot(m, chart)!
  useLayoutEffect(() => {
    const canvas = ref.current!
    const draw = (e?: MouseEvent) => {
      const pointer =
        e && e.type !== 'mouseleave' ? e.clientX - canvas.getBoundingClientRect().left : undefined
      const sample = lineChart(canvas, data.points, {
        xUnit: data.xUnit,
        yUnit: data.yUnit,
        pointer,
        markers: chart === 'aberration',
      })
      if (chart === 'aberration' && lab.read().mode !== 'Analysis' && e) {
        lab.bench?.inspectRay(
          sample ? m.quality?.points[data.points.indexOf(sample)]?.segment : undefined,
          e.type === 'click',
        )
      }
    }
    const observer = new ResizeObserver(() => draw())
    observer.observe(canvas)
    canvas.addEventListener('click', draw)
    canvas.addEventListener('mousemove', draw)
    canvas.addEventListener('mouseleave', draw)
    draw()
    return () => {
      observer.disconnect()
      canvas.removeEventListener('click', draw)
      canvas.removeEventListener('mousemove', draw)
      canvas.removeEventListener('mouseleave', draw)
      lab.bench?.inspectRay()
    }
  }, [data, chart])
  const q = m.quality,
    transfer = m.transfer
  return (
    <div className="measurement-body">
      <div className="chart-box">
        <canvas
          ref={ref}
          className="plot-canvas"
          role="img"
          title={data.note}
          aria-label={m.tabs[chart] + ' plot for ' + data.name}
        />
      </div>
      <div className="stats">
        {q && (
          <>
            <div>
              <span>Paraxial X</span>
              <strong>{format(q.paraxial / mm, 2)} mm</strong>
            </div>
            <div>
              <span>Outer ray ΔX</span>
              <strong>{format(q.points.at(-1)!.delta / mm, 3)} mm</strong>
            </div>
            <div>
              <span>Wavelength</span>
              <strong>{format(q.source.params.wavelength / nm, 1)} nm</strong>
            </div>
          </>
        )}
        {transfer && (
          <>
            <div>
              <span>Ideal pupil</span>
              <strong>Incoherent</strong>
            </div>
            <div>
              <span>Cutoff · cyc/mm</span>
              <strong>{format(transfer.cutoff * mm, 4)}</strong>
            </div>
            <div>
              <span>MTF50 · cyc/mm</span>
              <strong>{format(transfer.half * mm, 4)}</strong>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
export function MeasurementBody({ chart }: { chart: string }) {
  const { project: p, trace, running } = useLab()
  const m = measurement(p, trace)
  const { det, hits } = m
  if (!running)
    return (
      <div className="empty">
        Simulation paused
        <button className="text-action" onClick={lab.toggle}>
          Resume
        </button>
      </div>
    )
  if (chart === 'aberration' || chart === 'mtf') return <QualityChart m={m} chart={chart} />
  if (chart === 'log') return <Log trace={trace} parts={p.parts} />
  if (!det)
    return (
      <div className="empty">
        Add a detector to collect measurements.
        <button className="text-action" onClick={() => lab.add('screen')}>
          Add screen
        </button>
      </div>
    )
  const meter = trace.meters[det.id]
  if (!hits.length && !trace.fields[det.id])
    return (
      <div className="empty">
        {meter && p.realism.enabled
          ? 'Meter reading ' + powerText(meter.power) + ' · no direct light'
          : det.enabled
            ? 'No light reaches ' + det.name + ' · 0 mW'
            : 'Detector is disabled'}
        <button className="text-action" onClick={() => lab.analysis({ chart: 'log' })}>
          View ray log
        </button>
      </div>
    )
  const field = trace.fields[det.id]
  if (!field && hits.some((h) => h.reference))
    return (
      <div className="empty">
        No valid detector-plane model for this path. Check the alignment and ray log.
      </div>
    )
  if (field) {
    const feature = features(field)
    return (
      <div className="measurement-body">
        <div className="chart-box">
          <DetectorChart trace={trace} det={det} chart={chart} />
        </div>
        <div className="stats">
          <div>
            <span>Model</span>
            <strong>{field.model}</strong>
          </div>
          <div>
            <span>{feature.label}</span>
            <strong>
              {format(feature.value, 3)} {feature.unit}
            </strong>
          </div>
          {field.model === 'Gaussian' && meter ? (
            <div>
              <span>
                {p.realism.enabled
                  ? meter.saturated
                    ? 'Meter · saturated'
                    : 'Meter reading'
                  : 'Captured power'}
              </span>
              <strong>{powerText(meter.power)}</strong>
            </div>
          ) : (
            <div>
              <span>Propagation</span>
              <strong>{format(field.distance / mm, 2)} mm</strong>
            </div>
          )}
        </div>
      </div>
    )
  }
  const stats = statistics(hits)
  const peak = spectrum(hits).reduce((a, b) => (a.y > b.y ? a : b))
  return (
    <div className="measurement-body">
      <div className="chart-box">
        <DetectorChart trace={trace} det={det} chart={chart} />
      </div>
      <div className="stats">
        {p.realism.enabled && meter ? (
          <div>
            <span>{meter.saturated ? 'Meter · saturated' : 'Meter reading'}</span>
            <strong>{powerText(meter.power)}</strong>
          </div>
        ) : (
          <div>
            <span>Optical power</span>
            <strong>{powerText(stats.power)}</strong>
          </div>
        )}
        {chart === 'spectrum' ? (
          <div>
            <span>Peak wavelength</span>
            <strong>{format(peak.x, 1)} nm</strong>
          </div>
        ) : chart === 'spot' ? (
          <div>
            <span>Centroid V</span>
            <strong>{format(stats.v / mm, 2)} mm</strong>
          </div>
        ) : (
          <div>
            <span>Width · 4σ</span>
            <strong>{format(stats.width / mm, 2)} mm</strong>
          </div>
        )}
        <div>
          <span>{chart === 'spectrum' ? 'Transmission' : 'Centroid U'}</span>
          <strong>
            {chart === 'spectrum'
              ? format((stats.power / trace.emitted) * 100, 1) + '%'
              : format(stats.u / mm, 2) + ' mm'}
          </strong>
        </div>
      </div>
    </div>
  )
}
export function Measurements({ height, resize }: { height: number; resize: (n: number) => void }) {
  const { project: p, trace, bottom } = useLab()
  const { det, tabs, chart } = measurement(p, trace)
  const icons: Record<string, typeof Activity> = {
    spectrum: Activity,
    profile: ChartNoAxesCombined,
    spot: ChartScatter,
    heatmap: Grid2X2,
    aberration: ScanLine,
    mtf: ChartNoAxesCombined,
    log: ListTree,
  }
  return (
    <section
      className={cx('measurements', !bottom && 'collapsed')}
      aria-label="Measurements"
      style={{ height: bottom ? height : 40 }}
    >
      {bottom && (
        <div
          role="separator"
          aria-label="Resize measurements"
          className="resize"
          onPointerDown={(e) => {
            const initial = e.clientY
            const move = (ev: PointerEvent) => resize(height + initial - ev.clientY)
            const end = () => {
              window.removeEventListener('pointermove', move)
              window.removeEventListener('pointerup', end)
            }
            window.addEventListener('pointermove', move)
            window.addEventListener('pointerup', end)
          }}
        />
      )}
      <header className="measure-head">
        {Object.entries(tabs).map(([key, name]) => {
          const Icon = icons[key]
          return (
            <button
              className={cx('chart-tab', key === chart && 'current')}
              title={name}
              aria-label={name}
              key={key}
              onClick={() => {
                lab.analysis({ chart: key })
                lab.set({ bottom: true })
              }}
            >
              <Icon size={15.5} />
              <span>{name}</span>
            </button>
          )
        })}
        <div className="push" />
        {det && chart !== 'log' && chart !== 'aberration' && (
          <DetectorPicker parts={p.parts} value={det.id} change={(detector) => lab.analysis({ detector })} />
        )}
        <IconButton
          label="Export measurements"
          icon={Download}
          size={15}
          onClick={() => lab.set({ modal: 'export' })}
        />
        <IconButton
          label={bottom ? 'Collapse measurements' : 'Expand measurements'}
          icon={bottom ? ChevronDown : ChevronUp}
          onClick={() => lab.set({ bottom: !bottom })}
        />
      </header>
      {bottom && <MeasurementBody chart={chart} />}
    </section>
  )
}
