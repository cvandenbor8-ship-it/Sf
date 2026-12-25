// Shanghai rebuild: turns map.json (measurements of the 2001 map) into new, detailed geometry.
// Everything is written into 16 m chunks so only what a character can see gets drawn.
import * as THREE from 'three';

// texture layers (one texture array, one material, one draw call per chunk)
export const L = { pave:0, plaster:1, stone:2, brick:3, timber:4, corr:5, tile:6, asphalt:7, deck:8, plate:9, quay:10, roof:11,
  wood:12, paint:13, rust:14, matte:15, glass:16, carpet:17, ceil:18, inwall:19, gel:20, sub:21, camoG:22, camoT:23, cord:24, knit:25, gwood:26, gmetal:27 };
export const LAYERS = 31;
const SCALE = [5.08,4,2.6,2,2.4,2,2.4,5,2,1.27,5,2,1.6,2,2,1,3,1.27,1.22,2.5,3,3,1.7,1.7,.3,.3,.5,.4,1,1,1];
const METAL = [0,0,0,0,0,.35,0,0,0,.6,0,.35,0,.15,.35,0,0,0,0,0,0,.1,0,0,0,0,0,.6];

class Buf {
  constructor(){ this.p=[]; this.n=[]; this.u=[]; this.c=[]; this.d=[]; }
  geometry(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
    g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(this.n),3,true));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));
    g.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(this.c),3,true));
    g.setAttribute('aD',new THREE.BufferAttribute(new Uint8Array(this.d),4,false));
    g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const hex=h=>[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255];
let seed=7; export const rnd=(a=1,b)=>{ seed=(seed*16807)%2147483647; const r=seed/2147483647; return b===undefined?r*a:a+r*(b-a); };

export class Builder {
  constructor(pvs){ this.pvs=pvs; this.chunks=new Map(); this.m=new THREE.Matrix4(); this.id=true; this.stack=[]; this.detail=false; this.tris=0; }
  buf(x,z){
    if(this.force){ if(!this.chunks.has(this.force)) this.chunks.set(this.force,{key:this.force,base:new Buf(),detail:new Buf()}); return this.chunks.get(this.force).base; }
    const q=this.pvs, i=Math.min(q.cw-1,Math.max(0,Math.floor((x-q.cx)/q.cs))), j=Math.floor((z-q.cz)/q.cs);
    const far=j<0||j>=q.ch, k=far?'far'+j:j*q.cw+i;            // submarine sits north of the visibility grid
    if(!this.chunks.has(k)) this.chunks.set(k,{key:k,base:new Buf(),detail:new Buf()});
    const c=this.chunks.get(k); return this.detail?c.detail:c.base;
  }
  push(m){ this.stack.push([this.m,this.id]); this.m=this.m.clone().multiply(m); this.id=false; return this; }
  pop(){ [this.m,this.id]=this.stack.pop(); return this; }
  at(x,y,z,ry,fn,s=1){ const m=new THREE.Matrix4().makeRotationY(ry||0).setPosition(x,y,z); if(s!==1) m.scale(V(s,s,s)); this.push(m); fn(this); this.pop(); }
  // local frame on a wall: x right, y up, z outwards
  on(c,n,fn){ const N=V(...n).normalize(), U=V(0,1,0).cross(N).normalize(), W=N.clone().cross(U); this.push(new THREE.Matrix4().makeBasis(U,W,N).setPosition(...c)); fn(this); this.pop(); }
  det(fn){ const d=this.detail; this.detail=true; fn(this); this.detail=d; }
  // polygon fan from points, flat or given normals
  poly(pts,o,normals,uvs){
    const P=this.id?pts:pts.map(p=>p.clone().applyMatrix4(this.m));
    const a=P[0]; let e1=P[1].clone().sub(a), nf=e1.cross(P[2].clone().sub(a)).normalize();
    if(!(nf.lengthSq()>.5)&&P[3]) nf=P[2].clone().sub(a).cross(P[3].clone().sub(a)).normalize();
    const N=normals?normals.map(n=>this.id?n:n.clone().transformDirection(this.m)):null;
    let cx=0,cz=0; for(const p of P){cx+=p.x;cz+=p.z;} const b=this.buf(cx/P.length,cz/P.length);
    const l=o.l, s=o.s||SCALE[l], c=o.rgb||[1,1,1], j=o.j||0;
    let uv=uvs; if(!uv){ const q=o.local?pts:P; let nl=nf; if(o.local&&!this.id){ nl=q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])); } const ax=Math.abs(nl.x),ay=Math.abs(nl.y)*(nl===nf||nl.lengthSq()<1e-16?1:1),az=Math.abs(nl.z);
      uv=q.map(p=>{ let u,v; if(ay>.8*Math.hypot(ax,ay,az)){u=p.x;v=p.z;} else if(ax>az){u=p.z;v=p.y;} else {u=p.x;v=p.y;} if(o.rot){const t=u;u=v;v=t;} return [(u+j)/s,(v+j*.37)/s]; }); }
    const em=Math.round((o.e||0)*255), me=Math.round((o.m??METAL[l])*255), ro=Math.round((o.r??.5)*255);
    for(let i=1;i<P.length-1;i++) for(const k of [0,i,i+1]){ const p=P[k], n=N?N[k]:nf;
      b.p.push(p.x,p.y,p.z); b.n.push(n.x*127,n.y*127,n.z*127); b.u.push(uv[k][0],uv[k][1]); b.c.push(c[0]*255,c[1]*255,c[2]*255); b.d.push(l,em,me,ro); }
    this.tris+=P.length-2;
  }
  // box from centre + size; skip: string of faces to leave out (l r b t k f)
  box(x,y,z,sx,sy,sz,o,skip=''){
    const a=x-sx/2,b=x+sx/2,c=y-sy/2,d=y+sy/2,e=z-sz/2,f=z+sz/2;
    if(!skip.includes('f')) this.poly([V(a,c,f),V(b,c,f),V(b,d,f),V(a,d,f)],o);
    if(!skip.includes('k')) this.poly([V(b,c,e),V(a,c,e),V(a,d,e),V(b,d,e)],o);
    if(!skip.includes('r')) this.poly([V(b,c,f),V(b,c,e),V(b,d,e),V(b,d,f)],o);
    if(!skip.includes('l')) this.poly([V(a,c,e),V(a,c,f),V(a,d,f),V(a,d,e)],o);
    if(!skip.includes('t')) this.poly([V(a,d,f),V(b,d,f),V(b,d,e),V(a,d,e)],o);
    if(!skip.includes('b')) this.poly([V(a,c,e),V(b,c,e),V(b,c,f),V(a,c,f)],o);
  }
  // chamfered box: catches a highlight on every edge
  cbox(x,y,z,sx,sy,sz,o,w=.02){
    const X=sx/2,Y=sy/2,Z=sz/2,c=V(x,y,z); w=Math.min(w,X*.45,Y*.45,Z*.45);
    const f=(nx,ny,nz)=>{ const n=V(nx,ny,nz), u=Math.abs(ny)?V(1,0,0):V(0,1,0).cross(n), v=n.clone().cross(u);
      const h=[X,Y,Z], hd=(a)=>Math.abs(a.x)*X+Math.abs(a.y)*Y+Math.abs(a.z)*Z, H=hd(n),A=hd(u)-w,B=hd(v)-w;
      const p=(s,t,dn=0,ds=0,dt=0)=>c.clone().addScaledVector(n,H-dn).addScaledVector(u,s*A+ds).addScaledVector(v,t*B+dt);
      this.poly([p(-1,-1),p(1,-1),p(1,1),p(-1,1)],o);
      const m=(a)=>n.clone().add(a).normalize();
      if(ny||nz){ for(const s of [1,-1]){ const q=[p(s,-1),p(s,-1,w,s*w),p(s,1,w,s*w),p(s,1)]; if(s<0)q.reverse(); if(ny||nx||nz) this.poly(q,o,Array(4).fill(m(u.clone().multiplyScalar(s)))); } }
      if(ny){ for(const s of [1,-1]){ const q=[p(1,s),p(1,s,w,0,s*w),p(-1,s,w,0,s*w),p(-1,s)]; if(s<0)q.reverse(); this.poly(q,o,Array(4).fill(m(v.clone().multiplyScalar(s)))); } }
    };
    f(0,1,0);f(0,-1,0);f(0,0,1);f(0,0,-1);f(1,0,0);f(-1,0,0);
  }
  // tapered cylinder between two points
  cyl(p,q,r0,r1,seg,o,caps=3){
    const a=V(...p),b=V(...q),d=b.clone().sub(a),len=d.length(); d.normalize();
    const u=(Math.abs(d.y)>.9?V(1,0,0):V(0,1,0)).cross(d).normalize(),v=d.clone().cross(u), s=o.s||SCALE[o.l], R=[];
    for(let i=0;i<=seg;i++){ const t=i/seg*Math.PI*2; R.push(u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t))); }
    for(let i=0;i<seg;i++){ const A=R[i],B=R[i+1],w0=i/seg*6.283*r0/s,w1=(i+1)/seg*6.283*r0/s;
      this.poly([a.clone().addScaledVector(A,r0),a.clone().addScaledVector(B,r0),b.clone().addScaledVector(B,r1),b.clone().addScaledVector(A,r1)],o,[A,B,B,A],[[w0,0],[w1,0],[w1,len/s],[w0,len/s]]); }
    if(caps&2&&r1>.001) this.poly(R.slice(0,seg).map(x=>b.clone().addScaledVector(x,r1)),o);
    if(caps&1&&r0>.001) this.poly(R.slice(0,seg).reverse().map(x=>a.clone().addScaledVector(x,r0)),o);
  }
  tube(pts,r,seg,o){ for(let i=0;i<pts.length-1;i++) this.cyl(pts[i],pts[i+1],r,r,seg,o,3); }
  // lathe around local y : prof [[r,y],...]
  lathe(x,y,z,prof,seg,o){
    for(let k=0;k<prof.length-1;k++){ const [r0,y0]=prof[k],[r1,y1]=prof[k+1], dn=V(y1-y0,-(r1-r0),0).normalize(); const s=o.s||SCALE[o.l];
      for(let i=0;i<seg;i++){ const t0=i/seg*6.28319,t1=(i+1)/seg*6.28319, f=(r,h,t)=>V(x+r*Math.cos(t),y+h,z-r*Math.sin(t)), N=t=>V(dn.x*Math.cos(t),dn.y,-dn.x*Math.sin(t));
        const q=[f(r0,y0,t0),f(r0,y0,t1),f(r1,y1,t1),f(r1,y1,t0)], n=[N(t0),N(t1),N(t1),N(t0)], U=t=>t*Math.max(r0,r1)/s;
        const uv=[[U(t0),y0/s],[U(t1),y0/s],[U(t1),y1/s],[U(t0),y1/s]];
        if(r0<1e-4) this.poly([q[0],q[2],q[3]],o,[n[0],n[2],n[3]],[uv[0],uv[2],uv[3]]); else if(r1<1e-4) this.poly([q[0],q[1],q[2]],o,[n[0],n[1],n[2]],[uv[0],uv[1],uv[2]]); else this.poly(q,o,n,uv); } }
  }
  // smooth surface through a grid of points
  grid(rows,o,closed=false,flip=false){
    const R=rows.length,C=rows[0].length, nn=rows.map((r,i)=>r.map((p,j)=>{ const a=rows[Math.min(R-1,i+1)][j].clone().sub(rows[Math.max(0,i-1)][j]);
      const jl=closed?(j-1+C-1)%(C-1):Math.max(0,j-1), jr=closed?(j+1)%(C-1):Math.min(C-1,j+1); const b=r[jr].clone().sub(r[jl]); const n=a.cross(b).normalize(); return flip?n.negate():n; }));
    const s=o.s||SCALE[o.l]; const lu=rows.map(r=>{let t=0;return r.map((p,j)=>j?t+=p.distanceTo(r[j-1]):0);}); let lv=0;
    for(let i=0;i<R-1;i++){ const dv=rows[i+1][C>>1].distanceTo(rows[i][C>>1]);
      for(let j=0;j<C-1;j++){ let q=[rows[i][j],rows[i+1][j],rows[i+1][j+1],rows[i][j+1]],n=[nn[i][j],nn[i+1][j],nn[i+1][j+1],nn[i][j+1]],uv=[[lu[i][j]/s,lv/s],[lu[i+1][j]/s,(lv+dv)/s],[lu[i+1][j+1]/s,(lv+dv)/s],[lu[i][j+1]/s,lv/s]];
        if(flip){q=q.slice().reverse();n=n.slice().reverse();uv.reverse();}
        if(q[0].distanceToSquared(q[1])<1e-8){q.splice(1,1);n.splice(1,1);uv.splice(1,1);} else if(q[2].distanceToSquared(q[3])<1e-8){q.splice(3,1);n.splice(3,1);uv.splice(3,1);}
        this.poly(q,o,n,uv); } lv+=dv; }
  }
  // extruded blueprint polygon with holes. depth>0 grows behind the face, front lifts it forward
  slab(rings,n,d,depth,o,front=0){
    const N=V(...n).normalize(), flat=Math.abs(N.y)>.98, U=flat?V(1,0,0):V(0,1,0).cross(N).normalize(), W=flat?V(0,0,1):N.clone().cross(U), s=SCALE[o.l], j=o.j||0;
    for(const r of rings){
      const R=r.map(a=>{const q=[];for(let i=0;i<a.length;i+=2)q.push(new THREE.Vector2(a[i],a[i+1]));return q;});
      const tri=THREE.ShapeUtils.triangulateShape(R[0],R.slice(1)), all=R.flat(), p=(q,e)=>U.clone().multiplyScalar(q.x).addScaledVector(W,q.y).addScaledVector(N,d+e), uv=q=>[(q.x+j)/s,(q.y)/s];
      for(const t of tri){ let q=[all[t[0]],all[t[1]],all[t[2]]]; const cr=(q[1].x-q[0].x)*(q[2].y-q[0].y)-(q[1].y-q[0].y)*(q[2].x-q[0].x); const ccw=flat?(N.y>0?cr<0:cr>0):cr>0; if(!ccw) q.reverse();
        this.poly(q.map(a=>p(a,front)),o,[N,N,N],q.map(uv)); if(depth>0&&!o.noback){ const b=q.slice().reverse(), M=N.clone().negate(); this.poly(b.map(a=>p(a,-depth)),o,[M,M,M],b.map(uv)); } }
      for(const ring of R){ const area=THREE.ShapeUtils.area(ring), hole=ring!==R[0]; let rr=(area>0)===!hole?ring:ring.slice().reverse(); if(flat&&N.y>0) rr=rr.slice().reverse();
        for(let i=0;i<rr.length;i++){ const a=rr[i],b=rr[(i+1)%rr.length]; const q=[p(a,-depth),p(b,-depth),p(b,front),p(a,front)]; if(a.distanceToSquared(b)>1e-5&&depth+front>0) this.poly(q,o); } }
    }
  }
}

