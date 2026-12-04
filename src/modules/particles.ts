import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  Euler,
  FloatType,
  HalfFloatType,
  LinearSRGBColorSpace,
  Matrix4,
  PerspectiveCamera,
  Points,
  Quaternion,
  Raycaster,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
} from 'three'
import { WebGLRenderer } from 'three'
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import palette from '../theme/palette.json'
import { PARTICLES as TUNE } from '../config/particles'

/*
 * Sistema de partículas persistente: um canvas fixo atrás do conteúdo, as mesmas N partículas o tempo todo.
 * Cada elemento com data-particles='{"shape":..,"anchor":..,"scale":..,"opacity":..}' define uma forma (alvo).
 * O scroll entre dois elementos vira o mix A -> B por partícula (atraso por hash + curl no meio do trânsito).
 * A simulação roda na GPU em espaço de mundo (plano z = 0 cobre a viewport): mola até o alvo, repulsão do cursor,
 * turbulência enquanto perturbada e áreas de conteúdo data-particle-avoid:
 *  - ="text" (texto solto: títulos, parágrafos): alpha ~25% (palette.glass.underText) + empurrão suave para fora;
 *  - vazio (cards de vidro): alpha ~60% (palette.glass.underGlass), sem empurrão: o backdrop-filter do card borra.
 * Formas de objeto (cubos) ficam em coordenadas locais e recebem uma matriz por quadro; as planas já estão em mundo
 * (a matriz delas é a rotação lenta em torno do centro da forma).
 *
 * Ajuste fino por seção em data-particles:
 *  - opacity: alvo de alpha (hero/CTA 1; cards e texto 0.55-0.75; seções densas 0.35-0.5). Transição: pico 0.9.
 *  - scale: tamanho da forma (rings/wave/coins: multiplicador; bars: altura / viewport; cube: lado / viewport).
 *  - density: fração das N partículas que forma a figura; o resto vira névoa ambiente nas laterais (sempre ativa).
 *  - key: seção em src/config/particles.ts (activeFraction, opacity, bloom; esses números ganham do HTML).
 *  - bloom (default TUNE.bloomStrength fora do hero), warm (fração coral), mouse (raio do cursor), m: overrides no mobile.
 */

/* ---------- Física (conferida contra o vídeo de referência) ---------- */
const PHYS = { k: 3.0, damp: 0.92, rep: 3.0, imp: 2.5, drag: 5.0, curl: 3.0, decay: 0.45, vmax: 3.0 }
/* Câmera mais longe com FOV menor: o plano z = 0 cobre a mesma área de antes (meia altura 10·tan 17.5°),
   com menos perspectiva (o cubo do hero gira sem o centro aparente oscilar). */
