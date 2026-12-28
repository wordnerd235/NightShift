// Shared uniforms, shared GLSL and the "uber" PBR material used by almost every surface.
import * as THREE from 'three';
import { LAYER_PARAMS, LAYERS } from './textures.js';

export const MAXL = 16;       // lamps evaluated per pixel (index 0 is always the flashlight)
export const LAMP_NEAR = 0.55;
const v4s = (n) => Array.from({ length: n }, () => new THREE.Vector4());
const u = (value) => ({ value });

// One object shared by reference between all materials.
export const U = {
  uZ: u(0), // always 0. A loop that starts at uZ cannot be unrolled by the Direct3D compiler, which otherwise takes many seconds
  uTime: u(0), uRain: u(1), uWet: u(1), uCam: u(new THREE.Vector3()), uRes: u(new THREE.Vector2(1, 1)), uFrame: u(0),
  tA: u(null), tB: u(null), tN: u(null), t3: u(null), tEnv: u(null), tSign: u(null),
  uLN: u(0), uLP: u(v4s(MAXL)), uLD: u(v4s(MAXL)), uLC: u(v4s(MAXL)), uLS: u(v4s(MAXL)), uLR: u(v4s(MAXL)), tLamp: u(null), uAtl: u(new THREE.Vector2(4096, 4096)),
  uSunD: u(new THREE.Vector3(0.3, 1, 0.2)), uSunC: u(new THREE.Color(0, 0, 0)), uSunM: u(new THREE.Matrix4()),
  uFlP: u(new THREE.Vector3(60, 60, -110)), uFlC: u(new THREE.Color(0, 0, 0)), uFlM: u(new THREE.Matrix4()), tSun: u(null), uSunRes: u(2048),
  uAmbU: u(new THREE.Color()), uAmbD: u(new THREE.Color()), uEnvK: u(1),
  tRainD: u(null), uRainM: u(new THREE.Matrix4()), uRainMI: u(new THREE.Matrix4()),
  tRefl: u(null), uReflPass: u(0), uReflOn: u(1), uEmCh: u(new Float32Array(16).fill(1)),
  uFog: u(new THREE.Vector4(0.012, 0.10, 0, 0)), uFogC: u(new THREE.Color(0.01, 0.012, 0.015)),
};

export const COMMON = /* glsl */`
#define PI 3.14159265
float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec4 hash42(vec2 p){ vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`;

