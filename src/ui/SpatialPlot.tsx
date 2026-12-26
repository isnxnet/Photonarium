import { ZoomIn, ZoomOut } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import type { Part } from '../lab/catalog'
import { clamp, mm, nm } from '../physics/math'
import { detectorGrid } from '../physics/measure'
import type { Trace } from '../physics/trace'
import { format, lab, powerText, useLab } from './common'
import { heatmapChart, heatmapLayout, spotBounds, spotChart, spotLayout } from './plots'

type Props = { det: Part; trace: Trace; chart: 'spot' | 'heatmap' }

/** Keep the raster and cursor independent. Moving the pointer never rebuilds
 * the detector or the optical trace. Coordinates use the export grid itself. */
export function SpatialPlot({ det, trace, chart }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const labelRef = useRef<HTMLOutputElement>(null)
  const pointRef = useRef<HTMLSpanElement>(null)
  const { mode, pinnedRay, project } = useLab()
  const fit = !!project.analysis.fitSpots
  const hint =
    chart === 'heatmap'
      ? 'Hover a cell or use the arrow keys. Home selects the brightest cell. Shift moves ten cells.'
      : 'Hover a spot or cycle through ray hits with the arrow keys. On the bench, click or press Enter to pin a ray. Escape clears it.'
  useLayoutEffect(() => {
    const canvas = canvasRef.current!,
      label = labelRef.current!,
      point = pointRef.current!
    const hits = trace.readings[det.id] ?? []
    const grid = chart === 'heatmap' ? detectorGrid(hits, det, trace.fields[det.id]) : null
    const bounds = spotBounds(det, hits, !grid && fit)
    const linked = !grid && mode !== 'Analysis'
    let width = 0,
      height = 0
    let index = linked && pinnedRay !== undefined ? hits.findIndex((h) => h.segment === pinnedRay) : -1
    let brightest = 0
    if (grid)
      for (let i = 1; i < grid.data.length; i++) if (grid.data[i] > grid.data[brightest]) brightest = i
    const hide = () => {
      label.hidden = true
      point.hidden = true
      if (linked) lab.bench?.inspectRay()
    }
    const show = (i: number, pin = false) => {
      if (i < 0 || i >= (grid?.data.length ?? hits.length) || width < 80 || height < 30) {
        index = -1
        hide()
        return
      }
      index = i
      let px, py, u, v, detail
      if (grid) {
        const { x, y, dw, dh } = heatmapLayout(width, height, grid)
        const cx = ((i % grid.cols) + 0.5) / grid.cols,
          cy = (Math.floor(i / grid.cols) + 0.5) / grid.rows
        px = x + cx * dw
        py = y + cy * dh
        u = (cx - 0.5) * grid.width
        v = (0.5 - cy) * grid.height
        const val = grid.data[i]
        const digits =
          val !== 0 && (val < 1e-4 || val >= 1e5) ? val.toExponential(3) : String(+val.toPrecision(5))
        detail = digits + ' ' + (grid.unit === 'relative' ? 'relative intensity' : grid.unit)
      } else {
        const { ox, oy, factor } = spotLayout(width, height, bounds)
        const h = hits[i]
        u = h.u
        v = h.v
        px = ox + factor * u
        py = oy - factor * v
        detail = format(h.wavelength / nm, 2) + ' nm  ·  ' + powerText(h.power)
      }
      label.textContent = 'U ' + format(u / mm, 3) + '   V ' + format(v / mm, 3) + ' mm\n' + detail
      label.hidden = false
      point.hidden = false
      point.style.left = px + 'px'
      point.style.top = py + 'px'
      const size = label.offsetWidth
      const layout = grid ? heatmapLayout(width, height, grid) : null
      const edge = layout ? layout.x : width / 2 - spotLayout(width, height, bounds).dx
      const left = edge > size + 32 ? edge - size - 28 : px + size + 15 < width ? px + 10 : px - 10 - size
      label.style.left = Math.max(0, left) + 'px'
      label.style.top = clamp(py - label.offsetHeight / 2, 0, Math.max(0, height - label.offsetHeight)) + 'px'
      if (linked) lab.bench?.inspectRay(hits[i].segment, pin)
    }
    const redraw = () => {
      width = canvas.clientWidth
      height = canvas.clientHeight
      if (grid) heatmapChart(canvas, grid, width, height, !det.params.width)
      else spotChart(canvas, hits, det, width, height, bounds)
      show(index)
    }
    const move = (e: MouseEvent) => {
      if (linked && pinnedRay !== undefined && e.type !== 'click') return
      const r = canvas.getBoundingClientRect(),
        px = e.clientX - r.left,
        py = e.clientY - r.top
      if (grid) {
        const { x, y, dw, dh } = heatmapLayout(width, height, grid)
        if (px < x || py < y || px >= x + dw || py >= y + dh) return show(-1)
        const id =
          Math.floor(((px - x) / dw) * grid.cols) + grid.cols * Math.floor(((py - y) / dh) * grid.rows)
        if (id !== index) show(id)
      } else {
        const { ox, oy, factor } = spotLayout(width, height, bounds)
        let best = 14 ** 2,
          nearest = -1
        for (let i = 0; i < hits.length; i++) {
          const h = hits[i]
          const d = (px - ox - h.u * factor) ** 2 + (py - oy + h.v * factor) ** 2
          if (d < best) {
            nearest = i
            best = d
          }
        }
        if (nearest !== index || e.type === 'click') show(nearest, e.type === 'click')
      }
    }
    const leave = () => {
      if (!linked || pinnedRay === undefined) show(-1)
    }
    const key = (e: KeyboardEvent) => {
      if (
        !['Home', 'End', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.key)
      )
        return
      e.preventDefault()
      e.stopPropagation()
      if (e.key === 'Escape') {
        if (linked) lab.bench?.clearProbe()
        show(-1)
        return
      }
      if (e.key === 'Home' || index < 0) return show(grid ? brightest : 0)
      if (e.key === 'End') return show((grid?.data.length ?? hits.length) - 1)
      if (e.key === 'Enter') return show(index, true)
      const step = (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 1)
      if (grid) {
        let row = Math.floor(index / grid.cols),
          column = index % grid.cols
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') column = clamp(column + step, 0, grid.cols - 1)
        else row = clamp(row + step, 0, grid.rows - 1)
        show(row * grid.cols + column)
      } else {
        const next = clamp(index + step, 0, hits.length - 1)
        if (next !== index) show(next, pinnedRay !== undefined)
      }
    }
    const observer = new ResizeObserver(redraw)
    observer.observe(canvas)
    canvas.addEventListener('mousemove', move)
    canvas.addEventListener('click', move)
    canvas.addEventListener('mouseleave', leave)
    canvas.addEventListener('blur', leave)
    canvas.addEventListener('keydown', key)
    return () => {
      observer.disconnect()
      canvas.removeEventListener('mousemove', move)
      canvas.removeEventListener('click', move)
      canvas.removeEventListener('mouseleave', leave)
      canvas.removeEventListener('blur', leave)
      canvas.removeEventListener('keydown', key)
      hide()
    }
  }, [chart, det, trace, mode, pinnedRay, fit])
  return (
    <>
      <canvas
        ref={canvasRef}
        className="plot-canvas"
        role="img"
        tabIndex={0}
        aria-label={chart + ' plot for ' + det.name}
        aria-description={hint}
        title={hint}
      />
      {chart === 'spot' && (
        <button
          type="button"
          className="plot-zoom outline"
          onClick={() => lab.analysis({ fitSpots: !fit })}
          aria-label={fit ? 'Show full detector' : 'Fit all spots'}
          title={fit ? 'Show full detector' : 'Fit all spots'}
        >
          {fit ? <ZoomOut size={14} /> : <ZoomIn size={14} />}
          <span>{fit ? 'Full detector' : 'Fit spots'}</span>
        </button>
      )}
      <span hidden ref={pointRef} className="detector-point" />
      <output hidden ref={labelRef} aria-label="Detector cursor" className="detector-cursor" />
    </>
  )
}
