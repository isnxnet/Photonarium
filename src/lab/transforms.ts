import { add, basis, clamp, euler, scale, sub, toWorld, type Vec } from '../physics/math'
import type { Part } from './catalog'
import type { Project } from './project'

export const roundGrid = (n: number, pitch: number) => (pitch ? Math.round(n / pitch) * pitch : n)
export function constrain(p: Vec, project: Project): Vec {
  const { boardDepth, boardWidth } = project.settings
  return [
    clamp(p[0], -boardWidth / 2, boardWidth / 2),
    clamp(p[1], -boardDepth / 2, boardDepth / 2),
    clamp(p[2], 0.005, 2),
  ]
}
export function selection(parts: Part[], ids: string[], id: string, additive = false) {
  const c = parts.find((p) => p.id === id)
  if (!c) return additive ? ids : []
  const set = c.group ? parts.filter((p) => p.group === c.group).map((p) => p.id) : [id]
  if (additive && ids.includes(id)) return ids.filter((k) => !set.includes(k))
  return [...new Set([id, ...set, ...(additive ? ids : [])])]
}
export function centroid(parts: Part[]): Vec {
  return scale(
    parts.reduce<Vec>((v, c) => add(v, c.position), [0, 0, 0]),
    1 / Math.max(1, parts.length),
  )
}
/** Apply a single translation to an assembly. Independent clamping changes
 * lens spacing and can even reverse the order of two components. */
export function fitTranslation(p: Project, positions: Vec[], offset: Vec): Vec {
  const min = constrain([-Infinity, -Infinity, -Infinity], p)
  const max = constrain([Infinity, Infinity, Infinity], p)
  return offset.map((x, i) => {
    const lo = min[i] - Math.min(...positions.map((v) => v[i]))
    const hi = max[i] - Math.max(...positions.map((v) => v[i]))
    return lo <= hi ? clamp(x, lo, hi) : (lo + hi) / 2
  }) as Vec
}
export function placeAssembly(p: Project, parts: Part[]): Part[] {
  const delta = fitTranslation(
    p,
    parts.map((c) => c.position),
    [0, 0, 0],
  )
  return parts.map((c) => ({ ...c, position: add(c.position, delta) }))
}
export function duplicateParts(p: Project, ids: string[]): Part[] {
  const parts = p.parts.filter((c) => ids.includes(c.id))
  if (!parts.length) return []
  const positions = parts.map((c) => c.position)
  const center = centroid(parts)
  const moveY = fitTranslation(p, positions, [0, center[1] > 0 ? -0.116 : 0.116, 0])
  const moveX = fitTranslation(p, positions, [center[0] > 0 ? -0.13 : 0.13, 0, 0])
  const delta = Math.abs(moveY[1]) < 0.09 && Math.abs(moveX[0]) > Math.abs(moveY[1]) ? moveX : moveY
  const groups = new Map<string, string>()
  return parts.map((c) => {
    if (c.group && !groups.has(c.group)) groups.set(c.group, crypto.randomUUID())
    return {
      ...c,
      id: crypto.randomUUID(),
      name: c.name.slice(0, 95) + ' copy',
      position: add(c.position, delta),
      locked: false,
      group: c.group ? groups.get(c.group) : undefined,
    }
  })
}
export function rigidMove(p: Project, ids: string[], offset: Vec, rotation: Vec = [0, 0, 0]): Project {
  const parts = p.parts.filter((c) => ids.includes(c.id) && !c.locked)
  if (!parts.length) return p
  const pivot = centroid(parts),
    axes = basis(rotation)
  const rotating = rotation.some((t) => t !== 0)
  const newPos = parts.map((c) => (rotating ? add(pivot, toWorld(axes, sub(c.position, pivot))) : c.position))
  const delta = fitTranslation(p, newPos, offset)
  return {
    ...p,
    parts: p.parts.map((c) => {
      const i = parts.indexOf(c)
      if (i === -1) return c
      const orientation = basis(c.rotation)
      return {
        ...c,
        position: add(newPos[i], delta),
        rotation: rotating
          ? euler([
              toWorld(axes, orientation[0]),
              toWorld(axes, orientation[1]),
              toWorld(axes, orientation[2]),
            ])
          : c.rotation,
      }
    }),
  }
}
