import * as T from 'three'
import { randomStream } from './model.js'

// A shared, tileable table of independent noise channels for mineral grain,
// leaf litter and wood fibres. No file loads or generated texture assets.
const rng = randomStream(189)
const data = Uint8Array.from({ length: 256 * 256 * 4 }, () => rng(0, 256))
export const grain = new T.DataTexture(data, 256, 256)
grain.wrapS = grain.wrapT = T.RepeatWrapping
grain.magFilter = T.LinearFilter
grain.minFilter = T.LinearMipmapLinearFilter
grain.generateMipmaps = true
grain.needsUpdate = true

const shader = {
  turf: `
    // Broad changes in turf colour with short, broken edges at the trail.
    vec4 patchColor = noiseAt(st*1.38 + .32*coarse.gb);
    float edge = vTrail + dot(vec3(coarse.g,detail.g,grit.g)-.5,vec3(.308,.262,.176));
    float dirt = 1.-smoothstep(-.028,.024,edge);
    float broad = smoothstep(.1,.92,.75*patchColor.r + .25*coarse.r);
    vec3 base = mix(vec3(.179,.235,.018),vec3(.331,.412,.043),broad);
    base *= .79 + .215*detail.b + .143*grit.r;
    // Low blades catch light in short groups rather than uniform speckle.
    vec2 bladeUV = mat2(.83,.56,-.56,.83)*st;
    vec4 blade = noiseAt(bladeUV*vec2(26.,68.) + detail.bg*1.63);
    float tips = smoothstep(.57,.92,blade.r*.77 + detail.g*.23);
    float tuftMask = smoothstep(.27,.76,coarse.g*.7 + patchColor.g*.3);
    base += vec3(.32,.266,.026)*tips*tuftMask;
    base *= 1.-.175*tuftMask*smoothstep(.57,.93,blade.a);
    base += vec3(.38,.302,.035)*smoothstep(.683,.832,grit.b*.64+detail.a*.36);
    vec3 sand = mix(vec3(.413,.192,.039),vec3(.9,.571,.193),
      .3*patchColor.a+.44*coarse.b+.26*detail.g);
    sand *= .91+.17*grit.r;
    // Small oval depressions with a dark inner wall and a lit, broken lip.
    vec2 cell = st*vec2(7.7,10.3);
    vec4 seed = noiseAt(floor(cell));
    vec2 delta = (fract(cell)-.5) + (seed.rg-.5)*.42;
    float radius = length(delta + .102*(grit.rg-.5));
    float pit = (1.-smoothstep(.071,.27,radius))*smoothstep(.56,.77,seed.b);
    sand *= 1.-pit*(.32+.29*smoothstep(-.08,.05,delta.x));
    sand += vec3(.225,.157,.064)*pit*(1.-smoothstep(-.065,0.,delta.x));
    diffuseColor.rgb = mix(base,sand,dirt);
    diffuseColor.rgb *= .8+.2*smoothstep(.0,.104,abs(edge));
    bump = mix(.133,.185,dirt);
  `,
  sod: `
    diffuseColor.rgb *= (.78 + .32*detail.r + .15*grit.g) * (.82+.36*coarse.b);
    diffuseColor.rgb += vec3(.37,.32,.044)*smoothstep(.696,.873, detail.g*.65+grit.b*.35);
    if (isOrthographic) {
      diffuseColor.rgb *= vec3(1.027,1.072,1.018);
      diffuseColor.rgb += vec3(.156,.144,.014)*smoothstep(.61,.91,coarse.g*.58+detail.r*.42);
    }
    bump = 0.282;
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
    // Moss catches in damp, shaded pockets on the vertical risers.
    float moss = (1.-smoothstep(.36,.81,axis.y))*smoothstep(.55,.79,
      .61*coarse.g + .27*detail.g + .12*grit.b);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.235,.255,.048), .57*moss);
    bump = .15;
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

// The height within each rock stack controls the cool skylight scattered
// up from the cloud layer. The opposite, warm bounce faces the sun.
const cliffLight = `
  float lightSide = smoothstep(-.52, .85, n.x + .29*n.z);
  float low = smoothstep(.32, 1.016, vSeam.w);
  float skyFill = low * (1.-.51*lightSide);
  outgoingLight *= vec3(1.03,1.095,1.013);
  outgoingLight += diffuseColor.rgb * vec3(.307,.318,.127) * lightSide * (1.-.92*low);
  outgoingLight += vec3(.018,.014,.009) * (1.-lightSide) * (1.-low);
  outgoingLight = mix(outgoingLight, vec3(.143,.321,.531), .18*skyFill);
  if (isOrthographic) {
    // In the high islands the cloud bounce reaches even the sunlit face.
    float falloff = smoothstep(.21,.94,vSeam.w);
    outgoingLight *= mix(vec3(.97,1.,1.03),vec3(.75,.79,.89),falloff);
    outgoingLight = mix(outgoingLight,vec3(.126,.283,.514),falloff*(.19-.064*lightSide));
  }
`

export function surface(type, color = 0xffffff) {
  const mat = new T.MeshStandardMaterial({
    color, vertexColors: type === 'sod' || type === 'rock', roughness: type === 'sod' ? .46 : .66,
  })
  mat.userData.localGrain = type === 'wood'
  mat.customProgramCacheKey = () => type
  mat.onBeforeCompile = program => {
    program.uniforms.grain = { value: grain }
    const wood = type === 'wood'
    const trail = type === 'turf'
    const rock = type === 'rock'
    program.vertexShader = `varying vec3 vLocal;
      ${wood ? 'attribute vec3 timber;' : ''}
      ${rock ? 'attribute vec4 seam; varying vec4 vSeam;' : ''}
      ${trail ? 'attribute float trail; varying float vTrail;' : ''}
    ` + program.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vLocal = ${wood ? 'timber' : 'position'};
      ${rock ? 'vSeam = seam;' : ''}
      ${trail ? 'vTrail = trail;' : ''}
    `)
    program.fragmentShader = `
      varying vec3 vLocal;
      ${rock ? 'varying vec4 vSeam;' : ''}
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
      ${rock ? cliffLight : ''}
      ${type === 'slab' ? 'outgoingLight += diffuseColor.rgb * vec3(.19,.134,.055) * (1.-abs(n.y));' : ''}
      vec3 v = inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      float spec = pow(max(0.,dot(n,normalize(v + normalize(vec3(.92,1.,-.48))))),64.);
      outgoingLight += vec3(1.,.93,.65) * spec * (.36+.45*grit.a)
          * ${trail ? '.044' : '1.'};
      #include <opaque_fragment>
    `)
  }
  return mat
}
