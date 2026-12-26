import { catalog, type Part } from '../lab/catalog'
import { radii } from './geometry'
import { indexAt, type CustomMaterial } from './materials'
import { basis, dot, EPS, mm, sub, toLocal } from './math'
import { lensmaker } from './optics'
import type { Trace } from './trace'
import type { Field } from './waves'

/** Axial paraxial intercept for a collimated input from the local -X side.
 * Distances are signed relative to the element center. */
export function paraxialIntercept(part: Part, wavelength: number, materials: CustomMaterial[] = []) {
  if (part.kind === 'ideal') return part.params.focal
  const [r1, r2] = radii(part)
  if (catalog[part.kind].model === 'mirror') return r1 / 2
  const t = part.params.thickness,
    n = indexAt(part.material, wavelength, materials)
  return t / 2 + lensmaker(n, r1, r2, t) * (1 - (t * (n - 1)) / (n * r1))
}
export type Aberration = {
  optic: Part
  source: Part
  paraxial: number
  points: { pupil: number; intercept: number; delta: number; segment: number }[]
}
/** Paraxial reference for an air-spaced train illuminated by parallel rays.
 * Carry a unit relative height and reduced angle nθ across each surface.
 * Its arbitrary scale cancels in the final axial intercept. */
export function paraxialTrain(optics: Part[], source: Part, materials: CustomMaterial[] = []) {
  if (!optics.length || !['bundle', 'directional'].includes(source.kind)) return null
  const frame = basis(source.rotation),
    wave = source.params.wavelength
  const distance = (c: Part) => dot(sub(c.position, source.position), frame[0])
  const ordered = [...optics].sort((a, b) => distance(a) - distance(b))
  let y = 1,
    u = 0,
    x = 0
  for (const c of ordered) {
    const spec = catalog[c.kind]
    const [, v, w] = toLocal(frame, sub(c.position, source.position))
    if (
      Math.hypot(v, w) > 1e-7 ||
      dot(frame[0], basis(c.rotation)[0]) < 1 - 1e-12 ||
      spec.axis === 'cylindrical'
    )
      return null
    const t = c.params.thickness ?? 0
    const gap = distance(c) - t / 2 - x
    if (gap <= EPS) return null
    if (spec.shape === 'mirror' && ordered.length === 1 && spec.model === 'mirror') {
      const paraxial = paraxialIntercept(c, wave, materials)
      return Number.isFinite(paraxial) ? { ordered, paraxial } : null
    }
    if (spec.shape !== 'lens') return null
    y += gap * u
    if (c.kind === 'ideal') u -= y / c.params.focal
    else {
      const n = indexAt(c.material, wave, materials),
        [r1, r2] = radii(c)
      u -= ((n - 1) * y) / r1
      y += (t * u) / n
      u -= ((1 - n) * y) / r2
    }
    x = distance(c) + t / 2
  }
  if (Math.abs(u) < 1e-12) return null
  const paraxial = (ordered.at(-1)!.params.thickness ?? 0) / 2 - y / u
  return Number.isFinite(paraxial) ? { ordered, paraxial } : null
}

/** A centered rotationally symmetric lens train or one curved mirror.
 * Only full primary paths through every expected face are compared. */
export function longitudinal(t: Trace, materials: CustomMaterial[] = []): Aberration | null {
  const parts = t.actual.filter((c) => c.enabled && catalog[c.kind].model !== 'detector' && c.kind !== 'iris')
  const source = parts.find((c) => c.kind === 'bundle' || c.kind === 'directional')
  if (!source) return null
  const reference = paraxialTrain(
    parts.filter((c) => c !== source),
    source,
    materials,
  )
  if (!reference) return null
  const { ordered, paraxial } = reference,
    optic = ordered.at(-1)!,
    axes = basis(optic.rotation)
  const points: Aberration['points'] = []
  for (let segment = 0; segment < t.segments.length; segment++) {
    const s = t.segments[segment],
      last = t.segments[s.parent]
    if (!last || last.target !== optic.id || s.target === optic.id || s.branch || s.source !== source.id)
      continue
    let first = s.parent
    let complete = true
    for (let j = ordered.length - 1; j >= 0; j--) {
      const element = ordered[j],
        exit = t.segments[first]
      if (exit?.target !== element.id) {
        complete = false
        break
      }
      if (catalog[element.kind].model === 'dielectric') {
        const entry = t.segments[exit.parent]
        if (
          exit.face !== 'back' ||
          exit.event !== 'refracted' ||
          entry?.target !== element.id ||
          entry.face !== 'front' ||
          entry.event !== 'refracted'
        ) {
          complete = false
          break
        }
        first = exit.parent
      }
      if (j > 0) first = t.segments[first].parent
    }
    if (!complete || t.segments[first].parent !== -1) continue
    const q = toLocal(axes, sub(s.start, optic.position)),
      d = toLocal(axes, s.direction)
    const denom = d[1] * d[1] + d[2] * d[2]
    if (denom < 1e-18) continue
    const intercept = q[0] - (d[0] * (q[1] * d[1] + q[2] * d[2])) / denom
    const v = toLocal(axes, sub(t.segments[first].end, ordered[0].position))
    const pupil = Math.hypot(v[1], v[2])
    if (!Number.isFinite(intercept)) continue
    const delta = intercept - paraxial
    points.push({ pupil, intercept, delta: Math.abs(delta) < 1e-12 ? 0 : delta, segment })
  }
  if (points.length < 2) return null
  points.sort((a, b) => a.pupil - b.pupil)
  return { optic, source, paraxial, points }
}

/** Zero-aberration incoherent OTF of a circular pupil. Normalized overlap
 * of two equal disks. The OTF is real and nonnegative, so its MTF is equal. */
export function circularMTF(normalizedFrequency: number) {
  const u = Math.abs(normalizedFrequency)
  return u >= 1 ? 0 : (2 / Math.PI) * (Math.acos(u) - u * Math.sqrt(1 - u * u))
}
export function pupilTransfer(field: Field) {
  if (field.kind !== 'circle' || field.model !== 'Fraunhofer') return null
  if ((field.aperture / 2) ** 2 / (field.distance * field.wavelength) > 0.1) return null
  const cutoff = field.aperture / (field.wavelength * field.distance) // cycles per metre
  let low = 0,
    high = 1
  for (let i = 0; i < 48; i++) {
    const m = (low + high) / 2
    if (circularMTF(m) > 0.5) low = m
    else high = m
  }
  // The infinite-plane ideal response is independent of the finite detector crop.
  return {
    cutoff,
    half: (cutoff * (low + high)) / 2,
    firstNull: 1.2196698912665045 / cutoff,
    points: Array.from({ length: 241 }, (_, i) => ({ x: (i / 200) * cutoff * mm, y: circularMTF(i / 200) })),
  }
}
