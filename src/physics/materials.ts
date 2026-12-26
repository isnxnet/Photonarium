import { nm } from './math'

export interface CustomMaterial {
  id: string
  name: string
  index: number
  absorption: number // intensity attenuation in 1/m
}
export type Dispersion = {
  name: string
  minNm: number
  maxNm: number
  terms: [number, number][]
  source: string
}
// Each pair holds B and C (µm²) in n² = 1 + sum(B λ² / (λ² - C)).
const schott = 'SCHOTT optical glass data sheets'
export const glasses: Record<string, Dispersion> = {
  sf11: {
    name: 'N-SF11 · Dense flint',
    minNm: 390,
    maxNm: 780,
    source: schott,
    terms: [
      [1.73759695, 0.013188707],
      [0.313747346, 0.0623068142],
      [1.89878101, 155.23629],
    ],
  },
  bk7: {
    name: 'N-BK7 · Crown',
    minNm: 380,
    maxNm: 780,
    source: schott,
    terms: [
      [1.03961212, 0.00600069867],
      [0.231792344, 0.0200179144],
      [1.01046945, 103.560653],
    ],
  },
  silica: {
    name: 'Fused silica',
    minNm: 380,
    maxNm: 780,
    source: 'Malitson (1965)',
    terms: [
      [0.6961663, 0.0684043 ** 2],
      [0.4079426, 0.1162414 ** 2],
      [0.8974794, 9.896161 ** 2],
    ],
  },
  water: {
    name: 'Water · 20 °C',
    minNm: 380,
    maxNm: 780,
    source: 'Daimon and Masumura (2007)',
    terms: [
      [0.5684027565, 0.005101829712],
      [0.1726177391, 0.01821153936],
      [0.02086189578, 0.02620722293],
      [0.1130748688, 10.69792721],
    ],
  },
  acrylic: {
    name: 'Acrylic · PMMA',
    minNm: 436.8,
    maxNm: 780,
    source: 'Sultanova et al. (2009), Polyanskiy fit',
    terms: [[1.1819, 0.011313]],
  },
  air: { name: 'Air · ideal', minNm: 380, maxNm: 780, source: 'Index unity reference', terms: [] },
}
export function indexAt(id: string, wavelength: number, custom: CustomMaterial[] = []): number {
  const glass = Object.hasOwn(glasses, id) ? glasses[id] : undefined
  if (!glass) {
    const m = custom.find((c) => c.id === id)
    if (!m) throw Error('Unknown optical material')
    return m.index
  }
  if (!(wavelength > 0)) throw Error('Wavelength must be positive')
  const w2 = (wavelength * 1e6) ** 2
  let n2 = 1
  for (const [b, c] of glass.terms) n2 += (b * w2) / (w2 - c)
  return Math.sqrt(n2)
}
export function abbe(id: string, custom: CustomMaterial[] = []): number {
  const n = (w: number) => indexAt(id, w * nm, custom)
  return (n(587.56) - 1) / (n(486.13) - n(656.27))
}
