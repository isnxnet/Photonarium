import type { CustomMaterial } from '../physics/materials'
import type { Vec } from '../physics/math'
import { realismDefaults, type Realism } from '../physics/realism'
import type { Part } from './catalog'

export type RayStyle = 'beam' | 'rays' | 'envelope' | 'off'
export type ViewMode = 'perspective' | 'orthographic'
export type CameraPose = { eye: Vec; target: Vec; view: ViewMode; scale: number }
export type Settings = {
  depth: number
  maxRays: number
  minPower: number
  ghosts: boolean
  coherent: boolean
  branches: number
  boardWidth: number
  boardDepth: number
  pitch: number
  grid: number
  snap: boolean
  quality: 'fast' | 'high'
  light: boolean
  style: RayStyle
  labels: boolean
  axes: boolean
  surfaces: boolean
  extensions: boolean
  density: number
  rail: boolean
  railY: number
  wavefronts: boolean
}
export type Sweep = {
  component: string
  key: string
  start: number
  end: number
  step: number
  detector: string
  metric: string
}
export interface Project {
  version: 1
  title: string
  experiment: string
  parts: Part[]
  materials: CustomMaterial[]
  realism: Realism
  settings: Settings
  analysis: { detector: string; chart: string; sweep?: Sweep; trial?: number; fitSpots?: boolean }
  bookmarks: CameraPose[]
}
export function emptyProject(title = 'Untitled bench'): Project {
  return {
    version: 1,
    title,
    realism: { ...realismDefaults },
    experiment: '',
    parts: [],
    materials: [],
    bookmarks: [],
    analysis: { detector: '', chart: 'spectrum' },
    settings: {
      depth: 20,
      maxRays: 12000,
      minPower: 1e-10,
      ghosts: false,
      coherent: false,
      branches: 32,
      boardWidth: 1.2,
      boardDepth: 0.75,
      pitch: 0.025,
      grid: 0.005,
      snap: true,
      quality: 'high',
      light: false,
      style: 'beam',
      labels: false,
      axes: false,
      surfaces: false,
      extensions: false,
      density: 1,
      rail: false,
      railY: 0,
      wavefronts: false,
    },
  }
}
