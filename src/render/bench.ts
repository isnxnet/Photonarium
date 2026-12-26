import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { createPart, doublet } from '../lab/catalog'
import type { CameraPose, Project, ViewMode } from '../lab/project'
import { centroid, constrain, rigidMove, roundGrid, selection } from '../lab/transforms'
import { geometryError } from '../physics/geometry'
import { deg, sub, type Vec } from '../physics/math'
import type { Trace } from '../physics/trace'
import { lightPaths, rayHighlight } from './beams'
import { board } from './board'
import { assemble, hardwareKey, pose, sharedPosts, type Assembly } from './hardware'
import { dispose, studio } from './studio'
import { opticalSurfaces, type FocalNote, type SurfaceNote, type SurfaceOverlay } from './surfaces'

export type Tool = 'select' | 'move' | 'rotate' | 'pan' | 'distance' | 'angle'
export type Preset = 'top' | 'front' | 'side' | 'reset' | 'focus' | ViewMode
type Cam = T.PerspectiveCamera | T.OrthographicCamera
export type Probe = {
  index: number
  pinned: boolean
  wavelength: number
  opl: number
  u?: number
  power: number
}
export type Overlay = {
  notes: SurfaceNote[]
  focal?: FocalNote
  probe?: Probe
  axes: Vec[]
  scale: number
  points: Record<string, Vec>
  view: ViewMode
  measure: Vec[]
}
type Handlers = {
  pin: (index?: number) => void
  select: (ids: string[]) => void
  edit: (p: Project) => void
  finish: () => void
  measure: (point: Vec) => void
  frame: (overlay: Overlay) => void
}
type Drag = {
  x: number
  y: number
  id: string
  origin: Vec | null
  ids: string[]
  base: Project
  moved: boolean
  lastTarget?: Vec
}

export class Bench {
  private scene = new T.Scene()
  private renderer: T.WebGLRenderer
  private camera: Cam
  private orbit: OrbitControls<Cam>
  private gizmo: TransformControls
  private pivot = new T.Object3D()
  private anchor = new T.Vector3()
  private selection: string[] = []
  private project!: Project
  private trace?: Trace
  private tool: Tool = 'select'
  private measured: Vec[] = []
  private mounts = new Map<string, Assembly>()
  private slab?: T.Group
  private beams?: T.Group
  private renderedBeams?: T.Group
  private surfaces?: SurfaceOverlay
  private pendingPart?: { kind: string; root: T.Group; head: T.Group; stem: T.Line }
  private highlight?: T.Group
  private probe?: Probe
  private slabKey = ''
  private lightKey = ''
  private needShadow = true
  private drag: Drag | null = null
  private gizmoStart?: Project
  private raycaster = new T.Raycaster()
  private observer: ResizeObserver
  private width = 1
  private height = 1
  private request = 0
  private resetView = true
  private releaseStudio: () => void
  private abort = new AbortController()
  private disposed = false

