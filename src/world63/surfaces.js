import * as T from 'three'
import { randomStream } from './model.js'

// A shared, tileable table of independent noise channels for mineral grain,
// leaf litter and wood fibres. No file loads or generated texture assets.
const rng = randomStream(189)
const data = Uint8Array.from({ length: 256 * 256 * 4 }, () => rng(0, 256))
const grain = new T.DataTexture(data, 256, 256)
grain.wrapS = grain.wrapT = T.RepeatWrapping
grain.magFilter = T.LinearFilter
grain.minFilter = T.LinearMipmapLinearFilter
grain.generateMipmaps = true
grain.needsUpdate = true

const shader = {
  turf: `
    float edge = vTrail + (coarse.g-0.5)*0.25 + (detail.g-0.5)*0.18 + (grit.g-0.5)*0.12;
    float dirt = 1.0 - smoothstep(-0.052, 0.06, edge);
    float moss = smoothstep(.57,.86,detail.b*.55+coarse.r*.45);
    float tips = smoothstep(.63,.87,grit.b*.75+detail.g*.25);
    vec3 base = mix(vec3(.092,.156,.002), vec3(.377,.452,.024),
      smoothstep(0.07,0.94,0.56*coarse.r + 0.44*detail.b));
    base *= 0.7 + 0.58*grit.g + 0.3*smoothstep(.76,.92,detail.a);
    base += vec3(.13,.13,.007)*tips;
    base *= 1.-.18*smoothstep(.61,.97,coarse.b);
    base += vec3(.14,.108,.003)*moss;
    dirt *= 1.-smoothstep(-.24,0.,edge)*tips*.94;
    vec3 sand = mix(vec3(.46,.218,.054), vec3(.91,.62,.235), coarse.a*.62 + detail.g*.38);
    diffuseColor.rgb = mix(base, sand * (.83+.33*grit.r), dirt);
    diffuseColor.rgb *= 0.83 + 0.17*smoothstep(0.,.18,abs(edge));
    bump = 0.29;
  `,
  sod: `
    diffuseColor.rgb *= (.60 + .62*detail.r + .24*grit.g) * (.65+.7*coarse.b);
    diffuseColor.rgb += vec3(.25,.23,.04)*smoothstep(.74,.91, detail.g*.65+grit.b*.35);
    bump = 0.35;
  `,
  rock: `
    float strata = noiseAt(vec2(st.x*5.,p.y*24. + coarse.r*1.4)).r;
    diffuseColor.rgb *= .62 + .36*coarse.r + .24*strata + .18*detail.g + .12*grit.g;
    diffuseColor.rgb += vec3(.19,.12,.065) * smoothstep(.735,.86,detail.a*.5+grit.r*.5);
    diffuseColor.rgb *= 1.0-0.29*smoothstep(.75,.92,grit.a*.6+detail.g*.4);
    float chip = smoothstep(.69,.82,grit.g*.35 + detail.a*.65);
    diffuseColor.rgb += vec3(.22,.15,.075)*chip;
    float seed = vSeam.z;
    float u = mix(vSeam.x,1.-vSeam.x,step(.5,fract(seed)));
    float line = vSeam.y - (.37+.27*fract(seed*.4)) + (coarse.r-.5)*.11 + (detail.g-.5)*.055;
    line += (u-.5)*.21*sin(seed*41.);
    float run = smoothstep(.02,.29,fract(seed*.31)) * mix(.37,1.25,step(.8,fract(seed*.32)));
    float mask = (1.-smoothstep(run-.07,run+.07,u))*(1.-smoothstep(.47,.65,axis.y));
    float width = (.016+.026*grit.r)*mask;
    float aa = max(.012,fwidth(line)*.7);
    float gap = 1.-smoothstep(width-aa,width+aa,abs(line));
    float bevel = 1.-smoothstep(.014,.014+aa,abs(line+width+.03));
    diffuseColor.rgb *= 1.-.71*gap*mask;
    diffuseColor.rgb += vec3(.22,.135,.048)*bevel*mask;
    bump = .19;
  `,
  slab: `
    diffuseColor.rgb *= 0.68 + 0.37*coarse.r + 0.22*detail.r + 0.08*grit.a;
    diffuseColor.rgb += vec3(.214,.187,.123)*smoothstep(.65,.85,detail.g*.7+grit.b*.3);
    diffuseColor.rgb *= 1.-.32*smoothstep(.71,.87,grit.a*.5+detail.a*.5);
    bump = .115;
  `,
  wood: `
    float along = (p.y+p.z);
    float knot = sin(p.x*26.+along*3.8);
    float rings = p.x*38.+coarse.r*1.32+knot*.29;
    float lines = noiseAt(vec2(rings,1.75*along)).r;
    lines += .34*sin(rings*3.8)+.12*sin(8.23*rings);
    diffuseColor.rgb *= .57+.34*coarse.r+.42*lines+.12*grit.a;
    diffuseColor.rgb *= 1.-.27*smoothstep(.8,.96,noiseAt(vec2(rings*.57,along*2.)).a);
    bump = .106;
  `,
}

export function surface(type, color = 0xffffff) {
  const mat = new T.MeshStandardMaterial({
    color, vertexColors: type === 'sod' || type === 'rock', roughness: type === 'sod' ? .46 : .66,
  })
  mat.userData.localGrain = type === 'wood' || type === 'slab'
  mat.customProgramCacheKey = () => type
  mat.onBeforeCompile = program => {
    program.uniforms.grain = { value: grain }
    const trail = type === 'turf'
    const rock = type === 'rock'
    program.vertexShader = `varying vec3 vLocal;
      ${rock ? 'attribute vec3 seam; varying vec3 vSeam;' : ''}
      ${trail ? 'attribute float trail; varying float vTrail;' : ''}
    ` + program.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vLocal = position;
      ${rock ? 'vSeam = seam;' : ''}
      ${trail ? 'vTrail = trail;' : ''}
    `)
    program.fragmentShader = `
      varying vec3 vLocal;
      ${rock ? 'varying vec3 vSeam;' : ''}
      ${trail ? 'varying float vTrail;' : ''}
      uniform sampler2D grain;
      vec4 noiseAt(vec2 st) { return texture2D(grain, (st + .5) / 256.); }
    ` + program.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = vLocal;
      vec3 axis = abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
      vec2 st = p.xz;
      if (axis.y < .57) st = vec2(p.x + p.z*sign(p.x*p.z)*.49, p.y);
      if (axis.x > .74) st = p.zy;
      vec4 coarse = noiseAt(st*3.8);
      vec4 detail = noiseAt(st*18.+coarse.rg*.95);
      vec4 grit = noiseAt(st*60.);
      float bump;
      ${shader[type]}
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      normal = normalize(normal + ((grit.rgb-.5) + .65*(detail.rgb-.5))*bump);
    `).replace('#include <opaque_fragment>', `
      ${trail ? 'outgoingLight = totalDiffuse + .15 * totalSpecular;' : ''}
      vec3 n = inverseTransformDirection(normal,viewMatrix);
      vec3 v = inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      float spec = pow(max(0.,dot(n,normalize(v + normalize(vec3(.92,1.,-.48))))),64.);
      outgoingLight += vec3(1.,.93,.65) * spec * (.37+.43*grit.a)
          * ${trail ? '.044' : '1.'};
      #include <opaque_fragment>
    `)
  }
  return mat
}
