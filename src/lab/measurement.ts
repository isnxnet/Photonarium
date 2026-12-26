import { mm, nm } from '../physics/math'
import { longitudinal, pupilTransfer } from '../physics/quality'
import type { Trace } from '../physics/trace'
import { catalog, type Part } from './catalog'
import type { Project } from './project'

export function detectorList(parts: Part[]) {
  return parts.filter((c) => catalog[c.kind].model === 'detector')
}
export function detectorFor(parts: Part[], id: string) {
  const list = detectorList(parts)
  return list.find((c) => c.id === id) ?? list.find((c) => c.enabled) ?? list[0]
}
export function measurement(p: Project, t: Trace) {
  const det = detectorFor(p.parts, p.analysis.detector)
  const field = det ? t.fields[det.id] : undefined
  const hits = det ? (t.readings[det.id] ?? []) : []
  const unavailable = hits.some((h) => h.reference) && !field
  const quality = field ? null : longitudinal(t, p.materials)
  const transfer = field ? pupilTransfer(field) : null
  const tabs: Record<string, string> = {}
  if (det && !unavailable) {
    if (!field) tabs.spectrum = 'Spectrum'
    tabs.profile = field ? 'Relative intensity' : 'Beam profile'
    if (!field) tabs.spot = 'Spot diagram'
    tabs.heatmap = 'Heatmap'
  }
  if (quality) tabs.aberration = 'Aberration'
  if (transfer) tabs.mtf = 'Ideal MTF'
  tabs.log = 'Ray log'
  const chart = Object.hasOwn(tabs, p.analysis.chart)
    ? p.analysis.chart
    : field
      ? 'profile'
      : det
        ? 'spectrum'
        : quality
          ? 'aberration'
          : 'log'
  return { det, hits, field, unavailable, quality, transfer, tabs, chart }
}
export type Measurement = ReturnType<typeof measurement>
export function qualityPlot(m: Measurement, kind: string) {
  const q = m.quality,
    mtf = m.transfer
  if (kind === 'aberration' && q) {
    const points = q.points.map((p) => ({ x: p.pupil / mm, y: p.delta / mm }))
    return {
      points,
      xUnit: 'r (mm)',
      yUnit: 'ΔX (mm)',
      name: q.optic.name,
      note: 'Longitudinal spherical aberration. Each point shows the axial intercept minus the paraxial focus, plotted against entrance radius. Both distances use the optic’s local coordinates.',
      rows: q.points.map((p) => ({
        entrance_radius_mm: p.pupil / mm,
        axial_intercept_mm: p.intercept / mm,
        paraxial_focus_mm: q.paraxial / mm,
        longitudinal_aberration_mm: p.delta / mm,
        wavelength_nm: q.source.params.wavelength / nm,
      })),
    }
  }
  if (kind === 'mtf' && mtf) {
    return {
      points: mtf.points,
      xUnit: 'cyc/mm',
      yUnit: 'MTF',
      name: 'Ideal circular pupil',
      note: 'Incoherent, diffraction-limited reference from this circular aperture and propagation distance. The real optical transfer function equals its magnitude here. Detector cropping and sampling are excluded.',
      rows: mtf.points.map((p) => ({
        cycles_per_mm: p.x,
        modulation_transfer: p.y,
        otf_real: p.y,
        otf_imaginary: 0,
      })),
    }
  }
  return null
}
