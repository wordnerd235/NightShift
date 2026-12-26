// Sky, rain, splashes, steam and lightning bolts.
import * as THREE from 'three';
import { U, COMMON, LIGHTS, RAINMAP, MAXL } from './shading.js';
import { LAYER } from './layers.js';

export const S = { uFlash: { value: new THREE.Vector4(0, 0.2, -1, 0) }, uDawn: { value: 0 }, uCover: { value: 1 }, uGlow: { value: 1 }, uSteam: { value: 1 }, uBoom: { value: new THREE.Vector4(0, 20, 0, 0) } };

// ------------------------------------------------------------------ sky dome
export function makeSky(scene, q) {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: { ...U, ...S }, defines: { SKYS: q.skySteps },
    vertexShader: 'out vec3 vD; void main(){ vec4 w=vec4(position*900.+cameraPosition,1.); vD=position; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=gl_Position.w*.9999999; }',
    fragmentShader: `${COMMON} in vec3 vD; layout(location=0) out vec4 o; uniform sampler2D tN; uniform float uTime,uDawn,uCover,uGlow; uniform vec4 uFlash,uBoom; uniform vec3 uFlP,uFlC;
 float cl(vec2 p){ vec2 w=vec2(uTime*.0009,uTime*.0004); float lod=clamp(log2(length(p-cameraPosition.xz)/900.),0.,6.); float a=textureLod(tN,p*.00016+w*.6,lod*.4).r; float b=textureLod(tN,p*.00047+w+a*.16,lod*.7).r; float c=textureLod(tN,p*.0015+w*1.7+b*.10,lod).r; float e=textureLod(tN,p*.0048+w*2.5+c*.06,lod+.5).r; return a*.44+b*.32+c*.17+e*.07; }
 void main(){ vec3 d=normalize(vD); float y=max(d.y,.0); const float H=520.; float k=H/(y+.055); vec2 p=d.xz*k+cameraPosition.xz; float dist=length(vec3(d.xz*k,H));
  float n=mix(.5,cl(p),smoothstep(.0,.045,d.y)); float th=smoothstep(.36,.64,n); // thickness
  vec2 toF=normalize(uFlP.xz-p+1e-3); float nF=cl(p+toF*110.); float relF=clamp(.55+(n-nF)*11.,.02,2.4);
  float hz=exp(-y*5.5);
  vec3 c=mix(vec3(.0050,.0070,.0098),vec3(.0017,.0024,.0036),th); // cloud body, thin parts brighter
  // glow of the rest of the site on the cloud base
  float az=atan(d.z,d.x); float site=.55+.45*cos(az+1.9)+.25*cos(az*2.+.6); c+=uGlow*vec3(.088,.040,.0135)*hz*site*(.55+.9*(1.-th)); c+=uGlow*vec3(.022,.0125,.0062)*exp(-y*1.9)*(.15+th*1.1)*site;
  // lightning inside the cloud
  { vec3 fd=normalize(uFlash.xyz); float cs=max(dot(d,fd),0.); float g=pow(cs,7.)*1.0+pow(cs,60.)*2.4+.075; vec2 toL=normalize(fd.xz*600.-p*.2+1e-3); float nl=cl(p+toL*110.); float rel=clamp(.55+(nl-n)*5.,.04,2.2); c+=uFlash.w*vec3(.40,.56,1.)*.62*g*rel*mix(1.15,.55,th)*(.25+.75*smoothstep(-.02,.12,d.y)); }
  // flare lights the storm from below
  { float fh=H-uFlP.y; float q=dot(p-uFlP.xz,p-uFlP.xz)+fh*fh; float e=fh/(q*sqrt(q))*2.1e5; e=e/(1.+e*.35); vec3 fc=uFlC*vec3(1.,.74,.52); c+=fc*e*relF*(.05+1.35*th*th*th)*.060; vec3 fd=normalize(uFlP-cameraPosition); float cs=max(dot(d,fd),0.); c+=uFlC*(pow(cs,24.)*.0022+pow(cs,260.)*.022); }
  // low scud under the main deck: ragged, fast, and close enough for the flare to light it properly
  { float k2=175./(y+.05); vec2 p2=d.xz*k2+cameraPosition.xz+uTime*vec2(5.,2.); float n2=cl(p2*2.7+740.); float a2=smoothstep(.47,.64,n2)*smoothstep(.015,.10,y)*(1.-.75*uDawn)*.9; vec2 tf=normalize(uFlP.xz-p2+1e-3); float n3=cl((p2+tf*24.)*2.7+740.); float rl=clamp(.55+(n2-n3)*16.,.03,2.8); float q=dot(p2-uFlP.xz,p2-uFlP.xz)+11500.; float e2=1.23e6/(q*sqrt(q)); c=mix(c,vec3(.0020,.0026,.0036)+uGlow*vec3(.020,.0105,.0045)*hz*site+uFlash.w*vec3(.02,.028,.05)*rl,a2*.8); c+=uFlC*vec3(1.,.66,.40)*e2*rl*a2*.105; }
  // fireball
  if(uBoom.w>0.){ float q=dot(p-uBoom.xz,p-uBoom.xz)+2.2e5; float e=5.2e7/(q*sqrt(q)); float nb=cl(p+normalize(uBoom.xz-p+1e-3)*110.); c+=uBoom.w*vec3(1.,.42,.13)*e*clamp(.55+(n-nb)*11.,.02,2.4)*(.18+th*th)*.55; vec3 bd=normalize(vec3(uBoom.xyz)-cameraPosition); c+=uBoom.w*vec3(1.,.40,.12)*pow(max(dot(d,bd),0.),40.)*.012; }
  // dawn: gap under the cloud deck in the east
  { float e=max(dot(normalize(d.xz+1e-4),normalize(vec2(.86,-.5))),0.); float gap=smoothstep(.0,.05,d.y)*smoothstep(.34,.10,d.y+(n-.5)*.16); vec3 warm=mix(vec3(1.,.42,.16),vec3(.95,.62,.45),smoothstep(0.,.2,d.y)); vec3 zen=mix(vec3(.105,.135,.19),vec3(.20,.245,.31),1.-th); float brk=smoothstep(.62,.42,n);
    vec3 dc=zen*(.55+.45*e)+warm*gap*(.10+1.5*pow(e,3.))+vec3(.55,.30,.22)*th*exp(-y*3.2)*pow(e,2.)*.9; dc+=vec3(.16,.22,.32)*brk*.8; c=mix(c,dc*.95,uDawn); }
  if(d.y<0.) c*=smoothstep(-.12,0.,d.y); o=vec4(max(c,0.),1.); }` });
  const me = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m); me.frustumCulled = false; me.layers.set(LAYER.SKY); me.renderOrder = 100; scene.add(me); return me;
}

