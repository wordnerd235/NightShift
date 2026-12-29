// Ray-marched fire. Flame: a wind-blown diffusion flame (flare tip, or the fire left after loss of containment).
// Fireball: one rising, cooling ball that turns to smoke. Both are drawn after fog, and again into the mirror and the environment capture.
import * as THREE from 'three';
import { U, COMMON } from './shading.js';
import { LAYER } from './layers.js';
import { FLARE } from '../config.js';

const BOX_VS = 'out vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
const HEAD = `${COMMON} precision highp sampler3D; in vec3 vW; layout(location=0) out vec4 o; uniform sampler3D t3; uniform float uTime; uniform vec4 uFog; uniform vec3 uLo,uHi;
#ifdef MANUAL
uniform highp sampler2D tDepth; uniform vec2 uFull; uniform vec4 uProj; uniform mat4 uCamM; float linZ(float d){ return uProj.x*uProj.y/(uProj.y-d*(uProj.y-uProj.x)); }
#endif
bool box(vec3 ro,vec3 rd,out float a,out float b){ vec3 i=1./rd; vec3 p=(uLo-ro)*i,q=(uHi-ro)*i; vec3 mn=min(p,q),mx=max(p,q); a=max(max(mn.x,mn.y),max(mn.z,0.)); b=min(mx.x,min(mx.y,mx.z)); return b>a; }
float limit(vec3 rd){
#ifdef MANUAL
 float z=linZ(textureLod(tDepth,gl_FragCoord.xy/uFull,0.).r); vec3 f=-vec3(uCamM[2].xyz); return z/max(dot(rd,f),.01);
#else
 return 1e5;
#endif
}
float n3(vec3 p){ return textureLod(t3,p,0.).r; }`;

function pair(gfx, uni, frag, defs) {
  const g = new THREE.BoxGeometry(1, 1, 1); const mk = (D, manual) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: !manual, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, ...(manual ? gfx.pu : {}), ...uni }, defines: { ...D, ...(manual ? { MANUAL: 1 } : {}) }, vertexShader: BOX_VS, fragmentShader: HEAD + frag });
  const a = new THREE.Mesh(g, mk(defs, true)), b = new THREE.Mesh(g, mk({ ...defs, STEPS: Math.round(defs.STEPS * 0.45) }, false)); for (const m of [a, b]) { m.frustumCulled = false; m.renderOrder = 300; } b.layers.set(LAYER.GLOW); gfx.fx.add(a); gfx.scene.add(b); return [a, b];
}
const place = (ms, lo, hi) => { for (const m of ms) { m.position.copy(lo).add(hi).multiplyScalar(0.5); m.scale.copy(hi).sub(lo); m.updateMatrixWorld(); } };

