import type { Part } from '../lab/catalog'
import { clamp, deg, mm, nm } from '../physics/math'
import {
  detectorGrid,
  extent,
  fieldProfile,
  profile,
  spectrum,
  type Grid,
  type Sample,
} from '../physics/measure'
import type { Reading, Trace } from '../physics/trace'
import type { Field } from '../physics/waves'
import { cssWave } from '../render/colors'

function nice(n: number) {
  const base = Math.pow(10, Math.floor(Math.log10(n || 1)))
  return ([1, 2, 2.5, 5, 10].find((v) => v * base >= n) ?? 10) * base
}
export function chartCanvas(canvas: HTMLCanvasElement, width?: number, height?: number) {
  const ctx = canvas.getContext('2d')!
  const w = width ?? canvas.clientWidth,
    h = height ?? canvas.clientHeight
  const scale = 2
  canvas.width = w * scale
  canvas.height = h * scale
  ctx.scale(scale, scale)
  ctx.fillStyle = '#151619'
  ctx.fillRect(0, 0, w, h)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.font = '10px "Geist Mono Variable",monospace'
  return { ctx, w, h }
}
const val = (n: number) =>
  Math.abs(n) >= 1e5 || (n !== 0 && Math.abs(n) < 0.001) ? n.toExponential(1) : String(+n.toFixed(3))
