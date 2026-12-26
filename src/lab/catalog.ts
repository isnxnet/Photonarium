import { along, basis, clamp, deg, mm, nm, um, type Vec } from '../physics/math'

export type Part = {
  id: string
  name: string
  kind: string
  position: Vec
  rotation: Vec
  params: Record<string, number>
  material: string
  enabled: boolean
  locked: boolean
  group?: string
}
export type Field = {
  key: string
  title: string
  unit: string
  factor: number
  initial: number
  min: number
  max: number
  step: number
  slider?: boolean
}
export type Model =
  | 'source'
  | 'dielectric'
  | 'mirror'
  | 'splitter'
  | 'ideal'
  | 'stop'
  | 'detector'
  | 'mask'
  | 'jones'
  | 'filter'
export type Shape =
  'emitter' | 'lens' | 'mirror' | 'prism' | 'slab' | 'screen' | 'disc' | 'iris' | 'cube' | 'plate' | 'mask'
export const categories = [
  'Light sources',
  'Lenses',
  'Mirrors & splitters',
  'Prisms & glass',
  'Apertures',
  'Polarization & filters',
  'Detectors',
] as const
export type Category = (typeof categories)[number]
export type Spec = {
  kind: string
  name: string
  short: string
  category: Category
  model: Model
  shape: Shape
  fields: Field[]
  description: string
  material?: string
  axis?: 'spherical' | 'cylindrical'
  signs?: [number, number]
}
export const catalog: Record<string, Spec> = {}
export function register(spec: Spec) {
  if (Object.hasOwn(catalog, spec.kind)) throw Error('Duplicate optical component')
  catalog[spec.kind] = spec
}
const units: Record<string, number> = { mm: mm, µm: um, nm: nm, mW: 0.001, '°': deg, '%': 0.01, '': 1 }
export const field = (
  key: string,
  title: string,
  unit: string,
  initial: number,
  min: number,
  max: number,
  step = 1,
  slider = false,
): Field => ({ key, title, unit, initial, min, max, step, slider, factor: units[unit] })
const diameter = (d: number, max = 250) => field('diameter', 'Diameter', 'mm', d, 2, max, 1)
const power = field('power', 'Optical power', 'mW', 5, 0.01, 1000, 0.1)
const wavelength = field('wavelength', 'Wavelength', 'nm', 532, 390, 760, 1, true)
const rays = (n: number) => field('samples', 'Ray count', '', n, 1, 401, 1)
const divergence = field('divergence', 'Half-angle', '°', 8, 0, 85, 0.1, true)
function source(kind: string, name: string, short: string, fields: Field[], description: string) {
  register({
    kind,
    name,
    short,
    category: 'Light sources',
    shape: 'emitter',
    model: 'source',
    fields: [...fields, power],
    description,
  })
}
const polarization = field('polarization', 'Polarization', '°', 0, 0, 180, 1, true)
source(
  'laser',
  'Laser',
  'Laser',
  [{ ...wavelength, initial: 635 }, polarization],
  'Single monochromatic ray along the local X axis.',
)
source(
  'white',
  'White light',
  'White light',
  [
    field('minWave', 'From', 'nm', 400, 390, 750, 1),
    field('maxWave', 'To', 'nm', 720, 400, 760, 1),
    { ...rays(161), min: 2, title: 'Spectral samples' },
  ],
  'Collimated synthetic white LED. A blue pump and a broad phosphor band share the total power.',
)
source(
  'bundle',
  'Collimated bundle',
  'Ray bundle',
  [wavelength, diameter(48), rays(17)],
  'Parallel rays distributed across a circular pupil.',
)
source(
  'point',
  'Point source',
  'Point source',
  [{ ...wavelength, initial: 589 }, divergence, rays(61)],
  'A point emitting into a circular cone of directions.',
)
source(
  'diverging',
  'Diverging fan',
  'Ray fan',
  [{ ...wavelength, initial: 468 }, divergence, rays(13)],
  'Equiangular fan in the local XY plane.',
)
source(
  'directional',
  'Directional light',
  'Directional',
  [wavelength, diameter(58), rays(9)],
  'Parallel sheet of light across the local Y axis.',
)
source(
  'multi',
  'Three-line source',
  'Multi-line',
  [
    { ...wavelength, title: 'Line 1', initial: 450 },
    { ...wavelength, title: 'Line 2', key: 'wave2', initial: 532 },
    { ...wavelength, title: 'Line 3', key: 'wave3', initial: 650 },
  ],
  'Three monochromatic lines of equal power.',
)

