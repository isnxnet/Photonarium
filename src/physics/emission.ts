import { reticle, type Part } from '../lab/catalog'
import { add, basis, nm, toWorld, unit, type Vec } from './math'
export type Emission = {
  origin: Vec
  dir: Vec
  wavelength: number
  power: number
  source: string
  sample: number
  count: number
}
export function whiteSpectrum(wavelength: number) {
  // Illustrative pump and phosphor spectrum, not a measured lamp calibration.
  const w = wavelength / nm
  return 0.035 + 0.72 * Math.exp(-0.5 * ((w - 453) / 16) ** 2) + Math.exp(-0.5 * ((w - 566) / 58) ** 2)
}
export function emissionCount(c: Part, density = 1) {
  if (c.kind === 'multi') return 3
  const samples = c.params.samples
    ? Math.max(c.kind === 'white' ? 2 : 1, Math.round(c.params.samples * density))
    : 1
  return c.kind === 'target' ? reticle(c.params.size).length * samples : samples
}
export function emit(c: Part, density = 1): Emission[] {
  const p = c.params,
    axes = basis(c.rotation)
  if (c.kind === 'target') {
    const points = reticle(p.size)
    const launch = emit({ ...c, kind: 'point', params: { ...p, power: p.power / points.length } }, density)
    return points.flatMap((q, j) =>
      launch.map((ray, i) => ({
        ...ray,
        origin: add(ray.origin, toWorld(axes, q)),
        sample: j * launch.length + i,
        count: points.length * launch.length,
      })),
    )
  }
  const count = emissionCount(c, density)
  const rays: Emission[] = []
  let sum = 0
  for (let i = 0; i < count; i++) {
    let w = p.wavelength,
      weight = 1,
      y = 0,
      z = 0,
      dy = 0,
      dz = 0
    const t = count === 1 ? 0.5 : i / (count - 1)
    const r = Math.sqrt((i + 0.5) / count)
    const phi = i * Math.PI * (3 - Math.sqrt(5))
    if (c.kind === 'white') {
      w = p.minWave + (p.maxWave - p.minWave) * t
      weight = whiteSpectrum(w)
    } else if (c.kind === 'multi') w = [p.wavelength, p.wave2, p.wave3][i]
    else if (c.kind === 'bundle' && count > 1) {
      y = p.diameter * 0.5 * r * Math.cos(phi)
      z = p.diameter * 0.5 * r * Math.sin(phi)
    } else if (c.kind === 'directional') y = p.diameter * (t - 0.5)
    else if (c.kind === 'diverging') dy = Math.tan(p.divergence * (2 * t - 1))
    else if (c.kind === 'point' && count > 1) {
      const tan = Math.tan(Math.acos(1 - r * r * (1 - Math.cos(p.divergence))))
      dy = tan * Math.cos(phi)
      dz = tan * Math.sin(phi)
    }
    sum += weight
    rays.push({
      origin: add(c.position, toWorld(axes, [0, y, z])),
      dir: unit(toWorld(axes, [1, dy, dz])),
      wavelength: w,
      power: weight,
      source: c.id,
      sample: i,
      count,
    })
  }
  for (const ray of rays) ray.power *= p.power / sum
  return rays
}
