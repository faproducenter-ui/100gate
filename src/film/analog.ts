import * as T from 'three';

/**
 * The camcorder's picture. The scene is drawn into a render target (see quality.ts for its size), then one full-screen pass scales it up,
 * sharpens it and adds a light touch of lens: a slight bulge, a little colour fringing at the edges, fine grain, a soft vignette and a cold
 * grade in the shadows. The security monitor asks for the heavy tape look instead (`nv`): scan lines, smear, strong bulge.
 * Tone mapping and the sRGB encode are done here, because a render target does not get them from the renderer.
 */
/** how much the lens bulges the player's own picture */
const LENS = .022;
/** Where a point of the undistorted picture (-1..1) is really drawn: the inverse of the bulge in the shader below. */
export function throughLens(x: number, y: number): [number, number] {
  let ux = x, uy = y;
  for (let i = 0; i < 3; i++) { const k = (1 + LENS * (ux * ux + uy * uy)) / (1 + 2 * LENS); ux = x / k; uy = y / k; }
  return [ux, uy];
}
const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }
`;
const FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uRes;
  uniform float uTime, uGrain, uAberr, uScan, uCurve, uVig, uFlicker, uSat, uExposure, uBlack, uFade, uFlash, uNV, uCut, uSmear, uSharp, uBloom, uSoft;
  varying vec2 vUv;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec3 aces(vec3 x) { const float a = 2.51, b = .03, c = 2.43, d = .59, e = .14; return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0., 1.); }
  void main() {
    vec2 uv = vUv * 2. - 1.;
    float r2 = dot(uv, uv);
    uv *= (1. + uCurve * r2) / (uNV > .5 ? 1. : 1. + 2. * uCurve);     // the glass bulges; the player's picture is scaled so that no black corners show
    vec2 st = uv * .5 + .5;
    if (st.x < 0. || st.x > 1. || st.y < 0. || st.y > 1.) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
    if (uNV > .5) st.x += (hash(vec2(floor(st.y * 160.), floor(uTime * 22.))) - .5) * .0042 * (1. + uCut * 7.);   // the signal wobbles, hard when the camera is switching
    vec2 dir = st - .5;
    float ab = uAberr * (.35 + length(dir) * 1.9);                // colour fringing grows toward the edges
    vec3 col;
    col.r = texture2D(tDiffuse, st + dir * ab).r;
    col.g = texture2D(tDiffuse, st).g;
    col.b = texture2D(tDiffuse, st - dir * ab).b;
    // a little horizontal smear, as a tape or a cheap sensor gives
    vec2 px = vec2(1. / uRes.x, 0.);
    if (uSmear > 0. || uSharp > 0.) {
      vec2 py = vec2(0., 1. / uRes.y);
      vec3 side = .5 * (texture2D(tDiffuse, st - px).rgb + texture2D(tDiffuse, st + px).rgb);
      vec3 updn = .5 * (texture2D(tDiffuse, st - py).rgb + texture2D(tDiffuse, st + py).rgb);
      col = mix(col, side, uSmear);
      // unsharp mask, held inside a fraction of the pixel's own brightness so that lamps and flames get no dark halo
      vec3 edge = (col - .5 * (side + updn)) * uSharp, lim = col * .35 + .004;
      col = max(col + clamp(edge, -lim, lim), 0.);
    }
    if (uSoft > 0.) {   // eyes that do not hold the picture any more: every lamp swims into a disc
      vec3 sum = vec3(0.); float wsum = 0.;
      for (int i = 0; i < 28; i++) {
        float a = float(i) * 2.39996, rad = sqrt((float(i) + .5) / 28.) * uSoft;
        vec3 c = texture2D(tDiffuse, st + vec2(cos(a) * uRes.y / uRes.x, sin(a)) * rad).rgb; c = min(c, vec3(6.));
        float w = 1. + dot(c, vec3(.33)) * 1.5; sum += c * w; wsum += w;
      }
      col = mix(col, sum / wsum, smoothstep(0., .006, uSoft));
    }
    float flick = 1. + uFlicker * ((hash(vec2(floor(uTime * 24.), 3.)) - .5) * .8 + sin(uTime * 7.3) * .35);
    if (uBloom > 0.) {   // a cheap bloom: the bright edges (lamps, sign, gauges) bleed into their surroundings
      vec3 glow = vec3(0.);
      for (int i = 0; i < 8; i++) {
        float a = float(i) * .785398;
        vec2 o = vec2(cos(a), sin(a)) * 2.6 / uRes;
        vec3 c = texture2D(tDiffuse, st + o).rgb;
        glow += max(c - vec3(.8), 0.);
      }
      col += glow * uBloom;
    }
    col *= uExposure * flick;
    col = aces(col);
    float l = dot(col, vec3(.299, .587, .114));
    col = mix(vec3(l), col, uSat);                                // pulled-down saturation
    col = mix(col * vec3(.80, .97, 1.10), col * vec3(1.0, 1.0, .99), smoothstep(.08, .55, l));   // the shadows go cold blue-green, a flame stays warm
    col = pow(col, vec3(1.04));
    col = max(col - uBlack, 0.);                                  // deep blacks
    float row = floor(st.y * uRes.y);
    col *= 1. - uScan * (.55 * mod(row, 2.) + .25 * (.5 + .5 * sin(st.y * uRes.y * 6.2831)));
    float n = hash(uNV > .5 ? floor(st * uRes) + floor(uTime * 24.) * 17.3 : gl_FragCoord.xy + floor(mod(uTime, 60.) * 24.) * 31.7);
    col *= 1. + (n - .5) * uGrain * 2.4;                          // grain rides on the signal instead of speckling the blacks
    col += (n - .5) * uGrain * (uNV > .5 ? .07 : .025);
    float v = smoothstep(1.12, .30, length(dir) * 1.32);
    col *= mix(1., v, uVig);
    col = pow(max(col, 0.), vec3(1. / 2.2));
    if (uNV > .5) {    // a night-vision security camera: green phosphor, amplified noise, a rolling band, the odd dropout
      float l = dot(col, vec3(.299, .587, .114));
      float nn = hash(floor(st * uRes) + floor(uTime * 30.) * 7.7);
      col = vec3(.10, 1., .26) * (pow(clamp(l, 0., 1.), .72) * 1.5 + (nn - .5) * (.16 + uCut * .5));
      float band = smoothstep(.94, 1., sin(st.y * 3.2 - uTime * 1.6)) * .14;
      col += vec3(.04, .22, .06) * band;
      float drop = step(.995, hash(vec2(floor(st.y * 90.), floor(uTime * 9.)))) * .6;
      col = mix(col, vec3(.1, .55, .2) * nn, max(drop, uCut * step(.5, nn) * .5));
    }
    col = mix(col * uFade, vec3(1.), uFlash);                     // fades (the opening) and the white flash
    gl_FragColor = vec4(col, 1.);
  }
`;