source(
  'gaussian',
  'Gaussian beam',
  'Gaussian',
  [wavelength, field('waist', 'Waist radius', 'µm', 90, 15, 15000, 1), polarization],
  'A circular TEM₀₀ beam with its waist at the emitter face. Use centered ideal lenses, plane fold mirrors and normal filters or polarization plates. Keep 3 radii clear and aim the axis at a normal detector.',
)

source(
  'target',
  'Illuminated target',
  'Test target',
  [
    { ...wavelength, initial: 575 },
    field('size', 'Target height', 'mm', 80, 10, 140),
    { ...divergence, initial: 2.4, max: 15 },
    { ...rays(13), title: 'Rays per point', max: 101 },
  ],
  'An asymmetric pattern of incoherent object points. Each emits into a cone along +X.',
)
/** A known non-centrosymmetric calibration pattern in local YZ. */
export function reticle(height: number): Vec[] {
  const a = height / 6
  return [
    [0, 0],
    [0, 1],
    [0, 2],
    [0, 3],
    [0, 4],
    [0, 5],
    [0, 6],
    [1, 6],
    [2, 6],
    [3, 6],
    [4, 6],
    [1, 3],
    [2, 3],
    [3, 3],
  ].map(([y, z]) => [0, (y - 2) * a, (z - 3) * a])
}
const thickness = (t: number) => field('thickness', 'Thickness', 'mm', t, 1, 180, 0.5)
const radius = (r: number) => field('radius', 'Radius', 'mm', r, 6, 2500, 1, true)
function lens(kind: string, name: string, short: string, signs: [number, number], t: number, r: number) {
  register({
    kind,
    name,
    short,
    category: 'Lenses',
    shape: 'lens',
    model: 'dielectric',
    signs,
    material: 'bk7',
    axis: kind === 'cylindrical' ? 'cylindrical' : 'spherical',
    description:
      kind === 'cylindrical'
        ? 'Refracts in one meridian with a vertical cylinder axis.'
        : 'Thick refracting lens. The effective focal length follows from the geometry and glass.',
    fields: [
      diameter(76),
      { ...thickness(t), title: 'Center thickness' },
      radius(r),
      ...(kind === 'meniscus' ? [field('radius2', 'Back radius', 'mm', 220, 6, 2500)] : []),
    ],
  })
}
lens('convex', 'Biconvex lens', 'Biconvex', [1, -1], 22, 160)
lens('concave', 'Biconcave lens', 'Biconcave', [-1, 1], 8, 160)
lens('planoConvex', 'Plano-convex lens', 'Plano-convex', [0, -1], 16, 110)
lens('planoConcave', 'Plano-concave lens', 'Plano-concave', [0, 1], 8, 110)
lens('meniscus', 'Meniscus lens', 'Meniscus', [1, 1], 15, 108)
lens('cylindrical', 'Cylindrical lens', 'Cylindrical', [1, 0], 18, 120)
register({
  kind: 'ideal',
  name: 'Ideal thin lens',
  short: 'Thin lens',
  category: 'Lenses',
  shape: 'lens',
  model: 'ideal',
  fields: [diameter(82), field('focal', 'Focal length', 'mm', 150, -2000, 2000, 1)],
  description: 'Paraxial slope change at a single plane. Negative focal lengths diverge.',
})
const reflectivity = (r: number) => field('reflectivity', 'Reflectance', '%', r, 0, 100, 1, true)
function mirror(kind: string, name: string, short: string, curvature = 0, split = false) {
  register({
    kind,
    name,
    short,
    category: 'Mirrors & splitters',
    shape: kind === 'cube' ? 'cube' : 'mirror',
    model: split ? 'splitter' : 'mirror',
    signs: [curvature, 0],
    fields: [diameter(82), ...(curvature ? [radius(400)] : []), reflectivity(split ? 50 : 100)],
    description: split
      ? 'Ideal, zero-thickness splitting plane. Unreflected power is transmitted.'
      : 'Two-sided reflecting surface. Unreflected power is absorbed.',
  })
}
mirror('mirror', 'Plane mirror', 'Plane mirror')
mirror('concaveMirror', 'Concave mirror', 'Concave mirror', -1)
mirror('convexMirror', 'Convex mirror', 'Convex mirror', 1)
mirror('splitter', 'Beam splitter', 'Beam splitter', 0, true)
mirror('cube', 'Beam-splitting cube', 'Splitter cube', 0, true)
mirror('partial', 'Partial mirror', 'Partial mirror', 0, true)
register({
  kind: 'stageMirror',
  name: 'Translation mirror',
  short: 'Stage mirror',
  category: 'Mirrors & splitters',
  shape: 'mirror',
  model: 'mirror',
  fields: [field('travel', 'Axial travel', 'nm', 0, -2000, 2000, 1, true), diameter(82), reflectivity(100)],
  description:
    'An ideal plane mirror with a fine axial translation stage. Positive travel adds to the local X coordinate.',
})
const width = (w: number) => field('width', 'Width', 'mm', w, 5, 550, 1)
const height = (h: number) => field('height', 'Height', 'mm', h, 5, 400, 1)
function glass(kind: string, name: string, short: string, prism: boolean, t = 60) {
  register({
    kind,
    name,
    short,
    category: 'Prisms & glass',
    shape: prism ? 'prism' : 'slab',
    model: 'dielectric',
    material: kind === 'prism' ? 'sf11' : 'bk7',
    fields: prism
      ? [
          field('apex', 'Apex angle', '°', kind === 'prism' ? 60 : 90, 20, 140, 0.1, true),
          { ...width(150), title: 'Base width' },
          height(116),
        ]
      : [width(140), height(95), thickness(t)],
    description: prism
      ? 'A finite triangular prism. The index varies with wavelength.'
      : 'A rectangular refracting solid with six finite faces.',
  })
}
glass('prism', 'Triangular prism', 'Prism', true)
glass('rightPrism', 'Right-angle prism', 'Right-angle', true)
glass('block', 'Glass block', 'Glass block', false)
glass('window', 'Optical window', 'Window', false, 8)
glass('medium', 'Refractive medium', 'Medium', false, 120)
register({
  kind: 'iris',
  name: 'Iris diaphragm',
  short: 'Iris',
  category: 'Apertures',
  shape: 'iris',
  model: 'stop',
  fields: [field('opening', 'Opening', 'mm', 20, 0, 74, 0.1, true)],
  description: 'Absorbing disc with a circular opening.',
})
const slitWidth = field('slitWidth', 'Slit width', 'µm', 16, 1, 1000, 1, true)
const spacing = field('spacing', 'Period', 'µm', 80, 2, 2000, 1)
function mask(kind: string, name: string, short: string, fields: Field[], description: string) {
  register({ kind, name, short, category: 'Apertures', shape: 'mask', model: 'mask', fields, description })
}
mask(
  'single',
  'Single slit',
  'Single slit',
  [slitWidth],
  'Uniformly illuminated long slit. The mechanical plate is drawn with enlarged openings for visibility.',
)
mask(
  'double',
  'Double slit',
  'Double slit',
  [{ ...slitWidth, initial: 9 }, spacing],
  'Two identical parallel slits under uniform, coherent illumination. Period is center to center.',
)
mask(
  'grating',
  'Diffraction grating',
  'Grating',
  [{ ...slitWidth, initial: 6 }, { ...spacing, initial: 20 }, field('slits', 'Slits', '', 8, 3, 80)],
  'An array of identical slits with a finite single-slit envelope.',
)
mask(
  'circle',
  'Circular aperture',
  'Circular',
  [field('aperture', 'Diameter', 'µm', 45, 5, 2000, 1, true)],
  'Circular pupil under uniform, monochromatic illumination. The Airy pattern is evaluated at the detector.',
)
mask(
  'nearSlit',
  'Fresnel slit',
  'Fresnel slit',
  [{ ...slitWidth, initial: 680, min: 25, max: 3000 }],
  'Paraxial scalar Fresnel integral of a long slit. Use a narrow detector to resolve near-field fringes.',
)
const opticAxis = field('axis', 'Axis angle', '°', 0, 0, 180, 0.5, true)
function plate(kind: string, name: string, short: string, description: string) {
  register({
    kind,
    name,
    short,
    category: 'Polarization & filters',
    shape: 'plate',
    model: 'jones',
    fields: [diameter(84), opticAxis],
    description,
  })
}
plate(
  'polarizer',
  'Linear polarizer',
  'Polarizer',
  'Passes the electric field along the indicated axis. Unpolarized input transmits half its power.',
)
plate(
  'quarter',
  'Quarter-wave plate',
  'Quarter-wave',
  'Ideal π/2 retardance. The angle sets the fast axis relative to local +Y.',
)
plate(
  'half',
  'Half-wave plate',
  'Half-wave',
  'Ideal π retardance. Rotates linear polarization by twice the angular difference.',
)
register({
  kind: 'filter',
  name: 'Bandpass filter',
  short: 'Bandpass',
  category: 'Polarization & filters',
  shape: 'plate',
  model: 'filter',
  fields: [
    diameter(84),
    { ...wavelength, title: 'Center wavelength' },
    field('band', 'FWHM', 'nm', 40, 1, 300, 1, true),
    field('peak', 'Peak transmission', '%', 90, 0, 100, 1, true),
  ],
  description: 'Gaussian spectral power transmission at the selected center and full width at half maximum.',
})
function detector(kind: string, name: string, short: string, disc = false) {
  register({
    kind,
    name,
    short,
    category: 'Detectors',
    shape: disc ? 'disc' : 'screen',
    model: 'detector',
    fields: disc ? [diameter(kind === 'power' ? 50 : 18)] : [width(240), height(174)],
    description: 'A finite absorbing detector. Measures incident optical power without wavelength weighting.',
  })
}
detector('screen', 'Projection screen', 'Screen')
detector('power', 'Optical power meter', 'Power meter', true)
detector('photodiode', 'Photodiode', 'Photodiode', true)
detector('profiler', 'Beam profiler', 'Beam profiler')
detector('sensor', 'Image sensor', 'Image sensor')
detector('spectrometer', 'Spectral detector', 'Spectrometer')
export function createPart(
  kind: string,
  position: Vec = [0, 0, 0.13],
  yaw = 0,
  params: Record<string, number> = {},
  id = crypto.randomUUID() as string,
): Part {
  const spec = catalog[kind]
  if (!Object.hasOwn(catalog, kind)) throw Error('Unknown component')
  const defaults = Object.fromEntries(spec.fields.map((f) => [f.key, f.initial * f.factor]))
  return {
    id,
    kind,
    name: spec.name,
    position,
    rotation: [0, 0, yaw],
    material: spec.material ?? 'air',
    params: { ...defaults, ...params },
    enabled: true,
    locked: false,
  }
}

