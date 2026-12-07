import * as THREE from "three";
import type { AcademySlide } from "./academyDb";
import { analyzeSlideVisualMood } from "./slideRenderer";

export type SlideThreePreset = "velocity" | "discovery" | "structure" | "flow" | "chapter";

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRand(seedNum: number): () => number {
  let s = seedNum || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function resolveModeForPreset(preset: SlideThreePreset, seedStr: string, rand: () => number): number {
  const explicitMatch = seedStr.match(/(?:^|-)m([0-7])(?:-|$)/);
  if (explicitMatch) {
    return Number(explicitMatch[1]);
  }
  switch (preset) {
    case "flow":
      return 0;
    case "velocity":
      return 1;
    case "structure":
      return 2;
    case "discovery":
      return 3;
    case "chapter":
    default: {
      // Spread across all 8 pattern families deterministically
      return Math.floor(rand() * 8);
    }
  }
}

function surfaceModeToCode(mode?: string): number {
  if (mode === "light") return 1;
  if (mode === "split-light-dark") return 2;
  if (mode === "split-dark-light") return 3;
  return 0;
}

interface ShaderSceneBundle {
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  uniforms: {
    uTime: { value: number };
    uIntensity: { value: number };
    uResolution: { value: THREE.Vector2 };
    uSurfaceMode: { value: number };
    uSeed: { value: number };
    uMode: { value: number };
    uScale: { value: number };
    uAngle: { value: number };
    uHue: { value: number };
    uCenter: { value: THREE.Vector2 };
  };
  dispose: () => void;
}

interface ActiveInstance {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  rafId: number;
  resizeObserver: ResizeObserver;
  uniforms: ShaderSceneBundle["uniforms"];
  dispose: () => void;
}

const activeInstances = new WeakMap<HTMLCanvasElement, ActiveInstance>();

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

const GENERATIVE_DUAL_FRAGMENT = `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec2 uResolution;
  uniform float uSurfaceMode;
  uniform float uSeed;
  uniform float uMode;
  uniform float uScale;
  uniform float uAngle;
  uniform float uHue;
  uniform vec2 uCenter;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += amp * noise2D(p);
      p = rot * p * 2.02;
      amp *= 0.5;
    }
    return v;
  }

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  vec4 evalGenerative(vec2 uv, float t, float intensity, float mode, float seed, float scale, float angle, float hue, vec2 center, bool isLight) {
    vec2 shifted = uv - center;
    vec2 p = rot2(angle) * shifted * scale + vec2(seed * 0.13, seed * 0.07);
    float ct = t * 0.20;
    float field = 0.0;
    float highlight = 0.0;

    if (mode < 0.5) {
      // 0: Abyssal Silk Waves
      vec2 q = vec2(fbm(p + ct * 0.6), fbm(p + vec2(5.2, 1.3) - ct * 0.4));
      vec2 r = vec2(fbm(p + 2.4 * q + vec2(1.7, 9.2) + ct * 0.35), fbm(p + 2.1 * q + vec2(8.3, 2.8)));
      field = fbm(p + 2.0 * r);
      highlight = smoothstep(0.52, 0.9, field) * 0.85 + pow(clamp(length(q) * 0.72, 0.0, 1.0), 2.5) * 0.35;
    } else if (mode < 1.5) {
      // 1: Volumetric Aurora Caustics
      float n1 = fbm(p * 1.15 + vec2(ct * 0.7, -ct * 0.4));
      float n2 = fbm(p * 1.65 - vec2(ct * 0.5, ct * 0.6) + n1 * 1.4);
      float ridge = 1.0 - abs(n2 * 2.0 - 1.0);
      field = n1 * 0.55 + pow(ridge, 2.2) * 0.65;
      highlight = pow(ridge, 3.6) * 0.9;
    } else if (mode < 2.5) {
      // 2: Topographic Contour Rings (custom focal center)
      float d = length(shifted);
      float warp = fbm(p * 0.9 + ct * 0.5);
      float rings = sin((d * (6.5 + hue * 3.0) - ct * 1.4 + warp * 3.8) * 3.14159);
      field = warp * 0.65 + (rings * 0.5 + 0.5) * 0.35;
      highlight = smoothstep(0.84, 0.99, rings * 0.5 + 0.5) * 0.78 * exp(-d * 1.1);
    } else if (mode < 3.5) {
      // 3: Orbital Nebula Flow
      float r = length(p);
      float a = atan(p.y, p.x) + r * 0.8 - ct * 0.5;
      vec2 swirl = vec2(cos(a), sin(a)) * r;
      float f1 = fbm(swirl * 0.85 + ct * 0.4);
      float f2 = fbm(p * 1.4 - swirl * 0.35 - ct * 0.3);
      field = mix(f1, f2, 0.5);
      highlight = smoothstep(0.56, 0.94, field) * 0.85;
    } else if (mode < 4.5) {
      // 4: Crystalline Cellular Caustics (Voronoi smooth membrane)
      vec2 vp = p * 1.35 + vec2(ct * 0.25, -ct * 0.2);
      vec2 n = floor(vp);
      vec2 f = fract(vp);
      float md1 = 8.0;
      float md2 = 8.0;
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 o = hash22(n + g);
          o = 0.5 + 0.42 * sin(ct * 1.4 + 6.2831 * o);
          vec2 r = g + o - f;
          float d = dot(r, r);
          if (d < md1) {
            md2 = md1;
            md1 = d;
          } else if (d < md2) {
            md2 = d;
          }
        }
      }
      float edge = sqrt(md2) - sqrt(md1);
      field = clamp(1.0 - sqrt(md1) * 0.85, 0.0, 1.0);
      highlight = exp(-edge * 6.5) * 0.75;
    } else if (mode < 5.5) {
      // 5: Harmonic Interference Ripples (dual-source overlapping waves)
      vec2 cA = center + rot2(angle) * vec2(0.32, 0.14);
      vec2 cB = center - rot2(angle) * vec2(0.30, 0.18);
      float w1 = sin(length(uv - cA) * 18.0 - ct * 2.2);
      float w2 = sin(length(uv - cB) * 16.0 - ct * 1.8);
      float inter = (w1 + w2) * 0.25 + 0.5;
      float env = exp(-length(shifted) * 1.35);
      field = inter * 0.7 + fbm(p * 0.8) * 0.3;
      highlight = pow(inter, 3.0) * env * 0.9;
    } else if (mode < 6.5) {
      // 6: Diagonal Drift Strata (calm tilted atmospheric bands)
      vec2 rp = rot2(angle * 0.65) * uv;
      float n1 = fbm(rp * 1.2 + vec2(ct * 0.3, 0.0));
      float bands = sin((rp.y * (8.0 + hue * 4.0) + n1 * 2.6) - ct * 0.6) * 0.5 + 0.5;
      float atmos = exp(-length(shifted) * 1.6);
      field = smoothstep(0.2, 0.85, bands) * 0.7 + atmos * 0.3;
      highlight = pow(bands, 3.2) * atmos * 0.85;
    } else {
      // 7: Vortex Spiral Arms (soft logarithmic spiral bloom)
      float r = length(shifted);
      float a = atan(shifted.y, shifted.x);
      float arms = floor(2.0 + hue * 3.0);
      float spiral = sin(a * arms + r * 9.0 - ct * 1.6 + fbm(p * 1.2) * 2.5) * 0.5 + 0.5;
      float glow = exp(-r * 1.5);
      field = spiral * 0.65 + glow * 0.35;
      highlight = smoothstep(0.6, 0.98, spiral) * glow * 0.9;
    }

    if (isLight) {
      vec3 sky = mix(vec3(0.01, 0.48, 0.78), vec3(0.04, 0.40, 0.82), hue);
      vec3 ice = vec3(0.55, 0.82, 0.98);
      vec3 col = mix(ice, sky, clamp(highlight + field * 0.45, 0.0, 1.0));
      float a = clamp((0.05 + smoothstep(0.25, 0.85, field) * 0.11 + highlight * 0.20) * intensity, 0.0, 0.34);
      return vec4(col, a);
    }

    vec3 colDeep = vec3(0.028, 0.095, 0.215);
    vec3 colMid  = mix(vec3(0.055, 0.240, 0.460), vec3(0.070, 0.190, 0.480), hue);
    vec3 colCyan = mix(vec3(0.282, 0.784, 1.000), vec3(0.180, 0.850, 0.950), hue);
    vec3 col = mix(vec3(0.005, 0.014, 0.032), colDeep, smoothstep(0.18, 0.58, field));
    col = mix(col, colMid, smoothstep(0.45, 0.82, field) * 0.78);
    col += colCyan * highlight * 0.36;
    float a = clamp((0.24 + smoothstep(0.2, 0.85, field) * 0.34 + highlight * 0.24) * intensity, 0.0, 0.76);
    return vec4(col, a);
  }

  void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 uv = (vUv - 0.5) * vec2(aspect, 1.0);

    bool isLight = false;
    float activeMode = uMode;
    float activeSeed = uSeed;
    float activeAngle = uAngle;
    vec2 activeCenter = uCenter;

    if (uSurfaceMode > 0.5 && uSurfaceMode < 1.5) {
      isLight = true;
    } else if (uSurfaceMode > 1.5 && uSurfaceMode < 2.5) {
      isLight = vUv.x < 0.5;
      if (isLight) {
        activeMode = mod(uMode + 3.0, 8.0);
        activeSeed = uSeed + 37.0;
        activeAngle = uAngle + 1.1;
        activeCenter = vec2(-uCenter.x, uCenter.y);
      }
    } else if (uSurfaceMode > 2.5) {
      isLight = vUv.x >= 0.5;
      if (isLight) {
        activeMode = mod(uMode + 3.0, 8.0);
        activeSeed = uSeed + 37.0;
        activeAngle = uAngle + 1.1;
        activeCenter = vec2(-uCenter.x, uCenter.y);
      }
    }

    gl_FragColor = evalGenerative(uv, uTime, uIntensity, activeMode, activeSeed, uScale, activeAngle, uHue, activeCenter, isLight);
  }
`;

function buildParams(preset: SlideThreePreset, seedStr: string) {
  const rand = seededRand(hashSeed(seedStr));
  const modeVal = resolveModeForPreset(preset, seedStr, rand);
  return {
    modeVal,
    seedVal: 10 + rand() * 90,
    scaleVal: 1.35 + rand() * 1.1,
    angleVal: rand() * Math.PI * 2,
    hueVal: rand(),
    centerX: (rand() - 0.5) * 0.55,
    centerY: (rand() - 0.5) * 0.4
  };
}

function createFullscreenShaderScene(
  width: number,
  height: number,
  intensity: number,
  preset: SlideThreePreset,
  surfaceMode: string,
  seedStr: string
): ShaderSceneBundle {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geometry = new THREE.PlaneGeometry(2, 2);

  const p = buildParams(preset, seedStr);

  const uniforms = {
    uTime: { value: 0 },
    uIntensity: { value: intensity },
    uResolution: { value: new THREE.Vector2(Math.max(1, width), Math.max(1, height)) },
    uSurfaceMode: { value: surfaceModeToCode(surfaceMode) },
    uSeed: { value: p.seedVal },
    uMode: { value: p.modeVal },
    uScale: { value: p.scaleVal },
    uAngle: { value: p.angleVal },
    uHue: { value: p.hueVal },
    uCenter: { value: new THREE.Vector2(p.centerX, p.centerY) }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: VERTEX_SHADER,
    fragmentShader: GENERATIVE_DUAL_FRAGMENT
  });

  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  const dispose = () => {
    geometry.dispose();
    material.dispose();
  };

  return { scene, camera, uniforms, dispose };
}

