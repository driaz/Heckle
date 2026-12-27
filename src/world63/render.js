import * as T from 'three'
import { sky } from './sky.js'

const vertexShader = `
  varying vec2 coord;
  void main() {
    coord = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`

const common = `
  varying vec2 coord;
  uniform sampler2D depths;
  uniform float zoom;
  const int taps = PLAY ? (BASELINE ? 10 : 20) : 40;
  uniform mat4 inverseProjection;
  uniform vec2 resolution;
  #define pixel (1. / resolution)
  vec3 positionAt(vec2 uv) {
    // Use the centre of the same texel that supplied the nearest depth.
    // Otherwise a subpixel offset can look like a crease on a smooth face.
    if (PLAY && !BASELINE) uv = (floor(uv*resolution) + .5)*pixel;
    vec4 q = inverseProjection * vec4(uv*2.-1., texture2D(depths, uv).r*2.-1., 1.);
    return q.xyz/q.w;
  }
`

// Reconstruct the normal using the nearer depth derivative on each axis.
// Gather at two scales for the contact and the wider pool of indirect shade.
const occlusion = common + `
  void main() {
    vec3 p = positionAt(coord);
    if (PANORAMA ? texture2D(depths,coord).r >= 1. : p.z < -90.) { gl_FragColor = vec4(1.); return; }
    vec3 a = positionAt(coord + vec2(pixel.x,0.)) - p;
    vec3 b = p - positionAt(coord - vec2(pixel.x,0.));
    vec3 c = positionAt(coord + vec2(0.,pixel.y)) - p;
    vec3 d = p - positionAt(coord - vec2(0.,pixel.y));
    vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a:b, abs(c.z) < abs(d.z) ? c:d));
    float phase = 6.283 * fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))));
    vec2 dir = vec2(cos(phase),sin(phase));
    float ao = 0.;
    for (int i = 0; i < taps; ++i) {
      dir = mat2(-.73737,.67549,-.67549,-.73737)*dir;
      float radius = (float(i)+.6)/float(taps);
      vec2 offset = dir*pixel*(2. + (PANORAMA ? radius*radius*24.*zoom : radius*radius*1170.*(resolution.y/941.)/-p.z));
      vec3 delta = positionAt(coord + offset) - p;
      float dist = length(delta);
      ao += max(0., dot(n,delta)/max(.001,dist) - .075)*(1.-smoothstep(.05,.98,dist));
    }
    gl_FragColor = vec4(vec3(exp(-5.1*ao/float(taps))),1.);
  }
`

const composite = common + `
  uniform sampler2D frame, shade, sky;
  uniform mat4 world;
  uniform bool diorama;
  // Keep the middle course in focus. The very close rim falls just outside
  // the focal plane. The inspection views bypass the lens filter.
  vec4 lens(vec2 uv, float distanceToEye) {
    vec4 center = texture2D(frame,uv);
    if (!diorama || distanceToEye>70.) return center;
    float radius = 1.84*(1.-smoothstep(12.2,17.7,distanceToEye))
      + .58*smoothstep(25.,34.,distanceToEye);
    if (radius<.05) return center;
    vec4 sum = center;
    for (int i=0;i<12;i++) {
      float t = float(i)+.5;
      vec2 delta = pixel*vec2(cos(t*2.4),sin(t*2.4))*sqrt(t/12.)*radius;
      sum += texture2D(frame,uv+delta);
    }
    return sum/13.;
  }
  vec3 clouds(vec2 uv) {
    if (PLAY) return texture2D(sky,uv).rgb;
    vec3 result = vec3(0.);
    float weight = 0.;
    for (int j=-3;j<=3;j++) for (int i=-3;i<=3;i++) {
      vec2 p = vec2(float(i),float(j));
      float w = exp(-dot(p,p)*.24);
      result += texture2D(sky,uv+p*pixel*(PANORAMA ? .969 : 1.8)).rgb*w;
      weight += w;
    }
    return result/weight;
  }
  void main() {
    vec3 p = positionAt(coord);
    vec4 raw = lens(coord,-p.z);
    // Puffball tags the half-float target with extra premultiplied weight.
    // Resolve subpixel hairs together without blurring the face or scenery.
    float fur = clamp(raw.a-1.,0.,1.);
    if (fur > 0.) {
      vec4 soft = raw*2.;
      for (int i = 0; i < 4; ++i) {
        vec2 dir = vec2(i < 2 ? -1. : 1., i%2 == 0 ? -1. : 1.);
        vec4 tap = texture2D(frame,coord+dir*pixel*.88);
        soft += tap.a > 1. ? tap : raw;
      }
      raw = mix(raw,soft/6.,min(1.,fur*1.6));
    }
    vec3 air = clouds(coord);
    float ao = 0., weights = 0.;
    const int extent = PLAY ? 1 : 2;
    for (int j=-extent;j<=extent;j++) for (int i=-extent;i<=extent;i++) {
      vec2 delta = vec2(float(i),float(j));
      vec2 q = coord+pixel*delta;
      float w = exp(-dot(delta,delta)*.32-abs(p.z-positionAt(q).z)*17.);
      weights += w;
      ao += texture2D(shade,q).r*w;
    }
    // Keep soft contact shade without dark creases between individual fibres.
    vec3 rgb = (raw.rgb / max(.01,raw.a)) * pow(ao/weights,mix(1.45,.24,fur));
    float lum = dot(rgb,vec3(.2126,.7152,.0722));
    rgb = mix(vec3(lum),rgb,1.065);
    rgb = max(rgb,vec3(0.));
    // Soft light leaking from small, bright highlights.
    vec3 glow = vec3(0.);
    if (!PLAY) for (int i=0;i<24;i++) {
      float t = float(i)+.5;
      vec2 offset = vec2(cos(t*2.4),sin(t*2.4))*sqrt(t)*2.5*pixel;
      vec3 sampleColor = texture2D(frame,coord+offset).rgb;
      glow += max(vec3(0.),min(sampleColor,vec3(3.))-vec3(.83));
    }
    rgb += glow*(.24/24.);
    // Gradual highlight shoulder keeps white flowers and metal glints bright.
    vec3 excess = max(vec3(0.),rgb-.78);
    rgb = min(vec3(.78),rgb) + .22*(1.-exp(-excess*4.55));
    rgb = sRGBTransferOETF(vec4(rgb,1.)).rgb;
    vec3 q = (world*vec4(p,1.)).xyz;
    float mist = .062*smoothstep(19.,43.,-p.z) + .32*smoothstep(1.8,5.9,-q.y);
    float shade = 1.-smoothstep(.035,.22,lum);
    mist += .082*shade*smoothstep(15.,27.,-p.z) + .036*shade;
    if (PANORAMA) {
      mist = .009+.059*shade+.039*smoothstep(58.,82.,-p.z)
        + .215*smoothstep(.0,5.5,-q.y);
      // The underside of the large near island sinks into the cloud layer.
      mist += .264*smoothstep(4.3,6.8,-q.y);
      rgb *= vec3(1.014,1.006,.993);
    }
    rgb += vec3(.001,.006,.011)*shade;
    rgb = mix(rgb, vec3(.45,.68,.91),mist);
    vec3 result = mix(air, rgb, min(1.,raw.a));
    gl_FragColor = vec4(result,1.);
  }
`

