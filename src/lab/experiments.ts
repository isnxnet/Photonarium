import { add, along, basis, deg, mm, nm, toWorld, type Vec } from '../physics/math'
import { catalog, createPart, doublet, type Part } from './catalog'
import { emptyProject, type Project } from './project'

export type Guide = {
  id: string
  title: string
  group: 'Geometrical optics' | 'Wave optics' | 'Instruments'
  principle: string
  equation: string
  tryIt: string
  observe: string
  limits: string
  build: () => Part[]
  chart?: string
  selected?: number
}
export const guides: Guide[] = []
export function define(g: Guide) {
  guides.push(g)
}

const at = (x: number, y = 0, z = 130): Vec => [x * mm, y * mm, z * mm]
const axis = (yaw: number) => basis([0, 0, yaw * deg])[0]
export const placed = (
  kind: string,
  x: number,
  y = 0,
  yaw = 0,
  params: Record<string, number> = {},
  z = 130,
) => createPart(kind, at(x, y, z), yaw * deg, params)
define({
  id: 'dispersion',
  title: 'Prism Dispersion',
  group: 'Geometrical optics',
  principle:
    'Dense flint glass bends shorter wavelengths more strongly. Each color crosses two glass surfaces before reaching the screen.',
  equation: 'n₁ sin θ₁ = n₂ sin θ₂',
  tryIt:
    'Change N-SF11 to N-BK7, then turn the prism a degree at a time around Z. Move the screen to catch the shifted spectrum.',
  observe:
    'The violet edge moves farther than the red edge. At high exit angles some colors reflect inside the glass.',
  limits:
    'Synthetic white LED spectrum. The plotted power includes Fresnel losses. Glass absorption and secondary reflections are off by default.',
  chart: 'spectrum',
  selected: 1,
  build: () => {
    const prism = placed('prism', -34, -114, -5, { width: 0.174, height: 0.122 })
    const entry = add(prism.position, toWorld(basis(prism.rotation), [-0.058, 0, 0]))
    const source = createPart('white', along(entry, axis(-33), -0.269), -33 * deg)
    const screen = placed('screen', 388, 188, 54, { width: 0.265, height: 0.18 })
    return [source, prism, screen]
  },
})
define({
  id: 'reflection',
  title: 'Law of Reflection',
  group: 'Geometrical optics',
  principle:
    'A plane mirror reverses the normal component of a ray while preserving its tangential component.',
  equation: 'θᵢ = θᵣ',
  tryIt: 'Rotate the mirror about Z by 5°. Compare the two angles in the ray log and check the screen spot.',
  observe: 'The outgoing ray rotates through twice the mirror rotation.',
  limits: 'Angles are measured from the surface normal. The mirror is an ideal two-sided circular surface.',
  chart: 'spot',
  selected: 1,
  build: () => [
    placed('laser', -300, -100, 30),
    placed('mirror', 0, 73.20508, -90, { diameter: 0.124 }),
    placed('screen', 300, -100, 20),
  ],
})
define({
  id: 'snell',
  title: 'Snell’s Law',
  group: 'Geometrical optics',
  principle: 'At each interface the tangential component of the wave vector is conserved.',
  equation: 'sin θᵢ / sin θₜ = n₂ / n₁',
  tryIt: 'Switch between water and glass. Inspect the entry and exit angles in the ray log.',
  observe: 'The output ray stays parallel to the input ray while its sideways shift changes.',
  limits: 'The parallel-face result requires the ray to miss the block’s side walls.',
  chart: 'log',
  selected: 1,
  build: () => [
    placed('laser', -332, -118, 22, { wavelength: 520 * nm }),
    placed('block', 0, 0, -18, { width: 0.22, thickness: 0.138, height: 0.13 }),
    placed('screen', 330, 105, 36),
  ],
})
define({
  id: 'tir',
  title: 'Total Internal Reflection',
  group: 'Geometrical optics',
  principle: 'A ray inside glass cannot transmit into air above the critical angle.',
  equation: 'θc = asin(n₂ / n₁)',
  tryIt: 'Replace the crown glass with water. Inspect the change at the hypotenuse.',
  observe: 'The 45° internal ray is above the critical angle for crown glass but below it for water.',
  limits: 'Lossless interfaces apart from Fresnel power transfer. No evanescent field.',
  chart: 'log',
  selected: 1,
  build: () => [
    placed('laser', -245, -165, 45),
    placed('rightPrism', 0, 0, 0, { width: 0.24 }),
    placed('screen', 205, -205, 15),
  ],
})
define({
  id: 'imaging',
  title: 'Convex Lens Imaging',
  group: 'Geometrical optics',
  principle: 'A positive thin lens images an off-axis point onto the detector.',
  equation: '1/f = 1/s + 1/s′     m = −s′/s',
  tryIt:
    'Move the source along X, then slide the screen to minimize the spot. Compare the measured and predicted locations.',
  observe: 'At twice the focal length the image is inverted at unit absolute magnification.',
  limits: 'Ideal paraxial lens. No diffraction at the focus.',
  chart: 'spot',
  selected: 1,
  build: () => [
    placed('diverging', -320, 12, 0, { divergence: 5 * deg }),
    placed('ideal', 0, 0, 0, { diameter: 0.105, focal: 0.16 }),
    placed('screen', 320),
  ],
})
define({
  id: 'diverging',
  title: 'Diverging Lens',
  group: 'Geometrical optics',
  principle:
    'A biconcave glass lens spreads a parallel bundle. The outgoing rays extrapolate to a virtual focus.',
  equation: 'f < 0     θ ≈ −y / f',
  tryIt: 'Turn on virtual extensions under View. Increase the radius of curvature of the lens.',
  observe: 'Flatter surfaces bend rays less. The virtual focus moves away from the lens.',
  limits: 'The real surfaces are spherical. Only the paraxial rays share the predicted focal length.',
  chart: 'profile',
  selected: 1,
  build: () => [
    placed('directional', -302),
    placed('concave', -54, 0, 0, { radius: 0.24 }),
    placed('screen', 265, 0, 0, { width: 0.25 }),
  ],
})
define({
  id: 'mirror-focus',
  title: 'Concave Mirror Focus',
  group: 'Geometrical optics',
  principle: 'A concave spherical mirror returns a narrow parallel bundle toward its axis.',
  equation: 'f ≈ R / 2',
  tryIt: 'Increase the diameter of the incident bundle. Compare the outer ray shift in the Aberration plot.',
  observe: 'Marginal rays focus closer to the mirror than paraxial rays.',
  limits: 'The focal equation is paraxial. The reflected paths use the exact sphere.',
  chart: 'aberration',
  selected: 1,
  build: () => [
    placed('directional', -260, 0, 0, { diameter: 0.09 }),
    placed('concaveMirror', 202, 0, 0, { diameter: 0.148, radius: 0.51 }),
  ],
})
define({
  id: 'focus',
  title: 'Lens Focusing',
  group: 'Instruments',
  principle: 'Two spherical interfaces focus a collimated laser bundle onto a beam profiler.',
  equation: '1/f = (n−1) [1/R₁−1/R₂+(n−1)t/(nR₁R₂)]',
  tryIt: 'Refocus by moving the profiler along X. Compare red and violet illumination.',
  observe: 'Shorter wavelengths focus closer to a crown glass lens.',
  limits:
    'Effective focal length is measured from the principal plane, not the lens center. Spots use ray intercepts.',
  chart: 'spot',
  selected: 1,
  build: () => [
    placed('bundle', -305, 0, 0, { diameter: 0.076, samples: 121 }),
    placed('convex', -52, 0, 0, { diameter: 0.11, radius: 0.285, thickness: 0.028 }),
    placed('profiler', 238),
  ],
})
define({
  id: 'splitting',
  title: 'Beam Splitting',
  group: 'Instruments',
  principle: 'The splitting plane divides incident power between two detector ports.',
  equation: 'P₀ = Pᵣ + Pₜ',
  tryIt: 'Change reflectance. Select each meter from the detector menu to inspect its power.',
  observe: 'The reflected and transmitted powers add up to the input.',
  limits: 'Ideal intensity splitter. No polarization selectivity or phase shift.',
  chart: 'spot',
  selected: 1,
  build: () => {
    const a = placed('power', 330, -110),
      b = placed('power', 0, 235, 90)
    a.name = 'Transmitted port'
    b.name = 'Reflected port'
    return [placed('laser', -300, -110), placed('splitter', 0, -110, -45), a, b]
  },
})

