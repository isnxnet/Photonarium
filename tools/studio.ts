import * as T from 'three'
import { catalog, createPart, doublet } from '../src/lab/catalog'
import { experiment } from '../src/lab/experiments'
import { trace } from '../src/physics/trace'
import { lightPaths } from '../src/render/beams'
import { board } from '../src/render/board'
import { assemble } from '../src/render/hardware'
import { dispose, studio } from '../src/render/studio'
const params = new URLSearchParams(location.search)
const preview = params.has('preview')
const scene = new T.Scene()
const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
renderer.setSize(innerWidth, innerHeight)
renderer.shadowMap.enabled = !preview
renderer.shadowMap.type = T.PCFShadowMap
document.body.appendChild(renderer.domElement)
studio(scene, !preview)
if (preview) {
  const camera = new T.OrthographicCamera(-0.1, 0.1, 0.075, -0.075, 0.001, 4)
  camera.up.set(0, 0, 1)
  renderer.setSize(320, 224)
  const images: Record<string, string> = {}
  for (const kind of [...Object.keys(catalog), 'doublet']) {
    const d = kind === 'doublet' ? doublet([0, 0, 0]) : null
    const c = d ? d[0] : createPart(kind, [0, 0, 0])
    if (!d && catalog[c.kind].shape === 'lens' && c.params.radius) {
      c.params.radius = 0.09
      if (kind === 'convex') c.params.thickness = 0.028
    }
    if (kind.endsWith('Mirror')) c.params.radius = 0.09
    const model = assemble(c, true)
    if (d) model.root.add(assemble(d[1], true).root.translateX(0.014))
    scene.add(model.root)
    const bounds = new T.Box3().setFromObject(model.root, true)
    const center = bounds.getCenter(new T.Vector3()),
      spec = catalog[c.kind]
    camera.position.set(
      ...((spec.shape === 'emitter'
        ? [0.72, -1.4, 0.66]
        : spec.shape === 'prism'
          ? [-0.6, -1.5, 0.94]
          : spec.shape === 'lens'
            ? [-0.49, -1.4, 0.62]
            : [-1, -1.1, 0.55]) as [number, number, number]),
    )
    camera.lookAt(center)
    camera.updateMatrixWorld()
    const viewBox = new T.Box3()
    model.root.traverse((o) => {
      if (o instanceof T.Mesh) {
        const attr = o.geometry.getAttribute('position')
        const mat = new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld)
        for (let i = 0; i < attr.count; i++)
          viewBox.expandByPoint(new T.Vector3().fromBufferAttribute(attr, i).applyMatrix4(mat))
      }
    })
    const size = viewBox.getSize(new T.Vector3())
    const extent = Math.max(size.x, (size.y * 320) / 224) * 0.552
    camera.left = -extent
    camera.right = extent
    camera.bottom = (-extent * 224) / 320
    camera.top = -camera.bottom
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    images[kind] = renderer.domElement.toDataURL('image/webp', 0.98)
    dispose(model.root)
  }
  Object.assign(window, { images })
} else {
  const p = experiment(params.get('experiment') || undefined)
  const t = trace(p)
  scene.add(board(p.settings))
  const components = p.parts.map((c) => assemble(c))
  components[1].marker.visible = true
  for (const c of components) scene.add(c.root)
  scene.add(lightPaths(p, t))
  const camera = new T.PerspectiveCamera(32, innerWidth / innerHeight, 0.008, 12)
  camera.up.set(0, 0, 1)
  const draw = (x = 0, y = -1.04, z = 0.84, target = [0, 0, 0.071], fov = 32) => {
    camera.position.set(x, y, z)
    camera.lookAt(...(target as [number, number, number]))
    camera.fov = fov
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    return renderer.info.render
  }
  draw()
  Object.assign(window, { draw })
}
