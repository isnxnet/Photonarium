import { catalog, type Part } from '../lab/catalog'
import type { Project } from '../lab/project'
import { emissionCount, emit, type Emission } from './emission'
import type { BeamParameter } from './gaussian'
import { compileSurface, geometryError, type Surface } from './geometry'
import { glasses, indexAt } from './materials'
import { along, basis, clamp, dist, dot, EPS, nm, toLocal, toWorld, type Vec } from './math'
import { reflect, refract, throughThinLens } from './optics'
import { axis, filterTransmission, linear, plate, transport, type Jones } from './polarization'
import { actualParts, meter } from './realism'
import { surfaceQuery } from './spatial'
import { detectorFields, type Field } from './waves'

type Ray = Emission & {
  jones: Jones
  reference: boolean
  medium: Part | null
  depth: number
  opl: number
  length: number
  branch: string
  parent: number
}
export type EventType =
  | 'detected'
  | 'escaped'
  | 'absorbed'
  | 'reflected'
  | 'split'
  | 'refracted'
  | 'TIR'
  | 'focused'
  | 'polarized'
  | 'filtered'
  | 'aperture'
export type Segment = {
  start: Vec
  end: Vec
  direction: Vec
  power: number
  wavelength: number
  source: string
  sample: number
  target: string
  face: string
  depth: number
  branch: string
  parent: number
  opl: number
  length: number
  incidence: number
  exitAngle: number
  event: EventType
  normal?: Vec
  beamQ?: BeamParameter
}
export type Reading = {
  segment: number
  point: Vec
  u: number
  v: number
  power: number
  wavelength: number
  opl: number
  length: number
  source: string
  direction: Vec
  reference: boolean
}
export type Interference = {
  splitter: string
  source: string
  paths: [number, number]
  difference: number
  visibility: number
  bright: number
  dark: number
}
export type Trace = {
  interference: Interference[]
  emitted: number
  rays: number
  segments: Segment[]
  readings: Record<string, Reading[]>
  actual: Part[]
  meters: Record<string, ReturnType<typeof meter>>
  fields: Record<string, Field>
  energy: {
    reference: number
    detected: number
    absorbed: number
    escaped: number
    omitted: number
    limited: number
  }
  warnings: string[]
}