  constructor(
    private canvas: HTMLCanvasElement,
    private handlers: Handlers,
  ) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.releaseStudio = studio(this.scene)
    this.scene.background = new T.Color('#0a0b0f')
    this.camera = new T.PerspectiveCamera(28, 1, 0.004, 30)
    this.camera.up.set(0, 0, 1)
    this.camera.position.set(0.22, -1.22, 0.98)
    this.gizmo = new TransformControls(this.camera, canvas)
    this.gizmo.size = 0.78
    this.gizmo.showE = false
    this.gizmo.showXYZE = false
    this.gizmo.enabled = false
    this.scene.add(this.gizmo.getHelper(), this.pivot)
    this.orbit = new OrbitControls<Cam>(this.camera, canvas)
    this.orbit.minDistance = 0.08
    this.orbit.maxDistance = 20
    this.orbit.minZoom = 0.04
    this.orbit.maxZoom = 22
    this.orbit.maxPolarAngle = Math.PI * 0.49999
    this.orbit.screenSpacePanning = true
    this.orbit.zoomToCursor = true
    this.orbit.addEventListener('change', this.invalidate)
    this.orbit.addEventListener('start', () => {
      this.resetView = false
    })
    this.gizmo.addEventListener('change', this.invalidate)
    this.gizmo.addEventListener('mouseDown', () => {
      this.orbit.enabled = false
      this.gizmoStart = this.project
      this.anchor.copy(this.pivot.position)
    })
    this.gizmo.addEventListener('objectChange', () => {
      if (!this.gizmoStart) return
      const r = new T.Euler().setFromQuaternion(this.pivot.quaternion, 'ZYX')
      const delta = this.pivot.position.clone().sub(this.anchor).toArray()
      this.handlers.edit(rigidMove(this.gizmoStart, this.selection, delta, [r.x, r.y, r.z]))
    })
    this.gizmo.addEventListener('mouseUp', () => {
      this.orbit.enabled = true
      this.gizmoStart = undefined
      this.handlers.finish()
      // TransformControls clears its dragging flag after the mouseUp event.
      queueMicrotask(() => {
        if (!this.disposed) this.syncGizmo()
      })
    })
    const opts = { capture: true, signal: this.abort.signal }
    canvas.addEventListener('pointerdown', this.pointerDown, opts)
    canvas.addEventListener('pointermove', this.pointerMove, opts)
    canvas.addEventListener('pointerup', this.pointerUp, opts)
    canvas.addEventListener('pointercancel', this.pointerUp, opts)
    canvas.addEventListener(
      'dblclick',
      (e) => {
        if (this.pick(e)) this.view('focus')
      },
      opts,
    )
    this.observer = new ResizeObserver(this.resize)
    this.observer.observe(canvas)
    this.resize()
  }

  private ray(e: MouseEvent) {
    const rect = this.canvas.getBoundingClientRect()
    this.raycaster.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      ),
      this.camera,
    )
    this.raycaster.params.Line.threshold = 0.003
    return this.raycaster.ray
  }
  private pick(e: MouseEvent) {
    this.ray(e)
    const hits = this.raycaster.intersectObjects(
      Array.from(this.mounts.values(), (m) => m.root),
      true,
    )
    for (const hit of hits) {
      let o: T.Object3D | null = hit.object
      while (o) {
        if (o.userData.unpickable || !o.visible) break
        if (o.userData.part) return String(o.userData.part)
        o = o.parent
      }
    }
    return null
  }
  private onPlane(e: MouseEvent, z: number): Vec | null {
    const ray = this.ray(e)
    const p = ray.intersectPlane(new T.Plane(new T.Vector3(0, 0, 1), -z), new T.Vector3())
    return p?.toArray() ?? null
  }
  /** In near-horizontal orthographic views, move in the visible vertical
   * plane. Preserve the original depth coordinate, including off-grid values. */
  private dragPlane(e: MouseEvent, anchor: Vec) {
    const ray = this.ray(e)
    if (this.camera instanceof T.OrthographicCamera && Math.abs(ray.direction.z) < 0.05) {
      const side = Math.abs(ray.direction.x) > Math.abs(ray.direction.y)
      const normal = side ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0)
      const p = ray.intersectPlane(new T.Plane(normal, -anchor[side ? 0 : 1]), new T.Vector3())
      return p?.toArray() ?? null
    }
    return this.onPlane(e, anchor[2])
  }
  private snapPlacement(q: Vec, anchor: Vec, fine: boolean): Vec {
    const d = this.raycaster.ray.direction
    const pos = this.snap(q, fine)
    if (this.camera instanceof T.OrthographicCamera && Math.abs(d.z) < 0.05) {
      const axis = Math.abs(d.x) > Math.abs(d.y) ? 0 : 1
      pos[axis] = anchor[axis]
      const settings = this.project.settings
      pos[2] = roundGrid(q[2], fine ? 0.0001 : settings.snap ? settings.grid : 0)
    } else pos[2] = anchor[2] // Ray-plane roundoff must not change a mount's exact height.
    return constrain(pos, this.project)
  }
  /** Preview reuses one ghost head for the entire gesture and never adds a
   * part to the scientific project until the user releases on the canvas. */
  previewPart(kind: string, e: MouseEvent): Vec | null {
    const rect = this.canvas.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
      this.endPreview()
      return null
    }
    const anchor: Vec = [0, this.project.settings.rail ? this.project.settings.railY : 0, 0.13]
    const q = this.dragPlane(e, anchor)
    if (!q) return null
    const position = this.snapPlacement(q, anchor, e.altKey)
    if (this.pendingPart?.kind !== kind) {
      this.endPreview()
      const root = new T.Group(),
        head = new T.Group()
      root.add(head)
      const parts = kind === 'doublet' ? doublet([0, 0, 0]) : [createPart(kind, [0, 0, 0])]
      for (const part of parts) head.add(assemble(part, true).root)
      head.traverse((n) => {
        if (n instanceof T.Mesh) {
          n.castShadow = false
          for (const m of Array.isArray(n.material) ? n.material : [n.material]) {
            m.transparent = true
            m.opacity = Math.min(0.68, m.opacity)
          }
        }
      })
      const ring = new T.Mesh(
        new T.RingGeometry(0.054, 0.057, 72),
        new T.MeshBasicMaterial({ color: 0xff864e, side: T.DoubleSide }),
      )
      ring.position.z = 0.0012
      const stem = new T.Line(
        new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3(0, 0, 1)]),
        new T.LineBasicMaterial({ color: 0xff965e }),
      )
      root.add(ring, stem)
      this.scene.add(root)
      this.pendingPart = { kind, root, head, stem }
    }
    const { root, head, stem } = this.pendingPart
    root.position.set(position[0], position[1], 0)
    head.position.z = position[2]
    stem.scale.z = position[2]
    this.invalidate()
    return position
  }
  endPreview() {
    if (!this.pendingPart) return
    dispose(this.pendingPart.root)
    this.pendingPart = undefined
    this.invalidate()
  }
  private snap(q: Vec, fine: boolean): Vec {
    const { snap, grid } = this.project.settings
    const g = fine ? 0.0001 : snap ? grid : 0
    const { rail, railY } = this.project.settings
    const y = snap && rail && !fine && Math.abs(q[1] - railY) < 0.012 ? railY : roundGrid(q[1], g)
    return constrain([roundGrid(q[0], g), y, q[2]], this.project)
  }
  private pointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || !this.project || this.tool === 'pan') return
    if (this.gizmo.enabled) {
      const r = this.canvas.getBoundingClientRect()
      this.gizmo.getHelper().updateMatrixWorld(true)
      this.gizmo.pointerHover({
        x: (2 * (e.clientX - r.left)) / r.width - 1,
        y: 1 - (2 * (e.clientY - r.top)) / r.height,
        button: 0,
      } as PointerEvent)
      if (this.gizmo.axis) return
    }
    const id = this.pick(e)
    const part = this.project.parts.find((c) => c.id === id)
    if (this.tool === 'distance' || this.tool === 'angle') {
      e.stopImmediatePropagation()
      const pt = part?.position ?? this.onPlane(e, 0)
      if (pt) {
        const q = this.snap(pt, e.altKey)
        this.handlers.measure(part ? pt : [q[0], q[1], 0])
      }
      return
    }
    if (!part) {
      this.drag = {
        x: e.clientX,
        y: e.clientY,
        id: '',
        origin: null,
        ids: [],
        base: this.project,
        moved: false,
      }
      return
    }
    e.stopImmediatePropagation()
    const extra = e.shiftKey || e.ctrlKey || e.metaKey
    const ids =
      this.selection.includes(part.id) && !extra
        ? this.selection
        : selection(this.project.parts, this.selection, part.id, extra)
    this.handlers.select(ids)
    if (part.locked || !ids.includes(part.id) || this.tool === 'rotate') return
    this.canvas.setPointerCapture(e.pointerId)
    this.drag = {
      x: e.clientX,
      y: e.clientY,
      id: part.id,
      origin: this.dragPlane(e, part.position),
      ids,
      base: this.project,
      moved: false,
    }
  }
  private pointerMove = (e: PointerEvent) => {
    if (!this.project) return
    const d = this.drag
    if (this.gizmo.enabled && !this.gizmo.dragging) this.syncSnap(e.altKey)
    if (!d) {
      const cursor =
        this.tool === 'pan'
          ? 'grab'
          : this.tool === 'angle' || this.tool === 'distance'
            ? 'crosshair'
            : this.gizmo.axis || this.pick(e)
              ? 'pointer'
              : 'grab'
      if (this.canvas.style.cursor !== cursor) this.canvas.style.cursor = cursor
      return
    }
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 3) return
    d.moved = true
    this.canvas.style.cursor = 'grabbing'
    if (!d.id || !d.origin) return
    const c = d.base.parts.find((p) => p.id === d.id)!
    const q = this.dragPlane(e, c.position)
    if (!q) return
    const delta = sub(q, d.origin),
      fine = e.altKey ? 0.15 : 1
    const snapped = this.snapPlacement(
      [c.position[0] + delta[0] * fine, c.position[1] + delta[1] * fine, c.position[2] + delta[2] * fine],
      c.position,
      e.altKey,
    )
    if (snapped.every((v, i) => v === (d.lastTarget ?? c.position)[i])) return
    d.lastTarget = snapped
    this.handlers.edit(rigidMove(d.base, d.ids, sub(snapped, c.position)))
  }
  private pointerUp = (e: PointerEvent) => {
    const d = this.drag
    this.drag = null
    if (!d) return
    this.canvas.style.cursor = 'grab'
    if (d.id) {
      if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId)
      if (d.moved) this.handlers.finish()
    } else if (!d.moved && !e.shiftKey) this.handlers.select([])
  }
  private syncSnap(fine = false) {
    const s = this.project.settings
    this.gizmo.translationSnap = fine ? 0.0001 : s.snap ? s.grid : null
    this.gizmo.rotationSnap = fine ? 0.1 * deg : s.snap ? deg : null
  }
  private syncGizmo() {
    if (this.gizmo.dragging || !this.project) return
    const parts = this.project.parts.filter((c) => this.selection.includes(c.id) && !c.locked)
    this.gizmo.enabled = (this.tool === 'move' || this.tool === 'rotate') && parts.length > 0
    if (this.gizmo.enabled) {
      this.pivot.position.set(...centroid(parts))
      this.pivot.quaternion.identity()
      this.pivot.updateMatrixWorld(true)
      this.gizmo.setMode(this.tool === 'move' ? 'translate' : 'rotate')
      this.syncSnap()
      this.gizmo.attach(this.pivot)
      this.gizmo.getHelper().updateMatrixWorld(true)
    } else this.gizmo.detach()
  }
  inspectRay(index?: number, pin = false) {
    if (!this.trace || !this.beams || this.project.settings.style === 'off') return
    if (this.probe?.pinned && !pin) return
    if (
      index === undefined ||
      !this.trace.segments[index] ||
      (this.probe?.pinned && this.probe.index === index)
    ) {
      this.clearProbe()
      return
    }
    if (this.probe?.index === index && !pin) return
    if (this.highlight) dispose(this.highlight)
    const segment = this.trace.segments[index]
    const hit = this.trace.readings[segment.target]?.find((h) => h.segment === index)
    this.probe = {
      index,
      pinned: pin,
      wavelength: segment.wavelength,
      opl: segment.opl,
      u: hit?.u,
      power: hit?.power ?? segment.power,
    }
    this.highlight = rayHighlight(this.trace, index)
    this.beams.visible = false
    this.scene.add(this.highlight)
    if (pin) this.handlers.pin(index)
    this.invalidate()
  }
  clearProbe() {
    if (!this.probe) return false
    const pinned = this.probe.pinned
    this.probe = undefined
    if (pinned) this.handlers.pin()
    if (this.highlight) dispose(this.highlight)
    this.highlight = undefined
    if (this.beams) this.beams.visible = true
    this.invalidate()
    return true
  }
  update(project: Project, trace: Trace, selection: string[], tool: Tool, measured: Vec[]) {
    const previous = this.project,
      selectionChanged = this.selection !== selection
    if (
      this.probe &&
      (trace !== this.trace ||
        previous?.analysis.chart !== project.analysis.chart ||
        previous.analysis.detector !== project.analysis.detector ||
        previous.settings !== project.settings ||
        tool !== this.tool)
    )
      this.clearProbe()
    this.project = project
    this.selection = selection
    this.measured = measured
    this.tool = tool
    this.orbit.mouseButtons.LEFT = tool === 'pan' ? T.MOUSE.PAN : T.MOUSE.ROTATE
    const s = project.settings
    if (s.quality !== previous?.settings.quality) this.resize()
    if (
      previous &&
      (project.experiment !== previous.experiment ||
        (this.resetView &&
          (s.boardWidth !== previous.settings.boardWidth || s.boardDepth !== previous.settings.boardDepth)))
    )
      this.view('reset')
    const boardKey = [s.boardWidth, s.boardDepth, s.pitch, s.axes, s.light, s.rail, s.railY].join(',')
    const changedBoard = this.slabKey !== boardKey
    if (changedBoard) {
      if (this.slab) dispose(this.slab)
      this.slab = board(s)
      this.scene.add(this.slab)
      this.slabKey = boardKey
      this.scene.background = new T.Color(s.light ? 0x9199a8 : 0x0a0b0f)
      this.scene.environmentIntensity = s.light ? 1.1 : 0.58
      this.needShadow = true
    }
    const physical = trace.actual.length === project.parts.length ? trace.actual : project.parts
    if (
      changedBoard ||
      project.parts !== previous?.parts ||
      ((project.realism.enabled || previous?.realism.enabled) && physical !== this.trace?.actual)
    ) {
      const remove = new Set(this.mounts.keys())
      const pairs = sharedPosts(physical)
      for (const part of physical) {
        if (geometryError(part)) continue
        remove.delete(part.id)
        const old = this.mounts.get(part.id)
        const shared = pairs.get(part.id)
        const mountY =
          part.position[1] + (shared?.offset ?? 0) * Math.sin(part.rotation[2]) * Math.cos(part.rotation[1])
        const rail = s.rail && Math.abs(mountY - s.railY) < 0.023 ? 0.012 : 0
        if (old && old.key === hardwareKey(part, rail, shared)) {
          if (
            old.root.position.x !== part.position[0] ||
            old.root.position.y !== part.position[1] ||
            old.root.rotation.z !== part.rotation[2]
          )
            this.needShadow = true
          pose(old, part)
        } else {
          this.needShadow = true
          if (old) dispose(old.root)
          const obj = assemble(part, false, rail, shared)
          this.mounts.set(part.id, obj)
          this.scene.add(obj.root)
        }
      }
      for (const id of remove) {
        this.needShadow = true
        dispose(this.mounts.get(id)!.root)
        this.mounts.delete(id)
      }
    }
    for (const [id, model] of this.mounts) model.marker.visible = selection.includes(id)
    if (s.surfaces && (selectionChanged || trace !== this.trace || !this.surfaces)) {
      if (this.surfaces) dispose(this.surfaces.root)
      this.surfaces = opticalSurfaces(physical, trace, selection)
      this.scene.add(this.surfaces.root)
    } else if (!s.surfaces && this.surfaces) {
      dispose(this.surfaces.root)
      this.surfaces = undefined
    }
    const lightKey = [s.light, s.style, s.extensions, s.wavefronts, s.pitch].join(',')
    if (trace !== this.trace || this.lightKey !== lightKey) {
      // Let the next batch acquire the same shader programs before releasing
      // the previous frame's last references. Drop unseen batches immediately.
      if (this.beams === this.renderedBeams) this.beams?.removeFromParent()
      else if (this.beams) dispose(this.beams)
      this.beams = lightPaths({ ...project, parts: physical }, trace)
      this.scene.add(this.beams)
      this.trace = trace
      this.lightKey = lightKey
    }
    this.syncGizmo()
    this.invalidate()
  }

  private get aspect() {
    return this.width / this.height
  }
  private get span() {
    return this.camera instanceof T.PerspectiveCamera
      ? 2 * this.camera.position.distanceTo(this.orbit.target) * Math.tan(14 * deg)
      : 1 / this.camera.zoom
  }
  private resize = () => {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (w < 2 || h < 2) return
    this.width = w
    this.height = h
    this.renderer.setPixelRatio(
      this.project?.settings.quality === 'fast' ? 1 : Math.max(1.5, Math.min(2, devicePixelRatio)),
    )
    this.renderer.setSize(w, h, false)
    if (this.resetView) this.view('reset')
    else this.projection()
  }
  private projection() {
    if (this.camera instanceof T.PerspectiveCamera) this.camera.aspect = this.aspect
    else {
      this.camera.left = -this.aspect / 2
      this.camera.right = this.aspect / 2
      this.camera.top = 0.5
      this.camera.bottom = -0.5
    }
    this.camera.updateProjectionMatrix()
    this.orbit.update()
    this.invalidate()
  }
  cameraPose(): CameraPose {
    return {
      eye: this.camera.position.toArray(),
      target: this.orbit.target.toArray(),
      scale: this.span,
      view: this.camera instanceof T.PerspectiveCamera ? 'perspective' : 'orthographic',
    }
  }
  view(preset: Preset | CameraPose) {
    const current = this.cameraPose()
    const target = this.orbit.target.clone()
    const axis = this.camera.position.clone().sub(target).normalize()
    let span = current.scale,
      kind = current.view
    this.resetView = preset === 'reset'
    if (typeof preset === 'object') {
      kind = preset.view
      span = preset.scale
      target.set(...preset.target)
      axis
        .set(...preset.eye)
        .sub(target)
        .normalize()
    } else if (preset === 'reset') {
      kind = 'perspective'
      const dispersion = this.project?.experiment === 'dispersion'
      const steering = this.project?.experiment === 'steering'
      const board = this.project?.settings
      const highest = Math.max(0.16, ...(this.project?.parts ?? []).map((c) => c.position[2]))
      target.set(dispersion ? 0.018 : -0.025, 0, Math.max(0.083, highest / 2))
      axis
        .set(dispersion ? 0.187 : steering ? -0.55 : -0.34, -1, dispersion ? 0.715 : steering ? 0.52 : 0.75)
        .normalize()
      span = Math.max(
        steering ? 0.69 : 0.623,
        (dispersion ? 1.185 : 1.155) / this.aspect,
        highest * 1.32,
        (board?.boardDepth ?? 0) * 0.83,
        ((board?.boardWidth ?? 0) * 0.95) / this.aspect,
      )
    } else if (preset === 'focus') {
      const parts = this.project.parts.filter((c) => this.selection.includes(c.id))
      if (!parts.length) return
      target.set(...centroid(parts))
      const bounds = new T.Box3()
      for (const c of parts) if (this.mounts.has(c.id)) bounds.expandByObject(this.mounts.get(c.id)!.root)
      span = Math.max(0.25, bounds.getSize(new T.Vector3()).length() * 1.19) / Math.min(1, this.aspect)
    } else if (preset === 'orthographic' || preset === 'perspective') kind = preset
    else {
      kind = 'orthographic'
      const height = Math.max(
        0.38,
        ...this.project.parts.map(
          (c) => c.position[2] + (c.params.height ?? c.params.diameter ?? 0.12) * 0.5 + 0.08,
        ),
      )
      target.set(0, 0, preset === 'top' ? 0 : height / 2 - 0.05)
      const settings = this.project.settings
      const w = preset === 'side' ? settings.boardDepth : settings.boardWidth
      span = Math.max(preset === 'top' ? settings.boardDepth : height, w / this.aspect) * 1.07
      if (preset === 'top') axis.set(0, -0.00001, 1)
      if (preset === 'front') axis.set(0, -1, 0)
      if (preset === 'side') axis.set(1, 0, 0)
    }
    if (kind !== current.view) {
      this.camera =
        kind === 'perspective'
          ? new T.PerspectiveCamera(28, this.aspect, 0.004, 30)
          : new T.OrthographicCamera(-1, 1, 1, -1, 0.004, 30)
      this.camera.up.set(0, 0, 1)
      this.orbit.object = this.camera
      this.gizmo.camera = this.camera
    }
    this.orbit.target.copy(target)
    this.camera.position
      .copy(axis)
      .multiplyScalar(kind === 'perspective' ? span / (2 * Math.tan(14 * deg)) : 3)
      .add(target)
    this.camera.zoom = kind === 'perspective' ? 1 : 1 / span
    this.camera.lookAt(target)
    this.projection()
  }
  private projectPoint = (p: Vec): Vec => {
    const v = new T.Vector3(...p).project(this.camera)
    return [((v.x + 1) * this.width) / 2, ((1 - v.y) * this.height) / 2, v.z]
  }
  private invalidate = () => {
    if (!this.request && !this.disposed) this.request = requestAnimationFrame(this.render)
  }
  private render = () => {
    this.request = 0
    if (!this.project || this.disposed) return
    this.renderer.shadowMap.needsUpdate = this.needShadow
    this.needShadow = false
    this.renderer.render(this.scene, this.camera)
    if (this.renderedBeams !== this.beams) {
      if (this.renderedBeams) dispose(this.renderedBeams)
      this.renderedBeams = this.beams
    }
    const points: Record<string, Vec> = Object.create(null)
    for (const part of this.project.parts) points[part.id] = this.projectPoint(part.position)
    const rot = this.camera.quaternion.clone().invert()
    const axes = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)].map((v) =>
      v.applyQuaternion(rot).toArray(),
    )
    const notes = (this.surfaces?.notes ?? []).map((note) => ({
      ...note,
      position: this.projectPoint(note.position),
    }))
    const focal = this.surfaces?.focal
    this.handlers.frame({
      notes,
      focal: focal && { ...focal, position: this.projectPoint(focal.position) },
      probe: this.probe,
      points,
      axes,
      scale: this.height / this.span,
      view: this.cameraPose().view,
      measure: this.measured.map(this.projectPoint),
    })
  }
  screenshot() {
    this.renderer.render(this.scene, this.camera)
    return this.canvas.toDataURL('image/png')
  }
  destroy() {
    this.disposed = true
    this.abort.abort()
    cancelAnimationFrame(this.request)
    this.observer.disconnect()
    this.orbit.dispose()
    this.gizmo.getHelper().removeFromParent()
    this.gizmo.dispose()
    if (this.renderedBeams && this.renderedBeams !== this.beams) dispose(this.renderedBeams)
    dispose(this.scene)
    this.releaseStudio()
    this.renderer.dispose()
  }
}
