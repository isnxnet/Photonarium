import {
  Axis3D,
  Blocks,
  BookOpen,
  ChevronRight,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  Focus,
  Group,
  Lightbulb,
  Lock,
  LockOpen,
  MoreHorizontal,
  PanelRightClose,
  Plus,
  RotateCcw,
  Settings2,
  Trash2,
  Ungroup,
} from 'lucide-react'
import { useState } from 'react'
import { catalog, withParam, type Part } from '../lab/catalog'
import { guides } from '../lab/experiments'
import { placeAtFocus } from '../lab/focusPlane'
import { detectorFor } from '../lab/measurement'
import { radii } from '../physics/geometry'
import { abbe, glasses, indexAt } from '../physics/materials'
import { basis, deg, dot, mm, nm, sub, type Vec } from '../physics/math'
import { features, focus, statistics } from '../physics/measure'
import { lensmaker } from '../physics/optics'
import { Thumb } from './Library'
import {
  format,
  IconButton,
  Item,
  lab,
  NumberBox,
  NumericField,
  Popover,
  powerText,
  Section,
  Select,
  Toggle,
  useLab,
} from './common'

function Transform({ c }: { c: Part }) {
  const { project: p } = useLab()
  function update(key: 'position' | 'rotation', i: number, n: number) {
    const next: Vec = [...c[key]]
    next[i] = n * (key === 'position' ? mm : deg)
    lab.change({ ...c, [key]: next })
  }
  const s = p.settings,
    limits = [s.boardWidth * 500, s.boardDepth * 500, 2000]
  return (
    <Section
      title="Transform"
      extra={
        <IconButton
          label="Reset rotation"
          icon={RotateCcw}
          size={13}
          disabled={c.locked}
          onClick={() => lab.change({ ...c, rotation: [0, 0, 0] })}
        />
      }
    >
      {(['position', 'rotation'] as const).map((key) => (
        <div className="vector" key={key}>
          <div className="row">
            <span>{key === 'position' ? 'Position' : 'Rotation'}</span>
            <span className="unit">{key === 'position' ? 'mm' : 'deg'}</span>
          </div>
          <div className="vector-inputs">
            {['X', 'Y', 'Z'].map((axis, i) => {
              const max = key === 'position' ? limits[i] : 3600
              return (
                <NumberBox
                  key={axis}
                  prefix={<b className={'axis-' + axis}>{axis}</b>}
                  label={axis + ' ' + key}
                  value={c[key][i] / (key === 'position' ? mm : deg)}
                  onChange={(n) => update(key, i, n)}
                  min={key === 'position' && i === 2 ? 5 : -max}
                  max={max}
                  step={1}
                  digits={2}
                  disabled={c.locked}
                />
              )
            })}
          </div>
        </div>
      ))}
    </Section>
  )
}
function OpticalDetails({ c }: { c: Part }) {
  const { project: p, trace } = useLab()
  const spec = catalog[c.kind]
  const n = indexAt(c.material, 587.56 * nm, p.materials)
  const v = abbe(c.material, p.materials)
  const point = spec.shape === 'lens' || spec.shape === 'mirror' ? focus(trace, c) : null
  const detector = point && detectorFor(p.parts, p.analysis.detector)
  function positionDetector() {
    const result = placeAtFocus(p, trace, c)
    if ('error' in result) return lab.notify(result.error)
    lab.commit(result.project)
    lab.set({ bottom: true })
    lab.notify(result.detector.name + ' placed at the measured focus. Undo restores the previous plane.')
  }
  const f =
    spec.model === 'ideal'
      ? c.params.focal
      : spec.shape === 'lens'
        ? lensmaker(n, ...radii(c), c.params.thickness)
        : spec.shape === 'mirror'
          ? radii(c)[0] / 2
          : NaN
  const source =
    p.parts.filter((q) => q.enabled && catalog[q.kind].shape === 'lens').length === 1
      ? p.parts.find((s) => s.enabled && ['point', 'diverging', 'target'].includes(s.kind))
      : undefined
  const object = source ? dot(basis(c.rotation)[0], sub(c.position, source.position)) : NaN
  return (
    <>
      {spec.material && (
        <Section
          title="Material"
          extra={
            <IconButton
              label="Add custom material"
              icon={Plus}
              size={15}
              onClick={() => lab.set({ modal: 'material' })}
            />
          }
        >
          <Select label="Material" value={c.material} change={(material) => lab.change({ ...c, material })}>
            {Object.entries(glasses).map(([id, g]) => (
              <option key={id} value={id}>
                {g.name}
              </option>
            ))}
            {p.materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
          <div className="readout" title="Reference wavelength 587.56 nm">
            <span>
              Refractive index{' '}
              <i>
                n<sub>d</sub>
              </i>
            </span>
            <strong>{n.toFixed(4)}</strong>
          </div>
          <div className="readout">
            <span>
              Abbe number{' '}
              <i>
                V<sub>d</sub>
              </i>
            </span>
            <strong>{Number.isFinite(v) ? v.toFixed(2) : '—'}</strong>
          </div>
        </Section>
      )}
      <Section
        title={
          spec.model === 'source'
            ? 'Emission'
            : spec.model === 'detector'
              ? 'Active area'
              : spec.model === 'dielectric'
                ? 'Geometry'
                : 'Properties'
        }
      >
        {spec.fields.map((f) => (
          <NumericField
            key={f.key}
            field={f}
            value={c.params[f.key]}
            slider={f.slider || spec.shape === 'prism'}
            update={(n, drag) => lab.change(withParam(c, f.key, n), drag)}
          />
        ))}
        {Number.isFinite(f) && spec.model !== 'ideal' && (
          <div
            className="readout"
            title={
              spec.shape === 'mirror'
                ? 'Signed paraxial coordinate relative to the mirror vertex'
                : 'Paraxial effective focal length in air at 587.56 nm'
            }
          >
            <span>{spec.shape === 'mirror' ? 'Paraxial focus · X' : 'Effective focal length'}</span>
            <strong>{format(f / mm, 2)} mm</strong>
          </div>
        )}
        {point && (
          <>
            <div
              className="readout"
              title="Signed position along local X, relative to the selected component"
            >
              <span>{point.sense === 'virtual' ? 'Virtual focus' : 'Best focus'} · X</span>
              <strong>{format(point.x / mm, 2)} mm</strong>
            </div>
            <div
              className="readout"
              title="Power-weighted RMS distance from the centroid in the fitted plane, using primary rays"
            >
              <span>RMS spot radius</span>
              <strong>{format(point.rms / mm, 4)} mm</strong>
            </div>
            {point.sense === 'real' && detector?.enabled && spec.shape === 'lens' && (
              <button
                className="outline"
                onClick={positionDetector}
                title={
                  'Move ' + detector.name + ' onto the lens axis, then verify the spot on its active area.'
                }
              >
                <Crosshair size={14} /> Move detector to focus
              </button>
            )}
            {point.sense === 'virtual' && (
              <Toggle
                label="Virtual extensions"
                value={p.settings.extensions}
                set={(extensions) => lab.settings({ extensions })}
              />
            )}
          </>
        )}
        {spec.model === 'ideal' && source && object > 0 && (
          <>
            <div className="readout">
              <span>Predicted image</span>
              <strong>{format(1 / (1 / f - 1 / object) / mm, 1)} mm</strong>
            </div>
            <div className="readout">
              <span>Magnification</span>
              <strong>{format(-f / (object - f))} ×</strong>
            </div>
          </>
        )}
      </Section>
    </>
  )
}

function Details({ c }: { c: Part }) {
  const { trace } = useLab()
  const spec = catalog[c.kind]
  const [edit, setEdit] = useState(false)
  const field = trace.fields[c.id]
  const hits = trace.readings[c.id] ?? [],
    stats = statistics(hits)
  return (
    <>
      <div className="part-selected">
        <div className="thumb">
          <Thumb kind={c.kind} />
        </div>
        <div className="part-name">
          {edit ? (
            <input
              autoFocus
              defaultValue={c.name}
              aria-label="Component name"
              maxLength={90}
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
                if (e.key === 'Escape') setEdit(false)
              }}
              onBlur={(e) => {
                const name = e.target.value.trim()
                if (name && name !== c.name) lab.change({ ...c, name })
                setEdit(false)
              }}
            />
          ) : (
            <button title="Rename component" onClick={() => setEdit(true)}>
              {c.name}
            </button>
          )}
          <span>
            {spec.category === 'Prisms & glass'
              ? 'Refractive element'
              : spec.name === c.name
                ? spec.category
                : spec.name}
          </span>
        </div>
        <Popover
          align="right"
          label="Component actions"
          buttonClass="icon-btn"
          trigger={<MoreHorizontal size={17} />}
        >
          <Item icon={Focus} hotkey="F" onClick={() => lab.bench?.view('focus')}>
            Focus camera
          </Item>
          <Item icon={Crosshair} onClick={lab.align}>
            Align to source
          </Item>
          <Item icon={c.locked ? LockOpen : Lock} onClick={() => lab.change({ ...c, locked: !c.locked })}>
            {c.locked ? 'Unlock' : 'Lock'} transform
          </Item>
          <Item icon={c.enabled ? EyeOff : Eye} onClick={() => lab.change({ ...c, enabled: !c.enabled })}>
            {c.enabled ? 'Disable' : 'Enable'} component
          </Item>
          <hr />
          <Item icon={Copy} hotkey="Ctrl D" onClick={lab.duplicate}>
            Duplicate
          </Item>
          <Item icon={Trash2} danger hotkey="Del" onClick={lab.remove} disabled={c.locked}>
            Delete
          </Item>
        </Popover>
      </div>
      {(!c.enabled || c.locked || spec.model === 'source') && (
        <div className="quick-controls">
          {(!c.enabled || spec.model === 'source') && (
            <Toggle
              label={spec.model === 'source' ? 'Source on' : 'Enabled'}
              value={c.enabled}
              set={(enabled) => lab.change({ ...c, enabled })}
            />
          )}
          {c.locked && (
            <button className="text-action" onClick={() => lab.change({ ...c, locked: false })}>
              <Lock size={14} />
              Unlock transform
            </button>
          )}
        </div>
      )}
      {spec.model === 'mask' && (
        <div className="model-note">Relative scalar intensity · apertures shown enlarged</div>
      )}
      {field && (
        <Section title="Wave profile">
          <div className="readout">
            <span>Model</span>
            <strong>{field.model}</strong>
          </div>
          <div className="readout">
            <span>{features(field).label}</span>
            <strong>
              {format(features(field).value, 3)} {features(field).unit}
            </strong>
          </div>
          <div className="readout">
            <span>Distance</span>
            <strong>{format(field.distance / mm, 2)} mm</strong>
          </div>
          {field.captured !== undefined && (
            <>
              <div className="readout">
                <span>Captured power</span>
                <strong>{powerText(field.inputPower! * field.captured)}</strong>
              </div>
              <div className="readout">
                <span>Captured fraction</span>
                <strong>{format(field.captured * 100, 2)}%</strong>
              </div>
              {lab.read().project.realism.enabled && trace.meters[c.id] && (
                <div className="readout">
                  <span>Meter reading</span>
                  <strong>{powerText(trace.meters[c.id].power)}</strong>
                </div>
              )}
            </>
          )}
          <p className="subtle">
            Horizontal cut at V = {format(field.cutV / mm, 3)} mm.{' '}
            {field.model === 'Gaussian' && !field.disk
              ? 'Heatmap shows pixel-average irradiance.'
              : 'Heatmap shows relative intensity.'}
          </p>
        </Section>
      )}
      {spec.model === 'detector' && !field && !hits.some((h) => h.reference) && (
        <Section title="Measurements">
          <div className="readout">
            <span>Detected power</span>
            <strong>{powerText(stats.power)}</strong>
          </div>
          {lab.read().project.realism.enabled && trace.meters[c.id] && (
            <div className="readout">
              <span>Meter reading</span>
              <strong>{powerText(trace.meters[c.id].power)}</strong>
            </div>
          )}
          <div className="readout">
            <span>Ray hits</span>
            <strong>{hits.length}</strong>
          </div>
          <div className="readout">
            <span>Centroid U</span>
            <strong>{format(stats.u / mm, 2)} mm</strong>
          </div>
          <div className="readout">
            <span>Centroid V</span>
            <strong>{format(stats.v / mm, 2)} mm</strong>
          </div>
          <div className="readout">
            <span>Width · 4σ</span>
            <strong>{format(stats.width / mm, 2)} mm</strong>
          </div>
          <div className="readout">
            <span>Full span · U</span>
            <strong>{format(stats.span / mm, 2)} mm</strong>
          </div>
          <div className="readout">
            <span>Output azimuth</span>
            <strong>{format(stats.angle / deg, 3)}°</strong>
          </div>
          <div className="readout" title="Power-weighted direction relative to the horizontal breadboard">
            <span>Output elevation</span>
            <strong>{format(stats.elevation / deg, 3)}°</strong>
          </div>
          <div className="readout" title="Twice the maximum deviation from the power-weighted mean direction">
            <span>Angular span</span>
            <strong>{format(stats.angularSpread / deg, 3)}°</strong>
          </div>
          <div className="readout">
            <span>Mean optical path</span>
            <strong>{format(stats.opl / mm, 1)} mm</strong>
          </div>
        </Section>
      )}
      {trace.interference.length > 0 && (
        <Section title="Coherent returns">
          <div className="readout">
            <span>Path difference</span>
            <strong>{format(trace.interference[0].difference / nm, 2)} nm</strong>
          </div>
          <div className="readout">
            <span>Visibility</span>
            <strong>{format(trace.interference[0].visibility * 100, 1)}%</strong>
          </div>
          <div className="readout">
            <span>Return to source</span>
            <strong>{powerText(trace.interference[0].dark)}</strong>
          </div>
        </Section>
      )}
      <OpticalDetails c={c} />
      <Transform c={c} />
      <Section title="About this component" open={false}>
        <p className="subtle">{spec.description}</p>
      </Section>
    </>
  )
}
function Guide() {
  const { project: p } = useLab()
  const current = guides.find((g) => g.id === p.experiment)
  const [details, toggle] = useState(false)
  if (!current) return null
  return (
    <div className="guide">
      <div className="eyebrow">
        <BookOpen size={14} /> Experiment guide
      </div>
      <h3>{current.title}</h3>
      <p>{current.principle}</p>
      <div className="equation">{current.equation}</div>
      <h4>
        <Lightbulb size={14} /> Try it
      </h4>
      <p>{current.tryIt}</p>
      <button className="guide-expander" aria-expanded={details} onClick={() => toggle(!details)}>
        <ChevronRight size={13} className={details ? 'expanded' : ''} />
        Observations &amp; limits
      </button>
      {details && (
        <>
          <p>{current.observe}</p>
          <p className="subtle">{current.limits}</p>
        </>
      )}
      <div className="guide-buttons">
        <button className="outline" onClick={() => lab.load(current.id, true)}>
          <RotateCcw size={14} />
          Reset
        </button>
        <button className="outline" onClick={() => lab.set({ mode: 'Sandbox' })}>
          Hide guide
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  )
}
export function Inspector() {
  const { project: p, ids, mode } = useLab()
  const parts = ids.map((id) => p.parts.find((c) => c.id === id)!).filter(Boolean)
  const c = parts[0]
  const grouped = c?.group && parts.every((item) => item.group === c.group)
  return (
    <aside className="inspector sidebar" aria-label="Inspector">
      <header className="panel-head">
        <h2>Inspector</h2>
        <IconButton
          label="Collapse inspector"
          icon={PanelRightClose}
          className="push"
          onClick={() => lab.set({ right: false })}
        />
      </header>
      <div className="inspector-scroll" key={mode + c?.id + parts.length}>
        {mode === 'Experiments' && <Guide />}
        {parts.length === 1 ? (
          <Details c={c} />
        ) : parts.length > 1 ? (
          <div className="multi">
            <h3>
              <Blocks size={16} /> {parts.length} selected
            </h3>
            <button className="outline" onClick={lab.group}>
              {grouped ? <Ungroup size={16} /> : <Group size={16} />}
              {grouped ? 'Ungroup' : 'Group selection'}
            </button>
            <button className="outline" onClick={lab.align}>
              <Crosshair size={16} />
              Align optical centers
            </button>
            <p className="subtle">
              Aligns centers to the first selected source or the first component’s local X axis. Rotations
              stay fixed.
            </p>
            <button className="outline" onClick={() => lab.tool('move')}>
              <Axis3D size={16} />
              Move together
            </button>
            {parts.map((c) => (
              <button key={c.id} className="selected-row" onClick={() => lab.select([c.id])}>
                <Thumb kind={c.kind} />
                {c.name}
              </button>
            ))}
          </div>
        ) : (
          <div className="empty-inspector">
            <Blocks size={32} />
            <h3>No selection</h3>
            <p>Select a component on the bench to inspect its properties.</p>
            <button className="outline" onClick={() => lab.set({ modal: 'settings' })}>
              <Settings2 size={15} />
              Bench settings
            </button>
          </div>
        )}
      </div>
      {parts.length > 0 && (
        <div className="inspector-actions">
          <button className="outline" onClick={lab.duplicate} title="Duplicate (Ctrl D)">
            <Copy size={14} />
            Duplicate
          </button>
          <IconButton
            className="outline"
            label="Focus selection (F)"
            icon={Focus}
            onClick={() => lab.bench?.view('focus')}
          />
          <IconButton
            className="outline danger"
            label="Delete selection (Del)"
            icon={Trash2}
            disabled={parts.every((c) => c.locked)}
            onClick={lab.remove}
          />
        </div>
      )}
    </aside>
  )
}
