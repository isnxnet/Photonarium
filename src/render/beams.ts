import * as T from 'three'
import { catalog, type Part } from '../lab/catalog'
import type { Project } from '../lab/project'
import { beamAt, propagateQ } from '../physics/gaussian'
import { add, along, basis, dist, dot, nm, scale, type Vec } from '../physics/math'
import type { Segment, Trace } from '../physics/trace'
import { intensityAt, type Field } from '../physics/waves'
import { rgb } from './colors'
import { decal, group, solid } from './studio'

const color = (w: number) => rgb(w / nm).map((a) => a / 255) as Vec
const white: Vec = [0.89, 0.94, 1]
const middle = (a: Vec, b: Vec) => scale(add(a, b), 0.5)

class Beams {
  pos: number[] = []
  dirs: number[] = []
  col: number[] = []
  params: number[] = []
  trianglePos: number[] = []
  triangleColors: number[] = []
  triangleAlpha: number[] = []
  spots: number[] = []
  spotColors: number[] = []
  spotParams: number[] = []
  tube(start: Vec, end: Vec, c: Vec, power: number, width: number, style = 0) {
    for (const [t, side] of [
      [0, -1],
      [0, 1],
      [1, 1],
      [0, -1],
      [1, 1],
      [1, -1],
    ]) {
      this.pos.push(...(t ? end : start))
      this.dirs.push(end[0] - start[0], end[1] - start[1], end[2] - start[2])
      this.col.push(...c)
      this.params.push(side * width, power, side, style)
    }
  }
  strip(a: Segment, b: Segment, alpha: number) {
    for (const [s, which] of [
      [a, 0],
      [a, 1],
      [b, 1],
      [a, 0],
      [b, 1],
      [b, 0],
    ] as [Segment, number][]) {
      this.trianglePos.push(...(which ? s.end : s.start))
      this.triangleColors.push(...color(s.wavelength))
      this.triangleAlpha.push(alpha)
    }
  }
  spot(pos: Vec, c: Vec, size: number, power: number) {
    this.spots.push(...pos)
    this.spotColors.push(...c)
    this.spotParams.push(size, power)
  }
  build(parent: T.Group) {
    const attr = (values: number[], stride = 3) => new T.Float32BufferAttribute(values, stride)
    if (this.trianglePos.length) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', attr(this.trianglePos))
      g.setAttribute('tint', attr(this.triangleColors))
      g.setAttribute('opacity', attr(this.triangleAlpha, 1))
      const mat = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        forceSinglePass: true,
        vertexShader: `
          attribute vec3 tint;
          attribute float opacity;
          varying vec4 c;
          void main() {
            c=vec4(tint,opacity);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader: `varying vec4 c; void main(){gl_FragColor=c;}`,
      })
      solid(parent, g, mat).renderOrder = 4
    }
    if (this.pos.length) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', attr(this.pos))
      g.setAttribute('tint', attr(this.col))
      g.setAttribute('heading', attr(this.dirs))
      g.setAttribute('params', attr(this.params, 4))
      const mat = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        forceSinglePass: true,
        blending: T.AdditiveBlending,
        vertexShader: `
          attribute vec3 tint,heading;
          attribute vec4 params;
          varying vec4 c;
          varying float offset,kind;
          void main(){
            vec4 eye=modelViewMatrix*vec4(position,1.);
            vec3 side=cross(mat3(modelViewMatrix)*heading,isOrthographic?vec3(0.,0.,-1.):eye.xyz);
            eye.xyz+=side/max(1.e-8,length(side))*params.x;
            offset=params.z; kind=params.w;
            c=vec4(tint,params.y);
            gl_Position=projectionMatrix*eye;
          }`,
        fragmentShader: `
          varying vec4 c;
          varying float offset,kind;
          void main() {
            float x=abs(offset);
            float k=exp(-x*x*165.)*1.25+.44*exp(-x*x*22.)+.11*exp(-x*x*3.5);
            if(kind>.5) k=.76*exp(-x*x*7.);
            if(kind>1.5) k=exp(-x*x*4.);
            gl_FragColor=vec4(c.rgb*k,c.a);
          }`,
      })
      solid(parent, g, mat).renderOrder = 5
    }
    if (this.spots.length) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', attr(this.spots))
      g.setAttribute('tint', attr(this.spotColors))
      g.setAttribute('params', attr(this.spotParams, 2))
      const mat = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { resolution: { value: 800 } },
        vertexShader: `
          attribute vec3 tint;
          attribute vec2 params;
          uniform float resolution;
          varying vec4 c;
          void main(){
            vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
            gl_PointSize=clamp(resolution*projectionMatrix[1][1]*params.x*0.5/max(p.w,.1),2.,340.);
            c=vec4(tint,params.y);
            p.z-=.00005;
            gl_Position=p;
          }`,
        fragmentShader: `
          varying vec4 c;
          void main(){
            vec2 q=gl_PointCoord*2.-1.;
            float r=dot(q,q);
            float a=1.4*exp(-r*153.)+.62*exp(-r*38.)+.24*exp(-r*7.)+.07*exp(-r*3.);
            gl_FragColor=vec4(c.rgb*a,c.a);
          }`,
      })
      const points = new T.Points(g, mat)
      const size = new T.Vector2()
      points.onBeforeRender = (r) => {
        mat.uniforms.resolution.value = r.getDrawingBufferSize(size).y
      }
      points.renderOrder = 6
      parent.add(points)
    }
  }
}

/** The envelope follows the convex hull of the surviving samples in the
 * entrance pupil, preserving their correspondence through every optic. */
function outerRays(lines: Segment[], source: Part, t: Trace) {
  const [, y, z] = basis(source.rotation)
  const points = lines
    .map((ray) => {
      let initial = ray
      while (initial.parent >= 0) initial = t.segments[initial.parent]
      const v = source.kind === 'point' ? initial.direction : initial.start
      return { ray, u: dot(v, y), v: dot(v, z) }
    })
    .sort((a, b) => a.u - b.u || a.v - b.v)
  function half(list: typeof points) {
    const hull: typeof points = []
    for (const p of list) {
      while (hull.length >= 2) {
        const a = hull.at(-2)!,
          b = hull.at(-1)!
        if ((b.u - a.u) * (p.v - a.v) > (b.v - a.v) * (p.u - a.u)) break
        hull.pop()
      }
      hull.push(p)
    }
    return hull.slice(0, -1)
  }
  return [...half(points), ...half(points.reverse())].map((p) => p.ray)
}

/** Art-directed side visibility. No rendering calculation feeds back into tracing. */
export function lightPaths(project: Project, trace: Trace) {
  const parent = new T.Group()
  const { style, extensions } = project.settings
  for (const det of project.parts) {
    const f = trace.fields[det.id]
    if (!f || f.disk) continue
    const screen = group(parent, det.position)
    screen.rotation.set(...det.rotation, 'ZYX')
    const detail = f.resolution <= 881 || project.settings.quality === 'fast' ? 256 : 768
    const map = fieldTexture(
      f,
      detail,
      f.kind === 'circle' || f.model === 'Gaussian' ? Math.round((detail * 2) / 3) : 8,
    )
    for (const x of [-0.0001, 0.0192]) {
      const face = decal(screen, map, [x, 0, 0], f.width, f.height, 'x')
      face.renderOrder = 4
    }
  }
  if (style === 'off') return parent
  const beams = new Beams()
  const groups = new Map<string, Segment[]>()
  const parts = new Map(project.parts.map((c) => [c.id, c]))
  const single = style === 'rays'
  // Keep illustrative virtual continuations bounded even during dense ghost traces.
  let extensionCount = 0
  for (const seg of trace.segments) {
    const key = [seg.source, seg.depth, seg.branch, seg.target, seg.face, seg.event].join('/')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(seg)
    if (extensions && seg.parent >= 0 && !seg.branch && extensionCount < 128) {
      const last = trace.segments[seg.parent]
      const opt = parts.get(last.target)
      if (
        opt &&
        seg.target !== last.target &&
        (catalog[opt.kind].shape === 'lens' || catalog[opt.kind].shape === 'mirror')
      ) {
        extensionCount++
        for (let i = 0; i < 26; i++)
          beams.tube(
            along(seg.start, seg.direction, -i * 0.018),
            along(seg.start, seg.direction, -(i + 0.5) * 0.018),
            color(seg.wavelength),
            0.55,
            0.0013,
            1,
          )
      }
    }
  }
  const spill = new BoardGlow()
  for (const lines of groups.values()) {
    const first = lines[0],
      last = lines.at(-1)!,
      n = lines.length
    const source = parts.get(first.source)!
    const spectrum = source.kind === 'white' && n > 2
    const target = source.kind === 'target'
    const brightness = Math.min(
      1.35,
      (Math.max(
        0,
        lines.reduce((s, a) => s + a.power, 0),
      ) /
        0.005) **
        0.31,
    )
    const coincident = dist(first.end, last.end) < 0.009 && dist(first.start, last.start) < 0.009
    const full = style === 'beam'
    if (full && !project.settings.light && spill.count < 32 && !first.branch) {
      const count = spectrum && !coincident ? Math.min(n, 11) : 1
      for (let i = 0; i < count && spill.count < 32; i++) {
        const ray = lines[Math.floor(((n - 1) * (i + 0.5)) / count)]
        const tint = color(ray.wavelength)
        const rgb = spectrum && coincident ? white : tint
        spill.add(ray, rgb, brightness / Math.sqrt(count))
      }
    }
    const f = trace.fields[first.target],
      q = first.beamQ
    if (f || q) {
      const tint = color(first.wavelength),
        distance = dist(first.start, first.end)
      beams.tube(first.start, first.end, tint, q ? 0.63 : 0.32, single ? 0.002 : 0.012)
      if (q || f?.model === 'Fraunhofer') {
        const g = group(parent, first.start)
        g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...first.direction))
        const profile: T.Vector2[] = []
        for (let j = 0; j <= 32; j++) {
          const t = j / 32
          const r = q
            ? beamAt(propagateQ(q, t * distance), first.wavelength).radius
            : Math.min(f.width / 2, (f.wavelength * distance) / f.aperture) * t
          profile.push(new T.Vector2(r, t * distance))
        }
        const mat = new T.MeshBasicMaterial({
          color: new T.Color(...tint),
          transparent: true,
          opacity: 0.13,
          depthWrite: false,
          side: T.DoubleSide,
          blending: T.AdditiveBlending,
        })
        const mesh = solid(g, new T.LatheGeometry(profile, 24), mat)
        mesh.renderOrder = 4
        if (q && project.settings.wavefronts) {
          const rings: T.Vector3[] = []
          for (let i = 1; i < 12; i++) {
            const z = (distance * i) / 12
            const data = beamAt(propagateQ(q, z), first.wavelength)
            const r = Math.min(Math.max(0.011, 3 * data.radius), 0.25 * Math.abs(data.curvature))
            for (let j = 0; j < 32; j++)
              for (const k of [j, j + 1]) {
                const phase = (k * Math.PI) / 16
                rings.push(
                  new T.Vector3(r * Math.cos(phase), z - (r * r) / (2 * data.curvature), r * Math.sin(phase)),
                )
              }
            for (let j = -6; j < 6; j++)
              for (const k of [j, j + 1]) {
                const x = (r * k) / 6
                rings.push(new T.Vector3(x, z - (x * x) / (2 * data.curvature), 0))
              }
          }
          const helper = new T.LineSegments(
            new T.BufferGeometry().setFromPoints(rings),
            new T.LineBasicMaterial({
              color: new T.Color(...tint),
              opacity: 0.43,
              transparent: true,
              depthWrite: false,
            }),
          )
          helper.renderOrder = 6
          g.add(helper)
        }
      }
      continue
    }
    if (spectrum && coincident) {
      const a = middle(first.start, last.start),
        b = middle(first.end, last.end)
      beams.tube(a, b, white, brightness * 0.88, single ? 0.003 : 0.029, single ? 1 : 0)
      if (!single) {
        beams.spot(a, white, first.depth === 0 ? 0.145 : 0.072, brightness * 0.77)
        beams.spot(b, white, 0.069, brightness * 0.65)
      }
      continue
    }
    if (style === 'envelope' && n >= 4 && (source.kind === 'bundle' || source.kind === 'point')) {
      const rim = outerRays(lines, source, trace)
      rim.forEach((ray, i) => {
        beams.strip(ray, rim[(i + 1) % rim.length], brightness * 0.105)
        beams.tube(ray.start, ray.end, color(ray.wavelength), brightness * 0.49, 0.0021, 1)
      })
      continue
    }
    const ordered = spectrum || source.kind === 'directional' || source.kind === 'diverging'
    for (let i = 0; i < n; i++) {
      const s = lines[i],
        tint = color(s.wavelength),
        edge = i === 0 || i === n - 1
      const end = s.end
      if (i && ordered && !single && lines[i - 1].sample === s.sample - 1) {
        const a = lines[i - 1]
        if (dist(a.end, end) < 0.15) beams.strip(a, s, brightness * (spectrum ? (full ? 0.93 : 0.29) : 0.075))
      }
      if (target && full && i % 5 !== 0 && s.event !== 'detected') continue
      if (!edge && style === 'envelope' && ordered) continue
      if (spectrum && !single) {
        const previous = lines[i - 1] ?? lines[1]
        const spacing = Math.min(0.04, dist(previous.end, s.end))
        const intensity = Math.min(1.12, ((s.power * n) / 0.005) ** 0.25)
        beams.tube(s.start, end, tint, Math.min(0.15, spacing * 8) * intensity, 0.027, 2)
        if (i % Math.max(1, Math.round(n / 10)) === 0 || edge)
          beams.tube(s.start, end, tint, 0.28 * intensity, 0.004)
        if (s.event === 'detected') beams.spot(end, tint, 0.081, Math.min(0.7, spacing * 127) * intensity)
      } else {
        const intensity = brightness * (single ? 0.8 : target ? 0.13 : Math.min(1.15, 1.65 / n ** 0.58))
        if (!target || !full || i % 5 === 0)
          beams.tube(
            s.start,
            end,
            tint,
            intensity,
            single ? 0.0021 : n === 1 ? 0.026 : n > 30 ? 0.007 : 0.012,
            single ? 1 : 0,
          )
        if (!single) {
          if (s.depth === 0) beams.spot(s.start, tint, 0.086, Math.min(1, (intensity * 0.92) / Math.sqrt(n)))
          if (s.event !== 'escaped')
            beams.spot(
              end,
              tint,
              target ? 0.017 : s.event === 'detected' ? 0.068 : 0.04,
              target ? 0.17 : Math.min(1.2, (intensity * 1.15) / n ** 0.25),
            )
        }
      }
    }
  }
  spill.build(parent, project)
  beams.build(parent)
  return parent
}

/** One additive draw for all light falling on the board. World and local
 * coordinates are per vertex so the spectrum needs no per-ray materials. */
class BoardGlow {
  count = 0
  private pos: number[] = []
  private local: number[] = []
  private emission: number[] = []
  add({ start: a, end: b }: Segment, color: Vec, power: number) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1]
    const length = Math.hypot(dx, dy)
    const u = length ? dx / length : 1,
      v = length ? dy / length : 0
    const half = length / 2,
      margin = 0.14
    const cx = (a[0] + b[0]) / 2,
      cy = (a[1] + b[1]) / 2
    for (const [sx, sy] of [
      [-1, 1],
      [-1, -1],
      [1, 1],
      [-1, -1],
      [1, -1],
      [1, 1],
    ]) {
      const x = sx * (half + margin),
        y = sy * margin
      this.pos.push(cx + u * x - v * y, cy + v * x + u * y, 0.0001)
      this.local.push(x, y, half)
      this.emission.push(...color, power)
    }
    this.count++
  }
  build(parent: T.Group, project: Project) {
    if (!this.count) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('coordinates', new T.Float32BufferAttribute(this.local, 3))
    g.setAttribute('emission', new T.Float32BufferAttribute(this.emission, 4))
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: {
        board: { value: new T.Vector2(project.settings.boardWidth / 2, project.settings.boardDepth / 2) },
        pitch: { value: project.settings.pitch },
      },
      vertexShader: `
        attribute vec3 coordinates;
        attribute vec4 emission;
        varying vec2 worldXY;
        varying vec3 coord;
        varying vec4 glow;
        void main(){
          worldXY=position.xy;
          coord=coordinates;
          glow=emission;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 worldXY;
        varying vec3 coord;
        varying vec4 glow;
        uniform float pitch;
        uniform vec2 board;
        void main(){
          if(any(greaterThan(abs(worldXY),board))) discard;
          float d=length(vec2(max(abs(coord.x)-coord.z,0.),coord.y));
          float g=.11*exp(-d*d*210.)+.045*exp(-d*d*720.);
          float h=length(mod(worldXY+pitch*.5,pitch)/pitch-.5);
          float edge=smoothstep(.13,.22,h)*.92+.08;
          gl_FragColor=vec4(glow.rgb,g*edge*glow.a);
        }`,
    })
    parent.add(new T.Mesh(g, m))
  }
}

/** Detector display maps actual relative intensity through a 0.38 display gamma.
 * The numeric line profile is always linear. */
function fieldTexture(f: Field, w: number, h: number) {
  const data = new Uint8Array(w * h * 4)
  const tint = rgb(f.wavelength / nm)
  const radial = f.kind === 'circle' || f.model === 'Gaussian'
  // Circular symmetry lets us compute a one-dimensional tone table, including
  // the expensive Bessel evaluation, and apply it to the whole screen.
  const n = radial ? Math.max(2048, 8 * w) : w
  const palette = new Uint8ClampedArray(4 * n)
  const maxR = Math.hypot(f.width / 2 + Math.abs(f.u), f.height / 2 + Math.abs(f.v))
  for (let i = 0; i < n; i++) {
    const intensity = radial
      ? intensityAt(f, f.u + (maxR * i) / (n - 1), f.v)
      : f.profile[Math.round(((f.resolution - 1) * (i + 0.5)) / n)]
    const k = Math.pow(Math.max(0, intensity) / (f.model === 'Fresnel' ? Math.max(1, f.peak) : 1), 0.38)
    const glow = k ** 6 * 64
    for (let c = 0; c < 3; c++) palette[4 * i + c] = 7 + (tint[c] + 16) * k + glow
    palette[4 * i + 3] = 255
  }
  if (radial) {
    const table = new Uint32Array(palette.buffer),
      pixels = new Uint32Array(data.buffer)
    const scale = (n - 1) / maxR
    const xx = Float64Array.from({ length: w }, (_, j) => (((j + 0.5) / w - 0.5) * f.width - f.u) ** 2)
    for (let i = 0; i < h; i++) {
      // WebGL data textures store the bottom row (negative local V) first.
      const yy = (((i + 0.5) / h - 0.5) * f.height - f.v) ** 2
      for (let j = 0; j < w; j++) pixels[i * w + j] = table[Math.round(scale * Math.sqrt(xx[j] + yy))]
    }
  } else for (let i = 0; i < h; i++) data.set(palette, i * w * 4)
  const map = new T.DataTexture(data, w, h)
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.anisotropy = 4
  map.generateMipmaps = true
  map.userData.owned = true
  map.needsUpdate = true
  return map
}

/** Follow the exact segment ancestry of a measured ray. Finite diffraction
 * fields keep their normal rendering and are probed through profiles instead. */
export function rayHighlight(trace: Trace, index: number) {
  const parent = new T.Group(),
    beams = new Beams()
  let i = index
  while (i >= 0) {
    const seg = trace.segments[i],
      tint = color(seg.wavelength)
    beams.tube(seg.start, seg.end, tint, 1.12, 0.023)
    beams.spot(seg.end, tint, i === index ? 0.105 : 0.048, i === index ? 1.0 : 0.52)
    if (seg.parent < 0) beams.spot(seg.start, tint, 0.085, 0.86)
    i = seg.parent
  }
  beams.build(parent)
  return parent
}