export function experiment(id = 'dispersion'): Project {
  const g = guides.find((g) => g.id === id)
  if (!g) throw Error('Unknown experiment')
  const p = emptyProject(g.title)
  p.experiment = id
  // Fixed guide IDs make seeded deviations repeat after a guide reset.
  p.parts = g.build().map((c, i) => ({ ...c, id: id + '-' + (i + 1) }))
  p.analysis.detector = p.parts.find((part) => catalog[part.kind].model === 'detector')?.id ?? ''
  if (id === 'focus' || id === 'camera') p.analysis.fitSpots = true
  p.analysis.chart = g.chart ?? 'spectrum'
  if (
    [
      'collimation',
      'expander',
      'kepler',
      'galileo',
      'camera',
      'profiling',
      'microscope',
      'malus',
      'retardance',
      'focus',
      'gaussian',
      'beam-waist',
      'color-focus',
      'achromat',
    ].includes(id)
  )
    p.settings.rail = true
  if (id === 'gaussian' || id === 'beam-waist') p.settings.wavefronts = true
  if (id === 'michelson') p.settings.coherent = true
  if (id === 'steering') p.settings.axes = true
  if (id === 'diverging') p.settings.extensions = true
  return p
}

function waveSetup(kind: string, params: Record<string, number> = {}, width = 0.13) {
  return [
    placed('laser', -317, 0, 0, { wavelength: 532 * nm }),
    placed(kind, -90, 0, 0, params),
    placed('screen', 370, 0, 0, { width, height: 0.128 }),
  ]
}
define({
  id: 'young',
  title: 'Young’s Double Slit',
  group: 'Wave optics',
  principle: 'Two coherent apertures produce bright and dark fringes inside a single-slit envelope.',
  equation: 'Δu ≈ λL / d',
  tryIt: 'Set the slit period to 40 µm. Compare the fringe spacing with the initial 80 µm setting.',
  observe: 'Half the separation gives about twice the spacing. Widening a slit narrows the envelope.',
  limits:
    'Fraunhofer scalar intensity normalized to the central maximum. The line to the screen is a reference axis. Openings on the 3D plate are enlarged.',
  selected: 1,
  chart: 'profile',
  build: () => waveSetup('double', {}, 0.082),
})
define({
  id: 'slit',
  title: 'Single-Slit Diffraction',
  group: 'Wave optics',
  principle: 'Light from different points in one opening interferes, producing a broad central maximum.',
  equation: 'a sin θ = mλ,   m = ±1, ±2, …',
  tryIt: 'Double the slit width and locate the first minimum on each side of the central maximum.',
  observe: 'The central lobe narrows as the opening widens.',
  limits: 'Uniform plane wave, long slit, relative far-field intensity. Slits are drawn enlarged.',
  selected: 1,
  chart: 'profile',
  build: () => waveSetup('single'),
})
define({
  id: 'grating',
  title: 'Diffraction Grating',
  group: 'Wave optics',
  principle: 'Many equally spaced slits produce sharp maxima inside the diffraction envelope.',
  equation: 'd sin θ = mλ',
  tryIt: 'Increase the slit count while keeping the period constant. Compare order positions and widths.',
  observe:
    'The maxima narrow without changing their spacing. At large apertures check the far-field warning.',
  limits: 'Finite array of long slits at normal incidence. This is normalized scalar far-field intensity.',
  selected: 1,
  chart: 'profile',
  build: () => waveSetup('grating'),
})
define({
  id: 'airy',
  title: 'Circular Aperture',
  group: 'Wave optics',
  principle:
    'The far field of a circular opening contains a bright central disc and successively weaker rings.',
  equation: 'sin θ₁ ≈ 1.22 λ / D',
  tryIt:
    'Double the pupil diameter. Compare the first minimum in the profile with the change in the Ideal MTF cutoff.',
  observe:
    'The first ring moves inward by about a factor of two. The ideal incoherent cutoff frequency doubles.',
  limits:
    'Uniform, coherent illumination. Relative Fraunhofer intensity. Ideal MTF treats that Airy pattern as the point spread function of an incoherent imaging system.',
  selected: 1,
  chart: 'profile',
  build: () => waveSetup('circle', {}, 0.066),
})
define({
  id: 'near',
  title: 'Fresnel Diffraction',
  group: 'Wave optics',
  principle: 'The quadratic phase across a long slit matters when the screen is close to the opening.',
  equation: 'Nꜰ = (a/2)² / (λL)',
  tryIt:
    'Change the width between 400 and 2500 µm. Move the screen toward the slit to explore the near field.',
  observe: 'The number of bright and dark bands across the opening grows as the Fresnel number increases.',
  limits:
    'Paraxial one-dimensional Fresnel integral, relative to incident plane-wave intensity. The slit is drawn enlarged.',
  selected: 1,
  chart: 'profile',
  build: () => waveSetup('nearSlit', { slitWidth: 0.0016 }, 0.019),
})
define({
  id: 'malus',
  title: 'Malus’s Law',
  group: 'Wave optics',
  principle: 'An ideal analyzer passes the projection of the electric field onto its transmission axis.',
  equation: 'P = P₀ cos²(θ − θ₀)',
  tryIt: 'Rotate the analyzer’s axis from 0° to 90°. Sweep the angle in Analysis to see the full curve.',
  observe: 'At 45° half the input power reaches the meter. Crossed axes transmit no power.',
  limits: 'Fully linearly polarized laser and ideal polarizer. Angles are relative to the local Y axis.',
  selected: 1,
  chart: 'spectrum',
  build: () => [
    placed('laser', -305),
    placed('polarizer', 0, 0, 0, { axis: 45 * deg }),
    placed('power', 310),
  ],
})
define({
  id: 'retardance',
  title: 'Quarter-Wave Retardance',
  group: 'Wave optics',
  principle: 'A quarter-wave plate can turn linearly polarized light into circularly polarized light.',
  equation: 'δ = π/2,   Pout = P₀ / 2',
  tryIt: 'Rotate the analyzer, then set the plate’s fast axis to 0° and rotate the analyzer again.',
  observe: 'At a 45° plate setting analyzer rotation leaves the transmitted power unchanged.',
  limits: 'Lossless ideal Jones elements with fixed retardance. No wavelength or incidence correction.',
  selected: 1,
  chart: 'spectrum',
  build: () => [
    placed('laser', -315),
    placed('quarter', -100, 0, 0, { axis: 45 * deg }),
    placed('polarizer', 112),
    placed('power', 330),
  ],
})
define({
  id: 'gaussian',
  title: 'Gaussian Beam Propagation',
  group: 'Wave optics',
  principle:
    'A fundamental Gaussian beam expands after its waist. Its radius is defined at 1/e² of peak intensity.',
  equation: 'w(z) = w₀ √(1 + (z/zᴿ)²)',
  tryIt:
    'Move the profiler along X, then double the waist radius. Compare the measured beam diameter at long range.',
  observe: 'A larger waist gives a smaller far-field divergence.',
  limits:
    'Free space, paraxial TEM₀₀, M² = 1. The luminous shaft is enlarged for visibility. Read the physical size from the profile.',
  selected: 0,
  chart: 'profile',
  build: () => [
    placed('gaussian', -278, 0, 0, { waist: 42e-6 }),
    placed('profiler', 328, 0, 0, { width: 0.024, height: 0.024 }),
  ],
})
define({
  id: 'photodiode',
  title: 'Photodiode Response',
  group: 'Instruments',
  principle: 'A finite detector integrates only the light falling on its active area.',
  equation: 'Pdet = Σ Pᵢ',
  tryIt:
    'Slide the photodiode in Y. Vary the beam diameter and increase the ray count to refine the transition.',
  observe: 'The measured power drops when less of the circular beam overlaps the detector.',
  limits:
    'Uniform geometrical pupil sampling. No electrical conversion, wavelength responsivity or shot-noise model.',
  selected: 1,
  chart: 'spot',
  build: () => [
    placed('bundle', -290, 0, 0, { samples: 201, diameter: 0.056 }),
    placed('photodiode', 271, 0, 0, { diameter: 0.051 }),
  ],
})

