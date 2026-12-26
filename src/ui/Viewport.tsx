import {
  Bookmark,
  Box,
  Camera,
  ChevronDown,
  CircleAlert,
  Crosshair,
  Eye,
  Focus,
  Hand,
  Magnet,
  Maximize,
  Minimize,
  MousePointer2,
  Move3D,
  Orbit,
  PanelLeftOpen,
  PanelRightOpen,
  Pause,
  Pin,
  Play,
  Rotate3D,
  RotateCcw,
  Ruler,
  Sun,
  Tags,
  TriangleRight,
  X,
} from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { RayStyle } from '../lab/project'
import { angle, clamp, deg, dist, mm, nm, sub, type Vec } from '../physics/math'
import { Bench, type Overlay, type Tool } from '../render/bench'
import { cssWave } from '../render/colors'
import { cx, format, IconButton, Item, lab, Popover, Toggle, useLab } from './common'
import { screenshot } from './Toolbar'

function ViewMenu({ view }: { view: string }) {
  const { project: p, ids } = useLab()
  return (
    <Popover
      buttonClass="viewport-btn"
      side="top"
      label="Camera view"
      trigger={
        <>
          <Box size={15} />
          {view === 'perspective' ? 'Perspective' : 'Orthographic'}
          <ChevronDown size={13} />
        </>
      }
    >
      {(['perspective', 'orthographic', 'top', 'front', 'side'] as const).map((v, i) => (
        <Item
          key={v}
          hotkey={['', '', '7', '1', '3'][i]}
          active={view === v}
          onClick={() => lab.bench?.view(v)}
        >
          {v[0].toUpperCase() + v.slice(1)}
        </Item>
      ))}
      <hr />
      <Item icon={Focus} disabled={!ids.length} hotkey="F" onClick={() => lab.bench?.view('focus')}>
        Focus selection
      </Item>
      <Item icon={RotateCcw} hotkey="Home" onClick={() => lab.bench?.view('reset')}>
        Reset camera
      </Item>
      <Item
        icon={Bookmark}
        disabled={p.bookmarks.length >= 8}
        onClick={() => {
          if (lab.bench) lab.commit({ ...p, bookmarks: [...p.bookmarks, lab.bench.cameraPose()] })
        }}
      >
        Save view
      </Item>
      {p.bookmarks.map((b, i) => (
        <div key={i} className="bookmark">
          <Item icon={Camera} onClick={() => lab.bench?.view(b)}>
            View {i + 1}
          </Item>
          <IconButton
            label={'Delete view ' + (i + 1)}
            icon={X}
            size={13}
            onClick={() => lab.commit({ ...p, bookmarks: p.bookmarks.filter((v) => v !== b) })}
          />
        </div>
      ))}
    </Popover>
  )
}
function Compass({ axes }: { axes: Vec[] }) {
  const projected = axes.map(([x, y, z], i) => ({ x: x * 30, y: -y * 30, z, i }))
  // Offset only colliding label discs when looking along an axis.
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < i; j++) {
      const p = projected[i],
        q = projected[j],
        dx = p.x - q.x,
        dy = p.y - q.y,
        d = Math.hypot(dx, dy)
      if (d < 19) {
        const u = dy < 0 ? -1 : 1
        const x =
          (Math.abs(dx) > 1.4 ? Math.sign(dx) : u) *
          (Math.sqrt(Math.max(0, 19 ** 2 - dy ** 2)) - Math.abs(dx)) *
          0.5
        p.x += x
        q.x -= x
      }
    }
  return (
    <svg className="compass" viewBox="0 0 80 80" aria-label="Orientation axes">
      {projected
        .sort((a, b) => a.z - b.z)
        .map(({ x, y, i }) => (
          <g
            key={i}
            className={'axis-' + 'XYZ'[i]}
            onClick={() => lab.bench?.view((['side', 'front', 'top'] as const)[i])}
          >
            <title>{['Side view', 'Front view', 'Top view'][i]}</title>
            <line
              x1={40 - x * 0.72}
              y1={40 - y * 0.72}
              x2="40"
              y2="40"
              stroke="currentColor"
              strokeWidth="1.5"
              opacity=".44"
            />
            <circle cx={40 - x * 0.72} cy={40 - y * 0.72} r="3" fill="currentColor" opacity=".56" />
            <line x1={40 + x} y1={40 + y} x2="40" y2="40" stroke="currentColor" strokeWidth="1.7" />
            <circle cx={40 + x} cy={40 + y} r="8.4" fill="currentColor" />
            <text x={40 + x} y={43.5 + y} textAnchor="middle" fill="#101318">
              {'XYZ'[i]}
            </text>
          </g>
        ))}
      <circle cx="40" cy="40" r="3" fill="#c9cbd4" />
    </svg>
  )
}
function Visibility() {
  const {
    project: { settings: s },
  } = useLab()
  return (
    <Popover
      label="Display options"
      align="right"
      side="top"
      buttonClass="icon-btn"
      className="visibility"
      trigger={<Eye size={16} />}
    >
      <div className="eyebrow">Beam display</div>
      {(['beam', 'rays', 'envelope', 'off'] as RayStyle[]).map((v, i) => (
        <Item key={v} active={s.style === v} onClick={() => lab.settings({ style: v })}>
          {['Luminous beams', 'Individual rays', 'Envelopes', 'Hidden'][i]}
        </Item>
      ))}
      <hr />
      <Toggle label="Component labels" value={s.labels} set={(labels) => lab.settings({ labels })} />
      <Toggle label="Coordinate axes" value={s.axes} set={(axes) => lab.settings({ axes })} />
      <Toggle label="Surfaces and angles" value={s.surfaces} set={(surfaces) => lab.settings({ surfaces })} />
      <Toggle
        label="Virtual extensions"
        value={s.extensions}
        set={(extensions) => lab.settings({ extensions })}
      />
      <Toggle label="Engineering light" value={s.light} set={(light) => lab.settings({ light })} />
      <hr />
      <Item icon={Camera} onClick={screenshot}>
        Save viewport PNG
      </Item>
    </Popover>
  )
}
function Tools() {
  const { tool, project: p } = useLab()
  const control = (t: Tool, name: string, icon: typeof Orbit) => (
    <IconButton
      label={name}
      icon={icon}
      size={17}
      active={tool === t}
      aria-pressed={tool === t}
      onClick={() => lab.tool(t)}
    />
  )
  return (
    <div className="tool-strip glass-panel" role="toolbar" aria-label="Bench tools">
      {control('select', 'Select and drag (V)', MousePointer2)}
      {control('move', 'Move (G)', Move3D)}
      {control('rotate', 'Rotate (R)', Rotate3D)}
      {control('pan', 'Pan (H)', Hand)}
      <span className="divider" />
      {control('distance', 'Measure distance (M)', Ruler)}
      {control('angle', 'Measure angle (A)', TriangleRight)}
      <span className="divider" />
      <IconButton
        label={'Grid snapping · ' + format(p.settings.grid / mm) + ' mm (S)'}
        size={16}
        icon={Magnet}
        active={p.settings.snap}
        aria-pressed={p.settings.snap}
        onClick={() => lab.settings({ snap: !p.settings.snap })}
      />
      <IconButton label="Align to optical axis" icon={Crosshair} onClick={lab.align} />
    </div>
  )
}
function Measurements({ points, world, tool }: { points: Vec[]; world: Vec[]; tool: Tool }) {
  let hint =
    tool === 'angle'
      ? ['Pick the first point', 'Pick the vertex', 'Pick the last point'][world.length]
      : ['Pick a starting point', 'Pick an end point'][world.length]
  if (!hint && world.length >= 2) {
    const [a, b, c] = world
    hint =
      tool === 'angle'
        ? dist(a, b) * dist(b, c) > 0
          ? format(angle(sub(a, b), sub(c, b)) / deg, 2) + '°'
          : 'Choose distinct points'
        : format(dist(a, b) / mm, 2) + ' mm'
  }
  return (
    <>
      <svg className="annotations">
        {points.map(([x, y], i) => (
          <g key={i}>
            {i > 0 && (
              <line
                x1={points[i - 1][0]}
                y1={points[i - 1][1]}
                x2={x}
                y2={y}
                stroke="#ff8a48"
                strokeWidth="2"
                strokeDasharray="5 3"
              />
            )}
            <circle cx={x} cy={y} fill="#ff8a48" stroke="white" r="4" />
          </g>
        ))}
      </svg>
      <div className="measurement-hint glass-panel">
        <Ruler size={14} />
        {hint}
        <IconButton label="Exit measurement" icon={X} onClick={() => lab.tool('select')} />
      </div>
    </>
  )
}
function SurfaceAngles({ overlay }: { overlay: Overlay }) {
  const used: { x: number; y: number }[] = []
  const note = overlay.focal
  const [fx, fy, fz] = note?.position ?? [0, 0, 2]
  if (Math.abs(fz) <= 1) used.push({ x: fx, y: fy + 49 })
  return (
    <>
      {note && Math.abs(fz) <= 1 && (
        <div className={cx('focus-note', note.virtual && 'virtual')} style={{ left: fx, top: fy }}>
          <svg
            width="30"
            height="53"
            viewBox="-15 -15 30 53"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <circle r="8.5" strokeDasharray={note.virtual ? '3 2' : undefined} />
            <path d="M-13 0h8 M5 0h8 M0 -13v8 M0 5v31" />
          </svg>
          <span>
            {note.virtual ? 'Virtual' : 'Best'} focus · {format(note.distance / mm, 2)} mm
          </span>
        </div>
      )}
      {overlay.notes.map(({ segment: s, position: [x, y, z] }, i) => {
        if (Math.abs(z) > 1 || x < 5 || y < 5) return null
        let top = y
        while (used.some((p) => Math.abs(p.x - x) < 155 && Math.abs(p.y - top) < 36)) top += 37
        used.push({ x, y: top })
        const tag = s.event === 'TIR' ? 'TIR' : s.event === 'reflected' ? 'θᵣ' : 'θₜ'
        return (
          <div
            key={i}
            className="face-note"
            style={{ left: x, top }}
            title={'Ray at ' + format(s.wavelength / nm, 2) + ' nm · ' + s.face}
          >
            <span>θᵢ {format(s.incidence / deg, 2)}°</span>
            <span>→</span>
            <span>
              {tag} {format(s.exitAngle / deg, 2)}°
            </span>
          </div>
        )
      })}
    </>
  )
}
export function Viewport({ maximized, toggleMax }: { maximized: boolean; toggleMax: () => void }) {
  const state = useLab()
  useLayoutEffect(() => {
    if (state.mode === 'Analysis') lab.bench?.clearProbe()
  }, [state.mode])
  const { project: p, trace, tool, measured, ids, running, left, right } = state
  const ref = useRef<HTMLCanvasElement>(null)
  const [overlay, setOverlay] = useState<Overlay>()
  const [error, setError] = useState('')
  useLayoutEffect(() => {
    try {
      const bench = new Bench(ref.current!, {
        pin: (pinnedRay) => lab.set({ pinnedRay }),
        select: lab.select,
        edit: lab.edit,
        finish: lab.finish,
        measure: lab.measure,
        frame: setOverlay,
      })
      lab.bench = bench
      return () => {
        bench.destroy()
        lab.bench = undefined
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start WebGL')
    }
  }, [])
  useLayoutEffect(() => {
    lab.bench?.update(p, trace, ids, tool, measured)
  }, [p, trace, ids, tool, measured])
  const probe = overlay?.probe
  const mmScale = (overlay?.scale ?? 1000) * mm
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].filter((v) => v * mmScale <= 94).at(-1) ?? 1
  return (
    <section className={cx('viewport', p.settings.light && 'light')} aria-label="Optical bench">
      <canvas
        ref={ref}
        className="webgl"
        tabIndex={0}
        aria-label="3D optical bench. Drag a component to move it or drag empty space to orbit."
      />
      {error && (
        <div className="webgl-error">
          <CircleAlert />
          Enable WebGL 2 to view this bench.
          <br />
          {error}
        </div>
      )}
      <div className="vp-top-left">
        {!left && !maximized && (
          <IconButton
            label="Open library"
            className="glass-panel"
            icon={PanelLeftOpen}
            onClick={() => lab.set({ left: true })}
          />
        )}
        <button
          className={cx('simulation glass-panel', !running && 'paused')}
          onClick={lab.toggle}
          title={running ? 'Pause simulation (Space)' : 'Resume simulation (Space)'}
          aria-label={running ? 'Pause simulation' : 'Resume simulation'}
        >
          <span className="dot" />
          {running ? 'Live' : 'Paused'}
          <span className="divider" />
          {running ? <Pause size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
        </button>
      </div>
      <Tools />
      {!right && !maximized && (
        <IconButton
          label="Open inspector"
          className="glass-panel open-inspector"
          icon={PanelRightOpen}
          onClick={() => lab.set({ right: true })}
        />
      )}
      {overlay && <Compass axes={overlay.axes} />}
      {overlay && p.settings.surfaces && <SurfaceAngles overlay={overlay} />}
      {overlay &&
        p.settings.labels &&
        p.parts.map((c) => {
          const q = overlay.points[c.id]
          if (!q || Math.abs(q[2]) > 1) return null
          return (
            <button
              className={cx('part-label', ids.includes(c.id) && 'current')}
              key={c.id}
              style={{ left: q[0], top: q[1] - clamp(overlay.scale * 0.113, 54, 116) }}
              onClick={() => lab.choose(c.id)}
            >
              {c.name}
            </button>
          )
        })}
      {overlay && (tool === 'angle' || tool === 'distance') && (
        <Measurements points={overlay.measure} world={measured} tool={tool} />
      )}
      {probe && (
        <div className="ray-probe glass-panel" aria-label="Ray probe">
          <span className="probe-color" style={{ background: cssWave(probe.wavelength / nm) }} />
          <strong>{format(probe.wavelength / nm, 2)} nm</strong>
          {probe.u !== undefined && <span>U {format(probe.u / mm, 2)} mm</span>}
          <span>OPL {format(probe.opl / mm, 2)} mm</span>
          {probe.pinned ? (
            <>
              <Pin size={13} />
              <IconButton
                size={14}
                icon={X}
                label="Clear ray probe"
                onClick={() => lab.bench?.clearProbe()}
              />
            </>
          ) : (
            p.analysis.chart !== 'log' && <small>Click to pin</small>
          )}
        </div>
      )}
      <div className="vp-bottom-left">
        <div className="glass-panel camera-controls">
          <ViewMenu view={overlay?.view ?? 'perspective'} />
          <span className="divider" />
          <IconButton
            label="Reset camera (Home)"
            icon={RotateCcw}
            size={15}
            onClick={() => lab.bench?.view('reset')}
          />
        </div>
        <div className="scale" title="Scale at the camera target">
          <div style={{ width: step * mmScale }} />
          {step} mm
        </div>
      </div>
      <div className="vp-bottom-right glass-panel">
        <IconButton
          label="Toggle component labels (L)"
          icon={Tags}
          size={16}
          active={p.settings.labels}
          onClick={() => lab.settings({ labels: !p.settings.labels })}
        />
        <IconButton
          label="Engineering light"
          icon={Sun}
          size={16}
          active={p.settings.light}
          onClick={() => lab.settings({ light: !p.settings.light })}
        />
        <Visibility />
        <span className="divider" />
        <IconButton
          label={maximized ? 'Restore workspace' : 'Maximize viewport'}
          icon={maximized ? Minimize : Maximize}
          size={16}
          onClick={toggleMax}
        />
      </div>
      {trace.warnings.length > 0 && (
        <button className="warning" onClick={() => lab.set({ modal: 'settings' })}>
          <CircleAlert size={14} />
          {trace.warnings[0]}
        </button>
      )}
    </section>
  )
}
