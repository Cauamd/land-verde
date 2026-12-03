/**
 * Hero: campo de fios orgânico em Three.js (cabelo/grama ao vento, sob luz).
 *
 * - 3 camadas de profundidade (fundo, meio, frente) numa câmera perspectiva (FOV 35, leve inclinação).
 * - Cada fio é uma fita fina instanciada (1-3 px, DPR-aware), curva e com raiz embaixo.
 * - CPU, por fio e por quadro: altura (simplex 3 oitavas), inclinação, faixa de luz e uma mola
 *   que reage ao mouse (queda gaussiana, deslocamento limitado). GPU: curva, vento, espessura e cor.
 * - O mouse empurra os fios sem cruzá-los (deslocamento monotônico): eles se curvam, nunca somem.
 * - DPR máx. 2, pausa fora da viewport e com a aba oculta. Mobile: ~800 fios e sem bloom.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  Vector3,
  BufferAttribute,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  EdgesGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearSRGBColorSpace,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from 'three'

/* ---------- Simplex 3D (Gustavson), semente fixa ---------- */
const grad3 = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1]
const perm = new Uint8Array(512)
const pm12 = new Uint8Array(512)
{
  const p = Array.from({ length: 256 }, (_, i) => i)
  let s = 1337
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647
    const j = s % (i + 1)
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  for (let i = 0; i < 512; i++) {
    perm[i] = p[i & 255]
    pm12[i] = perm[i] % 12
  }
}
const F3 = 1 / 3
const G3 = 1 / 6
function corner(t: number, gi: number, x: number, y: number, z: number) {
  if (t < 0) return 0
  t *= t
  gi *= 3
  return t * t * (grad3[gi] * x + grad3[gi + 1] * y + grad3[gi + 2] * z)
}
function noise3(x: number, y: number, z: number) {
  const s = (x + y + z) * F3
  const i = Math.floor(x + s)
  const j = Math.floor(y + s)
  const k = Math.floor(z + s)
  const t = (i + j + k) * G3
  const x0 = x - (i - t)
  const y0 = y - (j - t)
  const z0 = z - (k - t)
  let i1, j1, k1, i2, j2, k2
  if (x0 >= y0) {
    if (y0 >= z0) [i1, j1, k1, i2, j2, k2] = [1, 0, 0, 1, 1, 0]
    else if (x0 >= z0) [i1, j1, k1, i2, j2, k2] = [1, 0, 0, 1, 0, 1]
    else [i1, j1, k1, i2, j2, k2] = [0, 0, 1, 1, 0, 1]
  } else if (y0 < z0) [i1, j1, k1, i2, j2, k2] = [0, 0, 1, 0, 1, 1]
  else if (x0 < z0) [i1, j1, k1, i2, j2, k2] = [0, 1, 0, 0, 1, 1]
  else [i1, j1, k1, i2, j2, k2] = [0, 1, 0, 1, 1, 0]
  const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3
  const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3
  const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3
  const ii = i & 255, jj = j & 255, kk = k & 255
  return (
    32 *
    (corner(0.6 - x0 * x0 - y0 * y0 - z0 * z0, pm12[ii + perm[jj + perm[kk]]], x0, y0, z0) +
      corner(0.6 - x1 * x1 - y1 * y1 - z1 * z1, pm12[ii + i1 + perm[jj + j1 + perm[kk + k1]]], x1, y1, z1) +
      corner(0.6 - x2 * x2 - y2 * y2 - z2 * z2, pm12[ii + i2 + perm[jj + j2 + perm[kk + k2]]], x2, y2, z2) +
      corner(0.6 - x3 * x3 - y3 * y3 - z3 * z3, pm12[ii + 1 + perm[jj + 1 + perm[kk + 1]]], x3, y3, z3))
  )
}
/** 3 oitavas, saída aprox. -1..1 */
const fbm = (x: number, y: number, z: number) => (noise3(x, y, z) * 0.57 + noise3(x * 2.03, y * 2.03, z * 1.7) * 0.29 + noise3(x * 4.1, y * 4.1, z * 2.9) * 0.14)