define({
  id: 'michelson',
  title: 'Michelson Interferometer',
  group: 'Wave optics',
  principle:
    'A splitter sends a laser along two arms. Their returning complex amplitudes interfere at the splitter.',
  equation: 'P = P₀ cos²(2π ΔL / λ)',
  tryIt:
    'Move the translation mirror by 158.2 nm, or sweep its axial travel. Then advance by the same amount again.',
  observe: 'A quarter-wavelength mirror shift darkens the detector. Half a wavelength restores the maximum.',
  limits:
    'One coherent laser, two aligned single-mirror arms and an ideal symmetric splitter. The orthogonal output is bright for equal paths. Nonmatching returns add incoherently.',
  selected: 2,
  chart: 'spectrum',
  build: () => {
    const s = placed('splitter', -26, -20, -45)
    const x = placed('stageMirror', 244, -20)
    const y = placed('mirror', -26, 250, 90)
    y.name = 'Reference mirror'
    return [
      placed('laser', -317, -20, 0, { wavelength: 632.8 * nm }),
      s,
      x,
      y,
      placed('power', -26, -265, -90),
    ]
  },
})

function named(c: Part, name: string) {
  c.name = name
  return c
}
function telescope(eyepiece: number) {
  const f = eyepiece < 0 ? 285 : 225
  return [
    placed('directional', -318, -4, 1.5, { diameter: 0.043, samples: 11 }),
    named(placed('ideal', -156, 0, 0, { focal: f * mm, diameter: 0.098 }), 'Objective'),
    named(placed('ideal', -156 + f + eyepiece, 0, 0, { focal: eyepiece * mm, diameter: 0.074 }), 'Eyepiece'),
    placed('profiler', 337),
  ]
}
define({
  id: 'kepler',
  title: 'Keplerian Telescope',
  group: 'Instruments',
  principle:
    'Two positive lenses separated by the sum of their focal lengths convert an inclined parallel bundle to another parallel bundle.',
  equation: 'tan θout / tan θin = −f₁ / f₂',
  tryIt:
    'Check the output azimuth at the profiler. Then move the eyepiece by 20 mm and inspect the angular spread.',
  observe: 'A +1.5° input emerges near −4.49°. The bundle crosses a real focus before reaching the eyepiece.',
  limits:
    'Paraxial afocal telescope. Detector angles describe an inclined light sheet. The lenses are ideal.',
  chart: 'profile',
  selected: 2,
  build: () => telescope(75),
})
define({
  id: 'galileo',
  title: 'Galilean Telescope',
  group: 'Instruments',
  principle:
    'A negative eyepiece intercepts the converging bundle before its focus, giving an erect afocal telescope.',
  equation: 'd = f₁ + f₂,   f₂ < 0',
  tryIt:
    'Compare the output azimuth with the Keplerian setup. Move the eyepiece along X to break the afocal condition.',
  observe: 'A +1.5° input emerges near +4.49°. There is no intermediate real focus.',
  limits: 'The ideal thin-lens model neglects diffraction and aberrations. The ray fan spans one meridian.',
  chart: 'profile',
  selected: 2,
  build: () => telescope(-95),
})
define({
  id: 'expander',
  title: 'Beam Expander',
  group: 'Geometrical optics',
  principle: 'A negative lens expands a collimated sheet. A second lens restores parallel propagation.',
  equation: 'Dout / Din = |f₂ / f₁|',
  tryIt:
    'Compare the profiler span with the 22 mm input. Move the profiler along X and then detune the lens separation.',
  observe: 'The 66 mm span is independent of screen position only at the afocal spacing.',
  limits: 'Geometrical full span of the sampled sheet. Its four-sigma width uses different conventions.',
  selected: 2,
  chart: 'profile',
  build: () => [
    placed('directional', -326, 0, 0, { diameter: 0.022, samples: 11 }),
    named(placed('ideal', -125, 0, 0, { focal: -0.09 }), 'Negative lens'),
    named(placed('ideal', 55, 0, 0, { focal: 0.27, diameter: 0.092 }), 'Collimator'),
    placed('profiler', 320),
  ],
})
define({
  id: 'collimation',
  title: 'Optical Collimation',
  group: 'Geometrical optics',
  principle: 'A point source in the front focal plane of a positive lens produces a parallel beam.',
  equation: 's = f  ⇒  1/s′ = 0',
  tryIt: 'Move the source in X. Watch the profiler’s angular span as rays become convergent or divergent.',
  observe: 'The nominal separation of 235 mm gives zero outgoing angular spread.',
  limits:
    'Ideal thin lens and a point source with a one-dimensional fan. The finite pupil may clip the useful fan.',
  selected: 0,
  chart: 'profile',
  build: () => [
    placed('diverging', -340, 0, 0, { divergence: 7 * deg }),
    placed('ideal', -105, 0, 0, { focal: 0.235 }),
    placed('profiler', 306),
  ],
})
define({
  id: 'microscope',
  title: 'Projection Microscope',
  group: 'Instruments',
  principle:
    'An objective forms an enlarged intermediate image. A projection eyepiece images that point onto a sensor.',
  equation: 'm = (−s₁′ / s₁)(−s₂′ / s₂)',
  tryIt:
    'Shift the object by 1 mm in Y. Inspect the detector centroid, then adjust the objective position to defocus.',
  observe:
    'Two inversions give an upright projected image. A 1 mm transverse object shift produces about 4.91 mm of image shift.',
  limits:
    'Finite-conjugate paraxial projection, not a visual microscope or a numerical-aperture resolution model.',
  selected: 1,
  chart: 'spot',
  build: () => {
    const objective = -301,
      relay = objective + 1 / (1 / 80 - 1 / 99) + 130
    return [
      placed('diverging', -400, 2, 0, { divergence: 6 * deg, wavelength: 610 * nm }),
      named(placed('ideal', objective, 0, 0, { focal: 0.08, diameter: 0.055 }), 'Objective'),
      named(placed('ideal', relay, 0, 0, { focal: 0.07, diameter: 0.088 }), 'Projection eyepiece'),
      placed('sensor', relay + 1 / (1 / 70 - 1 / 130), 0, 0, { width: 0.08, height: 0.06 }),
    ]
  },
})
define({
  id: 'spectrometer',
  title: 'Three-Line Spectrometer',
  group: 'Instruments',
  principle:
    'A dispersing prism maps three monochromatic lines to different positions on a spectral detector.',
  equation: 'δ = i + e − A',
  tryIt:
    'Move the shortest line toward 500 nm. Compare the spectrum, U positions in the ray log and the spot diagram.',
  observe:
    'The two shorter-wavelength spots approach one another. Power varies with the angle-dependent Fresnel losses.',
  limits:
    'Three separate simulated lines with ideal spectral resolution. No slit broadening or detector responsivity.',
  selected: 0,
  chart: 'spectrum',
  build: () => {
    const [src, prism, screen] = guides[0].build()
    return [
      createPart('multi', src.position, src.rotation[2]),
      prism,
      createPart('spectrometer', screen.position, screen.rotation[2], screen.params),
    ]
  },
})