const CAM_Z = 18
const FOV = (2 * Math.atan((10 * Math.tan((17.5 * Math.PI) / 180)) / CAM_Z) * 180) / Math.PI
const MAX_RECTS = 16
const MAX_CALM = 4
const SPARKS = 48
/* Zona calma: perto dos botões/links de CTA (coral) as partículas perdem alpha e saturação para não competir. */
const CALM_SEL = '.btn-primary, .link-cta'
/** Números de ajuste fino (pico da transição, acender, pulso, tamanho, bloom, fração ativa): src/config/particles.ts. */
const { transitionPeak: TRANS_PEAK, igniteFrom: IGNITE_FROM, igniteSeconds: IGNITE_S, pulseInterval: PULSE_S } = TUNE
/** Largura útil de cada lateral para a névoa ambiente (desktop). */
const SIDE_W = 0.3
/** Mobile: faixas de cima/baixo com a forma; o centro fica livre para o texto. */
const BAND_H = 0.25

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
vec3 snoise3(vec3 p){ return vec3(snoise(p), snoise(p+vec3(31.4,-47.2,12.7)), snoise(p+vec3(-19.1,33.4,47.2))); }
vec3 curl(vec3 p){
  const float e=0.1;
  vec3 dx=vec3(e,0.0,0.0), dy=vec3(0.0,e,0.0), dz=vec3(0.0,0.0,e);
  vec3 x0=snoise3(p-dx), x1=snoise3(p+dx), y0=snoise3(p-dy), y1=snoise3(p+dy), z0=snoise3(p-dz), z1=snoise3(p+dz);
  return vec3(y1.z-y0.z-z1.y+z0.y, z1.x-z0.x-x1.z+x0.z, x1.y-x0.y-y1.x+y0.x)/(2.0*e);
}
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
`

/* Alvo da partícula: forma A misturada com a B pelo progresso uT (atraso por partícula). w do texel: 0 inativa, (0,1] peso de alpha, 2 faísca. */
const TARGET = /* glsl */ `
uniform sampler2D tA, tB;
uniform mat4 uMatA, uMatB;
uniform float uT;
uniform vec3 uSparkA, uSparkB;
uniform vec2 uGrowA, uGrowB; // x: fator de subida (barras), y: base em y
float morphE(float h){ float t=clamp((uT-h*0.35)/0.65,0.0,1.0); return t*t*(3.0-2.0*t); }
vec3 targetOf(vec4 T, mat4 M, vec3 spark, vec2 grow, float h){
  if(T.w>1.5) return spark+(vec3(hash(vec2(h,1.3)),hash(vec2(h,2.7)),hash(vec2(h,3.1)))-0.5)*0.07;
  vec3 p=(M*vec4(T.xyz,1.0)).xyz;
  p.y=grow.y+(p.y-grow.y)*grow.x;
  return p;
}
vec3 homeOf(vec2 uv, float h, out float e){
  e=morphE(h);
  return mix(targetOf(texture2D(tA,uv),uMatA,uSparkA,uGrowA,h), targetOf(texture2D(tB,uv),uMatB,uSparkB,uGrowB,h), e);
}
// Alvo extra "check" (OK do formulário): texel de tC = (f ao longo do traço 0..1, desvio normal -1..1, z, alpha).
// Traço curto descendo (K0->K1) e longo subindo (K1->K2). A caneta uPen anda 0->1: partícula com f < caneta fica no
// seu ponto; as logo à frente dela se juntam na ponta (cabeça brilhante), as demais seguem a forma atual.
uniform sampler2D tC;
uniform vec4 uChk; // xy: centro (mundo), z: tamanho, w: respiração
uniform float uChkOn, uPen, uBurst;
const vec2 K0=vec2(-0.40,0.04), K1=vec2(-0.13,-0.26), K2=vec2(0.42,0.36);
const float KS=${(0.4036 / 1.2324).toFixed(4)}; // fração do comprimento no traço curto
vec2 chkAt(float f, out vec2 n){
  vec2 a=f<KS?K0:K1, b=f<KS?K1:K2;
  float t=f<KS?f/KS:(f-KS)/(1.0-KS);
  vec2 d=normalize(b-a); n=vec2(-d.y,d.x);
  return mix(a,b,clamp(t,0.0,1.0));
}
float chkE(vec4 C){ return uChkOn*smoothstep(-0.12,0.02,uPen-C.x); }
vec3 chkHome(vec4 C){
  vec2 n; vec2 q=chkAt(min(C.x,max(uPen,0.0)),n);
  return vec3(uChk.xy+(q+n*C.y*0.035)*uChk.z*uChk.w, C.z);
}
`

const VEL_FRAG = /* glsl */ `
uniform float uDt, uTime, uIntroOn, uMouseOn, uMouseSpeed, uScatter, uDissolve, uRadius;
uniform vec3 uRayO, uRayD, uMouseVel;
uniform mat4 uViewProj;
uniform vec2 uHalf; // meia largura/altura do plano z=0 em mundo
uniform vec4 uRects[${MAX_RECTS}]; // em NDC: (x0,y0,x1,y1)
uniform float uRectPush[${MAX_RECTS}]; // 0 = vidro (sem empurrão), 1 = texto solto
uniform int uRectCount;
uniform float uK, uDamp, uRep, uImp, uDrag, uCurl, uDecay, uVmax;
${NOISE}
${TARGET}
void main(){
  vec2 uv=gl_FragCoord.xy/resolution.xy;
  if(uIntroOn>0.5){ gl_FragColor=vec4(0.0); return; }
  vec3 p=texture2D(texPos,uv).xyz;
  vec4 V=texture2D(texVel,uv);
  float h=hash(uv);
  float e;
  vec3 home=homeOf(uv,h,e);
  vec4 C=texture2D(tC,uv); float ec=chkE(C);
  home=mix(home,chkHome(C),ec);
  float turb=4.0*e*(1.0-e)*uDissolve; // pico no meio da transição
  vec3 v=V.xyz; float dist=V.w;

  // Cursor: distância até o raio do ponteiro.
  vec3 rel=p-uRayO; vec3 perp=rel-dot(rel,uRayD)*uRayD; float d=length(perp);
  float f=uMouseOn*pow(max(0.0,1.0-d/uRadius),2.0);
  if(f>0.0){
    v+=perp/max(d,1e-4)*f*(uRep+uImp*uMouseSpeed)*uDt;
    v+=uMouseVel*f*uDrag*uDt;
    dist=max(dist,min(1.0,f*(0.6+uMouseSpeed*0.5)));
  }
  dist=max(dist-uDt*uDecay*(0.6+0.8*h),0.0);

  // Áreas de conteúdo: empurra para fora pela borda mais próxima (em tela), com queda suave.
  vec4 c=uViewProj*vec4(p,1.0); vec2 n=c.xy/c.w;
  for(int i=0;i<${MAX_RECTS};i++){
    if(i>=uRectCount) break;
    vec4 r=uRects[i];
    vec2 q=max(max(r.xy-n,n-r.zw),0.0);
    float out_=length(q);
    if(out_<0.08&&uRectPush[i]>0.0){
      vec2 dir;
      if(out_>0.0) dir=normalize(q*sign(n-(r.xy+r.zw)*0.5));
      else {
        float l=n.x-r.x, rr=r.z-n.x, b=n.y-r.y, t=r.w-n.y;
        float m=min(min(l,rr),min(b,t));
        dir=m==l?vec2(-1.0,0.0):m==rr?vec2(1.0,0.0):m==b?vec2(0.0,-1.0):vec2(0.0,1.0);
      }
      float s=out_>0.0?pow(1.0-out_/0.08,2.0):1.0;
      v+=vec3(dir*uHalf,0.0)*s*0.25*uRectPush[i]*uDt; // empurrão suave (o teto do pass final garante o alpha)
    }
  }

  float dd=max(max(dist,turb),uScatter*(0.4+0.6*h));
  dd=max(dd,uBurst*(0.4+0.6*h)); // dissolução do check: mola fraca + curl
  float k=uK*mix(1.0,0.12,smoothstep(0.0,1.0,dd));
  // Longe do alvo (troca de forma) puxa mais forte; perto mantém a mola do vídeo de referência.
  k*=1.0+5.0*smoothstep(0.05,0.8,length(home-p));
  k*=1.0+2.0*ec; // check: segue a caneta de perto
  vec3 drift=0.006*vec3(sin(uTime*0.7+h*40.0),cos(uTime*0.6+h*30.0),sin(uTime*0.5+h*20.0));
  v+=(home+drift-p)*k*uDt;
  if(dd>0.002) v+=curl(p*1.3+vec3(0.0,0.0,uTime*0.2))*dd*uCurl*uDt;
  v*=pow(uDamp,uDt*60.0);
  float s=length(v); if(s>uVmax) v*=uVmax/s;
  gl_FragColor=vec4(v,dist);
}
`

/* Intro do preloader: nuvem -> arcos (espiral + curl) -> forma. Easing por partícula = cubic-bezier(0.22, 1, 0.36, 1). */
const POS_FRAG = /* glsl */ `
uniform sampler2D tCloud;
uniform float uDt, uTime, uIntroOn, uIntroP;
${NOISE}
${TARGET}
vec3 introPos(vec3 cloud, vec3 home, float h, float prog, float time){
  float t=clamp((prog-h*0.45)/0.55,0.0,1.0);
  float e=1.0-pow(1.0-t,5.0);
  vec3 c=cloud+curl(cloud*0.25+vec3(0.0,0.0,time*0.08))*0.6*(1.0-e);
  vec3 q=mix(c,home,e);
  float a=(1.0-e)*(2.5+h*2.0);
  vec3 o=q-home; float ca=cos(a), sa=sin(a);
  o.xz=mat2(ca,-sa,sa,ca)*o.xz;
  q=home+o;
  q+=curl(q*0.5+vec3(time*0.3))*(1.0-e)*e*2.4;
  return q;
}
void main(){
  vec2 uv=gl_FragCoord.xy/resolution.xy;
  vec4 P=texture2D(texPos,uv);
  if(uIntroOn>0.5){
    float h=hash(uv); float e;
    gl_FragColor=vec4(introPos(texture2D(tCloud,uv).xyz,homeOf(uv,h,e),h,uIntroP,uTime),1.0);
    return;
  }
  gl_FragColor=vec4(P.xyz+texture2D(texVel,uv).xyz*uDt,1.0);
}
`

const PT_VERT = /* glsl */ `
attribute vec2 aRef;
attribute vec4 aInfo; // x: mistura com o brilho (0..glintMax), y: brilho, z: 1 = faísca lavanda, w: sorteio coral x fria
uniform sampler2D tPos, tVel;
uniform float uDpr, uGlow, uFlash, uAspect, uOpA, uOpB, uKeep, uStatic, uCA, uTrans, uWarm, uHotMix;
uniform vec3 cBase, cGlint, cSparkA, cSparkB, cPulse, cCoolA, cCoolB;
uniform float uChkGlow, uPeak, uScrollGlow, uPulseT, uPulseOn, uPulseAmt, uActA, uActB, uTransAct, uSizeNear, uSizeFar, uVarA, uVarB;
uniform vec4 uPulse; // xy: centro (mundo), z: tamanho, w: modo (0 vertical, 1 angular, 2 diagonal)
varying vec3 vCol; varying float vAlpha, vSize, vOff, vTotal, vChk; varying vec2 vDir;
${NOISE}
${TARGET}
void main(){
  float h=hash(aRef);
  vec4 C=texture2D(tC,aRef); float ec=uStatic>0.5?0.0:chkE(C);
  vChk=ec;
  vec4 TA=texture2D(tA,aRef), TB=texture2D(tB,aRef);
  float e=morphE(h);
  float aA=min(TA.w,1.0)*uOpA, aB=min(TB.w,1.0)*uOpB;
  vec3 p; float a;
  if(uStatic>0.5){
    // Movimento reduzido: sem física; troca simples (fade) entre as formas.
    bool first=uT<0.5;
    p=first?targetOf(TA,uMatA,uSparkA,uGrowA,h):targetOf(TB,uMatB,uSparkB,uGrowB,h);
    a=first?aA*(1.0-uT*2.0):aB*(uT*2.0-1.0);
    if(fract(aInfo.w*17.31+h*3.7)>(first?uActA:uActB)) a=0.0; // mesma máscara de fração ativa
  } else {
    p=texture2D(tPos,aRef).xyz;
    // Pico na dissolução/reforma: a troca de forma fica visível (por partícula, no meio do trânsito).
    float op=mix(uOpA,uOpB,e);
    op=mix(op,max(op,uPeak),4.0*e*(1.0-e));
    // Variação de brilho por partícula (peso da forma x sorteio): 1 = total (hero/CTA), menor = mais uniforme.
    float vr=mix(uVarA,uVarB,e);
    float wm=mix(min(TA.w,1.0),min(TB.w,1.0),e);
    a=mix((wm>0.0?mix(1.0,wm,vr):0.0)*op,C.w,ec); // w = 0 (cópia inativa do cubo) continua apagada
    // Fração ativa: máscara estável por partícula (sorteio independente da posição = redução uniforme na forma);
    // no meio do trânsito sobe para uTransAct para a dissolução continuar visível. O check do formulário não é afetado.
    float act=mix(uActA,uActB,e);
    act=mix(act,max(act,uTransAct),4.0*e*(1.0-e));
    if(fract(aInfo.w*17.31+h*3.7)>act) a*=ec;
  }
  if(a<0.004||h>uKeep){ gl_Position=vec4(2.0,2.0,2.0,1.0); gl_PointSize=0.0; return; }
  float speed=length(texture2D(tVel,aRef).xyz)*(1.0-uStatic);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  gl_Position=projectionMatrix*mv;
  float depth=clamp((-mv.z-(${CAM_Z.toFixed(1)}-1.6))/3.2,0.0,1.0);
  // Pulso coral que percorre a forma (fase por posição: vertical, angular ou diagonal).
  float pk=0.0;
  if(uPulseOn>0.001){
    vec2 d=(p.xy-uPulse.xy)/max(uPulse.z,1e-3);
    float ph=uPulse.w<0.5?0.5-d.y*0.5:uPulse.w<1.5?atan(d.y,d.x)/6.2832+0.5:(d.x+d.y)*0.35+0.5;
    float dd=fract(ph-uPulseT+0.5)-0.5;
    pk=uPulseOn*uPulseAmt*exp(-dd*dd/0.0016)*(1.0-uStatic);
  }
  vSize=(mix(uSizeNear,uSizeFar,depth)+0.8*pk)*uDpr;
  vec2 ndc=gl_Position.xy/gl_Position.w;
  vDir=normalize(ndc*vec2(uAspect,1.0)+1e-4);
  // Aberração: só nas bordas da tela (uCA da seção) e durante a transição (uTrans); pulso do CTA.
  float edge=smoothstep(0.45,1.15,length(ndc));
  vOff=((uCA*edge+uTrans)*(0.35+min(speed*0.9,2.2))+uFlash*2.5)*uDpr;
  vTotal=vSize+2.0*vOff+2.0;
  gl_PointSize=vTotal;
  bool spark=mix(float(TA.w>1.5),float(TB.w>1.5),e)>0.5;
  // Cores só da paleta (uniforms de palette.json -> particles): coral com 0..35% de lavanda clara;
  // ~9% faíscas lavanda; fora do hero/CTA final uWarm ~0.3 (70% frias lavanda/indigo, 30% coral).
  vec3 col;
  if(spark) col=cPulse; // ponto luminoso viajante (anel/fio)
  else if(aInfo.z>0.5) col=mix(cSparkA,cSparkB,step(0.5,fract(h*13.0)));
  else if(aInfo.w<uWarm) col=mix(cBase,cGlint,aInfo.x);
  else col=mix(cCoolA,cCoolB,aInfo.x*1.5);
  // Perturbada (cursor, scroll, transição): esquenta para coral mais claro e volta ao assentar.
  col=mix(col,mix(cBase,cGlint,uHotMix),smoothstep(0.25,1.6,speed));
  col=mix(col,cPulse,uGlow*0.45); // pulso do CTA em lavanda clara
  col=mix(col,mix(cBase,cGlint,0.25),pk*0.85); // pulso coral viajante (intensidade: pulseStrength)
  col=mix(col,mix(cBase,cGlint,uHotMix),uScrollGlow*0.35); // scroll rápido: brilho temporário
  // Check: coral com brilho; poucas faíscas lavanda; pulso de glow ao fechar.
  vec3 cc=aInfo.z>0.5&&fract(h*7.0)<0.4?mix(cSparkA,cSparkB,step(0.5,fract(h*13.0))):mix(cBase,cGlint,aInfo.x*0.5);
  col=mix(col,cc*(1.0+0.3*uChkGlow),ec);
  vCol=col;
  vAlpha=(spark?1.0:a*mix(1.0,aInfo.y,uStatic>0.5?1.0:mix(uVarA,uVarB,e))*(1.0+0.9*pk))*mix(1.0,0.35,depth)*(1.0+0.5*uScrollGlow);
}
`

const PT_FRAG = /* glsl */ `
uniform vec4 uRectsPx[${MAX_RECTS}]; // px do device, origem embaixo à esquerda
uniform float uRectFloor[${MAX_RECTS}]; // alpha dentro: ~0.25 texto solto, ~0.6 vidro
uniform float uRectFeather[${MAX_RECTS}];
uniform int uRectCount;
uniform float uCalmR, uBand, uBandH, uViewH;
uniform vec4 uCalmPx[${MAX_CALM}];
uniform int uCalmCount;
uniform vec3 cFringeA, cFringeB, cCalm;
varying vec3 vCol; varying float vAlpha, vSize, vOff, vTotal, vChk; varying vec2 vDir;
void main(){
  vec2 c=(gl_PointCoord-0.5)*vTotal; c.y=-c.y;
  float r=vSize*0.5;
  float m=1.0-smoothstep(r-0.5,r+0.5,length(c));
  float a=(1.0-smoothstep(r-0.5,r+0.5,length(c-vDir*vOff)))*(1.0-m);
  float b=(1.0-smoothstep(r-0.5,r+0.5,length(c+vDir*vOff)))*(1.0-m);
  if(m+a+b<0.01) discard;
  // Atrás de conteúdo: texto solto ~25%, vidro ~60% (o blur do card suaviza), com borda suave.
  float mask=1.0;
  vec2 fc=gl_FragCoord.xy;
  for(int i=0;i<${MAX_RECTS};i++){
    if(i>=uRectCount) break;
    vec4 R=uRectsPx[i];
    vec2 q=max(max(R.xy-fc,fc-R.zw),0.0);
    mask=min(mask,mix(uRectFloor[i],1.0,smoothstep(0.0,uRectFeather[i],length(q))));
  }
  // Mobile: forma nas faixas de cima/baixo; o centro fica quase livre para o texto.
  if(uBand>0.0){
    float y=fc.y/uViewH; float edge=min(y,1.0-y);
    mask*=mix(1.0,mix(0.12,1.0,1.0-smoothstep(uBandH-0.05,uBandH+0.06,edge)),uBand);
  }
  // Perto do CTA: menos alpha e matiz puxado para a lavanda suave (mesma luminância).
  float calm=0.0;
  for(int i=0;i<${MAX_CALM};i++){
    if(i>=uCalmCount) break;
    vec4 R=uCalmPx[i];
    vec2 q=max(max(R.xy-fc,fc-R.zw),0.0);
    calm=max(calm,1.0-smoothstep(0.0,uCalmR,length(q)));
  }
  calm*=1.0-vChk; // o check fica coral mesmo perto do botão
  vec3 col=vCol*m+cFringeA*a*0.35+cFringeB*b*0.35;
  float L=dot(col,vec3(0.2126,0.7152,0.0722)), Lc=dot(cCalm,vec3(0.2126,0.7152,0.0722));
  col=mix(col,cCalm*(L/Lc),calm*0.8);
  gl_FragColor=vec4(col*vAlpha*mask*mix(1.0,0.3,calm),1.0);
}
`

/* Pós: aberração (hero e transições), glow atrás do cubo; alpha sai do brilho (canvas transparente sobre a página). */
const FINAL = {
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: new Vector2(1, 1) },
    uCA: { value: 0 },
    uFlash: { value: 0 },
    uGlowPos: { value: new Vector2(0.5, 0.5) },
    uTextPx: { value: Array.from({ length: MAX_RECTS }, () => new Vector4()) },
    uTextCount: { value: 0 },
    uTextCap: { value: 0.35 },
    uTextFeather: { value: 24 },
    uGlowR: { value: 0.3 },
    uGlowAmt: { value: 0 },
    uGlowA: { value: 0.2 },
    uHaloA: { value: 0.35 },
    cGlow: { value: new Color() },
    cHalo: { value: new Color() },
    cFringeA: { value: new Color() },
    cFringeB: { value: new Color() },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse; uniform vec2 uRes, uGlowPos; uniform float uCA, uFlash, uGlowR, uGlowAmt, uGlowA, uHaloA;
uniform vec4 uTextPx[${MAX_RECTS}]; uniform int uTextCount; uniform float uTextCap, uTextFeather;
uniform vec3 cGlow, cHalo, cFringeA, cFringeB;
varying vec2 vUv;
float luma(vec3 c){ return dot(c,vec3(0.299,0.587,0.114)); }
void main(){
  vec2 d=vUv-0.5; float aspect=uRes.x/uRes.y;
  vec3 base=texture2D(tDiffuse,vUv).rgb;
  vec3 col=base;
  float amt=uCA*dot(d,d)*4.0+uFlash*0.012;
  if(amt>0.0001){
    vec2 off=d*amt; float l0=luma(base);
    float la=luma(texture2D(tDiffuse,vUv+off).rgb), lb=luma(texture2D(tDiffuse,vUv-off).rgb);
    col+=cFringeA*max(la-l0,0.0)*0.5+cFringeB*max(lb-l0,0.0)*0.5;
  }
  // Limite do bloom/soma aditiva: normaliza pelo maior canal (mantém o matiz; coral não lava para amarelo/branco).
  col/=max(1.0,max(col.r,max(col.g,col.b)));
  // Atrás de texto solto: teto na soma (sobreposição aditiva + bloom), alpha <= uTextCap; borda suave.
  float near=0.0;
  for(int i=0;i<${MAX_RECTS};i++){
    if(i>=uTextCount) break;
    vec4 R=uTextPx[i]; vec2 q=max(max(R.xy-gl_FragCoord.xy,gl_FragCoord.xy-R.zw),0.0);
    near=max(near,1.0-smoothstep(0.0,uTextFeather,length(q)));
  }
  float mc=max(col.r,max(col.g,col.b)), capc=uTextCap/1.5;
  if(near>0.0&&mc>capc) col*=mix(1.0,capc/mc,near);
  float a=clamp(max(col.r,max(col.g,col.b))*1.5,0.0,1.0);
  // Glow atrás do cubo: coral (uGlowA) sobre halo indigo (uHaloA), compostos por baixo das partículas.
  vec2 g=(vUv-uGlowPos)*vec2(aspect,1.0); float gg=dot(g,g);
  float ah=uHaloA*uGlowAmt*exp(-gg/(uGlowR*uGlowR*2.6));
  float ac=uGlowA*uGlowAmt*exp(-gg/(uGlowR*uGlowR));
  vec3 gc=cGlow*ac+cHalo*ah*(1.0-ac); float ga=ac+ah*(1.0-ac);
  col+=gc*(1.0-a); a+=ga*(1.0-a);
  gl_FragColor=vec4(col,a);
}`,
}