/* ------------------------------------------------ models */
const C={ iron:hex(0x34302c), black:hex(0x1b1b1c), steel:hex(0x8a8d8f), frameW:hex(0xc9c6bb), frameD:hex(0x4a4038), teal:hex(0x2f6f6d), cream:hex(0xe2dcc6), yellow:hex(0xd79a16), red:hex(0x7c1f18),
  green:hex(0x4d6b60), pale:hex(0xa9aaa3), beam:hex(0x40362c), wood:hex(0xc4ab8a) };
const O=(l,rgb,x={})=>({l,rgb,...x});
const vary=(c,v=.12)=>{const k=1+rnd(-v,v);return c.map(x=>Math.min(1,x*k));};

function windowUnit(b,f){ // f:[type,x,y,z,w,h,nx,ny,nz]
  const [t,x,y,z,w,h,...n]=f, big=w>1.7;
  const st={ purplewin:[C.frameD,6,2,L.rust], darkgrid:[C.frameD,6,3,L.rust], gridwin:[C.frameW,6,5,L.paint], greenwin:[C.frameD,2,4,L.wood], bars:[C.iron,4,2,L.rust],
    w_stonewin:[C.frameW,3,3,L.paint], w_wallwin:[C.green,2,2,L.paint], w_tilewall:[C.frameW,2,1,L.paint] }[t], [col,nx,ny,fl]=st, fr=O(fl,col,{local:1,j:rnd(9)});
  const baked=t.startsWith('w_'), rec=baked?-.12:.0, lit=rnd()<.24, broken=rnd()<.12;
  b.on([x,y,z],n,()=>{
    const fw=.07;
    if(baked) for(const s of [[-w/2-.0,0,.02,h],[w/2,0,.02,h],[0,h/2,w,.02],[0,-h/2,w,.02]]) b.box(s[0],s[1],-.05,Math.max(s[2],.03),Math.max(s[3],.03),.18,O(L.plaster,[.7,.68,.64],{local:1}));
    b.box(-w/2+fw/2,0,rec+.02,fw,h,.09,fr); b.box(w/2-fw/2,0,rec+.02,fw,h,.09,fr); b.box(0,h/2-fw/2,rec+.02,w-fw*2,fw,.09,fr); b.box(0,-h/2+fw/2,rec+.02,w-fw*2,fw,.09,fr);
    const iw=w-fw*2,ih=h-fw*2;
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){ const cx=-iw/2+(i+.5)*iw/nx, cy=-ih/2+(j+.5)*ih/ny; if(broken&&rnd()<.35){ b.box(cx,cy,rec-.03,iw/nx,ih/ny,.01,O(L.matte,[.02,.02,.02]),'lrbtk'); continue; }
      const til=rnd(-.012,.012), p=[V(cx-iw/nx/2,cy-ih/ny/2,rec-.01+til),V(cx+iw/nx/2,cy-ih/ny/2,rec-.01-til),V(cx+iw/nx/2,cy+ih/ny/2,rec-.01-til),V(cx-iw/nx/2,cy+ih/ny/2,rec-.01+til)];
      b.poly(p,O(L.glass,lit?[1,.72,.4]:t==='greenwin'?[.75,1,.9]:[1,1,1],{e:lit?.42*rnd(.7,1):0,local:1,j:rnd(9)})); }
    b.det(()=>{ for(let i=1;i<nx;i++) b.box(-iw/2+i*iw/nx,0,rec+.012,.026,ih,.035,fr,'tb'); for(let j=1;j<ny;j++) b.box(0,-ih/2+j*ih/ny,rec+.014,iw,j===Math.round(ny/2)?.045:.026,.04,fr,'lr');
      if(!baked||t!=='w_tilewall') b.cbox(0,-h/2-.05,.06,w+.16,.09,.24,O(L.plaster,[.72,.7,.66]),.015);
      if(t==='w_stonewin'||t==='w_wallwin') b.cbox(0,h/2+.1,.04,w+.3,.18,.14,O(L.plaster,[.75,.73,.68]),.02);
      if(t==='bars'||(t==='darkgrid'&&y<6.5)){ for(let i=0;i<=16;i++) b.cyl([-w/2+.06+i*(w-.12)/16,-h/2+.03,rec+.13],[-w/2+.06+i*(w-.12)/16,h/2-.03,rec+.13],.011,.011,5,O(L.rust,[.55,.5,.48]),0); for(const q of[-.3,.3]) b.box(0,q*h,rec+.13,w-.06,.035,.012,O(L.rust,[.55,.5,.48])); }
    });
  });
}
function door(b,f){
  const [t,x,y,z,w,h,...n]=f, col={rustdoor:[.55,.6,.5],bluepanel:[.36,.47,.52],acunit:[.93,.92,.88]}[t], o=O(L.paint,col,{local:1,j:rnd(9)});
  b.on([x,y,z],n,()=>{ const e=.075;
    b.box(0,0,-e/2+.012,w,h,e,o); const fr=O(L.paint,col.map(c=>c*.72),{local:1});
    b.box(-w/2+.04,0,.03,.08,h,.05,fr); b.box(w/2-.04,0,.03,.08,h,.05,fr); b.box(0,h/2-.04,.03,w-.16,.08,.05,fr);
    b.det(()=>{
      const k=O(L.paint,[.75,.74,.7],{m:.8});
      if(t==='rustdoor'){ for(const j of[-.33,0,.33]) b.box(0,h*j,.022,w-.2,.05,.02,fr); for(const i of[-.22,.22]) b.box(w*i,0,.022,.05,h-.16,.02,fr); b.cyl([w*.1,-.35,.07],[w*.1,.35,.07],.018,.018,6,k); }
      else if(t==='acunit'){ b.box(0,h*.2,.016,w*.62,h*.38,.012,O(L.glass,[.8,.9,1])); for(let i=0;i<8;i++) b.box(0,-h*.24-i*.045,.024,w*.5,.02,.03,fr); }
      else { b.box(0,-h*.42,.018,w*.8,.26,.012,O(L.paint,[.6,.6,.58],{m:.6})); b.cyl([0,h*.12,.012],[0,h*.12,.02],.09,.09,12,O(L.paint,[.9,.88,.82])); }
      b.cyl([w*.38,-.12,.015],[w*.38,-.12,.075],.017,.017,6,k); b.box(w*.33,-.12,.078,.13,.022,.02,k); b.box(w*.38,-.14,.017,.05,.2,.012,k);
      for(const j of[-.36,0,.36]) b.cyl([-w/2+.09,h*j-.06,.045],[-w/2+.09,h*j+.06,.045],.018,.018,6,k);
      b.cbox(0,-h/2-.0,.12,w+.1,.05,.26,O(L.plaster,[.6,.59,.56]),.012);
      if(z<60&&h>2.6){ b.cbox(0,h/2+.32,.06,.2,.1,.12,O(L.rust,[.6,.6,.6]),.01); b.lathe(0,h/2+.18,.14,[[.045,0],[.06,.06],[.04,.12]],8,O(L.glass,[1,.75,.4],{e:.9})); }
    }); });
}
function shutter(b,f){ const [t,x,y,z,w,h,...n]=f, col=vary([.72,.7,.66],.08);
  b.on([x,y,z],n,()=>{ const N=Math.round(h/.13), s=h/N, o=O(L.paint,col,{local:1,j:rnd(9)});
    for(let i=0;i<N;i++){ const y0=-h/2+i*s,p=[[0,.0],[.3,.035],[.7,.035],[1,.0]]; for(let k=0;k<3;k++) b.poly([V(-w/2,y0+p[k][0]*s,p[k][1]),V(w/2,y0+p[k][0]*s,p[k][1]),V(w/2,y0+p[k+1][0]*s,p[k+1][1]),V(-w/2,y0+p[k+1][0]*s,p[k+1][1])],o); }
    b.box(0,0,-.03,w,h,.02,O(L.rust,[.4,.4,.4]),'lrbt');
    const g=O(L.rust,[.7,.68,.66],{local:1}); b.box(-w/2+.06,0,.05,.12,h,.12,g); b.box(w/2-.06,0,.05,.12,h,.12,g); b.cbox(0,h/2-.2,.12,w,.4,.3,O(L.paint,[.5,.5,.48]),.03);
    b.det(()=>{ b.box(0,-h/2+.06,.05,w-.24,.12,.06,g); for(const i of[-1,1]) b.box(i*.5,-h/2+.3,.06,.16,.04,.04,O(L.paint,[.3,.3,.3],{m:.7})); }); }); }
function bigDoor(b,f){ const [t,x,y,z,w,h,...n]=f;
  b.on([x,y,z],n,()=>{ const N=Math.round(w/.23), s=w/N; for(let i=0;i<N;i++){ const c=vary([.78,.68,.56],.16); b.box(-w/2+(i+.5)*s,0,-.035+rnd(.006),s-.008,h,.075,O(L.wood,c,{rot:1,local:1,j:rnd(9)})); }
    const ir=O(L.rust,[.8,.7,.65],{local:1}), leaves=w>3?[[-w/4,w/2],[w/4,w/2]]:[[0,w]];
    for(const [cx,lw] of leaves){ for(const j of[-.43,.02,.45]) b.box(cx,h*j,.03,lw-.06,.13,.035,ir); b.box(cx-lw/2+.07,0,.028,.1,h-.06,.03,ir); b.box(cx+lw/2-.07,0,.028,.1,h-.06,.03,ir);
      b.det(()=>{ const a=Math.atan2(h*.42,lw-.2), len=Math.hypot(h*.42,lw-.2); for(const [cy,sg] of [[-h*.2,1],[h*.235,1]]){ b.push(new THREE.Matrix4().makeRotationZ(a*sg).setPosition(cx,cy,.022)); b.box(0,0,0,len,.1,.03,O(L.wood,[.6,.5,.4],{local:1})); b.pop(); }
        for(const j of[-.43,.02,.45]) for(let i=0;i<6;i++) b.box(cx-lw/2+.15+i*(lw-.3)/5,h*j,.052,.03,.03,.012,O(L.rust,[.5,.45,.42])); }); }
    b.det(()=>{ b.tube([[.1,-.1,.05],[.1,-.1,.13],[.1,.35,.13],[.1,.35,.05]],.016,6,O(L.paint,[.4,.4,.4],{m:.8})); }); }); }