define({
  id: 'camera',
  title: 'Camera Image Formation',
  group: 'Instruments',
  principle:
    'An ideal lens maps a luminous asymmetric object onto a finite image sensor. Rays from the same object point converge at one image point.',
  equation: 's′ = fs / (s − f),   m = −s′ / s',
  tryIt: 'Move the sensor 20 mm along X to defocus. Return to 280 mm and increase the target height.',
  observe:
    'At focus the sensor shows an inverted F, half the object height. Defocusing broadens each point into a blur circle.',
  limits:
    'Incoherent geometric point sampling and an ideal thin lens. No pixel color filters, diffraction blur or exposure calibration.',
  chart: 'spot',
  selected: 1,
  build: () => [
    placed('target', -350),
    placed('ideal', 70, 0, 0, { focal: 0.14, diameter: 0.14 }),
    placed('sensor', 280, 0, 0, { width: 0.12, height: 0.09 }),
  ],
})
define({
  id: 'profiling',
  title: 'Beam Profiling',
  group: 'Instruments',
  principle:
    'A profiler integrates light in finite bins. A uniform circular beam gives a curved horizontal profile because each column crosses a different chord.',
  equation: 'P(u) ∝ √(R² − u²)',
  tryIt:
    'Vary the bundle diameter or change the ray sampling density. Compare the line profile with the heatmap.',
  observe: 'For a uniform circular pupil the measured four-sigma width approaches the pupil diameter.',
  limits:
    'Equal-power disk samples and rectangular pixel bins. Finite sampling produces small occupancy variations.',
  chart: 'profile',
  selected: 0,
  build: () => [
    placed('bundle', -275, 0, 0, { diameter: 0.072, samples: 401 }),
    placed('profiler', 265, 0, 0, { width: 0.1, height: 0.1 }),
  ],
})