export const LIGHTS = /* glsl */`
// Shadow lookup. Not textureLod: on Windows that becomes a gradient instruction in Direct3D, which fails in vertex shaders and forces loops to unroll.
#define SHTEX(t,p) textureGrad(t,p,vec2(0.),vec2(0.))
uniform int uLN; uniform vec4 uLP[${MAXL}],uLD[${MAXL}],uLC[${MAXL}],uLS[${MAXL}],uLR[${MAXL}];
uniform highp sampler2DShadow tLamp; uniform vec2 uAtl;
uniform vec3 uSunD,uSunC,uFlP,uFlC; uniform mat4 uSunM,uFlM; uniform highp sampler2DShadow tSun; uniform float uSunRes;
// uLS: tile x, tile y, tile size (0 = no shadow) in atlas uv, 1/tan(half fov)
vec3 lampUV(int i,vec3 v){ vec3 d=uLD[i].xyz,r=uLR[i].xyz; float z=dot(v,d); if(z<.05) return vec3(-1.); vec2 q=vec2(dot(v,r),dot(v,cross(r,d)))*uLS[i].w/z; if(abs(q.x)>.995||abs(q.y)>.995) return vec3(-1.);
  float f=uLP[i].w,n=${LAMP_NEAR.toFixed(3)}; return vec3(uLS[i].xy+(q*.5+.5)*vec2(uLS[i].z,uLS[i].z*uAtl.x/uAtl.y),((f+n)-2.*f*n/z)/(f-n)*.5+.5); }
float lampShadow1(int i,vec3 v){ if(uLS[i].z<=0.) return 1.; vec3 s=lampUV(i,v); if(s.x<0.) return 1.; return SHTEX(tLamp,vec3(s.xy,s.z-.00002)); }
float lampShadow(int i,vec3 v,float jit){ if(uLS[i].z<=0.) return 1.; vec3 s=lampUV(i,v); if(s.x<0.) return 1.; vec2 t=1./uAtl; vec2 lo=uLS[i].xy+t*2.,hi=uLS[i].xy+vec2(uLS[i].z,uLS[i].z*uAtl.x/uAtl.y)-t*2.; float a=0.;
  #if SHQ > 1
  for(int k=0;k<9;k++){ vec2 o=vec2(float(k%3)-1.,float(k/3)-1.)*1.35; a+=SHTEX(tLamp,vec3(clamp(s.xy+o*t,lo,hi),s.z-.00002)); } return a/9.;
  #else
  for(int k=0;k<4;k++){ vec2 o=vec2(float(k&1)-.5,float(k>>1)-.5)*1.5; a+=SHTEX(tLamp,vec3(clamp(s.xy+o*t,lo,hi),s.z-.00002)); } return a*.25;
  #endif
}
float cone(int i,vec3 l){ float c=dot(-l,uLD[i].xyz); float k=smoothstep(uLD[i].w,uLC[i].w,c); if(i==0){ float r=acos(clamp(c,-1.,1.))*57.3; k*=.35+.65*smoothstep(13.,6.,r)+.10*cos(r*1.6)*smoothstep(16.,4.,r); } return k; }
float atten(int i,float d2){ float r=uLP[i].w; float w=1.-d2*d2/(r*r*r*r); return max(w,0.)*max(w,0.)/(d2+.04); }
// atlas halves: x 0..0.5 lightning, 0.5..1 flare
float sunSh(vec3 p,float jit){ vec4 q=uSunM*vec4(p,1.); vec3 s=q.xyz*.5+.5; if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.)))) return 1.; float a=0.; vec2 t=vec2(.5,1.)/uSunRes; vec2 b=vec2(clamp(s.x,.002,.998)*.5,s.y);
  for(int k=0;k<4;k++){ vec2 o=vec2(float(k&1)-.5,float(k>>1)-.5)*1.6; a+=SHTEX(tSun,vec3(b+o*t,s.z-.0006)); } return a*.25; }
float flSh(vec3 p,float jit,float rad){ vec4 q=uFlM*vec4(p,1.); if(q.w<=0.) return 1.; vec3 s=q.xyz/q.w*.5+.5; if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.)))) return 1.; float a=0.; vec2 t=vec2(.5,1.)/uSunRes*rad; vec2 b=vec2(clamp(s.x,.004,.996)*.5+.5,s.y);
  for(int k=0;k<8;k++){ float fk=float(k)+.5; float r=sqrt(fk/8.),th=fk*2.39996+jit*6.283; vec2 c=b+vec2(cos(th),sin(th))*r*t; c.x=max(c.x,.501); a+=SHTEX(tSun,vec3(c,s.z-.00012)); } return a*.125; }
`;

export const RAINMAP = /* glsl */`
uniform highp sampler2D tRainD; uniform mat4 uRainM;
float rainAt(vec3 q){ if(any(lessThan(q,vec3(.001)))||any(greaterThan(q,vec3(.999)))) return 1.; return step(q.z-.0015,textureLod(tRainD,q.xy,0.).r); }
vec3 rainUV(vec3 p){ return (uRainM*vec4(p,1.)).xyz*.5+.5; }
float rainExposure(vec3 p,float r){ vec3 q=rainUV(p); return .2*(rainAt(q)+rainAt(q+vec3(r,r*.4,0.))+rainAt(q+vec3(-r*.4,r,0.))+rainAt(q+vec3(-r,-r*.4,0.))+rainAt(q+vec3(r*.4,-r,0.))); }
`;

