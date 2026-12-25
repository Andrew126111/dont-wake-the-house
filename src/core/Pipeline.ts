import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CONFIG } from '../config';
import { LIGHT_FIELD_GLSL, lightField } from '../fx/lightField';

const VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const BLOOM_LEVELS = 5;

const shader = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: Partial<THREE.ShaderMaterialParameters> = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

/** Scene -> light shafts (a third of the size) -> bloom -> tone map, grade, vignette and grain. */
export class Pipeline {
  readonly renderer: THREE.WebGLRenderer;
  private scene: THREE.WebGLRenderTarget;
  private volume: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private quad = new FullScreenQuad();

  private volumeMat = shader(/* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tDepth;
    uniform mat4 uInvViewProj;
    uniform vec3 uCam;
    uniform float uTime, uFrame;
    ${LIGHT_FIELD_GLSL}
    void main() {
      vec4 h = uInvViewProj * vec4(vec3(vUv, texture2D(tDepth, vUv).x) * 2.0 - 1.0, 1.0);
      vec3 ray = h.xyz / h.w - uCam;
      float len = length(ray);
      ray /= len;
      float dt = min(len, 7.5) / float(${CONFIG.post.volumeSteps});
      float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * uFrame, vec2(0.06711056, 0.00583715))));
      float moon = 0.0, flash = 0.0;
      for (int i = 0; i < ${CONFIG.post.volumeSteps}; i++) {
        vec3 p = uCam + ray * dt * (float(i) + jitter);
        float haze = 0.8 + 0.2 * sin(p.x * 2.3 + uTime * 0.11) * sin(p.y * 2.9 - uTime * 0.07 + p.z * 1.7);
        moon += moonShaft(p) * haze;
        flash += flashBeam(p) * haze;
      }
      gl_FragColor = vec4((uMoonTint * moon * ${CONFIG.post.moonShaft.toFixed(4)} + uFlashTint * flash * ${CONFIG.post.flashShaft.toFixed(4)}) * dt, 1.0);
    }`, {
    ...lightField,
    tDepth: { value: null }, uInvViewProj: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uFrame: { value: 0 },
  });

  private downMat = shader(/* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tMap; uniform vec2 uTexel; uniform float uThreshold;
    vec3 tap(vec2 o) { return min(texture2D(tMap, vUv + o * uTexel).rgb, vec3(12.0)); }
    void main() {
      vec3 c = tap(vec2(0.0)) * 0.25;
      c += (tap(vec2(-1.0)) + tap(vec2(1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0))) * 0.125;
      c += (tap(vec2(-2.0, 0.0)) + tap(vec2(2.0, 0.0)) + tap(vec2(0.0, -2.0)) + tap(vec2(0.0, 2.0))) * 0.0625;
      if (uThreshold > 0.0) {
        float l = max(c.r, max(c.g, c.b));
        c *= max(l - uThreshold, 0.0) / max(l, 1e-4);
      }
      gl_FragColor = vec4(c, 1.0);
    }`, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0 } });

  private upMat = shader(/* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tMap; uniform vec2 uTexel;
    void main() {
      vec3 c = texture2D(tMap, vUv).rgb * 0.25;
      for (int i = 0; i < 4; i++) {
        vec2 d = vec2(i < 2 ? -1.0 : 1.0, i % 2 == 0 ? -1.0 : 1.0);
        c += texture2D(tMap, vUv + d * uTexel).rgb * 0.0625;
        c += texture2D(tMap, vUv + (i < 2 ? vec2(d.y, 0.0) : vec2(0.0, d.y)) * uTexel).rgb * 0.125;
      }
      gl_FragColor = vec4(c, 1.0);
    }`, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });

  private finalMat = shader(/* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tScene, tVolume, tBloom;
    uniform vec2 uVolTexel;
    uniform float uExposure, uBloom, uVignette, uGrain, uTime, uAspect, uBrightness;
    vec3 aces(vec3 v) {
      v = mat3(0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * v;
      v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
      return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * v, 0.0, 1.0);
    }
    float hash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    void main() {
      vec3 c = texture2D(tScene, vUv).rgb;
      // Blur the dithered shafts a little while upsampling.
      vec3 vol = vec3(0.0);
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++)
        vol += texture2D(tVolume, vUv + vec2(x, y) * uVolTexel).rgb;
      c += vol / 9.0;
      c += texture2D(tBloom, vUv).rgb * uBloom;
      c = aces(c * uExposure * uBrightness);
      c = mix(c, vec3(0.022, 0.032, 0.068), (1.0 - smoothstep(0.0, 0.22, max(c.r, max(c.g, c.b)))) * 0.3);
      vec2 d = (vUv - 0.5) * vec2(mix(1.0, uAspect, 0.45), 1.0);
      c *= 1.0 - uVignette * smoothstep(0.12, 0.95, dot(d, d) * 2.4);
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      float n = hash(gl_FragCoord.xy + fract(uTime * 7.13) * 511.0) - 0.5;
      c += n * uGrain * (1.0 - 0.6 * dot(c, vec3(0.3333)));
      gl_FragColor = vec4(c, 1.0);
    }`, {
    tScene: { value: null }, tVolume: { value: null }, tBloom: { value: null }, uVolTexel: { value: new THREE.Vector2() },
    uExposure: { value: CONFIG.post.exposure }, uBloom: { value: CONFIG.post.bloom }, uVignette: { value: CONFIG.post.vignette },
    uGrain: { value: CONFIG.post.grain }, uTime: { value: 0 }, uAspect: { value: 1 }, uBrightness: { value: 1 },
  });

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;
    const hdr = { type: THREE.HalfFloatType, depthBuffer: false };
    this.scene = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
    this.volume = new THREE.WebGLRenderTarget(1, 1, hdr);
    for (let i = 0; i < BLOOM_LEVELS; i++) this.mips.push(new THREE.WebGLRenderTarget(1, 1, hdr));
  }

  resize(w: number, h: number, scale = 1) {
    const pr = Math.min(devicePixelRatio, CONFIG.render.maxPixelRatio) * scale;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    const pw = Math.max(2, Math.floor(w * pr)), ph = Math.max(2, Math.floor(h * pr));
    this.scene.setSize(pw, ph);
    const half = (n: number, k: number) => Math.max(1, Math.floor(n / 2 ** k));
    this.volume.setSize(Math.max(1, Math.floor(pw / 3)), Math.max(1, Math.floor(ph / 3))); // soft enough that a third is plenty
    this.mips.forEach((m, i) => m.setSize(half(pw, i + 1), half(ph, i + 1)));
    this.finalMat.uniforms.uAspect.value = w / h;
    this.finalMat.uniforms.uVolTexel.value.set(1 / this.volume.width, 1 / this.volume.height);
  }

  private pass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.quad.render(this.renderer);
  }

  /** Per-frame look: danger darkens the edges and roughens the grain. */
  setLook(l: { vignette?: number; grain?: number; brightness?: number }) {
    const u = this.finalMat.uniforms;
    if (l.vignette !== undefined) u.uVignette.value = l.vignette;
    if (l.grain !== undefined) u.uGrain.value = l.grain;
    if (l.brightness !== undefined) u.uBrightness.value = l.brightness;
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, time: number) {
    const r = this.renderer;
    r.info.reset();
    r.autoClear = true;
    r.setRenderTarget(this.scene);
    r.render(scene, camera);

    const v = this.volumeMat.uniforms;
    v.tDepth.value = this.scene.depthTexture;
    v.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    v.uInvViewProj.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    v.uTime.value = time;
    v.uFrame.value = (v.uFrame.value + 1) % 64;
    this.pass(this.volumeMat, this.volume);

    let src = this.scene;
    this.mips.forEach((m, i) => {
      this.downMat.uniforms.tMap.value = src.texture;
      this.downMat.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      this.downMat.uniforms.uThreshold.value = i === 0 ? CONFIG.post.bloomThreshold : 0;
      this.pass(this.downMat, m);
      src = m;
    });
    r.autoClear = false;
    for (let i = BLOOM_LEVELS - 1; i > 0; i--) {
      const m = this.mips[i];
      this.upMat.uniforms.tMap.value = m.texture;
      this.upMat.uniforms.uTexel.value.set(1 / m.width, 1 / m.height);
      this.pass(this.upMat, this.mips[i - 1]);
    }
    r.autoClear = true;

    const f = this.finalMat.uniforms;
    f.tScene.value = this.scene.texture;
    f.tVolume.value = this.volume.texture;
    f.tBloom.value = this.mips[0].texture;
    f.uTime.value = time;
    this.pass(this.finalMat, null);
  }
}
