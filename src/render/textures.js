// Procedural PBR textures, generated on the GPU at load.
// Every material has its OWN generator so surfaces do not share a noise look.
//   tA.rgb = sqrt(albedo)   tA.a = height (mineral layers) or rust field (metal and paint layers)
//   tB.rg  = normal xy      tB.b = roughness      tB.a = metalness
import * as THREE from 'three';

export const L = { SLAB: 0, ASPHALT: 1, PAINT: 2, GALV: 3, RUST: 4, CLAD: 5, STAINLESS: 6, GLOSS: 7, SIDING: 8, RUBBER: 9, GUNITE: 10, CHECKER: 11, CAST: 12, BLOCK: 13, GRAVEL: 14, PLAIN: 15 };
export const LAYERS = 16;

// size of one tile in metres, rustable (0/1), porosity (how much water darkens it), detail strength
export const LAYER_PARAMS = [
  [2.6, 0, 1.0, 1], [2.0, 0, 0.75, 1], [1.5, 1, 0.1, 0], [0.9, 1, 0.05, 0], [1.1, 0, 0.75, 0], [2.0, 1, 0.0, 0], [2.0, 1, 0.0, 0], [0.9, 1, 0.0, 0],
  [1.2, 1, 0.05, 0], [0.5, 0, 0.2, 0], [2.2, 0, 1.0, 1], [0.6, 1, 0.1, 0], [0.5, 1, 0.15, 0], [1.6, 0, 1.0, 1], [1.8, 0, 0.7, 1], [1.0, 0, 0.0, 0],
];

const NOISE = /* glsl */`
uniform int uZ; // always 0, keeps the Direct3D compiler from unrolling loops
uint hsh(uvec3 q){ q=q*uvec3(1597334673u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z)*1597334673u; n^=n>>15; n*=2654435761u; return n^(n>>13); }
float h1(ivec2 p,int s){ return float(hsh(uvec3(p,s))&0xffffffu)/16777215.; }
vec2 h2(ivec2 p,int s){ return vec2(h1(p,s),h1(p,s+911)); }
ivec2 wrap(ivec2 p,ivec2 per){ return ((p%per)+per)%per; }
float vn(vec2 p,ivec2 per,int s){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  float a=h1(wrap(i,per),s),b=h1(wrap(i+ivec2(1,0),per),s),c=h1(wrap(i+ivec2(0,1),per),s),d=h1(wrap(i+ivec2(1,1),per),s);
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float gn(vec2 p,ivec2 per,int s){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); float r[4];
  for(int k=0;k<4;k++){ ivec2 o=ivec2(k&1,k>>1); float a=6.2831853*h1(wrap(i+o,per),s); r[k]=dot(vec2(cos(a),sin(a)),f-vec2(o)); }
  return mix(mix(r[0],r[1],u.x),mix(r[2],r[3],u.x),u.y)*.7+.5; }
float fbm(vec2 uv,int f,int o,int s){ float a=.5,r=0.,n=0.; for(int k=uZ;k<o;k++){ r+=a*gn(uv*float(f),ivec2(f),s+k*17); n+=a; a*=.5; f*=2; } return r/n; }
float fbm2(vec2 uv,ivec2 f,int o,int s){ float a=.5,r=0.,n=0.; for(int k=uZ;k<o;k++){ r+=a*gn(uv*vec2(f),f,s+k*17); n+=a; a*=.5; f*=2; } return r/n; }
vec3 wor(vec2 uv,ivec2 f,int s){ vec2 p=uv*vec2(f); ivec2 i=ivec2(floor(p)); vec2 q=fract(p); float a=9.,b=9.,id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 o=ivec2(x,y),c=wrap(i+o,f); vec2 d=vec2(o)+h2(c,s)-q; float l=dot(d,d); if(l<a){b=a;a=l;id=h1(c,s+77);} else if(l<b)b=l; }
  return vec3(sqrt(a),sqrt(b),id); }
float sst(float a,float b,float x){ return smoothstep(a,b,x); }
`;