const VERT = /* glsl */`
in vec4 aMat; in vec4 aCol; out vec3 vP,vN; out vec2 vUv; flat out vec4 vM; out vec4 vC; invariant gl_Position;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; vUv=uv; vM=aMat; vC=aCol; gl_Position=projectionMatrix*viewMatrix*w; }`;

const FRAG = /* glsl */`
precision highp sampler2DArray; precision highp samplerCube;
${COMMON}
in vec3 vP,vN; in vec2 vUv; flat in vec4 vM; in vec4 vC; layout(location=0) out vec4 outC;
uniform float uTime,uRain,uWet,uEnvK,uReflPass,uReflOn; uniform vec3 uAmbU,uAmbD; uniform vec2 uRes;
uniform sampler2DArray tA,tB; uniform sampler2D tN,tRefl,tSign; uniform samplerCube tEnv; uniform float uEmCh[16];
${LIGHTS}
${RAINMAP}
const vec4 LP[${LAYERS}]=vec4[${LAYERS}](${LAYER_PARAMS.map((p) => `vec4(${p.map((x) => x.toFixed(2)).join(',')})`).join(',')});
vec3 dec(vec3 c){ return c*c; }
mat3 cotan(vec3 N,vec3 p,vec2 uv){ vec3 dx=dFdx(p),dy=dFdy(p); vec2 ux=dFdx(uv),uy=dFdy(uv); vec3 a=cross(dy,N),b=cross(N,dx); vec3 T=a*ux.x+b*uy.x,B=a*ux.y+b*uy.y; float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); return mat3(T*m,B*m,N); }
vec2 ripples(vec2 p,float t){ vec2 n=vec2(0.); for(int k=0;k<3;k++){ float s=3.1+float(k)*2.3; vec2 q=p*s+float(k)*19.7; vec2 c=floor(q),f=fract(q)-.5; vec4 h=hash42(c+float(k)*37.); float ph=fract(t*(.8+h.z*.6)+h.w); vec2 d=f-(h.xy-.5)*.45; float r=length(d),R=ph*.48; float w=sin((r-R)*70.)*smoothstep(.075,0.,abs(r-R))*(1.-ph)*(1.-ph)*smoothstep(.5,.4,r); n+=d/max(r,.001)*w; } return n; }
vec3 F0g;
void ggx(vec3 N,vec3 V,vec3 Lv,float a2,float k,float NV,vec3 E,inout vec3 dif,inout vec3 spc){ float NL=dot(N,Lv); if(NL<=0.) return; vec3 H=normalize(V+Lv); float NH=max(dot(N,H),0.),VH=max(dot(V,H),0.); float d=NH*NH*(a2-1.)+1.; float D=a2/(PI*d*d+1e-7); float G=.25/((NL*(1.-k)+k)*(NV*(1.-k)+k)); float f=pow(1.-VH,5.); vec3 F=F0g+(1.-F0g)*f; dif+=E*NL*(1.-F); spc+=min(D*G,240.)*F*E*NL; }
void main(){
  if(uReflPass>.5&&vP.y<.015) discard;
  vec3 Ng=normalize(vN); vec3 Vv=cameraPosition-vP; float dist=length(Vv); vec3 V=Vv/dist;
  if(!gl_FrontFacing) Ng=-Ng;
  int ly=int(vM.x+.5); int ch=int(vM.y+.5); float wear=vM.z/255.; float emis=vM.w/255.; vec4 lp=LP[ly];
  vec2 uv=vUv/lp.x; vec2 gx=dFdx(uv),gy=dFdy(uv); float jit=ign(gl_FragCoord.xy);
#ifdef GRATING
  float gAO=1.;
  { // bearing bars across uv.x, cross rods along uv.y, traced through the bar depth
    vec2 g=vUv; vec2 fw=fwidth(g)+1e-5; vec3 Tx=normalize(dFdx(vP)*dFdy(vUv).y-dFdy(vP)*dFdx(vUv).y); Tx*=sign(dFdx(vUv).x*dFdy(vUv).y-dFdy(vUv).x*dFdx(vUv).y); float vy=max(abs(dot(V,Ng)),.04);
    float p=.0302,t=.0048,dep=.030; float sl=dot(V,Tx)/vy*dep*sign(dot(Ng,V)); float a=mod(g.x,p); float w=t+abs(sl); float x=sl>0.?a:p-a+t; x=mod(x,p);
    float cov=smoothstep(w+fw.x*.5,w-fw.x*.5,x)+smoothstep(p-fw.x*.5,p+fw.x*.5,x); cov=mix(clamp(cov,0.,1.),clamp(w/p,0.,1.),smoothstep(p*.16,p*.55,fw.x));
    float q=abs(mod(g.y,.1)-.05); float rod=smoothstep(.0035+fw.y*.5,.0035-fw.y*.5,q); rod=mix(rod,.07,smoothstep(.012,.04,fw.y)); float al=max(cov,rod);
    #ifdef A2C
    outC.a=al; if(al<.02) discard;
    #else
    outC.a=1.; if(al<.35+.3*jit) discard;
    #endif
    // between the bar tops you look at their shaded flanks: darker the deeper the ray gets; averaged once the bars are too fine to resolve
    float fl=x>t?1.-.78*clamp((x-t)/max(abs(sl),1e-4),0.,1.):1.; float tw=clamp(t/min(w,p),0.,1.); gAO=mix(fl,mix(.34,1.,tw),smoothstep(p*.16,p*.55,fw.x));
    if(x>t&&rod<.5&&fw.x<.012) Ng=normalize(mix(Ng,Tx*sign(sl),.75)); }
#endif
  vec4 ta=textureGrad(tA,vec3(uv,ly),gx,gy), tb=textureGrad(tB,vec3(uv,ly),gx,gy);
  vec4 nz=textureLod(tN,vP.xz*.021+vP.y*.013,0.), nz2=texture(tN,vP.xz*.11+vP.yy*vec2(.17,.09));
#ifdef GROUND
  { float k=smoothstep(.42,.58,nz2.r); vec2 r2=mat2(.8,-.6,.6,.8)*uv*.83+.37; vec2 g2x=mat2(.8,-.6,.6,.8)*gx*.83,g2y=mat2(.8,-.6,.6,.8)*gy*.83; ta=mix(ta,textureGrad(tA,vec3(r2,ly),g2x,g2y),k); tb=mix(tb,textureGrad(tB,vec3(r2,ly),g2x,g2y),k); }
#endif
  if(lp.w>.5&&dist<7.){ float k=smoothstep(7.,3.,dist)*.65; vec4 d1=textureGrad(tB,vec3(uv*5.3,ly),gx*5.3,gy*5.3); vec4 d0=textureGrad(tA,vec3(uv*5.3,ly),gx*5.3,gy*5.3); tb.xy+=(d1.xy-.5)*k; ta.rgb*=mix(1.,.55+.8*d0.g/max(ta.g,.2)*.55,k); }
  float jw=fwidth(vP.x)+fwidth(vP.z), fwu=max(length(dFdx(vUv)),length(dFdy(vUv)));
  float metal=tb.a, rough=tb.b, field=ta.a; vec3 alb=dec(ta.rgb)*vC.rgb; vec3 tn=vec3(tb.xy*2.-1.,0.); 
#ifdef SIGN
  vec4 sg=texture(tSign,vUv); alb=dec(sg.rgb); if(sg.a<.4) discard; rough=.38; metal=0.; field=.35; tn=vec3(0.); ly=7; lp=LP[7]; { float g=smoothstep(.45,.75,nz2.g); alb*=1.-.45*g*(.3+wear); rough+=.25*g; }
#endif
  float up=Ng.y, side=1.-abs(up);
  float hz=vP.x+vP.z*1.37; vec4 stk=textureLod(tN,vec2(hz*.23,vP.y*.045+.31*float(ly)),0.); // vertical run-off pattern
  float expo=rainExposure(vP+Ng*.06+vec3(0.,.04,0.),.0035);
  float skyv=rainExposure(vP+vec3(0.,.3,0.)+Ng*.2,.034);
  // rust: per-object wear pushes the threshold, run-off lines and splash zone help it
#ifdef GROUND
  if(ly==2||ly==7) wear=0.;
#endif
  if(lp.y>.5){ float w=wear*.72+.10*smoothstep(.45,.0,vP.y)*wear; float s=field+side*(stk.a-.5)*.42*wear+(nz2.g-.5)*.30; float r=smoothstep(1.-w-.015,1.-w+.055,s); float halo=smoothstep(1.-w-.16,1.-w,s)*(1.-r);
    alb=mix(alb,alb*vec3(.62,.40,.25),halo*.75*min(1.,wear*2.));
    if(r>.004){ vec2 ru=vUv/1.1; vec4 ra=textureGrad(tA,vec3(ru,4),gx*lp.x/1.1,gy*lp.x/1.1), rb=textureGrad(tB,vec3(ru,4),gx*lp.x/1.1,gy*lp.x/1.1); alb=mix(alb,dec(ra.rgb),r); rough=mix(rough,rb.b,r); metal=mix(metal,0.,r); tn.xy=mix(tn.xy,rb.xy*2.-1.,r); lp.z=mix(lp.z,.7,r); }
    float drp=smoothstep(.60,.86,stk.a)*side*wear; alb=mix(alb,alb*vec3(.50,.33,.21),drp*.8); rough=mix(rough,.8,drp*.4); }
  float grime=smoothstep(.5,0.,vP.y)*.5+.35*smoothstep(.5,.8,nz.g)*max(up,0.); 
#ifndef GROUND
  alb*=1.-.45*grime;
#endif
  // wetness
  float wet=uWet*expo; float seep=0.; vec3 Nw=vec3(0.); float pud=0.;
#ifdef GROUND
  if(ly==2||ly==7){ if(field+(nz2.g-.5)*.5>.66) discard; rough=.6; }
  float lowN=textureLod(tN,vP.xz*.034+.17,0.).r*.62+textureLod(tN,vP.xz*.115+.61,0.).r*.38;
  seep=uWet*(.35+.4*smoothstep(.45,.6,lowN)); wet=max(wet,seep);
  pud=smoothstep(.505,.575,lowN+.055*(.5-field)*2.-.16*smoothstep(42.,95.,length(vP.xz-vec2(4.,8.))))*wet*smoothstep(.15,.7,wet);
  #ifdef JOINTS
  if(ly==0){ vec2 j=abs(fract(vP.xz/vec2(4.,4.)+.5)-.5)*4.; float jl=smoothstep(.013+jw*.5,.004,min(j.x,j.y)); float eg=smoothstep(.10,.012,min(j.x,j.y)); alb*=1.-.75*jl; alb*=1.-.25*eg*nz2.g; vec2 sl=floor(vP.xz/4.+.5); alb*=.80+.36*hash12(sl+7.); pud*=1.-.0*jl; }
  #endif
  alb=mix(alb,alb*mix(vec3(1.),vec3(.40,.38,.37),lp.z),wet*.95);
  rough=mix(rough,mix(.36,.17,smoothstep(.35,.55,lowN)),wet*.92); tn.xy*=mix(1.,.55,wet);
  if(pud>.001){ alb=mix(alb,alb*vec3(.55,.56,.52),pud); rough=mix(rough,.035,smoothstep(.25,.8,pud)); tn.xy*=1.-smoothstep(.1,.6,pud); vec2 rp=ripples(vP.xz,uTime*1.4)*uRain*expo*smoothstep(14.,3.,dist); vec2 wv=(textureLod(tN,vP.xz*.35+uTime*vec2(.03,.02),0.).rg-.5)*.012; Nw=vec3(rp.x*.22+wv.x,0.,rp.y*.22+wv.y)*smoothstep(.3,.8,pud); }
#else
  alb*=mix(1.,.45,wet*lp.z);
  float upw=smoothstep(.55,.95,up); 
  { float bead=textureLod(tN,vUv*vec2(3.1,3.1),0.).b; float run=textureLod(tN,vec2(hz*.9,vP.y*.22+uTime*.16),0.).a; float rv=smoothstep(.66,.80,run)*side; float film=wet*mix(.62,.95,max(upw,rv));
    rough=mix(rough,mix(.20,.09,max(upw*nz2.r,rv)),film*(1.-.35*lp.z)); tn.xy*=1.-.45*film; 
    if(dist<6.&&wet>.05){ float k0=wet*(1.-.7*lp.z); float k=0.; vec2 bg=vec2(0.); for(int q=0;q<2;q++){ float s=q==0?88.:190.; float fk=smoothstep(.34,.10,fwu*s)*k0; k=max(k,fk); vec2 bu=vUv*s; bu.y+=side*floor(uTime*.7*(.4+hash12(vec2(floor(bu.x),3.)))+0.)*0.; vec2 c=floor(bu),f=fract(bu)-.5; vec4 h=hash42(c+float(q)*53.); vec2 o=f-(h.xy-.5)*.5; float R=.12+.22*h.z; float l=length(o); if(h.w>.42&&l<R) bg+=o/R*(l/R)*fk; } tn.xy+=bg*.55; rough=mix(rough,.08,min(1.,length(bg)*1.6)*.7); } }
#endif
  vec3 N=Ng; { mat3 tbn=cotan(Ng,vP,vUv); tn.z=sqrt(max(1.-dot(tn.xy,tn.xy),.05)); N=normalize(tbn*tn); if(any(isnan(N))) N=Ng; }
  N=normalize(N+Nw);
  { vec3 dn=max(abs(dFdx(N)),abs(dFdy(N))); float v=max(max(dn.x,dn.y),dn.z); rough=sqrt(clamp(rough*rough+min(v*v*1.4,.16),0.,1.)); }
  float NV=max(abs(dot(N,V)),.02); F0g=mix(vec3(.04),alb,metal); vec3 da=alb*(1.-metal);
  float al=max(rough*rough,.0016); float k=(rough+1.)*(rough+1.)*.125;
  vec3 dif=vec3(0.),spc=vec3(0.),bnc=vec3(0.); vec3 Pb=vP+Ng*(.012+.0022*dist);
  int NL=uLN; 
  for(int i=0;i<NL;i++){ vec3 lv=uLP[i].xyz-vP; float d2=dot(lv,lv); float rg=uLP[i].w; if(d2>rg*rg) continue; float d=sqrt(d2); vec3 l=lv/d; float at=atten(i,d2); vec3 E=uLC[i].rgb*at;
    if(i>0) bnc+=min(uLC[i].rgb,vec3(260.,150.,120.))*.0034*max(1.-d/rg,0.)*(.62-.38*N.y)/(1.+d2*.03);
    if(dot(N,l)<=0.) continue; float c=cone(i,l); if(c<=0.) continue;
    float s=lampShadow(i,Pb-uLP[i].xyz,jit); if(s<=0.) continue; float aw=clamp(al+.055/d,0.,1.); ggx(N,V,l,aw*aw,k,NV,E*c*s,dif,spc); }
  float a2=al*al;
  if(uSunC.r+uSunC.b>.001){ float s=sunSh(vP+Ng*.05,jit); if(s>0.) ggx(N,V,uSunD,max(a2,.0004),k,NV,uSunC*s,dif,spc); }
  if(uFlC.r>.001){ vec3 lv=uFlP-vP; float d=length(lv); float s=flSh(vP+Ng*.06,jit,5.); if(s>0.){ float aw=clamp(al+.05,0.,1.); ggx(N,V,lv/d,aw*aw,k,NV,uFlC*s*15600./(d*d),dif,spc); } bnc+=uFlC*(.011+.024*max(dot(N,normalize(vec3(lv.x,lv.y*.6,lv.z))),0.))*skyv; }
  // ambient: sky dome plus captured surroundings
  vec3 R=reflect(-V,N); float sv=mix(.22,1.,skyv); vec3 amb=mix(uAmbD,uAmbU,N.y*.5+.5)*sv+bnc;
  vec3 irr=textureLod(tEnv,N,6.).rgb*uEnvK*.8*PI; amb+=irr*mix(.45,1.,skyv);
  vec4 er=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); vec2 ab=vec2(-1.04,1.04)*(min(er.x*er.x,exp2(-9.28*NV))*er.x+er.y)+er.zw;
  vec3 env=textureLod(tEnv,R,rough*7.5).rgb*uEnvK; env=env*mix(.5,1.,skyv)+mix(uAmbD,uAmbU,R.y*.5+.5)*.32*sv+bnc*.35;
#ifdef GROUND
  if(uReflPass<.5&&uReflOn>.5&&Ng.y>.9&&vP.y<.08){ vec2 su=gl_FragCoord.xy/uRes; su.x=1.-su.x; vec2 of=vec2(-N.x+Ng.x,0.)*vec2(.55,0.); vec3 vr=(viewMatrix*vec4(N-Ng,0.)).xyz; su+=vec2(-vr.x,vr.y)*.42/(1.+dist*.12); float rr=smoothstep(.03,.5,rough); float lod=rr*3.4; vec3 pr=vec3(0.);
    if(rr<.02) pr=textureLod(tRefl,su,0.).rgb; else { float sp=rr*.30; float wS=0.; for(int q=-4;q<=4;q++){ float fq=float(q)/4.; float w=exp(-fq*fq*2.2); pr+=w*textureLod(tRefl,clamp(su+vec2(0.,fq*sp),vec2(.002),vec2(.998)),lod).rgb; wS+=w; } pr/=wS; }
    env=pr*mix(1.,.8,rr); spc*=smoothstep(.02,.09,rough); }
#endif
  float gl=1.-rough; vec3 spe=env*(F0g*ab.x+ab.y)*mix(1.,.8,rough);
  vec3 col=da*(dif/PI+amb/PI)+spc+spe;
  if(emis>0.){ vec3 e=vC.rgb*emis*emis*90.*uEmCh[ch];
#ifdef SIGN
    e=alb*emis*emis*26.*uEmCh[ch];
#endif
    col+=e; }
#if !defined(GRATING)||!defined(A2C)
  outC.a=1.;
#endif
#ifdef GRATING
  col*=gAO;
#endif
  outC.rgb=min(max(col,vec3(0.)),vec3(120.));
}`;

export function uberMaterial(defs = {}, q = {}) {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U }, vertexShader: VERT, fragmentShader: FRAG, defines: { SHQ: q.shadowTaps ?? 2, ...defs } });
  if (defs.GRATING) { m.side = THREE.DoubleSide; if (defs.A2C) m.alphaToCoverage = true; }
  if (defs.SIGN) m.side = THREE.DoubleSide;
  return m;
}

// Depth prepass: the heavy surface shader then runs about once per pixel. Pushed back slightly so equal depths always pass.
export const preMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 0.5, polygonOffsetUnits: 2, vertexShader: 'invariant gl_Position; void main(){ vec4 w=modelMatrix*vec4(position,1.); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'out vec4 o; void main(){ o=vec4(0.); }' });

// Depth-only materials for the shadow and rain maps.
export const depthMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', fragmentShader: 'out vec4 o; void main(){ o=vec4(1.); }' });
export const gratingDepthMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'out vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
  // widened bars: the true 30 mm pitch is below shadow-map resolution and would alias to grey
  fragmentShader: 'in vec2 vUv; out vec4 o; void main(){ vec2 g=vUv; bool bar=mod(g.x,.0906)<.034||mod(g.y,.3)<.03; if(!bar) discard; o=vec4(1.); }' });
