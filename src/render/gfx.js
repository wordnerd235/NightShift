// Renderer and frame graph:
//   planar reflection -> HDR scene (MSAA) -> half-res fog + AO -> combine -> particles/flame -> bloom -> grade -> FXAA/upscale
import * as THREE from 'three';
import { U, COMMON, LIGHTS, MAXL, uberMaterial, preMat, depthMat, gratingDepthMat } from './shading.js';
import { makeTextures, textureMaterials } from './textures.js';
import { Lamps, drawDepth } from './lamps.js';
import { LAYER } from './layers.js';
import { GFX } from '../config.js';

const VS = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const fs = (uniforms, frag, defines = {}, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms, defines, vertexShader: VS, fragmentShader: 'in vec2 vUv; layout(location=0) out vec4 o;\n' + frag, ...extra });
const DEPTH = `uniform highp sampler2D tDepth; uniform vec4 uProj; // near, far, tan x, tan y
float linZ(float d){ return uProj.x*uProj.y/(uProj.y-d*(uProj.y-uProj.x)); }
vec3 vpos(vec2 uv,float z){ return vec3((uv*2.-1.)*uProj.zw*z,-z); }\n`;

export class Gfx {
  constructor(canvas, qName, context) {
    this.q = { ...GFX.quality[qName] }; this.qName = qName; { const o = new URLSearchParams(location.search); for (const k of Object.keys(this.q)) if (o.has('q.' + k)) this.q[k] = +o.get('q.' + k); }
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, context, antialias: false, alpha: false, stencil: false, depth: false, preserveDrawingBuffer: /[?&]shot/.test(location.search), powerPreference: 'high-performance' });
    r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false; r.setPixelRatio(1);
    const gl = r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    this.software = /swiftshader|llvmpipe|software|basic render/i.test(this.gpu); this.integrated = /intel/i.test(this.gpu);
    this.scene = new THREE.Scene(); this.fx = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true;
    this.camera = new THREE.PerspectiveCamera(GFX.fov, 16 / 9, 0.07, 1500);
    this.camera.layers.enable(LAYER.GROUND); this.camera.layers.enable(LAYER.DETAIL); this.camera.layers.enable(LAYER.GRATE); this.camera.layers.enable(LAYER.SKY); this.camera.layers.enable(LAYER.ROOFGLASS);
    this.reflCam = new THREE.PerspectiveCamera(); this.reflCam.layers.set(LAYER.MAIN); this.reflCam.layers.enable(LAYER.GRATE); this.reflCam.layers.enable(LAYER.SKY); this.reflCam.layers.enable(LAYER.GLOW); this.reflCam.layers.enable(LAYER.ROOFGLASS);
    this.texMats = textureMaterials();
    this.lamps = new Lamps(this.q.shadowTile);
    // materials used by the world
    const sq = { shadowTaps: this.q.shadowTaps };
    this.mats = { uber: uberMaterial({}, sq), ground: uberMaterial({ GROUND: 1, JOINTS: 1 }, sq), sign: uberMaterial({ SIGN: 1 }, sq), grate: uberMaterial({ GRATING: 1, ...(this.q.msaa ? { A2C: 1 } : {}) }, sq), grateSolid: uberMaterial({ GRATING: 1 }, sq) };
    this.grade = { exposure: 1, flash: 0, warm: 0, fade: 1, sat: 1, dawn: 0 };
    this.scale = 1; this.prepass = !/[?&]prepass=0/.test(location.search); this.frame = 0;
    this._sun(); this._post(); this.resize();
    this.parallel = !!gl.getExtension('KHR_parallel_shader_compile'); if (this.parallel) this._link(this._own()); // workers compile while the unit is being built
  }
  _own() { return [...this.texMats, ...Object.values(this.mats), preMat, depthMat, gratingDepthMat, this.mHalf, this.mBlur, this.mComb, this.mDown, this.mUp, this.mGrade, this.mFinal]; }
  _link(mats, geo) { const s = new THREE.Scene(); for (const m of mats) s.add(new THREE.Mesh(geo?.get(m) ?? this.quad.geometry, m)); this.renderer.setRenderTarget(this.rtS); this.renderer.compile(s, this.camera); this.renderer.setRenderTarget(null); }
  // Compile every shader before the first one is used. Drawing with an unfinished shader blocks the browser's graphics process,
  // and on Windows, where Direct3D shaders compile slowly, a block of about 30 s makes Chrome kill that process.
  async compileAll(progress, tick, stopped) {
    const all = new Set(this._own()), geo = new Map(); // a mesh without normals gets a different shader variant, so use the real shapes
    for (const s of [this.scene, this.fx]) s.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { if (!all.has(m)) { all.add(m); geo.set(m, o.geometry); } }); });
    const gl = this.renderer.getContext(), prog = (m) => this.renderer.properties.get(m).currentProgram, n = all.size; let done = 0;
    if (this.parallel) { this._link(all, geo); for (;;) { done = 0; for (const m of all) if (prog(m)?.isReady() !== false) done++; progress(done, n); if (done === n || stopped()) return; await tick(50); } }
    for (const m of all) { if (stopped()) return; this._link([m], geo); const p = prog(m); if (p) gl.getProgramParameter(p.program, gl.LINK_STATUS); progress(++done, n); await tick(0); }
  }
  // Wait until the graphics card has finished what it was given, so that no single batch of work gets long enough to trip a timeout.
  async settle(tick) { const gl = this.renderer.getContext(), f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return; gl.flush(); for (let i = 0; i < 600; i++) { const s = gl.clientWaitSync(f, 0, 0); if (s !== gl.TIMEOUT_EXPIRED) break; await tick(10); } gl.deleteSync(f); }
  async makeTextures(tick) { const r = this.renderer, t = await makeTextures(r, this.texMats, this.q.tex, Math.min(this.q.aniso, r.capabilities.getMaxAnisotropy()), tick); U.tA.value = t.A; U.tB.value = t.B; U.tN.value = t.noise; U.t3.value = t.noise3; }
  _sun() {
    const S = this.q.sun; U.uSunRes.value = S;
    const mk = (w, h, cmp) => { const rt = new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); rt.texture.generateMipmaps = false; const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); if (cmp) { d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; } else d.minFilter = d.magFilter = THREE.NearestFilter; rt.depthTexture = d; return rt; };
    this.sunRT = mk(S * 2, S, true); U.tSun.value = this.sunRT.depthTexture;
    this.rainRT = mk(this.q.rainMap, this.q.rainMap, false); U.tRainD.value = this.rainRT.depthTexture;
    this.sunCam = new THREE.OrthographicCamera(-34, 34, 34, -34, 1, 140); this.flCam = new THREE.PerspectiveCamera(30, 1, 50, 230);
    this.rainCam = new THREE.OrthographicCamera(-40, 40, 40, -40, 1, 41);
  }
  renderRainMap(center = [4, 0, -2]) {
    const c = this.rainCam; c.position.set(center[0] - 2.4, 30, center[2] - 1.2); c.up.set(0, 0, -1); c.lookAt(center[0], 0, center[2]); c.updateMatrixWorld(); c.updateProjectionMatrix();
    const r = this.renderer; r.setRenderTarget(this.rainRT); r.clear(true, true, false); drawDepth(r, this.scene, c, [LAYER.MAIN, LAYER.ROOFGLASS]);
    U.uRainM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uRainMI.value.copy(U.uRainM.value).invert();
  }
  // lightning / dawn shadow. dir points from the ground to the light
  renderSunShadow(dir) {
    const c = this.sunCam, d = dir.clone().normalize(), S = U.uSunRes.value; c.position.set(4, 3, -3).addScaledVector(d, 70); c.up.set(0, Math.abs(d.y) > 0.95 ? 0 : 1, Math.abs(d.y) > 0.95 ? 1 : 0); c.lookAt(4, 3, -3); c.updateMatrixWorld();
    this._half(0, c); U.uSunM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uSunD.value.copy(d);
  }
  renderFlareShadow(pos) { const c = this.flCam; c.position.copy(pos); c.up.set(0, 1, 0); c.lookAt(4, 3, -3); c.updateMatrixWorld(); this._half(1, c); U.uFlM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uFlP.value.copy(pos); }
  _half(i, c) { const S = U.uSunRes.value, rt = this.sunRT, r = this.renderer; rt.viewport.set(i * S, 0, S, S); rt.scissor.copy(rt.viewport); rt.scissorTest = true; r.setRenderTarget(rt); r.clear(true, true, false); drawDepth(r, this.scene, c, [LAYER.MAIN, LAYER.GRATE]); }

  // capture surroundings into a small cube map for ambient light and metal reflections
  captureEnv(pos) {
    if (!this.cubeRT) { this.cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cube = new THREE.CubeCamera(0.1, 1000, this.cubeRT); this.blank = new THREE.WebGLCubeRenderTarget(4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cube.children.forEach((c) => { c.layers.set(LAYER.MAIN); [LAYER.GROUND, LAYER.SKY, LAYER.GRATE, LAYER.GLOW, LAYER.ROOFGLASS].forEach((l) => c.layers.enable(l)); }); }
    const on = U.uReflOn.value; U.uReflOn.value = 0; U.tEnv.value = this.blank.texture;
    const g = this._grateSwap(true); this.cube.position.set(...pos); this.renderer.autoClear = true;
    // all lamps, not only those in view: pick nearest for the capture
    const c = this.camera.clone(); c.fov = 170; c.position.set(pos[0], 40, pos[2]); c.lookAt(...pos); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.lamps.update(c, MAXL);
    this.cube.update(this.renderer, this.scene); this.renderer.autoClear = false; this._grateSwap(false, g); U.uReflOn.value = on; U.tEnv.value = this.cubeRT.texture;
  }
  _grateSwap(on, prev) { if (on) { this.scene.traverse((o) => { if (o.material === this.mats.grate) o.material = this.mats.grateSolid; }); } else this.scene.traverse((o) => { if (o.material === this.mats.grateSolid) o.material = this.mats.grate; }); }

  _post() {
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    const P = this.pu = { tDepth: { value: null }, uProj: { value: new THREE.Vector4() }, tColor: { value: null }, tHalf: { value: null }, uCamM: { value: new THREE.Matrix4() }, uHalf: { value: new THREE.Vector2() }, uFull: { value: new THREE.Vector2() }, uDirB: { value: new THREE.Vector2() } };
    const vol = this.q.fogSteps;
    this.mHalf = fs({ ...U, ...P }, `${COMMON} ${DEPTH} uniform int uZ; uniform mat4 uCamM; uniform vec3 uCam; uniform float uTime,uFrame; uniform vec4 uFog; uniform vec2 uHalf; uniform highp sampler3D t3;
${LIGHTS}
void main(){ float d=textureLod(tDepth,vUv,0.).r; float z=linZ(d); vec3 vp=vpos(vUv,z); float jit=ign(gl_FragCoord.xy+5.588*mod(uFrame,8.)); float ao=1.;
#if AOS > 0
 if(d<1.&&z<60.){ vec2 px=1./uHalf; float zl=linZ(textureLod(tDepth,vUv-vec2(px.x,0.),0.).r),zr=linZ(textureLod(tDepth,vUv+vec2(px.x,0.),0.).r),zd=linZ(textureLod(tDepth,vUv-vec2(0.,px.y),0.).r),zu=linZ(textureLod(tDepth,vUv+vec2(0.,px.y),0.).r);
  vec3 dx=abs(zl-z)<abs(zr-z)?vp-vpos(vUv-vec2(px.x,0.),zl):vpos(vUv+vec2(px.x,0.),zr)-vp; vec3 dy=abs(zd-z)<abs(zu-z)?vp-vpos(vUv-vec2(0.,px.y),zd):vpos(vUv+vec2(0.,px.y),zu)-vp; vec3 n=normalize(cross(dx,dy));
  float R=.75; float sr=min(R/(z*uProj.w)*.5,.22); float s=0.; float jj=ign(gl_FragCoord.xy)*6.2832;
  for(int i=uZ;i<AOS;i++){ float a=(float(i)+.5)/float(AOS); float th=jj+float(i)*2.39996; vec2 su=vUv+vec2(cos(th)*uProj.w/uProj.z,sin(th))*sr*a; float sz=linZ(textureLod(tDepth,su,0.).r); vec3 v=vpos(su,sz)-vp; float vv=dot(v,v),vn=dot(v,n)-.012-.0025*z; float f=max(R*R-vv,0.)/(R*R); s+=f*f*max(vn,0.)/(sqrt(vv)*.35+vv+.02)*.32; }
  ao=clamp(1.-2.3*s/float(AOS)*2.2,0.,1.); ao=mix(ao,1.,smoothstep(35.,60.,z)); }
#endif
 vec3 rd=normalize((uCamM*vec4(vpos(vUv,1.),0.)).xyz); float tmax=min(length(vp),110.); vec3 L=vec3(0.);
#if VST > 0
 for(int i=0;i<uLN;i++){ vec3 c=uLP[i].xyz-uCam; float b=dot(c,rd); float D2=max(dot(c,c)-b*b,0.); float r=uLP[i].w*.8; if(D2>r*r) continue; float h=sqrt(r*r-D2); float t0=max(b-h,.05),t1=min(b+h,tmax); if(t1<=t0) continue;
  float D=sqrt(D2)+.05; float A=atan((t0-b)/D),B=atan((t1-b)/D); float acc=0.;
  for(int j=uZ;j<VST;j++){ float xi=(float(j)+jit)/float(VST); float t=clamp(b+D*tan(mix(A,B,xi)),t0,t1); vec3 p=uCam+rd*t; vec3 v=p-uLP[i].xyz; float dl=length(v); float cn=cone(i,-v/dl); if(cn<=0.) continue; float w=1.-dl/uLP[i].w; float dn=.35+1.3*textureLod(t3,p*vec3(.085,.12,.085)+uTime*vec3(.012,-.004,.008),0.).r; acc+=cn*lampShadow1(i,v)*w*w*dn*exp(-uFog.x*(t+dl)); }
  L+=uLC[i].rgb*acc*(B-A)/D/float(VST)*(i==0?.28:1.); }
 L*=uFog.y*.0796;
 if(uFlC.r>.001){ float acc=0.; for(int j=uZ;j<10;j++){ float xi=(float(j)+jit)/10.; float t=xi*xi*min(tmax,70.); vec3 p=uCam+rd*t; acc+=flSh(p,jit,2.)*exp(-uFog.x*t)*2.*xi*min(tmax,70.)*.1; } float mu=dot(rd,normalize(uFlP-uCam)); L+=uFlC*acc*uFog.y*(.0007+.0052*pow(max(mu,0.),12.)); }
 if(uSunC.r+uSunC.b>.001) L+=uSunC*(1.-exp(-tmax*.02))*uFog.y*mix(.35,.9*pow(max(dot(rd,uSunD),0.),4.)+.05,step(uSunC.b,uSunC.r));
#endif
 o=vec4(min(L,vec3(60.)),ao); }`, { AOS: this.q.ao, VST: vol, SHQ: 1 });
    this.mBlur = fs({ ...P }, `${DEPTH} uniform sampler2D tHalf; uniform vec2 uDirB; void main(){ float z=linZ(textureLod(tDepth,vUv,0.).r); vec4 s=textureLod(tHalf,vUv,0.)*1.; float w=1.; for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 u=vUv+uDirB*float(i); float zz=linZ(textureLod(tDepth,u,0.).r); float k=exp(-float(i*i)*.13)*max(0.,1.-abs(zz-z)/(.06*z+.12)); s+=textureLod(tHalf,u,0.)*k; w+=k; } o=s/w; }`);
    this.mComb = fs({ ...U, ...P }, `${COMMON} ${DEPTH} uniform sampler2D tColor,tHalf; uniform vec2 uHalf; uniform vec4 uFog; uniform vec3 uFogC,uSunC; uniform mat4 uCamM; void main(){ float d=textureLod(tDepth,vUv,0.).r; float z=linZ(d); vec3 c=textureLod(tColor,vUv,0.).rgb;
 vec2 g=vUv*uHalf-.5; vec2 f=fract(g); g=(floor(g)+.5)/uHalf; vec4 s=vec4(0.); float w=1e-5; for(int i=0;i<4;i++){ vec2 q=vec2(float(i&1),float(i>>1)); vec2 u=g+q/uHalf; float zz=linZ(textureLod(tDepth,u,0.).r); vec2 b=mix(1.-f,f,q); float k=b.x*b.y/(.02+abs(zz-z)/z*8.)+1e-5; s+=textureLod(tHalf,u,0.)*k; w+=k; } s/=w;
 float t=length(vpos(vUv,z)); float lum=dot(c,vec3(.3,.5,.2)); float ao=mix(s.a,1.,smoothstep(.6,6.,lum)*.6); if(d>=1.) ao=1.; c*=ao;
 float T=d>=1.?1.:exp(-uFog.x*t); c=c*T+uFogC*(1.-T)+s.rgb; o=vec4(c,1.); }`);
    this.mDown = fs({ ...P, uT: { value: new THREE.Vector2() }, uFirst: { value: 0 } }, `uniform sampler2D tColor; uniform vec2 uT; uniform float uFirst; vec3 S(vec2 u){ vec3 c=min(textureLod(tColor,u,0.).rgb,vec3(80.)); if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=max(l-.0,0.)/(l+1.6); c/=1.+l*.045; } return c; } void main(){ vec3 c=S(vUv)*4.+S(vUv+uT)+S(vUv-uT)+S(vUv+vec2(uT.x,-uT.y))+S(vUv+vec2(-uT.x,uT.y)); o=vec4(c/8.,1.); }`);
    this.mUp = fs({ ...P, uT: { value: new THREE.Vector2() }, uW: { value: 1 } }, `uniform sampler2D tColor; uniform vec2 uT; uniform float uW; void main(){ vec3 c=vec3(0.); c+=textureLod(tColor,vUv+vec2(-uT.x*2.,0.),0.).rgb+textureLod(tColor,vUv+vec2(uT.x*2.,0.),0.).rgb+textureLod(tColor,vUv+vec2(0.,uT.y*2.),0.).rgb+textureLod(tColor,vUv-vec2(0.,uT.y*2.),0.).rgb; c+=2.*(textureLod(tColor,vUv+uT,0.).rgb+textureLod(tColor,vUv-uT,0.).rgb+textureLod(tColor,vUv+vec2(uT.x,-uT.y),0.).rgb+textureLod(tColor,vUv+vec2(-uT.x,uT.y),0.).rgb); o=vec4(c/12.*uW,1.); }`, {}, { blending: THREE.AdditiveBlending, transparent: true });
    this.mGrade = fs({ ...P, tBloom: { value: null }, uExp: { value: 1 }, uFade: { value: 1 }, uFx: { value: new THREE.Vector4() }, uAsp: { value: 1.77 } }, `uniform sampler2D tColor,tBloom; uniform float uExp,uFade,uAsp; uniform vec4 uFx; // bloom, warm, sat, dawn
 vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; return mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b); }
 void main(){ vec3 c=textureLod(tColor,vUv,0.).rgb; vec3 b=textureLod(tBloom,vUv,0.).rgb; c+=b*uFx.x*vec3(1.06,.97,.9); vec2 q=vUv-.5; q.x*=uAsp*.62; float vg=1.-smoothstep(.25,1.05,length(q))*.55; c*=uExp*vg;
 float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uFx.z); 
 c=mix(c,c*vec3(.86,1.,1.14),(1.-smoothstep(.0,.11,l))*.55*(1.-uFx.y)); c+=vec3(.0010,.0017,.0021)*(1.-uFx.y*.5);
 c=clamp(aces(c),0.,1.); c=mix(c,c*c*(3.-2.*c),.38); c*=mix(vec3(1.),vec3(1.02,1.,.965),smoothstep(.35,1.,l)); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c*=uFade; o=vec4(c,dot(c,vec3(.299,.587,.114))); }`);
    this.mFinal = fs({ ...P, uTime: U.uTime, uFull: P.uFull, uGrain: { value: 0.03 } }, `${COMMON} uniform sampler2D tColor; uniform vec2 uFull; uniform float uTime,uGrain; void main(){ vec2 t=1./uFull; vec4 m=textureLod(tColor,vUv,0.); float nw=textureLod(tColor,vUv+vec2(-t.x,-t.y)*.5,0.).a,ne=textureLod(tColor,vUv+vec2(t.x,-t.y)*.5,0.).a,sw=textureLod(tColor,vUv+vec2(-t.x,t.y)*.5,0.).a,se=textureLod(tColor,vUv+t*.5,0.).a; float mn=min(m.a,min(min(nw,ne),min(sw,se))),mx=max(m.a,max(max(nw,ne),max(sw,se)));
 vec3 c=m.rgb; if(mx-mn>max(.045,mx*.11)){ vec2 d=vec2(-((nw+ne)-(sw+se)),((nw+sw)-(ne+se))); float rd=max((nw+ne+sw+se)*.03125,.0078); float rm=1./(min(abs(d.x),abs(d.y))+rd); d=clamp(d*rm,-8.,8.)*t; vec4 A=.5*(textureLod(tColor,vUv+d*(1./3.-.5),0.)+textureLod(tColor,vUv+d*(2./3.-.5),0.)); vec4 B=A*.5+.25*(textureLod(tColor,vUv-d*.5,0.)+textureLod(tColor,vUv+d*.5,0.)); c=(B.a<mn||B.a>mx)?A.rgb:B.rgb; }
 float g=hash12(gl_FragCoord.xy+fract(uTime*7.13)*911.)-.5; float l=dot(c,vec3(.3,.59,.11)); c+=g*uGrain*(1.-l*.7)*smoothstep(0.,.06,l+.02); c+=(hash12(gl_FragCoord.yx+31.)-.5)/255.; o=vec4(c,1.); }`);
  }
  resize(w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1) {
    const r = this.renderer; const nW = Math.max(2, Math.round(w * dpr)), nH = Math.max(2, Math.round(h * dpr)); r.setSize(nW, nH, false);
    const cap = this.capH ?? this.q.capH; const k = Math.min(1, cap / nH) * this.scale; const W = this.W = Math.max(2, Math.round(nW * k)), H = this.H = Math.max(2, Math.round(nH * k));
    ['rtS', 'rtH', 'rtB', 'rtC', 'rtL', 'rtR'].forEach((n) => this[n]?.dispose()); this.blo?.forEach((x) => x.dispose());
    const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false };
    this.rtS = new THREE.WebGLRenderTarget(W, H, { ...HF, depthBuffer: true, samples: this.q.msaa }); this.rtS.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    const hw = Math.ceil(W / 2), hh = Math.ceil(H / 2); this.rtH = new THREE.WebGLRenderTarget(hw, hh, HF); this.rtB = new THREE.WebGLRenderTarget(hw, hh, HF); this.rtC = new THREE.WebGLRenderTarget(W, H, HF);
    this.rtL = new THREE.WebGLRenderTarget(W, H, { ...HF, type: THREE.UnsignedByteType });
    const rs = this.q.refl; this.rtR = new THREE.WebGLRenderTarget(Math.max(2, Math.ceil(W * rs)), Math.max(2, Math.ceil(H * rs)), { ...HF, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); U.tRefl.value = this.rtR.texture; U.uReflOn.value = rs > 0 ? 1 : 0;
    this.blo = []; let bw = W, bh = H; for (let i = 0; i < 6; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); this.blo.push(new THREE.WebGLRenderTarget(bw, bh, HF)); }
    this.camera.aspect = W / H; this.camera.updateProjectionMatrix();
  }
  pass(m, rt) { this.quad.material = m; this.renderer.setRenderTarget(rt); this.renderer.render(this.qs, this.qc); }
  render() {
    const r = this.renderer, c = this.camera, P = this.pu; r.info.reset(); this.frame++;
    c.updateMatrixWorld(); U.uCam.value.setFromMatrixPosition(c.matrixWorld); U.uFrame.value = this.frame;
    this.lamps.update(c, this.q.lamps);
    if (this.lamps.flash.power > 0 && this.q.flashShadow) this.lamps.drawShadow(r, this.scene, this.lamps.flash, [LAYER.MAIN, LAYER.GRATE]);
    if (U.uReflOn.value > 0 && U.uCam.value.y < 30) { // mirror the camera in y = 0; right axis flipped to keep handedness
      const rc = this.reflCam, e = c.matrixWorld.elements; rc.projectionMatrix.copy(c.projectionMatrix); rc.projectionMatrixInverse.copy(c.projectionMatrixInverse); const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(-e[0], e[1], -e[2]), new THREE.Vector3(e[4], -e[5], e[6]), new THREE.Vector3(e[8], -e[9], e[10]));
      rc.quaternion.setFromRotationMatrix(m); rc.position.set(e[12], -e[13], e[14]); rc.updateMatrixWorld(); U.uReflPass.value = 1; this._grateSwap(true); r.setRenderTarget(this.rtR); r.clear(true, true, false); r.render(this.scene, rc); this._grateSwap(false); U.uReflPass.value = 0;
    }
    U.uRes.value.set(this.W, this.H); r.setRenderTarget(this.rtS); r.clear(true, true, false); if (this.prepass) { const lm = c.layers.mask; c.layers.set(LAYER.MAIN); c.layers.enable(LAYER.DETAIL); this.scene.overrideMaterial = preMat; r.render(this.scene, c); this.scene.overrideMaterial = null; c.layers.mask = lm; } r.render(this.scene, c); this.mainCalls = r.info.render.calls; this.mainTris = r.info.render.triangles;
    const ty = Math.tan(c.fov * Math.PI / 360); P.uProj.value.set(c.near, c.far, ty * c.aspect, ty); P.uCamM.value.copy(c.matrixWorld); P.tDepth.value = this.rtS.depthTexture; P.uFull.value.set(this.W, this.H); P.uHalf.value.set(this.rtH.width, this.rtH.height);
    this.pass(this.mHalf, this.rtH);
    P.tHalf.value = this.rtH.texture; P.uDirB.value.set(1 / this.rtH.width, 0); this.pass(this.mBlur, this.rtB); P.tHalf.value = this.rtB.texture; P.uDirB.value.set(0, 1 / this.rtH.height); this.pass(this.mBlur, this.rtH); P.tHalf.value = this.rtH.texture;
    P.tColor.value = this.rtS.texture; this.pass(this.mComb, this.rtC);
    r.setRenderTarget(this.rtC); r.render(this.fx, c);
    let src = this.rtC; for (let i = 0; i < this.blo.length; i++) { P.tColor.value = src.texture; this.mDown.uniforms.uT.value.set(1 / src.width, 1 / src.height); this.mDown.uniforms.uFirst.value = i === 0 ? 1 : 0; this.pass(this.mDown, this.blo[i]); src = this.blo[i]; }
    for (let i = this.blo.length - 1; i > 0; i--) { const s = this.blo[i]; P.tColor.value = s.texture; this.mUp.uniforms.uT.value.set(0.5 / s.width, 0.5 / s.height); this.mUp.uniforms.uW.value = 0.85; this.pass(this.mUp, this.blo[i - 1]); }
    const G = this.mGrade.uniforms, g = this.grade; P.tColor.value = this.rtC.texture; G.tBloom.value = this.blo[0].texture; G.uExp.value = GFX.exposure * g.exposure; G.uFade.value = g.fade; G.uFx.value.set(GFX.bloom, g.warm, GFX.saturation * g.sat, g.dawn); G.uAsp.value = c.aspect; this.pass(this.mGrade, this.rtL);
    P.tColor.value = this.rtL.texture; this.mFinal.uniforms.uGrain.value = GFX.grain; this.pass(this.mFinal, null);
  }
}
