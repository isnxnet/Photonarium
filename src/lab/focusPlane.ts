import { along, basis, dist, EPS, type Vec } from '../physics/math'
import { focus, statistics } from '../physics/measure'
import { trace, type Trace } from '../physics/trace'
import { catalog, type Part } from './catalog'
import { detectorFor } from './measurement'
import type { Project } from './project'
import { constrain } from './transforms'

type Placement = { project: Project; detector: Part } | { error: string }

/** Work on a candidate bench only. A theoretical image plane can be virtual,
 * outside the breadboard, blocked by a different optic or clipped at the meter. */
export function placeAtFocus(p: Project, t: Trace, optic: Part): Placement {
  if (catalog[optic.kind].shape !== 'lens') return { error: 'Choose a focusing lens.' }
  const det = detectorFor(p.parts, p.analysis.detector)
  if (!det || !det.enabled) return { error: 'Select an active detector.' }
  if (det.locked || det.group) return { error: 'Unlock or ungroup the selected detector first.' }
  if (p.realism.enabled && (p.realism.tilt || p.realism.position))
    return { error: 'Set position and tilt uncertainty to zero before placing a detector at focus.' }
  const fit = focus(t, optic)
  if (!fit || fit.sense !== 'real') return { error: 'A detector needs a real focus in the forward ray path.' }
  if (t.energy.limited > t.emitted * 1e-6)
    return { error: 'Increase the tracing limits to resolve the beam first.' }
  const position = along(optic.position, basis(optic.rotation)[0], fit.x)
  if (dist(constrain(position, p), position) > EPS)
    return { error: 'The focal plane lies outside the bench. Enlarge the board or adjust the lens.' }
  const detector = { ...det, position, rotation: [...optic.rotation] as Vec }
  const project: Project = {
    ...p,
    parts: p.parts.map((c) => (c.id === det.id ? detector : c)),
    analysis: { ...p.analysis, detector: det.id, chart: 'spot', fitSpots: true },
  }
  const next = trace(project)
  const hits = next.readings[det.id] ?? []
  if (
    hits.length !== fit.count ||
    hits.some((h) => {
      const leg = next.segments[h.segment]
      return h.reference || leg.branch || next.segments[leg.parent]?.target !== optic.id
    })
  )
    return {
      error: 'The detector cannot receive the full direct bundle there. Check its size and the light path.',
    }
  const stats = statistics(hits)
  const rms = Math.hypot(stats.width, stats.height) / 4
  if (!(Math.hypot(stats.u - fit.u, stats.v - fit.v, rms - fit.rms) < EPS))
    return { error: 'The new plane changes the light path. Position the detector manually.' }
  return { project, detector }
}