export function createRenderer(renderer, scene, camera, play = false, compareBaseline = false) {
  // The old game settings are only available to the local A/B test.
  const baseline = import.meta.env.DEV && play && compareBaseline
  const resolution = new T.Vector2(1672, 941)
  const target = new T.WebGLRenderTarget(1672, 941, {
    type: T.HalfFloatType, samples: baseline ? 0 : 4, depthTexture: new T.DepthTexture(1672, 941),
  })
  const shade = new T.WebGLRenderTarget(1672, 941, { depthBuffer: false })
  renderer.info.autoReset = false
  renderer.setClearColor(0, 0)
  // Only the camera moves. The sun's shadow map is independent of the view.
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const quad = new T.PlaneGeometry(2, 2)
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  function pass(fragmentShader, uniforms = {}) {
    const material = new T.ShaderMaterial({
      defines: {
        PLAY: play ? 'true' : 'false',
        BASELINE: baseline ? 'true' : 'false',
        PANORAMA: camera.isOrthographicCamera ? 'true' : 'false',
      },
      vertexShader, fragmentShader, depthTest: false, depthWrite: false,
      uniforms: {
        resolution: { value: resolution },
        depths: { value: target.depthTexture },
        zoom: { value: camera.zoom },
        inverseProjection: { value: camera.projectionMatrixInverse },
        ...uniforms,
      },
    })
    return new T.Mesh(quad, material)
  }
  const ao = pass(occlusion)
  const backdrop = sky(camera.isOrthographicCamera)
  const openingPosition = camera.position.clone()
  const final = pass(composite, {
    frame: { value: target.texture }, shade: { value: shade.texture },
    sky: { value: backdrop }, world: { value: camera.matrixWorld },
    diorama: { value: false },
  })
  function draw() {
    renderer.info.reset()
    ao.material.uniforms.zoom.value = camera.zoom
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(shade)
    renderer.render(ao, flat)
    renderer.setRenderTarget(null)
    // The depth-of-field distances are calibrated for the opening wide shot.
    final.material.uniforms.diorama.value = openingPosition.z === 0 &&
      camera.position.distanceToSquared(openingPosition) < 1e-10
    renderer.render(final, flat)
  }
  function dispose() {
    ao.material.dispose()
    final.material.dispose()
    backdrop.dispose()
    quad.dispose()
    target.dispose()
    shade.dispose()
  }
  function resize(width, height) {
    target.setSize(width, height)
    if (baseline) {
      shade.setSize(Math.ceil(width/2), Math.ceil(height/2))
      return
    }
    // Match the depth and occlusion grids even at odd viewport sizes.
    resolution.set(width, height)
    shade.setSize(width, height)
  }
  return { draw, dispose, resize }
}
