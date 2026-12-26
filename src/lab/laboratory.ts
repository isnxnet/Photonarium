import { geometryError } from '../physics/geometry'
import { along, basis, deg, dist, dot, sub, type Vec } from '../physics/math'
import { trace, type Trace } from '../physics/trace'
import type { Bench, Tool } from '../render/bench'
import { catalog, createPart, doublet, type Part } from './catalog'
import { experiment, guides } from './experiments'
import { autosave, recover, saveNamed } from './files'
import { emptyProject, type Project, type Settings } from './project'
import { constrain, duplicateParts, placeAssembly, rigidMove, selection } from './transforms'

export type Mode = 'Sandbox' | 'Experiments' | 'Analysis'
export type Modal =
  'export' | 'open' | 'save' | 'settings' | 'help' | 'new' | 'material' | 'experiments' | 'manual' | null
type Snapshot = {
  project: Project
  trace: Trace
  ids: string[]
  tool: Tool
  measured: Vec[]
  running: boolean
  editing: boolean
  mode: Mode
  modal: Modal
  message: string
  undoable: boolean
  redoable: boolean
  left: boolean
  right: boolean
  bottom: boolean
  pinnedRay?: number
}
type Entry = { project: Project; ids: string[] }
function initialSelection(p: Project) {
  const idx = guides.find((g) => g.id === p.experiment)?.selected ?? 0
  return p.parts.length ? [(p.parts[idx] ?? p.parts[0]).id] : []
}
function sameOptics(a: Project, b: Project) {
  const keys: (keyof Settings)[] = [
    'ghosts',
    'coherent',
    'depth',
    'maxRays',
    'minPower',
    'branches',
    'boardWidth',
    'boardDepth',
    'density',
  ]
  return (
    a.parts === b.parts &&
    a.materials === b.materials &&
    a.realism === b.realism &&
    a.analysis.trial === b.analysis.trial &&
    keys.every((k) => a.settings[k] === b.settings[k])
  )
}

