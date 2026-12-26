import * as T from 'three'
import { catalog, type Part } from '../lab/catalog'
import { footprint, planes, radii, sag } from '../physics/geometry'
import { indexAt } from '../physics/materials'
import { nm } from '../physics/math'
import { band, basic, box, ring, solid, type Metals } from './studio'

function dielectric(c: Part, polyhedron = false) {
  const faces = polyhedron ? planes(c) : []
  const index =
    c.material === 'air'
      ? 1.48
      : ['sf11', 'bk7', 'silica', 'acrylic', 'water'].includes(c.material)
        ? indexAt(c.material, 550 * nm)
        : 1.52
  return new T.ShaderMaterial({
    uniforms: {
      refractiveIndex: { value: index },
      faces: {
        value: Array.from({ length: 6 }, (_, i) =>
          faces[i] ? new T.Vector4(...faces[i].normal, faces[i].offset) : new T.Vector4(),
        ),
      },
      count: { value: faces.length },
    },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      varying vec3 vLocal, vNormal, vEye, vWorldN, vWorldP;
      void main(){
        vLocal=position;
        vNormal=normal;
        vWorldP=(modelMatrix*vec4(position,1.)).xyz;
        vEye=(vWorldP-cameraPosition)*mat3(modelMatrix);
        vWorldN=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorldP,1.);
      }`,
    fragmentShader: `
      uniform vec4 faces[6];
      uniform int count;
      uniform float refractiveIndex;
      varying vec3 vLocal, vNormal, vEye, vWorldN, vWorldP;
      float shine(float d,float radius){return exp(-abs(d)/radius);}
      void main(){
        vec3 n=normalize(vNormal);
        vec3 I=normalize(vEye);
        vec3 R=reflect(normalize(vWorldP-cameraPosition),normalize(vWorldN));
        float edge=pow(1.0-abs(dot(n,I)),3.);
        float fill=clamp(0.48+R.z*.35+R.x*.24,.03,1.);
        float strip=shine(R.x-.17-.24*R.y,.042)+shine(R.z-.77,.035)+.6*shine(R.x+.62,.09);
        vec3 cold=vec3(.50,.78,1.);
        vec3 col=mix(vec3(.025,.068,.12),vec3(.31,.50,.73),fill);
        float alpha=.22+.42*edge;
        float bevel=0.;
        float reflection=0.;
        if(count>0 && gl_FrontFacing){
          // Secondary edges seen along a refracted view ray. This is a display
          // shader only. Experimental propagation is independent of the camera.
          vec3 D=refract(I,n,1./refractiveIndex);
          vec3 p=vLocal;
          for(int bounce=0;bounce<3;bounce++){
            float nearest=100.;
            vec3 hitN=n;
            for(int j=0;j<6;j++){
              if(j>=count) break;
              vec3 m=faces[j].xyz;
              float gap=faces[j].w-dot(m,p);
              if(bounce==0 && dot(m,n)<.98) bevel=max(bevel,shine(gap,.00125));
              float k=dot(D,m);
              if(k>.0001 && gap>.000001 && gap/k<nearest){nearest=gap/k; hitN=m;}
            }
            p+=D*nearest;
            float edgeDist=10.;
            for(int j=0;j<6;j++){
              if(j>=count) break;
              if(dot(faces[j].xyz,hitN)<.98) edgeDist=min(edgeDist,faces[j].w-dot(faces[j].xyz,p));
            }
            float weight=1./(1.+float(bounce));
            reflection+=weight*(.31*shine(edgeDist,.0012)+.08*shine(edgeDist,.009));
            bool internal=dot(D,hitN)<sqrt(1.-1./(refractiveIndex*refractiveIndex));
            if(!internal){
              if(hitN.z<-.9) col*=.28;
              else col+=weight*(.06+.11*abs(p.x*8.))*cold;
              break;
            }
            col+=weight*cold*(.06+.075*step(.25,hitN.y));
            D=reflect(D,hitN);
          }
          alpha=.49+.32*edge+reflection;
          col+=reflection*cold;
          float face=clamp(.42+n.x*.26-n.z*.09,0.,1.);
          col*=mix(vec3(face,.95*face,face),vec3(1.),edge);
          float lightband=shine(vLocal.z-vLocal.x*.28+vLocal.y*.23-.048,.012);
          col+=vec3(.39,.65,1.)*lightband*.36;
        }
        if(!gl_FrontFacing){ alpha*=.52; col*=.65; }
        col+=edge*cold*.49+strip*.56+bevel*vec3(.72,.87,1.);
        alpha+=strip*.32+bevel;
        gl_FragColor=vec4(col,clamp(alpha,0.,.99));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

export function prismOrSlab(parent: T.Group, c: Part) {
  const vs = footprint(c)
  const path = new T.Shape(vs.map((p) => new T.Vector2(p[0], p[1])))
  path.closePath()
  const h = c.params.height
  const geo = new T.ExtrudeGeometry(path, { bevelEnabled: false, depth: h, steps: 1 })
  geo.translate(0, 0, -h / 2)
  const mesh = solid(parent, geo, dielectric(c, true))
  mesh.renderOrder = 2
  const edges = new T.LineSegments(
    new T.EdgesGeometry(geo),
    new T.LineBasicMaterial({
      color: 0xc8eaff,
      transparent: true,
      opacity: 0.59,
      depthWrite: false,
    }),
  )
  edges.renderOrder = 3
  parent.add(edges)
}

function lensGeometry(c: Part) {
  const p = c.params,
    spec = catalog[c.kind],
    flat = spec.model === 'ideal'
  const [r1, r2] = radii(c)
  const radius = p.diameter / 2,
    t = flat ? 0.0009 : p.thickness / 2
  if (spec.axis === 'cylindrical') {
    const outline: T.Vector2[] = []
    for (let i = 0; i <= 48; i++) {
      const y = (i / 24 - 1) * radius
      outline.push(new T.Vector2(-t + sag(r1, y), y))
    }
    for (let i = 48; i >= 0; i--) {
      const y = (i / 24 - 1) * radius
      outline.push(new T.Vector2(t + sag(r2, y), y))
    }
    return new T.ExtrudeGeometry(new T.Shape(outline), { depth: 2 * radius, bevelEnabled: false }).translate(
      0,
      0,
      -radius,
    )
  }
  const profile: T.Vector2[] = []
  for (let i = 0; i <= 32; i++) {
    const r = (radius * i) / 32
    profile.push(new T.Vector2(r, -t + sag(r1, r)))
  }
  for (let i = 32; i >= 0; i--) {
    const r = (radius * i) / 32
    profile.push(new T.Vector2(r, t + sag(r2, r)))
  }
  return new T.LatheGeometry(profile, 72).rotateZ(-Math.PI / 2)
}

export function lens(parent: T.Group, c: Part, m: Metals, preview = false) {
  const rd = c.params.diameter / 2
  const o = solid(parent, lensGeometry(c), dielectric(c))
  o.renderOrder = 2
  const [r1, r2] = radii(c),
    p = c.params
  const t = (p.thickness ?? 0.0018) / 2
  const left = -t + sag(r1, rd),
    right = t + sag(r2, rd)
  if (c.kind === 'cylindrical') {
    if (!preview)
      for (const sign of [-1, 1]) {
        box(parent, m.black, [0, sign * (rd + 0.003), 0], [0.016, 0.006, rd * 2], 0.002)
        box(parent, m.graphite, [0, 0, sign * (rd + 0.003)], [0.016, rd * 2 + 0.012, 0.006], 0.002)
      }
  } else {
    if (!preview) {
      ring(parent, m.graphite, [(left + right) / 2, 0, 0], rd, rd + 0.007, right - left + 0.01)
      band(parent, m.steelDark, [left - 0.005, 0, 0], rd + 0.001, 0.001, 'x')
      band(parent, m.steel, [right + 0.005, 0, 0], rd + 0.001, 0.001, 'x')
      band(parent, m.black, [right + 0.004, 0, 0], rd + 0.005, 0.001, 'x')
    } else {
      band(parent, basic(0xbfeaff, 0.75), [left, 0, 0], rd, 0.00065, 'x')
      band(parent, basic(0xd5eaff, 0.8), [right, 0, 0], rd, 0.00065, 'x')
    }
  }
}
export function mirror(parent: T.Group, c: Part, m: Metals, preview = false) {
  const r = radii(c)[0],
    rd = c.params.diameter / 2
  const splitter = catalog[c.kind].model === 'splitter'
  const profile: T.Vector2[] = []
  for (let i = 0; i <= 40; i++) {
    const y = (rd * i) / 40
    profile.push(new T.Vector2(y, sag(r, y)))
  }
  const glass = splitter ? dielectric(c) : m.silver
  glass.side = T.DoubleSide
  solid(parent, new T.LatheGeometry(profile, 72).rotateZ(-Math.PI / 2), glass)
  ring(parent, m.graphite, [sag(r, rd), 0, 0], rd, rd + (preview ? 0.002 : 0.006), 0.012)
  band(parent, m.steel, [sag(r, rd) - 0.006, 0, 0], rd + 0.0008, 0.001, 'x')
}
export function cube(parent: T.Group, c: Part) {
  const d = c.params.diameter
  const surface = solid(parent, new T.PlaneGeometry(d * Math.SQRT2, d), basic(0x8cceec, 0.55))
  surface.material.side = T.DoubleSide
  surface.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'ZXY')
  surface.renderOrder = 1
  const shell = box(parent, dielectric(c), [0, 0, 0], [d, d, d], 0.001)
  shell.rotation.z = Math.PI / 4
  shell.renderOrder = 2
}