export interface SlideThreeMountOptions {
  speed?: number;
  intensity?: number;
  surfaceMode?: string;
  seed?: string;
}

export function mountSlideThreeCanvas(
  canvas: HTMLCanvasElement,
  preset: SlideThreePreset,
  options: SlideThreeMountOptions = {}
): void {
  const surfaceMode = options.surfaceMode ?? canvas.closest<HTMLElement>(".slide-card")?.dataset.surfaceMode ?? "dark";
  const seedStr = options.seed ?? canvas.dataset.threeSeed ?? canvas.closest<HTMLElement>(".slide-card")?.dataset.slideIndex ?? "adaptif-slide";
  const existing = activeInstances.get(canvas);
  if (existing) {
    existing.uniforms.uSurfaceMode.value = surfaceModeToCode(surfaceMode);
    const p = buildParams(preset, seedStr);
    existing.uniforms.uMode.value = p.modeVal;
    existing.uniforms.uSeed.value = p.seedVal;
    existing.uniforms.uScale.value = p.scaleVal;
    existing.uniforms.uAngle.value = p.angleVal;
    existing.uniforms.uHue.value = p.hueVal;
    existing.uniforms.uCenter.value.set(p.centerX, p.centerY);
    canvas.dataset.threeMode = String(p.modeVal);
    return;
  }
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;

  const speed = Math.min(1.4, Math.max(0.35, Number(options.speed ?? canvas.dataset.threeSpeed ?? 1) || 1));
  const intensity = Math.min(1, Math.max(0.4, Number(options.intensity ?? canvas.dataset.threeIntensity ?? 0.9) || 0.9));

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "low-power"
    });
  } catch {
    return;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dpr);

  const rect = canvas.getBoundingClientRect();
  const initW = Math.max(320, rect.width || 960);
  const initH = Math.max(180, rect.height || 540);
  renderer.setSize(initW, initH, false);

  const sceneBundle = createFullscreenShaderScene(initW, initH, intensity, preset, surfaceMode, seedStr);
  canvas.dataset.threeMode = String(sceneBundle.uniforms.uMode.value);

  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const w = Math.max(1, entry.contentRect.width);
      const h = Math.max(1, entry.contentRect.height);
      renderer.setSize(w, h, false);
      sceneBundle.uniforms.uResolution.value.set(w, h);
    }
  });
  resizeObserver.observe(canvas);

  let rafId = 0;
  const start = performance.now();

  const tick = (now: number) => {
    if (!canvas.isConnected) {
      dispose();
      return;
    }
    const card = canvas.closest(".slide-card");
    const isVisible = card ? card.classList.contains("is-active") : true;
    if (isVisible && !document.hidden) {
      sceneBundle.uniforms.uTime.value = (now - start) * 0.001 * speed;
      renderer.render(sceneBundle.scene, sceneBundle.camera);
    }
    rafId = window.requestAnimationFrame(tick);
  };

  const dispose = () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    resizeObserver.disconnect();
    sceneBundle.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    activeInstances.delete(canvas);
    if (canvas.isConnected) {
      const freshCanvas = canvas.cloneNode(false) as HTMLCanvasElement;
      freshCanvas.removeAttribute("data-engine");
      canvas.replaceWith(freshCanvas);
    }
  };

  activeInstances.set(canvas, { canvas, renderer, rafId, resizeObserver, uniforms: sceneBundle.uniforms, dispose });
  rafId = window.requestAnimationFrame(tick);
}