export class AnalogPass {
  private readonly rt = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, magFilter: T.LinearFilter, minFilter: T.LinearFilter, depthBuffer: true, generateMipmaps: false, samples: 4 });
  private readonly mat: T.ShaderMaterial;
  private readonly screen = new T.Scene();
  private readonly cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private lowHeight = 480;
  constructor() {
    this.mat = new T.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { tDiffuse: { value: this.rt.texture }, uRes: { value: new T.Vector2(2, 2) }, uTime: { value: 0 }, uGrain: { value: .06 }, uAberr: { value: .0042 },
        uScan: { value: .22 }, uCurve: { value: .07 }, uVig: { value: .92 }, uFlicker: { value: .035 }, uSat: { value: .7 }, uExposure: { value: 1.0 }, uBlack: { value: .012 }, uFade: { value: 1 }, uFlash: { value: 0 }, uNV: { value: 0 }, uCut: { value: 0 }, uSmear: { value: 0 }, uSharp: { value: .5 }, uBloom: { value: .09 }, uSoft: { value: 0 } },
    });
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.mat); quad.frustumCulled = false; this.screen.add(quad);
  }
  /** Exposure before the tone curve (the gas station's night needs more than the lit rooms). */
  /** Builds the shaders of a scene in the background, for this picture and not for the canvas: they differ, and the wrong ones would all be built again in the first frame. */
  compile(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.Camera) {
    const before = renderer.getRenderTarget(); renderer.setRenderTarget(this.rt);
    try { return renderer.compileAsync(scene, camera); } finally { renderer.setRenderTarget(before); }
  }
  setExposure(e: number) { this.mat.uniforms.uExposure!.value = e; }
  /** how much of the darkest tones is cut to black */
  setBlack(b: number) { this.mat.uniforms.uBlack!.value = b; }
  /** how far the eyes are out of focus, in heights of the picture */
  setSoft(k: number) { this.mat.uniforms.uSoft!.value = k; }
  private saturation = 1;
  setSaturation(k: number) { this.saturation = k; }
  /** Antialiasing samples of the picture (0 on weak hardware) and whether bright things glow. */
  setDetail(samples: number) { if (this.rt.samples !== samples) { this.rt.samples = samples; this.rt.dispose(); } this.mat.uniforms.uBloom!.value = samples ? .09 : 0; }
  /** Size of the output in CSS pixels and the height of the low-resolution picture. */
  resize(w: number, h: number, lowHeight = 480) {
    this.lowHeight = lowHeight;
    const lw = Math.max(2, Math.round(lowHeight * w / h));
    if (this.rt.width !== lw || this.rt.height !== lowHeight) this.rt.setSize(lw, lowHeight);
    (this.mat.uniforms.uRes!.value as T.Vector2).set(lw, lowHeight);
  }
  /** strength scales every artefact (the menu uses less than the game; a dying battery more). */
  /** view: where on the canvas the picture goes (CSS px from the top left); the rest stays black (the security monitor's screen inside its housing) */
  render(renderer: T.WebGLRenderer, draw: () => void, time: number, strength = 1, fade = 1, flash = 0, nv = 0, cut = 0, view?: { x: number; y: number; w: number; h: number }) {
    const u = this.mat.uniforms;
    const tape = nv > 0;   // the security monitor: an old tape on an old tube
    u.uTime!.value = time; u.uGrain!.value = (tape ? .06 : .020) * strength; u.uAberr!.value = (tape ? .0042 : .0008) * strength; u.uScan!.value = (tape ? .22 : .014) * strength;
    u.uCurve!.value = tape ? .07 * strength : LENS; u.uVig!.value = (tape ? .92 : .62) * Math.min(1.2, strength); u.uFlicker!.value = (tape ? .035 : .010) * strength; u.uSat!.value = (1 - (tape ? .32 : .10) * strength) * this.saturation;
    u.uSmear!.value = tape ? .22 : 0; u.uSharp!.value = tape ? 0 : .5;
    u.uFade!.value = fade; u.uFlash!.value = flash; u.uNV!.value = nv; u.uCut!.value = cut;
    renderer.setRenderTarget(this.rt); renderer.clear(); draw();
    renderer.setRenderTarget(null); renderer.clear();
    if (view) {
      const size = renderer.getSize(new T.Vector2());
      renderer.setViewport(view.x, size.y - view.y - view.h, view.w, view.h); renderer.render(this.screen, this.cam); renderer.setViewport(0, 0, size.x, size.y);
    } else renderer.render(this.screen, this.cam);
  }
  dispose() { this.rt.dispose(); this.mat.dispose(); }
}