const FXV = `${COMMON} ${LIGHTS} ${RAINMAP}
uniform float uTime; uniform vec3 uAmbU,uAmbD;
// light arriving at a small particle, with forward scattering toward the eye
vec3 partLight(vec3 p,float fwd){ vec3 L=(uAmbU+uAmbD)*1.4; vec3 V=normalize(cameraPosition-p); for(int i=0;i<${MAXL};i++){ if(i>=uLN) break; vec3 v=p-uLP[i].xyz; float d2=dot(v,v); if(d2>uLP[i].w*uLP[i].w) continue; vec3 l=-v/sqrt(d2); float c=cone(i,l); if(c<=0.) continue; float ph=mix(1.,.35+2.6*pow(max(-dot(l,V),0.),5.),fwd); L+=uLC[i].rgb*atten(i,d2+.35)*c*lampShadow1(i,v)*ph; }
 if(uSunC.b>.001) L+=uSunC*.42; if(uFlC.r>.001){ vec3 l=normalize(uFlP-p); L+=uFlC*(.05+1.1*fwd*pow(max(-dot(l,V),0.),10.))*flSh(p,0.,1.); } return L; }`;
const DTEST = 'uniform highp sampler2D tDepth; uniform vec2 uFull; uniform vec4 uProj; float linZ(float d){ return uProj.x*uProj.y/(uProj.y-d*(uProj.y-uProj.x)); }';

function quads(n) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); let s = 12345; for (let i = 0; i < n * 4; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; a[i] = s / 4294967296; } g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g; }