export function trace(project: Project, interactive = false, trial = project.analysis.trial ?? 0): Trace {
  const settings = project.settings
  const actual = actualParts(project.parts, project.realism)
  const warnings = new Set<string>()
  const result: Trace = {
    interference: [],
    emitted: 0,
    rays: 0,
    segments: [],
    readings: Object.create(null),
    actual,
    meters: Object.create(null),
    fields: Object.create(null),
    energy: { reference: 0, detected: 0, absorbed: 0, escaped: 0, omitted: 0, limited: 0 },
    warnings: [],
  }
  const { energy, segments, readings } = result
  const surfaces: Surface[] = [],
    sources: Part[] = []
  for (const part of actual) {
    if (!part.enabled) continue
    const spec = catalog[part.kind]
    const error = geometryError(part)
    if (error) {
      warnings.add(part.name + ' — ' + error)
      continue
    }
    if (spec.model === 'source') sources.push(part)
    else {
      surfaces.push(compileSurface(part))
      if (spec.model === 'detector') readings[part.id] = []
    }
  }
  const index = (material: string, w: number) => {
    const info = glasses[material]
    if (info && (w / nm < info.minNm - 1e-6 || w / nm > info.maxNm + 1e-6))
      warnings.add(info.name + ' dispersion extrapolated outside the documented range.')
    return indexAt(material, w, project.materials)
  }
  const maxDistance = 2 * Math.hypot(settings.boardDepth, settings.boardWidth) + 1
  const maxSegments = interactive ? Math.min(3500, settings.maxRays) : settings.maxRays
  const query = surfaceQuery(surfaces)
  const density = interactive ? Math.min(settings.density, 0.4) : settings.density
  for (const source of sources) {
    result.emitted += source.params.power
    result.rays += emissionCount(source, density)
    // Allocate no ray records for sources that fall entirely beyond the budget.
    if (segments.length >= maxSegments) {
      energy.limited += source.params.power
      continue
    }
    const launch = emit(source, density)
    const jones =
      source.params.polarization === undefined
        ? null
        : linear(axis(basis(source.rotation), source.params.polarization))
    for (const e of launch) {
      if (segments.length >= maxSegments || e.power < settings.minPower) {
        energy.limited += e.power
        continue
      }
      const initial = query.mediumAt(e.origin)
      const queue: Ray[] = [
        {
          ...e,
          jones,
          reference: source.kind === 'gaussian',
          medium: initial,
          depth: 0,
          length: 0,
          opl: 0,
          branch: '',
          parent: -1,
        },
      ]
      let branches = 0
      // Defer a returning amplitude until its partner arrives. A lone arm still
      // propagates normally when its partner misses the splitter or is blocked.
      let pending:
        | {
            splitter: string
            axis: Vec
            point: Vec
            power: number
            opl: number
            reflected: boolean
            release: () => void
          }
        | undefined
      while (queue.length || pending) {
        if (!queue.length && pending) {
          pending.release()
          pending = undefined
          if (!queue.length) break
        }
        const ray = queue.pop()!
        if (ray.depth >= settings.depth || segments.length >= maxSegments || ray.power < settings.minPower) {
          energy.limited += ray.power
          continue
        }
        const { origin, dir, wavelength, medium } = ray
        const boardDistance = dir[2] < -1e-12 && origin[2] > EPS ? -origin[2] / dir[2] : Infinity
        const floor = along(origin, dir, boardDistance)
        const meetsBoard =
          Math.abs(floor[0]) <= settings.boardWidth / 2 && Math.abs(floor[1]) <= settings.boardDepth / 2
        const limit = meetsBoard ? Math.min(maxDistance, boardDistance) : maxDistance
        const found = query.nearest(origin, dir, limit)
        const surface = found?.surface,
          h = found?.hit
        const distance = h?.t ?? limit
        const i1 = medium ? index(medium.material, wavelength) : 1
        const attenuation = medium
          ? (project.materials.find((m) => m.id === medium.material)?.absorption ?? 0) +
            (project.realism.enabled && medium.material !== 'air' ? project.realism.bulk : 0)
          : 0
        const power = ray.power * Math.exp(-attenuation * distance)
        energy.absorbed += ray.power - power
        const opl = ray.opl + distance * i1,
          length = ray.length + distance
        const end = h ? h.point : along(origin, dir, distance)
        const segment: Segment = {
          start: origin,
          end,
          direction: dir,
          power,
          wavelength,
          source: ray.source,
          sample: ray.sample,
          depth: ray.depth,
          branch: ray.branch,
          parent: ray.parent,
          target: surface?.part.id ?? '',
          face: h?.face ?? '',
          normal: h?.normal,
          opl,
          length,
          incidence: h ? Math.acos(Math.min(1, Math.abs(dot(h.normal, dir)))) : 0,
          exitAngle: 0,
          event: 'escaped',
        }
        const parent = segments.push(segment) - 1
        if (!surface || !h) {
          if (meetsBoard && distance === boardDistance) {
            segment.event = 'absorbed'
            segment.face = 'breadboard'
            energy.absorbed += power
          } else energy.escaped += power
          continue
        }
        const c = surface.part,
          spec = catalog[c.kind],
          p = c.params,
          normal = h.normal
        const next = (out: Vec, ratio = 1, newMedium = medium, reflected = false, state = ray.jones) => {
          if (ratio <= 0) return
          if (reflected && ++branches > settings.branches) {
            energy.limited += power * ratio
            return
          }
          if (!reflected) segment.exitAngle = Math.acos(Math.min(1, Math.abs(dot(normal, out))))
          queue.push({
            ...ray,
            jones: transport(state, dir, out),
            origin: end,
            dir: out,
            depth: ray.depth + 1,
            length,
            opl,
            medium: newMedium,
            power: power * ratio,
            parent,
            branch: reflected ? ray.branch + 'r' + ray.depth : ray.branch,
          })
        }
        switch (spec.model) {
          case 'detector':
            segment.event = 'detected'
            readings[c.id].push({
              point: end,
              u: h.local[1],
              v: h.local[2],
              segment: parent,
              power,
              wavelength,
              opl,
              length,
              source: ray.source,
              direction: dir,
              reference: ray.reference,
            })
            if (ray.reference) energy.reference += power
            else energy.detected += power
            break
          case 'jones': {
            const retardance = c.kind === 'polarizer' ? null : c.kind === 'quarter' ? Math.PI / 2 : Math.PI
            const change = plate(ray.jones, dir, axis(surface.axes, p.axis), retardance)
            segment.event = 'polarized'
            energy.absorbed += power * (1 - change.transmission)
            next(dir, change.transmission, medium, false, change.state)
            break
          }
          case 'filter': {
            const t = filterTransmission(wavelength, p.wavelength, p.band, p.peak)
            segment.event = 'filtered'
            energy.absorbed += power * (1 - t)
            next(dir, t)
            break
          }
          case 'mask': {
            if (
              source.kind !== 'laser' ||
              ray.reference ||
              ray.depth !== 0 ||
              Math.hypot(h.local[1], h.local[2]) > 1e-6
            ) {
              warnings.add('Direct a single laser onto the aperture center for scalar diffraction.')
              segment.event = 'absorbed'
              energy.absorbed += power
            } else {
              segment.event = 'aperture'
              ray.reference = true
              next(dir)
            }
            break
          }
          case 'stop':
            segment.event = 'absorbed'
            energy.absorbed += power
            break
          case 'mirror':
            segment.event = 'reflected'
            next(reflect(dir, normal), p.reflectivity)
            energy.absorbed += power * (1 - p.reflectivity)
            break
          case 'splitter': {
            segment.event = 'split'
            // Both specular ports have the same unsigned angle to the normal,
            // even when one port has exactly zero power.
            segment.exitAngle = segment.incidence
            const R = p.reflectivity,
              T = 1 - R,
              reflected = reflect(dir, normal)
            const release = () => {
              next(reflected, R, medium, true)
              next(dir, T)
            }
            const mirror = segments[ray.parent],
              first = mirror && segments[mirror.parent]
            if (
              !settings.coherent ||
              source.kind !== 'laser' ||
              mirror?.event !== 'reflected' ||
              first?.target !== c.id ||
              first.depth !== 0
            ) {
              release()
              break
            }
            const fromReflection = ray.branch === 'r0'
            if (!pending) {
              pending = {
                splitter: c.id,
                axis: reflected,
                point: end,
                power,
                opl,
                reflected: fromReflection,
                release,
              }
              break
            }
            const other = pending
            pending = undefined
            if (
              other.splitter !== c.id ||
              other.reflected === fromReflection ||
              dist(end, other.point) > 1e-7 ||
              dist(other.axis, dir) > 1e-7
            ) {
              warnings.add('Michelson paths are misaligned. Powers are summed incoherently.')
              other.release()
              release()
              break
            }
            // Lossless symmetric splitter, t = √T and r = i√R. Equal phase
            // shifts at both ideal mirrors cancel in the path difference.
            const pr = fromReflection ? power : other.power,
              pt = fromReflection ? other.power : power
            const delta = fromReflection ? other.opl - opl : opl - other.opl
            const amplitude = 2 * Math.sqrt(R * T * pr * pt)
            const base = pr * T + pt * R
            const bright = clamp(base + amplitude * Math.cos((2 * Math.PI * delta) / wavelength), 0, pr + pt)
            const dark = pr + pt - bright
            result.interference.push({
              splitter: c.id,
              source: source.id,
              paths: [other.opl, opl],
              difference: delta,
              visibility: base > 0 ? amplitude / base : 0,
              bright,
              dark,
            })
            next(reflected, (fromReflection ? dark : bright) / power, medium, true)
            next(dir, (fromReflection ? bright : dark) / power)
            break
          }
          case 'ideal':
            segment.event = 'focused'
            next(toWorld(surface.axes, throughThinLens(h.local, toLocal(surface.axes, dir), p.focal)))
            break
          case 'dielectric': {
            const entering = dot(normal, dir) < 0
            if ((entering && medium) || (!entering && medium?.id !== c.id))
              warnings.add('Overlapping or touching solids. Separate their surfaces for reliable refraction.')
            const destination = entering ? c : null
            const i2 = destination ? index(destination.material, wavelength) : 1
            const fr = refract(dir, normal, i1, i2)
            if (fr.tir) {
              segment.event = 'TIR'
              next(fr.direction)
            } else {
              segment.event = 'refracted'
              if (settings.ghosts) next(reflect(dir, normal), fr.R, medium, true)
              else energy.omitted += power * fr.R
              next(fr.direction, fr.T, destination)
            }
            break
          }
        }
      }
    }
  }
  if (energy.limited > 1e-6 * result.emitted) warnings.add('Tracing limits reached. Some power is untraced.')
  detectorFields(result, actual, warnings, interactive)
  for (const [id, hits] of Object.entries(readings)) {
    const field = result.fields[id]
    if (hits.some((h) => h.reference) || (field && field.model !== 'Gaussian')) continue
    const power =
      field?.captured !== undefined
        ? field.captured * field.inputPower!
        : hits.reduce((s, h) => s + h.power, 0)
    result.meters[id] = meter(power, id, project.realism, trial)
  }
  result.warnings = [...warnings]
  return result
}
