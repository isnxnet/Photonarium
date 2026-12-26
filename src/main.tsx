import { CircuitBoard, Keyboard, Mouse, Zap } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { clamp, mm, type Vec } from './physics/math'
import './style.css'
import { cx, format, lab, useLab } from './ui/common'
import { Dialogs } from './ui/Dialogs'
import { Inspector } from './ui/Inspector'
import { Library } from './ui/Library'
import { Measurements } from './ui/Measurements'
import { save, Toolbar } from './ui/Toolbar'
import { Viewport } from './ui/Viewport'

const Analysis = lazy(() => import('./ui/Analysis'))

function Status() {
  const { project: p, trace: t, running, editing } = useLab()
  return (
    <footer className="status">
      <span>
        <Zap size={13} />
        {running
          ? editing
            ? 'Interactive'
            : Object.keys(t.fields).length
              ? 'Wave optics'
              : 'Ray tracing'
          : 'Paused'}
      </span>
      {p.realism.enabled && (
        <button className="accent" onClick={() => lab.set({ modal: 'settings' })}>
          Realism · {p.realism.seed}
        </button>
      )}
      <span className="divider" />
      <span>
        {t.rays} {t.rays === 1 ? 'ray' : 'rays'}
      </span>
      <span className="mini-dot" />
      <span>
        {p.parts.length} {p.parts.length === 1 ? 'component' : 'components'}
      </span>
      <span className="divider" />
      <span className="board-status">
        <CircuitBoard size={13} />
        {format(p.settings.boardWidth / mm)} × {format(p.settings.boardDepth / mm)} mm
      </span>
      <div className="push" />
      <span className="input-help">
        <Mouse size={13} /> Orbit
        <span className="mini-dot" />
        Right drag to pan
        <span className="mini-dot" />
        Scroll to zoom
      </span>
      <span className="divider" />
      <button onClick={() => lab.set({ modal: 'help' })}>
        <Keyboard size={14} /> Shortcuts
      </button>
    </footer>
  )
}

function App() {
  const s = useLab()
  const [hasAnalysis, setHasAnalysis] = useState(false)
  useEffect(() => {
    if (s.mode === 'Analysis') setHasAnalysis(true)
  }, [s.mode])
  const [max, setMax] = useState(false)
  const [height, resize] = useState(Math.round(clamp(innerHeight * 0.225, 165, 270)))
  const measureHeight = () => clamp(height, 145, Math.max(145, innerHeight - 370))
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const { tool, project: p, modal, mode, ids } = lab.read()
      if (
        e.defaultPrevented ||
        modal ||
        document.querySelector('.popover') ||
        (e.target as HTMLElement)?.closest('input,select,textarea,[contenteditable]')
      )
        return
      const cmd = e.ctrlKey || e.metaKey,
        k = e.key.toLowerCase()
      if (cmd) {
        if (k === 's') save()
        else if (k === 'o') lab.set({ modal: 'open' })
        else if (k === 'z') lab.undo(e.shiftKey)
        else if (k === 'y') lab.undo(true)
        else if (k === 'd') lab.duplicate()
        else if (k === 'g') lab.group()
        else if (k === 'a') lab.select(p.parts.map((c) => c.id))
        else return
      } else if (k === 'escape') {
        if (lab.bench?.clearProbe()) {
          e.preventDefault()
          return
        }
        if (max) setMax(false)
        else if (mode === 'Analysis') lab.set({ mode: 'Sandbox' })
        else if (tool !== 'select') lab.tool('select')
        else lab.select([])
      } else if (k === '?') lab.set({ modal: 'help' })
      else if (k === '/' && mode !== 'Analysis') {
        lab.set({ left: true })
        setMax(false)
        requestAnimationFrame(() => document.getElementById('search')?.focus())
      } else if (k === ' ' && !(e.target as HTMLElement).closest('button')) lab.toggle()
      else if (mode === 'Analysis') return
      else if (k === 'delete' || k === 'backspace') lab.remove()
      else if (k === 'home') lab.bench?.view('reset')
      else if (k === 'f') lab.bench?.view('focus')
      else if (k === '7') lab.bench?.view('top')
      else if (k === '1') lab.bench?.view('front')
      else if (k === '3') lab.bench?.view('side')
      else if (k === 's') lab.settings({ snap: !p.settings.snap })
      else if (k === 'l') lab.settings({ labels: !p.settings.labels })
      else if (k === 'g') lab.tool('move')
      else if (k === 'r') lab.tool('rotate')
      else if (k === 'v') lab.tool('select')
      else if (k === 'h') lab.tool('pan')
      else if (k === 'm') lab.tool('distance')
      else if (k === 'a') lab.tool('angle')
      else if (
        ids.length > 0 &&
        ['arrowup', 'arrowdown', 'arrowright', 'arrowleft', 'pageup', 'pagedown'].includes(k)
      ) {
        const dx = e.altKey ? 0.0001 : e.shiftKey ? 0.01 : p.settings.snap ? p.settings.grid : 0.001
        const updates: Record<string, Vec> = {
          arrowup: [0, dx, 0],
          arrowdown: [0, -dx, 0],
          arrowleft: [-dx, 0, 0],
          arrowright: [dx, 0, 0],
          pageup: [0, 0, dx],
          pagedown: [0, 0, -dx],
        }
        lab.move(updates[k])
      } else return
      e.preventDefault()
    }
    const layout = () => resize((v) => clamp(v, 145, Math.max(145, innerHeight - 370)))
    window.addEventListener('keydown', key)
    window.addEventListener('resize', layout)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('resize', layout)
    }
  }, [max])
  return (
    <div className="app">
      <Toolbar />
      <main className={cx('workspace', max && 'maximized', s.mode === 'Analysis' && 'hidden')}>
        {s.left && !max && <Library />}
        <div className="center">
          <Viewport maximized={max} toggleMax={() => setMax(!max)} />
          {!max && <Measurements height={measureHeight()} resize={resize} />}
        </div>
        {s.right && !max && <Inspector />}
      </main>
      {(s.mode === 'Analysis' || hasAnalysis) && (
        <Suspense fallback={<main className="analysis" />}>
          <Analysis />
        </Suspense>
      )}
      <Status />
      <Dialogs />
      {s.message && (
        <div
          className="toast"
          role="status"
          style={s.mode !== 'Analysis' && !max && s.bottom ? { bottom: measureHeight() + 84 } : undefined}
        >
          {s.message}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