export function unmountSlideThreeCanvases(root: ParentNode): void {
  root.querySelectorAll<HTMLCanvasElement>("canvas.slide-three-bg").forEach((canvas) => {
    activeInstances.get(canvas)?.dispose();
  });
}

export function syncSlideThreeCanvases(root: ParentNode): void {
  root.querySelectorAll<HTMLCanvasElement>("canvas.slide-three-bg").forEach((canvas) => {
    if (canvas.closest(".is-print-page, .strip-thumb-scale, .tg-lb-thumb-scale, .tg-preview-scale")) {
      return;
    }
    const card = canvas.closest<HTMLElement>(".slide-card");
    const surfaceMode = card?.dataset.surfaceMode || "dark";
    if (card && card.classList.contains("is-active")) {
      const preset = (canvas.dataset.threePreset as SlideThreePreset) || "chapter";
      mountSlideThreeCanvas(canvas, preset, { surfaceMode });
    } else if (card && activeInstances.has(canvas)) {
      activeInstances.get(canvas)?.dispose();
    }
  });
}

export function syncCardThreeBg(
  card: HTMLElement | null,
  slide: Pick<AcademySlide, "layout" | "surfaceMode" | "threePreset" | "threeSeed" | "eyebrow" | "title" | "body" | "bullets" | "callout"> | null | undefined
): void {
  if (!card || !slide) return;
  const mood = analyzeSlideVisualMood(slide);
  const existing = card.querySelector<HTMLCanvasElement>("canvas.slide-three-bg");

  if (!mood.preset) {
    unmountSlideThreeCanvases(card);
    card.querySelectorAll("canvas.slide-three-bg").forEach((c) => c.remove());
    return;
  }

  const desiredSeed = slide.threeSeed || `${slide.layout}-${slide.title}-${card.dataset.slideIndex || "0"}`;
  const needsRemount =
    !existing ||
    existing.dataset.threePreset !== mood.preset ||
    existing.dataset.threeSeed !== desiredSeed ||
    Math.abs(Number(existing.dataset.threeSpeed ?? 0) - mood.speed) > 0.08 ||
    Math.abs(Number(existing.dataset.threeIntensity ?? 0) - mood.intensity) > 0.08;

  if (needsRemount) {
    unmountSlideThreeCanvases(card);
    card.querySelectorAll("canvas.slide-three-bg").forEach((c) => c.remove());
    const canvas = document.createElement("canvas");
    canvas.className = "slide-three-bg";
    canvas.dataset.threePreset = mood.preset;
    canvas.dataset.threeSeed = desiredSeed;
    canvas.dataset.threeSpeed = String(mood.speed);
    canvas.dataset.threeIntensity = String(mood.intensity);
    canvas.dataset.threeSafezone = mood.safeZone;
    canvas.setAttribute("aria-hidden", "true");
    const contentArea = card.querySelector(".slide-content-area");
    if (contentArea) {
      card.insertBefore(canvas, contentArea);
    } else {
      card.prepend(canvas);
    }
    syncSlideThreeCanvases(card);
  } else if (existing) {
    existing.dataset.threeSafezone = mood.safeZone;
    syncSlideThreeCanvases(card);
  }
}