// Each generator fills: alb, h (metres), r (roughness), m (metalness), f (rust field or height for puddles)
const GEN = [
/* 0 slab: broom finish, exposed aggregate, crazing, oil */`
 float mot=fbm(uv,3,5,1), mot2=fbm(uv+.37,7,4,31);
 float broom=fbm2(uv,ivec2(5,210),2,5);
 vec3 ag=wor(uv,ivec2(150),9); float wearm=sst(.47,.66,fbm(uv,4,5,60));
 float stone=sst(.42,.2,ag.x)*wearm;
 vec2 w=uv+.09*vec2(fbm(uv,5,3,70),fbm(uv,5,3,80))+.012*vec2(fbm(uv,34,3,71),fbm(uv,34,3,81)); vec3 c=wor(w,ivec2(3),12); float ck=sst(.0085,.0,c.y-c.x)*sst(.50,.60,fbm(uv,3,4,90));
 vec3 pt=wor(uv,ivec2(60),14); float pit=sst(.13,.05,pt.x)*step(.72,pt.z);
 float oil=sst(.60,.74,fbm(uv+.7,3,4,44));
 alb=mix(vec3(.30,.285,.262),vec3(.40,.385,.355),mot)*(.72+.5*mot2);
 alb=mix(alb,mix(vec3(.17,.16,.15),vec3(.46,.42,.36),ag.z),stone*.75);
 alb*=1.-.6*ck; alb*=1.-.45*pit; alb=mix(alb,alb*vec3(.36,.33,.31),oil*.8);
 h=.0009*mot2+.00035*broom+stone*.0007-ck*.0022-pit*.0016+.004*mot;
 r=mix(.86,.95,mot2)-.3*oil-.12*stone; m=0.; f=clamp(.5+(mot-.5)*1.3+(mot2-.5)*.35-ck*.25-pit*.12,0.,1.);`,
/* 1 asphalt */`
 vec3 a=wor(uv,ivec2(110),3), b=wor(uv,ivec2(52),8); float mo=fbm(uv,3,4,2);
 float st=sst(.55,.15,a.x), sb=sst(.5,.2,b.x)*step(.5,b.z);
 alb=mix(vec3(.030,.029,.030),mix(vec3(.055),vec3(.16,.15,.135),a.z),st*.8); alb=mix(alb,vec3(.13,.125,.12)*(.6+b.z*.7),sb*.6)*(.7+.6*mo);
 vec2 w=uv+.05*vec2(fbm(uv,5,3,70),fbm(uv,5,3,80)); vec3 c=wor(w,ivec2(2),12); float ck=sst(.02,.0,c.y-c.x);
 alb=mix(alb,vec3(.012),ck); h=st*.0018+sb*.0024-ck*.005+mo*.004; r=.9-.12*st; m=0.; f=clamp(mo*1.1-.05+st*.1,0.,1.);`,
/* 2 structural paint: roller texture, chalking, blistering rust field */`
 float ro=fbm(uv,90,2,3), ch=fbm(uv,5,5,9), lg=fbm(uv+.21,3,4,15); vec3 bl=wor(uv+.012*vec2(ro,ch),ivec2(26),21);
 float dr=fbm2(uv,ivec2(60,3),3,33);
 alb=vec3(.80)*(.80+.26*ch)*(1.-.14*sst(.5,.72,dr)); r=.46+.22*ch; m=0.;
 h=.00022*ro+.0002*ch; float fr=fbm(uv,22,4,71); float clu=sst(.50,.68,lg); f=clamp(lg*.50+ch*.26+(fr-.5)*.55*(.25+clu)+.10+sst(.30,.04,bl.x+(fr-.5)*.3)*step(.80,bl.z)*clu*.22,0.,1.);`,
/* 3 galvanised: zinc spangle */`
 vec3 s=wor(uv+.01*vec2(gn(uv*30.,ivec2(30),1),gn(uv*30.,ivec2(30),2)),ivec2(34),4), s2=wor(uv,ivec2(80),6); float wh=fbm(uv,4,5,7), dr=fbm2(uv,ivec2(70,4),3,8);
 float an=s.z*6.283; float fe=.5+.5*sin((uv.x*cos(an)+uv.y*sin(an))*900.);
 alb=mix(vec3(.42,.44,.46),vec3(.66,.68,.70),s.z*.7+.12*fe+.18*s2.z); float w=sst(.56,.75,wh);
 alb=mix(alb,vec3(.60,.60,.58),w*.6); alb*=1.-.25*sst(.52,.7,dr);
 r=mix(.34,.60,s.z)+.25*w; m=mix(.92,.35,w); h=.00008*s.z+.00012*w*fbm(uv,60,2,3); f=clamp(fbm(uv+.4,4,5,50)*.9+.05,0.,1.);`,
/* 4 rust: scale plates, pitting, orange bloom */`
 float a=fbm(uv,5,6,2); vec3 pl=wor(uv+.05*vec2(a,fbm(uv,6,4,9)),ivec2(11),5), pt=wor(uv,ivec2(70),6); float fl=sst(.05,.25,pl.y-pl.x);
 float o=fbm(uv+.5,8,5,20);
 alb=mix(vec3(.075,.032,.018),vec3(.24,.088,.030),sst(.35,.66,o)); alb=mix(alb,vec3(.40,.17,.052),sst(.60,.78,fbm(uv,16,4,31))*.75); alb*=.65+.5*pl.z; alb*=1.-.5*sst(.3,.08,pt.x);
 r=.88+.1*o; m=0.; h=.0011*fl*(.4+pl.z)+.0010*a-.0009*sst(.32,.08,pt.x)+.0004*fbm(uv,60,2,8); f=a;`,
/* 5 insulation cladding: lap seams, screws, dents, handling scratches. u around, v along */`
 float v=uv.y*2., lap=fract(v); float seam=sst(.0,.012,lap)*sst(.05,.035,lap); float edge=sst(.006,.0,abs(lap-.036));
 float den=0.; for(int k=0;k<9;k++){ vec2 c=vec2(h1(ivec2(k,1),5),h1(ivec2(k,2),5)); vec2 d=fract(uv-c+.5)-.5; d.x*=1.+2.*h1(ivec2(k,3),5); float R=.03+.08*h1(ivec2(k,4),5); den-=exp(-dot(d,d)/(R*R))*(.2+.8*h1(ivec2(k,5),5)); }
 float buck=fbm2(uv,ivec2(3,5),3,8); vec2 sc=vec2(uv.x*13.,lap-.02); vec2 sd=vec2((fract(sc.x)-.5)/13.*2.,sc.y*1.); float scr=sst(.011,.007,length(sd));
 float scra=sst(.70,.76,fbm2(vec2(uv.x+uv.y*.3,uv.y),ivec2(8,190),2,4))*sst(.5,.7,fbm(uv,4,3,3)); float sm=fbm(uv,6,5,12);
 alb=vec3(.60,.61,.62)*(.80+.3*sm); alb*=1.-.55*edge; alb=mix(alb,vec3(.30),scr*.6);
 r=.43+.30*sm+.10*scra; m=.9; h=.006*den+.0055*buck+.0012*seam-.0011*edge+.0022*scr-.0001*scra; f=clamp(fbm(uv+.3,5,5,40)*.8+.18*edge+.05,0.,1.);`,
/* 6 stainless: circumferential grain, weld with heat tint, tide marks */`
 float br=fbm2(uv,ivec2(6,260),3,3), br2=fbm2(uv,ivec2(3,90),3,13); float v=abs(fract(uv.y+.5)-.5); float we=sst(.009,.006,v), ti=sst(.045,.008,v); float sm=fbm(uv,4,5,8);
 float bead=.5+.5*sin(uv.x*6.2832*130.+3.*sin((uv.y-.5)*300.));
 alb=vec3(.56,.55,.53)*(.82+.28*sm); alb=mix(alb,vec3(.42,.36,.30),ti*.6); alb*=.92+.14*br;
 float td=sst(.02,.0,abs(fbm(uv+.6,3,4,60)-.52)); alb*=1.-.18*td;
 r=.27+.17*br+.14*sm; m=1.; h=.00009*br+.0001*br2+we*(.0022+.0006*bead)+.003*fbm(uv,3,2,5); f=clamp(sm*.75,0.,1.);`,
/* 7 enamel: orange peel, scuffs, grime in the lows */`
 float op=fbm(uv,85,2,3), g=fbm(uv,6,5,8), sc=sst(.71,.78,fbm2(vec2(uv.x-uv.y*.4,uv.y),ivec2(9,150),2,6)); vec3 ch=wor(uv,ivec2(19),7); float gr=sst(.54,.76,g);
 alb=vec3(.82)*(.9+.14*g); alb*=1.-.38*gr; alb=mix(alb,vec3(.6),sc*.25); r=.21+.12*op+.30*gr+.2*sc; m=0.;
 h=.00015*op-.00012*sc; float fr=fbm(uv,26,3,71); f=clamp(g*.62+(fr-.5)*.5+sst(.26,.03,ch.x+(fr-.5)*.4)*step(.86,ch.z)*.34+.08,0.,1.);`,
/* 8 profiled siding: trapezoidal ribs along v */`
 float x=fract(uv.x*6.); float rib=sst(.10,.24,x)*sst(.62,.48,x); float mi=sst(.76,.79,x)*sst(.86,.83,x); vec2 sp=vec2((x-.05)/6.,abs(fract(uv.y*2.)-.5)*.5); float sw=sst(.0085,.006,length(sp)); float sm=fbm(uv,4,5,6), dr=fbm2(uv,ivec2(50,3),4,9);
 alb=vec3(.70)*(.78+.34*sm); alb*=1.-.35*sst(.48,.7,dr); alb=mix(alb,vec3(.24),sw); r=.42+.25*sm; m=0.; h=.022*rib+.004*mi+.003*sw+.0004*sm; f=clamp(sm*.6+dr*.32+sw*.4,0.,1.);`,
/* 9 rubber / cable sheath */`
 float a=fbm(uv,40,3,2), b=fbm(uv,5,4,5); alb=vec3(.028,.028,.030)*(.7+.7*b); alb=mix(alb,vec3(.10,.095,.085),sst(.55,.75,b)*.4); r=.56+.2*a; m=0.; h=.0002*a; f=b;`,
/* 10 gunite fireproofing: trowelled lumps, blowholes, shrinkage cracks */`
 float a=fbm(uv,7,6,2), b=fbm2(uv,ivec2(8,18),4,13); vec3 bh=wor(uv,ivec2(38),3), c=wor(uv+.05*vec2(a,b),ivec2(3,2),9); float hole=sst(.02+.13*bh.z,.0,bh.x)*step(.78,bh.z)*sst(.45,.6,a), ck=sst(.011,.0,c.y-c.x)*sst(.50,.66,fbm2(uv+.17,ivec2(4,5),3,71));
 float st=fbm2(uv,ivec2(22,2),4,40);
 alb=mix(vec3(.25,.24,.22),vec3(.40,.385,.35),a); alb*=1.-.4*hole; alb*=1.-.55*ck; alb*=1.-.35*sst(.46,.68,st); alb=mix(alb,vec3(.26,.15,.08),sst(.60,.72,fbm2(uv+.3,ivec2(14,2),4,55))*.5);
 r=.92; m=0.; h=.005*a+.004*b-.003*hole-.0032*ck; f=clamp(a-.4*ck,0.,1.);`,
/* 11 tread plate */`
 vec2 g=uv*8.; ivec2 id=ivec2(floor(g)); vec2 q=fract(g)-.5; if(((id.x+id.y)&1)==1) q=vec2(-q.y,q.x); q=mat2(.7071,-.7071,.7071,.7071)*q; float d=length(vec2(max(abs(q.x)-.21,0.),q.y*1.25)); float bar=sst(.125,.055,d); float sm=fbm(uv,5,5,4);
 alb=mix(vec3(.30,.31,.32),vec3(.56,.57,.58),bar*(.45+.6*sm)); r=mix(.62,.33,bar)+.12*sm; m=.75; h=.0017*bar+.0003*sm; f=clamp(.78*sm+.16*(1.-bar),0.,1.);`,
/* 12 casting: sand-mould skin under thick paint */`
 float a=fbm(uv,28,4,3), b=fbm(uv,5,4,6); vec3 w=wor(uv,ivec2(44),4); alb=vec3(.80)*(.75+.35*b); r=.40+.28*a; m=0.; h=.0010*a+.0005*sst(.5,.1,w.x); f=clamp(b*.66+(a-.5)*.7+.16,0.,1.);`,
/* 13 concrete block: courses, struck joints, chipped arrises */`
 vec2 g=uv*vec2(4.,8.); float row=floor(g.y); g.x+=.5*mod(row,2.); ivec2 id=wrap(ivec2(floor(g)),ivec2(4,8)); vec2 q=fract(g); vec2 e=min(q,1.-q)*vec2(.4,.2); float n=fbm(uv,30,4,5); float j=sst(.0045,.0095,min(e.x,e.y)+.003*(n-.5)); float t=h1(id,3); vec3 po=wor(uv,ivec2(110),6);
 alb=mix(vec3(.24,.235,.225),vec3(.36,.345,.32)*(.75+.45*t),j)*(.75+.5*fbm(uv,4,4,8)); alb*=1.-.35*sst(.3,.1,po.x); r=.93; m=0.; h=.0055*j+.0012*n-.0012*sst(.3,.1,po.x); f=clamp(fbm(uv,4,5,8),0.,1.);`,
/* 14 gravel */`
 vec3 a=wor(uv,ivec2(44),3), b=wor(uv+.31,ivec2(82),8); float s1=sst(.62,.05,a.x), s2=sst(.6,.05,b.x); float mo=fbm(uv,3,4,4);
 alb=mix(vec3(.05,.045,.038),mix(vec3(.13,.12,.105),vec3(.33,.31,.28),a.z),sst(.1,.5,s1)); alb=mix(alb,vec3(.20,.19,.17)*(.5+b.z),sst(.3,.7,s2)*(1.-sst(.1,.4,s1))); alb*=.7+.6*mo;
 r=.9; m=0.; h=.013*s1+.006*s2; f=clamp(mo*.7+.3*s1,0.,1.);`,
/* 15 plain */`
 float a=fbm(uv,8,3,3); alb=vec3(.82)*(.97+.04*a); r=.45; m=0.; h=0.; f=.3;`,
];