/* ---------- Shaders ---------- */
const VERT = /* glsl */ `
attribute vec4 aRoot;  // nx (0..1), z, layer (0 fundo, 1 meio, 2 frente), rand
attribute vec4 aStyle; // largura (px css), alpha, fase, curl
attribute vec4 aDyn;   // comprimento (mundo), inclinação, luz, onda (curva em S)
attribute vec2 aOff;   // deslocamento da mola (mundo)
uniform float uTime;
uniform float uTan;
uniform float uAspect;
uniform float uCamZ;
uniform vec2 uRes;
uniform vec2 uMouse;   // ndc
uniform float uSigY;   // raio vertical da influência do mouse (fração da meia-altura)
varying float vT;
varying float vSide;
varying float vLight;
varying float vAlpha;
varying float vDepth;

vec3 strand(float t) {
  float d = uCamZ - aRoot.y;
  float halfH = d * uTan;
  float x0 = (aRoot.x - 0.5) * 2.0 * halfH * uAspect * 1.3;
  float y0 = -halfH * 1.3;
  float len = aDyn.x;
  float y = y0 + len * t;
  float lean = aDyn.y * len * 0.42 * pow(t, 1.7);
  // Curva em S coerente entre vizinhos (penteado) + um pouco de curl próprio.
  float wave = aDyn.w * len * 0.16 * sin(t * 3.1416);
  float curl = aStyle.w * len * 0.018 * sin(t * 4.2 + aStyle.z);
  // Vento: onda que atravessa o campo (fase pela posição) + leve fase própria.
  float wind = sin(uTime * 0.5 - x0 * 0.45 + aStyle.z * 0.35) * len * 0.022 * t * t;
  y -= abs(aDyn.y) * len * 0.14 * t * t; // fio inclinado fica um pouco mais baixo
  // Mouse: a mola empurra só o trecho perto do cursor; a raiz fica presa.
  float my = uMouse.y * halfH;
  float q = (y - my) / (uSigY * halfH); // pow() com base negativa dá NaN em GLSL
  float w = exp(-q * q) * smoothstep(0.0, 0.3, t);
  return vec3(x0 + lean + wave + curl + wind + aOff.x * w, y + aOff.y * w, aRoot.y);
}

void main() {
  float t = position.x;
  vSide = position.y;
  vT = t;
  vec3 P = strand(t);
  vec3 Q = strand(t < 0.98 ? t + 0.02 : t - 0.02);
  vec4 cP = projectionMatrix * viewMatrix * vec4(P, 1.0);
  vec4 cQ = projectionMatrix * viewMatrix * vec4(Q, 1.0);
  vec2 dir = normalize((cQ.xy / cQ.w - cP.xy / cP.w) * uRes + 1e-5) * (t < 0.98 ? 1.0 : -1.0);
  vec2 n = vec2(-dir.y, dir.x);
  float width = aStyle.x + 1.0; // +1 px para a borda suavizada
  cP.xy += n * vSide * width / uRes * cP.w;
  gl_Position = cP;
  vLight = aDyn.z;
  vAlpha = aStyle.y;
  vDepth = aRoot.z * 0.5; // 0 fundo, 0.5 meio, 1 frente
}`

const FRAG = /* glsl */ `
precision highp float;
uniform vec3 cRoot;
uniform vec3 cMid;
uniform vec3 cTip;
uniform float uSoft;
varying float vT;
varying float vSide;
varying float vLight;
varying float vAlpha;
varying float vDepth;
void main() {
  vec3 col = vT < 0.55 ? mix(cRoot, cMid, vT / 0.55) : mix(cMid, cTip, (vT - 0.55) / 0.45);
  // Luz: faixas largas que andam (cabelo penteado sob luz) + brilho perto da ponta.
  float light = 0.25 + vLight * 1.15;
  col *= light;
  col += cTip * pow(vT, 4.0) * vLight * 0.7;
  // Neblina de profundidade: o fundo escurece e some.
  col *= mix(0.35, 1.0, vDepth);
  float edge = 1.0 - smoothstep(uSoft, 1.0, abs(vSide));
  float a = vAlpha * edge * (1.0 - smoothstep(0.78, 1.0, vT)) * smoothstep(0.0, 0.12, vT);
  gl_FragColor = vec4(col, a);
}`

const HALO_FRAG = /* glsl */ `
uniform vec3 cGlow;
varying vec2 vUv;
void main() {
  float d = length((vUv - 0.5) * vec2(1.0, 1.35));
  float a = exp(-d * d * 9.0) * 0.3;
  gl_FragColor = vec4(cGlow, a);
}`

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
/** Materiais prontos convertem cor sozinhos. */
const token = (name: string) => new Color(css(name))
/** ShaderMaterial escreve direto na tela: valor sRGB cru, sem conversão para linear. */
const raw = (name: string) => new Color().setStyle(css(name), LinearSRGBColorSpace)

type Layer = { n: number; z: [number, number]; w: [number, number]; a: [number, number]; h: [number, number] }

/** Cede a vez ao navegador entre etapas pesadas (evita uma tarefa longa só). */
const yieldFrame = () => new Promise<void>((r) => setTimeout(r, 0))