export class Laboratory {
  private current: Snapshot
  private undoStack: Entry[] = []
  private redoStack: Entry[] = []
  private transaction: Entry | null = null
  private listeners = new Set<() => void>()
  private messageTimer = 0
  private animation = 0
  private pending?: Project
  bench?: Bench
  constructor(project = recover() ?? experiment()) {
    this.current = {
      project,
      trace: trace(project),
      ids: initialSelection(project),
      tool: 'select',
      measured: [],
      running: true,
      editing: false,
      mode: 'Sandbox',
      modal: null,
      message: '',
      undoable: false,
      redoable: false,
      left: window.innerWidth > 960,
      right: window.innerWidth > 740,
      bottom: true,
    }
  }
  read = () => this.current
  subscribe = (cb: () => void) => {
    this.listeners.add(cb)
    return () => {
      this.listeners.delete(cb)
    }
  }
  set = (patch: Partial<Snapshot>) => {
    this.current = { ...this.current, ...patch }
    for (const listener of this.listeners) listener()
  }
  notify = (message: string) => {
    this.set({ message })
    window.clearTimeout(this.messageTimer)
    this.messageTimer = window.setTimeout(() => this.set({ message: '' }), 3200)
  }
  private remember(p: Project) {
    try {
      autosave(p)
    } catch {
      this.notify('Local storage is unavailable. Export JSON to keep this setup.')
    }
  }
  private entry(): Entry {
    return { project: this.current.project, ids: this.current.ids }
  }
  private push(entry: Entry) {
    this.undoStack.push(entry)
    if (this.undoStack.length > 80) this.undoStack.shift()
    this.redoStack = []
  }
  private apply(project: Project, ids = this.current.ids, editing = false, force = false) {
    const s = this.current
    const changed = force || !sameOptics(project, s.project)
    const result = changed
      ? s.running
        ? trace(project, editing)
        : trace({ ...project, parts: [] })
      : s.trace
    this.set({
      project,
      trace: result,
      ids: ids.filter((k) => project.parts.some((c) => c.id === k)),
      editing,
      undoable: this.undoStack.length > 0,
      redoable: this.redoStack.length > 0,
    })
    if (!editing) this.remember(project)
  }
  commit = (p: Project, ids = this.current.ids) => {
    if (this.current.project === p) return
    if (this.transaction) this.finish()
    this.push(this.entry())
    this.apply(p, ids)
  }
  edit = (p: Project) => {
    if (!this.transaction) this.transaction = this.entry()
    this.pending = p
    if (!this.animation)
      this.animation = window.requestAnimationFrame(() => {
        this.animation = 0
        if (this.pending) {
          this.apply(this.pending, this.current.ids, true)
          this.pending = undefined
        }
      })
  }
  finish = () => {
    if (!this.transaction) return
    this.push(this.transaction)
    this.transaction = null
    const p = this.pending ?? this.current.project
    this.pending = undefined
    this.apply(p, this.current.ids, false, true)
  }
  undo = (redo = false) => {
    this.finish()
    const from = redo ? this.redoStack : this.undoStack,
      to = redo ? this.undoStack : this.redoStack
    const e = from.pop()
    if (e) {
      to.push(this.entry())
      this.apply(e.project, e.ids)
    }
  }
  select = (ids: string[]) => {
    if (ids.length === 1) {
      const part = this.current.project.parts.find((c) => c.id === ids[0])
      if (part && catalog[part.kind].model === 'detector') this.analysis({ detector: part.id })
    }
    this.set({ ids })
  }
  choose = (id: string, additive = false) =>
    this.select(selection(this.current.project.parts, this.current.ids, id, additive))
  tool = (tool: Tool) => this.set({ tool, measured: [] })
  measure = (p: Vec) => {
    const { measured, tool } = this.current
    this.set({ measured: measured.length >= (tool === 'angle' ? 3 : 2) ? [p] : [...measured, p] })
  }
  change = (c: Part, drag = false) => {
    const reason = geometryError(c)
    if (reason) {
      this.notify(reason)
      return
    }
    const { project: p } = this.current
    const next = { ...p, parts: p.parts.map((item) => (item.id === c.id ? c : item)) }
    if (drag) this.edit(next)
    else this.commit(next)
  }
  settings = (patch: Partial<Settings>) => {
    const { project: p } = this.current
    const settings = { ...p.settings, ...patch }
    const maxY = settings.boardDepth / 2 - 0.045
    settings.railY = Math.max(-maxY, Math.min(maxY, settings.railY))
    this.commit({ ...p, settings })
  }
  realism = (patch: Partial<Project['realism']>) => {
    const p = this.current.project
    this.commit({ ...p, realism: { ...p.realism, ...patch } })
  }
  sample = (trial: number) => {
    const p = this.current.project
    this.commit({ ...p, analysis: { ...p.analysis, trial } })
  }
  analysis = (patch: Partial<Project['analysis']>) => {
    const { project: p } = this.current
    const project = { ...p, analysis: { ...p.analysis, ...patch } }
    this.set({ project })
    this.remember(project)
  }
  toggle = () => {
    const { running, project: p } = this.current
    this.set({ running: !running, trace: trace(running ? { ...p, parts: [] } : p) })
  }
  replace = (p: Project) => {
    this.set({ running: true, modal: null, mode: 'Sandbox', measured: [], tool: 'select' })
    this.commit(p, initialSelection(p))
    this.bench?.view('reset')
  }
  load = (id: string, guide = false) => {
    this.replace(experiment(id))
    if (guide) this.set({ mode: 'Experiments', right: true })
  }
  fresh = (title: string) => this.replace(emptyProject(title || 'Untitled bench'))
  save = (title = this.current.project.title) => {
    const p = { ...this.current.project, title }
    try {
      saveNamed(p)
      this.remember(p)
      this.set({ project: p, modal: null })
      this.notify('Saved “' + title + '” on this device')
    } catch {
      this.notify('Unable to save locally. Export the setup as JSON.')
    }
  }
  add = (kind: string, where?: Vec) => {
    const kit = kind === 'doublet'
    if (kit) kind = 'convex'
    if (!Object.hasOwn(catalog, kind)) return
    const { project: p, trace: t } = this.current
    if (p.parts.length + (kit ? 2 : 1) > 150) {
      this.notify('This bench has reached its 150-component limit.')
      return
    }
    const source = catalog[kind].model === 'source'
    const c = createPart(kind)
    const number = p.parts.filter((q) => q.kind === kind).length + 1
    if (number > 1) c.name += ' ' + number
    const gap = t.segments.filter((s) => s.depth === 0 && !s.branch).sort((a, b) => b.length - a.length)[0]
    if (where) c.position = where
    else if (!source && gap) {
      const l = Math.min(0.35, gap.length * (gap.target ? 0.5 : 0.72))
      c.position = constrain(along(gap.start, gap.direction, l), p)
      c.rotation = [0, -Math.asin(gap.direction[2]), Math.atan2(gap.direction[1], gap.direction[0])]
      if (kind === 'prism') c.rotation[2] += 28 * deg
      if (['mirror', 'splitter', 'cube'].includes(kind)) c.rotation[2] -= 45 * deg
    } else {
      const x = source ? -p.settings.boardWidth * 0.25 : 0
      c.position = [x, p.settings.rail ? p.settings.railY : 0, 0.13]
      for (let j = 0; j < 8 && p.parts.some((q) => dist(q.position, c.position) < 0.102); j++)
        c.position = constrain([x, (j % 2 ? 1 : -1) * Math.ceil((j + 1) / 2) * 0.12, 0.13], p)
    }
    const isDetector = catalog[kind].model === 'detector'
    const analysis = isDetector ? { ...p.analysis, detector: c.id } : p.analysis
    const added = kit ? placeAssembly(p, doublet(c.position, c.rotation)) : [c]
    this.commit(
      { ...p, parts: [...p.parts, ...added], analysis },
      added.map((a) => a.id),
    )
    this.set({ tool: 'select', measured: [], right: true })
  }
  duplicate = () => {
    const { ids, project: p } = this.current
    const clones = duplicateParts(p, ids)
    if (!clones.length) return
    if (p.parts.length + clones.length > 150) return this.notify('Component limit exceeded.')
    this.commit(
      { ...p, parts: [...p.parts, ...clones] },
      clones.map((c) => c.id),
    )
  }
  remove = () => {
    const { ids, project: p } = this.current
    const parts = p.parts.filter((c) => c.locked || !ids.includes(c.id))
    if (parts.length !== p.parts.length) this.commit({ ...p, parts }, [])
    else if (ids.length) this.notify('Unlock components before removing them.')
  }
  move = (delta: Vec, rotation: Vec = [0, 0, 0]) => {
    const { ids, project: p } = this.current
    if (ids.length) this.commit(rigidMove(p, ids, delta, rotation))
  }
  group = () => {
    const { ids, project: p } = this.current
    const parts = p.parts.filter((c) => ids.includes(c.id))
    if (parts.length < 2) return
    const group = parts.every((c) => c.group && c.group === parts[0].group) ? undefined : crypto.randomUUID()
    this.commit({ ...p, parts: p.parts.map((c) => (ids.includes(c.id) ? { ...c, group } : c)) })
  }
  align = () => {
    const { project: p, ids } = this.current
    const all = ids.map((id) => p.parts.find((c) => c.id === id)!)
    const ref =
      all.find((c) => catalog[c.kind].model === 'source') ??
      (all.length > 1 ? all[0] : p.parts.find((c) => catalog[c.kind].model === 'source'))
    if (!ref) return this.notify('Add a light source or select a reference component first.')
    const axis = basis(ref.rotation)[0]
    const parts = p.parts.map((c) => {
      if (c === ref || !ids.includes(c.id) || c.locked) return c
      const position = constrain(along(ref.position, axis, dot(sub(c.position, ref.position), axis)), p)
      return { ...c, position }
    })
    this.commit({ ...p, parts })
    this.notify('Centers aligned to ' + ref.name)
  }
}