// ------------------------------------------------------------------ rain
export function makeRain(fx, gfx) {
  const uni = { ...U, ...gfx.pu, uFull: gfx.pu.uFull };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, premultipliedAlpha: true, uniforms: uni, defines: { SHQ: 1 },
    vertexShader: `in vec4 aS; out vec3 vC; out float vX,vY; out float vA; uniform float uRain; uniform vec4 uProj; uniform vec2 uFull; ${FXV}
 void main(){ bool far=aS.w>.55; vec3 B=far?vec3(46.,22.,46.):vec3(15.,11.,15.); float sp=mix(8.5,11.,aS.w); vec3 vel=vec3(.095,-1.,.045)*sp; vec3 o=cameraPosition-B*.5; vec3 p=aS.xyz*B+vel*uTime; p=o+mod(p-o,B);
  vec3 q=rainUV(p); float ok=rainAt(q)*step(fract(aS.x*37.+aS.y*11.),uRain); float len=mix(.16,.30,aS.w)*(far?1.7:1.); vec3 ax=normalize(vel); vec3 V=cameraPosition-p; float dist=length(V); vec3 sd=normalize(cross(ax,V)); float px=dist*uProj.w*2./uFull.y; float w=max(.0011,px*.55); 
  vec3 wp=p-ax*len*position.y+sd*w*position.x; vC=partLight(p,1.); vX=position.x; vA=ok*(.0011/w)*smoothstep(.35,1.2,dist)*(far?1.9:1.); vY=position.y; if(ok<.5) wp=vec3(0.,-999.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`,
    fragmentShader: `in vec3 vC; in float vX,vY,vA; layout(location=0) out vec4 o; ${DTEST} void main(){ if(gl_FragCoord.z>textureLod(tDepth,gl_FragCoord.xy/uFull,0.).r) discard; o=vec4(vC*vA*.24*(1.-vX*vX*.6)*sin(vY*3.1416),0.); }` });
  const me = new THREE.Mesh(quads(gfx.q.rain), m); me.frustumCulled = false; fx.add(me);
  // splashes: positions come from the rain depth map, so they land on whatever is on top
  const ms = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, premultipliedAlpha: true, uniforms: uni, defines: { SHQ: 1 },
    vertexShader: `in vec4 aS; out vec3 vC; out vec2 vU; out float vA; out float vT; flat out vec4 vR; uniform float uRain; uniform mat4 uRainMI; ${FXV}
 void main(){ float per=.24+.14*aS.z; float t=uTime/per+aS.w*7.; float id=floor(t),f=fract(t); vec4 h=hash42(vec2(id*.731+aS.x*913.,aS.y*417.+id*.37)); float r=13.*sqrt(h.x)+.3; float a=h.y*6.2832; vec3 b=vec3(cameraPosition.x+cos(a)*r,0.,cameraPosition.z+sin(a)*r); vec3 q=rainUV(b); float d=textureLod(tRainD,q.xy,0.).r; vec4 w=uRainMI*vec4(vec3(q.xy,d)*2.-1.,1.); vec3 p=w.xyz; if(d>.999) p=b; 
  float ok=step(h.z,uRain)*step(p.y,cameraPosition.y+.6); vec3 V=cameraPosition-p; vec3 sd=normalize(vec3(V.z,0.,-V.x)); float s=mix(.014,.044,h.w*h.w)*(.5+f*.9); vR=hash42(h.xy*917.3); vec3 wp=p+sd*position.x*s+vec3(0.,1.,0.)*(position.y*s*1.15-.004); vC=partLight(p+vec3(0.,.06,0.),1.); vU=vec2(position.x,position.y); vT=f; vA=ok*(1.-f); if(ok<.5) wp=vec3(0.,-999.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`,
    fragmentShader: `in vec3 vC; in vec2 vU; in float vA,vT; flat in vec4 vR; layout(location=0) out vec4 o; ${DTEST} void main(){ if(gl_FragCoord.z>textureLod(tDepth,gl_FragCoord.xy/uFull,0.).r+.00001) discard; float cr=0.; for(int i=0;i<5;i++){ vec3 k=fract(vR.xyz*(float(i)*3.71+1.37)+vR.w*float(i)); float tt=clamp(vT*(.75+.6*k.z),0.,1.); vec2 q=vec2((k.x*2.-1.)*1.05*vT,(1.3+3.0*k.y)*tt*(1.-tt)); float s=.035+.075*k.z; cr+=smoothstep(s,s*.3,length((vU-q)*vec2(1.,.55)))*step(.02,q.y)*(.4+.9*k.y); } float base=smoothstep(.16,0.,vU.y)*smoothstep(.75,.1,abs(vU.x))*(1.-vT); o=vec4(vC*(cr*.30+base*.22)*vA,0.); }` });
  const sp = new THREE.Mesh(quads(gfx.q.splash), ms); sp.frustumCulled = false; fx.add(sp);
  return { rain: me, splash: sp };
}

