import * as THREE from 'three';

// Warehouse between the two replacement trucks (midpoint of their map positions).
const B = { x0: 22, x1: 31.5, z0: 44, z1: 60, y0: 2.55, y1: 11.9 };
function target(a: THREE.Vector3,b: THREE.Vector3,c: THREE.Vector3) {
 const e=new THREE.Vector3().subVectors(b,a), f=new THREE.Vector3().subVectors(c,a), n=new THREE.Vector3().crossVectors(e,f), l=n.length();
 if(l<1e-7 || Math.abs(n.y/l)>0.28) return false;
 const x=(a.x+b.x+c.x)/3,y=(a.y+b.y+c.y)/3,z=(a.z+b.z+c.z)/3;
 return x>=B.x0&&x<=B.x1&&z>=B.z0&&z<=B.z1&&y>=B.y0&&y<=B.y1;
}
function masonry(aniso:number) {
 const c=document.createElement('canvas'); c.width=c.height=1024; const x=c.getContext('2d')!, im=x.createImageData(1024,1024), h=(a:number,b:number)=>{const n=Math.sin(a*127.1+b*311.7)*43758.5453;return n-Math.floor(n)};
 for(let y=0;y<1024;y++) for(let xx=0;xx<1024;xx++){
  const n=h(xx*.73,y*.61),m=h(Math.floor(xx/31),Math.floor(y/23)), mortar=y%92<5||((xx+(Math.floor(y/92)%2)*94)%188<4);
  const soot=Math.max(0,h(Math.floor(xx/9)+71,Math.floor(y/11))-.77), damp=Math.max(0,h(Math.floor(xx/17),Math.floor(y/29))-.72);
  let v=133+(m-.5)*38+(n-.5)*24-soot*72-damp*38; if(mortar)v=66+n*25;
  const i=(y*1024+xx)*4; im.data[i]=Math.max(20,Math.min(230,v+5));im.data[i+1]=Math.max(20,Math.min(230,v+3));im.data[i+2]=Math.max(20,Math.min(230,v-3));im.data[i+3]=255;
 }
 x.putImageData(im,0,0);
 for(let k=0;k<230;k++){const px=h(k,1.7)*1024,py=h(k,4.1)*1024,r=1+h(k,7.3)*8;x.fillStyle=k%5?'rgba(30,27,22,.15)':'rgba(220,210,190,.12)';x.beginPath();x.ellipse(px,py,r*1.8,r,h(k,9)*3,0,Math.PI*2);x.fill();}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2.2,1.4);t.anisotropy=Math.min(16,aniso);
 return new THREE.MeshStandardMaterial({map:t,bumpMap:t,bumpScale:.06,color:0xb9b4a8,roughness:.96,metalness:.01,side:THREE.DoubleSide});
}
function chineseSign(aniso:number) {
 const c=document.createElement('canvas');c.width=1024;c.height=256;const x=c.getContext('2d')!;
 x.fillStyle='#641712';x.fillRect(0,0,1024,256);x.fillStyle='#a1261e';x.fillRect(9,9,1006,238);x.strokeStyle='#c9a36c';x.lineWidth=8;x.strokeRect(18,18,988,220);
 x.textAlign='center';x.textBaseline='middle';x.font='bold 142px "Noto Sans CJK SC","Microsoft YaHei",sans-serif';x.fillStyle='#e7d5ad';x.shadowColor='#210b08';x.shadowBlur=5;x.fillText('上海仓库',512,132);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(16,aniso);return new THREE.MeshStandardMaterial({map:t,roughness:.84,metalness:.06});
}
export function stripClassicShanghaiTargetWallTriangles(src:THREE.BufferGeometry,world:THREE.Matrix4):THREE.BufferGeometry {
 const p=src.getAttribute('position'),idx=src.getIndex();if(!p||!idx)return src.clone();
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),keep:number[]=[];
 for(let i=0;i<idx.count;i+=3){a.fromBufferAttribute(p,idx.getX(i)).applyMatrix4(world);b.fromBufferAttribute(p,idx.getX(i+1)).applyMatrix4(world);c.fromBufferAttribute(p,idx.getX(i+2)).applyMatrix4(world);if(!target(a,b,c))keep.push(idx.getX(i),idx.getX(i+1),idx.getX(i+2));}
 const out=src.clone();out.setIndex(keep);return out;
}
export function buildShanghaiTargetWalls(meshes:THREE.Mesh[],aniso:number,shadows:boolean):THREE.Group {
 const root=new THREE.Group();root.name='shanghai_target_warehouse_walls';const ps:number[]=[],ns:number[]=[],uv:number[]=[];
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),e=new THREE.Vector3(),f=new THREE.Vector3(),n=new THREE.Vector3();
 const faces=new Map<string,{area:number,nx:number,nz:number,minX:number,maxX:number,minZ:number,maxZ:number,minY:number,maxY:number}>();
 for(const mesh of meshes){const p=mesh.geometry.getAttribute('position'),idx=mesh.geometry.getIndex();if(!p||!idx)continue;
  for(let i=0;i<idx.count;i+=3){a.fromBufferAttribute(p,idx.getX(i)).applyMatrix4(mesh.matrixWorld);b.fromBufferAttribute(p,idx.getX(i+1)).applyMatrix4(mesh.matrixWorld);c.fromBufferAttribute(p,idx.getX(i+2)).applyMatrix4(mesh.matrixWorld);if(!target(a,b,c))continue;
   e.subVectors(b,a);f.subVectors(c,a);n.crossVectors(e,f);const area=n.length()*.5;n.normalize();if(n.y<0)n.negate();
   for(const v of [a,b,c]){ps.push(v.x,v.y,v.z);ns.push(n.x,n.y,n.z);uv.push((Math.abs(n.x)>Math.abs(n.z)?v.z:v.x)*.34,v.y*.34);}
   const key=Math.abs(n.x)>Math.abs(n.z)?(n.x>0?'xp':'xn'):(n.z>0?'zp':'zn');
   const q=faces.get(key)||{area:0,nx:0,nz:0,minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity,minY:Infinity,maxY:-Infinity};
   q.area+=area;q.nx+=n.x*area;q.nz+=n.z*area;for(const v of [a,b,c]){q.minX=Math.min(q.minX,v.x);q.maxX=Math.max(q.maxX,v.x);q.minZ=Math.min(q.minZ,v.z);q.maxZ=Math.max(q.maxZ,v.z);q.minY=Math.min(q.minY,v.y);q.maxY=Math.max(q.maxY,v.y);}faces.set(key,q);
  }
 }
 if(ps.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(ns,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));const m=new THREE.Mesh(g,masonry(aniso));m.name='warehouse_rebuilt_masonry';m.castShadow=shadows;m.receiveShadow=true;root.add(m);}
 const face=[...faces.values()].sort((a,b)=>b.area-a.area)[0];
 if(face){const n=new THREE.Vector3(face.nx,0,face.nz).normalize(),wide=Math.abs(n.x)>.5?face.maxZ-face.minZ:face.maxX-face.minX,w=Math.min(3.8,Math.max(2.5,wide*.48)),y=Math.min(face.maxY-.9,Math.max(face.minY+1.8,8));
  const pos=new THREE.Vector3((face.minX+face.maxX)/2,y,(face.minZ+face.maxZ)/2).addScaledVector(n,.11);const board=new THREE.Mesh(new THREE.BoxGeometry(w,.92,.14),chineseSign(aniso));board.name='warehouse_chinese_red_sign';board.position.copy(pos);board.rotation.y=Math.atan2(n.x,n.z);board.castShadow=true;root.add(board);}
 return root;
}