const VS = `out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

function layerMaterial(i) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    uniforms: { uZ: { value: 0 }, uPass: { value: 0 }, uTexel: { value: 1 / 1024 } },
    vertexShader: VS,
    fragmentShader: `${NOISE} in vec2 vUv; out vec4 o; uniform int uPass; uniform float uTexel;
void gen(vec2 uv,out vec3 alb,out float h,out float r,out float m,out float f){ alb=vec3(.5);h=0.;r=.5;m=0.;f=.5; ${GEN[i]} }
void main(){ vec3 a=vec3(0.);float h=0.,r=0.,m=0.,f=0.,hx=0.,hy=0.;
 // one gen() call in a loop, not three calls: the compiler inlines every call
 for(int n=uZ;n<3;n++){ vec3 t;float th,tr,tm,tf; gen(vUv+(n==1?vec2(uTexel,0.):n==2?vec2(0.,uTexel):vec2(0.)),t,th,tr,tm,tf); if(n==0){ a=t;h=th;r=tr;m=tm;f=tf; if(uPass==0) break; } else if(n==1) hx=th; else hy=th; }
 if(uPass==0){ o=vec4(sqrt(clamp(a,0.,1.)),f); return; }
 float s=uTexel*${LAYER_PARAMS[i][0].toFixed(2)}; vec2 g=vec2(hx-h,hy-h)/s; vec3 n=normalize(vec3(-g,1.));
 o=vec4(n.xy*.5+.5,clamp(r,.04,1.),m); }`,
  });
}

// The generator materials, so that they can be compiled in the background before they are drawn.
export function textureMaterials() {
  const nm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uZ: { value: 0 } }, vertexShader: VS,
    fragmentShader: `${NOISE} in vec2 vUv; out vec4 o; void main(){ vec2 u=vUv; float a=fbm(u,4,6,1),b=fbm(u,16,5,40); vec3 w=wor(u+.02*vec2(a,b),ivec2(16),3); float s=fbm2(u,ivec2(64,4),4,9)*.65+fbm2(u,ivec2(140,5),2,19)*.35; o=vec4(clamp((a-.5)*1.7+.5,0.,1.),clamp((b-.5)*1.8+.5,0.,1.),clamp(w.y-w.x,0.,1.),clamp((s-.5)*2.+.5,0.,1.)); }` });
  return [...Array.from({ length: LAYERS }, (_, i) => layerMaterial(i)), nm];
}

export async function makeTextures(renderer, mats, size, aniso, tick) {
  const mk = () => {
    const rt = new THREE.WebGLArrayRenderTarget(size, size, LAYERS, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso });
    rt.texture.generateMipmaps = false;
    return rt;
  };
  const A = mk(), B = mk();
  const scene = new THREE.Scene(), cam = new THREE.Camera();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  for (let i = 0; i < LAYERS; i++) {
    const m = mats[i]; m.uniforms.uTexel.value = 1 / size; quad.material = m;
    for (const [p, rt] of [[0, A], [1, B]]) {
      m.uniforms.uPass.value = p;
      rt.texture.generateMipmaps = i === LAYERS - 1; // build mips once, after the last layer
      renderer.setRenderTarget(rt, i); renderer.render(scene, cam);
    }
    m.dispose(); await tick();
  }
  // shared 2D noise: r = soft fbm, g = sharp fbm, b = cells, a = vertical streaks
  const N = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const nm = mats[LAYERS];
  quad.material = nm; renderer.setRenderTarget(N); renderer.render(scene, cam); nm.dispose();
  renderer.setRenderTarget(null);
  return { A: A.texture, B: B.texture, noise: N.texture, noise3: make3D() };
}

// Tileable 3D noise for steam, clouds, fog and flame. r = fbm, g = inverted cells
function make3D() {
  const n = 48, data = new Uint8Array(n * n * n * 2);
  const hash = (x, y, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const lat = (f, s) => { const a = new Float32Array(f * f * f); for (let z = 0; z < f; z++) for (let y = 0; y < f; y++) for (let x = 0; x < f; x++) a[x + f * (y + f * z)] = hash(x, y, z, s); return a; };
  const oct = [[4, .5], [8, .27], [16, .15], [24, .08]].map(([f, a], i) => ({ f, a, l: lat(f, i + 1) }));
  const q = (t) => t * t * (3 - 2 * t);
  const samp = (o, x, y, z) => { const f = o.f, l = o.l; x *= f; y *= f; z *= f; const xi = x | 0, yi = y | 0, zi = z | 0; const u = q(x - xi), v = q(y - yi), w = q(z - zi); const X = (xi + 1) % f, Y = (yi + 1) % f, Z = (zi + 1) % f; const g = (a, b, c) => l[a + f * (b + f * c)]; const m = (a, b, t) => a + (b - a) * t; return m(m(m(g(xi, yi, zi), g(X, yi, zi), u), m(g(xi, Y, zi), g(X, Y, zi), u), v), m(m(g(xi, yi, Z), g(X, yi, Z), u), m(g(xi, Y, Z), g(X, Y, Z), u), v), w); };
  const F = 6, pts = []; for (let i = 0; i < F * F * F; i++) pts.push([hash(i, 1, 2, 9), hash(i, 3, 4, 9), hash(i, 5, 6, 9)]);
  for (let z = 0, k = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, k += 2) {
    const px = x / n, py = y / n, pz = z / n; let v = 0; for (const o of oct) v += o.a * samp(o, px, py, pz);
    const cx = Math.floor(px * F), cy = Math.floor(py * F), cz = Math.floor(pz * F); let d = 9;
    for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const p = pts[((cx + a + F) % F) + F * (((cy + b + F) % F) + F * ((cz + c + F) % F))]; const dx = cx + a + p[0] - px * F, dy = cy + b + p[1] - py * F, dz = cz + c + p[2] - pz * F; d = Math.min(d, dx * dx + dy * dy + dz * dz); }
    data[k] = Math.max(0, Math.min(255, ((v - .5) * 1.7 + .5) * 255)); data[k + 1] = Math.max(0, Math.min(255, (1 - Math.sqrt(d)) * 255));
  }
  const t = new THREE.Data3DTexture(data, n, n, n); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
