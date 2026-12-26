import * as T from 'three'
import { catalog, reticle, type Part } from '../lab/catalog'
import { footprint, maskRadius } from '../physics/geometry'
import { basis, dist, nm, sub, toLocal, toWorld } from '../physics/math'
import { cssWave } from './colors'
import { cube, lens, mirror, prismOrSlab } from './glass'
import {
  band,
  basic,
  box,
  canvasMap,
  cyl,
  decal,
  group,
  metal,
  palette,
  ring,
  solid,
  type Metals,
} from './studio'

function capScrew(p: T.Object3D, m: Metals, x: number, y: number, z: number, size = 1) {
  cyl(p, m.matte, [x, y, z], 0.0059 * size, 0.0008, 'z', 24)
  cyl(p, m.steelDark, [x, y, z + 0.0004], 0.0047 * size, 0.001, 'z', 24)
  cyl(p, m.socket, [x, y, z + 0.001], 0.0026 * size, 0.0004, 'z', 6)
}
function contact(p: T.Object3D, w: number, h: number) {
  const tex = canvasMap(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 64)
    g.addColorStop(0, 'rgba(0,0,0,0.95)')
    g.addColorStop(0.35, 'rgba(0,0,0,0.67)')
    g.addColorStop(0.68, 'rgba(0,0,0,0.2)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  })
  const d = decal(p, tex, [0, 0, 0.00013], w, h)
  d.userData.unpickable = true
}
function post(p: T.Group, m: Metals, h: number) {
  contact(p, 0.19, 0.134)
  box(p, m.black, [0, 0, 0.008], [0.114, 0.071, 0.016], 0.006)
  box(p, m.graphite, [0, 0, 0.016], [0.109, 0.067, 0.005], 0.002)
  for (const s of [-1, 1]) {
    box(p, m.socket, [s * 0.039, 0, 0.0186], [0.016, 0.039, 0.001], 0.0004)
    capScrew(p, m, s * 0.039, 0, 0.019, 1.22)
  }
  const holderHeight = Math.max(h * 0.57, 0.028)
  cyl(p, m.steelDark, [0, 0, 0.021], 0.027, 0.005)
  cyl(p, m.matte, [0, 0, 0.026], 0.026, 0.007)
  cyl(p, m.graphite, [0, 0, holderHeight / 2 + 0.012], 0.019, holderHeight - 0.008)
  band(p, m.black, [0, 0, holderHeight + 0.006], 0.019, 0.0015)
  cyl(p, m.steelDark, [0, 0, holderHeight + 0.01], 0.021, 0.006)
  cyl(p, m.steel, [0, 0, (h + holderHeight) / 2 + 0.004], 0.011, Math.max(0.008, h - holderHeight))
  cyl(p, m.matte, [0, 0, h - 0.003], 0.0155, 0.009)
  cyl(p, m.steel, [0, -0.023, holderHeight - 0.002], 0.004, 0.015, 'y')
  cyl(p, m.black, [0, -0.033, holderHeight - 0.002], 0.009, 0.012, 'y', 14)
  cyl(p, m.steelDark, [0, -0.039, holderHeight - 0.002], 0.0057, 0.001, 'y')
}
function tickMap() {
  return canvasMap(1024, 1024, (ctx) => {
    ctx.translate(512, 512)
    ctx.strokeStyle = '#d2d7dc'
    ctx.fillStyle = '#eceff1'
    ctx.font = 'bold 21px sans-serif'
    ctx.textAlign = 'center'
    for (let a = 0; a < 360; a += 2) {
      ctx.beginPath()
      ctx.moveTo(0, -500)
      ctx.lineWidth = a % 10 === 0 ? 3 : 1.8
      ctx.lineTo(0, a % 10 === 0 ? -462 : -482)
      ctx.stroke()
      if (a % 30 === 0) ctx.fillText(String(a), 0, -439)
      ctx.rotate(Math.PI / 90)
    }
  })
}
function rotaryBase(parent: T.Group, m: Metals, r: number, height: number) {
  const h = Math.max(0.016, height)
  contact(parent, r * 3, r * 3)
  cyl(parent, m.matte, [0, 0, 0.006], r * 1.03, 0.012)
  cyl(parent, m.steelDark, [0, 0, 0.013], r * 1.015, 0.004)
  cyl(parent, m.graphite, [0, 0, (h - 0.002) / 2], r * 0.94, Math.max(0.008, h - 0.014))
  if (h > 0.043) {
    cyl(parent, m.black, [0, 0, h - 0.023], r * 1.005, 0.016)
    band(parent, m.steelDark, [0, 0, h - 0.029], r, 0.0018)
    cyl(parent, m.steel, [0, 0, h - 0.014], r * 0.99, 0.004)
  }
  cyl(parent, m.matte, [0, 0, h - 0.006], r, 0.011)
  cyl(parent, m.graphite, [0, 0, h - 0.001], r * 0.84, 0.002)
  decal(parent, tickMap(), [0, 0, h + 0.00018], r * 2, r * 2)
  for (let i = 0; i < 3; i++) {
    const theta = (i * 2 * Math.PI) / 3 + Math.PI / 2
    capScrew(parent, m, r * 0.73 * Math.cos(theta), r * 0.73 * Math.sin(theta), h, 0.92)
  }
  cyl(parent, m.steelDark, [0, -r - 0.004, h - 0.022], 0.005, 0.028, 'y')
  cyl(parent, m.black, [0, -r - 0.021, h - 0.022], 0.011, 0.014, 'y', 20)
  cyl(parent, m.steel, [0, -r - 0.028, h - 0.022], 0.006, 0.002, 'y')
}
function targetHead(parent: T.Group, c: Part, m: Metals) {
  const h = c.params.size
  box(parent, m.graphite, [-0.012, 0, 0], [0.022, h * 0.8 + 0.018, h + 0.036], 0.006)
  box(parent, m.black, [-0.005, 0, 0], [0.009, h * 0.8 + 0.01, h + 0.026], 0.003)
  const lit = basic(c.enabled ? cssWave(c.params.wavelength / nm) : 0x6e6e6e)
  for (const [x, y, z] of reticle(h)) {
    cyl(parent, lit, [x - 0.00005, y, z], h / 19, 0.0001, 'x', 20)
    cyl(parent, lit, [x - 0.0231, y, z], h / 19, 0.0004, 'x', 20)
  }
  return h / 2 + 0.014
}
function pointHead(parent: T.Group, c: Part, m: Metals, preview: boolean) {
  const p = c.params
  const color = cssWave(p.wavelength / nm)
  cyl(parent, m.black, [-0.051, 0, 0], 0.031, 0.065, 'x', 56)
  cyl(parent, m.steel, [-0.084, 0, 0], 0.029, 0.004, 'x')
  for (let i = 0; i < 5; i++) band(parent, m.steelDark, [-0.076 + i * 0.008, 0, 0], 0.031, 0.001, 'x')
  cyl(parent, m.graphite, [-0.042, 0, 0], 0.039, 0.03, 'x', 64, 0.029)
  ring(parent, m.gold, [-0.024, 0, 0], 0.021, 0.038, 0.006)
  cyl(parent, m.rubber, [-0.02, 0, 0], 0.031, 0.009, 'x')
  cyl(parent, m.silver, [-0.013, 0, 0], 0.021, 0.008, 'x')
  solid(parent, new T.SphereGeometry(0.011, 28, 16), basic(c.enabled ? color : 0x414141), [-0.01, 0, 0])
  solid(
    parent,
    new T.SphereGeometry(0.016, 32, 20),
    new T.MeshPhysicalMaterial({
      roughness: 0.14,
      metalness: 0.18,
      transparent: true,
      opacity: 0.34,
      color: 0xfff7e6,
      depthWrite: false,
    }),
    [-0.009, 0, 0],
  )
  if (preview)
    for (let i = -2; i <= 2; i++) {
      const z = i * 0.24
      const o = cyl(
        parent,
        basic(color, 0.88),
        [0.023 * Math.cos(z), 0.023 * Math.sin(z), 0],
        0.0009,
        0.047,
        'x',
      )
      o.rotation.z += z
    }
  return 0.031
}
function arrayHead(parent: T.Group, c: Part, m: Metals, preview: boolean) {
  const p = c.params,
    w = Math.max(0.065, p.diameter + 0.018),
    h = c.kind === 'bundle' ? w : 0.049
  box(parent, m.graphite, [-0.052, 0, 0], [0.098, w, h], 0.006)
  box(parent, m.steelDark, [-0.098, 0, 0], [0.006, w - 0.008, h - 0.008], 0.002)
  box(parent, m.black, [-0.009, 0, 0], [0.015, w + 0.003, h + 0.003], 0.003)
  box(parent, m.socket, [-0.001, 0, 0], [0.003, w - 0.008, h - 0.008], 0.001)
  for (let i = 0; i < 6; i++)
    box(parent, m.matte, [-0.088 + i * 0.008, 0, h / 2], [0.004, w * 0.78, 0.0016], 0.0007)
  for (const sign of [-1, 1]) box(parent, m.steelDark, [-0.071, (w / 2) * sign, 0], [0.053, 0.001, 0.008])
  const col = cssWave(p.wavelength / nm),
    r = p.diameter / 2
  const face = basic(c.enabled ? col : 0x242424, 0.85)
  if (c.kind === 'bundle') {
    cyl(parent, metal(0x163c34, 0.2, 0.4), [0.0016, 0, 0], r, 0.002, 'x')
    band(parent, m.steel, [0.0016, 0, 0], r, 0.002, 'x')
  }
  const n = c.kind === 'bundle' ? 7 : 5
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / (n - 1)
    const y = c.kind === 'bundle' ? (i === 0 ? 0 : Math.sin(a) * r * 0.78) : r * (i / 2 - 1)
    const z = c.kind === 'bundle' && i !== 0 ? Math.cos(a) * r * 0.78 : 0
    cyl(parent, face, [0.003, y, z], 0.0026, 0.001, 'x', 12)
    if (preview) cyl(parent, basic(col, 0.95), [0.035, y, z], 0.0011, 0.063, 'x', 12)
  }
  return h / 2
}
function emitter(parent: T.Group, c: Part, m: Metals, preview = false) {
  const white = c.kind === 'white',
    point = c.kind === 'point',
    multi = c.kind === 'multi'
  const p = c.params
  const d = Math.max(white ? 0.04 : 0.025, (p.diameter ?? 0) / 2 + 0.006)
  const body = group(parent)
  const sleeve = (start: number, end: number, r: number, mat: T.Material, n = 64) =>
    cyl(body, mat, [-(start + end) / 2, 0, 0], r, end - start, 'x', n)
  sleeve(0.005, 0.135, d * 0.86, m.black)
  sleeve(0.001, 0.008, d * 0.83, m.steelDark)
  sleeve(0.002, 0.004, d * 0.89, m.silver)
  sleeve(0.008, 0.027, d * 0.94, m.graphite)
  sleeve(0.023, 0.029, d, m.black)
  const trim = white ? m.orange : metal(cssWave((p.wavelength ?? 635 * nm) / nm), 0.32, 0.28)
  sleeve(0.031, 0.039, d * 0.99, trim)
  sleeve(0.036, 0.123, d, m.graphite)
  sleeve(0.042, 0.06, d * 1.015, m.black)
  sleeve(0.075, 0.091, d * 1.035, m.matte)
  sleeve(0.091, 0.094, d * 1.01, m.steelDark)
  sleeve(0.124, 0.137, d, m.matte)
  sleeve(0.13, 0.135, d * 1.012, m.graphite)
  sleeve(0.138, 0.146, d * 0.74, m.black)
  sleeve(0.146, 0.155, d * 0.34, m.steel)
  sleeve(0.155, 0.161, d * 0.27, m.black)
  for (let i = 0; i < 6; i++) sleeve(0.095 + i * 0.005, 0.098 + i * 0.005, d * 1.045, m.black)
  for (let i = 0; i < 3; i++) band(body, m.matte, [-0.012 - i * 0.004, 0, 0], d * 0.94, 0.00075, 'x')
  const core = point ? 0.004 : (p.diameter ?? (white ? 0.027 : 0.012)) / 2
  sleeve(0.0005, 0.002, d * 0.705, m.black)
  sleeve(0.00025, 0.001, d * 0.61, m.rubber)
  band(body, m.steelDark, [-0.0006, 0, 0], core + 0.0026, 0.0017, 'x')
  const output = basic(!c.enabled ? 0x18191c : white || multi ? 0xeaf4ff : cssWave(p.wavelength / nm))
  sleeve(0, 0.0005, core, output)
  if (!white && !multi) parent.userData.emissionColors = c.enabled ? [trim.color, output.color] : [trim.color]
  if (c.enabled && !white && !multi && !p.diameter) sleeve(-0.00012, 0, 0.003, m.white)
  const led = basic(c.enabled ? 0x7aff9a : 0x773529)
  box(body, m.black, [-0.067, 0, d - 0.0005], [0.022, 0.014, 0.004], 0.0015)
  box(body, led, [-0.067, 0, d + 0.0015], [0.01, 0.004, 0.001], 0.0005)
  const label = canvasMap(384, 192, (ctx) => {
    ctx.fillStyle = '#e2e5e9'
    ctx.font = 'bold 48px sans-serif'
    ctx.fillText(white ? 'WL  •  01' : multi ? 'RGB  •  03' : 'LASER', 16, 64)
    ctx.fillStyle = '#fc9532'
    ctx.fillRect(20, 84, 284, 7)
    ctx.fillStyle = '#c9cbd1'
    ctx.font = '28px monospace'
    ctx.fillText('PHOTONARIUM', 20, 139)
  })
  decal(body, label, [-0.056, -d * 1.014, 0], 0.034, 0.017, 'y')
  if (preview) {
    const colors = white ? ['#fff'] : multi ? ['#ff493b', '#34ff77', '#3686ff'] : [cssWave(p.wavelength / nm)]
    for (let i = 0; i < colors.length; i++) {
      const beam = basic(colors[i], 0.89)
      const offset = (i - (colors.length - 1) / 2) * 0.01
      cyl(body, beam, [0.024, offset, 0], multi ? 0.002 : 0.003, 0.048, 'x')
      cyl(body, basic(colors[i], 0.18), [0.024, offset, 0], multi ? 0.004 : 0.007, 0.048, 'x')
    }
  }
  return d
}

