import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Vec } from '../physics/math'

export function group(parent: T.Object3D, pos: Vec = [0, 0, 0]) {
  const g = new T.Group()
  g.position.set(...pos)
  parent.add(g)
  return g
}
export function solid(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  material: T.Material,
  pos: Vec = [0, 0, 0],
) {
  const mesh = new T.Mesh(geometry, material)
  mesh.position.set(...pos)
  mesh.castShadow = !material.transparent
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}
export const basic = (color: T.ColorRepresentation, opacity = 1) =>
  new T.MeshBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: opacity >= 1 })
export const metal = (color: T.ColorRepresentation, roughness = 0.33, metalness = 0.72) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
export function palette() {
  return {
    black: metal(0x16191f, 0.42, 0.58),
    graphite: metal(0x30343a, 0.32, 0.68),
    matte: metal(0x101116, 0.52, 0.24),
    steel: metal(0xb3b9c1, 0.26, 0.9),
    steelDark: metal(0x727b86, 0.32, 0.85),
    silver: metal(0xe6e9ee, 0.17, 0.92),
    rubber: metal(0x090b0f, 0.66, 0.04),
    gold: metal(0xd59849, 0.28, 0.74),
    orange: metal(0xfb692a, 0.33, 0.38),
    ceramic: metal(0xdde4f0, 0.53, 0.1),
    white: basic(0xf0f6ff),
    socket: basic(0x090b10),
  }
}
export type Metals = ReturnType<typeof palette>
export function box(p: T.Object3D, m: T.Material, pos: Vec, size: Vec, bevel = 0) {
  return solid(p, bevel ? new RoundedBoxGeometry(...size, 2, bevel) : new T.BoxGeometry(...size), m, pos)
}
export function cyl(
  p: T.Object3D,
  m: T.Material,
  pos: Vec,
  r: number,
  h: number,
  axis = 'z',
  sides = 48,
  r2 = r,
) {
  const o = solid(p, new T.CylinderGeometry(r, r2, h, sides), m, pos)
  if (axis === 'z') o.rotation.x = Math.PI / 2
  if (axis === 'x') o.rotation.z = -Math.PI / 2
  return o
}
export function band(p: T.Object3D, m: T.Material, pos: Vec, r: number, thickness: number, axis = 'z') {
  const o = solid(p, new T.TorusGeometry(r, thickness, 8, 64), m, pos)
  if (axis === 'x') o.rotation.y = Math.PI / 2
  if (axis === 'y') o.rotation.x = Math.PI / 2
  return o
}
export function ring(
  p: T.Object3D,
  m: T.Material,
  pos: Vec,
  inner: number,
  outer: number,
  h: number,
  axis = 'x',
) {
  const profile = [
    [inner, -h / 2],
    [inner, h / 2],
    [outer - 0.001, h / 2],
    [outer, h / 2 - 0.001],
    [outer, -h / 2 + 0.001],
    [outer - 0.001, -h / 2],
    [inner, -h / 2],
  ]
  const o = solid(
    p,
    new T.LatheGeometry(
      profile.reverse().map((v) => new T.Vector2(...v)),
      72,
    ),
    m,
    pos,
  )
  if (axis === 'x') o.rotation.z = -Math.PI / 2
  if (axis === 'z') o.rotation.x = Math.PI / 2
  return o
}
export function canvasMap(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  texture.userData.owned = true
  return texture
}
export function decal(
  parent: T.Object3D,
  map: T.Texture,
  pos: Vec,
  w: number,
  h: number,
  axis = 'z',
  opacity = 1,
) {
  const material = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    opacity,
    side: T.DoubleSide,
  })
  const o = solid(parent, new T.PlaneGeometry(w, h), material, pos)
  if (axis === 'x') o.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'ZXY')
  if (axis === 'y') o.rotation.x = Math.PI / 2
  o.renderOrder = 1
  return o
}
/** Dispose only resources allocated by this tree. Studio lighting is scene-owned. */
export function dispose(root: T.Object3D) {
  const resources = new Set<T.BufferGeometry | T.Material | T.Texture>()
  root.traverse((node) => {
    if (
      node instanceof T.Mesh ||
      node instanceof T.Line ||
      node instanceof T.Points ||
      node instanceof T.Sprite
    ) {
      if (!(node instanceof T.Sprite)) resources.add(node.geometry)
      for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
        resources.add(mat)
        if (mat.map?.userData?.owned) resources.add(mat.map)
      }
    }
  })
  resources.forEach((r) => r.dispose())
  root.removeFromParent()
}

function environment() {
  // Linear HDR light tent. Narrow strip lights produce the machined-metal highlights.
  const w = 256,
    h = 128,
    data = new Float32Array(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = (x / w - 0.5) * Math.PI * 2,
        b = (y / h - 0.5) * Math.PI
      const u = Math.cos(a) * Math.cos(b),
        v = Math.sin(b),
        z = Math.sin(a) * Math.cos(b)
      const panels =
        (Math.abs(u + 0.65) < 0.115 && z > 0.1 && v < 0.45 ? 3.4 : 0) +
        (Math.abs(v + 0.36) < 0.05 && u > 0 && z > -0.2 ? 4 : 0) +
        (Math.abs(v - 0.6) < 0.2 && z > 0.55 ? 3.2 : 0) +
        (Math.abs(u - 0.1) < 0.08 && v < 0 ? 1.7 : 0) +
        (Math.abs(z - 0.035) < 0.025 ? 1.2 : 0)
      const light = 0.055 + panels + 0.22 * Math.max(z, 0)
      data.set([light * (1 - 0.08 * z), light, light * (1 + 0.12 * z), 1], (x + y * w) * 4)
    }
  const t = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType)
  t.mapping = T.EquirectangularReflectionMapping
  t.needsUpdate = true
  return t
}
export function studio(scene: T.Scene, shadow = true) {
  scene.environment = environment()
  scene.environmentIntensity = 0.58
  const hemi = new T.HemisphereLight(0xf7faff, 0x7c859b, 0.4)
  hemi.position.set(0, 0, 1)
  const key = new T.DirectionalLight(0xfff6e9, 2.4)
  key.position.set(-0.6, -0.42, 1.42)
  key.castShadow = shadow
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { near: 0.1, far: 4, left: -0.86, right: 0.86, top: 0.86, bottom: -0.86 })
  key.shadow.normalBias = 0.0006
  key.shadow.bias = -0.00018
  key.shadow.radius = 3
  const rim = new T.DirectionalLight(0xc8dafd, 1.75)
  rim.position.set(0.42, 1.5, 0.8)
  scene.add(hemi, key, rim)
  return () => {
    key.shadow.dispose()
    scene.environment?.dispose()
  }
}