/** Cores dos shaders: tokens resolvidos de src/theme/palette.json (gerado por scripts/build-tokens.mjs).
 *  Valor sRGB cru (shaders escrevem direto na tela), sem conversão para linear. */
const SW = palette.swatches as Record<string, { hex: string }>
const PC = palette.particles
/** Alpha máximo atrás de texto solto / de cards de vidro (mesmos valores do pior caso AA do build de tokens). */
const GL = palette.glass
const sw = (name: string) => new Color().setStyle(SW[name].hex, LinearSRGBColorSpace)

/* ---------- Perfis por seção ---------- */
type Shape = 'cube' | 'cloud' | 'rings' | 'bars' | 'wave' | 'wirecube' | 'dust' | 'coins' | 'ground'
/** warm: fração de partículas coral (hero/CTA final 1; resto palette.particles.warmOutside). */
type Cfg = { key?: string; activeFraction?: number; shape: Shape; anchor?: [number, number] | string; scale?: number; opacity?: number; density?: number; bloom?: number; ca?: number; mouse?: number; warm?: number; m?: Partial<Cfg> }
/** pulse: centro (mundo), tamanho e modo (0 vertical, 1 angular, 2 diagonal) do pulso coral; ausente = sem pulso. */
type Built = { pts: Float32Array; object: boolean; base: number; center: Vector3; size: number; pulse?: [number, number, number, number]; rings?: number[]; wave?: { x0: number; amp: number; k: number; y0: number; y1: number } }
/** Fração das N partículas na figura (o resto é névoa ambiente nas laterais). */
const DENSITY: Record<Shape, number> = { cube: 1, wirecube: 1, cloud: 1, dust: 1, ground: 0.5, rings: 0.4, bars: 0.14, wave: 0.12, coins: 0.3 }
/** Espessura (px) das cópias que completam a figura até a densidade pedida. */
const THICK: Partial<Record<Shape, number>> = { rings: 2.2, bars: 1.6, wave: 1.8, coins: 1.4, ground: 6 }
type Profile = { el: HTMLElement; cfg: Cfg; top: number; built: Built; tex: DataTexture }