function opticalPlate(parent: T.Group, c: Part, m: Metals) {
  const p = c.params,
    isMask = catalog[c.kind].model === 'mask'
  const r = isMask ? maskRadius : p.diameter / 2
  ring(parent, m.graphite, [0, 0, 0], r, r + 0.008, 0.017)
  for (const sign of [-1, 1]) band(parent, m.steelDark, [sign * 0.008, 0, 0], r + 0.0012, 0.001, 'x')
  const tint =
    c.kind === 'filter'
      ? cssWave(p.wavelength / nm)
      : c.kind === 'polarizer'
        ? '#366698'
        : c.kind === 'half'
          ? '#d582b2'
          : '#8464c2'
  const mat = isMask
    ? m.matte
    : new T.MeshPhysicalMaterial({
        color: tint,
        metalness: 0.21,
        roughness: 0.23,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        side: T.DoubleSide,
      })
  const plane = solid(parent, new T.CircleGeometry(r, 72), mat)
  plane.rotation.y = Math.PI / 2
  plane.material.side = T.DoubleSide
  if (isMask) {
    const slits =
      c.kind === 'circle' ? 0 : c.kind === 'grating' ? Math.min(16, p.slits) : c.kind === 'double' ? 2 : 1
    if (slits) {
      const step = slits > 3 ? 0.052 / slits : 0.014
      const opening = clampWidth(p.slitWidth, step)
      for (let i = 0; i < slits; i++) {
        const y = (i - (slits - 1) / 2) * step
        box(parent, m.steelDark, [0, y, 0], [0.001, opening + 0.001, 0.059])
        box(parent, m.white, [0, y, 0], [0.0012, opening, 0.057])
      }
    } else {
      cyl(parent, m.white, [0, 0, 0], 0.009, 0.001, 'x')
      band(parent, m.steel, [0, 0, 0], 0.011, 0.001, 'x')
    }
  } else if (c.kind !== 'filter') {
    const g = group(parent)
    g.rotation.x = p.axis
    for (const sign of [-1, 1]) {
      box(g, m.orange, [0, sign * (r + 0.003), 0], [0.019, 0.009, 0.0025])
      box(g, basic(0xf0f5fa, 0.66), [0, sign * r * 0.71, 0], [0.0007, r * 0.42, 0.0009])
    }
    if (c.kind === 'quarter' || c.kind === 'half') {
      for (const sign of [-1, 1]) box(g, m.steelDark, [0, 0, sign * (r + 0.004)], [0.018, 0.002, 0.007])
    }
  }
  function clampWidth(s: number, d: number) {
    return Math.min(0.52 * d, 0.0016 + s * 17)
  }
}
function screen(parent: T.Group, c: Part, m: Metals) {
  const { width: w, height: h } = c.params
  const housingW = Math.max(0.105, w),
    housingH = Math.max(0.092, h)
  box(parent, m.black, [0.01, 0, 0], [0.018, housingW + 0.025, housingH + 0.025], 0.007)
  box(parent, m.steelDark, [0.005, 0, 0], [0.008, housingW + 0.019, housingH + 0.019], 0.003)
  box(parent, m.matte, [0.004, 0, 0], [0.007, housingW + 0.012, housingH + 0.012], 0.002)
  const map = canvasMap(1024, 768, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 200, 768)
    grad.addColorStop(0, '#767c86')
    grad.addColorStop(1, '#363b43')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 1024, 768)
    ctx.lineWidth = 2
    for (const vertical of [true, false]) {
      const extent = vertical ? 1024 : 768
      const pitch = (extent * 0.01) / (vertical ? w : h)
      for (let i = -Math.floor(extent / pitch / 2); i <= extent / pitch / 2; i++) {
        const a = extent / 2 + i * pitch
        ctx.strokeStyle = i === 0 ? '#bcc2d066' : '#c0c7d528'
        ctx.beginPath()
        if (vertical) {
          ctx.moveTo(a, 0)
          ctx.lineTo(a, 768)
        } else {
          ctx.moveTo(0, a)
          ctx.lineTo(1024, a)
        }
        ctx.stroke()
        ctx.strokeStyle = '#17212da6'
        ctx.lineWidth = 3
        const l = i % 5 ? 12 : 25
        ctx.beginPath()
        if (vertical) {
          ctx.moveTo(a, 0)
          ctx.lineTo(a, l)
          ctx.moveTo(a, 768)
          ctx.lineTo(a, 768 - l)
        } else {
          ctx.moveTo(0, a)
          ctx.lineTo(l, a)
          ctx.moveTo(1024, a)
          ctx.lineTo(1024 - l, a)
        }
        ctx.stroke()
        ctx.lineWidth = 2
      }
    }
  })
  const face = solid(parent, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, side: T.DoubleSide }))
  face.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'ZXY')
  const back = face.clone()
  back.position.x = 0.0191
  parent.add(back)
  for (const side of [-1, 1])
    for (const up of [-1, 1]) {
      cyl(
        parent,
        m.steel,
        [-0.001, side * (housingW / 2 + 0.006), up * (housingH / 2 + 0.006)],
        0.0022,
        0.001,
        'x',
      )
    }
}
function powerProbe(parent: T.Group, c: Part, m: Metals) {
  const r = c.params.diameter / 2
  cyl(parent, m.graphite, [0.019, 0, 0], r + 0.014, 0.038, 'x')
  cyl(parent, m.black, [0.034, 0, 0], r + 0.016, 0.007, 'x')
  ring(parent, m.steel, [0, 0, 0], r + 0.001, r + 0.012, 0.004)
  cyl(parent, metal(0x142e50, 0.15, 0.7), [0.0005, 0, 0], r, 0.001, 'x')
  band(parent, m.gold, [0, 0, 0], r, 0.001, 'x')
}