export class Flame {
  // wide: base radius as a share of length. smoke: 0..1
  constructor(gfx, pos, { wide = 0.022, smoke = 0.5, gain = 1, wind = FLARE.wind } = {}) {
    this.u = { uP: { value: new THREE.Vector3(...pos) }, uL: { value: 1 }, uWide: { value: wide }, uSmoke: { value: smoke }, uGain: { value: gain }, uWind: { value: new THREE.Vector2(...wind) }, uLo: { value: new THREE.Vector3() }, uHi: { value: new THREE.Vector3() }, uAge: { value: 0 } };
    this.ms = pair(gfx, this.u, `uniform vec3 uP; uniform float uL,uWide,uSmoke,uGain,uAge; uniform vec2 uWind;
 // distance field of the flame body: positive inside. h: height share of the visible flame
 float field(vec3 p,out float h,out float core,out float smk){ vec3 q=p-uP; h=q.y/uL; core=0.; smk=0.; if(h<-.01) return -1.;
  float hc=max(h,0.); vec2 ax=uWind*uL*(hc*.55+hc*hc*.62); // the jet starts upright, then the wind takes it
  float s=1./uL; float v=uAge; // how far the fire has risen so far, added up in update(). Never multiply a running time by something that changes: the pattern then slides back and forth
  vec3 g=vec3(uWind.x,1.,uWind.y); g.xz*=.95; // the way the fire travels: up, and along the lean. The pattern is carried, never skewed
  vec3 a0=q*s,a=a0-g*v*.38; vec3 b=(a0-g*v*.42)*vec3(.55,.40,.55); vec3 w1=vec3(n3(b+vec3(0.,0.,.3)),n3(b+vec3(.37,0.,.7)),n3((a0-g*v*.38)*vec3(1.3,.8,1.3)+vec3(.1,0.,.5)))-.5;
  vec2 d=q.xz-ax-w1.xy*uL*(.05+.62*hc); float r=length(d)*s;
  float puff=n3(vec3(.31,hc*.85-v*.35,.77))-.5; // swellings that form at the tip of the stack and ride up
  float R=(uWide+.275*pow(hc,.60)*(1.-smoothstep(.55,1.35,hc)*.45))*(1.+puff*.85*smoothstep(.04,.35,hc)); 
  float n1=n3(a*vec3(1.9,1.25,1.9)+w1*.45+vec3(0.,0.,v*.05)),n2=n3(a*vec3(4.9,3.1,4.9)+w1*1.1+vec3(.2,0.,.1-v*.09)),n4=n3(a*vec3(10.5,7.2,10.5)+w1*1.6+vec3(.5,0.,.4+v*.13));
  float n=n1*.52+n2*.31+n4*.17; float edge=1.-r/R; float gap=smoothstep(.52,1.42,h+w1.z*.45-puff*.35);
  smk=clamp((edge+.35)*.9+(n-.5)*3.2,0.,1.)*smoothstep(.70,1.25,h)*smoothstep(2.3,1.2,h);
  float f=edge*1.05+(n-.5)*(1.5+2.9*hc)-gap*1.05-1.8*smoothstep(1.02,1.30,h)+.12; core=clamp(edge*1.1-hc*.42+(n2-.5)*.7,0.,1.); return f; }
 void main(){ vec3 ro=cameraPosition,rd=normalize(vW-cameraPosition); float a,b; if(!box(ro,rd,a,b)) discard; b=min(b,limit(rd)); if(b<=a) discard;
  float dt=(b-a)/float(STEPS); float t=a+dt*ign(gl_FragCoord.xy+5.588*mod(uTime*60.,8.)); vec3 L=vec3(0.); float T=1.; float k=1./uL;
  for(int i=0;i<STEPS;i++){ vec3 p=ro+rd*t; float h,c,sm; float f=field(p,h,c,sm); 
   if(f>0.){ float d=smoothstep(0.,.34,f); float tm=clamp(.18+.62*c+.42*d-.46*max(h-.25,0.),0.,1.); vec3 e=mix(vec3(1.,.21,.022),vec3(1.,.42,.095),smoothstep(.08,.45,tm)); e=mix(e,vec3(1.,.72,.33),smoothstep(.52,.95,tm)); e*=mix(1.1,13.,tm*tm)*d*smoothstep(1.3,.85,h); float ab=1.-exp(-d*dt*k*15.); L+=T*e*ab*uGain; T*=1.-ab; }
   if(sm>0.&&uSmoke>0.){ float den=sm*sm*uSmoke; float ab=1.-exp(-den*dt*k*2.6); float lit=exp(-max(h-.5,0.)*3.1); L+=T*ab*(vec3(1.,.40,.14)*lit*.34+vec3(.008,.009,.011))*uGain; T*=1.-ab; }
   if(T<.02) break; t+=dt; }
  float fg=exp(-uFog.x*a*.8); o=vec4(L*fg,(1.-T)*mix(.55,1.,fg)); }`, { STEPS: gfx.q.flareSteps });
    this.L = 0; this.t = 0; this.set(0);
  }
  set(L) { this.L = L; const u = this.u, on = L > 0.05; for (const m of this.ms) m.visible = on; if (!on) return; u.uL.value = L; const p = u.uP.value, w = u.uWind.value, far = u.uSmoke.value > 0 ? 2.1 : 1.35, r = L * 0.46; const ex = w.x * L * (far * 0.55 + far * far * 0.62), ez = w.y * L * (far * 0.55 + far * far * 0.62); u.uLo.value.set(p.x - r + Math.min(0, ex), p.y - 0.02 * L, p.z - r + Math.min(0, ez)); u.uHi.value.set(p.x + r + Math.max(0, ex), p.y + L * far, p.z + r + Math.max(0, ez)); place(this.ms, u.uLo.value, u.uHi.value); }
  update(dt) { this.t += dt; const L = this.L, a = this.u.uAge; a.value = (a.value + dt * (0.9 + 6 / (2 + L)) * (1.15 + 0.25 / (0.15 + L * 0.03))) % 10000; } // about two hours, long before the numbers get too big for the shader
}