define({
  id: 'beam-waist',
  title: 'Gaussian Beam Refocusing',
  group: 'Wave optics',
  principle:
    'An ideal lens transforms the curvature and waist of a paraxial Gaussian beam. A waist at its front focal plane produces a second waist at the rear focal plane.',
  equation: 'w₀′ = λ f / (π w₀)',
  tryIt: 'Sweep profiler X in Analysis. Return to the bench and change the source waist from 200 to 400 µm.',
  observe: 'The diameter has a minimum at X = 150 mm. Doubling the incident waist halves the focused waist.',
  limits:
    'The equation assumes the front focal placement. The simulation propagates the complex q parameter through aligned, unclipped ideal lenses. The chief ray must hit the detector.',
  chart: 'profile',
  selected: 0,
  build: () => [
    placed('gaussian', -250, 0, 0, { waist: 200e-6 }),
    placed('ideal', -50, 0, 0, { focal: 0.2 }),
    placed('profiler', 150, 0, 0, { width: 0.012, height: 0.012 }),
  ],
})

define({
  id: 'color-focus',
  title: 'Chromatic & Spherical Aberration',
  group: 'Geometrical optics',
  principle:
    'Refraction varies with wavelength. Even at a single wavelength, parallel rays entering a spherical lens at different pupil radii do not converge at exactly the same point.',
  equation: 'ΔX(r) = X(r) − Xparaxial',
  tryIt:
    'Follow the axial shift from center to rim. Run the wavelength sweep in Analysis. Then halve the bundle diameter and repeat the sweep.',
  observe:
    'The outer rays meet the axis sooner. A smaller pupil moves the fitted focus toward the paraxial curve. Blue focuses closer than red in crown glass.',
  limits:
    'One centered rotationally symmetric lens. Signed positions are relative to its center. The sweep fits the minimum RMS spot in geometric optics.',
  selected: 0,
  chart: 'aberration',
  build: () => [
    placed('bundle', -325, 0, 0, { wavelength: 532 * nm, samples: 151, diameter: 0.098 }),
    placed('convex', -50, 0, 0, { diameter: 0.105, thickness: 0.025, radius: 0.255 }),
    placed('profiler', 194),
  ],
})