// ------------------------------------------------------------------ steam
// emitters: { p, v (direction * speed), size, dens, life, n, tint }
export class Steam {
  constructor(fx, gfx, max = 420) {
    this.max = max; this.n = 0; const g = quads(max); g.instanceCount = 0; this.g = g;
    for (const n of ['aP', 'aV', 'aQ']) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4)); this.em = [];
    this.m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, ...gfx.pu, ...S }, defines: { SHQ: 1 },
      vertexShader: `in vec4 aS,aP,aV,aQ; out vec3 vC,vW; out vec2 vU; out float vA,vZ,vS; ${FXV}
 void main(){ float life=aV.w; float t=uTime/life+aS.x; float f=fract(t),id=floor(t); vec4 h=hash42(vec2(id*1.31+aS.y*77.,aS.z*31.+id)); float sp=length(aV.xyz); float a=f*life; vec3 p=aP.xyz+aV.xyz*(1.-exp(-a*1.1))/1.1+vec3(.42,.0,.16)*a*a*.16*min(1.,1.5/(.3+sp))+vec3(0.,.16,0.)*a+(h.xyz-.5)*vec3(1.,.5,1.)*aP.w*f*2.2; float s=aP.w*(.22+1.9*f+.12*a); vec3 V=cameraPosition-p; vec3 F=normalize(V); vec3 R=normalize(cross(vec3(0.,1.,0.),F)),Up=cross(F,R); float r=h.w*6.28+f*.8*(h.x-.5); vec2 c=vec2(position.x,position.y*2.-1.); vec2 q=mat2(cos(r),sin(r),-sin(r),cos(r))*c; vec3 wp=p+(R*q.x+Up*q.y)*s; vC=partLight(p,.55)*.55+partLight(p+vec3(0.,s*.5,0.),0.)*.35; vC*=mix(vec3(1.),vec3(1.),0.); vU=c; vW=wp; vS=s; vA=aQ.x*smoothstep(0.,.08,f)*pow(1.-f,1.6)*smoothstep(.2,1.2,length(V)-s*.3); vZ=-(viewMatrix*vec4(wp,1.)).z; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`,
      fragmentShader: `precision highp sampler3D; in vec3 vC,vW; in vec2 vU; in float vA,vZ,vS; layout(location=0) out vec4 o; uniform sampler3D t3; uniform float uTime,uSteam; ${DTEST} void main(){ float r2=dot(vU,vU); if(r2>1.) discard; float z=linZ(textureLod(tDepth,gl_FragCoord.xy/uFull,0.).r); float so=smoothstep(0.,.35*vS+.05,z-vZ); if(so<=0.) discard; vec3 w=vW*.55+vec3(-.12,-.42,-.06)*uTime; float n=textureLod(t3,w,0.).r*.62+textureLod(t3,w*2.9+.3,0.).r*.38; float b=(1.-r2)*(1.-r2); float a=vA*so*smoothstep(.30,.78,n*.75+b*.42)*b*1.5*uSteam; a=clamp(a,0.,.92); o=vec4(vC*a*.62,a); }` });
    const me = new THREE.Mesh(g, this.m); me.frustumCulled = false; fx.add(me); this.mesh = me;
  }
  add(e) { const n = e.n ?? 14; const o = { start: this.n, n, dens: e.dens ?? 0.4 }; const { aP, aV, aQ, aS } = this.g.attributes; for (let i = 0; i < n && this.n < this.max; i++, this.n++) { aP.setXYZW(this.n, ...e.p, e.size ?? 0.3); aV.setXYZW(this.n, ...(e.v ?? [0, 1, 0]), e.life ?? 4); aQ.setXYZW(this.n, o.dens, 0, 0, 0); aS.setX(this.n, i / n); } this.g.instanceCount = this.n; [aP, aV, aQ, aS].forEach((a) => (a.needsUpdate = true)); this.em.push(o); return o; }
  setDens(o, d) { const a = this.g.attributes.aQ; for (let i = 0; i < o.n; i++) a.setX(o.start + i, d); a.needsUpdate = true; }
}