export function withParam(c: Part, key: string, value: number): Part {
  const f = catalog[c.kind].fields.find((f) => f.key === key)
  if (!f || !Number.isFinite(value)) return c
  let n = clamp(value, f.min * f.factor, f.max * f.factor)
  if (key === 'samples' || key === 'slits') n = Math.round(n)
  if (key === 'minWave') n = Math.min(n, c.params.maxWave - nm)
  if (key === 'maxWave') n = Math.max(n, c.params.minWave + nm)
  if (key === 'focal' && Math.abs(n) < mm) n = n < 0 ? -mm : mm
  return { ...c, params: { ...c.params, [key]: n } }
}

/** Assemblies expand to ordinary serializable optical parts. */
export function doublet(at: Vec, rotation: Vec = [0, 0, 0]): Part[] {
  const group = crypto.randomUUID()
  const axis = basis(rotation)[0]
  const specs: [string, string, number, Record<string, number>, string][] = [
    ['convex', 'Crown element', -0.014, { diameter: 0.069, radius: 0.12, thickness: 0.016 }, 'bk7'],
    ['concave', 'Flint element', 0.014, { diameter: 0.069, radius: 0.31933, thickness: 0.008 }, 'sf11'],
  ]
  return specs.map(([kind, name, x, params, material]) => ({
    ...createPart(kind, along(at, axis, x), 0, params),
    rotation: [...rotation],
    group,
    material,
    name,
  }))
}
