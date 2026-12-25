// Rendering engine: PBR texture-array material, baked GI volume, sky, water, post chain, visibility.
import * as THREE from 'three';
import { LAYERS } from './world.js';

export const TIERS = {
  low:  { tex:'t5', size:512,  sky:384, shadow:2048, msaa:2, ssr:0,  ao:0, rays:0, bloom:3, scale:.85, maxPx:1.0e6, range:170, detail:26, drops:500 },
  mid:  { tex:'t5', size:512,  sky:512, shadow:2048, msaa:4, pom:7, ssr:14, ao:1, rays:1, bloom:4, scale:1,   maxPx:1.7e6, range:260, detail:42, drops:1200 },
  high: { tex:'t1', size:1024, sky:1024,shadow:4096, msaa:4, pom:16, ssr:26, ao:1, rays:1, bloom:5, scale:1,   maxPx:3.2e6, range:900, detail:75, drops:2600 },
};
const v3=(x,y,z)=>new THREE.Vector3(x,y,z);
export const TIMES = {
  golden:{ sun:v3(.42,.2,-.87).normalize(), sunCol:[1,.62,.34], sunI:9, env:1.05, lamps:1, emit:3.2, wet:.86, rain:0, bounce:[.8,.57,.41], bI:1.05, bCh:1, fog:[.42,.36,.32], fogSun:[1.7,1.05,.62], fogD:.0042, cover:.6, dens:1.15, key:.135, water:[.035,.045,.045], skyI:20, night:0, sat:.84, tint:[1.02,1,.97] },
  day:   { sun:v3(.45,.78,.44).normalize(), sunCol:[1,.95,.87], sunI:6.2, env:.85, lamps:.12, emit:.8, wet:.12, rain:0, bounce:[.9,.86,.78], bI:1.1, bCh:2, fog:[.62,.72,.82], fogSun:[.9,.9,.86], fogD:.0024, cover:.42, dens:.8, key:.24, water:[.03,.07,.075], skyI:17, night:0, sat:1.04, tint:[1,1,1] },
  night: { sun:v3(-.45,.62,-.5).normalize(), sunCol:[.5,.65,1], sunI:.42, env:1.0, lamps:2.6, emit:5, wet:1, rain:1, bounce:[.3,.4,.6], bI:.15, bCh:2, fog:[.035,.045,.065], fogSun:[.06,.07,.1], fogD:.011, cover:.85, dens:1.3, key:.13, water:[.008,.012,.016], skyI:.5, night:1, sat:.95, tint:[.97,1,1.05] },
};

