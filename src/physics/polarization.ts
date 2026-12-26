import { add, along, cross, dot, length, scale, unit, type Basis, type Vec } from './math'

/** Normalized complex electric vector. Null denotes unpolarized light. */
export type Jones = { re: Vec; im: Vec } | null
export function axis(axes: Basis, theta: number) {
  return along(scale(axes[1], Math.cos(theta)), axes[2], Math.sin(theta))
}
export function linear(a: Vec): Jones {
  return { re: a, im: [0, 0, 0] }
}
export function transport(state: Jones, from: Vec, to: Vec): Jones {
  if (!state) return null
  const v = cross(from, to),
    c = dot(from, to)
  if (c > 1 - 1e-14 || c < -1 + 1e-14) return state
  // Shortest rotation taking the incident direction to the outgoing one.
  const turn = (a: Vec) => along(add(a, cross(v, a)), cross(v, cross(v, a)), 1 / (1 + c))
  return { re: turn(state.re), im: turn(state.im) }
}
export function plate(
  input: Jones,
  direction: Vec,
  fast: Vec,
  retardance: number | null,
): { state: Jones; transmission: number } {
  const proj = along(fast, direction, -dot(direction, fast))
  if (length(proj) < 1e-12) return { state: input, transmission: 0 }
  const a = unit(proj),
    b = cross(direction, a)
  if (retardance === null) {
    const t = input ? dot(a, input.re) ** 2 + dot(a, input.im) ** 2 : 0.5
    return { state: linear(a), transmission: t < 1e-28 ? 0 : Math.min(1, t) }
  }
  if (!input) return { state: null, transmission: 1 }
  const cs = Math.cos(retardance),
    sn = Math.sin(retardance)
  const u = dot(b, input.re),
    v = dot(b, input.im)
  return {
    state: {
      re: along(scale(a, dot(a, input.re)), b, u * cs - v * sn),
      im: along(scale(a, dot(a, input.im)), b, v * cs + u * sn),
    },
    transmission: 1,
  }
}
export function filterTransmission(wavelength: number, center: number, fwhm: number, peak = 1) {
  return peak * Math.exp(-4 * Math.LN2 * ((wavelength - center) / fwhm) ** 2)
}