function crate(b,x,top,z,s,ry){ const y=top-s/2, c=vary([.66,.6,.54],.14), t=s*.085, d=.035, f=O(L.wood,c.map(q=>q*.82),{local:1,j:rnd(9)}), g=O(L.wood,c,{local:1,j:rnd(9)});
  b.at(x,y,z,ry,()=>{ b.box(0,0,0,s-d*2,s-d*2,s-d*2,g,'b');
    for(let k=0;k<4;k++) b.at(0,0,0,k*Math.PI/2,()=>{ const Z=s/2-d/2;
      b.cbox(0,s/2-t/2,Z,s,t,d*1.2,f,.008); b.cbox(0,-s/2+t/2,Z,s,t,d*1.2,f,.008); b.box(-s/2+t/2,0,Z,t,s-2*t,d,f,'tbk'); b.box(s/2-t/2,0,Z,t,s-2*t,d,f,'tbk');
      b.det(()=>{ const q=s-2*t; for(const a of (k&1?[1,-1]:[1])){ b.push(new THREE.Matrix4().makeRotationZ(a*Math.PI/4).setPosition(0,0,Z-.004*a)); b.box(0,0,0,q*1.33,t*.9,d*.8,f,'k'); b.pop(); }
        for(const i of[-1,1])for(const j of[-1,1]){ b.box(i*(s/2-.05),j*(s/2-.05),s/2+.006,.09,.09,.006,O(L.rust,[.6,.55,.5]),'k'); } }); });
    b.box(0,s/2-d/2,-s/2+t/2,s,d,t,f); b.box(0,s/2-d/2,s/2-t/2,s,d,t,f); b.box(-s/2+t/2,s/2-d/2,0,t,d,s-2*t,f); b.box(s/2-t/2,s/2-d/2,0,t,d,s-2*t,f); b.box(0,s/2-d/2-.003,0,t,d,s-2*t,f); }); }
function barrel(b,x,y,z){ const c=vary([[.32,.4,.45],[.5,.3,.2],[.35,.42,.33]][Math.floor(rnd(3))],.15); const r=.44,h=1.17;
  b.lathe(x,y,z,[[r+.012,0],[r+.012,.03],[r,.05],[r,.36],[r+.022,.385],[r,.41],[r,.76],[r+.022,.785],[r,.81],[r,h-.05],[r+.014,h-.03],[r+.014,h],[r-.02,h],[r-.03,h-.035],[0,h-.035]],16,O(L.paint,c,{j:rnd(9)}));
  b.det(()=>{ b.cyl([x+.26,y+h-.035,z],[x+.26,y+h-.005,z],.045,.045,8,O(L.rust,[.8,.8,.8])); b.cyl([x-.28,y+h-.035,z+.05],[x-.28,y+h-.01,z+.05],.025,.025,6,O(L.rust,[.8,.8,.8])); }); }
function lamp(b,x,y,z,top){ const h=top-y, o=O(L.rust,[.5,.47,.45],{local:1,j:rnd(9)}), H=h-.82;
  b.lathe(x,y,z,[[.17,0],[.17,.07],[.12,.12],[.1,.34],[.075,.4],[.055,.46],[.047,1.2],[.06,1.23],[.045,1.27],[.036,H-.05],[.06,H],[.05,H+.05],[.13,H+.12]],10,o);
  b.lathe(x,y,z,[[.1,H+.12],[.175,H+.5]],6,O(L.glass,[1,.68,.34],{e:1}));
  b.lathe(x,y,z,[[.215,H+.49],[.225,H+.53],[.12,H+.68],[.05,H+.72],[.03,H+.82],[0,H+.83]],6,o);
  b.det(()=>{ for(let i=0;i<6;i++){ const a=i*Math.PI/3; b.cyl([x+.105*Math.cos(a),y+H+.12,z-.105*Math.sin(a)],[x+.18*Math.cos(a),y+H+.5,z-.18*Math.sin(a)],.009,.009,4,o,0); }
    b.cyl([x-.24,y+H-.12,z],[x+.24,y+H-.12,z],.014,.014,6,o); for(const s of[-1,1]) b.lathe(x+s*.24,y+H-.14,z,[[0,0],[.022,.02],[0,.045]],6,o); }); }
function container(b,k,x,y,z,ax){ const w=3.03,h=3.03,l=6.08, base=k==='g'?[.33,.45,.41]:vary([.68,.68,.64],.06), o=O(L.paint,base,{local:1,j:rnd(20)}), dk=O(L.paint,base.map(c=>c*.7),{local:1});
  b.at(x,y,z,ax==='x'?Math.PI/2:0,()=>{ // long axis z
    const N=20, zz=l-.36;
    for(const s of[-1,1]) for(let i=0;i<N;i++){ const a=-zz/2+i*zz/N, p=[[0,0],[.18,.045],[.5,.045],[.68,0],[1,0]]; for(let q=0;q<4;q++){ const z0=a+p[q][0]*zz/N,z1=a+p[q+1][0]*zz/N,X0=s*(w/2-.02-p[q][1]),X1=s*(w/2-.02-p[q+1][1]); const v=[V(X0,.16,z0),V(X1,.16,z1),V(X1,h-.12,z1),V(X0,h-.12,z0)]; if(s>0)v.reverse(); b.poly(v,o); } }
    { const Nx=10,ww=w-.36; for(let i=0;i<Nx;i++){ const a=-ww/2+i*ww/Nx,p=[[0,0],[.18,.045],[.5,.045],[.68,0],[1,0]]; for(let q=0;q<4;q++){ const x0=a+p[q][0]*ww/Nx,x1=a+p[q+1][0]*ww/Nx,Z0=-l/2+.02+p[q][1],Z1=-l/2+.02+p[q+1][1]; b.poly([V(x1,.16,Z1),V(x0,.16,Z0),V(x0,h-.12,Z0),V(x1,h-.12,Z1)],o); } } }
    b.box(0,h-.03,0,w-.1,.04,l-.1,o,'b');
    for(const s of[-1,1]){ b.box(s*(w/2-.05),.08,0,.1,.16,l-.3,dk); b.box(s*(w/2-.05),h-.06,0,.1,.12,l-.3,dk); for(const e of[-1,1]){ b.box(s*(w/2-.09),h/2,e*(l/2-.09),.18,h-.34,.18,dk,'tb'); for(const u of[.09,h-.09]) b.cbox(s*(w/2-.09),u,e*(l/2-.09),.2,.18,.2,O(L.rust,[.6,.6,.6]),.015); } }
    b.box(0,.08,-l/2+.05,w-.36,.16,.1,dk); b.box(0,h-.06,-l/2+.05,w-.36,.12,.1,dk); b.box(0,.08,l/2-.06,w-.36,.16,.12,dk); b.box(0,h-.07,l/2-.06,w-.36,.14,.12,dk);
    for(const s of[-1,1]){ b.box(s*(w/4-.05),h/2,l/2-.07,w/2-.14,h-.32,.05,o,'k');
      b.det(()=>{ for(const u of[.12,.36,.62,.86]) b.box(s*(w/4-.05),.16+u*(h-.32),l/2-.035,w/2-.2,.12,.03,o,'k');
        for(const q of[.16,.44]){ const X=s*w*q; b.cyl([X,.1,l/2+.02],[X,h-.08,l/2+.02],.022,.022,6,O(L.paint,[.75,.75,.72],{m:.6})); for(const u of[.5,1.2,2.3]) b.box(X,u,l/2+.01,.1,.06,.07,dk); b.box(X-s*.13,1.12,l/2+.045,.28,.045,.02,O(L.paint,[.75,.75,.72],{m:.6})); }
        for(const u of[.35,1.1,1.9,2.7]) b.box(s*(w/2-.13),u,l/2+.0,.12,.12,.05,dk); }); }
    b.det(()=>{ for(const s of[-1,1]) for(const e of[-1.05,1.05]) b.box(s*(w/2+.001),.08,e,.004,.1,.36,O(L.matte,[.03,.03,.03])); });
  }); }