export const U = { // shared by every shader
  tA:{value:null}, tN:{value:null}, tNoise:{value:null}, gi0:{value:null}, gi1:{value:null}, giO:{value:v3()}, giS:{value:v3()}, uTime:{value:0},
  uLamp:{value:1}, uEmit:{value:1}, uWet:{value:0}, uRain:{value:0}, uBounce:{value:v3()}, uBCh:{value:1}, uSun:{value:v3()}, uFog:{value:v3()}, uFogSun:{value:v3()}, uFogD:{value:.003},
  tPrev:{value:null}, tPrevD:{value:null}, uPVP:{value:new THREE.Matrix4()}, uNF:{value:new THREE.Vector2(.08,900)}, uFrame:{value:0}, uRes:{value:new THREE.Vector2()}, uSSR:{value:0}, uSky:{value:null},
};
const COMMON=/*glsl*/`
uniform highp sampler3D gi0,gi1; uniform vec3 giO,giS,uBounce,uSun,uFog,uFogSun; uniform float uLamp,uWet,uRain,uBCh,uTime,uFogD,uFrame,uSSR; uniform sampler2D tNoise,tPrev; uniform highp sampler2D tPrevD; uniform mat4 uPVP; uniform vec2 uNF;
void giSample(vec3 p,out vec3 lamp,out float sky,out float bnc){ vec3 q=((p-giO)/giS).xzy; vec3 a=texture(gi0,q).rgb; vec3 b=texture(gi1,q).rgb; float o=smoothstep(0.,.05,min(min(q.x,q.y),min(1.-q.x,1.-q.y)))*step(q.z,1.); lamp=a*a*8.*o; sky=mix(1.,b.r,o); bnc=uBCh<1.5?b.g:b.b; bnc=bnc*bnc*.5*o; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p+5.588238*mod(uFrame,64.),vec2(.06711056,.00583715)))); }
float linD(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
vec4 ssr(vec3 p,vec3 r,float rough){
#if SSR_STEPS>0
  if(uSSR<.5) return vec4(0.); float j=ign(gl_FragCoord.xy),t=.12+.2*j,pt=0.,st=.35; bool fr=true;
  for(int i=0;i<SSR_STEPS;i++){ vec4 c=uPVP*vec4(p+r*t,1.); if(c.w<uNF.x) return vec4(0.); vec2 u=c.xy/c.w*.5+.5; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return vec4(0.);
    float raw=texture(tPrevD,u).r, d=linD(raw);
    float dz=c.w-d; bool ok=d>1.1&&raw<.99999; if(ok&&dz>0.&&dz<(fr?st*1.5+.4:clamp(st*1.2,.35,1.2))){ float a=pt,b=t; for(int k=0;k<4;k++){ float m=(a+b)*.5; c=uPVP*vec4(p+r*m,1.); u=c.xy/c.w*.5+.5; if(c.w>linD(texture(tPrevD,u).r)) b=m; else a=m; }
      vec2 e=smoothstep(vec2(0.),vec2(.12),u)*smoothstep(vec2(0.),vec2(.12),1.-u); return vec4(min(textureLod(tPrev,u,rough*5.).rgb,vec3(30.)),e.x*e.y*(1.-smoothstep(.25,.5,rough))); }
    if(ok) fr=dz<=0.; else if(raw>=.99999) fr=true; pt=t; t+=st*(.88+.24*j); st*=SSR_GROW; }
#endif
  return vec4(0.); }
vec3 applyFog(vec3 c,vec3 p,vec3 cam){ vec3 v=p-cam; float d=length(v); v/=d; float hy=.045; float k=abs(v.y)<1e-3?d:(1.-exp(-hy*v.y*d))/(hy*v.y); float f=1.-exp(-uFogD*k*exp(-hy*max(cam.y-1.,0.))); float s=pow(max(dot(v,uSun),0.),6.); return mix(c,mix(uFog,uFogSun,s),clamp(f,0.,1.)); }
`;
let defs={};
export function uberMaterial(tier,decalMap,glass){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1,envMapIntensity:1});
  if(decalMap){ m.map=decalMap; m.transparent=true; m.depthWrite=false; m.polygonOffset=true; m.polygonOffsetFactor=-2; m.polygonOffsetUnits=-4; m.metalness=0; m.roughness=.7; }
  if(glass){ m.transparent=true; m.opacity=.34; m.depthWrite=false; } m.defines={...m.defines,...defs}; m.customProgramCacheKey=()=>'uber'+!!decalMap+!!glass+tier.ssr+(tier.pom||0);
  m.onBeforeCompile=s=>{ Object.assign(s.uniforms,U);
    s.defines={...s.defines}; const D=`#define POM ${tier.pom||0}\n#define SSR_STEPS ${tier.ssr}\n#define SSR_GROW ${tier.ssr>20?'1.17':'1.38'}\n`;
    s.vertexShader='attribute vec4 aD; varying vec4 vD; varying vec3 vW; varying vec3 vWN; varying vec2 vT;\n'+s.vertexShader.replace('#include <skinning_vertex>','#include <skinning_vertex>\n vD=aD; vW=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*objectNormal); vT=uv;').replace('#include <common>',decalMap?'#include <common>':'#include <common>\nattribute vec2 uv_;').replace('attribute vec2 uv_;','');
    let f=s.fragmentShader;
    f=f.replace('#include <common>',`#include <common>\n${D} precision highp sampler2DArray; uniform sampler2DArray tA,tN; uniform float uEmit; varying vec4 vD; varying vec3 vW; varying vec3 vWN; varying vec2 vT; float gRough,gMetal,gPud,gWet,gSky; vec3 gN,gLamp; float gB; float litw=0.; ${COMMON}`);
    f=f.replace('#include <map_fragment>',decalMap?`#include <map_fragment>
      gRough=.65; gMetal=0.; gN=normalize(vWN); gPud=0.; giSample(vW+gN*.55,gLamp,gSky,gB); gWet=uWet*smoothstep(.35,.6,gSky); if(gN.y>.8) gRough=mix(gRough,.25,gWet);`:`
      float ly=floor(vD.x+.5); vec3 wn=normalize(vWN); bool ground=(ly<.5||ly==7.||ly==8.||ly==10.)&&wn.y>.8; vec2 tv=vT; vec2 gx=dFdx(vT),gy=dFdy(vT); vec3 eye=cameraPosition-vW; float ed=length(eye); float pomk=0.;
#if POM>0
      if((ly<.5||ly==7.)&&wn.y>.95&&ed<16.){ pomk=1.-smoothstep(9.,16.,ed); vec3 e=eye/ed; float dep=(ly<.5?.042:.022)*pomk/(ly<.5?5.08:5.); vec2 st=-e.xz/max(e.y,.16)*dep; float n=float(POM),lay=1.,s1=1./n,hh=textureGrad(tA,vec3(tv,ly),gx,gy).a,ph=hh; vec2 dv=st*s1; for(int i=0;i<POM;i++){ if(hh>=lay) break; ph=hh; lay-=s1; tv+=dv; hh=textureGrad(tA,vec3(tv,ly),gx,gy).a; } float a=hh-lay,c=lay+s1-ph; tv-=dv*clamp(a/max(a+c,1e-4),0.,1.); }
#endif
      vec4 ta=textureGrad(tA,vec3(tv,ly),gx,gy); vec3 tn=textureGrad(tN,vec3(tv,ly),gx,gy).rgb;
if(ly>27.5&&ly<29.5&&ed<5.){ float k=1.-smoothstep(2.,5.,ed); vec3 wv=textureGrad(tN,vec3(tv*9.,24.),gx*9.,gy*9.).rgb; vec4 wa=textureGrad(tA,vec3(tv*9.,24.),gx*9.,gy*9.); tn.xy+=(wv.xy-.5)*.45*k; ta.rgb*=mix(1.,.55+wa.g*.75,k*.6); }
#if POM>0
      if(ground&&ed<9.){ float k=1.-smoothstep(4.,9.,ed); float dl=ly==8.?8.:7.; vec2 du=tv*(ly==8.?3.7:5.3); vec4 da=textureGrad(tA,vec3(du,dl),gx*5.,gy*5.); vec3 dn=textureGrad(tN,vec3(du,dl),gx*5.,gy*5.).rgb; ta.rgb*=mix(1.,.72+da.g*1.9,k*.55); tn.xy=mix(tn.xy,tn.xy+(dn.xy-.5)*.38,k); }
      else if(ly>.5&&ly<3.5&&ed<6.){ float k=1.-smoothstep(2.5,6.,ed); vec2 du=tv*4.7; vec4 da=textureGrad(tA,vec3(du,7.),gx*4.7,gy*4.7); vec3 dn=textureGrad(tN,vec3(du,7.),gx*4.7,gy*4.7).rgb; ta.rgb*=mix(1.,.76+da.g*1.6,k*.5); tn.xy=mix(tn.xy,tn.xy+(dn.xy-.5)*.5,k); }
#endif
      vec3 mac=texture(tNoise,(abs(wn.y)>.7?vW.xz:vec2(vW.x+vW.z,vW.y))*.043).rgb; vec3 mac2=texture(tNoise,vW.xz*.0131+.37).rgb;
      diffuseColor.rgb*=ta.rgb*(.72+.56*mac.g)*(.82+.36*mac2.b);
      float far=step(75.,max(abs(vW.x),max(vW.z-10.,-vW.z-45.)))*step(ly,1.5)*step(.5,ly); if(far>.5&&abs(wn.y)<.3){ vec2 wq=vec2(abs(wn.x)>.5?vW.z:vW.x,vW.y)/vec2(3.1,3.4); vec2 wi=floor(wq),wf=fract(wq); float ww=step(.2,wf.x)*step(wf.x,.8)*step(.28,wf.y)*step(wf.y,.82); float hh=fract(sin(dot(wi,vec2(12.9,78.2)))*43758.5); float aa=clamp(1.5-length(fwidth(wq))*1.6,0.,1.); diffuseColor.rgb*=mix(1.,mix(.72,.35,aa),ww*aa+.45*(1.-aa)); litw=ww*step(.82,hh); }
      vec2 nxy=tn.xy*2.-1.; gRough=tn.b; if(abs(vD.w-128.)>1.){ gRough=vD.w/255.*(.75+.5*tn.b); nxy*=ly>21.5?1.:ly==12.?.6:.14; }
      giSample(vW+wn*.55,gLamp,gSky,gB);
      // grime climbing walls from the ground, streaks under exposure
      float wall=1.-smoothstep(.3,.7,abs(wn.y)); float gr=wall*exp(-max(vW.y-2.4,0.)*1.5)*(.45+.6*mac.r); if(ly<7.) diffuseColor.rgb*=1.-gr*.55;
      float expo=smoothstep(.42,.68,gSky); gWet=uWet*expo; gPud=0.;
      if(ground){ float w=clamp(uWet*1.15,0.,1.); float low=1.-ta.a; // water finds joints, cracks and sagging corners first
        float mudm=smoothstep(.42,.66,mac2.g*.55+mac.b*.35+low*.28)*(ly==8.?.35:1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.088,.062)*(.6+mac.g*.8),mudm*.5); gRough=mix(gRough,.93,mudm*.4);
        float lvl=mac.r*.5+mac2.r*.62+low*(ly==8.?.30:.42)-.10; float t0=.98-.50*w; gPud=smoothstep(t0,t0+.055,lvl)*expo*step(.02,uWet); float film=smoothstep(t0-.17,t0+.02,lvl)*expo*w; gRough=mix(gRough,.17+.12*mac.g,film*.85); nxy*=1.-film*.45; if(ly==8.) gPud*=.55; }
      float damp=max(gPud,gWet*(ground?.85:wn.y>.5?.7:.3)); diffuseColor.rgb*=1.-(ground?.60:.52)*damp; gRough=mix(gRough,min(gRough,ground?.36:.42),damp*.75); gRough=mix(gRough,.045,gPud); nxy*=1.-gPud*.94;
      if(uRain>.5&&ground&&gPud>.1){ vec2 rp=vW.xz*2.6; vec2 rc=floor(rp); for(int i=0;i<2;i++){ vec2 h=fract(sin(vec2(dot(rc,vec2(127.1,311.7)),dot(rc,vec2(269.5,183.3)))+float(i)*17.)*43758.5); float t=fract(uTime*1.3+h.x); vec2 dd=fract(rp)-.25-.5*h; float r=length(dd); nxy+=normalize(dd+1e-4)*sin((r-t*.45)*42.)*exp(-abs(r-t*.45)*22.)*(1.-t)*.5; } }
      vec3 dp1=dFdx(vW),dp2=dFdy(vW); vec2 du1=dFdx(vT),du2=dFdy(vT); vec3 T=cross(dp2,wn)*du1.x+cross(wn,dp1)*du2.x,B=cross(dp2,wn)*du1.y+cross(wn,dp1)*du2.y; float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));
      gN=normalize(T*iv*nxy.x+B*iv*nxy.y+wn*sqrt(max(1.-dot(nxy,nxy),.05))); gMetal=vD.z/255.*(1.-.6*gPud);
      float vv=length(fwidth(gN)); gRough=clamp(sqrt(gRough*gRough+min(vv*vv*.35,.12)),.04,1.);`);
    f=f.replace('#include <roughnessmap_fragment>','float roughnessFactor=gRough;').replace('#include <metalnessmap_fragment>','float metalnessFactor=gMetal;')
     .replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
     .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vColor*pow(vD.y/255.,1.5)*uEmit;'+(decalMap?'':'totalEmissiveRadiance+=litw*vec3(1.,.7,.38)*(.05+.35*uRain);'))
     .replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
       { vec3 vv3=normalize(cameraPosition-vW), rr=reflect(-vv3,gN); float up=.6+.4*gN.y; iblIrradiance*=gSky*up; float so=clamp(pow(max(dot(gN,vv3),0.)+gSky,exp2(-14.*gRough-1.))-1.+gSky,0.,1.); radiance*=mix(so,1.,.08);
         irradiance+=(gLamp*uLamp*(gMetal>.5?.55:1.)+uBounce*gB)*PI; radiance+=(gLamp*uLamp*.35+uBounce*gB*.4)*gRough*(1.-.55*step(.5,gMetal));
         if(gRough<.4&&gMetal<.5){ vec4 q=ssr(vW+gN*.02,rr,gRough); radiance=mix(radiance,q.rgb,q.a); } }`)
     .replace('#include <fog_fragment>','gl_FragColor.rgb=applyFog(gl_FragColor.rgb,vW,cameraPosition);').replace('#include <tonemapping_fragment>','').replace('#include <colorspace_fragment>','');
    s.fragmentShader=f; };
  return m;
}
/* ------------------------------------------------ sky : physically based atmosphere + ray-marched clouds, baked once into a cube */
const ATMO=/*glsl*/`
vec2 rsi(vec3 o,vec3 d,float r){ float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c; if(h<0.) return vec2(1e5,-1e5); h=sqrt(h); return vec2(-b-h,-b+h); }
vec3 atmos(vec3 r,vec3 s,float I,out vec3 trS){ const float R=6371e3,A=6471e3; vec3 o=vec3(0.,R+60.,0.); vec3 kR=vec3(5.5e-6,13e-6,22.4e-6); float kM=16e-6; r.y=max(r.y,.004); r=normalize(r); float L=rsi(o,r,A).y,st=L/18.; float mu=dot(r,s),g=.78; float pR=3./50.27*(1.+mu*mu),pM=3./25.13*((1.-g*g)*(mu*mu+1.))/(pow(1.+g*g-2.*mu*g,1.5)*(2.+g*g)); vec3 tR=vec3(0.),tM=vec3(0.); float oR=0.,oM=0.;
 for(int i=0;i<18;i++){ vec3 p=o+r*(float(i)+.5)*st; float h=length(p)-R,dR=exp(-h/8e3)*st,dM=exp(-h/1.2e3)*st; oR+=dR;oM+=dM; float js=rsi(p,s,A).y/8.,jR=0.,jM=0.; for(int j=0;j<8;j++){ float jh=length(p+s*(float(j)+.5)*js)-R; jR+=exp(-max(jh,0.)/8e3)*js; jM+=exp(-max(jh,0.)/1.2e3)*js; } vec3 a=exp(-(kM*1.1*(oM+jM)+kR*(oR+jR)+vec3(.65e-6,1.88e-6,.085e-6)*(oR+jR))); tR+=dR*a; tM+=dM*a; } trS=vec3(1.); return I*(pR*kR*tR+pM*kM*tM); }`;
function noise3D(){ const N=48,d=new Uint8Array(N*N*N*4); let s=11; const R=()=>{s=(s*16807)%2147483647;return s/2147483647;}; const mk=n=>{const a=new Float32Array(n*n*n);for(let i=0;i<a.length;i++)a[i]=R();return (x,y,z)=>{x*=n;y*=n;z*=n;const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);let u=x-i,v=y-j,w=z-k;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);const g=(p,q,r)=>a[(p%n)+n*((q%n)+n*(r%n))];const l=(p,q,t)=>p+(q-p)*t;return l(l(l(g(i,j,k),g(i+1,j,k),u),l(g(i,j+1,k),g(i+1,j+1,k),u),v),l(l(g(i,j,k+1),g(i+1,j,k+1),u),l(g(i,j+1,k+1),g(i+1,j+1,k+1),u),v),w);};};
  const o=[4,8,16].map(mk),e=[8,16,32].map(mk); let q=0; for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,v=y/N,w=z/N; d[q++]=255*(o[0](u,v,w)*.55+o[1](u,v,w)*.29+o[2](u,v,w)*.16); d[q++]=255*(e[0](u,v,w)*.5+e[1](u,v,w)*.3+e[2](u,v,w)*.2); d[q++]=0; d[q++]=255;}
  const t=new THREE.Data3DTexture(d,N,N,N); t.minFilter=t.magFilter=THREE.LinearFilter; t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping; t.needsUpdate=true; return t; }
export class Sky {
  constructor(renderer,scene,tier){ this.r=renderer; this.scene=scene; this.pm=new THREE.PMREMGenerator(renderer); this.noise=noise3D();
    this.rt=new THREE.WebGLCubeRenderTarget(tier.sky,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
    this.mat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{tN:{value:this.noise},S:U.uSun,I:{value:20},cover:{value:.5},dens:{value:1},night:{value:0},sc:{value:v3(1,1,1)}},
      vertexShader:'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:`precision highp sampler3D; varying vec3 d; uniform sampler3D tN; uniform vec3 S,sc; uniform float I,cover,dens,night; ${ATMO}
      float h1(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float cl(vec3 p,bool hi){ float h=(p.y-1500.)/1700.; if(h<0.||h>1.) return 0.; vec3 q=p*vec3(1.,1.4,1.); float b=texture(tN,q*.000048+vec3(.13,.0,.41)).r*.62+texture(tN,q*.00015).r*.38; float c=b-(1.-cover)*.62-.16+.0*h; c*=smoothstep(0.,.18,h)*smoothstep(1.,.35,h); c=max(c*5.,0.); if(c>0.&&hi){ c-=texture(tN,q*.0009).g*.55*(1.-min(c,1.)*.5); c-=texture(tN,q*.0032).g*.2*(1.-min(c,1.)); } return clamp(c,0.,1.)*dens; }
      void main(){ vec3 r=normalize(d),t; vec3 su=normalize(vec3(S.x,max(S.y,.02),S.z)); vec3 sky=atmos(r,su,I,t);
        vec3 dummy,sunC=sc; float mu=dot(r,su);
        if(night>.5){ vec3 g=floor(r*210.); float st=step(.9972,h1(g))*pow(h1(g+7.),3.); sky+=st*vec3(.5,.6,.8)*smoothstep(.02,.3,r.y)*.6; sky+=vec3(.16,.1,.055)*exp(-max(r.y,0.)*7.)*.5; }
        vec3 amb=atmos(normalize(vec3(-su.x*.3,.8,-su.z*.3)),su,I,dummy)*.9+atmos(normalize(vec3(su.x,.12,su.z)),su,I,dummy)*.12; if(night>.5) amb=vec3(.018,.021,.03)+vec3(.05,.032,.018)*.5;
        if(r.y>.012){ float R=6371e3; vec3 o=vec3(0.,R,0.); float a=rsi(o,r,R+1500.).y,b=rsi(o,r,R+3200.).y; b=min(b,a+14000.); float n=44.,s=(b-a)/n,T=1.; vec3 C=vec3(0.); float x=a+s*h1(r*917.);
          float ph=mix(.0796*(1.-.72*.72)/pow(1.+.72*.72-2.*.72*mu,1.5),.0796*(1.-.09)/pow(1.09+.6*mu,1.5),.38);
          for(int i=0;i<44;i++){ vec3 w=o+r*x; vec3 p=vec3(w.x,length(w)-R,w.z); float c=cl(p,true); if(c>.002){ float od=0.; float ls=70.; vec3 q=p; for(int j=0;j<6;j++){ q+=su*ls; od+=cl(q,j<3)*ls; ls*=1.7; } float k=.0042; float be=exp(-od*k)+.42*exp(-od*k*.22)+.12*exp(-od*k*.06); float pw=1.-.75*exp(-c*2.2); float hh=(p.y-1500.)/1700.; vec3 L=sunC*be*ph*pw*6.5+amb*(.3+.75*hh); float e=c*k*2.4,tr=exp(-e*s); C+=T*(1.-tr)*L; T*=tr; if(T<.01) break; } x+=s; }
          float f=exp(-a/42000.); sky=mix(sky,sky*T+C,f*smoothstep(.012,.05,r.y)); }
        gl_FragColor=vec4(min(sky,vec3(200.)),1.); }`});
    this.bs=new THREE.Scene(); this.bs.add(new THREE.Mesh(new THREE.BoxGeometry(10,10,10),this.mat)); this.cc=new THREE.CubeCamera(.1,50,this.rt);
    this.dome=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{c:{value:this.rt.texture},S:U.uSun,sc:{value:v3()},uFog:U.uFog,uFogSun:U.uFogSun},vertexShader:'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }',
      fragmentShader:'varying vec3 d; uniform samplerCube c; uniform vec3 S,sc,uFog,uFogSun; void main(){ vec3 r=normalize(d); vec3 k=textureCube(c,r).rgb; float m=dot(r,S); float lum=dot(k,vec3(.3)); k+=sc*(smoothstep(.9997,.99996,m)*.6+pow(max(m,0.),900.)*.05)*clamp(1.-lum*.07,.0,1.); vec3 f=mix(uFog,uFogSun,pow(max(m,0.),6.)); k=mix(k,f,exp(-max(r.y,0.)*22.)*.75); gl_FragColor=vec4(k,1.); }'}));
    this.dome.frustumCulled=false; this.dome.renderOrder=50; scene.add(this.dome); }
  update(T){ const u=this.mat.uniforms; u.I.value=T.skyI; u.cover.value=T.cover; u.dens.value=T.dens; u.night.value=T.night; u.sc.value.set(...T.sunCol).multiplyScalar(T.night?.05:T.sunI*.42); const tm=this.r.toneMapping; this.r.toneMapping=THREE.NoToneMapping; this.cc.update(this.r,this.bs); this.r.toneMapping=tm; this.env?.dispose(); this.env=this.pm.fromCubemap(this.rt.texture); this.scene.environment=this.env.texture; this.dome.material.uniforms.sc.value.set(...T.sunCol).multiplyScalar(T.night?.6:60); U.uSky.value=this.rt.texture; }
}
export function water(tier){ const g=new THREE.PlaneGeometry(1400,1400,1,1); g.rotateX(-Math.PI/2);
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{...U,tW:{value:null},deep:{value:v3()},sunC:{value:v3()}},
    vertexShader:'varying vec3 vW; void main(){ vec4 p=modelMatrix*vec4(position,1.); vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader:`#define SSR_STEPS ${tier.ssr}\n#define SSR_GROW ${tier.ssr>20?'1.17':'1.38'}\n precision highp sampler3D; varying vec3 vW; uniform sampler2D tW; uniform samplerCube uSky; uniform vec3 deep,sunC; ${COMMON}
    void main(){ vec3 V=normalize(cameraPosition-vW); float dist=length(cameraPosition-vW); vec2 p=vW.xz; float t=uTime;
      vec3 n=texture(tW,p*.031+t*vec2(.006,.011)).xyz*2.-1.; n+=(texture(tW,p.yx*.083+t*vec2(-.013,.009)).xyz*2.-1.)*.75; n+=(texture(tW,p*.27+t*vec2(.03,-.022)).xyz*2.-1.)*.5*exp(-dist*.02); n+=(texture(tW,p*.0061+t*.002).xyz*2.-1.)*.8;
      float k=mix(.17,.32,uRain)/(1.+dist*.006); vec3 N=normalize(vec3(n.x*k,1.,n.y*k)); float c=max(dot(N,V),.02),F=.02+.98*pow(1.-c,5.); vec3 r=reflect(-V,N); r.y=abs(r.y)+.004; r=normalize(r);
      vec3 lamp; float sk,b; giSample(vW+vec3(0.,1.,0.),lamp,sk,b); vec3 rf=textureLod(uSky,r,1.5+dist*.004).rgb*mix(.35,1.,sk); vec4 q=ssr(vW,r,.05); rf=mix(rf,q.rgb,q.a);
      vec3 body=deep*(sk*(uFog+.25)*1.6+lamp*uLamp); vec3 H=normalize(V+uSun); float a=.022+dist*.0002,nh=max(dot(N,H),0.),D=a/(3.14159*pow(nh*nh*(a-1.)+1.,2.)); vec3 spec=min(sunC*D*F*.16,vec3(60.))*smoothstep(.35,.9,sk);
      float fo=smoothstep(.62,.8,texture(tNoise,p*.09+n.xy*.02+t*.004).r)*.05*exp(-dist*.02); gl_FragColor=vec4(applyFog(mix(body+fo*sk*uFog*3.,rf,F)+spec,vW,cameraPosition),1.); }`})); m.position.set(0,1.2,0); m.frustumCulled=false; return m; }

/* ------------------------------------------------ post chain */
export class Post {
  constructor(r,tier){ this.r=r; this.t=tier; this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1); this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2)); this.q.frustumCulled=false; this.s=new THREE.Scene(); this.s.add(this.q); this.i=0;
    const vs='varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', M=(f,un)=>new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:'varying vec2 u;\n'+f,uniforms:un,depthTest:false,depthWrite:false}); const T=()=>({value:null}),P=()=>({value:new THREE.Vector2()});
    this.down=M(`uniform sampler2D t; uniform vec2 p; uniform float first; vec3 s(vec2 o){ vec3 c=min(texture2D(t,u+o*p).rgb,vec3(60.)); if(first>.5) c/=1.+max(c.r,max(c.g,c.b))*.06; return c; } void main(){ gl_FragColor=vec4(s(vec2(0.))*.25+(s(vec2(1.))+s(vec2(-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.)))*.1375+(s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.05,1.); }`,{t:T(),p:P(),first:{value:0}});
    this.up=M(`uniform sampler2D t,b; uniform vec2 p; void main(){ vec3 c=vec3(0.); for(int i=-1;i<2;i++)for(int j=-1;j<2;j++) c+=texture2D(t,u+vec2(i,j)*p).rgb*float((2-abs(i))*(2-abs(j)))/16.; gl_FragColor=vec4(texture2D(b,u).rgb*.5+c*.62,1.); }`,{t:T(),b:T(),p:P()});
    this.lum=M(`uniform sampler2D t,o; uniform float k; void main(){ float s=0.; for(int i=0;i<6;i++)for(int j=0;j<6;j++){ vec2 q=(vec2(i,j)+.5)/6.; float w=1.-.6*length(q-.5); s+=log(max(dot(texture2D(t,q).rgb,vec3(.21,.72,.07)),.002))*w/36./.77; } float a=texture2D(o,vec2(.5)).r; float n=exp(s); gl_FragColor=vec4(a<=0.?n:mix(a,n,k),0.,0.,1.); }`,{t:T(),o:T(),k:{value:1}});
    this.ao=M(`uniform highp sampler2D d; uniform vec2 p,nf; uniform mat4 ip; uniform float fr; vec3 P(vec2 q){ q=(floor(q/p)+.5)*p; float z=texture2D(d,q).r; vec4 v=ip*vec4(q*2.-1.,z*2.-1.,1.); return v.xyz/v.w; }
      void main(){ vec2 u0=(floor(u/p+.01)+.5)*p; vec3 c=P(u0); if(-c.z>120.){ gl_FragColor=vec4(1.); return; } vec3 l=P(u0-vec2(p.x,0.)),r=P(u0+vec2(p.x,0.)),a=P(u0+vec2(0.,p.y)),b=P(u0-vec2(0.,p.y)); vec3 dx=abs(l.z-c.z)<abs(r.z-c.z)?c-l:r-c,dy=abs(b.z-c.z)<abs(a.z-c.z)?c-b:a-c; vec3 n=normalize(cross(dx,dy)); float j=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))),R=clamp(.55/-c.z,.004,.2),o=0.; for(int i=0;i<10;i++){ float f=(float(i)+.5+j*.5)/10.,h=float(i)*2.39996+j*6.283; vec2 q=u0+vec2(cos(h),sin(h)*p.y/p.x)*R*f; vec3 v=P(q)-c; float dd=dot(v,v); o+=max(dot(v,n)-.004*-c.z-.012,0.)/(dd+.03)*step(dd,1.4); } gl_FragColor=vec4(vec3(clamp(1.-o*.17,0.,1.)),1.); }`,{d:T(),p:P(),nf:U.uNF,ip:{value:new THREE.Matrix4()},fr:{value:0}});
    this.ray=M(`uniform sampler2D t; uniform highp sampler2D d; uniform vec2 s; uniform float k; float ig(vec2 p){ return fract(52.98*fract(dot(p,vec2(.0671,.00584)))); } void main(){ vec2 v=(s-u)/26.; vec2 q=u+v*ig(gl_FragCoord.xy); vec3 c=vec3(0.); float w=1.; for(int i=0;i<26;i++){ vec2 e=step(vec2(0.),q)*step(q,vec2(1.)); float m=step(.99999,texture2D(d,q).r)*e.x*e.y; c+=min(texture2D(t,q).rgb,vec3(9.))*m*w; w*=.955; q+=v; } gl_FragColor=vec4(c/26.*k,1.); }`,{t:T(),d:T(),s:P(),k:{value:0}});
    this.fin=M(`uniform sampler2D t,b,a,g,l; uniform vec2 p; uniform float key,time,sat,useAO,hurt; uniform vec3 tint;
      vec3 aces(vec3 c){ c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; vec3 x=c*(c+.0245786)-.000090537,y=c*(.983729*c+.432951)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(x/y),0.,1.); }
      float h(vec2 q){ return fract(sin(dot(q,vec2(12.9898,78.233))+time)*43758.5453); }
      void main(){ vec2 c=u-.5; float r2=dot(c,c); vec2 ca=c*r2*.0045; vec3 k=vec3(texture2D(t,u+ca).r,texture2D(t,u).g,texture2D(t,u-ca).b);
        vec3 bl=(texture2D(t,u+vec2(p.x,0.)).rgb+texture2D(t,u-vec2(p.x,0.)).rgb+texture2D(t,u+vec2(0.,p.y)).rgb+texture2D(t,u-vec2(0.,p.y)).rgb)*.25; k=max(k+clamp(k-bl,-k*.35,k*.35)*.45,0.);
        if(useAO>.5){ float o=0.; for(int i=0;i<4;i++)for(int j=0;j<4;j++) o+=texture2D(a,u+(vec2(i,j)-1.5)*p*2.).r; o*=.0625; float lm=dot(k,vec3(.3,.6,.1)); k*=mix(o,1.,smoothstep(1.,6.,lm)); }
        k+=texture2D(g,u).rgb; k=mix(k,texture2D(b,u).rgb,.075); float e=clamp(key/max(texture2D(l,vec2(.5)).r,.004),.35,4.5); k*=e*tint; k=aces(k*1.25); float y=dot(k,vec3(.2126,.7152,.0722)); k=mix(vec3(y),k,sat); k=mix(k,k*k*(3.-2.*k),.22); k+=(1.-y)*(1.-y)*vec3(-.004,.001,.007); k*=1.-r2*.62; k=pow(max(k,0.),vec3(1./2.2)); k+=(h(gl_FragCoord.xy)-.5)*.011*(1.-y*.6); gl_FragColor=vec4(k,1.); }`,
      {t:T(),b:T(),a:T(),g:T(),l:T(),p:P(),key:{value:.2},time:{value:0},sat:{value:1},useAO:{value:0},tint:{value:v3(1,1,1)}});
    const f=(w,h)=>new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,depthBuffer:false}); this.f=f; this.L=[f(1,1),f(1,1)]; this.blk=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1); this.blk.needsUpdate=true; this.fresh=true; }
  size(w,h){ if(w===this.w&&h===this.h) return; this.w=w; this.h=h; [...(this.sc||[]),...(this.dn||[]),...(this.un||[]),this.aoT,this.rT].forEach(x=>x?.dispose()); const mk=()=>{ const t=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples:this.t.msaa,depthTexture:Object.assign(new THREE.DepthTexture(w,h,THREE.UnsignedIntType),{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}),generateMipmaps:this.t.ssr>0,minFilter:this.t.ssr>0?THREE.LinearMipmapLinearFilter:THREE.LinearFilter}); return t; };
    this.sc=this.t.ssr?[mk(),mk()]:[mk()]; this.dn=[];this.un=[]; let a=w,b=h; for(let i=0;i<=this.t.bloom;i++){ a=Math.max(2,a>>1);b=Math.max(2,b>>1); this.dn.push(this.f(a,b)); this.un.push(this.f(a,b)); } this.aoT=this.f(w>>1,h>>1); this.rT=this.f(w>>2,h>>2); U.uSSR.value=0; this.cnt=0; }
  pass(m,to){ this.q.material=m; this.r.setRenderTarget(to); this.r.render(this.s,this.cam); }
  begin(){ this.i=(this.i+1)%this.sc.length; const p=this.sc[(this.i+this.sc.length-1)%this.sc.length]; if(this.t.ssr){ U.tPrev.value=p.texture; U.tPrevD.value=p.depthTexture; U.uSSR.value=this.cnt++>0?1:0; } return this.sc[this.i]; }
  end(cam,T,time,dt,out=null){ const s=this.sc[this.i]; let src=s.texture,W=this.w,H=this.h; this.dn.forEach((d,i)=>{ this.down.uniforms.t.value=src; this.down.uniforms.first.value=i===0; this.down.uniforms.p.value.set(1/W,1/H); this.pass(this.down,d); src=d.texture; W=d.width;H=d.height; });
    let u=this.dn[this.dn.length-1]; for(let i=this.dn.length-2;i>=0;i--){ this.up.uniforms.t.value=u.texture; this.up.uniforms.b.value=this.dn[i].texture; this.up.uniforms.p.value.set(1/u.width,1/u.height); this.pass(this.up,this.un[i]); u=this.un[i]; }
    this.L.reverse(); this.lum.uniforms.t.value=this.dn[this.dn.length-1].texture; this.lum.uniforms.o.value=this.L[1].texture; this.lum.uniforms.k.value=this.fresh?1:1-Math.exp(-dt*1.6); this.fresh=false; this.pass(this.lum,this.L[0]);
    const F=this.fin.uniforms; if(this.t.ao){ this.ao.uniforms.d.value=s.depthTexture; this.ao.uniforms.p.value.set(1/this.w,1/this.h); this.ao.uniforms.ip.value.copy(cam.projectionMatrixInverse); this.pass(this.ao,this.aoT); F.a.value=this.aoT.texture; F.useAO.value=1; }
    const sp=v3().copy(cam.position).addScaledVector(U.uSun.value,500).project(cam), fw=v3(0,0,-1).applyQuaternion(cam.quaternion).dot(U.uSun.value); if(this.t.rays&&!T.night&&fw>0){ const R=this.ray.uniforms; R.t.value=this.dn[1].texture; R.d.value=s.depthTexture; R.s.value.set(sp.x*.5+.5,sp.y*.5+.5); R.k.value=.16*Math.pow(fw,2)*(T.fogD>.003?1:.3); this.pass(this.ray,this.rT); F.g.value=this.rT.texture; } else F.g.value=this.blk;
    F.t.value=s.texture; F.b.value=u.texture; F.l.value=this.L[0].texture; F.p.value.set(1/this.w,1/this.h); F.key.value=T.key; F.sat.value=T.sat; F.tint.value.set(...T.tint); F.time.value=time%10; this.pass(this.fin,out); U.uPVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse); }
}
/* ------------------------------------------------ visibility: draws only what the active character can see */
export class Visibility {
  constructor(map){ const p=map.pvs; this.p=p; this.bits=Uint8Array.from(atob(p.b),c=>c.charCodeAt(0)); this.bpc=p.cw*p.ch/8; this.chunks=[]; this.chars=new Map(); this.active=null; this.F=new THREE.Frustum(); this.M=new THREE.Matrix4(); this.stat={drawn:0,total:0,tris:0,all:0}; this.enabled=true; }
  addChunk(key,base,detail){ const c={key,base,detail,box:new THREE.Box3()}; for(const m of [base,detail]) if(m){ m.frustumCulled=false; c.box.union(m.geometry.boundingBox); this.stat.all+=m.geometry.attributes.position.count/3; } this.chunks.push(c); this.stat.total++; }
  // characters: anything with a position. eye height, field of view, view range, optional model that is hidden when unseen
  addCharacter(id,o={}){ const c={id,position:v3(),yaw:0,pitch:0,eye:1.65,fov:70,aspect:16/9,range:900,detail:60,model:null,...o}; this.chars.set(id,c); this.active??=id; return c; }
  setActive(id){ this.active=id; }
  cell(x,z){ const p=this.p,i=Math.floor((x-p.x)/p.s),j=Math.floor((z-p.z)/p.s); return i<0||j<0||i>=p.w||j>=p.h?-1:j*p.w+i; }
  pvs(cell,key){ if(cell<0||typeof key!=='number') return true; return !!(this.bits[cell*this.bpc+(key>>3)]>>(key&7)&1); }
  canSee(c,pt,r=1){ this.frustum(c); if(!this.F.intersectsSphere(new THREE.Sphere(pt,r))) return false; const p=this.p,k=Math.floor((pt.z-p.cz)/p.cs)*p.cw+Math.floor((pt.x-p.cx)/p.cs); return c.position.distanceTo(pt)<c.range&&this.pvs(this.cell(c.position.x,c.position.z),k); }
  frustum(c){ const cam=this._c??=new THREE.PerspectiveCamera(); cam.fov=c.fov; cam.aspect=c.aspect; cam.near=.08; cam.far=c.range; cam.position.copy(c.position); cam.rotation.set(c.pitch,c.yaw,0,'YXZ'); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.F.setFromProjectionMatrix(this.M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)); return cam; }
  update(camera=null){ // camera: use its exact frustum; else the active character's own
    const c=this.chars.get(this.active), s=this.stat; if(camera) this.F.setFromProjectionMatrix(this.M.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)); else this.frustum(c);
    const e=camera?camera.position:c.position, cell=e.y<6.2?this.cell(e.x,e.z):-1; s.drawn=0; s.tris=0;
    for(const k of this.chunks){ const d=k.box.distanceToPoint(e), v=!this.enabled||(this.F.intersectsBox(k.box)&&(d<c.range||String(k.key).startsWith('far'))&&this.pvs(cell,k.key)); if(k.base) k.base.visible=v; if(k.detail) k.detail.visible=v&&(!this.enabled||d<c.detail); if(v){ s.drawn++; s.tris+=(k.base?.geometry.attributes.position.count||0)/3+(k.detail?.visible?k.detail.geometry.attributes.position.count/3:0); } }
    for(const o of this.chars.values()) if(o.model) o.model.visible=o.id!==this.active&&this.canSee(c,o.position,1.2); }
  all(){ for(const k of this.chunks){ if(k.base)k.base.visible=true; if(k.detail)k.detail.visible=true; } }
}
export async function loadTextures(tier,progress,base=''){ const S=tier.size,cv=document.createElement('canvas'); cv.width=cv.height=S; const cx=cv.getContext('2d',{willReadFrequently:true}); const A=new Uint8Array(S*S*4*LAYERS),N=new Uint8Array(S*S*4*LAYERS); let done=0;
  const HG=[0,7,8,10]; const img=u=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>j(Error('Could not load '+u));i.src=base+u;}); const one=async(k,i,D)=>{ const m=await img(`${tier.tex}/${k}${i}.jpg`); cx.drawImage(m,0,0,S,S); const px=cx.getImageData(0,0,S,S).data; if(k==='a'&&HG.includes(i)){ const hm=await img(`${tier.tex}/h${i}.jpg`); cx.drawImage(hm,0,0,S,S); const q=cx.getImageData(0,0,S,S).data; for(let e=0;e<q.length;e+=4) px[e+3]=q[e]; } D.set(px,i*S*S*4); progress(++done/(LAYERS*2)); };
  const jobs=[]; for(let i=0;i<LAYERS;i++) jobs.push(one('a',i,A),one('n',i,N)); await Promise.all(jobs);
  const mk=(D,srgb)=>{ const t=new THREE.DataArrayTexture(D,S,S,LAYERS); t.format=THREE.RGBAFormat; t.wrapS=t.wrapT=THREE.RepeatWrapping; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.generateMipmaps=true; t.anisotropy=tier.ssr?8:2; if(srgb) t.colorSpace=THREE.SRGBColorSpace; t.needsUpdate=true; t.onUpdate=()=>{ t.image.data=null; t.onUpdate=null; }; return t; };
  U.tA.value=mk(A,true); U.tN.value=mk(N,false);
  const tl=async u=>{ const t=new THREE.Texture(await img(u)); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=4; t.minFilter=THREE.LinearMipmapLinearFilter; t.needsUpdate=true; return t; }; U.tNoise.value=await tl('noise.jpg'); const wn=await tl('wn.jpg');
  return { wn, async gi(map){ const [nx,ny,nz]=map.gi.n; for(const k of[0,1]){ const m=await img(`gi${k}.png`); const c=document.createElement('canvas'); c.width=m.width;c.height=m.height; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(m,0,0); const d=new Uint8Array(nx*nz*ny*4); for(let y=0;y<ny;y++) d.set(x.getImageData((y%5)*nx,Math.floor(y/5)*nz,nx,nz).data,y*nx*nz*4); const t=new THREE.Data3DTexture(d,nx,nz,ny); t.minFilter=t.magFilter=THREE.LinearFilter; t.needsUpdate=true; U['gi'+k].value=t; } U.giO.value.set(...map.gi.o); U.giS.value.set(nx,ny,nz).multiplyScalar(map.gi.s); },
    async walk(map){ const m=await img('walk.png'),c=document.createElement('canvas'); c.width=m.width;c.height=m.height; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(m,0,0); const d=x.getImageData(0,0,m.width,m.height).data,o=new Uint8Array(m.width*m.height); for(let i=0;i<o.length;i++) o[i]=d[i*4]; return o; } }; }