export async function initFlowField(canvas: HTMLCanvasElement) {
  let renderer: WebGLRenderer
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  } catch {
    return null
  }
  await yieldFrame()
  const host = canvas.parentElement!
  const mobile = innerWidth < 760
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))
  renderer.setClearColor(0x000000, 0)

  const scene = new Scene()
  const camera = new PerspectiveCamera(35, 1, 0.1, 100)
  const CAM_Z = 10
  camera.position.set(0, 0, CAM_Z)
  camera.rotation.x = -0.035 // leve inclinação para baixo
  const tan = Math.tan((35 / 2) * (Math.PI / 180))

  /* Camadas: o fundo é largo, apagado e "desfocado" (fita larga e borda macia). */
  const layers: Layer[] = mobile
    ? [
        { n: 240, z: [-7, -3], w: [2.2, 3.2], a: [0.08, 0.14], h: [1.0, 0.3] },
        { n: 300, z: [-2.4, 0.4], w: [1.1, 1.6], a: [0.14, 0.26], h: [0.72, 0.3] },
        { n: 260, z: [1.2, 3.2], w: [1.2, 1.9], a: [0.24, 0.42], h: [0.6, 0.3] },
      ]
    : [
        { n: 900, z: [-7, -3], w: [2.2, 3.4], a: [0.07, 0.13], h: [1.0, 0.3] },
        { n: 1150, z: [-2.4, 0.4], w: [1.0, 1.5], a: [0.12, 0.24], h: [0.72, 0.3] },
        { n: 950, z: [1.2, 3.2], w: [1.1, 1.9], a: [0.22, 0.42], h: [0.6, 0.3] },
      ]
  const COUNT = layers.reduce((s, l) => s + l.n, 0)
  const SEGS = mobile ? 18 : 26

  // Fita base: (t, lado) por vértice.
  const base = new Float32Array((SEGS + 1) * 2 * 3)
  const index: number[] = []
  for (let i = 0; i <= SEGS; i++) {
    base.set([i / SEGS, -1, 0, i / SEGS, 1, 0], i * 6)
    if (i < SEGS) {
      const a = i * 2
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  await yieldFrame()
  const geo = new InstancedBufferGeometry()
  geo.setAttribute('position', new BufferAttribute(base, 3))
  geo.setIndex(index)
  geo.instanceCount = COUNT

  let seed = 42
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const lerp = (r: [number, number], t: number) => r[0] + (r[1] - r[0]) * t
  const root = new Float32Array(COUNT * 4)
  const style = new Float32Array(COUNT * 4)
  const hBase = new Float32Array(COUNT * 2)
  let k = 0
  layers.forEach((l, li) => {
    for (let i = 0; i < l.n; i++, k++) {
      root.set([rnd(), lerp(l.z, rnd()), li, rnd()], k * 4) // posição com jitter aleatório: sem moiré
      style.set([lerp(l.w, rnd()), lerp(l.a, rnd()), rnd() * 6.283, rnd() * 2 - 1], k * 4)
      hBase.set([l.h[0], l.h[1]], k * 2)
    }
  })
  const dyn = new Float32Array(COUNT * 4)
  const off = new Float32Array(COUNT * 2)
  const vel = new Float32Array(COUNT * 2)
  const dynAttr = new InstancedBufferAttribute(dyn, 4).setUsage(DynamicDrawUsage)
  const offAttr = new InstancedBufferAttribute(off, 2).setUsage(DynamicDrawUsage)
  geo.setAttribute('aRoot', new InstancedBufferAttribute(root, 4))
  geo.setAttribute('aStyle', new InstancedBufferAttribute(style, 4))
  geo.setAttribute('aDyn', dynAttr)
  geo.setAttribute('aOff', offAttr)

  const uniforms = {
    uTime: { value: 0 },
    uTan: { value: tan },
    uAspect: { value: 1 },
    uCamZ: { value: CAM_Z },
    uRes: { value: [1, 1] },
    uMouse: { value: [0, -9] },
    uSigY: { value: 0.3 },
    uSoft: { value: 0.35 },
    cRoot: { value: raw('--indigo') },
    cMid: { value: raw('--lav-deco') },
    cTip: { value: raw('--lav-light') },
  }
  const mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide })
  const strands = new Mesh(geo, mat)
  strands.frustumCulled = false
  strands.renderOrder = 2
  scene.add(strands)

  /* Cubo: pequeno, na proporção áurea, entre as camadas do meio e da frente. Faces índigo ocultam os fios de trás. */
  const cube = new Group()
  const box = new BoxGeometry(1, 1, 1)
  const faces = new Mesh(box, new MeshBasicMaterial({ color: token('--indigo'), transparent: true, opacity: 0.9 }))
  faces.renderOrder = 1
  const edges = new LineSegments(new EdgesGeometry(box), new LineBasicMaterial({ color: token('--lav-deco'), transparent: true, opacity: 0.6 }))
  edges.renderOrder = 3
  cube.add(faces, edges)
  cube.rotation.set(0.55, 0.7, 0)
  const halo = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: HALO_FRAG,
      uniforms: { cGlow: { value: raw('--indigo') } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  halo.renderOrder = 0
  scene.add(halo, cube)

  /* Ponto luminoso coral que percorre as arestas do cubo (único coral do hero). */
  const PATH = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, -1, 1], [-1, -1, 1]].map(([x, y, z]) => new Vector3(x * 0.5, y * 0.5, z * 0.5))
  const spark = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 cGlow; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(mix(cGlow, vec3(1.0), smoothstep(0.25, 0.0, d) * 0.6), a * a); }',
      uniforms: { cGlow: { value: raw('--cta') } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  spark.renderOrder = 4
  scene.add(spark)
  const sparkAt = new Vector3()
  const CUBE_Z = 0.8

  /* Bloom leve: cópia em 1/4 de resolução com blur no CSS (só desktop). */
  let bloom: CanvasRenderingContext2D | null = null
  if (!mobile) {
    const b = document.createElement('canvas')
    b.className = 'hero-bloom'
    b.setAttribute('aria-hidden', 'true')
    canvas.after(b)
    bloom = b.getContext('2d')
  }

  let W = 0
  let H = 0
  function resize() {
    const r = host.getBoundingClientRect()
    W = r.width
    H = r.height
    renderer.setSize(W, H, false)
    camera.aspect = W / H
    camera.updateProjectionMatrix()
    uniforms.uAspect.value = W / H
    uniforms.uRes.value = [W, H]
    // Cubo no ponto áureo (61,8% x, 38,2% y), ~64 px de lado.
    const d = CAM_Z - CUBE_Z
    const halfH = d * tan
    const px = (2 * halfH) / H
    const size = (mobile ? 46 : 64) * px
    cube.position.set((0.618 * 2 - 1) * halfH * (W / H), (1 - 0.382 * 2) * halfH, CUBE_Z)
    cube.scale.setScalar(size)
    halo.position.set(cube.position.x, cube.position.y - size * 0.9, CUBE_Z - 0.4)
    halo.scale.set(size * 9, size * 4.5, 1)
    spark.scale.setScalar(size * 0.32)
    host.style.setProperty('--cx', `${(61.8).toFixed(1)}%`)
    host.style.setProperty('--cy', `${(38.2).toFixed(1)}%`)
    if (bloom) {
      bloom.canvas.width = Math.round(W / 4)
      bloom.canvas.height = Math.round(H / 4)
    }
  }

  /* Mouse com lerp; presença sobe/desce devagar. */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, on: 0, inside: false }
  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect()
    mouse.tx = e.clientX - r.left
    mouse.ty = e.clientY - r.top
    if (!mouse.inside && mouse.on < 0.01) {
      mouse.x = mouse.tx
      mouse.y = mouse.ty
    }
    mouse.inside = true
  })
  host.addEventListener('pointerleave', () => (mouse.inside = false))

  let scroll = 0
  const SIG = 110 // px: queda gaussiana (~250 px de raio útil)
  const PUSH = 36 // px: empurrão máximo radial (monotônico: não cruza fios, não abre buraco)
  const CLAMP = 64

  let tick = 0
  function update(time: number) {
    // Mobile: ruído e molas a 30 Hz (a curva e o vento seguem a 60 Hz na GPU).
    if (mobile && tick++ % 2) return
    const tt = time * 0.05 // ruído evolui devagar
    const px = mouse.x
    const py = mouse.y
    mouse.x += (mouse.tx - mouse.x) * 0.12
    mouse.y += (mouse.ty - mouse.y) * 0.12
    mouse.vx = mouse.x - px
    mouse.vy = mouse.y - py
    mouse.on += ((mouse.inside ? 1 : 0) - mouse.on) * 0.04
    const mNdcY = 1 - (mouse.y / H) * 2
    uniforms.uMouse.value = [(mouse.x / W) * 2 - 1, mNdcY]
    const so = scroll * 0.8
    for (let i = 0; i < COUNT; i++) {
      const nx = root[i * 4]
      const z = root[i * 4 + 1]
      const li = root[i * 4 + 2]
      const r = root[i * 4 + 3]
      const d = CAM_Z - z
      const halfH = d * tan
      // Altura: ruído de baixa frequência + jitter próprio (sem contorno perfeito).
      const h = hBase[i * 2] + hBase[i * 2 + 1] * fbm(nx * 2.1 + li * 3.1, so + z * 0.08, tt) + (r - 0.5) * 0.05
      const len = 2 * halfH * Math.max(0.12, h + 0.15)
      const lean = fbm(nx * 1.4 + 7.3, z * 0.12 + so * 0.5, tt * 0.8 + 3.0) * 1.1
      const light = Math.min(1, Math.max(0, 0.5 + 0.75 * noise3(nx * 6.5 + li * 1.7, z * 0.25, tt * 1.1)))
      dyn[i * 4] = len
      dyn[i * 4 + 1] = lean
      dyn[i * 4 + 2] = light * (0.75 + r * 0.25)
      dyn[i * 4 + 3] = fbm(nx * 2.6 + 19.1, z * 0.1, tt * 0.9 + 7.0) * 1.4

      // Mola do mouse: posição aproximada do fio na altura do cursor, em px.
      let tx = 0
      let ty = 0
      if (mouse.on > 0.001) {
        const halfW = halfH * (W / H)
        const myW = mNdcY * halfH
        const y0 = -halfH * 1.3
        const t = Math.min(1, Math.max(0, (myW - y0) / len))
        const xW = (nx - 0.5) * 2 * halfW * 1.3 + lean * len * 0.42 * Math.pow(t, 1.7)
        const sx = (xW / halfW + 1) * 0.5 * W
        const tipGap = t >= 1 ? ((myW - (y0 + len)) / halfH) * H * 0.5 : 0
        const dx = sx - mouse.x
        const g = Math.exp(-(dx * dx + tipGap * tipGap) / (2 * SIG * SIG)) * mouse.on
        tx = PUSH * (dx / SIG) * g + mouse.vx * g * 1.6
        ty = mouse.vy * g * 0.8 - 10 * g
        const m = Math.hypot(tx, ty)
        if (m > CLAMP) {
          tx *= CLAMP / m
          ty *= CLAMP / m
        }
      }
      const pxW = (2 * halfH) / H
      const ox = off[i * 2] / pxW
      const oy = off[i * 2 + 1] / pxW
      let vx = vel[i * 2] + (tx - ox) * 0.05
      let vy = vel[i * 2 + 1] + (ty - oy) * 0.05
      vx *= 0.86
      vy *= 0.86
      vel[i * 2] = vx
      vel[i * 2 + 1] = vy
      off[i * 2] = (ox + vx) * pxW
      off[i * 2 + 1] = (oy + vy) * pxW
    }
    dynAttr.needsUpdate = true
    offAttr.needsUpdate = true
    uniforms.uSigY.value = (SIG * 1.6) / (H * 0.5)
  }

  let raf = 0
  let visible = true
  const start = performance.now()
  function frame(now: number) {
    const time = (now - start) / 1000
    uniforms.uTime.value = time
    update(time)
    // Parallax: câmera sobe com o scroll e segue o mouse de leve.
    camera.position.x += (((mouse.x / W) * 2 - 1) * 0.18 * mouse.on - camera.position.x) * 0.05
    camera.position.y = scroll * 1.4
    cube.rotation.y = 0.7 + time * 0.25
    cube.rotation.x = 0.55 + Math.sin(time * 0.4) * 0.08
    cube.position.y += Math.sin(time * 0.9) * 0.0008
    // Ponto coral: 1,1 s por aresta, com leve pulso.
    const p = (time / 1.1) % PATH.length
    const k = Math.floor(p)
    sparkAt.lerpVectors(PATH[k], PATH[(k + 1) % PATH.length], p - k)
    cube.updateMatrixWorld()
    spark.position.copy(cube.localToWorld(sparkAt))
    spark.scale.setScalar(cube.scale.x * (0.3 + Math.sin(time * 5) * 0.05))
    renderer.render(scene, camera)
    if (bloom) {
      bloom.clearRect(0, 0, bloom.canvas.width, bloom.canvas.height)
      bloom.drawImage(canvas, 0, 0, bloom.canvas.width, bloom.canvas.height)
    }
    raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0
  }
  const run = () => {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame)
  }

  resize()
  // Shaders compilam em paralelo (KHR_parallel_shader_compile), sem travar a página.
  await renderer.compileAsync(scene, camera)
  await yieldFrame()
  addEventListener('resize', resize)
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    run()
  }).observe(host)
  document.addEventListener('visibilitychange', run)
  run()
  requestAnimationFrame(() => host.classList.add('gl-ready'))

  return {
    setScroll(p: number) {
      scroll = p
    },
  }
}