function railing(b,r){ for(const p of r) b.slab(p.p,[0,1,0],p.y,.09,O(L.deck,[.95,.9,.82])); }
function truck(b,x,z,ry){ b.at(x,2.15,z,ry,()=>{ // front at z=0, tail at -8.9, x across. Built as separate assemblies.
  const cab=O(L.paint,[.93,.88,.74],{local:1,j:rnd(9),r:.36,m:.1}), cab2=O(L.paint,[.3,.37,.33],{local:1,r:.45}), fr=O(L.rust,[.3,.29,.29],{local:1}), blk=O(L.matte,[.035,.035,.037],{r:.7}), rub=O(L.matte,[.03,.03,.03],{r:.85}), chr=O(L.gmetal,[.75,.75,.74],{m:.95,r:.2}), stl=O(L.gmetal,[.42,.42,.41],{m:.8,r:.45}), red=O(L.gel,[.7,.05,.03],{e:.22}), amb=O(L.gel,[1,.42,.05],{e:.26}), lens=O(L.glass,[1,.95,.85],{e:.22}), trim=O(L.matte,[.09,.09,.095],{r:.6}), seat=O(L.cord,[.16,.17,.18]), box=O(L.paint,[.46,.47,.46],{local:1,m:.3});
  const ln=(a,c,t)=>a+(c-a)*t, hw=y=>1.22-(y>1.9?(y-1.9)*.085:0)-(y>3.2?Math.pow((y-3.2)/.32,2.2)*.13:0), fz=y=>y<1.72?-.02+(y-.95)*.012:-.012-Math.pow((y-1.72)/1.75,1.35)*.62-(y>3.2?Math.pow((y-3.2)/.32,2)*.22:0), RC=.17, bk=-1.98;
  /* cab shell: side, rounded corner, bowed windscreen, corner, side */
  const sT=[0,.12,.27,.34,.5,.7,.88,1], cA=[.17,.33,.5,.67,.83,1], fT=[.06,.25,.5,.75,.94,1], ring=y=>{ const h=hw(y),f=fz(y),c=f-RC,L_=[]; const L2=sT.map(t=>V(-h,y,ln(bk,c,t))); const L3=cA.map(t=>{const a=t*Math.PI/2;return V(-h+RC*(1-Math.cos(a)),y,c+RC*Math.sin(a));}); const L4=fT.slice(0,-1).map(t=>V(ln(-h+RC,h-RC,t),y,f+.05*(1-Math.pow(2*t-1,2)))); const half=[...L2,...L3]; return [...half,...L4,...half.slice().reverse().map(p=>V(-p.x,p.y,p.z))]; };
  const Y=[.95,1.2,1.5,1.72,1.92,2.2,2.5,2.78,2.93,3.1,3.24,3.34,3.42,3.48,3.52], Rg=Y.map(ring), n=Rg[0].length, nS=sT.length, fA=nS+cA.length-1, fB=n-nS-cA.length;
  const Nm=Rg.map((r,i)=>r.map((p,j)=>{ const u=r[Math.min(n-1,j+1)].clone().sub(r[Math.max(0,j-1)]),v=Rg[Math.min(Y.length-1,i+1)][j].clone().sub(Rg[Math.max(0,i-1)][j]); return u.cross(v).normalize(); }));
  const ws=(i,j)=>i>=3&&i<8&&j>=fA&&j<fB, sideW=(i,j)=>i>=4&&i<7&&((j>=3&&j<6)||(j>=n-1-6&&j<n-1-3)), low=(i,j)=>i<2&&(j<nS-1||j>=n-nS);
  for(let i=0;i<Y.length-1;i++) for(let j=0;j<n-1;j++){ if(low(i,j)) continue; const q=[Rg[i][j],Rg[i][j+1],Rg[i+1][j+1],Rg[i+1][j]],m=[Nm[i][j],Nm[i][j+1],Nm[i+1][j+1],Nm[i+1][j]],g=ws(i,j)||sideW(i,j); if(g){ const F=b.force; b.force='glass'; const w=q.map((p,k)=>p.clone().addScaledVector(m[k],-.012)); b.poly(w,O(L.glass,[.55,.62,.62],{local:1,r:.05}),m); b.force=F; } else { b.poly(q,i<3&&i>0&&(j<nS-1||j>=n-nS)?cab:cab,m); const w=q.map((p,k)=>p.clone().addScaledVector(m[k],-.035)).reverse(); b.poly(w,trim,m.map(a=>a.clone().negate()).reverse()); } }
  b.poly(Rg[Y.length-1].slice().reverse(),cab); b.poly(Rg[Y.length-1].map(p=>p.clone().add(V(0,-.05,0))),trim);
  { const L_=[]; for(let i=2;i<Y.length;i++) L_.push(Rg[i][0]); const p=[...L_,...L_.slice().reverse().map(v=>V(-v.x,v.y,v.z))]; b.poly(p,cab); b.poly(p.map(v=>v.clone().add(V(0,0,.03))).reverse(),trim); }
  const at=(i,j,e=.004)=>Rg[i][j].clone().addScaledVector(Nm[i][j],e).toArray(), loop=(i0,i1,j0,j1,e)=>{ const p=[]; for(let j=j0;j<=j1;j++)p.push(at(i0,j,e)); for(let i=i0+1;i<=i1;i++)p.push(at(i,j1,e)); for(let j=j1-1;j>=j0;j--)p.push(at(i1,j,e)); for(let i=i1-1;i>=i0;i--)p.push(at(i,j0,e)); return p; };
  b.tube(loop(3,8,fA,fB,.003),.02,6,rub);
  /* lower side panels with a true wheel arch, doors, steps */
  const wy=.56,wz=-1.09,wr=.69; for(const s of[-1,1]){ const h=hw(1.5),P=[[bk,1.5],[bk,.98]]; for(let i=0;i<=14;i++){ const a=Math.PI*(1-i/14); const Z=wz+wr*Math.cos(a),y=wy+wr*Math.sin(a); if(y>.98) P.push([Z,y]); } P.push([-.4,.98],[-.4,.62],[-.19,.62],[-.19,1.5]); const pv=P.map(p=>new THREE.Vector2(p[0],p[1])),T=THREE.ShapeUtils.triangulateShape(pv,[]); for(const t of T){ let q=t.map(i=>V(s*h,P[i][1],P[i][0])); const nx=q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).x; if(nx*s<0) q.reverse(); b.poly(q,cab); b.poly(q.slice().reverse().map(v=>V(v.x-s*.04,v.y,v.z)),trim); }
    const J=k=>s<0?k:n-1-k, side=(z,y,e=.006)=>[s*(hw(y)+e),y,z]; b.tube(s<0?loop(4,7,3,6,.004):loop(4,7,n-7,n-4,.004),.019,6,rub);
    { const f=[]; for(let i=4;i<=7;i++) f.push(at(i,J(5),.006)); b.tube(f,.012,5,rub); }
    const dr=[]; for(let i=2;i<=9;i++) dr.push(at(i,J(2),.002)); for(let k=3;k<=7;k++) dr.push(at(9,J(k),.002)); for(let i=8;i>=2;i--) dr.push(at(i,J(7),.002)); b.tube(dr,.0075,5,blk); b.tube([side(-1.46,1.5,.002),side(-1.46,1.36,.002),side(-1.4,1.19,.002)],.0075,5,blk); b.tube([side(-.2,1.5,.002),side(-.2,.98,.002),side(-.46,.98,.002)],.0075,5,blk);
    b.box(s*(hw(1.6)+.002),1.62,-.86,.012,.045,1.28,cab2); b.box(s*(hw(1.6)+.002),1.62,-1.72,.012,.045,.46,cab2);
    b.cbox(s*(hw(1.78)+.004),1.775,-1.25,.016,.08,.2,blk,.01); b.cbox(s*(hw(1.78)+.024),1.78,-1.25,.02,.026,.17,chr,.007); b.cyl(side(-1.4,1.775,0),side(-1.4,1.775,.012),.013,.013,10,chr);
    for(const y of[1.62,2.55]) b.cyl([s*(hw(y)+.012),y-.05,ln(bk,fz(y)-RC,1)+.012],[s*(hw(y)+.012),y+.05,ln(bk,fz(y)-RC,1)+.012],.016,.016,8,cab);
    // arch lip and inner liner
    const A=[]; for(let i=0;i<=16;i++){ const a=.32+i/16*2.5; A.push([s*(h+.016),wy+wr*Math.sin(a),wz+wr*Math.cos(a)]); } b.tube(A,.036,7,rub); for(let i=0;i<16;i++){ const p=V(...A[i]),q=V(...A[i+1]),P0=V(s*.66,p.y,p.z),Q0=V(s*.66,q.y,q.z); const f=[p,q,Q0,P0]; b.poly(f,blk); b.poly(f.slice().reverse(),blk); }
    // steps
    b.cbox(s*1.1,.8,-.3,.24,.38,.22,blk,.025); for(const y of[.66,.93]){ b.cbox(s*1.17,y,-.3,.17,.03,.3,stl,.006); for(let i=0;i<4;i++) b.box(s*1.17,y+.018,-.41+i*.073,.15,.008,.018,stl); } b.cbox(s*1.2,.62,-1.86,.12,.5,.2,blk,.02);
    // grab rail, sleeper louvre, marker lamps, mirrors
    b.tube([side(-1.55,1.62,0),side(-1.55,1.68,.055),side(-1.55,2.72,.055),side(-1.55,2.78,0)],.0145,8,chr); b.cbox(s*(hw(2.4)+.004),2.42,-1.77,.018,.56,.26,blk,.008); for(let i=0;i<10;i++){ const y=2.19+i*.051; b.push(new THREE.Matrix4().makeRotationZ(-s*.6).setPosition(s*(hw(y)+.016),y,-1.77)); b.box(0,0,0,.034,.008,.23,cab); b.pop(); }
    b.cbox(s*(h+.012),1.33,-.27,.035,.1,.15,amb,.012); b.cbox(s*(hw(3.2)+.008),3.2,-1.85,.03,.05,.1,amb,.01);
    const mz=.05,mx=s*1.52; b.tube([[s*(hw(3.0)-.05),3.02,-.55],[s*1.38,3.06,-.1],[mx,3.0,mz],[mx,2.02,mz],[s*1.36,1.93,-.06],[s*(hw(1.95)-.02),1.98,-.2]],.0165,8,blk); b.cbox(mx+s*.015,2.62,mz-.015,.23,.5,.085,trim,.028); b.cbox(mx+s*.015,2.62,mz-.062,.19,.45,.008,O(L.gmetal,[.95,.97,1],{m:1,r:.04}),.003); b.cbox(mx+s*.015,2.2,mz-.01,.21,.21,.08,trim,.026); b.cbox(mx+s*.015,2.2,mz-.054,.175,.175,.008,O(L.gmetal,[.95,.97,1],{m:1,r:.04}),.003); }
  /* face: grille, lamps, bumper, wipers, visor */
  b.cbox(0,1.34,.035,1.62,.5,.05,blk,.02); for(let i=0;i<8;i++) b.cbox(0,1.13+i*.059,.066,1.54,.022,.035,i%4===0?chr:trim,.006); for(const X of[-.5,0,.5]) b.box(X,1.34,.058,.03,.46,.02,trim); b.tube([[-.82,1.08,.055],[-.82,1.6,.05],[.82,1.6,.05],[.82,1.08,.055],[-.82,1.08,.055]],.014,6,chr); b.cbox(0,1.655,.052,.42,.05,.03,chr,.01);
  for(const s of[-1,1]){ b.cbox(s*1.0,1.25,.005,.34,.3,.12,trim,.035); for(const [X,R] of [[.93,.088],[1.09,.062]]){ b.cyl([s*X,1.26,.05],[s*X,1.26,.085],R+.012,R+.008,22,chr); b.cyl([s*X,1.26,.07],[s*X,1.26,.093],R,R*.93,22,lens); for(let i=-2;i<3;i++) b.box(s*X+i*R*.33,1.26,.0945,.003,R*1.5,.003,stl); } b.cbox(s*1.0,1.44,.03,.32,.055,.05,amb,.012); b.cbox(s*.78,.75,.17,.2,.09,.03,trim,.012); b.cyl([s*.78,.75,.17],[s*.78,.75,.193],.042,.042,16,lens); b.tube([[s*.42,.62,.17],[s*.42,.62,.24],[s*.36,.62,.25],[s*.34,.62,.18]],.014,7,stl); }
  b.cbox(0,.76,.075,2.5,.36,.2,box,.05); b.cbox(0,.95,.09,2.4,.03,.18,trim,.01); b.cbox(0,.56,.05,2.1,.07,.16,blk,.02); b.cbox(0,.76,.182,.54,.14,.012,O(L.gel,[.85,.86,.82]),.004); for(let i=0;i<6;i++) b.box(-.19+i*.076,.76,.19,.034,.08,.003,blk); for(const X of[-1.0,-.35,.35,1.0]) b.cyl([X,.68,.17],[X,.68,.183],.014,.014,8,stl);
  for(const s of[-1,1]) b.cbox(s*1.2,.76,-.05,.14,.34,.3,box,.04);
  const wp=(X,a)=>{ const y=1.76,Zf=y=>fz(y)+.062; b.cyl([X,1.68,.03],[X,1.7,.075],.018,.016,8,blk); const e=[X+Math.sin(a)*.62,y+Math.cos(a)*.62]; b.tube([[X,1.7,.07],[ln(X,e[0],.5),ln(1.7,e[1],.5),Zf(ln(1.7,e[1],.5))+.03],[e[0]*.98,ln(1.7,e[1],.8),Zf(ln(1.7,e[1],.8))+.018]],.007,5,blk); b.tube([[X+Math.sin(a)*.2,1.84,Zf(1.84)+.006],[e[0],e[1],Zf(e[1])+.008]],.0085,5,rub); }; wp(-.72,1.12); wp(.12,1.12);
  { const y0=2.96,y1=3.13,zf=fz(y0)+.2,zb=fz(y1)+.06,q=[V(-1.04,y0,zf),V(1.04,y0,zf),V(1.08,y1,zb),V(-1.08,y1,zb)]; b.poly(q,O(L.glass,[.4,.45,.45],{r:.12})); b.poly(q.slice().reverse().map(p=>p.clone().add(V(0,-.006,-.004))),trim); for(const X of[-1.0,-.34,.34,1.0]) b.cyl([X,y0+.01,zf-.01],[X,y1,zb-.05],.01,.01,6,chr); }
  for(const X of[-.86,-.43,0,.43,.86]){ b.cbox(X,3.485,-.86,.13,.055,.08,trim,.014); b.cbox(X,3.49,-.823,.105,.036,.02,amb,.008); }
  b.cbox(0,3.62,-1.42,1.95,.2,.72,cab,.075); b.cbox(0,3.8,-1.6,1.8,.18,.32,cab,.07); for(const s of[-1,1]){ b.lathe(s*.55,3.53,-1.0,[[.0,0],[.03,.0],[.03,.04],[.0,.05]],10,chr); b.cyl([s*.55,3.57,-1.25],[s*.55,3.57,-.96],.018,.026,12,chr); b.cyl([s*.55,3.57,-.96],[s*.55,3.57,-.82],.026,.068,16,chr); }
  /* interior, seen through the glass */
  b.box(0,1.48,-1.0,2.3,.06,1.9,trim); b.cbox(0,1.78,-.3,2.24,.34,.34,trim,.06); b.cbox(-.55,1.98,-.34,.6,.1,.18,blk,.03); for(let i=0;i<4;i++) b.cyl([-.75+i*.13,1.965,-.42],[-.75+i*.13,1.965,-.432],.045,.045,14,O(L.gel,[.7,.75,.6],{e:.12}));
  for(const s of[-1,1]){ b.cbox(s*.56,1.68,-1.05,.52,.2,.52,seat,.07); b.cbox(s*.56,2.12,-1.32,.5,.74,.16,seat,.07); b.cbox(s*.56,2.58,-1.33,.28,.2,.11,seat,.05); }
  { const T_=[]; for(let i=0;i<=20;i++){ const a=i/20*6.283; T_.push([-.56+.23*Math.cos(a),2.03+.15*Math.sin(a),-.6+.17*Math.sin(a)*-1]); } b.tube(T_,.015,7,blk); b.tube([[-.56,2.03,-.6],[-.56,1.9,-.42]],.026,8,blk); for(const a of[.5,2.6,4.7]) b.cyl([-.56,2.03,-.6],[-.56+.22*Math.cos(a),2.03+.145*Math.sin(a),-.6-.165*Math.sin(a)],.011,.011,6,blk); b.cyl([.02,1.5,-.75],[.05,1.92,-.68],.011,.011,6,chr); b.lathe(.05,1.9,-.68,[[0,0],[.028,.015],[.03,.04],[0,.062]],10,blk); }
  /* chassis, running gear */
  for(const s of[-1,1]){ b.box(s*.42,.98,-4.95,.09,.03,7.7,fr); b.box(s*.42,.72,-4.95,.09,.03,7.7,fr); b.box(s*.455,.85,-4.95,.018,.27,7.7,fr); for(let i=0;i<18;i++) b.cyl([s*.464,.92,-1.6-i*.41],[s*.476,.92,-1.6-i*.41],.013,.013,6,stl); }
  for(const Z of[-1.5,-3.2,-4.5,-5.5,-6.7,-7.9,-8.75]) b.box(0,.85,Z,.86,.2,.07,fr); b.cbox(0,.93,-1.0,.9,.62,1.1,O(L.rust,[.45,.43,.42]),.08); b.cyl([0,.76,-1.7],[0,.62,-5.95],.052,.052,12,stl); b.cyl([0,.62,-6.2],[0,.62,-7.1],.045,.045,12,stl);
  const axle=(Z,r,drv)=>{ b.cyl([-1.0,r,Z],[1.0,r,Z],.062,.062,12,fr); if(drv){ b.lathe(0,r-.2,Z,[[0,0],[.13,.03],[.2,.13],[.21,.22],[.14,.36],[0,.4]],16,fr); } for(const s of[-1,1]){ for(let i=0;i<5;i++) b.tube([[s*.56,r+.27-.0+i*.013-.06,Z-.62+i*.07],[s*.56,r+.13+i*.016,Z],[s*.56,r+.21+i*.013,Z+.62-i*.07]],.0085,4,stl); b.box(s*.56,r+.13,Z,.075,.16,.13,fr); b.cyl([s*.66,r+.05,Z+.1],[s*.6,r+.42,Z+.26],.028,.028,10,O(L.paint,[.5,.12,.06])); } }; axle(-1.09,.56,0); axle(-2.56,.51,0); axle(-6.14,.51,1); axle(-7.21,.51,1);
  const wheel=(s,Z,r,dual)=>{ const tw=dual?.27:.29, one=(X,face)=>{ b.push(new THREE.Matrix4().makeRotationZ(-s*Math.PI/2).setPosition(X,r,Z)); const h=tw/2; b.lathe(0,0,0,[[r*.56,-h*.9],[r*.62,-h],[r*.86,-h*1.0],[r*.955,-h*.86],[r*.975,-h*.7],[r*.975,h*.7],[r*.955,h*.86],[r*.86,h],[r*.8,h*1.04],[r*.64,h],[r*.57,h*.9]],30,rub); 
      for(let i=0;i<30;i++){ const a=i/30*6.283; for(const q of[-1,1]){ b.push(new THREE.Matrix4().makeRotationY(a+(q>0?.1:0))); b.box(r*.982,q*h*.46,0,r*.05,h*.72,r*.13,rub,'l'); b.pop(); } } 
      if(face){ const d=dual?.115:.02; b.lathe(0,0,0,[[r*.585,h*.9],[r*.565,h*.94],[r*.54,h*.8],[r*.52,h-d],[r*.36,h-d-.012],[r*.3,h-d+.02],[r*.22,h-d+.03],[r*.215,h-d+(dual?.09:.075)],[r*.17,h-d+(dual?.105:.09)],[0,h-d+(dual?.108:.094)]],26,O(L.paint,[.72,.7,.62],{m:.3})); for(let i=0;i<10;i++){ const a=i*.6283; b.cyl([r*.445*Math.cos(a),h-d-.012,r*.445*Math.sin(a)],[r*.445*Math.cos(a),h-d+.0005,r*.445*Math.sin(a)],.034,.034,10,blk); const c=a+.314; b.cyl([r*.285*Math.cos(c),h-d+.015,r*.285*Math.sin(c)],[r*.285*Math.cos(c),h-d+.05,r*.285*Math.sin(c)],.015,.013,6,stl); } b.cyl([r*.5,h*.7,0],[r*.53,h*.92,0],.006,.006,5,chr); } else b.lathe(0,0,0,[[r*.57,h*.8],[r*.3,h*.2],[0,h*.2]],16,blk); b.pop(); }; if(dual){ one(s*(1.22-tw/2),1); one(s*(1.22-tw*1.62),0); } else one(s*(1.2-tw/2),1); };
  for(const s of[-1,1]){ wheel(s,-1.09,.56,0); for(const q of[-2.56,-6.14,-7.21]) wheel(s,q,.51,1);
    for(const Z of[-2.56,-6.14,-7.21]){ const g=[]; for(let i=0;i<=10;i++){ const a=.3+i/10*2.54; g.push([.51+.6*Math.sin(a),Z+.6*Math.cos(a)]); } for(let i=0;i<10;i++){ const q=[V(s*.7,...g[i]),V(s*1.24,...g[i]),V(s*1.24,...g[i+1]),V(s*.7,...g[i+1])]; b.poly(q,blk); b.poly(q.slice().reverse(),blk); } b.tube(g.map(p=>[s*1.24,p[0],p[1]]),.012,5,blk); }
    b.box(s*.98,.52,-7.95,.52,.62,.018,rub); b.box(s*.98,.36,-7.96,.3,.09,.004,O(L.gel,[.8,.8,.76])); b.box(s*.98,.5,-3.24,.5,.5,.016,rub);
    // side guards
    for(const y of[.58,.8]) b.cbox(s*1.19,y,-5.0,.035,.1,1.05,stl,.01); for(const Z of[-4.58,-5.42]) b.box(s*1.15,.8,Z,.05,.62,.05,fr); }
  // fuel tank, air tanks, battery, spare wheel, exhaust stack
  b.cyl([.92,.72,-3.35],[.92,.72,-4.42],.29,.29,28,O(L.gmetal,[.66,.67,.68],{m:.85,r:.32,s:.8})); for(const Z of[-3.55,-4.22]) { const T_=[]; for(let i=0;i<=20;i++){ const a=i/20*6.283; T_.push([.92+.297*Math.cos(a),.72+.297*Math.sin(a),Z]); } b.tube(T_,.014,5,blk); } b.cyl([1.06,.97,-3.72],[1.09,1.02,-3.72],.045,.045,14,chr);
  b.cbox(-.93,.76,-3.62,.52,.42,.5,box,.03); for(let i=0;i<3;i++) b.box(-1.192,.65+i*.11,-3.62,.006,.02,.42,blk); for(const Z of[-4.05,-4.35]) b.cyl([-1.14,.72,Z],[-.66,.72,Z],.12,.12,18,O(L.paint,[.25,.27,.28],{m:.3})); b.at(0,.5,-4.95,0,()=>{ b.lathe(0,0,0,[[.29,-.1],[.42,-.12],[.5,-.08],[.5,.08],[.42,.12],[.29,.1]],22,rub); b.lathe(0,0,0,[[.3,-.06],[.12,-.02],[0,-.02]],14,O(L.paint,[.7,.68,.6])); });
  b.cyl([-1.02,1.1,-2.17],[-1.02,3.72,-2.17],.058,.058,16,O(L.rust,[.9,.86,.82])); b.cyl([-1.02,1.5,-2.17],[-1.02,2.85,-2.17],.088,.088,18,chr); for(let i=0;i<16;i++) for(let k=0;k<5;k++){ const a=1.2+k*.75; b.cyl([-1.02+.0875*Math.cos(a),1.6+i*.076,-2.17+.0875*Math.sin(a)],[-1.02+.0895*Math.cos(a),1.6+i*.076,-2.17+.0895*Math.sin(a)],.012,.012,6,blk); } b.cyl([-1.02,3.7,-2.17],[-1.02,3.84,-2.24],.06,.066,14,O(L.rust,[.7,.66,.62])); b.cbox(1.0,2.35,-2.13,.24,2.0,.2,trim,.05); for(let i=0;i<9;i++) b.box(1.0,2.75+i*.055,-2.0,.2,.016,.06,blk); b.cbox(1.0,3.42,-2.13,.3,.22,.24,trim,.05);
  /* flatbed: steel frame, timber deck, headboard, locks, tail */
  const x0=-2.32,x1=-8.82,Lb=x0-x1,mz=(x0+x1)/2; for(const s of[-1,1]){ b.box(s*1.22,1.15,mz,.07,.17,Lb,O(L.paint,[.52,.17,.11],{local:1})); b.box(s*1.262,1.22,mz,.03,.02,Lb,stl); for(let i=0;i<8;i++){ const Z=x0-.4-i*.81; b.box(s*1.268,1.14,Z,.04,.13,.09,fr); b.tube([[s*1.26,1.07,Z-.2],[s*1.31,1.045,Z-.2],[s*1.31,1.045,Z-.28],[s*1.26,1.07,Z-.28]],.009,5,stl); } for(let i=0;i<6;i++) b.box(s*1.257,1.14,x0-.8-i*1.05,.006,.055,.14,i&1?red:amb); }
  for(let i=0;i<11;i++) b.box(-1.09+i*.218,1.245,mz,.208,.055,Lb-.05,O(L.deck,vary([.8,.72,.62],.16),{rot:0,j:rnd(20)})); for(let i=0;i<9;i++) b.box(0,1.12,x0-.3-i*.74,2.36,.1,.06,fr); for(const Z of[-2.68,-8.5]) for(const s of[-1,1]) b.cbox(s*1.12,1.285,Z,.17,.05,.17,stl,.012);
  b.cbox(0,1.95,-2.37,2.46,.07,.07,fr,.01); for(const y of[1.3,2.6]) b.cbox(0,y,-2.37,2.46,.08,.08,fr,.012); for(const X of[-1.2,-.6,0,.6,1.2]) b.cbox(X,1.95,-2.37,.07,1.36,.07,fr,.01); for(let i=0;i<19;i++) b.box(-1.12+i*.1245,1.95,-2.37,.012,1.3,.012,stl); for(let i=0;i<10;i++) b.box(0,1.36+i*.13,-2.36,2.36,.012,.012,stl);
  b.cbox(0,.86,-8.84,2.46,.16,.07,fr,.012); b.cbox(0,.52,-8.72,2.3,.12,.08,O(L.paint,[.75,.75,.72]),.012); for(let i=0;i<8;i++) b.box(-1.0+i*.286,.52,-8.765,.143,.1,.004,i&1?red:O(L.gel,[.85,.85,.8])); for(const s of[-1,1]){ b.box(s*.5,.7,-8.72,.06,.3,.06,fr); b.cbox(s*.98,.86,-8.885,.4,.13,.045,trim,.012); b.cbox(s*1.1,.86,-8.91,.12,.1,.02,red,.006); b.cbox(s*.97,.86,-8.91,.12,.1,.02,amb,.006); b.cbox(s*.845,.86,-8.91,.1,.1,.02,O(L.gel,[.9,.9,.88],{e:.05}),.006); } b.cbox(0,.86,-8.885,.5,.12,.012,O(L.gel,[.85,.86,.82]),.004);
}); }
function boat(b,x,y,z,ry){ b.at(x,y,z,ry,()=>{ // bow at +z ; length 10.86, beam 5.5 (as measured), keel y=0
    const hl=5.4, wh=O(L.gel,[.95,.93,.85],{local:1}), tl=O(L.gel,[.12,.36,.36],{local:1}), mah=O(L.wood,[.62,.3,.18],{local:1}), gl=O(L.glass,[1,1,1]);
    const st=t=>{ const k=Math.max(0,(t-.35)/.65); return { w:2.62*Math.sqrt(Math.max(0,1-Math.pow(k,2.6)))*(.93+.07*Math.min(1,t*4)), sh:1.62+.5*Math.pow(t,2), kl:.05+.75*Math.pow(k,3) }; };
    const R=28; for(const s of[1,-1]){ const rows=[],b2=[],tr=[]; for(let i=0;i<=R;i++){ const t=i/R,q=st(t),Z=-hl+t*2*hl, sec=[[0,q.kl],[.55,q.kl+.22],[.82,q.kl+.5],[.93,q.sh*.62],[1,q.sh-.12],[1,q.sh]]; rows.push(sec.slice(0,3).map(p=>V(s*q.w*p[0],p[1],Z+ (t>.6?(p[1]-q.kl)*.22*(t-.6)/.4:0)))); b2.push(sec.slice(2).map(p=>V(s*q.w*p[0],p[1],Z+(t>.6?(p[1]-q.kl)*.22*(t-.6)/.4:0)))); const e=b2[i][3]; tr.push([V(s*(Math.abs(e.x)+.05),e.y-.16,e.z),V(s*(Math.abs(e.x)+.09),e.y-.08,e.z),V(s*(Math.abs(e.x)+.05),e.y+.01,e.z),V(s*Math.max(0,Math.abs(e.x)-.12),e.y+.02,e.z)]); }
      b.grid(rows,tl,false,s>0); b.grid(b2,wh,false,s>0); b.grid(tr,mah,false,s>0); }
    { const q=st(0), p=[V(-q.w,q.sh,-hl),V(-q.w,q.sh*.62,-hl),V(-q.w*.82,q.kl+.5,-hl),V(0,q.kl,-hl),V(q.w*.82,q.kl+.5,-hl),V(q.w,q.sh*.62,-hl),V(q.w,q.sh,-hl)]; b.poly(p.reverse(),wh); }
    const dk=[]; for(let i=0;i<=R;i++){ const t=i/R,q=st(t); dk.push([V(-q.w+.1,q.sh-.18,-hl+t*2*hl),V(Math.max(0,q.w-.1),q.sh-.18,-hl+t*2*hl)]); } b.grid(dk,O(L.deck,[.95,.75,.55]),false,false);
    // cabin
    const cab=(z0,z1,w0,w1,y0,y1,rf,rb,o)=>{ const f=(X,Y,Z)=>V(X,Y,Z), A=[f(-w0,y0,z0),f(w0,y0,z0),f(w0*.86,y0,z1),f(-w0*.86,y0,z1)], B=[f(-w1,y1,z0+rb),f(w1,y1,z0+rb),f(w1*.86,y1,z1-rf),f(-w1*.86,y1,z1-rf)];
      for(let i=0;i<4;i++){ const j=(i+1)%4; const q=[A[j],A[i],B[i],B[j]]; b.poly(q.reverse(),o); const ins=(a,c,u,v)=>a.clone().lerp(c,u); const lerp=(u,v)=>A[i].clone().lerp(A[j],u).lerp(B[i].clone().lerp(B[j],u),v); const n=A[j].clone().sub(A[i]).cross(B[i].clone().sub(A[i])).normalize();
        const cuts=i===0?[[.1,.42],[.58,.9]]:i===2?[[.05,.34],[.36,.64],[.66,.95]]:[[.08,.36],[.4,.66],[.7,.93]]; for(const [u0,u1] of cuts){ const w=[lerp(u0,.42),lerp(u1,.42),lerp(u1-.01,.88),lerp(u0+.01,.88)].map(p=>p.addScaledVector(n,.012)); b.poly(w,gl); } }
      b.poly([B[3],B[2],B[1],B[0]],o); const c=y1; b.cbox(0,c+.04,(z0+rb+z1-rf)/2,w1*1.98,.09,(z1-rf)-(z0+rb)+.24,O(L.gel,[.97,.95,.88]),.035); };
    cab(-1.5,2.1,1.72,1.45,1.44,3.05,.75,.1,wh); cab(1.7,3.7,1.3,1.02,1.5,2.18,.75,0,wh);
    // canvas canopy over the cockpit
    const cn=[]; for(let i=0;i<=8;i++){ const a=i/8*Math.PI; cn.push([V(-1.5*Math.cos(a),2.62+.5*Math.sin(a),-1.45),V(-1.5*Math.cos(a),2.5+.44*Math.sin(a),-3.5)]); } b.grid(cn,O(L.matte,[.12,.42,.42]),false,false); b.grid(cn,O(L.matte,[.09,.3,.3]),false,true);
    b.det(()=>{ const ch=O(L.paint,[.9,.9,.9],{m:.9});
      for(const Z of[-1.6,-3.45]) for(const s of[-1,1]) b.cyl([s*1.5,1.45,Z],[s*1.5,2.55,Z],.022,.022,6,ch);
      const pr=[]; for(let i=14;i<=R;i++){ const q=st(i/R); pr.push([Math.max(0,q.w-.14),q.sh+.62,-hl+i/R*2*hl+.3*(i-14)/14]); } b.tube(pr,.02,6,ch); b.tube(pr.map(p=>[-p[0],p[1],p[2]]),.02,6,ch); for(let i=0;i<pr.length;i+=3) for(const s of[-1,1]) b.cyl([s*pr[i][0],pr[i][1]-.62,pr[i][2]],[s*pr[i][0],pr[i][1],pr[i][2]],.015,.015,5,ch);
      b.cbox(0,1.72,-4.55,3.6,.42,.62,tl,.05); b.cbox(0,2.05,-4.85,3.6,.5,.14,tl,.05); for(const s of[-1,1]){ b.cbox(s*.8,1.85,-2.1,.62,.5,.6,tl,.06); b.cbox(s*.8,2.35,-2.38,.62,.7,.12,tl,.05); }
      b.tube([[-.5,3.1,.2],[-.5,3.75,.05],[.5,3.75,.05],[.5,3.1,.2]],.03,6,O(L.gel,[.95,.95,.9])); b.lathe(0,3.75,.05,[[.02,0],[.24,.03],[.24,.12],[0,.17]],12,wh); b.cyl([.5,3.75,.05],[.62,5.3,-.35],.012,.004,5,ch); b.box(0,3.3,1.1,.18,.12,.12,O(L.gel,[1,1,.9],{e:.3}));
      for(const s of[-1,1]) for(const Z of[-3.8,-1,1.4]){ const q=st((Z+hl)/(2*hl)); b.lathe(s*(q.w+.16),.95,Z,[[.03,0],[.13,.08],[.14,.5],[.05,.6],[.015,.72]],8,O(L.gel,[.85,.85,.82])); }
      for(const s of[-1,1]) b.cyl([s*.4,.55,-5.42],[s*.4,1.5,-5.62],.02,.02,6,ch); for(const u of[.75,1.0,1.25]) b.box(0,u,-5.5,.8,.04,.1,mah);
      b.cyl([0,2.05,4.5],[0,2.4,4.5],.06,.05,8,ch); });
  }); }