export class Fireball {
  constructor(gfx, pos) {
    this.p = new THREE.Vector3(...pos); this.age = -1; this.u = { uC: { value: new THREE.Vector3() }, uR: { value: 1 }, uA: { value: 0 }, uLo: { value: new THREE.Vector3() }, uHi: { value: new THREE.Vector3() } };
    this.ms = pair(gfx, this.u, `uniform vec3 uC; uniform float uR,uA;
 void main(){ vec3 ro=cameraPosition,rd=normalize(vW-cameraPosition); float a,b; if(!box(ro,rd,a,b)) discard; b=min(b,limit(rd)); if(b<=a) discard; float dt=(b-a)/float(STEPS); float t=a+dt*ign(gl_FragCoord.xy); vec3 L=vec3(0.); float T=1.; float cool=exp(-uA*.50);
  for(int i=0;i<STEPS;i++){ vec3 p=ro+rd*t; vec3 q=(p-uC)/uR; // ball that rolls into a ring, with a stem below it
   float ph=length(q.xz); float ring=length(vec2(ph-.42*min(uA*.35,1.),q.y*1.12)); float stem=ph+.12-.10*smoothstep(-2.6,-.3,q.y); float d0=ring-.62; if(q.y<0.) d0=min(d0,max(stem-.16,q.y)); 
   vec3 w=q*.62; w.y-=uA*.10; float n=n3(w+vec3(.63,.44,.81))*.42+n3(w*2.7+vec3(.35,-uA*.09+.2,.7))*.35+n3(w*6.4+vec3(.6,-uA*.15,.2))*.23; float d=-d0+(n-.5)*1.55; 
   if(d>0.){ float s=smoothstep(0.,.30,d); float heat=clamp(cool*1.35-.55*smoothstep(.0,.5,n-.42)-(1.-cool)*.35+.30*d,0.,1.); vec3 e=mix(vec3(1.,.13,.010),vec3(1.,.42,.10),smoothstep(.12,.5,heat)); e=mix(e,vec3(1.,.76,.40),smoothstep(.5,1.,heat)); e*=heat*heat*16.; e+=vec3(.022,.018,.016)*(.35+.65*smoothstep(-.6,.8,-q.y+n))+vec3(1.,.33,.08)*.10*cool*smoothstep(.5,-.9,q.y); float ab=1.-exp(-s*dt/uR*9.*mix(1.,.5,clamp(uA*.06,0.,1.))); L+=T*e*ab; T*=1.-ab; } if(T<.02) break; t+=dt; }
  float fade=smoothstep(26.,12.,uA); float fg=exp(-uFog.x*a*.8); o=vec4(L*fg*fade,(1.-T)*fade); }`, { STEPS: gfx.q.flareSteps }); for (const m of this.ms) m.visible = false;
  }
  start() { this.age = 0; }
  // returns light intensity 0..1
  update(dt) { if (this.age < 0) return 0; this.age += dt; const a = this.age, on = a < 26; for (const m of this.ms) m.visible = on; const R = 3 + 17 * (1 - Math.exp(-a * 1.25)) + a * 0.85; const u = this.u; u.uA.value = a; u.uR.value = R; u.uC.value.copy(this.p); u.uC.value.y += R * 0.55 + 7 * a * Math.min(1, a / 3) * 0.62; const c = u.uC.value, r = R * 1.6; u.uLo.value.set(c.x - r, Math.max(-0.2, c.y - R * 3), c.z - r); u.uHi.value.set(c.x + r, c.y + r * 0.95, c.z + r); place(this.ms, u.uLo.value, u.uHi.value); return Math.min(1, a / 0.12) * Math.exp(-a * 0.62) * 1.15; }
}

// The flare stack: visible flame, its light, flicker and the shadow it throws
export class Flare {
  constructor(gfx) { this.g = gfx; const [x, , z] = FLARE.base; this.f = new Flame(gfx, [x, FLARE.tip + 0.6, z], { smoke: 0.55 }); this.L = 0; this.target = 0; this.t = 0; this.k = 0; }
  update(dt, length) { this.t += dt; const up = length > this.L; this.L += (length - this.L) * Math.min(1, dt * (up ? 1.5 : 0.7)); const t = this.t, fl = 1 + 0.085 * Math.sin(t * 7.3 + Math.sin(t * 3.1) * 2) + 0.06 * Math.sin(t * 13.7 + 1.3) + 0.05 * Math.sin(t * 2.3); this.f.set(this.L); this.f.update(dt); const k = this.k = Math.min(1.5, (this.L / FLARE.refLength) ** 2 * fl); const c = FLARE.light; U.uFlC.value.setRGB(c[0] * k, c[1] * k, c[2] * k); if (this.L < 3) U.uFlC.value.setRGB(0, 0, 0); }
}
