import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  Lock,
  PanelLeftClose,
  Plus,
  Search,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent as ReactPointer } from 'react'
import { createPortal } from 'react-dom'
import { catalog, categories, type Category } from '../lab/catalog'
import { mm, type Vec } from '../physics/math'
import { imageURL } from './assets'
import { cx, IconButton, lab, useLab } from './common'

export function Thumb({ kind }: { kind: string }) {
  return <img src={imageURL('components/' + kind + '.webp')} alt="" draggable={false} />
}
type TileSpec = { kind: string; name: string; short: string }
function Tile({ spec: s }: { spec: TileSpec }) {
  const action = useRef<{ id: number; x: number; y: number; control: AbortController } | null>(null)
  const moved = useRef(false)
  const [preview, show] = useState<{ x: number; y: number; position: Vec | null }>()
  const clear = () => {
    if (!action.current) return
    action.current.control.abort()
    action.current = null
    lab.bench?.endPreview()
    show(undefined)
  }
  useEffect(
    () => () => {
      if (action.current) {
        action.current.control.abort()
        lab.bench?.endPreview()
      }
    },
    [],
  )
  const down = (e: ReactPointer<HTMLButtonElement>) => {
    if (e.button !== 0 || !e.isPrimary) return
    const control = new AbortController()
    action.current = { id: e.pointerId, x: e.clientX, y: e.clientY, control }
    moved.current = false
    e.currentTarget.setPointerCapture(e.pointerId)
    window.addEventListener(
      'keydown',
      (ev) => {
        if (ev.key !== 'Escape') return
        ev.preventDefault()
        ev.stopPropagation()
        moved.current = true
        clear()
      },
      { capture: true, signal: control.signal },
    )
    window.addEventListener('blur', clear, { signal: control.signal })
  }
  const move = (e: ReactPointer<HTMLButtonElement>) => {
    const start = action.current
    if (start?.id !== e.pointerId) return
    if (!moved.current && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return
    moved.current = true
    const position = lab.bench?.previewPart(s.kind, e.nativeEvent) ?? null
    show({
      x: Math.max(6, Math.min(e.clientX + 16, innerWidth - 232)),
      y: Math.min(e.clientY + 18, innerHeight - 58),
      position,
    })
  }
  const up = (e: ReactPointer<HTMLButtonElement>) => {
    if (e.pointerId !== action.current?.id) return
    const p = moved.current && lab.bench?.previewPart(s.kind, e.nativeEvent)
    clear()
    if (p) lab.add(s.kind, p)
  }
  return (
    <>
      <button
        className="part-tile"
        aria-label={'Add ' + s.name}
        title={s.name + ' · Click to add or drag onto the bench'}
        draggable={false}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={clear}
        onLostPointerCapture={clear}
        onClick={(e) => {
          if (e.detail === 0 || !moved.current) lab.add(s.kind)
        }}
      >
        <Thumb kind={s.kind} />
        <span>{s.short}</span>
        <Plus className="tile-plus" size={14} />
      </button>
      {preview &&
        createPortal(
          <div className="placement-hint glass-panel" style={{ left: preview.x, top: preview.y }}>
            <strong>{s.name}</strong>
            <span>
              {preview.position
                ? preview.position.map((v, i) => 'XYZ'[i] + ' ' + Number((v / mm).toFixed(1))).join('  ') +
                  ' mm'
                : 'Drag onto the bench'}
            </span>
          </div>,
          document.body,
        )}
    </>
  )
}
function Collection({ name, query }: { name: Category; query: string }) {
  const [expanded, set] = useState(true)
  const [all, more] = useState(false)
  const specs = [
    ...Object.values(catalog),
    { kind: 'doublet', name: 'Compound lens assembly', short: 'Doublet', category: 'Lenses' },
  ].filter(
    (s) =>
      s.category === name &&
      (s.name + ' ' + s.short + ' ' + s.category + ' ' + s.kind).toLowerCase().includes(query),
  )
  if (!specs.length) return null
  const shown = all || query || specs.length <= 4 ? specs : specs.slice(0, 4)
  return (
    <section className="collection">
      <button className="collection-head" aria-expanded={expanded || !!query} onClick={() => set(!expanded)}>
        <ChevronDown size={14} className={expanded || query ? '' : 'closed'} />
        {name}
        <span>{specs.length}</span>
      </button>
      {(expanded || query) && (
        <>
          <div className="catalog-grid">
            {shown.map((s) => (
              <Tile key={s.kind} spec={s} />
            ))}
          </div>
          {!query && specs.length > 4 && (
            <button className="more-link" onClick={() => more(!all)}>
              {all ? 'Show less' : 'Show ' + (specs.length - 4) + ' more'}
              <ChevronDown size={12} className={all ? 'up' : ''} />
            </button>
          )}
        </>
      )}
    </section>
  )
}
export function Library() {
  const { project: p, ids } = useLab()
  const [search, setSearch] = useState('')
  const [scene, setScene] = useState(false)
  const query = search.toLowerCase().trim()
  return (
    <aside className="library sidebar" aria-label="Component library">
      <header className="panel-head">
        <button className={cx('panel-tab', !scene && 'selected')} onClick={() => setScene(false)}>
          Components
        </button>
        <button className={cx('panel-tab', scene && 'selected')} onClick={() => setScene(true)}>
          Scene
        </button>
        <IconButton
          label="Collapse library"
          icon={PanelLeftClose}
          className="push"
          onClick={() => lab.set({ left: false })}
        />
      </header>
      {!scene ? (
        <>
          <div className="search-wrap">
            <label className="search">
              <Search size={15} />
              <input
                type="search"
                aria-label="Search components"
                value={search}
                id="search"
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search components"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSearch('')
                    e.currentTarget.blur()
                  }
                }}
              />
              {search ? (
                <button onClick={() => setSearch('')} aria-label="Clear search">
                  <X size={13} />
                </button>
              ) : (
                <kbd>/</kbd>
              )}
            </label>
          </div>
          <div className="library-scroll" key={query ? 'search' : 'browse'}>
            <div className="collections">
              {categories.map((name) => (
                <Collection key={name} name={name} query={query} />
              ))}
            </div>
            <div className="no-results">No matching components</div>
          </div>
        </>
      ) : (
        <div className="scene-list">
          <div className="eyebrow">
            <Layers size={13} /> On the bench <span>{p.parts.length}</span>
          </div>
          {p.parts.length === 0 && <div className="empty">Choose a component to start building.</div>}
          {p.parts.map((c) => (
            <div className={cx('scene-row', ids.includes(c.id) && 'selected')} key={c.id}>
              <button
                onClick={(e) => lab.choose(c.id, e.shiftKey || e.ctrlKey)}
                onDoubleClick={() => lab.bench?.view('focus')}
              >
                <Thumb kind={c.kind} />
                <span>{c.name}</span>
              </button>
              {c.locked && <Lock size={13} />}
              <IconButton
                label={(c.enabled ? 'Disable ' : 'Enable ') + c.name}
                icon={c.enabled ? Eye : EyeOff}
                size={14}
                onClick={() => lab.change({ ...c, enabled: !c.enabled })}
              />
            </div>
          ))}
          <p className="subtle">
            Shift-click to select several components. Double-click to focus the camera.
          </p>
          <button className="outline" onClick={() => setScene(false)}>
            <Plus size={15} />
            Add component
            <ChevronRight className="push" size={14} />
          </button>
        </div>
      )}
    </aside>
  )
}