define({
  id: 'steering',
  title: '3D Beam Steering',
  group: 'Geometrical optics',
  principle:
    'Two parallel tilted mirrors translate a laser beam in height and depth while preserving its original direction.',
  equation: 'dᵣ = dᵢ − 2(dᵢ · n)n',
  tryIt:
    'Press 1 for a front view and 7 for a top view. Turn the first mirror 1° about Y and watch the spot shift. Try the elevation sweep in Analysis.',
  observe:
    'The middle leg is 300 mm long, rising 180 mm and moving 240 mm toward the back. The nominal optical path to the screen is 940 mm.',
  limits:
    'First-surface mirrors in air. Only the optical faces intercept light. Posts and holders are visual aids.',
  selected: 1,
  chart: 'spot',
  build: () => {
    const lower = placed('mirror', 0, -120, 0, { diameter: 0.1 }, 110)
    const upper = placed('mirror', 0, 120, 0, { diameter: 0.1 }, 290)
    // Both unit normals point along (1, −0.8, −0.6) / √2.
    for (const c of [lower, upper]) c.rotation = [0, Math.asin(0.6 / Math.SQRT2), Math.atan2(-0.8, 1)]
    lower.name = 'Lower mirror'
    upper.name = 'Upper mirror'
    return [
      placed('laser', -330, -120, 0, { wavelength: 515 * nm }, 110),
      lower,
      upper,
      placed('screen', 310, 120, 0, { width: 0.17, height: 0.15 }, 290),
    ]
  },
})

