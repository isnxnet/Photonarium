import '../src/main'
import { lab } from '../src/ui/common'
import './touch.css'
const small = matchMedia('(max-width:960px)')
const phone = matchMedia('(max-width:740px), (max-height:500px)')
function layout() {
  lab.set({ left: !small.matches, right: !phone.matches, bottom: innerHeight > 500 })
}
layout()
small.addEventListener('change', layout)
phone.addEventListener('change', layout)
let previous = lab.read()
lab.subscribe(() => {
  const s = lab.read(),
    old = previous
  previous = s
  if (!small.matches) return
  if (s.right && !old.right && s.left) lab.set({ left: false })
  else if (s.left && !old.left && s.right && phone.matches) lab.set({ right: false })
  else if (s.left && s.project.parts.length > old.project.parts.length) lab.set({ left: false })
})
// A second finger always belongs to OrbitControls, even over a component.
// Cancel an in-progress one-finger pick and replay the first contact to orbit.
const fingers = new Map<number, PointerEvent>()

window.addEventListener(
  'pointerdown',
  (e) => {
    if (
      e.button !== 0 ||
      e.pointerType !== 'touch' ||
      !(e.target instanceof HTMLCanvasElement) ||
      !e.target.matches('.webgl')
    )
      return
    fingers.set(e.pointerId, e)
    if (fingers.size === 2) {
      const first = fingers.values().next().value!
      const canvas = e.target
      canvas.dispatchEvent(new PointerEvent('pointercancel', first))
      fingers.set(first.pointerId, first)

      // Route both contacts past object picking using a non-primary button for picking.

      const orbit = (p: PointerEvent) =>
        new PointerEvent('pointerdown', {
          pointerId: p.pointerId,
          pointerType: 'touch',
          clientX: p.clientX,
          clientY: p.clientY,
          button: 1,
          buttons: 1,
        })
      e.stopImmediatePropagation()
      canvas.dispatchEvent(orbit(first))
      canvas.dispatchEvent(orbit(e))
    }
  },
  true,
)
for (const event of ['pointerup', 'pointercancel'])
  window.addEventListener(
    event,
    (e) => {
      const p = e as PointerEvent
      fingers.delete(p.pointerId)
    },
    true,
  )
