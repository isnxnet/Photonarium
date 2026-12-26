import * as T from 'three'
import type { Settings } from '../lab/project'
import { basic, box, canvasMap, cyl, decal, group, metal, palette, solid } from './studio'

function perforated(settings: Settings) {
  const material = metal(settings.light ? 0xb4bac5 : 0x414450, 0.6, 0.48)
  material.onBeforeCompile = (s) => {
    s.uniforms.pitch = { value: settings.pitch }
    s.uniforms.boardSize = { value: new T.Vector2(settings.boardWidth, settings.boardDepth) }
    s.vertexShader =
      'varying vec2 benchXY;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbenchXY=position.xy;')
    s.fragmentShader =
      'varying vec2 benchXY;uniform float pitch; uniform vec2 boardSize;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 xy = benchXY;
      vec2 v = mod(xy+0.5*pitch,pitch)/pitch-0.5;
      float d = length(v);
      float fw = max(0.012,fwidth(d)*0.64);
      vec2 edge = boardSize * 0.5-abs(xy);
      float mask = step(pitch*0.66,min(edge.x,edge.y));
      float hole = (1.-smoothstep(.138-fw,.138+fw,d))*mask;
      float rim = (1.-smoothstep(.175-fw,.175+fw,d))*mask-hole;
      float groove = (1.-smoothstep(.20-fw,.20+fw,d))*mask-hole-rim;
      float spec = smoothstep(-.14,.14, dot(v,normalize(vec2(.55,.83))));
      float noise = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
      float brush = fract(127.23 * fract(benchXY.y*22341.));
      float vignette = clamp(1.16 - 1.25 * dot(xy/boardSize,xy/boardSize),.35,1.);
      diffuseColor.rgb *= vignette*(.93+noise*.10+brush*.04);
      diffuseColor.rgb *= 1. - groove*.58;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.015+.15*spec)*vignette, rim);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.0013+.004*smoothstep(.08,.14,d)*spec),hole);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        float spotA=exp(-dot(xy-vec2(-.31,.12),xy-vec2(-.31,.12))*14.);
        float spotB=exp(-dot(xy-vec2(.46,.29),xy-vec2(.46,.29))*8.);
        float spotC=exp(-dot(xy-vec2(.0,-.1),xy-vec2(.0,-.1))*18.);
        float pool=.066+.25*spotA+.14*spotB+.15*spotC;
        outgoingLight *= ${settings.light ? 'vec3(.46)' : 'vec3(.91,.96,1.0)*pool'};
        outgoingLight += rim*spec*.028;
        outgoingLight *= (1.0-0.90*hole);
        outgoingLight *= 1.-.08*(1.-smoothstep(.2,.31,d))*mask;
        #include <opaque_fragment>`,
        )
  }
  return material
}
function ruler(size: number, light = false) {
  return canvasMap(4096, 72, (ctx) => {
    const n = Math.floor(size / 0.005 + 1e-9)
    ctx.strokeStyle = light ? '#172231' : '#d0d5dd'
    ctx.fillStyle = ctx.strokeStyle
    ctx.lineWidth = 2.5
    ctx.font = '500 36px monospace'
    ctx.textAlign = 'center'
    for (let i = 0; i <= n; i++) {
      const x = ((i * 0.005) / size) * 4096
      ctx.beginPath()
      ctx.moveTo(x, 72)
      ctx.lineTo(x, i % 10 === 0 ? 40 : i % 5 === 0 ? 49 : 59)
      ctx.stroke()
      if (i > 0 && i < n && i % 10 === 0) ctx.fillText((i * 5).toString(), x, 33)
    }
  })
}
export function board(settings: Settings) {
  const b = new T.Group(),
    m = palette(),
    w = settings.boardWidth,
    d = settings.boardDepth
  box(b, m.graphite, [0, 0, -0.041], [w, d, 0.066], 0.008)
  box(b, m.matte, [0, 0, -0.009], [w - 0.001, d - 0.001, 0.006], 0.002)
  box(b, m.steelDark, [0, 0, -0.0046], [w, d, 0.007], 0.003)
  const top = solid(b, new T.PlaneGeometry(w - 0.005, d - 0.005), perforated(settings), [0, 0, 0])
  top.castShadow = false
  top.name = 'breadboard'
  const shade = solid(
    b,
    new T.PlaneGeometry(w - 0.005, d - 0.005),
    new T.ShadowMaterial({ color: 0x000108, opacity: 0.5, depthWrite: false }),
    [0, 0, 0.000025],
  )
  shade.castShadow = false
  shade.renderOrder = 1
  for (const sign of [-1, 1]) {
    const a = decal(b, ruler(w, settings.light), [0, sign * (d / 2 - 0.013), 0.00007], w, 0.018, 'z', 0.67)
    if (sign === 1) a.rotation.z = Math.PI
    const c = decal(b, ruler(d, settings.light), [sign * (w / 2 - 0.013), 0, 0.00008], d, 0.016, 'z', 0.6)
    c.rotation.z = (sign * Math.PI) / 2
    for (let i = -2; i <= 2; i++) {
      cyl(b, m.matte, [i * w * 0.215, (sign * d) / 2, -0.04], 0.006, 0.001, 'y')
      cyl(b, m.steelDark, [i * w * 0.215, sign * (d / 2 + 0.001), -0.04], 0.0045, 0.001, 'y', 6)
    }
    for (const s of [-1, 1]) {
      cyl(b, m.rubber, [s * (w / 2 - 0.075), sign * (d / 2 - 0.06), -0.095], 0.041, 0.044)
    }
  }
  const floor = solid(
    b,
    new T.PlaneGeometry(20, 20),
    basic(settings.light ? 0x9199a8 : 0x0a0b0f),
    [0, 0, -0.1175],
  )
  floor.castShadow = false
  const groundShadow = solid(
    b,
    new T.PlaneGeometry(20, 20),
    new T.ShadowMaterial({ opacity: 0.62, depthWrite: false }),
    [0, 0, -0.1174],
  )
  groundShadow.castShadow = false
  if (settings.rail) {
    const rail = group(b, [0, settings.railY, 0])
    box(rail, m.matte, [0, 0, 0.003], [w - 0.046, 0.083, 0.006], 0.001)
    box(rail, m.graphite, [0, 0, 0.005], [w - 0.048, 0.059, 0.006], 0.001)
    for (const sign of [-1, 1]) {
      box(rail, m.steelDark, [0, 0.033 * sign, 0.009], [w - 0.05, 0.007, 0.006], 0.001)
      box(rail, m.socket, [0, 0.021 * sign, 0.008], [w - 0.05, 0.006, 0.0008])
      box(rail, m.steel, [0, 0.039 * sign, 0.006], [w - 0.05, 0.002, 0.003])
    }
    const ruled = Math.floor((w - 0.06) / 0.05) * 0.05
    decal(rail, ruler(ruled), [0, 0, 0.0082], ruled, 0.024)
  }
  if (settings.axes) {
    const axes = new T.AxesHelper(Math.min(w, d) * 0.35)
    axes.position.z = 0.001
    axes.setColors(new T.Color('#ff6656'), new T.Color('#78dc8b'), new T.Color('#5a9bf6'))
    b.add(axes)
  }
  return b
}