export function lineChart(
  canvas: HTMLCanvasElement,
  data: Sample[],
  options: {
    spectral?: boolean
    xUnit: string
    yUnit: string
    pointer?: number
    cursorIndex?: number
    autoScaleY?: boolean
    markers?: boolean
    compare?: Sample[]
    theory?: Sample[]
    showPeak?: boolean
    width?: number
    height?: number
  },
) {
  const { ctx, w, h } = chartCanvas(canvas, options.width, options.height)
  if (!data.length || w < 110 || h < 50) return
  const { spectral, xUnit, yUnit, pointer, compare = [], theory = [] } = options
  const all = [...data, ...compare, ...theory]
  let xMin = Infinity,
    xMax = -Infinity,
    yMin = Infinity,
    yMax = -Infinity
  for (const d of all) {
    xMin = Math.min(d.x, xMin)
    xMax = Math.max(d.x, xMax)
    yMin = Math.min(yMin, d.y)
    yMax = Math.max(yMax, d.y)
  }
  if (!options.autoScaleY || Math.abs(yMax - yMin) < 1e-7 * Math.max(1, Math.abs(yMax))) {
    yMin = Math.min(0, yMin)
    yMax = Math.max(0, yMax)
  }
  if (spectral) {
    xMin = Math.min(400, xMin)
    xMax = Math.max(720, xMax)
  }
  if (xMin === xMax) {
    xMin -= 1
    xMax += 1
  }
  const yStep = nice((yMax - yMin || 1) / (h < 150 ? 3 : 5))
  yMin = Math.floor(yMin / yStep) * yStep
  yMax = Math.ceil(yMax / yStep) * yStep
  if (yMin === yMax) yMax += yStep
  const left = Math.max(36, ctx.measureText(val(yMax)).width + 10, ctx.measureText(val(yMin)).width + 10)
  const top = 18,
    bottom = h - 25,
    right = w - Math.max(34, ctx.measureText(xUnit).width + 22)
  const xy = (v: number) => left + ((right - left) * (v - xMin)) / (xMax - xMin)
  const yy = (v: number) => bottom - ((v - yMin) / (yMax - yMin)) * (bottom - top)
  const xStep =
    spectral && xMin === 400 && xMax === 720
      ? w > 560
        ? 40
        : 80
      : nice((xMax - xMin) / Math.max(2, Math.floor((right - left) / 62)))
  function line(x1: number, y1: number, x2: number, y2: number, col: string) {
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.strokeStyle = col
    ctx.stroke()
  }
  const grid = '#2e3035',
    text = '#9398a3'
  ctx.fillStyle = text
  ctx.lineWidth = 0.8
  ctx.textAlign = 'right'
  for (let i = 0; i <= Math.round((yMax - yMin) / yStep); i++) {
    const y = yMin + yStep * i
    const pixel = yy(y)
    line(left, pixel, right, pixel, grid)
    ctx.fillText(val(y), left - 9, pixel + 3.5)
  }
  ctx.textAlign = 'left'
  ctx.fillText(yUnit, 3, 10)
  ctx.textAlign = 'center'
  for (let i = Math.ceil(xMin / xStep - 1e-10); i <= Math.floor(xMax / xStep + 1e-10); i++) {
    const x = xStep * i
    const pixel = xy(x)
    line(pixel, top, pixel, bottom, grid)
    ctx.fillText(val(x), pixel, h - 7)
  }
  ctx.textAlign = 'right'
  ctx.fillText(xUnit, w - 2, h - 7)
  const gradient = ctx.createLinearGradient(left, 0, right, 0)
  const area = ctx.createLinearGradient(left, 0, right, 0)
  for (let j = 0; j <= 48; j++) {
    const t = j / 48
    const col = spectral ? cssWave(xMin + (xMax - xMin) * t) : '#ff854c'
    gradient.addColorStop(t, col)
    area.addColorStop(t, col)
  }
  function path(points: Sample[]) {
    ctx.beginPath()
    points.forEach((p, i) =>
      i && !p.breakBefore ? ctx.lineTo(xy(p.x), yy(p.y)) : ctx.moveTo(xy(p.x), yy(p.y)),
    )
  }
  if (data.length > 3 && yMin <= 0 && yMax >= 0 && !data.some((p) => p.breakBefore)) {
    ctx.save()
    path(data)
    ctx.lineTo(xy(data.at(-1)!.x), yy(0))
    ctx.lineTo(xy(data[0].x), yy(0))
    ctx.closePath()
    ctx.clip()
    ctx.fillStyle = area
    ctx.globalAlpha = 0.34
    ctx.fillRect(left, 0, right - left, bottom)
    const fade = ctx.createLinearGradient(0, top, 0, bottom)
    fade.addColorStop(0, 'rgba(21,22,25,0.1)')
    fade.addColorStop(1, 'rgba(21,22,25,0.85)')
    ctx.globalAlpha = 1
    ctx.fillStyle = fade
    ctx.fillRect(left, 0, right - left, bottom)
    ctx.restore()
  }
  ctx.lineWidth = 1.9
  if (data.length <= 3 && spectral) {
    for (const p of data) line(xy(p.x), bottom, xy(p.x), yy(p.y), cssWave(p.x))
  } else {
    ctx.strokeStyle = gradient
    path(data)
    ctx.stroke()
    ctx.fillStyle = gradient
    data.forEach((p, i) => {
      if (!(
        (options.markers && data.length < 240) ||
        ((i === 0 || p.breakBefore) && (i === data.length - 1 || data[i + 1].breakBefore))
      ))
        return
      ctx.beginPath()
      ctx.arc(xy(p.x), yy(p.y), 2.3, 0, 2 * Math.PI)
      ctx.fill()
    })
  }
  for (const points of [compare, theory])
    if (points.length) {
      ctx.setLineDash(points === theory ? [4, 4] : [])
      ctx.strokeStyle = points === theory ? '#e3e7ec' : '#5fcbff'
      ctx.lineWidth = 1.5
      path(points)
      ctx.stroke()
    }
  ctx.setLineDash([])
  if (pointer == null && !options.showPeak) return
  const peak =
    options.cursorIndex !== undefined
      ? data[options.cursorIndex]
      : data.reduce((a, b) =>
          pointer == null
            ? a.y > b.y
              ? a
              : b
            : Math.abs(xy(a.x) - pointer) < Math.abs(xy(b.x) - pointer)
              ? a
              : b,
        )
  const px = xy(peak.x),
    py = yy(peak.y)
  const tooltip =
    (pointer == null && options.cursorIndex == null ? '' : val(peak.y) + ' ' + yUnit + '  ·  ') +
    val(peak.x) +
    ' ' +
    xUnit
  ctx.lineWidth = 1
  ctx.setLineDash([3, 3])
  line(px, py, px, bottom, '#ffffff88')
  ctx.setLineDash([])
  ctx.fillStyle = spectral ? cssWave(peak.x) : '#ff8249'
  ctx.beginPath()
  ctx.arc(px, py, 3.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.font = '500 10.5px "Geist Mono Variable",monospace'
  const tw = ctx.measureText(tooltip).width + 16
  const tx = clamp(px + tw / 2 + 10, tw / 2 + 3, w - tw / 2 - 3)
  const ty = clamp(py - 7, 13, bottom - 7)
  ctx.beginPath()
  ctx.roundRect(tx - tw / 2, ty - 10, tw, 20, 4)
  ctx.fillStyle = '#292b30'
  ctx.fill()
  ctx.strokeStyle = '#404248'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = '#e3e6ec'
  ctx.fillText(tooltip, tx, ty + 3.5)
  return peak
}
type SpotBounds = { a: number; b: number; centerU: number; centerV: number }
/** Fit every measured point with a margin, retaining an equal scale on
 * both axes. A small minimum field also covers an ideal point image. */
export function spotBounds(det: Part, hits: Reading[], fit = false): SpotBounds {
  const [width, height] = extent(det)
  if (!fit || !hits.length) return { a: width, b: height, centerU: 0, centerV: 0 }
  let u0 = Infinity,
    u1 = -Infinity,
    v0 = Infinity,
    v1 = -Infinity
  for (const { u, v } of hits) {
    u0 = Math.min(u0, u)
    u1 = Math.max(u1, u)
    v0 = Math.min(v0, v)
    v1 = Math.max(v1, v)
  }
  const span = Math.max(0.05 * mm, nice(1.16 * Math.max(u1 - u0, v1 - v0)))
  const a = Math.min(width, span),
    b = Math.min(height, span)
  const center = (lo: number, hi: number, bound: number, size: number) => {
    if (Math.max(Math.abs(lo), Math.abs(hi)) <= size * 0.47) return 0
    return clamp((Math.round((16 * (lo + hi)) / size) * size) / 32, (size - bound) / 2, (bound - size) / 2)
  }
  return { a, b, centerU: center(u0, u1, width, a), centerV: center(v0, v1, height, b) }
}
export function spotLayout(w: number, h: number, bounds: SpotBounds) {
  const { a, b, centerU, centerV } = bounds
  const factor = Math.max(0, Math.min((w - 82) / a, (h - 34) / b))
  const x = w / 2,
    y = h / 2 - 3,
    dx = (a * factor) / 2,
    dy = (b * factor) / 2
  return { x, y, dx, dy, a, b, factor, ox: x - centerU * factor, oy: y + centerV * factor }
}
export function spotChart(
  canvas: HTMLCanvasElement,
  hits: Reading[],
  det: Part,
  width?: number,
  height?: number,
  bounds = spotBounds(det, hits),
) {
  const { ctx, w, h } = chartCanvas(canvas, width, height)
  const { x, y, dx, dy, a, b, factor, ox, oy } = spotLayout(w, h, bounds)
  ctx.save()
  ctx.beginPath()
  ctx.rect(x - dx, y - dy, 2 * dx, 2 * dy)
  ctx.clip()
  if (!det.params.width) {
    ctx.beginPath()
    ctx.arc(ox, oy, (det.params.diameter * factor) / 2, 0, 2 * Math.PI)
    ctx.clip()
  }
  ctx.fillStyle = '#0d0e10'
  ctx.fillRect(x - dx, y - dy, 2 * dx, 2 * dy)
  ctx.strokeStyle = '#34363b'
  ctx.lineWidth = 1
  for (let j = -4; j <= 4; j++) {
    ctx.beginPath()
    ctx.moveTo(x + (j * dx) / 4, y - dy)
    ctx.lineTo(x + (j * dx) / 4, y + dy)
    ctx.moveTo(x - dx, y + (j * dy) / 4)
    ctx.lineTo(x + dx, y + (j * dy) / 4)
    ctx.stroke()
  }
  if (!det.params.width) {
    ctx.strokeStyle = '#50545b'
    ctx.beginPath()
    ctx.arc(ox, oy, (det.params.diameter * factor) / 2, 0, 2 * Math.PI)
    ctx.stroke()
  }
  ctx.restore()
  const [dw, dh] = extent(det)
  function scaleLabel(axis: string, size: number, center: number) {
    if (a === dw && b === dh) return axis + '  ·  ' + val(size / mm) + ' mm'
    const unit = size <= 0.001 && Math.abs(center) < 0.01 ? 1e-6 : mm
    const suffix = unit === mm ? ' mm' : ' µm'
    return axis + '  ' + val((center - size / 2) / unit) + ' … ' + val((center + size / 2) / unit) + suffix
  }
  ctx.fillStyle = '#a7aab1'
  ctx.textAlign = 'center'
  ctx.fillText(scaleLabel('U', a, bounds.centerU), x, y + dy + 15, w - 4)
  ctx.save()
  ctx.translate(x - dx - 10, y)
  ctx.rotate(-Math.PI / 2)
  ctx.fillText(scaleLabel('V', b, bounds.centerV), 0, 0, h - 8)
  ctx.restore()
  const mx = hits.reduce((s, p) => Math.max(s, p.power), 0)
  for (const hit of hits) {
    ctx.fillStyle = cssWave(hit.wavelength / nm)
    ctx.globalAlpha = 0.3 + 0.7 * Math.sqrt(hit.power / (mx || 1))
    ctx.beginPath()
    ctx.arc(ox + hit.u * factor, oy - hit.v * factor, h < 180 ? 1.5 : 2.4, 0, 2 * Math.PI)
    ctx.fill()
  }
}
export function plot(
  canvas: HTMLCanvasElement,
  chart: string,
  hits: Reading[],
  det: Part,
  pointer?: number,
  width?: number,
  height?: number,
  field?: Field,
  cursorIndex?: number,
  fitSpots = false,
) {
  if (chart === 'heatmap')
    return heatmapChart(canvas, detectorGrid(hits, det, field), width, height, !det.params.width)
  if (field)
    return lineChart(canvas, fieldProfile(field), { xUnit: 'mm', yUnit: 'I rel.', pointer, width, height })
  if (chart === 'spot') return spotChart(canvas, hits, det, width, height, spotBounds(det, hits, fitSpots))
  const spectral = chart === 'spectrum'
  return lineChart(canvas, spectral ? spectrum(hits) : profile(hits, det), {
    spectral,
    cursorIndex,
    xUnit: spectral ? 'nm' : 'mm',
    yUnit: 'µW',
    pointer,
    showPeak: true,
    width,
    height,
  })
}
export function logData(t: Trace) {
  return t.segments.map((s, index) => ({
    segment: index,
    parent: s.parent < 0 ? null : s.parent,
    source: s.source,
    sample: s.sample,
    branch: s.branch || 'primary',
    depth: s.depth,
    hit: s.target,
    event: s.event,
    face: s.face,
    wavelength_nm: s.wavelength / nm,
    power_mW: s.power * 1000,
    start_x_mm: s.start[0] / mm,
    start_y_mm: s.start[1] / mm,
    start_z_mm: s.start[2] / mm,
    x_mm: s.end[0] / mm,
    y_mm: s.end[1] / mm,
    z_mm: s.end[2] / mm,
    direction_x: s.direction[0],
    direction_y: s.direction[1],
    direction_z: s.direction[2],
    normal_x: s.normal?.[0] ?? null,
    normal_y: s.normal?.[1] ?? null,
    normal_z: s.normal?.[2] ?? null,
    incidence_deg: s.target ? s.incidence / deg : null,
    exit_deg: ['escaped', 'detected', 'absorbed'].includes(s.event) ? null : s.exitAngle / deg,
    geometric_path_mm: s.length / mm,
    optical_path_mm: s.opl / mm,
  }))
}

export function heatmapLayout(w: number, h: number, grid: Grid) {
  const scale = Math.max(0, Math.min((h - 30) / grid.height, (w - 120) / grid.width))
  const dw = scale * grid.width,
    dh = scale * grid.height,
    x = (w - dw) / 2 - 20,
    y = (h - dh) / 2 - 6
  return { x, y, dw, dh }
}
export function heatmapChart(
  canvas: HTMLCanvasElement,
  grid: Grid,
  width?: number,
  height?: number,
  disk = false,
) {
  const { ctx, w, h } = chartCanvas(canvas, width, height)
  const { cols, rows, data, maximum, unit } = grid
  const raster = document.createElement('canvas')
  raster.width = cols
  raster.height = rows
  const c = raster.getContext('2d')!,
    im = c.createImageData(cols, rows)
  const stops = [
    [10, 11, 16],
    [48, 26, 99],
    [143, 38, 124],
    [219, 68, 74],
    [255, 157, 47],
    [255, 246, 186],
  ]
  for (let i = 0; i < data.length; i++) {
    const v = Math.sqrt(data[i] / (maximum || 1)) * 5
    const a = Math.min(Math.floor(v), 4),
      k = v - a
    for (let j = 0; j < 3; j++) im.data[4 * i + j] = stops[a][j] + (stops[a + 1][j] - stops[a][j]) * k
    im.data[4 * i + 3] = 255
  }
  c.putImageData(im, 0, 0)
  const { x, y, dw, dh } = heatmapLayout(w, h, grid)
  if (!dw || !dh) return
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(raster, x, y, dw, dh)
  ctx.strokeStyle = '#363942'
  ctx.strokeRect(x, y, dw, dh)
  if (disk) {
    ctx.strokeStyle = '#727683'
    ctx.beginPath()
    ctx.arc(x + dw / 2, y + dh / 2, dw / 2, 0, Math.PI * 2)
    ctx.stroke()
  }
  const bar = ctx.createLinearGradient(0, y + dh, 0, y)
  stops.forEach((color, i) => bar.addColorStop(i / 5, 'rgb(' + color.join(',') + ')'))
  ctx.fillStyle = bar
  ctx.fillRect(x + dw + 12, y, 7, dh)
  ctx.fillStyle = '#b7bac4'
  ctx.fillText(val(maximum), x + dw + 23, y + 8)
  ctx.fillText('0', x + dw + 23, y + dh)
  ctx.fillText(unit, x + dw + 23, y + dh / 2 + 4)
  ctx.textAlign = 'center'
  ctx.fillText(val(grid.width / mm) + ' mm', x + dw / 2, y + dh + 14)
  ctx.save()
  ctx.translate(x - 9, y + dh / 2)
  ctx.rotate(-Math.PI / 2)
  ctx.fillText(val(grid.height / mm) + ' mm', 0, 0)
  ctx.restore()
}
