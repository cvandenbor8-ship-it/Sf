// Sound: recorded one-shots from one file, placed in 3D, sent through a street or room echo.
export function makeAudio(surface){
  let C,out,duck,wet,rooms,amb,ambF,bank,idx,off=0,live=0,on=false,inside=0,loops={},loading=null,own=0; const last={};
  const R=Math.random;
  const ir=(L,d,cut,ech)=>{ const n=Math.floor(C.sampleRate*L),b=C.createBuffer(2,n,C.sampleRate); for(let c=0;c<2;c++){ const x=b.getChannelData(c); let y=0; for(let i=0;i<n;i++){ const t=i/C.sampleRate,k=Math.min(1,cut*(1-.75*t/L)); y+=((R()*2-1)-y)*k; x[i]=y*Math.exp(-t/d)*(t<ech[0][0]*.6?.12:1); } for(const [t,g] of ech){ const a=Math.floor((t+(c?.009:0)*R())*C.sampleRate); for(let i=0;i<C.sampleRate*.012&&a+i<n;i++) x[a+i]+=(R()*2-1)*g*Math.exp(-i/(C.sampleRate*.004)); } } return b; };
  async function init(){
    C=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'}); out=C.createGain(); out.gain.value=0; const comp=C.createDynamicsCompressor(); comp.threshold.value=-14; comp.ratio.value=5; comp.attack.value=.002; comp.release.value=.16; comp.knee.value=8; out.connect(comp).connect(C.destination);
    wet=C.createGain(); wet.gain.value=1; rooms=[[1.9,.42,.34,[[.07,.5],[.13,.4],[.24,.26],[.41,.15]],.55],[.75,.17,.6,[[.008,.5],[.019,.42],[.031,.3]],.75]].map(([L,d,c,e,g],i)=>{ const v=C.createConvolver(),a=C.createGain(); v.buffer=ir(L,d,c,e); a.gain.value=i?0:g; a.k=g; wet.connect(v).connect(a).connect(out); return a; });
    amb=C.createGain(); ambF=C.createBiquadFilter(); ambF.type='lowpass'; ambF.frequency.value=16000; duck=C.createGain(); amb.connect(ambF).connect(duck).connect(out);
    const [m,j]=await Promise.all([fetch('snd.mp3').then(r=>r.arrayBuffer()),fetch('snd.json').then(r=>r.json())]); bank=await new Promise((r,x)=>{ const p=C.decodeAudioData(m,r,x); p?.catch?.(x); }); idx=j;
    // the file starts with a click at 0.1 s: browsers trim MP3 padding differently, so measure it
    const d=bank.getChannelData(0); let b=0,v=0; for(let i=0;i<bank.sampleRate*.26;i++) if(Math.abs(d[i])>v){v=Math.abs(d[i]);b=i;} off=b/bank.sampleRate-.1; if(Math.abs(off)>.1) off=0;
    for(const k of['sea','wind','rain']){ const [a,l]=idx[k][0],s=C.createBufferSource(),g=C.createGain(); s.buffer=bank; s.loop=true; s.loopStart=a+off; s.loopEnd=a+off+l; g.gain.value=0; s.connect(g).connect(amb); s.start(0,a+off+R()*l*.8); loops[k]=g; }
  }
  // o: g gain, r pitch, p {x,y,z} place in the world, w echo amount, lp low-pass, ref loudness distance
  function play(n,o={}){ if(!on||!bank||!idx[n]||live>(o.pri?40:26)) return; const v=idx[n]; let i=Math.floor(R()*v.length); if(v.length>1&&i===last[n]) i=(i+1)%v.length; last[n]=i; const [a,l]=v[i],t=C.currentTime+(o.t||0),s=C.createBufferSource(),g=C.createGain(); s.buffer=bank; s.playbackRate.value=(o.r||1)*(1+(R()-.5)*.05); g.gain.value=(o.g??1)*(.93+R()*.14); let e=s; 
    if(o.lp&&o.lp<15000){ const f=C.createBiquadFilter(); f.type='lowpass'; f.frequency.value=o.lp; f.Q.value=.3; e.connect(f); e=f; } e.connect(g); e=g; if(o.p){ const p=C.createPanner(); p.panningModel='equalpower'; p.distanceModel='inverse'; p.refDistance=o.ref||4; p.rolloffFactor=o.roll||1; if(p.positionX){ p.positionX.value=o.p.x;p.positionY.value=o.p.y;p.positionZ.value=o.p.z; } else p.setPosition(o.p.x,o.p.y,o.p.z); e.connect(p); e=p; } e.connect(out); if(o.w){ const w=C.createGain(); w.gain.value=o.w; e.connect(w).connect(wet); } live++; s.onended=()=>{ live--; g.disconnect(); e.disconnect(); }; s.start(t,Math.max(0,a+off),l); }
  const A={ play, get on(){return on;}, inside:()=>inside,
    set(v){ on=v; if(v&&!C) loading=init().catch(e=>{ console.warn('Sound could not load',e.message); }); if(!C) return; if(v) C.resume(); out?.gain.setTargetAtTime(v?.95:0,C.currentTime,.08); },
    pause(v){ if(C&&on) v?C.suspend():C.resume(); },
    // someone else's gun: the farther away, the duller and later it arrives
    far(n,p,d,see,o={}){ play(n,{p,g:o.g??1,r:o.r,ref:9,roll:1.15,t:Math.min(.4,d/340),lp:Math.max(500,17000*Math.exp(-d/34)*(see?1:.42)),w:.35+Math.min(.65,d/50)}); },
    shot(n,r){ own=1; play(n,{g:.92,r,w:inside?.5:.42,pri:1}); },
    step(x,y,z,k,wetness,me){ const s=surface(x,y,z),p=me?null:{x,y,z},g=(me?.62:1.05)*k,r=.94+R()*.12,w=s.in?.3:.07; const n=s.kind==='wood'?'stepW':s.kind==='soft'?'stepI':wetness>.5&&!s.in?'stepS':'stepC'; play(n,{g,r,p,w,ref:2.2,roll:1.5}); if(s.kind==='metal') play('hitM',{g:.07*k,r:.6,p,w,ref:2.2}); },
    hit(kind,p){ play(kind==='metal'?'hitM':kind==='wood'?'hitW':'hitC',{p,g:.75,ref:3,w:.2,r:.9+R()*.25}); },
    tick(cam,T,wetness,dt){ if(!on||!bank) return; const l=C.listener,e=cam.matrixWorld.elements,t=C.currentTime; if(l.positionX){ l.positionX.value=e[12];l.positionY.value=e[13];l.positionZ.value=e[14]; l.forwardX.value=-e[8];l.forwardY.value=-e[9];l.forwardZ.value=-e[10]; l.upX.value=e[4];l.upY.value=e[5];l.upZ.value=e[6]; } else { l.setPosition(e[12],e[13],e[14]); l.setOrientation(-e[8],-e[9],-e[10],e[4],e[5],e[6]); }
      own=Math.max(0,own-dt*1.6); duck.gain.setTargetAtTime(1-own*.6,t,.04); A.n=(A.n||0)-dt; if(A.n>0) return; A.n=.35; inside=surface(e[12],e[13]-1.6,e[14]).in?1:0; rooms[0].gain.setTargetAtTime(inside?.12:rooms[0].k,t,.25); rooms[1].gain.setTargetAtTime(inside?rooms[1].k:.05,t,.25); ambF.frequency.setTargetAtTime(inside?750:16000,t,.3);
      const sea=Math.max(0,Math.min(1,1.15-Math.max(0,e[14]+20)/70)); loops.sea.gain.setTargetAtTime(.1+.34*sea,t,.6); loops.wind.gain.setTargetAtTime(T.night?.2:.13,t,.6); loops.rain.gain.setTargetAtTime(T.rain?.55:0,t,.4);
      if(!T.night&&R()<.018) play('gull',{p:{x:e[12]+(R()-.5)*70,y:22,z:e[14]-30-R()*30},g:.9,ref:16,w:.4}); if(T.rain&&R()<.008) play('thunder',{g:.5,r:.8+R()*.3,lp:900}); } };
  return A; }