export type Assembly = { root: T.Group; head: T.Group; mount: T.Group; marker: T.Group; key: string }
type SharedPost = { offset: number; secondary: boolean }
/** Two close, coaxial circular lenses in one group can share a foot and saddle.
 * Editing either optic independently restores its own post if alignment changes. */
export function sharedPosts(parts: Part[]) {
  const groups = new Map<string, Part[]>(),
    posts = new Map<string, SharedPost>()
  for (const c of parts)
    if (c.group) {
      if (!groups.has(c.group)) groups.set(c.group, [])
      groups.get(c.group)!.push(c)
    }
  for (const pair of groups.values()) {
    if (
      pair.length !== 2 ||
      pair.some((c) => !c.enabled || catalog[c.kind].shape !== 'lens' || c.kind === 'cylindrical')
    )
      continue
    const [a, b] = pair,
      axes = basis(a.rotation)
    if (a.params.diameter !== b.params.diameter || dist(axes[0], basis(b.rotation)[0]) > 1e-8) continue
    const [x, y, z] = toLocal(axes, sub(b.position, a.position))
    if (Math.hypot(y, z) > 1e-8 || Math.abs(x) < 0.012 || Math.abs(x) > 0.09) continue
    const offset = Math.round(x * 5e9) / 1e10
    posts.set(a.id, { offset, secondary: false })
    posts.set(b.id, { offset: -offset, secondary: true })
  }
  return posts
}
export function hardwareKey(c: Part, rail = 0, shared?: SharedPost) {
  // Only parameters that change a mesh, decal or illuminated face belong here.
  const p = c.params
  const dynamic = c.kind === 'laser' || c.kind === 'gaussian' || c.kind === 'diverging'
  return [
    c.kind,
    c.enabled,
    c.position[2],
    c.rotation[0],
    c.rotation[1],
    rail,
    shared?.offset,
    shared?.secondary,
    p.diameter,
    p.width,
    p.height,
    p.thickness,
    p.apex,
    p.radius,
    p.radius2,
    p.size,
    p.opening,
    p.axis,
    dynamic ? 0 : p.wavelength,
    p.wave2,
    p.wave3,
    p.slits,
    p.slitWidth,
    p.aperture,
    p.spacing,
    c.material,
  ].join(',')
}
export function pose(model: Assembly, c: Part) {
  model.root.position.set(c.position[0], c.position[1], 0)
  model.root.rotation.z = c.rotation[2]
  model.head.position.z = c.position[2]
  const colors = model.head.userData.emissionColors as T.Color[] | undefined
  if (colors) for (const color of colors) color.set(cssWave(c.params.wavelength / nm))
  model.head.rotation.set(c.rotation[0], c.rotation[1], 0, 'ZYX')
}
export function assemble(c: Part, preview = false, rail = 0, shared?: SharedPost): Assembly {
  const root = new T.Group()
  const head = group(root),
    mount = group(root),
    marker = group(root)
  const model = { root, head, mount, marker, key: hardwareKey(c, rail, shared) }
  const m = palette(),
    p = c.params,
    spec = catalog[c.kind]
  root.userData.part = c.id
  let bottom = (p.diameter ?? 0.08) / 2 + 0.006,
    offset = 0
  let baseRadius = 0.068
  const prism = spec.shape === 'prism' || spec.shape === 'slab' || spec.shape === 'cube'
  switch (spec.shape) {
    case 'emitter':
      if (c.kind === 'target') {
        bottom = targetHead(head, c, m)
        offset = -0.012
      } else if (c.kind === 'point') {
        bottom = pointHead(head, c, m, preview)
        offset = -0.048
      } else if (c.kind === 'bundle' || c.kind === 'directional') {
        bottom = arrayHead(head, c, m, preview)
        offset = -0.052
      } else {
        bottom = emitter(head, c, m, preview)
        offset = -0.083
      }
      break
    case 'lens':
      lens(head, c, m, preview)
      break
    case 'mirror':
      mirror(head, c, m, preview)
      break
    case 'screen':
      screen(head, c, m)
      offset = 0.009
      bottom = Math.max(0.092, p.height) / 2 + 0.006
      break
    case 'disc':
      powerProbe(head, c, m)
      offset = 0.016
      bottom = p.diameter / 2 + 0.012
      break
    case 'cube':
      cube(head, c)
      bottom = p.diameter / 2
      baseRadius = p.diameter * 0.82
      break
    case 'plate':
    case 'mask':
      opticalPlate(head, c, m)
      bottom = (p.diameter ?? 0.09) / 2 + 0.007
      break
    case 'iris':
      ring(head, m.black, [0, 0, 0], Math.max(0.00001, p.opening / 2), 0.05, 0.006)
      ring(head, m.graphite, [0, 0, 0], 0.039, 0.054, 0.018)
      band(head, m.steel, [-0.009, 0, 0], 0.042, 0.001, 'x')
      bottom = 0.054
      break
    case 'prism':
    case 'slab':
      prismOrSlab(head, c)
      baseRadius = Math.max(...footprint(c).map((v) => Math.hypot(v[0], v[1]))) * 1.09
      bottom = p.height / 2
      break
  }
  pose(model, c)
  if (!preview) {
    const shift = toWorld(basis([c.rotation[0], c.rotation[1], 0]), [shared?.offset ?? offset, 0, 0])
    mount.position.set(shift[0], shift[1], rail)
    const h = c.position[2] - bottom + shift[2] - rail
    if (shared?.secondary) mount.visible = false
    else if (prism) rotaryBase(mount, m, baseRadius, h)
    else if (
      ['mirror', 'lens', 'plate', 'iris', 'mask'].includes(spec.shape) &&
      Math.abs(Math.sin(c.rotation[1])) > 0.01 &&
      c.kind !== 'cylindrical'
    ) {
      // Side pivots sit on the Y axis so the optic can tilt without lifting
      // off its post or placing a rod through the clear aperture.
      const span = 2 * Math.abs(shared?.offset ?? 0)
      const support = Math.max(0.035, h - 0.015 - span * 0.5 * Math.abs(Math.sin(c.rotation[1]))),
        pivot = c.position[2] + shift[2] - rail
      post(mount, m, support)
      const r = bottom + 0.007
      if (shared) {
        const yoke = group(mount)
        yoke.rotation.y = c.rotation[1]
        yoke.position.z = pivot
        for (const sign of [-1, 1])
          box(yoke, m.steelDark, [0, sign * (r - 0.005), 0], [span + 0.012, 0.008, 0.012], 0.002)
      }
      box(mount, m.graphite, [0, 0, support], [0.025, 2 * r + 0.008, 0.01], 0.002)
      for (const sign of [-1, 1]) {
        box(
          mount,
          m.graphite,
          [0, sign * r, (support + pivot) / 2],
          [0.023, 0.009, Math.max(0.004, pivot - support)],
          0.002,
        )
        cyl(mount, m.steelDark, [0, sign * r, pivot], 0.0115, 0.01, 'y')
        cyl(mount, m.steel, [0, sign * (r - 0.004), pivot], 0.006, 0.014, 'y')
        cyl(mount, m.black, [0, sign * (r + 0.007), pivot], 0.008, 0.006, 'y', 18)
        cyl(mount, m.steel, [0, sign * (r + 0.0102), pivot], 0.003, 0.0005, 'y', 6)
      }
    } else if (shared) {
      const r = Math.abs(shared.offset)
      post(mount, m, Math.max(0.035, h - 0.007))
      box(mount, m.graphite, [0, 0, h - 0.004], [r * 2 + 0.024, 0.032, 0.009], 0.002)
      for (const sign of [-1, 1])
        box(mount, m.steelDark, [sign * r, 0, h + 0.001], [0.012, 0.02, 0.006], 0.001)
    } else post(mount, m, Math.max(0.035, h))
    marker.position.copy(mount.position)
    marker.position.z = 0.0012 + rail
    marker.userData.unpickable = true
    const r = baseRadius + 0.009
    const rim = basic(0xff8044, 0.95)
    const highlight = solid(marker, new T.RingGeometry(r, r + 0.0026, 96), rim)
    highlight.renderOrder = 3
    for (let i = 0; i < 4; i++) {
      const tick = group(marker)
      tick.rotation.z = (i * Math.PI) / 2
      box(tick, rim, [r + 0.006, 0, 0], [0.01, 0.0022, 0.001])
    }
    marker.visible = false
    if (!c.enabled)
      root.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.material.transparent = true
          o.material.opacity = 0.27
          o.castShadow = false
        }
      })
  }
  return model
}