function submarine(b,B){ // hull envelope from the old map: x -12.2..-3, z -111.5..-47.1, casing at y 4.17
  const cx=-7.6, cy=-.45, R=4.62, z0=-111.4, z1=-47.1, H=O(L.sub,[1.15,1.15,1.15]), seg=40, rows=[]; const Ln=z1-z0;
  for(let i=0;i<=64;i++){ const t=i/64,Z=z0+t*Ln; let r; if(t<.3) r=Math.pow(Math.sin(t/.3*Math.PI/2),.75); else if(t>.84) r=Math.sqrt(Math.max(0,1-Math.pow((t-.84)/.16,2.2))); else r=1; r=Math.max(r,.035)*R;
    const row=[]; for(let j=0;j<=seg;j++){ const a=j/seg*6.28319; row.push(V(cx+r*Math.cos(a),cy+r*Math.sin(a),Z)); } rows.push(row); }
  b.grid(rows,H,true,true);
  // flat walking casing
  const ca=[]; for(let i=0;i<=24;i++){ const t=i/24,Z=-104+t*52, w=1.25*Math.min(1,Math.sqrt(Math.min(t,1-t)*9)), y=4.36-.0*t; const e=t<.12?(1-t/.12)*1.1:t>.93?(t-.93)/.07*.8:0; ca.push([V(cx+w*1.35,y-.55-e,Z),V(cx+w,y-e,Z),V(cx-w,y-e,Z),V(cx-w*1.35,y-.55-e,Z)]); } b.grid(ca,O(L.sub,[1.35,1.35,1.35]),false,true);
  // sail
  const s0=-81.9,s1=-74.35, sl=(s0+s1)/2, hw=1.45; const ring=(y,k)=>{ const r=[]; for(let j=0;j<=28;j++){ const a=j/28*6.28319, c=Math.cos(a),s=Math.sin(a); const X=Math.sign(c)*Math.pow(Math.abs(c),.75)*hw*k, Z=Math.sign(s)*Math.pow(Math.abs(s),.9)*(s1-s0)/2*(.93+.07*k); r.push(V(cx+X,y,sl+Z)); } return r; };
  b.grid([ring(3.6,1.5),ring(4.3,1.12),ring(5,1),ring(8.9,.93),ring(9.3,.86),ring(9.5,.66),ring(9.55,.01)],H,true,false);
  const fin=(p,q,c0,c1,th,o)=>{ const a=V(...p),e=V(...q),d=e.clone().sub(a).normalize(),n=V(0,0,1).cross(d).normalize(); const f=(P,c,k,t)=>P.clone().addScaledVector(n,t*th).add(V(0,0,k*c)); for(const s of[1,-1]){ const A=[f(a,c0,.5,0),f(a,c0,.15,s),f(a,c0,-.5,0)],E=[f(e,c1,.5,0),f(e,c1,.15,s*.6),f(e,c1,-.5,0)]; for(let i=0;i<2;i++){ const g=[A[i],E[i],E[i+1],A[i+1]]; if(s<0)g.reverse(); b.poly(g,o); } } b.poly([f(e,c1,.5,0),f(e,c1,.15,.6),f(e,c1,-.5,0),f(e,c1,.15,-.6)],o); };
  for(const s of[-1,1]){ fin([cx+s*1.3,8.06,-77],[cx+s*5.3,8.06,-77.3],3,2,.12,H); fin([cx+s*.9,1.05,-108],[cx+s*4.85,1.05,-108.2],2.3,1.6,.14,H); } fin([cx,1,-108],[cx,5.18,-108.2],2.6,1.7,.15,H); fin([cx,-1,-108],[cx,-4,-108],2.4,1.6,.15,H);
  // masts (single tall one at its measured spot, new smaller ones beside it)
  const m=O(L.paint,[.22,.23,.24],{m:.3}); b.cyl([cx,9.4,-79.07],[cx,10.89,-79.07],.35,.33,14,m); b.cyl([cx,10.8,-79.07],[cx,16.63,-79.07],.16,.12,10,m); b.cyl([cx,16.2,-79.07],[cx,16.75,-79.07],.17,.17,10,m);
  b.cyl([cx+.25,9.4,-77.6],[cx+.25,13.1,-77.6],.12,.1,8,m); b.cbox(cx+.25,13.2,-77.6,.26,.3,.34,m,.04); b.cyl([cx-.3,9.4,-80.4],[cx-.3,14.2,-80.4],.08,.03,8,m); b.cyl([cx-.2,9.4,-76.6],[cx-.2,11.2,-76.6],.14,.14,8,m); b.box(cx-.2,11.35,-76.6,1.1,.22,.1,m);
  b.det(()=>{ for(const Z of[-95,-88,-69,-60]){ b.lathe(cx,4.34,Z,[[.46,0],[.46,.1],[.4,.14],[0,.14]],18,O(L.sub,[1.6,1.6,1.6])); b.tube([[cx-.14,4.48,Z],[cx-.14,4.56,Z],[cx+.14,4.56,Z],[cx+.14,4.48,Z]],.018,5,m); }
    for(const s of[-1,1]){ for(let i=0;i<34;i++){ const Z=-101+i*1.42; b.box(cx+s*1.5,4.02,Z,.12,.12,.7,O(L.matte,[.012,.012,.012])); } // limber holes
      const st=[]; for(let i=0;i<=16;i++){ const Z=-101+i*3; if(Z>-83&&Z<-73.5) continue; b.cyl([cx+s*1.15,4.33,Z],[cx+s*1.15,5.3,Z],.02,.02,5,m); st.push(Z); } for(const [a,c] of [[-101,-83],[-71,-53]]) for(const h of[4.85,5.3]) b.cyl([cx+s*1.15,h,a],[cx+s*1.15,h,c],.011,.011,4,m,0);
      for(let i=0;i<9;i++) b.box(cx+s*1.46,4.9+i*.45,-76.4,.06,.03,.4,m); for(const Z of[-79.6,-78.6,-77.6]) b.box(cx+s*1.36,8.75,Z,.05,.3,.42,O(L.glass,[1,1,1])); b.lathe(cx+s*1.0,4.3,-56,[[.12,0],[.12,.25],[.18,.28],[.18,.34],[0,.36]],10,m); b.lathe(cx+s*1.0,4.3,-99,[[.12,0],[.12,.25],[.18,.28],[.18,.34],[0,.36]],10,m); } });
}
function office(b,P){ const metal=O(L.paint,[.78,.78,.72]), gy=O(L.paint,[.66,.68,.68]);
  const desk=(x0,z0,x1,z1,f)=>{ const y=2.82,h=1.17,cx=(x0+x1)/2,cz=(z0+z1)/2; b.cbox(cx,y+h-.03,cz,x1-x0+.06,.06,z1-z0,O(L.wood,[.78,.66,.5]),.012); b.box(cx-f*(x1-x0)*.42,y+h/2-.05,cz,.05,h-.1,z1-z0-.04,metal); const n=Math.round((z1-z0)/2.16); for(let i=0;i<=n;i++) b.box(cx,y+h/2-.05,z0+.03+i*(z1-z0-.06)/n,x1-x0-.06,h-.1,.05,metal); };
  desk(-14.94,15.54,-13.92,24.19,1); desk(-1.32,19.67,-.3,26.15,-1);
  for(const q of P.electronics_6){ const x=(q[0]+q[3])/2,z=(q[2]+q[5])/2,s=x<-7?1:-1; b.box(x,3.17,z,.68,.7,.5,gy); b.det(()=>{ for(let i=0;i<3;i++){ b.box(x+s*.35,2.95+i*.22,z,.02,.19,.44,metal); b.box(x+s*.365,2.99+i*.22,z,.02,.02,.14,O(L.paint,[.3,.3,.3],{m:.6})); } }); }
  const crt=(q,dark)=>{ const x=(q[0]+q[3])/2,z=(q[2]+q[5])/2,s=x<-7?1:-1,y=q[1],o=O(L.gel,dark?[.09,.09,.1]:[.8,.78,.68]); b.at(x,y,z,s>0?Math.PI/2:-Math.PI/2,()=>{ b.lathe(0,0,-.02,[[.15,0],[.15,.025],[.06,.05],[.06,.09]],12,o); b.cbox(0,.31,.12,.5,.43,.2,o,.03); const A=[V(-.24,.11,.03),V(.24,.11,.03),V(.24,.51,.03),V(-.24,.51,.03)],B=[V(-.14,.16,-.24),V(.14,.16,-.24),V(.14,.42,-.24),V(-.14,.42,-.24)]; for(let i=0;i<4;i++){const j=(i+1)%4;b.poly([A[j],A[i],B[i],B[j]].reverse(),o);} b.poly([B[1],B[0],B[3],B[2]],o); b.box(0,.33,.222,.4,.3,.012,O(L.glass,dark?[.2,.25,.3]:[.35,.95,.7],{e:dark?.04:.3})); }); };
  P.electronics_32.forEach(q=>crt(q)); P.electronics_30.forEach(q=>crt(q,1));
  for(const q of P.electronics_8){ const x=(q[0]+q[3])/2,z=(q[2]+q[5])/2; b.cbox(x,q[1]+.32,z,.62,.64,.26,O(L.gel,[.76,.74,.65]),.015); b.det(()=>{ b.box(x+.315,q[1]+.52,z,.01,.05,.2,gy); b.box(x+.315,q[1]+.43,z,.01,.05,.2,gy); b.box(x+.316,q[1]+.24,z,.01,.03,.03,O(L.gel,[.2,1,.3],{e:.6})); }); }
  b.det(()=>{ for(const q of P.electronics_10){ const x=(q[0]+q[3])/2,z=(q[2]+q[5])/2; b.box(x,q[1]+.015,z,.22,.03,.62,O(L.gel,[.78,.76,.66])); for(let i=0;i<4;i++)for(let j=0;j<14;j++) b.box(x-.07+i*.046,q[1]+.035,z-.27+j*.0415,.036,.012,.033,O(L.gel,[.68,.66,.58])); }
    for(const q of P.phone_22){ const x=(q[0]+q[3])/2,z=(q[2]+q[5])/2; b.cbox(x,q[1]+.04,z,.3,.08,.24,O(L.gel,[.5,.52,.52]),.015); b.cbox(x,q[1]+.1,z-.07,.28,.045,.07,O(L.gel,[.42,.44,.44]),.018); for(let i=0;i<4;i++)for(let j=0;j<3;j++) b.box(x-.08+i*.05,q[1]+.085,z+.01+j*.035,.03,.012,.024,O(L.gel,[.85,.85,.82])); } });
  // book shelves
  for(const x0 of[-4.16,-2.23]){ const w=1.93,h=2.19,y=2.82,z=15.84,m=O(L.paint,[.82,.83,.82]); b.box(x0+.015,y+h/2,z,.03,h,.6,m); b.box(x0+w-.015,y+h/2,z,.03,h,.6,m); b.box(x0+w/2,y+h/2,15.56,w,h,.02,m); for(let i=0;i<=5;i++) b.box(x0+w/2,y+.05+i*(h-.08)/5,z,w-.06,.03,.6,m);
    b.det(()=>{ for(let i=0;i<5;i++){ let x=x0+.06; while(x<x0+w-.12){ if(rnd()<.08){x+=rnd(.05,.2);continue;} const t=rnd(.022,.055),hh=rnd(.24,.37); b.box(x+t/2,y+.065+i*(h-.08)/5+hh/2,z+.12,t-.003,hh,.24,O(L.matte,[[.35,.09,.08],[.1,.17,.32],[.14,.26,.17],[.6,.55,.42],[.12,.12,.13],[.5,.32,.12]][Math.floor(rnd(6))]),'bk'); x+=t; } } }); }
  // cabinets
  for(const [x0,x1] of [[-13.17,-9.38],[-5.08,-3.18]]){ const n=Math.round((x1-x0)/.95),w=(x1-x0)/n,o=O(L.wood,[.6,.4,.26],{rot:1}); b.box((x0+x1)/2,3.77,29.74,x1-x0,1.9,.88,o); b.cbox((x0+x1)/2,4.74,29.72,x1-x0+.08,.05,.96,o,.012); b.det(()=>{ for(let i=0;i<n;i++){ b.box(x0+(i+.5)*w,3.8,29.29,w-.04,1.72,.025,O(L.wood,[.68,.46,.3],{rot:1})); b.box(x0+(i+.5)*w+(i&1?-1:1)*(w/2-.09),3.85,29.265,.02,.16,.03,O(L.paint,[.7,.6,.35],{m:.8})); } }); }
  for(const x of[-10.16,-5.08]){ b.box(x,4.95,22.86,1.22,4.26,1.22,O(L.inwall),'tb'); b.box(x,2.94,22.86,1.26,.24,1.26,O(L.matte,[.1,.09,.08])); }
  for(const k of['pipes_20','pipes_21','pipes_22']) for(const q of P[k]){ const x=(q[0]+q[3])/2,z=(q[2]+q[5])/2,l=q[5]-q[2]; b.box(x,7.045,z,.42,.07,l,O(L.gel,[.95,.95,.93])); for(const s of[-.1,.1]) b.cyl([x+s,6.985,z-l/2+.06],[x+s,6.985,z+l/2-.06],.022,.022,8,O(L.gel,[.9,.96,1],{e:1})); }
}
function hangLamp(b,q){ const x=(q[0]+q[3])/2,z=(q[2]+q[5])/2,y=q[1]; b.lathe(x,y,z,[[.3,0],[.27,.06],[.1,.17],[.05,.24],[0,.26]],16,O(L.paint,[.18,.24,.2])); b.lathe(x,y,z,[[0,.2],[.1,.15],[.26,.055],[.295,0]],16,O(L.paint,[.9,.88,.8])); b.lathe(x,y,z,[[0,-.07],[.05,-.04],[.065,.02],[.03,.1]],10,O(L.gel,[1,.78,.45],{e:1})); b.cyl([x,y+.24,z],[x,y+.92,z],.008,.008,4,O(L.matte,C.black),0); }