type View = { W: number; H: number; hw: number; hh: number; px: number; cx: number; mobile: boolean; N: number }
const wX = (v: View, x: number) => (x / v.W) * 2 * v.hw - v.hw
const wY = (v: View, y: number) => v.hh - (y / v.H) * 2 * v.hh

/** Pinned-aware: posição na viewport de um elemento (doc) para um scroll s; dentro de um pin, fica parado. */
type Rect = { el: HTMLElement; x0: number; x1: number; top: number; h: number; text?: boolean; fixed?: boolean; pin: { spacerTop: number; start: number; end: number; rel: number } | null }
function measure(el: HTMLElement): Rect {
  // data-particle-avoid="text": caixa justa do texto (Range), não a do bloco inteiro.
  let r = el.getBoundingClientRect()
  if (el.dataset.particleAvoid === 'text') {
    const range = document.createRange()
    range.selectNodeContents(el)
    const t = range.getBoundingClientRect()
    if (t.width) r = t
  }
  // Dentro de algo position: fixed (header): posição na viewport não muda com o scroll.
  for (let p: HTMLElement | null = el; p; p = p.parentElement) if (getComputedStyle(p).position === 'fixed') return { el, x0: r.left, x1: r.right, top: r.top, h: r.height, fixed: true, pin: null }
  const st = ScrollTrigger.getAll().find((s) => s.pin && (s.pin as HTMLElement).contains(el))
  let pin: Rect['pin'] = null
  if (st) {
    const pinEl = st.pin as HTMLElement
    const spacer = pinEl.parentElement!
    pin = { spacerTop: spacer.getBoundingClientRect().top + scrollY, start: st.start, end: st.end, rel: r.top - pinEl.getBoundingClientRect().top }
  }
  return { el, x0: r.left, x1: r.right, top: r.top + scrollY, h: r.height, pin }
}
function viewTop(m: Rect, s: number) {
  if (m.fixed) return m.top
  if (!m.pin) return m.top - s
  const { spacerTop, start, end, rel } = m.pin
  if (s < start) return spacerTop - s + rel
  if (s <= end) return spacerTop - start + rel
  return spacerTop - s + (end - start) + rel
}

/* ---------- Formas (alvos) ---------- */
function makeRnd(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
/** Cubo de pontos local (lado 1): faces e arestas densas, miolo ralo. */
function cubeLocal(face: number, edge: number, inner: number, out: number[]) {
  const s = (i: number, n: number) => -0.5 + i / (n - 1)
  for (let a = 0; a < 3; a++)
    for (const side of [-0.5, 0.5])
      for (let i = 0; i < face; i++)
        for (let j = 0; j < face; j++) {
          const p = [0, 0, 0]
          p[a] = side
          p[(a + 1) % 3] = s(i, face)
          p[(a + 2) % 3] = s(j, face)
          out.push(p[0], p[1], p[2], 0.7)
        }
  for (let a = 0; a < 3; a++)
    for (const u of [-0.5, 0.5])
      for (const w of [-0.5, 0.5])
        for (let i = 0; i < edge; i++) {
          const p = [0, 0, 0]
          p[a] = s(i, edge)
          p[(a + 1) % 3] = u
          p[(a + 2) % 3] = w
          out.push(p[0], p[1], p[2], 0.95)
        }
  const c = (i: number) => (i + 1) / (inner + 1) - 0.5
  for (let x = 0; x < inner; x++) for (let y = 0; y < inner; y++) for (let z = 0; z < inner; z++) out.push(c(x), c(y), c(z), 0.14)
}
/** Faixas laterais (desktop: até SIDE_W da largura de cada lado, mais densas na borda) ou de cima/baixo (mobile). */
function sides(v: View, M: number, wMin: number, wMax: number, depth: number, rnd: () => number, out: number[]) {
  const g = Math.max(v.cx + v.W * 0.02, v.W * SIDE_W)
  for (let i = 0; i < M; i++) {
    let x: number, y: number
    if (v.mobile) {
      x = rnd() * v.W
      const f = rnd() ** 1.3 * BAND_H
      y = rnd() < 0.5 ? v.H * f : v.H * (1 - f)
    } else {
      // Mais densa na borda da tela; borda interna irregular (sem linha reta visível).
      const f = rnd() ** 1.7 * (0.8 + 0.25 * rnd())
      x = rnd() < 0.5 ? f * g : v.W - f * g
      y = v.H * (0.06 + rnd() * 0.9)
    }
    out.push(wX(v, x), wY(v, y), (rnd() - 0.5) * depth, wMin + (wMax - wMin) * rnd())
  }
}

function buildShape(cfg: Cfg, v: View, anchorRect: { cx: number; cy: number; size: number } | null, seed: number): Built {
  const rnd = makeRnd(seed)
  const pts: number[] = []
  const N = v.N
  const a = Array.isArray(cfg.anchor) ? cfg.anchor : [0.5, 0.5]
  const scale = cfg.scale ?? 0.3
  let object = false
  let base = 0
  let center = new Vector3(wX(v, a[0] * v.W), wY(v, a[1] * v.H), 0)
  let size = scale * v.H * v.px
  const sc = cfg.scale ?? 1
  const extra: Partial<Built> = { pulse: [0, 0, v.hh, 0] }
  // Âncora por seletor: forma centrada no elemento, tamanho = menor lado dele x scale.
  if (anchorRect) {
    center = new Vector3(wX(v, anchorRect.cx), wY(v, anchorRect.cy), 0)
    size = anchorRect.size * (cfg.scale ?? 1) * v.px
  }
  switch (cfg.shape) {
    case 'cube':
      object = true
      extra.pulse = undefined // hero e CTA final sem mudança
      if (v.mobile) cubeLocal(26, 64, 16, pts)
      else cubeLocal(36, 110, 26, pts)
      break
    case 'wirecube': {
      object = true
      const s = (i: number, n: number) => -0.5 + i / (n - 1)
      for (let ax = 0; ax < 3; ax++)
        for (const u of [-0.5, 0.5])
          for (const w of [-0.5, 0.5])
            for (let i = 0; i < 150; i++) {
              const p = [0, 0, 0]
              p[ax] = s(i, 150)
              p[(ax + 1) % 3] = u
              p[(ax + 2) % 3] = w
              pts.push(p[0], p[1], p[2], 0.9)
            }
      for (let ax = 0; ax < 3; ax++)
        for (const side of [-0.5, 0.5])
          for (let i = 1; i < 11; i++)
            for (let j = 1; j < 11; j++) {
              const p = [0, 0, 0]
              p[ax] = side
              p[(ax + 1) % 3] = s(i, 12)
              p[(ax + 2) % 3] = s(j, 12)
              pts.push(p[0], p[1], p[2], 0.18)
            }
      break
    }
    case 'cloud':
      sides(v, N, 0.55, 1, 2.5, rnd, pts)
      break
    case 'dust':
      sides(v, N, 0.5, 1, 1, rnd, pts)
      break
    case 'rings': {
      // Âncora por seletor (diagrama) ou [x, y] em fração da viewport; scale multiplica os raios.
      const r = anchorRect ?? { cx: a[0] * v.W, cy: a[1] * v.H, size: v.H * 0.6 }
      center = new Vector3(wX(v, r.cx), wY(v, r.cy), 0)
      size = r.size * v.px
      const radii = [0.54, 0.59, 0.64].map((k) => k * r.size * sc)
      extra.pulse = [center.x, center.y, radii[2] * v.px, 1]
      radii.forEach((R) => {
        const n = Math.round((2 * Math.PI * R) / 1.2)
        for (let i = 0; i < n; i++) {
          const t = (i / n) * Math.PI * 2 + rnd() * 0.01
          const rr = R + (rnd() - 0.5) * 2
          pts.push(wX(v, r.cx + Math.cos(t) * rr), wY(v, r.cy + Math.sin(t) * rr), (rnd() - 0.5) * 0.05, 1)
        }
      })
      extra.rings = radii.map((R) => R * v.px)
      for (let i = 0; i < SPARKS; i++) pts.push(0, 0, 0, 2)
      break
    }
    case 'bars': {
      // Gráfico de crescimento: 5 barras, base em anchor[1], altura = scale * H.
      const Hb = scale * v.H
      const bw = Hb * 0.12
      const gap = bw * 0.6
      const total = 5 * bw + 4 * gap
      const x0 = a[0] * v.W - total / 2
      const yb = a[1] * v.H
      base = wY(v, yb)
      extra.pulse = [wX(v, a[0] * v.W), wY(v, yb - Hb / 2), Hb * 0.6 * v.px, 2]
      const step = 2.5
      ;[0.3, 0.45, 0.6, 0.78, 1].forEach((f, k) => {
        for (let y = 0; y < Hb * f; y += step)
          for (let x = 0; x < bw; x += step) pts.push(wX(v, x0 + k * (bw + gap) + x), wY(v, yb - y), 0, k === 4 && y > Hb * f - 3 * step ? 1 : 0.75)
      })
      break
    }
    case 'wave': {
      // Fio que desce pelos passos: x = x0 + amp*sin(k*y)
      const x0 = a[0] * v.W
      const amp = v.W * 0.035 * sc
      const k = (Math.PI * 2) / (v.H * 0.55)
      const y0 = v.H * 0.16
      const y1 = v.H * 0.94
      extra.pulse = [wX(v, x0), wY(v, (y0 + y1) / 2), ((y1 - y0) / 2) * v.px, 0]
      for (let y = y0; y < y1; y += 1.2)
        for (const o of [-3, 0, 3]) pts.push(wX(v, x0 + amp * Math.sin(k * y) + o * sc + (rnd() - 0.5) * 1.5), wY(v, y), (rnd() - 0.5) * 0.04, o ? 0.55 : 1)
      extra.wave = { x0, amp, k, y0, y1 }
      for (let i = 0; i < SPARKS; i++) pts.push(0, 0, 0, 2)
      break
    }
    case 'coins': {
      const stacks: [number, number, number][] = []
      // Pilhas de moedas nas laterais (desktop) ou na faixa de baixo (mobile).
      if (v.mobile) [0.14, 0.5, 0.86].forEach((fx, i) => stacks.push([fx * v.W, v.H * 0.95, 4 + i]))
      else stacks.push([v.W * 0.1, v.H * 0.88, 7], [v.W * 0.17, v.H * 0.62, 4], [v.W * 0.9, v.H * 0.88, 5], [v.W * 0.83, v.H * 0.6, 8])
      const R = (v.mobile ? 16 : Math.min(Math.max(v.W * 0.035, 24), 64)) * sc
      stacks.forEach(([sx, sy, n]) => {
        for (let c = 0; c < n; c++) {
          const yc = sy - c * R * 0.2
          for (let i = 0; i < 160; i++) {
            const t = (i / 160) * Math.PI * 2
            pts.push(wX(v, sx + Math.cos(t) * R), wY(v, yc + Math.sin(t) * R * 0.3), 0, 1)
          }
        }
      })
      break
    }
    case 'ground':
      for (let i = 0; i < Math.round(N * 0.5); i++) {
        const f = rnd() ** 2
        pts.push(wX(v, rnd() * v.W), wY(v, v.H * (1 - f * 0.16)), (rnd() - 0.5) * 1.5, 0.25 + 0.65 * (1 - f))
      }
      break
  }
  // Formas planas: ~100% das partículas ativas. A figura recebe density·N (cópias com espessura ou subamostra);
  // o resto vira névoa ambiente nas laterais. Faíscas (w = 2) ficam de fora da conta.
  if (!object) {
    const fig: number[] = []
    const spk: number[] = []
    for (let i = 0; i < pts.length; i += 4) (pts[i + 3] > 1.5 ? spk : fig).push(pts[i], pts[i + 1], pts[i + 2], pts[i + 3])
    const want = Math.max(0, Math.min(N - spk.length / 4, Math.round(N * (cfg.density ?? DENSITY[cfg.shape]))))
    const have = fig.length / 4
    const th = (THICK[cfg.shape] ?? 0) * v.px
    const out: number[] = []
    if (have >= want) for (let i = 0; i < want; i++) { const j = Math.floor((i * have) / want) * 4; out.push(fig[j], fig[j + 1], fig[j + 2], fig[j + 3]) }
    else if (have) {
      for (const x of fig) out.push(x)
      for (let i = have; i < want; i++) {
        const j = Math.floor(rnd() * have) * 4
        const g = () => (rnd() + rnd() + rnd() - 1.5) * th
        out.push(fig[j] + g(), fig[j + 1] + g(), fig[j + 2], fig[j + 3] * (0.7 + 0.3 * rnd()))
      }
    }
    pts.length = 0
    for (const x of out.concat(spk)) pts.push(x)
    sides(v, N - pts.length / 4, 0.5, 1, 2, rnd, pts)
  }
  // Completa até N com cópias apagadas (w = 0) e ordena por ângulo em tela: pares de formas viajam pouco e sem cruzar.
  let M = pts.length / 4
  if (M > N) M = N
  const data = new Float32Array(N * 4)
  data.set(pts.slice(0, M * 4))
  for (let i = M; i < N; i++) {
    const j = Math.floor(rnd() * M) * 4
    data.set([data[j], data[j + 1], data[j + 2], 0], i * 4)
  }
  const keys = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    let x = data[i * 4]
    let y = data[i * 4 + 1]
    if (data[i * 4 + 3] > 1.5) {
      x = center.x
      y = center.y
    } else if (object) {
      x = center.x + x * size
      y = center.y + y * size
    }
    keys[i] = Math.atan2(y, x)
  }
  const idx = Array.from({ length: N }, (_, i) => i).sort((p, q) => keys[p] - keys[q])
  const sorted = new Float32Array(N * 4)
  idx.forEach((from, to) => sorted.set(data.subarray(from * 4, from * 4 + 4), to * 4))
  return { pts: sorted, object, base, center, size, ...extra }
}

