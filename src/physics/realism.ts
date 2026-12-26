import { catalog, type Part } from '../lab/catalog'
import { geometryError } from './geometry'
import { along, basis, clamp, deg, mm, seeded, type Vec } from './math'

export interface Realism {
  enabled: boolean
  seed: number
  position: number
  tilt: number
  curvature: number
  mirrorLoss: number
  bulk: number
  background: number
  noise: number
  saturation: number
  bits: number
}
export const realismDefaults: Realism = {
  enabled: false,
  seed: 314159,
  position: 0.05 * mm,
  tilt: 0.01 * deg,
  curvature: 0.001,
  mirrorLoss: 0.01,
  bulk: 0.1,
  background: 2e-6,
  noise: 1e-6,
  saturation: 0.01,
  bits: 12,
}
export const realismFields = {
  seed: ['Random seed', '', 1, 0, 2147483647, 1],
  position: ['Position σ', 'mm', mm, 0, 5, 0.01],
  tilt: ['Angular σ', '°', deg, 0, 5, 0.01],
  curvature: ['Radius tolerance σ', '%', 0.01, 0, 5, 0.1],
  mirrorLoss: ['Extra mirror loss', '%', 0.01, 0, 100, 0.1],
  bulk: ['Bulk attenuation', 'm⁻¹', 1, 0, 100, 0.01],
  background: ['Background offset', 'µW', 1e-6, 0, 10000, 0.5],
  noise: ['Read noise σ', 'µW', 1e-6, 0, 10000, 0.5],
  saturation: ['Full scale', 'mW', 1e-3, 0.001, 1000, 0.1],
  bits: ['ADC resolution', 'bits', 1, 1, 24, 1],
} as const
export type RealKey = keyof typeof realismFields
export const realKeys = Object.keys(realismFields) as RealKey[]
function normal(rng: () => number) {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng())
}
/** Use a stable substream per component so disabling one does not shift the rest. */
function stream(seed: number, id: string) {
  for (let i = 0; i < id.length; i++) seed = Math.imul(seed ^ id.charCodeAt(i), 16777619)
  return seeded(seed)
}
export function actualParts(parts: Part[], s: Realism): Part[] {
  if (!s.enabled && !parts.some((c) => c.params.travel)) return parts
  return parts.map((c) => {
    if (c.params.travel) c = { ...c, position: along(c.position, basis(c.rotation)[0], c.params.travel) }
    if (!s.enabled) return c
    const rng = stream(s.seed, c.id)
    const params = { ...c.params }
    const position = c.position.map((x) => x + normal(rng) * s.position) as Vec
    const rotation = c.rotation.map((a) => a + normal(rng) * s.tilt) as Vec
    if (params.radius) params.radius *= 1 + s.curvature * normal(rng)
    if (params.radius2) params.radius2 *= 1 + s.curvature * normal(rng)
    if (catalog[c.kind].model === 'mirror') params.reflectivity *= 1 - s.mirrorLoss
    const next = { ...c, position, rotation, params }
    if (geometryError(next)) return { ...c, position, rotation }
    return next
  })
}
export function meter(power: number, id: string, s: Realism, trial = 0) {
  if (!s.enabled) return { power, saturated: false }
  const rng = stream(s.seed ^ Math.imul(trial + 1, 0x9e3779b1), id)
  const value = power + s.background + normal(rng) * s.noise
  const step = s.saturation / (2 ** s.bits - 1)
  return { power: Math.round(clamp(value, 0, s.saturation) / step) * step, saturated: value >= s.saturation }
}
