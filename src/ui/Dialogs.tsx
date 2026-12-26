import { BookOpen, ChevronRight, Download, FileJson, FolderOpen, Plus, Save, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { catalog } from '../lab/catalog'
import { guides } from '../lab/experiments'
import { download, fileName, localList, openNamed, removeNamed } from '../lab/files'
import { measurement, qualityPlot } from '../lab/measurement'
import { mm, nm } from '../physics/math'
import { detectorGrid, fieldProfile, heatmapRows, profile, spectrum } from '../physics/measure'
import { realismFields, realKeys } from '../physics/realism'
import {
  cx,
  Dialog,
  format,
  IconButton,
  lab,
  NumberBox,
  powerText,
  Section,
  Select,
  Toggle,
  useLab,
} from './common'
import { Thumb } from './Library'
import { lineChart, logData, plot } from './plots'

function NameDialog({ save }: { save: boolean }) {
  const { project } = useLab()
  const [title, setTitle] = useState(save ? project.title : 'Untitled bench')
  const exists = save && localList().includes(title.trim())
  return (
    <Dialog title={save ? 'Save setup' : 'New bench'}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (title.trim()) save ? lab.save(title.trim()) : lab.fresh(title.trim())
        }}
      >
        <label className="text-field">
          Setup name
          <input
            autoFocus
            maxLength={90}
            required
            value={title}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <p className="subtle">
          {exists
            ? 'This will replace your local copy with the same name.'
            : save
              ? 'Saved in this browser. Export JSON to move your setup to another device.'
              : 'Starts with an empty breadboard. Use Undo to return to your current setup.'}
        </p>
        <footer className="dialog-actions">
          <button className="outline" type="button" onClick={() => lab.set({ modal: null })}>
            Cancel
          </button>
          <button className="primary" disabled={!title.trim()}>
            {save ? <Save size={15} /> : <Plus size={15} />}
            {exists ? 'Replace setup' : save ? 'Save setup' : 'Create bench'}
          </button>
        </footer>
      </form>
    </Dialog>
  )
}
function OpenDialog() {
  const [list, set] = useState(localList)
  const [confirm, ask] = useState('')
  const [error, report] = useState('')
  return (
    <Dialog title="Saved setups">
      <div className="dialog-content">
        {!list.length ? (
          <div className="empty">No saved setups yet. Use Save to keep a named copy here.</div>
        ) : (
          list.map((name) => (
            <div key={name} className="saved-row">
              <button
                onClick={() => {
                  try {
                    lab.replace(openNamed(name))
                  } catch (e) {
                    report(String(e))
                  }
                }}
              >
                <FolderOpen size={16} />
                {name}
              </button>
              {confirm === name ? (
                <button
                  className="text-action danger"
                  onClick={() => {
                    removeNamed(name)
                    set(localList())
                    ask('')
                  }}
                >
                  Delete local copy
                </button>
              ) : (
                <IconButton label={'Delete ' + name} icon={Trash2} onClick={() => ask(name)} />
              )}
            </div>
          ))
        )}
        {error && <p className="error">{error}</p>}
      </div>
    </Dialog>
  )
}
function CustomMaterial() {
  const { project, ids } = useLab()
  const [name, setName] = useState('Custom glass')
  const [index, setN] = useState(1.5)
  const [absorption, setA] = useState(0)
  return (
    <Dialog title="New optical material">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          const id = crypto.randomUUID()
          lab.commit({
            ...project,
            materials: [...project.materials, { id, name: name.trim(), index, absorption }],
            parts: project.parts.map((c) =>
              ids.includes(c.id) && catalog[c.kind].material ? { ...c, material: id } : c,
            ),
          })
          lab.set({ modal: null })
        }}
      >
        <label className="text-field">
          Material name
          <input autoFocus maxLength={60} required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="row">
          Refractive index
          <NumberBox
            value={index}
            min={1}
            max={4}
            step={0.01}
            digits={5}
            onChange={setN}
            label="Refractive index"
          />
        </div>
        <div className="row">
          Absorption
          <NumberBox
            value={absorption}
            min={0}
            max={1e5}
            step={0.1}
            onChange={setA}
            label="Absorption"
            unit="m⁻¹"
          />
        </div>
        <p className="subtle">
          Constant index and Beer–Lambert intensity attenuation. Saved with this setup and assigned to the
          selected optic.
        </p>
        <footer className="dialog-actions">
          <button className="primary" disabled={!name.trim()}>
            Create &amp; apply
          </button>
        </footer>
      </form>
    </Dialog>
  )
}
function Settings() {
  const { project: p, trace } = useLab(),
    s = p.settings
  return (
    <Dialog title="Lab settings">
      <div className="settings">
        <Section title="Breadboard">
          <div className="row">
            Width
            <NumberBox
              label="Board width"
              unit="mm"
              min={400}
              max={3000}
              step={50}
              value={s.boardWidth / mm}
              onChange={(n) => lab.settings({ boardWidth: n * mm })}
            />
          </div>
          <div className="row">
            Depth
            <NumberBox
              label="Board depth"
              unit="mm"
              min={300}
              max={2000}
              step={50}
              value={s.boardDepth / mm}
              onChange={(n) => lab.settings({ boardDepth: n * mm })}
            />
          </div>
          <div className="row">
            Hole pitch
            <NumberBox
              label="Hole pitch"
              unit="mm"
              min={10}
              max={60}
              step={0.1}
              value={s.pitch / mm}
              onChange={(n) => lab.settings({ pitch: n * mm })}
            />
          </div>
          <div className="row">
            Snap interval
            <NumberBox
              label="Snap interval"
              unit="mm"
              min={0.1}
              max={100}
              step={1}
              value={s.grid / mm}
              onChange={(n) => lab.settings({ grid: n * mm })}
            />
          </div>
          <Toggle label="Optical rail" value={s.rail} set={(rail) => lab.settings({ rail })} />
          {s.rail && (
            <div className="row">
              Rail Y
              <NumberBox
                label="Rail Y"
                unit="mm"
                min={-s.boardDepth * 500 + 45}
                max={s.boardDepth * 500 - 45}
                step={5}
                value={s.railY / mm}
                onChange={(n) => lab.settings({ railY: n * mm })}
              />
            </div>
          )}
          <Toggle label="Snap to grid" value={s.snap} set={(snap) => lab.settings({ snap })} />
        </Section>
        <Section title="Simulation">
          <Toggle
            label="Coherent Michelson returns"
            value={s.coherent}
            set={(coherent) => lab.settings({ coherent })}
          />
          <Toggle
            label="Trace secondary Fresnel reflections"
            value={s.ghosts}
            set={(ghosts) => lab.settings({ ghosts })}
          />
          <div className="row">
            Sampling density
            <Select
              label="Sampling density"
              value={String(s.density)}
              change={(v) => lab.settings({ density: +v })}
            >
              {[0.25, 0.5, 1, 2, 4].map((v) => (
                <option key={v} value={v}>
                  {v} ×
                </option>
              ))}
            </Select>
          </div>
          <div className="row">
            Interactions per ray
            <NumberBox
              label="Interaction limit"
              min={1}
              max={120}
              value={s.depth}
              onChange={(v) => lab.settings({ depth: Math.round(v) })}
            />
          </div>
          <div className="row">
            Total segment limit
            <NumberBox
              label="Total segment limit"
              min={1}
              max={50000}
              value={s.maxRays}
              step={1000}
              onChange={(v) => lab.settings({ maxRays: Math.round(v) })}
            />
          </div>
          <div className="row">
            Branches per initial ray
            <NumberBox
              label="Branch limit"
              min={0}
              max={256}
              value={s.branches}
              onChange={(v) => lab.settings({ branches: Math.round(v) })}
            />
          </div>
          <div className="row">
            Power cutoff
            <NumberBox
              label="Power cutoff"
              unit="nW"
              min={0}
              max={1e8}
              step={0.1}
              value={s.minPower * 1e9}
              onChange={(v) => lab.settings({ minPower: v * 1e-9 })}
            />
          </div>
        </Section>
        <Section title="Experimental realism">
          <Toggle
            label="Imperfections and sensor noise"
            value={p.realism.enabled}
            set={(enabled) => lab.realism({ enabled })}
          />
          {p.realism.enabled && (
            <>
              <p className="subtle">
                Illustrative tolerances. The inspector shows nominal values. The bench uses perturbed
                positions and radii. Readout noise affects the meter value only.
              </p>
              {realKeys.map((key) => {
                const [label, unit, factor, min, max, step] = realismFields[key]
                return (
                  <div className="row" key={key}>
                    {label}
                    <NumberBox
                      label={label}
                      unit={unit}
                      min={min}
                      max={max}
                      step={step}
                      value={p.realism[key] / factor}
                      onChange={(n) =>
                        lab.realism({ [key]: (['seed', 'bits'].includes(key) ? Math.round(n) : n) * factor })
                      }
                    />
                  </div>
                )
              })}
              <div className="row">
                Readout sample
                <NumberBox
                  label="Readout sample"
                  min={0}
                  max={2000}
                  step={1}
                  value={p.analysis.trial ?? 0}
                  onChange={(n) => lab.sample(Math.round(n))}
                />
              </div>
              <p className="subtle">
                Change the readout sample to draw new meter noise while keeping the same hardware. A sweep
                uses the zero-based trial number.
              </p>
              <button
                className="outline"
                onClick={() => lab.realism({ seed: (p.realism.seed + 1) % 2147483648 })}
              >
                Resample tolerances
              </button>
            </>
          )}
        </Section>
        <Section title="Display">
          <div className="row">
            Quality
            <Select
              label="Quality"
              value={s.quality}
              change={(v) => lab.settings({ quality: v === 'high' ? 'high' : 'fast' })}
            >
              <option value="high">High</option>
              <option value="fast">Performance</option>
            </Select>
          </div>
          <Toggle
            label="High-visibility engineering light"
            value={s.light}
            set={(light) => lab.settings({ light })}
          />
          <Toggle label="Coordinate axes" value={s.axes} set={(axes) => lab.settings({ axes })} />
          <Toggle label="Component labels" value={s.labels} set={(labels) => lab.settings({ labels })} />
          <Toggle
            label="Surfaces and angles"
            value={s.surfaces}
            set={(surfaces) => lab.settings({ surfaces })}
          />
          <Toggle
            label="Gaussian wavefront guides"
            value={s.wavefronts}
            set={(wavefronts) => lab.settings({ wavefronts })}
          />
          <Toggle
            label="Virtual ray extensions"
            value={s.extensions}
            set={(extensions) => lab.settings({ extensions })}
          />
        </Section>
        <Section title="Power budget">
          {Object.entries({ emitted: trace.emitted, ...trace.energy }).map(([key, n]) => (
            <div className="readout" key={key}>
              <span>{key[0].toUpperCase() + key.slice(1)}</span>
              <strong>{powerText(n)}</strong>
            </div>
          ))}
          <p className="subtle">
            Reference is the power of rays used to locate relative diffraction patterns or unsupported wave
            paths. Omitted power is Fresnel reflection excluded from tracing. Limited power is the sum of
            branches that reached a numerical cutoff.
          </p>
          {trace.warnings.map((t) => (
            <p key={t} className="error">
              {t}
            </p>
          ))}
        </Section>
      </div>
    </Dialog>
  )
}
function Experiments() {
  const [category, setCategory] = useState('All')
  const { project } = useLab()
  return (
    <Dialog title="Experiments" wide>
      <div className="experiment-tabs">
        {['All', ...new Set(guides.map((g) => g.group))].map((name) => (
          <button key={name} className={cx(name === category && 'active')} onClick={() => setCategory(name)}>
            {name}
          </button>
        ))}
      </div>
      <div className="experiment-list">
        {guides
          .filter((g) => category === 'All' || category === g.group)
          .map((g) => {
            const part = g.build()[g.selected ?? 0]
            return (
              <button
                className="experiment-row"
                key={g.id}
                onClick={() =>
                  g.id === project.experiment
                    ? lab.set({ mode: 'Experiments', right: true, modal: null })
                    : lab.load(g.id, true)
                }
              >
                <div className="thumb">
                  <Thumb kind={part.kind} />
                </div>
                <div>
                  <h3>
                    {g.title}
                    {project.experiment === g.id && <span className="accent">Current</span>}
                  </h3>
                  <p>{g.principle}</p>
                </div>
                <ChevronRight size={16} />
              </button>
            )
          })}
      </div>
      <footer className="dialog-actions">
        <p>Each setup is editable. Undo returns to your previous bench.</p>
      </footer>
    </Dialog>
  )
}
function Help() {
  return (
    <Dialog title="Controls & shortcuts">
      <div className="help-content">
        <button className="outline" onClick={() => lab.set({ modal: 'manual' })}>
          <BookOpen size={16} />
          Laboratory manual
        </button>
        <p>
          Drag from Components to place an optic. Click to insert it on the first incoming beam. Shift-click
          to select several components. Use Scene to find hidden components.
        </p>
        {[
          ['Orbit', 'Drag empty space'],
          ['Pan / zoom', 'Right drag / wheel'],
          ['Fine adjustment', 'Hold Alt while dragging'],
          ['Select / move / rotate / pan', 'V   G   R   H'],
          ['Distance / angle', 'M   A'],
          ['Snap / labels', 'S   L'],
          ['Front / side / top', '1   3   7'],
          ['Focus / reset camera', 'F   Home'],
          ['Surface angles', 'Display options → Surfaces and angles'],
          ['Follow one spectral ray', 'Hover the spectrum'],
          ['Pin / clear ray', 'Click / Esc'],
          ['Nudge X / Y', 'Arrow keys'],
          ['Nudge elevation', 'PgUp / PgDn'],
          ['Duplicate / group', 'Ctrl D / Ctrl G'],
          ['Undo / redo', 'Ctrl Z / Ctrl Shift Z'],
          ['Save / open', 'Ctrl S / Ctrl O'],
          ['Pause / play', 'Space'],
          ['Search library', '/'],
          ['Exit tool / clear selection', 'Esc'],
        ].map(([s, k]) => (
          <div key={s} className="row">
            <span>{s}</span>
            <kbd>{k}</kbd>
          </div>
        ))}
        <p className="subtle">
          All coordinates are relative to the board center. Z is elevation. Light leaves a source on its local
          +X axis. The visible beams are explanatory graphics. The simulation does not model scattering in
          air.
        </p>
      </div>
    </Dialog>
  )
}
function Manual() {
  const [url, setUrl] = useState('')
  const [error, setError] = useState(false)
  useEffect(() => {
    let active = true,
      manual = ''
    import('../../docs/Photonarium Manual.html?raw')
      .then(({ default: html }) => {
        if (!active) return
        manual = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
        setUrl(manual)
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
      if (manual) URL.revokeObjectURL(manual)
    }
  }, [])
  return (
    <Dialog title="Laboratory manual" wide>
      {url ? (
        // This static, build-time document enforces script-src 'none'. Keep
        // its original Blob origin so Firefox can follow its chapter links.
        <iframe className="manual-frame" title="Laboratory manual chapters" src={url} />
      ) : (
        <div className="empty">
          {error ? 'Unable to open the manual. Reload the lab to try again.' : 'Opening the manual…'}
        </div>
      )}
      <footer className="dialog-actions">
        <button className="text-action" onClick={() => lab.set({ modal: 'help' })}>
          Controls &amp; shortcuts
        </button>
        {url && (
          <a className="outline" href={url} download="Photonarium Manual.html">
            <Download size={15} />
            Save offline copy
          </a>
        )}
      </footer>
    </Dialog>
  )
}
export function csv(rows: object[]) {
  if (!rows.length) return ''
  const keys = Object.keys(rows[0])
  const cell = (v: unknown) =>
    typeof v === 'number'
      ? String(v)
      : '"' +
        String(v ?? '')
          .replace(/^[=+@-]/, "'$&")
          .replaceAll('"', '""') +
        '"'
  return [
    keys.join(','),
    ...rows.map((r) => keys.map((k) => cell((r as Record<string, unknown>)[k])).join(',')),
  ].join('\r\n')
}
function ExportDialog() {
  const { project: p, trace: t } = useLab()
  const m = measurement(p, t)
  const { det, hits, field, tabs } = m
  const [kind, set] = useState(Object.hasOwn(tabs, m.chart) ? m.chart : 'log')
  const quality = qualityPlot(m, kind)
  const rows = quality
    ? quality.rows
    : kind === 'log'
      ? logData(t)
      : kind === 'heatmap' && det
        ? heatmapRows(detectorGrid(hits, det, field))
        : field
          ? fieldProfile(field).map((d) => ({ u_mm: d.x, v_mm: field.cutV / mm, relative_intensity: d.y }))
          : kind === 'spectrum'
            ? spectrum(hits).map((d) => ({ wavelength_nm: d.x, power_uW: d.y }))
            : kind === 'profile' && det
              ? profile(hits, det).map((d) => ({ u_mm: d.x, power_uW: d.y }))
              : hits.map((h) => ({
                  wavelength_nm: h.wavelength / nm,
                  power_W: h.power,
                  u_mm: h.u / mm,
                  v_mm: h.v / mm,
                  opl_m: h.opl,
                  source: h.source,
                }))
  const base = fileName(p.title) + '-' + kind
  function png() {
    const canvas = document.createElement('canvas')
    if (quality)
      lineChart(canvas, quality.points, {
        xUnit: quality.xUnit,
        yUnit: quality.yUnit,
        width: 960,
        height: 480,
        markers: kind === 'aberration',
      })
    else if (det) plot(canvas, kind, hits, det, undefined, 960, 480, field, undefined, p.analysis.fitSpots)
    const output = document.createElement('canvas')
    output.width = canvas.width
    output.height = canvas.height + 140
    const context = output.getContext('2d')!
    context.fillStyle = '#151619'
    context.fillRect(0, 0, output.width, output.height)
    context.drawImage(canvas, 0, 90)
    context.fillStyle = '#f1f2f4'
    context.font = 'bold 32px Geist,sans-serif'
    context.fillText(p.title + '   /   ' + tabs[kind], 40, 45, output.width - 80)
    context.fillStyle = '#aab1ba'
    context.font = '23px Geist,sans-serif'
    context.fillText(quality?.name ?? det?.name ?? '', 40, 80)
    context.fillText(
      'Photonarium    •    ' +
        (quality?.note ??
          (field
            ? field.model + ' · ' + format(field.wavelength / nm, 2) + ' nm'
            : kind === 'spectrum'
              ? 'Power per sampled wavelength'
              : 'Detector coordinates U, V')),
      40,
      output.height - 21,
      output.width - 80,
    )
    download(base + '.png', output.toDataURL('image/png'))
  }
  return (
    <Dialog title="Export measurements">
      <div className="dialog-content">
        <Select label="Measurement format" value={kind} change={set}>
          {Object.entries(tabs).map(([key, name]) => (
            <option key={key} value={key}>
              {key === 'spot'
                ? 'Detector hits / spot diagram'
                : key === 'log'
                  ? 'Ray intersection log'
                  : name}
            </option>
          ))}
        </Select>
        <p>
          {quality?.name ?? (kind === 'log' ? 'All intersections' : det?.name)} · {rows.length} rows
        </p>
        <div className="export-formats">
          <button
            className="outline"
            disabled={!rows.length}
            onClick={() => download(base + '.csv', csv(rows), 'text/csv')}
          >
            <Download size={15} />
            CSV
          </button>
          <button
            className="outline"
            disabled={!rows.length}
            onClick={() =>
              download(
                base + '.json',
                JSON.stringify(
                  {
                    title: p.title,
                    kind,
                    detector: ['log', 'aberration'].includes(kind) ? undefined : det?.id,
                    model: quality?.note ?? field?.model,
                    measurement_W: det ? t.meters[det.id] : undefined,
                    energy_W: t.energy,
                    setup: p,
                    notices: t.warnings,
                    rows,
                  },
                  null,
                  2,
                ),
              )
            }
          >
            <FileJson size={15} />
            JSON
          </button>
          {kind !== 'log' && (
            <button className="outline" disabled={!quality && !field && !hits.length} onClick={png}>
              <Download size={15} />
              PNG
            </button>
          )}
        </div>
      </div>
    </Dialog>
  )
}
export function Dialogs() {
  switch (useLab().modal) {
    case 'open':
      return <OpenDialog />
    case 'save':
      return <NameDialog save />
    case 'new':
      return <NameDialog save={false} />
    case 'material':
      return <CustomMaterial />
    case 'settings':
      return <Settings />
    case 'help':
      return <Help />
    case 'manual':
      return <Manual />
    case 'experiments':
      return <Experiments />
    case 'export':
      return <ExportDialog />
    default:
      return null
  }
}