define({
  id: 'achromat',
  title: 'Achromatic Doublet',
  group: 'Geometrical optics',
  principle:
    'Crown and flint glass disperse by different amounts. A positive lens and a weaker negative lens can focus two wavelengths at nearly the same axial location.',
  equation: 'Xₚ(486.13 nm) ≈ Xₚ(656.27 nm)',
  tryIt:
    'Run the wavelength sweep and pin it. In Scene, disable the flint element and run again. Compare the change in focus across the visible band. Re-enable the flint and widen the beam.',
  observe:
    'With both elements, the blue and red paraxial foci agree to within 1 µm. The green focus differs slightly. A wider beam increases the gap between the ray fit and the paraxial curve.',
  limits:
    'Two air-spaced spherical lenses. Each focus is measured from the center of the last active lens. The pair corrects two colors in first-order optics. Finite pupils still show spherical aberration.',
  selected: 0,
  chart: 'aberration',
  build: () => {
    const pair = doublet(at(-70))
    for (const lens of pair) lens.group = 'achromat-pair'
    return [
      placed('bundle', -348, 0, 0, { samples: 101, diameter: 0.012, wavelength: 532 * nm }),
      ...pair,
      placed('profiler', 125.5, 0, 0, { width: 0.024, height: 0.024 }),
    ]
  },
})
