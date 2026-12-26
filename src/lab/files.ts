import { geometryError } from '../physics/geometry'
import { glasses } from '../physics/materials'
import type { Vec } from '../physics/math'
import { realKeys, realismFields } from '../physics/realism'
import { catalog, createPart, type Part } from './catalog'
import { emptyProject, type Project, type Settings } from './project'

const prefix = 'photonarium:'
const recovery = prefix + 'autosave'
const saved = prefix + 'saved:'
const finite = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min - 1e-14 && v <= max + 1e-14
const label = (v: unknown) => typeof v === 'string' && v.trim().length > 0 && v.length <= 100
const vec = (v: Vec, max: number) =>
  Array.isArray(v) && v.length === 3 && v.every((a) => finite(a, -max, max))
const id = (s: unknown) => label(s) && !Object.hasOwn(Object.prototype, s as string)
const error = (s: string): never => {
  throw new Error('Invalid project — ' + s)
}
export function serialize(p: Project) {
  return JSON.stringify(p, null, 2)
}
export function parse(text: string): Project {
  if (text.length > 4_000_000) error('file exceeds 4 MB')
  let data: Project
  try {
    data = JSON.parse(text)
  } catch {
    return error('expected JSON')
  }
  if (!data || data.version !== 1) error('unsupported file version')
  if (!label(data.title) || !Array.isArray(data.parts) || data.parts.length > 150)
    error('title or component count')
  const p = emptyProject(data.title)
  p.experiment = typeof data.experiment === 'string' ? data.experiment : ''
  if (data.realism) {
    if (typeof data.realism.enabled !== 'boolean') error('realism mode')
    p.realism.enabled = data.realism.enabled
    for (const key of realKeys) {
      const v = data.realism[key]
      const [, , factor, min, max] = realismFields[key]
      if (!finite(v, min * factor, max * factor) || (['seed', 'bits'].includes(key) && !Number.isInteger(v)))
        error('realism settings')
      p.realism[key] = v
    }
  }
  const s = p.settings
  const ranges: Partial<Record<keyof Settings, [number, number]>> = {
    depth: [1, 120],
    maxRays: [1, 50000],
    minPower: [0, 0.1],
    branches: [0, 256],
    boardWidth: [0.4, 3],
    boardDepth: [0.3, 2],
    grid: [0.0001, 0.1],
    pitch: [0.01, 0.06],
    density: [0.05, 4],
    railY: [-1, 1],
  }
  for (const key of Object.keys(s) as (keyof Settings)[]) {
    const v = data.settings?.[key] ?? s[key],
      range = ranges[key]
    if (typeof v !== typeof s[key] || (range && !finite(v, ...range))) error(key)
    if (['depth', 'maxRays', 'branches'].includes(key) && !Number.isInteger(v)) error(key)
    Object.assign(s, { [key]: v })
  }
  if (!['rays', 'beam', 'envelope', 'off'].includes(s.style) || !['fast', 'high'].includes(s.quality))
    error('render options')
  if (data.materials !== undefined && (!Array.isArray(data.materials) || data.materials.length > 128))
    error('materials')
  for (const m of data.materials ?? []) {
    if (
      !m ||
      !id(m.id) ||
      !label(m.name) ||
      m.id in glasses ||
      p.materials.some((other) => m.id === other.id) ||
      !finite(m.index, 1, 4) ||
      !finite(m.absorption, 0, 1e5)
    )
      error('material definition')
    p.materials.push({ id: m.id, name: m.name, index: m.index, absorption: m.absorption })
  }
  for (const part of data.parts) {
    if (
      !part ||
      !id(part.id) ||
      p.parts.some((c) => c.id === part.id) ||
      !label(part.name) ||
      typeof part.kind !== 'string' ||
      !Object.hasOwn(catalog, part.kind) ||
      !vec(part.position, 5) ||
      !vec(part.rotation, 1e4) ||
      part.position[2] < 0.005 ||
      !label(part.material) ||
      (!Object.hasOwn(glasses, part.material) && !p.materials.some((m) => m.id === part.material)) ||
      typeof part.enabled !== 'boolean' ||
      typeof part.locked !== 'boolean'
    )
      error('component type, identity, material or transform')
    const spec = catalog[part.kind]
    const item: Part = createPart(part.kind, part.position, 0, {}, part.id)
    Object.assign(item, {
      rotation: part.rotation,
      enabled: part.enabled,
      locked: part.locked,
      name: part.name,
      material: part.material,
    })
    if (part.group && id(part.group)) item.group = part.group
    for (const f of spec.fields) {
      const v = part.params?.[f.key] ?? (f.key === 'polarization' ? 0 : undefined)
      if (
        !finite(v, f.min * f.factor, f.max * f.factor) ||
        (['samples', 'slits'].includes(f.key) && !Number.isInteger(v))
      )
        error(part.name + ' / ' + f.title)
      item.params[f.key] = v
    }
    const problem = geometryError(item)
    if (problem) error(item.name + ' / ' + problem)
    p.parts.push(item)
  }
  if (data.analysis) {
    const a = data.analysis
    if (['spectrum', 'profile', 'spot', 'log', 'heatmap', 'mtf', 'aberration'].includes(a.chart))
      p.analysis.chart = a.chart
    if (typeof a.detector === 'string') p.analysis.detector = a.detector
    if (typeof a.fitSpots === 'boolean') p.analysis.fitSpots = a.fitSpots
    if (Number.isInteger(a.trial) && a.trial! >= 0 && a.trial! <= 2000) p.analysis.trial = a.trial
    if (a.sweep) {
      const { component, key, metric, detector, start, end, step } = a.sweep
      if (
        [component, key, metric, detector].every((k) => typeof k === 'string') &&
        [start, end, step].every((n) => finite(n, -1e8, 1e8))
      )
        p.analysis.sweep = { component, key, metric, detector, start, end, step }
    }
  }
  if (Array.isArray(data.bookmarks))
    for (const b of data.bookmarks.slice(0, 8)) {
      if (
        b &&
        ['perspective', 'orthographic'].includes(b.view) &&
        vec(b.eye, 50) &&
        vec(b.target, 50) &&
        finite(b.scale, 0.001, 25)
      )
        p.bookmarks.push(b)
    }
  return p
}
export function recover(): Project | undefined {
  try {
    const s = localStorage.getItem(recovery)
    return s ? parse(s) : undefined
  } catch {
    return undefined
  }
}
export function autosave(p: Project) {
  localStorage.setItem(recovery, serialize(p))
}
export function saveNamed(p: Project) {
  localStorage.setItem(saved + p.title, serialize(p))
}
export function localList() {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(saved))
      .map((k) => k.slice(saved.length))
      .sort()
  } catch {
    return []
  }
}
export function openNamed(title: string) {
  return parse(localStorage.getItem(saved + title) ?? '')
}
export function removeNamed(title: string) {
  localStorage.removeItem(saved + title)
}
export const fileName = (s: string) => s.replace(/[^a-z0-9_-]+/gi, '-').toLowerCase()
export function download(name: string, content: string, type = 'application/json') {
  const a = document.createElement('a')
  const url = content.startsWith('data:image/') ? content : URL.createObjectURL(new Blob([content], { type }))
  a.download = name
  a.href = url
  a.click()
  if (url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(url), 2000)
}