export function build(map){
  const b=new Builder(map.pvs), P=map.props;
  const LY={ concrete2:L.pave, concrete:L.plaster, cflat:L.plaster, wallwin:L.plaster, stonewin:L.stone, brick:L.brick, brickframe:L.brick, planks_wall:L.timber, corrgrey:L.corr, corrmetal:L.corr, tilewall:L.tile, road:L.asphalt, plates:L.plate, cpanel:L.quay, roofrust:L.roof, white:L.inwall, carpet:L.carpet, cabdoor:L.ceil, dock:L.wood };
  const TINT={ cflat:[1.0,.97,.91], wallwin:[1,.98,.93], concrete:[.86,.85,.82], corrgrey:[.98,.98,.98], corrmetal:[.86,.9,.92], planks_wall:[.7,.77,.8], brick:[.72,.82,.86], brickframe:[.72,.82,.86] };
  for(const w of map.walls){ const fl=Math.abs(w.n[1])>.98, l=LY[w.t]??L.plaster, big=w.p.some(r=>r[0].length>0); if(w.t==='road'){ b.slab(w.p,w.n,w.d,0,O(l,[1,1,1])); continue; }
    const depth=w.t==='cabdoor'?.05:fl?(w.n[1]>0?.12:.05):w.t==='roofrust'?.05:w.t==='cpanel'?.25:.1; b.slab(w.p,w.n,w.d,depth,O(l,TINT[w.t]||[1,1,1],{noback:w.t==='cpanel'||(fl&&w.n[1]>0)})); }
  const BT={trim:[L.plaster,[.8,.78,.74]],course:[L.plaster,[.72,.71,.67]],band:[L.paint,[.2,.22,.24]],plinth:[L.plaster,[.5,.5,.48]],beam:[L.wood,C.beam],cap:[L.plaster,[.78,.77,.73]],post:[L.plaster,[.72,.71,.68]]};
  for(const w of map.bands){ const [l,c]=BT[w.k]; b.slab(w.p,w.n,w.d,.02,O(l,c,{noback:1}),w.h); }
  for(const r of map.lines) b.slab([r],[0,1,0],2.157,0,O(L.paint,[.74,.73,.68],{noback:1}));
  // building masses + roofs behind the old empty facades
  for(const m of map.mass){ const [x0,z0,x1,z1,y0,y1]=m; b.box((x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0,O(L.plaster,[.62,.61,.58]),'b');
    b.det(()=>{ const w=x1-x0,d=z1-z0; if(w>5&&d>5) for(let i=0;i<w*d/60;i++){ const x=rnd(x0+1.5,x1-1.5),z=rnd(z0+1.5,z1-1.5),k=rnd(); if(k<.45){ b.cbox(x,y1+.5,z,1.3,.9,.9,O(L.paint,[.7,.7,.67]),.03); b.cyl([x,y1+.95,z],[x,y1+1,z],.36,.36,14,O(L.matte,C.black)); } else if(k<.75){ b.cyl([x,y1,z],[x,y1+.8,z],.14,.14,10,O(L.rust,[.9,.9,.9])); b.lathe(x,y1+.8,z,[[.26,0],[.24,.08],[0,.2]],10,O(L.rust,[.9,.9,.9])); } else { b.cyl([x,y1,z],[x,y1+3,z],.025,.02,5,O(L.rust,[.7,.7,.7])); for(let q=0;q<4;q++) b.box(x,y1+2.2+q*.2,z,.9-q*.15,.015,.015,O(L.paint,[.7,.7,.7],{m:.7})); } } }); }
  for(const f of map.feat){ const t=f[0]; if(t==='shutter') shutter(b,f); else if(t==='bigdoor') bigDoor(b,f); else if(['rustdoor','bluepanel','acunit'].includes(t)) door(b,f); else windowUnit(b,f); }
  // docks: individual boards, joists and piles
  for(const [x0,z0,x1,z1,y,dir] of map.dock){ const w=dir?x1-x0:z1-z0, l=dir?z1-z0:x1-x0, n=Math.max(1,Math.round(w/.212)), s=w/n;
    for(let i=0;i<n;i++){ const c=vary([.98,.93,.85],.2), o=O(L.deck,c,{rot:dir,j:rnd(40),s:1.6}), t=rnd(-.009,.007), a=(dir?x0:z0)+(i+.5)*s, q=rnd(-.03,.03); if(dir) b.box(a,y-.035+t,(z0+z1)/2+q,s-.014,.07,l-.012,o,'b'); else b.box((x0+x1)/2+q,y-.035+t,a,l-.012,.07,s-.014,o,'b'); }
    if(y<3.2){ const bm=O(L.wood,C.beam.map(c=>c*1.5)); for(const k of[.12,.5,.88]) dir?b.box((x0+x1)/2,y-.2,z0+(z1-z0)*k,x1-x0,.24,.16,bm):b.box(x0+(x1-x0)*k,y-.2,(z0+z1)/2,.16,.24,z1-z0,bm); } }
  b.det(()=>{ for(const [x0,z0,x1,z1,y,dir] of map.dock) if(y<3.2) for(let i=0;i<3;i++){ const x=rnd(x0+.1,x1-.1),z=rnd(z0+.1,z1-.1); b.at(x,y+.004,z,rnd(6),()=>b.box(0,0,0,rnd(.03,.09),.006,rnd(.008,.02),O(L.wood,vary([.6,.5,.4],.3)),'b')); } });
  for(const [x,z] of map.pil){ b.cyl([x,-1.2,z],[x,2.74,z],.17,.155,9,O(L.deck,[.62,.56,.48],{rot:1}),2); b.det(()=>b.cyl([x,.6,z],[x,1.75,z],.176,.174,9,O(L.quay,[.35,.42,.28]),0)); }
  railing(b,P.rail); for(const q of P.post) b.box((q[0]+q[3])/2,(q[1]+q[4])/2,(q[2]+q[5])/2,.1,q[4]-q[1],.1,O(L.deck,[.9,.85,.76],{rot:1}),'b');
  b.det(()=>{ const ps=P.post.map(q=>[(q[0]+q[3])/2,(q[1]+q[4])/2,(q[2]+q[5])/2]); for(let i=0;i<ps.length;i++) for(let j=i+1;j<ps.length;j++){ const a=ps[i],c=ps[j],dx=Math.abs(a[0]-c[0]),dz=Math.abs(a[2]-c[2]); if((dx<.12&&dz<1.95&&dz>.4)||(dz<.12&&dx<1.95&&dx>.4)) b.box((a[0]+c[0])/2,a[1]+.05,(a[2]+c[2])/2,dx<.12?.045:dx,.09,dz<.12?.045:dz,O(L.deck,[.85,.8,.72])); } });
  for(const q of P.plank){ const w=q[3]-q[0],l=q[5]-q[2],al=w>l; for(let i=0;i<8;i++){ const o=O(L.deck,vary([1,.92,.8],.15),{rot:!al,j:rnd(9)}); al?b.box((q[0]+q[3])/2,q[4]-.05,q[2]+(i+.5)*l/8,w,.09,l/8-.012,o):b.box(q[0]+(i+.5)*w/8,q[4]-.05,(q[2]+q[5])/2,w/8-.012,.09,l,o); } }
  for(const c of P.crate){ const rot=c[3]-c[4]>.1, s=rot||(c[3]>1.7)?1.63:c[3]; crate(b,c[0],c[1],c[2],s,c[3]>1.7?.15:0); }
  for(const q of [...P.barrel_28,...P.barrel_52]){ const w=q[3]-q[0]; if(w>1.2){ barrel(b,q[0]+.45,q[1],q[2]+.465); barrel(b,q[3]-.45,q[1],q[2]+.465); } else barrel(b,(q[0]+q[3])/2,q[1],(q[2]+q[5])/2); }
  for(const [x,y,z,t] of P.lamp) lamp(b,x,y,z,t);
  for(const c of P.container) container(b,...c); for(const q of P.container_10) container(b,'g',(q[0]+q[3])/2,q[1],(q[2]+q[5])/2,'x');
  truck(b,5.62,17.68,-Math.PI/2); truck(b,34.5,68.55,Math.PI/2);
  boat(b,-51.56,.62,-14.63,Math.PI); boat(b,-29.24,.52,-.1,Math.PI/2); submarine(b,P); office(b,P);
  for(const q of P.tvlamp_38) if(q[3]-q[0]>.4) hangLamp(b,q);
  // billboard frames (artwork is drawn in decals.js)
  for(const q of [P.sign_red_10[0],P.sign_blue_10[0],P.sign_orange_10[0]]){ const y=(q[1]+q[4])/2,z=(q[2]+q[5])/2,h=q[4]-q[1],w=q[5]-q[2],st=O(L.rust,[.55,.55,.55]); b.box(-61.53,y,z,.36,h,w,O(L.paint,[.55,.55,.55])); b.cbox(-61.3,q[4]+.03,z,.16,.12,w+.16,st,.02); b.cbox(-61.3,q[1]-.03,z,.16,.12,w+.16,st,.02);
    b.det(()=>{ b.box(-60.9,q[1]-.32,z,.7,.05,w,O(L.plate)); for(let i=0;i<4;i++){ const Z=q[2]+(i+.5)*w/4; b.cyl([-61.3,q[1]-.1,Z],[-60.5,q[1]-.2,Z],.02,.02,5,st); b.cbox(-60.48,q[1]-.14,Z,.18,.14,.34,O(L.paint,[.2,.2,.2]),.02); b.box(-60.55,q[1]-.06,Z,.12,.02,.28,O(L.glass,[1,.95,.85],{e:.9})); } }); }
  for(const k of['__6','?_6','sign_red_6','sign_blue_6','sign_orange_6']) for(const q of P[k]||[]){ b.box(-61.86,(7.5+q[4])/2,(q[2]+q[5])/2,.22,q[4]-7.5,.07,O(L.rust,[.4,.4,.4])); for(const s of[-1,1]) b.box(-61.86,(7.5+q[4])/2,(q[2]+q[5])/2+s*.11,.05,q[4]-7.5,.2,O(L.rust,[.4,.4,.4])); }
  // hotel sign cases
  for(const q of [...P.banner_12,...P.banner_8]) b.cbox((q[0]+q[3])/2,(q[1]+q[4])/2,(q[2]+q[5])/2,q[3]-q[0],q[4]-q[1],q[5]-q[2],O(L.gel,[.8,.78,.74],{e:.05}),.03);
  // road barriers
  for(const x of[26.5,34.44]){ const y=O(L.paint,C.yellow); for(const s of[-1,1]){ b.box(x+s*1.02,3.05,66.42,.08,1.72,.09,y); b.box(x+s*1.02,2.22,66.42,.08,.08,.78,y); } b.box(x,2.22,66.42,2,.08,.07,y); for(const Y of[3.46,2.85]) for(let i=0;i<10;i++) b.box(x-.9+i*.2,Y,66.42,.2,Y>3?.62:.2,.07,O(L.paint,i&1?C.yellow:[.05,.05,.05])); }
  dress(b,map); b.force='farBG'; backdrop(b); b.force=null;
  return b;
}
// set dressing that hugs walls and edges, so routes stay as they were
function dress(b,map){
  const face=(t,ymin,ymax)=>map.walls.filter(w=>t.includes(w.t)&&Math.abs(w.n[1])<.1);
  b.det(()=>{
    // rainwater pipes at panel corners
    for(const w of face(['corrgrey','corrmetal','wallwin','planks_wall','tilewall'])){ const n=V(...w.n),U=V(0,1,0).cross(n); for(const r of w.p){ const a=r[0]; let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9; for(let i=0;i<a.length;i+=2){u0=Math.min(u0,a[i]);u1=Math.max(u1,a[i]);v0=Math.min(v0,a[i+1]);v1=Math.max(v1,a[i+1]);} if(u1-u0<4||v1-v0<6||v0>3||rnd()>.4) continue; const p=U.clone().multiplyScalar(u0+.35).addScaledVector(n,w.d+.09), o=O(L.rust,[.75,.72,.7]);
      b.cyl([p.x,v0+.2,p.z],[p.x,v1-.1,p.z],.055,.055,8,o); for(let y=v0+.8;y<v1;y+=1.9) b.box(p.x,y,p.z,.15,.05,.15,o); b.cyl([p.x,v0+.22,p.z],[p.x+n.x*.2,v0+.1,p.z+n.z*.2],.055,.06,8,o); } }
    // wall AC units and cable runs under upper windows
    for(const f of map.feat){ const [t,x,y,z,w,h,...n]=f; if(y<7||!['gridwin','w_tilewall','w_wallwin','darkgrid'].includes(t)||rnd()>.3) continue; b.on([x,y-h/2-.55,z],n,()=>{ b.cbox(0,0,.28,.86,.58,.34,O(L.gel,[.78,.76,.68]),.02); b.cyl([-.12,0,.45],[-.12,0,.462],.22,.22,16,O(L.matte,[.08,.08,.08])); for(let i=0;i<5;i++) b.box(-.12,-.18+i*.09,.47,.42,.012,.01,O(L.paint,[.6,.6,.58])); for(const s of[-1,1]) b.box(s*.35,-.32,.2,.04,.05,.42,O(L.rust)); b.tube([[.43,.1,.2],[.55,.1,.1],[.55,-1.6,.06]],.018,5,O(L.matte,[.75,.73,.68])); }); }
    // overhead cables between lamps
    const P=map.props.lamp; for(let i=0;i<P.length;i++) for(let j=i+1;j<P.length;j++){ const a=P[i],c=P[j],d=Math.hypot(a[0]-c[0],a[2]-c[2]); if(d>8&&d<11&&(Math.abs(a[0]-c[0])<1||Math.abs(a[2]-c[2])<1)){ const pts=[]; for(let k=0;k<=8;k++){ const t=k/8; pts.push([a[0]+(c[0]-a[0])*t,Math.min(a[3],c[3])-.08-1.1*t*(1-t),a[2]+(c[2]-a[2])*t]); } b.tube(pts,.009,4,O(L.matte,C.black)); } }
    // bollards with rope along the quays
    const qs=map.walls.filter(w=>w.t==='cpanel'); for(const w of qs){ const n=V(...w.n),U=V(0,1,0).cross(n); for(const r of w.p){ const a=r[0]; let u0=1e9,u1=-1e9; for(let i=0;i<a.length;i+=2){u0=Math.min(u0,a[i]);u1=Math.max(u1,a[i]);} if(u1-u0<4) continue; const p=U.clone().multiplyScalar((u0+u1)/2).addScaledVector(n,w.d+.16); b.push(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI/2,Math.atan2(n.x,n.z),0,'YXZ')).setPosition(p.x,1.75,p.z)); const T=[]; for(let i=0;i<=8;i++){const t=i/8*6.28319;T.push([.36+.12*Math.cos(t),.12*Math.sin(t)]);} b.lathe(0,0,0,T.reverse(),16,O(L.matte,[.07,.07,.07])); b.pop(); b.tube([[p.x,2.48,p.z],[p.x,2.1,p.z]],.02,5,O(L.rust)); } }
    // coils of rope, pallets, litter
    for(const [x,y,z] of [[-34.2,2.76,-42.5],[38.2,2.76,-35],[-57,2.76,10.5],[-10.5,2.76,-46.9],[-59,2.76,-20]]) for(let k=0;k<4;k++){ const T=[],r=.34-k*.035; for(let i=0;i<=16;i++){const t=i/16*6.28319;T.push([x+r*Math.cos(t),y+.04+k*.062,z+r*Math.sin(t)]);} b.tube(T,.032,6,O(L.wood,[.85,.75,.55])); }
    for(const [x,z,r] of [[17.6,-9.7,.1],[-33.6,29.8,.2],[2.6,9.95,0],[26.8,10.0,0],[-26.6,-26.8,.4]]) b.at(x,2.51,z,r,()=>{ for(let i=0;i<7;i++) b.box(-.52+i*.173,.13,0,.12,.022,1.1,O(L.wood,vary([.85,.75,.6]))); for(const s of[-.48,0,.48]){ b.box(0,.07,s,1.16,.09,.09,O(L.wood,[.6,.52,.42])); b.box(0,.012,s,1.16,.02,.1,O(L.wood,[.6,.52,.42])); } });
    const chip=(x,z,s,c,l)=>{ const g=map._floor(x,z); if(!g||g>2.7) return; const p=[],k=rnd(6),n=5; for(let i=0;i<n;i++){ const a=k+i/n*6.283,r=s*rnd(.55,1); p.push(V(x+r*Math.cos(a),g+.002,z-r*Math.sin(a))); } const t=V(x+rnd(-s,s)*.3,g+s*rnd(.35,.8),z+rnd(-s,s)*.3); for(let i=0;i<n;i++) b.poly([p[i],p[(i+1)%n],t],O(l,c)); };
    for(let i=0;i<5200;i++){ let x=rnd(-35,40),z=rnd(-41,74); const m=rnd(); if(m<.5){ const j=v=>Math.round(v/2.54)*2.54+rnd(-.055,.055); rnd()<.5?x=j(x):z=j(z); } else if(m<.75){ let hit=0; for(const [a,c] of [[.5,0],[-.5,0],[0,.5],[0,-.5]]) if(!map._floor(x+a,z+c)) hit=1; if(!hit) continue; } else if(rnd()<.6) continue; chip(x,z,Math.pow(rnd(),2.2)*.036+.007,vary(rnd()<.7?[.74,.7,.63]:[.42,.36,.3],.25),rnd()<.75?L.plaster:L.rust); }
    for(let i=0;i<420;i++){ const x=rnd(-35,40),z=rnd(-34,60),g=map._floor(x,z); if(!g||g>3) continue; const s=rnd(.015,.055); b.at(x,g+s*.3,z,rnd(6),()=>b.box(0,0,0,s*2,s,s*1.4,O(rnd()<.6?L.plaster:L.wood,vary([.7,.66,.6],.3)),'b')); }
  });
}
function backdrop(b){ // out-of-bounds scenery, never needs detail
  const f=(x,z,w,d,h,c)=>b.box(x,h/2+1,z,w,h,d,O(L.plaster,c,{s:14}),'b');
  for(let i=0;i<95;i++){ const a=rnd(-1.45,1.45), r=rnd(380,520), x=Math.sin(a)*r, z=-Math.cos(a)*r-30, h=Math.pow(rnd(),2.6)*62+8; if(Math.abs(a-.45)<.1) continue; f(x,z,rnd(12,30),rnd(12,26),h,[.42,.42,.45]); if(h>50&&rnd()<.5) b.cyl([x,h,z],[x,h+16,z],.7,.2,5,O(L.matte,[.3,.3,.32])); }
  for(let i=0;i<40;i++){ const a=-1.6+i*.08; b.at(Math.sin(a)*450,0,-Math.cos(a)*450-30,-a,()=>b.box(0,1.6,0,44,2.4,150,O(L.matte,[.3,.3,.27],{s:9}),'b')); }
  for(let i=0;i<130;i++){ const s=rnd()<.5; f(s?rnd(58,190):rnd(-190,120),s?rnd(6,150):rnd(98,190),rnd(12,24),rnd(10,20),rnd(7,24),[.5,.49,.46]); }
  // lighthouse on a rock breakwater
  const X=58,Z=-118; for(let i=0;i<46;i++){ const t=i/46; b.at(X-7+rnd(-6,6)+t*34,1.1+rnd(.7),Z+rnd(-4,4),rnd(6),()=>b.cbox(0,0,0,rnd(2,4.4),rnd(1.5,3),rnd(2,4),O(L.quay,vary([.6,.58,.54],.2)),.4)); }
  b.lathe(X,1,Z,[[3.6,0],[3.5,2],[2.7,2.4],[2.1,11],[2.9,11.4],[2.9,11.7],[1.5,11.7]],10,O(L.stone,[.85,.82,.76])); b.lathe(X,1,Z,[[1.35,11.7],[1.35,14]],8,O(L.glass,[1,.8,.5],{e:.8})); b.lathe(X,1,Z,[[1.9,13.9],[1.9,14.1],[.4,15.8],[.12,16.1],[.06,17.8],[0,17.8]],8,O(L.rust,[.7,.5,.45])); for(let i=0;i<10;i++){const t=i*.62832; b.cyl([X+2.8*Math.cos(t),12.7,Z+2.8*Math.sin(t)],[X+2.8*Math.cos(t),13.8,Z+2.8*Math.sin(t)],.05,.05,4,O(L.rust));}
  // land under and behind the town
  const land=O(L.matte,[.36,.34,.31],{s:7}); const q=(x0,z0,x1,z1)=>{ const s=40; for(let x=x0;x<x1;x+=s)for(let z=z0;z<z1;z+=s){ const a=Math.min(x1,x+s),c=Math.min(z1,z+s); b.poly([V(x,1.98,c),V(a,1.98,c),V(a,1.98,z),V(x,1.98,z)],land); } }; q(-240,31.5,240,240); q(-55.6,15.6,35.7,31.5); q(35.7,-9.9,240,31.5); b.box(150,0,-9.95,228,4,.4,O(L.quay),'tb'); b.box(-150,0,31.45,180,4,.4,O(L.quay),'tb');
}
