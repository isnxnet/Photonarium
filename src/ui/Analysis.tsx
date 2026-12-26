import {
  Activity,
  ArrowLeft,
  ChartNoAxesCombined,
  ChevronDown,
  Download,
  FileJson,
  Image,
  ListTree,
  Pin,
  Play,
  RotateCcw,
  Square,
  Table2,
  X,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { download, fileName } from '../lab/files'
import { measurement, qualityPlot } from '../lab/measurement'
import type { Sweep } from '../lab/project'
import {
  metrics,
  rangeOf,
  sampleCount,
  suggested,
  sweepError,
  sweepFields,
  trialProject,
  type Series,
} from '../lab/sweep'
import { type Sample } from '../physics/measure'
import SweepWorker from '../workers/sweep.worker.ts?worker&inline'
import { cx, format, IconButton, Item, lab, NumberBox, Popover, Select, useLab } from './common'
import { csv } from './Dialogs'
import { detectorList, DetectorPicker, MeasurementBody } from './Measurements'
import { lineChart } from './plots'

function samples(result: Series, kind: 'y' | 'theory' = 'y'): Sample[] {
  const out: Sample[] = []
  let gap = false
  for (const r of result.rows) {
    const y = r[kind]
    if (typeof y !== 'number' || !Number.isFinite(y)) {
      gap = true
      continue
    }
    out.push({ x: r.x, y, breakBefore: gap })
    gap = false
  }
  return out
}
function draw(
  canvas: HTMLCanvasElement,
  result: Series,
  comparison?: Series,
  pointer?: number,
  save = false,
) {
  const points = samples(result)
  lineChart(canvas, points, {
    autoScaleY: true,
    xUnit: result.xUnit,
    yUnit: result.yUnit,
    theory: samples(result, 'theory'),
    compare: comparison ? samples(comparison) : undefined,
    pointer,
    width: save ? 1000 : undefined,
    height: save ? 510 : undefined,
  })
}
function SeriesPlot({ result, comparison }: { result: Series; comparison?: Series }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = ref.current!
    const render = () => draw(canvas, result, comparison)
    const observer = new ResizeObserver(render)
    observer.observe(canvas)
    const move = (e: MouseEvent) =>
      draw(canvas, result, comparison, e.clientX - canvas.getBoundingClientRect().left)
    canvas.addEventListener('mousemove', move)
    canvas.addEventListener('mouseleave', render)
    render()
    return () => {
      observer.disconnect()
      canvas.removeEventListener('mousemove', move)
      canvas.removeEventListener('mouseleave', render)
    }
  }, [result, comparison])
  return (
    <div className="chart-box">
      <canvas className="plot-canvas" ref={ref} role="img" aria-label="Sweep results plot" />
    </div>
  )
}
function ExportSeries({ result, comparison }: { result: Series; comparison?: Series }) {
  const name = fileName(result.title + '-' + result.parameter + '-' + result.output)
  const exportCSV = () => {
    const rows = [result, ...(comparison ? [comparison] : [])].flatMap((r, i) =>
      r.rows.map((row) => ({
        setup: r.title,
        series: i === 0 ? 'current' : 'comparison',
        component: r.source,
        detector: r.detector,
        parameter: r.parameter,
        input_unit: r.xUnit,
        input: row.x,
        metric: r.output,
        output_unit: r.yUnit,
        reading: row.y,
        theory: row.theory,
        notice: row.reason,
      })),
    )
    download(name + '.csv', csv(rows), 'text/csv')
  }
  const exportImage = () => {
    const canvas = document.createElement('canvas')
    draw(canvas, result, comparison, undefined, true)
    const output = document.createElement('canvas')
    output.width = canvas.width
    output.height = canvas.height + 160
    const ctx = output.getContext('2d')!
    ctx.fillStyle = '#151619'
    ctx.fillRect(0, 0, output.width, output.height)
    ctx.drawImage(canvas, 0, 110)
    ctx.fillStyle = '#eee'
    ctx.font = 'bold 33px Geist'
    ctx.fillText(result.output + ' vs ' + result.parameter, 44, 60)
    ctx.font = '23px Geist'
    ctx.fillStyle = '#adb1bc'
    ctx.fillText(result.title + '   /   ' + result.source + '   /   ' + result.detector, 44, 99)
    ctx.fillText(
      'Photonarium    •    Orange = measurement' +
        (samples(result, 'theory').length ? '     Dashed = theory' : '') +
        (comparison ? '     Blue = comparison' : ''),
      44,
      output.height - 16,
    )
    download(name + '.png', output.toDataURL('image/png'))
  }
  return (
    <Popover
      align="right"
      label="Export sweep"
      buttonClass="outline"
      trigger={
        <>
          <Download size={15} />
          Export sweep
          <ChevronDown size={13} />
        </>
      }
    >
      <Item icon={Table2} onClick={exportCSV}>
        CSV table
      </Item>
      <Item
        icon={FileJson}
        onClick={() => download(name + '.json', JSON.stringify({ result, comparison }, null, 2))}
      >
        JSON data
      </Item>
      <Item icon={Image} onClick={exportImage} disabled={!samples(result).length}>
        Plot PNG
      </Item>
    </Popover>
  )
}
function Results({
  result,
  baseline,
  pin,
}: {
  result: Series
  baseline?: Series
  pin: (data?: Series) => void
}) {
  const same =
    baseline &&
    baseline.parameter === result.parameter &&
    baseline.output === result.output &&
    baseline.xUnit === result.xUnit
  const comparison = same && baseline !== result ? baseline : undefined
  const valid = result.rows.filter((r) => r.y !== null)
  const hasTheory = samples(result, 'theory').length > 0
  const missing = result.rows.length - valid.length
  function openTrial(i: number) {
    const project = trialProject(result.setup, result.config, i)
    if (!project) return
    lab.replace(project)
    lab.select([result.config.component])
    lab.set({ right: true, bottom: true })
    lab.notify('Opened sample ' + (i + 1) + ' on the bench. Undo restores your previous setup.')
  }
  return (
    <>
      <div className="results-head">
        <div>
          <div className="eyebrow">
            {result.title} / {result.source} / {result.detector}
          </div>
          <h2>
            {result.output} vs {result.parameter}
          </h2>
        </div>
        <button
          className={cx('outline', baseline && 'active')}
          onClick={() => pin(baseline ? undefined : result)}
          title="Keep this series on the plot while running a second sweep with the same axes"
        >
          {baseline ? <X size={15} /> : <Pin size={15} />}
          {baseline ? 'Unpin' : 'Pin to compare'}
        </button>
        <ExportSeries result={result} comparison={comparison} />
      </div>
      <div className="legend">
        <span className="series-dot" /> Measured{' '}
        {hasTheory && (
          <>
            <span className="theory-line" /> Theoretical
          </>
        )}
        {comparison && (
          <>
            <span className="series-dot compare" /> {comparison.title} · pinned
          </>
        )}
        {baseline === result && <span>Run another sweep with the same axes to compare.</span>}
        {baseline && !same && <span>Use the same parameter and measurement to overlay the pinned data.</span>}
        <span className="push">
          {valid.length} samples{missing > 0 ? ' · ' + missing + ' missing' : ''}
        </span>
      </div>
      <div className="sweep-plot">
        {valid.length ? (
          <SeriesPlot result={result} comparison={comparison} />
        ) : (
          <div className="empty">
            No compatible readings. Check detector alignment and the selected measurement.
          </div>
        )}
      </div>
      <div className="log sweep-log">
        <table>
          <thead>
            <tr>
              <th>Sample</th>
              <th>
                {result.parameter} ({result.xUnit || 'count'})
              </th>
              <th>
                {result.output} ({result.yUnit})
              </th>
              {hasTheory && <th>Theory ({result.yUnit})</th>}
              <th>Notes</th>
              <th>Inspect</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((r, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{format(r.x, 5)}</td>
                <td>{r.y === null ? '—' : format(r.y, 5)}</td>
                {hasTheory && <td>{r.theory === undefined ? '—' : format(r.theory, 5)}</td>}
                <td>{r.reason}</td>
                <td>
                  {r.y !== null && (
                    <button
                      className="trial"
                      aria-label={'Open sample ' + (i + 1) + ' on bench'}
                      title="Load this trial and its recorded noise sample. Undo to return."
                      onClick={() => openTrial(i)}
                    >
                      On bench ↗
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
function DetectorView() {
  const { project: p, trace: t } = useLab()
  const m = measurement(p, t)
  const { det, field: f, chart, tabs } = m
  const quality = qualityPlot(m, chart)
  return (
    <>
      <div className="results-head">
        <div>
          <div className="eyebrow">Live measurement</div>
          <h2>{quality?.name ?? det?.name ?? 'Optical bench'}</h2>
        </div>
        {det && (
          <DetectorPicker parts={p.parts} value={det.id} change={(detector) => lab.analysis({ detector })} />
        )}
        <button className="outline" onClick={() => lab.set({ modal: 'export' })}>
          <Download size={15} />
          Export data
        </button>
      </div>
      <div className="measure-head">
        {Object.entries(tabs).map(([k, v]) => (
          <button
            className={cx('chart-tab', k === chart && 'current')}
            key={k}
            onClick={() => lab.analysis({ chart: k })}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="analysis-chart">
        <MeasurementBody chart={chart} />
      </div>
      <p className="analysis-note">
        {quality
          ? quality.note
          : chart === 'heatmap'
            ? 'Spatial samples from the detector. The color scale uses a square-root stretch. Export the linear grid values for calculations.'
            : chart === 'profile' && f
              ? 'Detector cross-section at V = ' +
                format(f.cutV * 1000, 3) +
                ' mm through the nearest point to the beam center. Relative intensity is plotted on a linear scale.'
              : chart === 'spectrum'
                ? 'Power per sampled wavelength. Change spectral sampling and source properties on the bench.'
                : chart === 'log'
                  ? 'Positions are in world coordinates. Angles use the surface normal. OPL is the cumulative optical path length.'
                  : 'Detector U and V correspond to local Y and Z. Beam width uses four times the power-weighted standard deviation along U.'}
      </p>
    </>
  )
}

export default function Analysis() {
  const s = useLab(),
    p = s.project
  const [view, show] = useState<'detector' | 'sweep'>('detector')
  const [result, setResult] = useState<Series>()
  const [baseline, pin] = useState<Series>()
  const [progress, report] = useState<number | null>(null)
  const [error, fail] = useState('')
  const worker = useRef<Worker | null>(null)
  const cached = p.analysis.sweep
  const cfg =
    cached &&
    p.parts.some((c) => c.id === cached.component && sweepFields(c, p).some((f) => f.key === cached.key)) &&
    Object.hasOwn(metrics, cached.metric)
      ? cached
      : suggested(p, s.ids[0])
  const active = cfg && p.parts.find((c) => c.id === cfg.component)
  const fields = active ? sweepFields(active, p) : []
  const param = fields.find((f) => f.key === cfg?.key)
  const problem = cfg ? sweepError(p, cfg) : 'Add an optical component to begin.'
  const update = (patch: Partial<Sweep>) => {
    if (cfg) {
      lab.analysis({ sweep: { ...cfg, ...patch } })
      fail('')
    }
  }
  const stop = () => {
    worker.current?.terminate()
    worker.current = null
    report(null)
  }
  useEffect(() => () => worker.current?.terminate(), [])
  function run() {
    if (!cfg || problem) return
    stop()
    report(0)
    fail('')
    const job = new SweepWorker()
    worker.current = job
    job.onmessage = ({ data }) => {
      if (data.result) {
        setResult(data.result)
        show('sweep')
        stop()
      }
      if (data.progress !== undefined) report(data.progress)
      if (data.error) {
        fail(data.error)
        stop()
      }
    }
    job.onerror = (e) => {
      fail(e.message || 'Could not run this sweep.')
      stop()
    }
    lab.analysis({ sweep: cfg })
    job.postMessage({ project: p, sweep: cfg })
  }
  useEffect(() => {
    show('detector')
  }, [p.experiment])
  if (s.mode !== 'Analysis') return null
  return (
    <main className="analysis">
      <aside className="sweep-form">
        <header className="panel-head">
          <h2>
            <ChartNoAxesCombined size={16} />
            Parameter sweep
          </h2>
          <IconButton
            label="Restore suggested sweep"
            icon={RotateCcw}
            className="push"
            onClick={() => lab.analysis({ sweep: undefined })}
          />
        </header>
        {cfg && active && param ? (
          <fieldset disabled={progress !== null}>
            <div className="form-field">
              Component
              <Select
                label="Sweep component"
                value={active.id}
                change={(id) => {
                  const next = p.parts.find((c) => c.id === id)!
                  const f = sweepFields(next, p)[0]
                  update({ component: next.id, key: f.key, ...rangeOf(next, f) })
                }}
              >
                {p.parts.map((c) => (
                  <option key={c.id} value={c.id} disabled={!c.enabled}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="form-field">
              Parameter
              <Select
                label="Sweep parameter"
                value={cfg.key}
                change={(key) => {
                  const f = fields.find((f) => f.key === key)!
                  update({ key, ...rangeOf(active, f) })
                }}
              >
                {fields.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.title}
                    {f.unit ? ' (' + f.unit + ')' : ''}
                  </option>
                ))}
              </Select>
            </div>
            {(['start', 'end', 'step'] as const).map((key, i) => (
              <div className="row" key={key}>
                {['Start', 'End', 'Interval'][i]}
                <NumberBox
                  label={'Sweep ' + key}
                  value={cfg[key]}
                  unit={param.unit}
                  min={key === 'step' ? 0.00001 : param.min}
                  max={key === 'step' ? param.max - param.min : param.max}
                  step={param.step}
                  digits={5}
                  onChange={(value) => update({ [key]: value })}
                />
              </div>
            ))}
            <hr />
            <div className="form-field">
              Measurement
              <Select label="Sweep measurement" value={cfg.metric} change={(metric) => update({ metric })}>
                {Object.entries(metrics).map(([k, [name, unit]]) => (
                  <option key={k} value={k}>
                    {name} ({unit})
                  </option>
                ))}
              </Select>
            </div>
            {cfg.metric !== 'focus' && (
              <div className="form-field">
                Detector
                <Select
                  label="Sweep detector"
                  value={cfg.detector}
                  change={(detector) => update({ detector })}
                >
                  <option value="" disabled>
                    Choose a detector
                  </option>
                  {detectorList(p.parts).map((c) => (
                    <option key={c.id} value={c.id} disabled={!c.enabled}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <p className="subtle">
              {cfg.metric === 'sensor'
                ? 'Samples relative wave intensity at U = V = 0 on the selected sensor. Sweep its transverse position to scan the pattern.'
                : param.key === 'testIndex'
                  ? 'Each trial replaces this component’s dispersion with a constant index. Its absorption remains unchanged.'
                  : 'Trials run on a copy of this bench. Theoretical values appear for supported configurations.'}
            </p>
          </fieldset>
        ) : (
          <div className="empty">Choose an experiment or build a setup to sweep its parameters.</div>
        )}
        <footer>
          {(problem || error) && <p className="error">{error || problem}</p>}
          {progress === null ? (
            <button className="primary" disabled={!!problem} onClick={run}>
              <Play size={14} fill="currentColor" />
              Run sweep{cfg && !problem ? ' · ' + sampleCount(cfg) + ' trials' : ''}
            </button>
          ) : (
            <button className="outline" onClick={stop}>
              <Square size={14} />
              Cancel · {Math.round(progress * 100)}%
            </button>
          )}
        </footer>
      </aside>
      <div className="analysis-main">
        <header className="panel-head">
          <button
            className={cx('panel-tab', view === 'detector' && 'selected')}
            onClick={() => show('detector')}
          >
            <Activity size={15} />
            Detector
          </button>
          <button
            className={cx('panel-tab', view === 'sweep' && 'selected')}
            disabled={!result}
            onClick={() => show('sweep')}
          >
            <ListTree size={15} />
            Sweep results
          </button>
          <button className="text-action push" onClick={() => lab.set({ mode: 'Sandbox' })}>
            <ArrowLeft size={14} />
            Back to bench
          </button>
        </header>
        {view === 'sweep' && result ? (
          <Results result={result} baseline={baseline} pin={pin} />
        ) : (
          <DetectorView />
        )}
      </div>
    </main>
  )
}