export type Particles = {
  intro(duration: number, onProgress?: (p: number) => void): Promise<void>
  skip(): void
  pulse(): void
  /** OK do formulário: dissolve -> check coral (se result for true; onDrawn quando fecha) -> volta ao cubo. Resolve com result. */
  celebrate(result: Promise<boolean>, onDrawn: () => void): Promise<boolean>
}

export async function initParticles(canvas: HTMLCanvasElement, opts: { static?: boolean } = {}): Promise<Particles | null> {
  let renderer: WebGLRenderer
  try {
    renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' })
  } catch {
    return null
  }
  const still = !!opts.static
  const mobile = innerWidth < 760
  const dpr = Math.min(devicePixelRatio || 1, 2)
  renderer.setPixelRatio(dpr)
  renderer.setClearColor(0x000000, 0)

  const T = mobile ? 110 : 180 // 12.100 / 32.400 partículas
  const N = T * T
  const gpu = new GPUComputationRenderer(T, T, renderer)
  if (!renderer.extensions.has('EXT_color_buffer_float')) gpu.setDataType(HalfFloatType)
  const rnd = makeRnd(7)
  const info = new Float32Array(N * 4)
  const ref = new Float32Array(N * 2)
  const cloud = gpu.createTexture()
  const pos0 = gpu.createTexture()
  for (let i = 0; i < N; i++) {
    ref.set([((i % T) + 0.5) / T, (Math.floor(i / T) + 0.5) / T], i * 2)
    info.set([PC.glintMax * rnd() ** 2, 0.55 + 0.45 * rnd(), rnd() < PC.sparkShare ? 1 : 0, rnd()], i * 4)
    const u = rnd() * 2 - 1
    const th = rnd() * Math.PI * 2
    const r = 2.5 + 3.5 * Math.sqrt(rnd())
    const sq = Math.sqrt(1 - u * u)
    cloud.image.data!.set([Math.cos(th) * sq * r * 1.4, u * r * 0.7, Math.sin(th) * sq * r * 0.6, 1], i * 4)
  }
  pos0.image.data!.set(cloud.image.data as Float32Array)

  const blank = () => {
    const t = new DataTexture(new Float32Array(N * 4), T, T, RGBAFormat, FloatType)
    t.needsUpdate = true
    return t
  }
  const I4 = () => new Matrix4()
  const target = {
    tA: { value: blank() },
    tB: { value: blank() },
    uMatA: { value: I4() },
    uMatB: { value: I4() },
    uT: { value: 0 },
    uSparkA: { value: new Vector3() },
    uSparkB: { value: new Vector3() },
    uGrowA: { value: new Vector2(1, 0) },
    uGrowB: { value: new Vector2(1, 0) },
    tC: { value: blank() },
    uChk: { value: new Vector4(0, 0, 1, 1) },
    uChkOn: { value: 0 },
    uPen: { value: 0 },
    uBurst: { value: 0 },
  }
  const rects = Array.from({ length: MAX_RECTS }, () => new Vector4())
  const rectsPx = Array.from({ length: MAX_RECTS }, () => new Vector4())
  const rectPush = new Array<number>(MAX_RECTS).fill(0)
  const rectFloor = new Array<number>(MAX_RECTS).fill(1)
  const rectFeather = new Array<number>(MAX_RECTS).fill(1)
  const calmPx = Array.from({ length: MAX_CALM }, () => new Vector4())

  const velVar = gpu.addVariable('texVel', VEL_FRAG, gpu.createTexture())
  const posVar = gpu.addVariable('texPos', POS_FRAG, pos0)
  gpu.setVariableDependencies(velVar, [posVar, velVar])
  gpu.setVariableDependencies(posVar, [posVar, velVar])
  const vu = velVar.material.uniforms
  Object.assign(vu, target, {
    uDt: { value: 0 },
    uTime: { value: 0 },
    uIntroOn: { value: 1 },
    uMouseOn: { value: 0 },
    uMouseSpeed: { value: 0 },
    uScatter: { value: 0 },
    uDissolve: { value: 1 },
    uRadius: { value: 0.6 },
    uRayO: { value: new Vector3(0, 0, 9) },
    uRayD: { value: new Vector3(0, 0, -1) },
    uMouseVel: { value: new Vector3() },
    uViewProj: { value: new Matrix4() },
    uHalf: { value: new Vector2(1, 1) },
    uRects: { value: rects },
    uRectPush: { value: rectPush },
    uRectCount: { value: 0 },
    uK: { value: PHYS.k },
    uDamp: { value: PHYS.damp },
    uRep: { value: PHYS.rep },
    uImp: { value: PHYS.imp },
    uDrag: { value: PHYS.drag },
    uCurl: { value: PHYS.curl },
    uDecay: { value: PHYS.decay },
    uVmax: { value: PHYS.vmax },
  })
  const pu = posVar.material.uniforms
  Object.assign(pu, target, { tCloud: { value: cloud }, uDt: { value: 0 }, uTime: { value: 0 }, uIntroOn: { value: still ? 0 : 1 }, uIntroP: { value: 0 } })
  if (gpu.init() !== null) {
    renderer.dispose()
    return null
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(N * 3), 3))
  geo.setAttribute('aRef', new BufferAttribute(ref, 2))
  geo.setAttribute('aInfo', new BufferAttribute(info, 4))
  const ptU = {
    ...target,
    tPos: { value: gpu.getCurrentRenderTarget(posVar).texture },
    tVel: { value: gpu.getCurrentRenderTarget(velVar).texture },
    uDpr: { value: dpr },
    uGlow: { value: 0 },
    uFlash: { value: 0 },
    uAspect: { value: 1 },
    uOpA: { value: 1 },
    uOpB: { value: 1 },
    uKeep: { value: 1 },
    uStatic: { value: still ? 1 : 0 },
    uCA: { value: 1 },
    uTrans: { value: 0 },
    uChkGlow: { value: 0 },
    uWarm: { value: 1 },
    uHotMix: { value: PC.hotMix },
    uRectsPx: { value: rectsPx },
    uRectFloor: { value: rectFloor },
    uRectFeather: { value: rectFeather },
    uRectCount: { value: 0 },
    uPeak: { value: TRANS_PEAK },
    uPulseAmt: { value: TUNE.pulseStrength },
    uActA: { value: 1 },
    uActB: { value: 1 },
    uTransAct: { value: TUNE.transitionActive },
    uSizeNear: { value: TUNE.pointSize.near },
    uVarA: { value: 1 },
    uVarB: { value: 1 },
    uSizeFar: { value: TUNE.pointSize.far },
    uScrollGlow: { value: 0 },
    uPulse: { value: new Vector4(0, 0, 1, 0) },
    uPulseT: { value: 0 },
    uPulseOn: { value: 0 },
    uBand: { value: 0 },
    uBandH: { value: BAND_H },
    uViewH: { value: 1 },
    uCalmPx: { value: calmPx },
    uCalmCount: { value: 0 },
    uCalmR: { value: 160 * dpr },
    cBase: { value: sw(PC.base) },
    cGlint: { value: sw(PC.glint) },
    cSparkA: { value: sw(PC.sparkA) },
    cSparkB: { value: sw(PC.sparkB) },
    cPulse: { value: sw(PC.pulse) },
    cCoolA: { value: sw(PC.coolA) },
    cCoolB: { value: sw(PC.coolB) },
    cCalm: { value: sw(PC.calm) },
    cFringeA: { value: sw(PC.fringeA) },
    cFringeB: { value: sw(PC.fringeB) },
  }
  const points = new Points(geo, new ShaderMaterial({ vertexShader: PT_VERT, fragmentShader: PT_FRAG, uniforms: ptU, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, premultipliedAlpha: true }))
  points.frustumCulled = false
  const scene = new Scene()
  scene.add(points)
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 100)
  camera.position.set(0, 0, CAM_Z)
  const tan = Math.tan((FOV / 2) * (Math.PI / 180))

  const composer = new EffectComposer(renderer)
  composer.setPixelRatio(dpr)
  composer.addPass(new RenderPass(scene, camera))
  let bloom: UnrealBloomPass | null = mobile ? null : new UnrealBloomPass(new Vector2(256, 256), 0.25, 0.5, 0.15)
  if (bloom) composer.addPass(bloom)
  const final = new ShaderPass(FINAL)
  const fu = final.uniforms
  fu.uTextFeather.value = 24 * dpr
  fu.cGlow.value = sw(PC.glow)
  fu.cHalo.value = sw(PC.halo)
  fu.uGlowA.value = PC.glowAlpha
  fu.uHaloA.value = PC.haloAlpha
  fu.cFringeA.value = sw(PC.fringeA)
  fu.cFringeB.value = sw(PC.fringeB)
  composer.addPass(final)

  /* ---------- Layout: perfis, formas e áreas a evitar (lidos só em resize/refresh) ---------- */
  let view: View = { W: 1, H: 1, hw: 1, hh: 1, px: 1, cx: 0, mobile, N }
  let profiles: Profile[] = []
  let avoid: Rect[] = []
  let calm: Rect[] = []
  const texPool: DataTexture[] = []
  const anchorOf = (sel: string) => {
    const el = document.querySelector<HTMLElement>(sel)
    if (!el) return null
    const m = measure(el)
    // Forma vale quando a seção está "parada": dentro do pin, no início dele; fora, com o elemento no topo.
    const top = m.pin ? m.pin.spacerTop - m.pin.start + m.pin.rel : view.H / 2 - m.h / 2
    return { cx: (m.x0 + m.x1) / 2, cy: top + m.h / 2, size: Math.min(m.h, m.x1 - m.x0) }
  }
  function layout() {
    const W = document.documentElement.clientWidth
    const H = innerHeight
    renderer.setSize(W, H, false)
    composer.setSize(W, H)
    camera.aspect = W / H
    camera.updateProjectionMatrix()
    const hh = CAM_Z * tan
    // --container-x: borda esquerda do texto do hero (mesma variável do CSS); fallback com a mesma fórmula.
    const edge = document.querySelector('.hero-copy')?.getBoundingClientRect().left
    const cx = edge && edge > 0 ? edge : Math.max(Math.min(Math.max(20, W * 0.04), 64), (W - 1280) / 2)
    view = { W, H, hw: hh * (W / H), hh, px: (2 * hh) / H, cx, mobile, N }
    vu.uHalf.value.set(view.hw, view.hh)
    ptU.uAspect.value = W / H
    ptU.uViewH.value = H * dpr
    fu.uRes.value.set(W, H)
  }
  function refresh() {
    layout()
    const els = [...document.querySelectorAll<HTMLElement>('[data-particles]')]
    profiles = els
      .map((el, i) => {
        let cfg = JSON.parse(el.dataset.particles!) as Cfg
        if (mobile && cfg.m) cfg = { ...cfg, ...cfg.m }
        // Números de src/config/particles.ts sobrescrevem o HTML (chave "key" do data-particles).
        if (cfg.key) cfg = { ...cfg, ...TUNE.sections[cfg.key] }
        const anchor = typeof cfg.anchor === 'string' ? anchorOf(cfg.anchor) : null
        const built = buildShape(cfg, view, anchor, 11 + i * 97)
        const tex = (texPool[i] ??= blank())
        ;(tex.image.data as Float32Array).set(built.pts)
        tex.needsUpdate = true
        return { el, cfg, top: el.getBoundingClientRect().top + scrollY, built, tex }
      })
      .sort((p, q) => p.top - q.top)
    avoid = [...document.querySelectorAll<HTMLElement>('[data-particle-avoid]')].map((el) => ({ ...measure(el), text: el.dataset.particleAvoid === 'text' }))
    calm = [...document.querySelectorAll<HTMLElement>(CALM_SEL)].map(measure).filter((m) => m.h > 0 && m.x1 > m.x0)
    dirty = true
  }

  /* ---------- Estado vindo da página ---------- */
  const steps: Record<string, number> = { hub: 0, proc: 0, build: 0 }
  document.addEventListener('particles:step', (e) => {
    const d = (e as CustomEvent<{ key: string; i: number }>).detail
    steps[d.key] = d.i
  })
  const mouse = { nx: 0, ny: 0, inside: false, on: 0, has: false }
  if (!still) {
    const setP = (e: PointerEvent) => {
      mouse.nx = (e.clientX / view.W) * 2 - 1
      mouse.ny = -(e.clientY / view.H) * 2 + 1
      mouse.inside = true
    }
    addEventListener('pointermove', setP, { passive: true })
    addEventListener('pointerdown', setP, { passive: true })
    document.addEventListener('pointerleave', () => (mouse.inside = false))
    addEventListener('blur', () => (mouse.inside = false))
    addEventListener('pointerup', (e) => e.pointerType !== 'mouse' && (mouse.inside = false))
  }

  /* ---------- Matrizes das formas de objeto ---------- */
  let time = 0
  let spin = 0.6
  /** Inclinação do cubo do hero: ~15° em X; parallax do mouse ±3° (HERO_TILT / HERO_PARALLAX). */
  const HERO_TILT = 0.26
  const HERO_PARALLAX = 0.052
  let tiltX = HERO_TILT
  let tiltY = 0
  let buildRot = 0.6
  let pulseT = -1
  let pulseScale = 1
  /** Sequência do check: on (alvo check ligado), pen (caneta 0..1), burst (dissolução), glow (pulso ao fechar), seq (mouse/velocidade). */
  const chk = { on: 0, pen: -0.15, burst: 0, glow: 0, seq: 0 }
  const q = new Quaternion()
  const eul = new Euler()
  const sv = new Vector3()
  const rotM = new Matrix4()
  const backM = new Matrix4()
  function matFor(p: Profile, out: Matrix4) {
    const b = p.built
    // Planas: rotação leve e contínua (oscila ±2°) em torno do centro da forma.
    if (!b.object) {
      const th = 0.035 * Math.sin(time * 0.3 + p.top * 0.001)
      return out.makeTranslation(b.center.x, b.center.y, 0).multiply(rotM.makeRotationZ(th)).multiply(backM.makeTranslation(-b.center.x, -b.center.y, 0))
    }
    let rx = 0.42
    let ry = spin
    let s = b.size
    if (p.cfg.shape === 'wirecube') {
      rx = 0.45
      ry = buildRot
    } else if (p === profiles[0]) {
      rx = tiltX
      ry = spin + tiltY
      s *= pulseScale
    } else s *= pulseScale
    q.setFromEuler(eul.set(rx, ry, 0))
    return out.compose(b.center, q, sv.setScalar(s))
  }
  function sparkFor(p: Profile, out: Vector3) {
    const b = p.built
    if (b.rings) {
      const R = b.rings[steps.hub % b.rings.length]
      const t = time * 0.9
      return out.set(b.center.x + Math.cos(t) * R, b.center.y + Math.sin(t) * R, 0)
    }
    if (b.wave) {
      const w = b.wave
      const y = w.y0 + ((steps.proc + 0.5) / 4) * (w.y1 - w.y0)
      return out.set(wX(view, w.x0 + w.amp * Math.sin(w.k * y)), wY(view, y), 0)
    }
    return out.copy(b.center)
  }

  /* ---------- Scroll: par de formas (A, B) e progresso t ---------- */
  let pair = [-1, -1]
  let tMix = 0
  let localGrow = 1
  let wasCta = false
  /** Seção dominante (para o acender) e tempo desde a troca. */
  let domIdx = -1
  let ignIdx = -1
  let ignT = 0
  function scrollState(s: number) {
    const H = view.H
    let A = 0
    let B = 0
    let t = 0
    for (let i = 1; i < profiles.length; i++) {
      const st = profiles[i].top - 0.85 * H
      const en = profiles[i].top - 0.2 * H
      if (s < st) break
      if (s < en) {
        A = i - 1
        B = i
        t = (s - st) / (en - st)
      } else {
        A = i
        B = i
        t = 0
      }
    }
    return { A, B, t }
  }

  /* ---------- Intro ---------- */
  let introP = still ? 1 : 0
  let introRate = 0
  let introRun = false
  let introDone: (() => void) | null = null
  let onProg: ((p: number) => void) | undefined
  let ready = still

  /* ---------- Quadro ---------- */
  const ray = new Raycaster()
  const ndc = new Vector2()
  const hit = new Vector3()
  const prevHit = new Vector3()
  const mVel = new Vector3()
  const tmp = new Vector3()
  const tmp2 = new Vector2()
  const vp = new Matrix4()
  let lastScroll = scrollY
  let scrollV = 0
  let scatter = 0
  let dirty = true
  let keep = 1
  const perf: number[] = []

  function step(dt: number) {
    time += dt
    if (introRun) {
      introP = Math.min(1, introP + dt * introRate)
      onProg?.(introP)
      if (introP >= 1) {
        introRun = false
        vu.uIntroOn.value = pu.uIntroOn.value = 0
        ready = true
        introDone?.()
      }
    }
    pu.uIntroP.value = introP

    // Scroll: forma atual e turbulência por velocidade
    const s = scrollY
    scrollV = Math.max(scrollV * 0.9, Math.min(0.3, (Math.abs(s - lastScroll) / Math.max(dt, 1 / 120) / 9000)))
    lastScroll = s
    const st = scrollState(s)
    if (!profiles.length) return
    const A = profiles[st.A]
    const B = profiles[st.B]
    if (pair[0] !== st.A || pair[1] !== st.B) {
      pair = [st.A, st.B]
      target.tA.value = A.tex
      target.tB.value = B.tex
    }
    tMix = st.t
    target.uT.value = tMix
    // Fechamento no CTA: pulso quando o cubo final assenta
    const cta = profiles.findIndex((p, i) => i > 0 && p.cfg.shape === 'cube')
    const arrived = cta > 0 && st.B === cta && (st.A === cta || tMix > 0.95)
    if (arrived && !wasCta && ready && !still) pulseT = 0
    wasCta = arrived

    if (pulseT >= 0) {
      pulseT += dt / 0.9
      const k = Math.sin(Math.PI * Math.min(pulseT, 1))
      pulseScale = 1 + 0.04 * k
      ptU.uGlow.value = k
      ptU.uFlash.value = fu.uFlash.value = Math.max(0, 1 - pulseT) ** 2
      if (pulseT >= 1) pulseT = -1
    }

    // Check do formulário: uniforms da sequência; respiração leve enquanto está montado
    target.uChkOn.value = chk.on
    target.uPen.value = chk.pen
    target.uBurst.value = chk.burst
    target.uChk.value.w = 1 + 0.018 * Math.sin(time * 3.2) * chk.on
    ptU.uChkGlow.value = chk.glow

    // Cubo do hero: rotação lenta + inclinação pelo mouse; cubo fino gira para a face do item ativo
    const heroMix = st.A === 0 ? 1 - tMix : 0
    mouse.on += ((mouse.inside && ready ? 1 : 0) - mouse.on) * Math.min(1, dt * 6)
    spin += dt * 0.15
    tiltX += (HERO_TILT - mouse.ny * HERO_PARALLAX * mouse.on * heroMix - tiltX) * Math.min(1, dt * 3)
    tiltY += (mouse.nx * HERO_PARALLAX * mouse.on * heroMix - tiltY) * Math.min(1, dt * 3)
    // Glow atrás do cubo do hero mais discreto (~12% coral, ~14% halo indigo) para não competir com as letras.
    fu.uGlowA.value = PC.glowAlpha * (1 - 0.4 * heroMix)
    fu.uHaloA.value = PC.haloAlpha * (1 - 0.6 * heroMix)
    buildRot += (0.6 + steps.build * (Math.PI / 2) - buildRot) * Math.min(1, dt * 2.5)
    matFor(A, target.uMatA.value)
    matFor(B, target.uMatB.value)
    sparkFor(A, target.uSparkA.value)
    sparkFor(B, target.uSparkB.value)
    // Barras sobem com o progresso dentro da própria seção
    const growOf = (p: Profile) => (p.cfg.shape === 'bars' ? Math.min(1, Math.max(0.05, (s - (p.top - 0.9 * view.H)) / (0.9 * view.H))) : 1)
    localGrow = growOf(B)
    target.uGrowA.value.set(growOf(A), A.built.base)
    target.uGrowB.value.set(localGrow, B.built.base)

    const mix = (a: number | undefined, b: number | undefined, d: number) => (a ?? d) + ((b ?? d) - (a ?? d)) * tMix
    // Acender: a seção que passa a dominar parte de alpha 0.3 e chega ao alvo em 0.8 s.
    const dom = tMix < 0.5 ? st.A : st.B
    if (dom !== domIdx) {
      if (domIdx >= 0 && ready && !still) {
        ignIdx = dom
        ignT = 0
      }
      domIdx = dom
    }
    ignT += dt
    const full = (p: Profile) => (p.cfg.opacity ?? 0.6) >= 1
    const opOf = (i: number) => {
      const p = profiles[i]
      let o = p.cfg.opacity ?? 0.6
      // Mobile: faixas de cima/baixo com a forma a 0.5-0.7 (hero e CTA final ficam em 1).
      if (mobile && !full(p)) o = Math.min(TUNE.mobileOpacity[1], Math.max(TUNE.mobileOpacity[0], o))
      if (i === ignIdx && ignT < IGNITE_S && o > IGNITE_FROM) o = IGNITE_FROM + (o - IGNITE_FROM) * (1 - (1 - ignT / IGNITE_S) ** 3)
      return o
    }
    ptU.uOpA.value = opOf(st.A)
    ptU.uOpB.value = opOf(st.B)
    ptU.uActA.value = A.cfg.activeFraction ?? 1
    ptU.uActB.value = B.cfg.activeFraction ?? 1
    const varOf = (p: Profile) => (full(p) ? 1 : TUNE.brightnessVariation)
    ptU.uVarA.value = varOf(A)
    ptU.uVarB.value = varOf(B)
    const sizeOf = (p: Profile) => (full(p) ? TUNE.pointSizeFull : TUNE.pointSize)
    ptU.uSizeNear.value = mix(sizeOf(A).near, sizeOf(B).near, 0)
    ptU.uSizeFar.value = mix(sizeOf(A).far, sizeOf(B).far, 0)
    ptU.uBand.value = mobile ? 1 - mix(+full(A), +full(B), 0) : 0
    // Pulso coral: forma dominante, some durante a troca; sem pulso no movimento reduzido.
    const P = profiles[dom].built.pulse
    ptU.uPulseOn.value = P && !still ? 1 - 4 * tMix * (1 - tMix) : 0
    if (P) ptU.uPulse.value.set(...P)
    ptU.uPulseT.value = (time / PULSE_S) % 1
    ptU.uWarm.value = mix(A.cfg.warm, B.cfg.warm, PC.warmOutside)
    const trans = 4 * tMix * (1 - tMix)
    const ca = mix(A.cfg.ca, B.cfg.ca, 0)
    ptU.uCA.value = ca
    ptU.uTrans.value = trans
    fu.uCA.value = 0.004 * Math.max(ca, trans)
    // Glow (mancha atrás da forma) só nos cubos do hero e do CTA final: 0..1. Bloom leve em todas as seções.
    const glowOf = (p: Profile) => (p.built.object ? 1 : 0)
    fu.uGlowAmt.value = mix(glowOf(A), glowOf(B), 0)
    const gp = st.A === st.B || tMix < 0.5 ? A.built.center : B.built.center
    fu.uGlowPos.value.set(gp.x / view.hw / 2 + 0.5, gp.y / view.hh / 2 + 0.5)
    if (chk.on > 0) {
      const c = target.uChk.value
      fu.uGlowPos.value.lerp(tmp2.set(c.x / view.hw / 2 + 0.5, c.y / view.hh / 2 + 0.5), chk.on)
      fu.uGlowAmt.value = Math.max(fu.uGlowAmt.value, chk.on) * (1 + 0.5 * chk.glow)
    }
    if (bloom) {
      bloom.strength = mix(A.cfg.bloom, B.cfg.bloom, TUNE.bloomStrength) + 0.2 * chk.glow * chk.on
      bloom.enabled = bloom.strength > 0.01
    }
    vu.uRadius.value = mix(A.cfg.mouse, B.cfg.mouse, 0.55)

    // Áreas de conteúdo visíveis (até 8) em NDC e px
    let n = 0
    const dprH = view.H * dpr
    for (const m of avoid) {
      if (n >= MAX_RECTS) break
      const top = viewTop(m, s)
      if (top > view.H || top + m.h < 0) continue
      const x0 = m.x0 / view.W
      const x1 = m.x1 / view.W
      const y0 = 1 - (top + m.h) / view.H
      const y1 = 1 - top / view.H
      rects[n].set(x0 * 2 - 1, y0 * 2 - 1, x1 * 2 - 1, y1 * 2 - 1)
      rectsPx[n].set(x0 * view.W * dpr, y0 * dprH, x1 * view.W * dpr, y1 * dprH)
      // Texto solto: ~25% + empurrão suave; vidro: ~60%, sem empurrão (o blur do card suaviza).
      rectPush[n] = m.text ? 1 : 0
      rectFloor[n] = m.text ? GL.underText : GL.underGlass
      rectFeather[n] = (m.text ? 40 : 6) * dpr
      n++
    }
    vu.uRectCount.value = ptU.uRectCount.value = n
    let tn = 0
    for (let i = 0; i < n; i++) if (rectPush[i] > 0) (fu.uTextPx.value as Vector4[])[tn++].copy(rectsPx[i])
    fu.uTextCount.value = tn
    let c = 0
    for (const m of calm) {
      if (c >= MAX_CALM) break
      const top = viewTop(m, s)
      if (top > view.H || top + m.h < 0) continue
      calmPx[c++].set(m.x0 * dpr, (view.H - top - m.h) * dpr, m.x1 * dpr, (view.H - top) * dpr)
    }
    ptU.uCalmCount.value = c

    // Cursor em mundo: raio do ponteiro; velocidade pelo ponto no plano z=0
    ray.setFromCamera(ndc.set(mouse.nx, mouse.ny), camera)
    const o = ray.ray.origin
    const d = ray.ray.direction
    hit.copy(o).addScaledVector(d, -o.z / d.z)
    if (mouse.has && dt > 0) mVel.lerp(tmp.subVectors(hit, prevHit).divideScalar(dt), 0.35)
    prevHit.copy(hit)
    mouse.has = mouse.inside
    if (!mouse.inside) mVel.multiplyScalar(0.8)
    vu.uRayO.value.copy(o)
    vu.uRayD.value.copy(d)
    vu.uMouseVel.value.copy(mVel).clampLength(0, 6)
    // Durante o check a repulsão quase desliga (não quebra o desenho) e a velocidade máxima sobe (segue a caneta).
    vu.uMouseOn.value = mouse.on * (1 - 0.9 * chk.seq)
    vu.uVmax.value = PHYS.vmax * (1 + 1.5 * chk.seq)
    vu.uMouseSpeed.value = Math.min(mVel.length(), 6)

    scatter += (scrollV - scatter) * Math.min(1, dt * 4)
    vu.uScatter.value = scatter
    // Scroll rápido: turbulência (uScatter) e brilho temporário.
    ptU.uScrollGlow.value = still ? 0 : Math.min(1, scatter / 0.12)
    vu.uViewProj.value.copy(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    vu.uDt.value = pu.uDt.value = dt
    vu.uTime.value = pu.uTime.value = time
    if (!still) gpu.compute()
    ptU.tPos.value = gpu.getCurrentRenderTarget(posVar).texture
    ptU.tVel.value = gpu.getCurrentRenderTarget(velVar).texture
    composer.render(dt)
  }

  /** Alvo check: ordena as partículas pela posição x do cubo final (rotação atual) e dá a cada uma um f ao longo do traço. */
  function buildCheck() {
    const cta = profiles.find((p, i) => i > 0 && p.cfg.shape === 'cube') ?? profiles[0]
    const b = cta.built
    const src = b.pts
    const cs = Math.cos(spin)
    const sn = Math.sin(spin)
    const key = new Float32Array(N)
    for (let i = 0; i < N; i++) key[i] = src[i * 4] * cs + src[i * 4 + 2] * sn - src[i * 4 + 1] * 0.15
    const idx = Array.from({ length: N }, (_, i) => i).sort((p, q) => key[p] - key[q])
    const tex = target.tC.value
    const d = tex.image.data as Float32Array
    const r = makeRnd(23)
    const share = mobile ? 0.7 : 0.45 // fração visível no check (o resto some no caminho)
    idx.forEach((texel, rank) => {
      const off = (r() + r() + r() - 1.5) / 1.5
      d.set([rank / (N - 1), off, (r() - 0.5) * 0.12, r() < share ? 0.6 + 0.4 * r() : 0], texel * 4)
    })
    tex.needsUpdate = true
    // Desktop: no lugar do cubo, ao lado do formulário. Mobile: grande, acima do formulário.
    if (mobile) target.uChk.value.set(0, wY(view, view.H * 0.25), 0.62 * view.W * view.px, 1)
    else target.uChk.value.set(b.center.x, b.center.y, b.size * 1.3, 1)
  }
  const tweenChk = (vars: gsap.TweenVars) => new Promise<void>((r) => void gsap.to(chk, { ...vars, onComplete: () => r() }))
  const waitS = (s: number) => new Promise<void>((r) => void gsap.delayedCall(s, r))
  /** Solta o check (curl) e reforma o cubo com pulso suave. */
  async function releaseCheck() {
    await tweenChk({ burst: 1, duration: 0.3, ease: 'power2.out' })
    await tweenChk({ on: 0, duration: 0.55, ease: 'power2.inOut' })
    pulseT = 0
    await tweenChk({ burst: 0, seq: 0, glow: 0, duration: 0.7, ease: 'power2.out' })
  }

  let last = 0
  let lastStaticScroll = -1
  function frame() {
    const now = performance.now()
    const elapsed = last ? (now - last) / 1000 : 1 / 60
    last = now
    if (still) {
      // Movimento reduzido: redesenha só quando o scroll muda
      if (scrollY === lastStaticScroll && !dirty) return
      lastStaticScroll = scrollY
      dirty = false
      step(0)
      return
    }
    step(Math.min(elapsed, 1 / 30))
    if (ready) {
      perf.push(elapsed * 1000)
      if (perf.length >= 90) {
        const avg = perf.reduce((a, b) => a + b, 0) / perf.length
        perf.length = 0
        if (avg > 20) {
          if (bloom) {
            composer.removePass(bloom)
            bloom = null
          } else if (keep > 0.4) ptU.uKeep.value = keep = Math.max(0.4, keep * 0.8)
        }
      }
    }
  }
  document.addEventListener('visibilitychange', () => (last = 0))

  refresh()
  ScrollTrigger.addEventListener('refresh', refresh)
  let rt = 0
  addEventListener('resize', () => {
    clearTimeout(rt)
    rt = window.setTimeout(() => ScrollTrigger.refresh(), 150)
  })
  await renderer.compileAsync(scene, camera)
  gsap.ticker.add(frame) // mesmo relógio do Lenis: scroll e partículas no mesmo quadro
  requestAnimationFrame(() => document.documentElement.classList.add('particles-ready'))

  return {
    intro(duration, onProgress) {
      if (still || ready) {
        onProgress?.(1)
        return Promise.resolve()
      }
      onProg = onProgress
      introRate = Math.max(introRate, 1 / Math.max(duration, 0.1))
      introRun = true
      return new Promise<void>((r) => (introDone = r))
    },
    skip() {
      introRate = Math.max(introRate, 1 / 0.35)
    },
    pulse() {
      if (!still) pulseT = 0
    },
    async celebrate(result, onDrawn) {
      if (still || !ready) return result
      gsap.killTweensOf(chk)
      buildCheck()
      chk.pen = -0.15
      // 1. Partículas do cubo se soltam (~0.5 s); o envio corre em paralelo.
      await tweenChk({ burst: 1, seq: 1, duration: 0.5, ease: 'power2.out' })
      const ok = await result
      if (!ok) {
        await releaseCheck()
        return false
      }
      // 2. Traço: curto descendo, depois longo subindo (~0.9 s).
      chk.on = 1
      await tweenChk({ pen: 1.15, burst: 0, duration: 0.9, ease: 'power1.inOut' })
      // 3. Fecha: pulso de glow; segura ~1.4 s enquanto o formulário mostra o sucesso.
      onDrawn()
      gsap.fromTo(chk, { glow: 1 }, { glow: 0, duration: 1.1, ease: 'power2.out' })
      await waitS(1.4)
      // 4. Dissolve de novo e volta ao cubo.
      await releaseCheck()
      return true
    },
  }
}
