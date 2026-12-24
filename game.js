import * as THREE from 'three';
import{World,V,lerp,clamp,damp,rnd}from'./world.js';
import{Arms,ease,T_OP,T_EJ,T_IN,T_CL}from'./hands.js';import{Things}from'./things.js';
import{STYLE}from'./style.js';import{makePost}from'./post.js';import{loadAudio,initAudio,setZone,snd}from'./audio.js';
const $=i=>document.getElementById(i),FOV=86,GUNFOV=50;
const renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance',stencil:false,depth:false});
renderer.toneMapping=THREE.NoToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.info.autoReset=false;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(FOV,1,.04,1700);camera.rotation.order='YXZ';scene.add(camera);
const post=makePost(renderer),gl=renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info'),GPU=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'unknown';

// ---------- quality ----------
const Q={low:{ms:2,h:720,sh:512,sun:2048,fps:30,an:4},high:{ms:4,h:1440,sh:1024,sun:4096,fps:60,an:16}};
let q=/Intel|Iris|UHD|Radeon\(TM\) Graphics|Radeon Graphics|Radeon \d+M|Adreno|Mali|SwiftShader/i.test(GPU)?'low':'high',scale=1;
try{q=localStorage.getItem('q')||q}catch{}
function resize(){const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio,2),oh=Math.min(h*d,q==='low'?1080:2160),ow=Math.round(oh*w/h);renderer.setPixelRatio(1);renderer.setSize(ow,oh,false);
  const rh=Math.round(Math.min(oh,Q[q].h)*scale);post.size(Math.max(2,Math.round(rh*w/h)),Math.max(2,rh),Q[q].ms);camera.aspect=w/h;post.u.asp.value=w/h;if(W.px)W.px.value=rh}
addEventListener('resize',()=>resize());
function setQ(n){q=n;scale=1;try{localStorage.setItem('q',n)}catch{};document.querySelectorAll('[data-q]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.q===n));for(const[l,s]of[[spot,Q[n].sh],[W.sunL,Q[n].sun]])if(l){l.shadow.mapSize.setScalar(s);l.shadow.map?.dispose();l.shadow.map=null;l.shadow.needsUpdate=true}resize()}

const W=new World(renderer,scene,Q[q].an);let TH,arms;

// ---------- lights that move ----------
const spot=new THREE.SpotLight(0xdcefff,0,26,.50,.9,1.5);spot.castShadow=true;spot.shadow.camera.near=.25;spot.shadow.camera.far=20;spot.shadow.bias=-.0006;spot.shadow.normalBias=.02;spot.shadow.radius=2.5;scene.add(spot,spot.target);
const flash=new THREE.PointLight(0xffb060,0,13,1.8),lampL=new THREE.PointLight(0xffb870,0,7,1.7);scene.add(flash,lampL);

// ---------- effects ----------
function canvasTex(n,f){const c=document.createElement('canvas');c.width=c.height=n;f(c.getContext('2d'),n);return new THREE.CanvasTexture(c)}
// four kinds of bullet mark in one strip: crater, splintered wood, dented metal, cracked glass
const markTex=canvasTex(512,(x,N)=>{const im=x.createImageData(N,N),d=im.data,H=N/2,hash=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5;return s-Math.floor(s)};const ln=Array.from({length:3},()=>Array.from({length:11},()=>rnd(.72,1.3))),rays=Array.from({length:17},(_,i)=>[(i+rnd(-.3,.3))/17*6.2832,rnd(.35,1)]);
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){const k=(i<H?0:2)+(j<H?0:1),X=(j%H-H/2+.5)/(H/2),Y=(i%H-H/2+.5)/(H/2),th=Math.atan2(Y,X),n=hash(i,j);let v=1,a=1;const w=l=>{const u=(th/6.2832+1)%1*11,p=u|0,f=u-p;return lerp(l[p],l[(p+1)%11],f*f*(3-2*f))};
    if(k===0){const r=Math.hypot(X,Y)/w(ln[0]);v=r<.12?.04:r<.34?.40+.34*(r-.12)/.22+(Y<0?-.17:.2)*(1-(r-.12)/.22)+(n-.5)*.2:r<.72?.74+.26*(r-.34)/.38+(n-.5)*.10*(1-(r-.34)/.38):1}
    else if(k===1){const r=Math.hypot(X*.42,Y*1.5)/w(ln[1]);const g=hash(Math.floor(Y*34),7);v=Math.hypot(X,Y)<.15?.03:r<.17?.22+g*.32:r<.36?lerp(.5+g*.42,1,(r-.17)/.19):1;if(Math.abs(X)<.8&&g>.86&&Math.abs(Y)<.16)v=Math.min(v,.45+.6*Math.abs(X))}
    else if(k===2){const r=Math.hypot(X,Y)/w(ln[2]);v=r<.16?.05:r<.23?.9:r<.42?.5+.42*(r-.23)/.19+(Y<0?-.14:.10):r<.6?.92+.08*(r-.42)/.18:1}
    else{const r=Math.hypot(X,Y);let c=0;for(const[t,l]of rays){let e=Math.abs(((th-t+9.4248)%6.2832)-3.1416+Math.sin(r*14+t*5)*.05);e*=r*60;if(r<l*.95)c=Math.max(c,(1-clamp(e/1.1,0,1))*(1-r/l*.6))}for(const q of[.24,.42])c=Math.max(c,(1-clamp(Math.abs(r-q*(1+.12*Math.sin(th*5)))*70,0,1))*.55*(hash(Math.floor(th*4),q)>.4?1:0));v=r<.055?.05:1;a=r<.055?1:r<.16?Math.max(.55-n*.2,c):c}
    const z=clamp(v,0,1)*255,o=(i*N+j)*4;d[o]=d[o+1]=d[o+2]=z;d[o+3]=k===3?a*255:255}x.putImageData(im,0,0)});
const quad=k=>{const g=new THREE.PlaneGeometry(1,1),u=g.attributes.uv;for(let i=0;i<4;i++)u.setXY(i,(k%2+u.getX(i)*.984+.008)/2,((k<2?1:0)+u.getY(i)*.984+.008)/2);return g};
const DEC=140,mulM=()=>new THREE.MeshBasicMaterial({map:markTex,blending:THREE.MultiplyBlending,premultipliedAlpha:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),markG=[0,1,2,3].map(quad),markM=mulM(),crackM=new THREE.MeshBasicMaterial({map:markTex,transparent:true,depthWrite:false,side:THREE.DoubleSide,color:0xcfd8d8,polygonOffset:true,polygonOffsetFactor:-3});
const decals=[0,1,2].map(k=>{const m=new THREE.InstancedMesh(markG[k],markM,DEC);m.frustumCulled=false;m.count=0;m.n=0;m.renderOrder=2;scene.add(m);return m}),stuck=[];
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_z=V(0,0,1),_h=new THREE.Quaternion(),_1=V(1,1,1);
function decal(k,p,n,s,obj){_q.setFromUnitVectors(_z,n);if(k!==1)_q.multiply(_h.setFromAxisAngle(_z,rnd(0,6.28)));
  if(obj){const m=new THREE.Mesh(markG[k],k===3?crackM:markM);m.position.copy(p).addScaledVector(n,.002);m.quaternion.copy(_q);m.scale.setScalar(s);m.renderOrder=2;m.raycast=()=>{};m.updateMatrix();const root=obj;root.updateWorldMatrix(true,false);m.applyMatrix4(_m.copy(root.matrixWorld).invert());root.add(m);stuck.push(m);if(stuck.length>90)stuck.shift().removeFromParent();return}
  const d=decals[k];_m.compose(p.clone().addScaledVector(n,.003),_q,V(s,s,s));d.setMatrixAt(d.n++%DEC,_m);d.count=Math.min(d.n,DEC);d.instanceMatrix.needsUpdate=true}
const soft=canvasTex(64,x=>{for(let i=0;i<26;i++){const r=rnd(8,20),X=32+rnd(-11,11),Y=32+rnd(-11,11),g=x.createRadialGradient(X,Y,0,X,Y,r);g.addColorStop(0,'rgba(255,255,255,.13)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)}});
const star=canvasTex(128,x=>{const g0=x.createRadialGradient(64,64,0,64,64,60);g0.addColorStop(0,'rgba(255,238,200,1)');g0.addColorStop(.12,'rgba(255,205,130,.6)');g0.addColorStop(.34,'rgba(255,130,50,.10)');g0.addColorStop(.6,'rgba(255,110,40,.02)');g0.addColorStop(1,'rgba(255,80,10,0)');x.fillStyle=g0;x.fillRect(0,0,128,128);x.filter='blur(3px)';x.translate(64,64);for(let i=0;i<7;i++){x.rotate(rnd(.6,1.2));const L=rnd(18,46),g=x.createLinearGradient(0,0,L,0);g.addColorStop(0,'rgba(255,220,160,.6)');g.addColorStop(.5,'rgba(255,150,60,.28)');g.addColorStop(1,'rgba(255,90,20,0)');x.fillStyle=g;x.beginPath();x.moveTo(0,-7);x.quadraticCurveTo(L*.5,-8,L,0);x.quadraticCurveTo(L*.5,8,0,7);x.fill()}});
const puffs=Array.from({length:60},()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:soft,transparent:true,depthWrite:false,opacity:0}));s.visible=false;s.v=V();s.renderOrder=4;scene.add(s);return s});let pn=0;
function puff(p,v,size,life,op,c){const s=puffs[pn++%puffs.length];s.visible=true;s.position.copy(p);s.v.copy(v);s.t=0;s.life=life;s.size=size;s.op=op;Array.isArray(c)?s.material.color.setRGB(...c):s.material.color.setRGB(c,c*.95,c*.88);s.material.rotation=rnd(0,6);s.scale.setScalar(size*.3)}
// small debris with simple bouncing, one instanced mesh per kind
const bits=[];function mkBits(geo,mat,n,o={}){const im=new THREE.InstancedMesh(geo,mat,n);im.frustumCulled=false;im.b=Array.from({length:n},()=>({p:V(0,-9,0),v:V(),r:new THREE.Euler(),w:V(),s:V(1,1,1),on:false,n:0,f:0}));for(let i=0;i<n;i++){im.setMatrixAt(i,_m.makeTranslation(0,-9,0));if(o.col)im.setColorAt(i,new THREE.Color(1,1,1))}im.k=0;Object.assign(im,o);im.live=0;scene.add(im);bits.push(im);return im}
let chip,brass,shard,sliver,sheet;const _c=new THREE.Color();
function makeBits(){const g=W.dynMat({color:0xffffff,roughness:1}),gt=new THREE.BufferGeometry();gt.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.4,0,.5,-.3,0,.05,.6,0],3));gt.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1],3));
  chip=mkBits(new THREE.TetrahedronGeometry(1),g,150,{col:1,r:.4});sliver=mkBits(new THREE.BoxGeometry(1,.12,.07),W.dynMat({map:W.T.walnut_c,roughness:.9,color:new THREE.Color(1.1,1,.95)}),90,{r:.05});
  sheet=mkBits(new THREE.PlaneGeometry(.21,.29),W.dynMat({map:W.T.art,side:THREE.DoubleSide,roughness:.9}),60,{r:.1,air:1});{const A=W.data.art.paper1,u=sheet.geometry.attributes.uv;for(let i=0;i<4;i++)u.setXY(i,A[0]+A[2]*u.getX(i),A[1]+A[3]*(1-u.getY(i)))}
  brass=mkBits(new THREE.LatheGeometry([[0,0],[.0058,0],[.0058,.0013],[.0050,.0017],[.0049,.0022],[.0049,.031],[.0043,.031],[.0043,.004],[0,.004]].map(p=>new THREE.Vector2(p[0],p[1]-.0155)),12),W.dynMat({color:0xc9964a,metalness:1,roughness:.26,side:THREE.DoubleSide}),40,{r:1,snd:1});
  shard=mkBits(gt,W.dynMat({color:0xbfcfcd,transparent:true,opacity:.42,roughness:.06,side:THREE.DoubleSide,depthWrite:false},{key:'gl'}),220,{r:.03,glass:1})}
// loose sheets lying about: at rest until something stirs them
let paper;function makePaper(){const A=W.data.art,L=W.data.sheets,a0=A.paper0,g=new THREE.PlaneGeometry(.21,.29),u=g.attributes.uv,n=L.length,til=new Float32Array(n*2);for(let i=0;i<4;i++)u.setXY(i,a0[0]+a0[2]*u.getX(i),a0[1]+a0[3]*(1-u.getY(i)));L.forEach((s,i)=>{const a=A['paper'+s[4]];til[i*2]=a[0]-a0[0];til[i*2+1]=a[1]-a0[1]});g.setAttribute('til',new THREE.InstancedBufferAttribute(til,2));
  paper=mkBits(g,W.dynMat({map:W.T.art,side:THREE.DoubleSide,roughness:.9},{key:'pap',proj:s=>{s.vertexShader='attribute vec2 til;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv+=til;')}}),n,{r:.1,air:1,paper:1});L.forEach((s,i)=>{const b=paper.b[i];b.p.set(s[0],s[2]+.003,-s[1]);b.r.set(-Math.PI/2,0,s[3]);b.y0=s[2];_m.compose(b.p,_h.setFromEuler(b.r),b.s);paper.setMatrixAt(i,_m)});paper.instanceMatrix.needsUpdate=true}
function stir(p,rad,v,up,k=1){let n=0;for(const b of paper.b){if(b.on||Math.abs(b.p.y-p.y)>.7)continue;const dx=b.p.x-p.x,dz=b.p.z-p.z,d=Math.hypot(dx,dz);if(d>rad||Math.random()>k)continue;const f=1-d/rad;b.on=true;b.n=0;b.f=null;b.v.set(v.x*f+dx/(d+.05)*up*.8*f+rnd(-.15,.15),up*rnd(.5,1)*(.3+f),v.z*f+dz/(d+.05)*up*.8*f+rnd(-.15,.15));b.w.set(rnd(-3,3),rnd(-3,3),rnd(-4,4)).multiplyScalar(Math.min(1.6,up));n++}return n}
function throwBit(im,p,v,s=1,c){const i=im.k++%im.b.length,b=im.b[i];b.p.copy(p);b.v.copy(v);b.w.set(rnd(-24,24),rnd(-24,24),rnd(-24,24));b.r.set(rnd(0,6),rnd(0,6),rnd(0,6));b.on=true;b.n=0;b.f=null;typeof s==='number'?b.s.setScalar(s):b.s.copy(s);if(c&&im.col){im.setColorAt(i,_c.setRGB(...c));im.instanceColor.needsUpdate=true}return b}
const sparkN=70,spG=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(sparkN*6),3)),spL=new THREE.LineSegments(spG,new THREE.LineBasicMaterial({color:new THREE.Color(30,15,5),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));spL.frustumCulled=false;scene.add(spL);const sp=Array.from({length:sparkN},()=>({t:0,p:V(),v:V()}));let spn=0;
const pours=[];
function tickFx(dt){for(const im of bits){let any=false;im.b.forEach((b,i)=>{if(!b.on)return;any=true;b.v.y-=(im.air?2.6:9.81)*dt;if(im.air)b.v.multiplyScalar(Math.exp(-2.2*dt));b.p.addScaledVector(b.v,dt);b.r.x+=b.w.x*dt;b.r.y+=b.w.y*dt;b.r.z+=b.w.z*dt;if(b.v.y<0&&(b.f===null||b.t!==(b.p.x*4|0)+(b.p.z*4|0)*99)){b.f=W.ground(b.p.x,b.p.z,b.p.y+.1,.06);b.t=(b.p.x*4|0)+(b.p.z*4|0)*99}if(b.v.y<0&&b.p.y<b.f+b.s.y*im.r*.01+.004){b.p.y=b.f+.004+b.s.y*im.r*.01;if(im.snd&&b.n<1)snd.play('casing',{p:b.p,vol:.5*clamp(-b.v.y/3,.3,1),rate:rnd(.95,1.05)});if(im.glass&&b.n<1&&Math.random()<.12)snd.play('knock_glass',{p:b.p,vol:.10,rate:rnd(1.3,1.9)});b.v.y*=-.32;b.v.x*=.5;b.v.z*=.5;b.w.multiplyScalar(.45);b.n++;if(b.n>(im.paper?1:4)){b.on=false;if(im===brass){b.r.set(Math.PI/2,rnd(0,6),0);b.p.y=b.f+.005}else if(im===shard){b.r.set(-Math.PI/2+rnd(-.1,.1),0,rnd(0,6))}else if(im===sheet||im===paper){b.r.set(-Math.PI/2,0,rnd(0,6));b.p.y=b.f+.004+(i%97)*.00006}else if(im===sliver)b.r.set(0,rnd(0,6),0)}}_m.compose(b.p,_h.setFromEuler(b.r),b.s);im.setMatrixAt(i,_m)});if(any)im.instanceMatrix.needsUpdate=true}
  for(const s of puffs)if(s.visible){s.t+=dt;const k=s.t/s.life;if(k>=1){s.visible=false;continue}s.position.addScaledVector(s.v,dt);s.v.multiplyScalar(Math.exp(-3*dt));s.v.y-=(s.g||0)*dt;s.scale.setScalar(s.size*(.35+1.5*Math.sqrt(k)));s.material.opacity=s.op*(1-k)*(1-k)}
  const a=spG.attributes.position.array;let sa=false;sp.forEach((s,i)=>{if(s.t>0){s.t-=dt;s.v.y-=9*dt;s.p.addScaledVector(s.v,dt);sa=true}const l=s.t>0?.016:0,o=i*6;a[o]=s.p.x;a[o+1]=s.p.y;a[o+2]=s.p.z;a[o+3]=s.p.x-s.v.x*l;a[o+4]=s.p.y-s.v.y*l;a[o+5]=s.p.z-s.v.z*l});spL.visible=sa;if(sa)spG.attributes.position.needsUpdate=true;
  let pv=0,pp=null;for(let i=pours.length-1;i>=0;i--){const p=pours[i];p.t-=dt;if(p.t<0){pours.splice(i,1);continue}const l=clamp(W.volL(p.p),.04,1.5);if(Math.random()<dt*60)throwBit(chip,p.p,p.n.clone().multiplyScalar(rnd(.25,.5)).add(V(rnd(-.05,.05),0,rnd(-.05,.05))),.0035,[.62,.5,.34]);if(p.t*0+Math.random()<dt*9)puff(p.p,p.n.clone().multiplyScalar(.2).add(V(0,-.5,0)),.10,.7,.25,[l*.6,l*.5,l*.36]);const v=.5*Math.min(1,p.t);if(v>pv){pv=v;pp=p.p}}
  flash.intensity=damp(flash.intensity,0,34,dt);boomL=damp(boomL,0,9,dt);post.u.white.value=boomL>.02?boomL*.5:0}
let boomL=0,shake=0;
const DUST={wall:[.80,.80,.78],conc:[.62,.60,.57],stone:[.30,.31,.33],desk:[.10,.09,.085],wood:[.30,.20,.13],carpet:[.16,.17,.19],cloth:[.12,.12,.13],glass:[.8,.85,.86],metal:[.20,.20,.21],paper:[.72,.70,.64],plastic:[.10,.10,.11],ceil:[.78,.78,.76]},MATK={metal:'metal',steel:'metal',fix:'metal',led:'metal',rubber:'conc',stone:'stone',conc:'conc',desk:'desk',walnut:'wood',plastic:'plastic',art:'wall',arte:'plastic',carpet:'carpet',pebble:'carpet',dcarp:'carpet',tick:'metal',wall:'wall',ceil:'ceil'};
const fx={
  impact(h,dir,name){const n=h.face.normal.clone().transformDirection(h.object.matrixWorld);if(n.dot(dir)>0)n.negate();const p=h.point.clone(),k=name||MATK[h.object.kind]||'conc',l=clamp((W.volL(p.clone().addScaledVector(n,.15)))*1.7,.03,2.2),D=DUST[k]||DUST.conc,c=D.map(v=>v*l),dyn=h.object.thing?h.object:null,rn=(a,b)=>n.clone().multiplyScalar(rnd(a,b)).add(V(rnd(-1,1),rnd(-.4,1),rnd(-1,1))),pt=p.clone().addScaledVector(n,.02);
    snd.play({wall:'hit_wall',ceil:'hit_wall',conc:'hit_conc',stone:'hit_conc',desk:'hit_wood',wood:'hit_wood',metal:'hit_rust',carpet:'hit_carpet',cloth:'hit_cloth',glass:'hit_glass',paper:'hit_paper',plastic:'hit_plastic'}[k]||'hit_conc',{p,vol:1,rate:rnd(.95,1.06)});
    const soft=k==='carpet'||k==='cloth',wd=k==='wood'||k==='desk';if(k!=='glass')decal(wd||soft||k==='paper'?1:k==='metal'||k==='plastic'?2:0,p,n,(wd?.06:k==='metal'?.045:k==='plastic'?.036:soft?.035:k==='paper'?.045:.09)*rnd(.85,1.25),dyn);
    if(wd){for(let i=0;i<9;i++)throwBit(sliver,pt,rn(.6,2.6),V(rnd(.01,.04),rnd(.03,.09),rnd(.05,.12)));puff(pt,n.clone().multiplyScalar(1),.22,1.2,.4,c)}
    else if(k==='plastic'){for(let i=0;i<7;i++)throwBit(chip,pt,rn(.6,3),rnd(.002,.007),D.map(v=>v*rnd(.7,1.4)));puff(pt,n.clone(),.10,.6,.25,c)}
    else if(soft){for(let i=0;i<5;i++)throwBit(chip,pt,rn(.4,1.6),rnd(.002,.004),D);puff(pt,n.clone().multiplyScalar(1.2),.24,1.1,.4,c)}
    else if(k==='metal'){fx.sparks(pt,dir,n);if(Math.random()<.65)snd.play('ricochet',{p,vol:.5,rate:rnd(.8,1.25)});puff(pt,n.clone().multiplyScalar(1.2),.14,.6,.3,c)}
    else if(k==='glass'){for(let i=0;i<5;i++)throwBit(shard,pt,rn(.5,2),rnd(.006,.02))}
    else if(k==='paper')puff(pt,n.clone().multiplyScalar(1),.16,.8,.35,c);
    else{for(let i=0;i<13;i++)throwBit(chip,pt,rn(.6,3.2),rnd(.003,.013),D.map(v=>v*rnd(.7,1)));puff(pt.clone().addScaledVector(n,.03),n.clone().multiplyScalar(rnd(.8,1.5)),.55,1.9,.5,c);puff(pt,n.clone().multiplyScalar(2.8),.24,.5,.65,c);puff(pt,V(0,-.4,0),.35,2.4,.22,c)}},
  sparks(p,dir,n=V(0,1,0)){const r=dir.clone().reflect(n);for(let i=0;i<14;i++){const s=sp[spn++%sparkN];s.t=rnd(.08,.34);s.p.copy(p);s.v.copy(r).multiplyScalar(rnd(2,7)).add(V(rnd(-2,2),rnd(-1,2.6),rnd(-2,2)))}},
  paper(p,dir,n){for(let i=0;i<n;i++){const b=throwBit(sheet,p.clone().add(V(rnd(-.15,.15),rnd(-.1,.15),rnd(-.12,.12))),dir.clone().multiplyScalar(rnd(.2,2)).add(V(rnd(-1.6,1.6),rnd(.8,3.2),rnd(-1.6,1.6))),1);b.w.multiplyScalar(.35)}},
  fog(p,d){const l=clamp(W.volL(p)*2,.05,1.6);puff(p.clone().addScaledVector(d,.2),d.clone().multiplyScalar(rnd(2,4)).add(V(rnd(-.5,.5),rnd(-.2,.5),rnd(-.5,.5))),rnd(.6,1.3),rnd(1.5,3.2),.4,l)},
  wet(p,dir){const l=clamp(W.volL(p)*1.6,.05,1.2);for(let i=0;i<14;i++)throwBit(chip,p,dir.clone().multiplyScalar(rnd(-.4,2)).add(V(rnd(-1.4,1.4),rnd(.2,2.2),rnd(-1.4,1.4))),rnd(.002,.005),[.5,.55,.58]);puff(p,V(0,.6,0),.25,.7,.35,l)},
  smoke(p,s){const l=clamp(W.volL(p)*1.5,.05,1.4);puff(p,V(rnd(-.1,.1),.4,rnd(-.1,.1)),s*4,.9,.3,l*.7)},
  splinters(p,dir,n){const l=clamp(W.volL(p)*1.6,.05,1.6);for(let i=0;i<n;i++)throwBit(sliver,p.clone().add(V(rnd(-.12,.12),rnd(-.1,.1),rnd(-.12,.12))),dir.clone().multiplyScalar(rnd(.5,3)).add(V(rnd(-1.6,1.6),rnd(-.2,2.2),rnd(-1.6,1.6))),V(rnd(.03,.12),rnd(.04,.12),rnd(.08,.2)));puff(p,dir.clone().multiplyScalar(.8),.6,1.8,.4,[l*.46,l*.36,l*.26])},
  shards(p,dir,n,k,kind){for(let i=0;i<n;i++)throwBit(kind===1?chip:shard,p.clone().add(V(rnd(-.03,.03),rnd(-.09,.09),rnd(-.03,.03))),dir.clone().multiplyScalar(rnd(.2,2.6)*k).add(V(rnd(-1.4,1.4),rnd(0,2.2),rnd(-1.4,1.4)).multiplyScalar(k)),kind===1?rnd(.008,.022):rnd(.015,.045),[.72,.6,.5])},
  crack(t,p){decal(3,p,t.n,.30,t.o);for(let i=0;i<4;i++)throwBit(shard,p,V(rnd(-1,1),rnd(-.2,1),rnd(-1,1)),rnd(.006,.016))},
  pane(t,dir){const[w,h]=t.s,u=t.n.x>.5?V(0,0,1):V(1,0,0),N_=clamp(w*h*75,14,60)|0;for(let i=0;i<N_;i++){const p=t.p.clone().addScaledVector(u,rnd(-.5,.5)*w).add(V(0,rnd(-.5,.5)*h,0));throwBit(shard,p,dir.clone().multiplyScalar(rnd(.1,1.7)).add(V(rnd(-.4,.4),rnd(-.6,.5),rnd(-.4,.4))),rnd(.02,.10))}},
  blast(p){stir(p,7,V(0,0,0),4.5);const d=p.distanceTo(camera.position);snd.boom(p);flash.position.copy(p).add(V(0,.3,0));flash.intensity=420;boomL=clamp(2.2/(1+d*d*.12),0,1.6);shake=clamp(5/(1+d*.7),0,1.6);const l=clamp(W.volL(p)*1.4,.1,1.4);for(let i=0;i<16;i++)puff(p.clone().add(V(rnd(-.3,.3),rnd(0,.4),rnd(-.3,.3))),V(rnd(-3.4,3.4),rnd(.3,3.4),rnd(-3.4,3.4)),rnd(.9,2.1),rnd(1.8,4.2),.55,l*rnd(.35,.8));for(let i=0;i<60;i++)throwBit(chip,p.clone().add(V(0,.08,0)),V(rnd(-6,6),rnd(1,7),rnd(-6,6)),rnd(.004,.018),[.5,.45,.4]);for(let i=0;i<sparkN;i++){const s=sp[spn++%sparkN];s.t=rnd(.15,.5);s.p.copy(p);s.v.set(rnd(-9,9),rnd(0,9),rnd(-9,9))}
    const h=W.cast(p.clone().add(V(0,.3,0)),V(0,-1,0),1);if(h)decal(0,h.point,V(0,1,0),1.9);for(let i=0;i<5;i++)snd.play('knock_plastic',{p,vol:.35,at:.25+i*.12,rate:rnd(.7,1)});P.ap+=.03*shake}};

// ---------- player ----------
const START=[21.35,-1.75,.62,-.05,0];
const P={p:V(START[0],0,START[1]),v:V(),ay:START[2],ap:START[3],cy:START[2],cp:START[3],h:1.5,lean:0,bob:0,sp:0,ads:0,roll:0,crouch:false,speed:0,breath:1,air:false,zone:'',hp:100};let servoT=0;
const keys={},R={z:0,vz:0,x:0,vx:0,y:0,vy:0,r:0,vr:0,kick:0};let trig=false,aim=false,ammo=6,cool=0,rel=0,lamp=false,playing=false,bench=null,tm=0,insp=0,wristT=0,ready=0,draw=0,look=null,eDown=0,ePick=false,smokeT=0;const MAG=6,RT=2.72,CYC=.27;let ejN=0;
const snapCam=()=>{P.cy=P.ay;P.cp=P.ap;P.p.y=W.ground(P.p.x,P.p.z,P.p.y+.2)};
const eul=()=>new THREE.Euler(P.ap+R.x*.12,P.ay+R.y*.1,0,'YXZ');
function shoot(){ammo--;cool=CYC;ready=1.6;smokeT=.9;insp=0;R.vz+=2.3;R.vx+=rnd(6.6,8.2);R.vy+=rnd(-1.8,2.4);R.vr+=rnd(-4.2,4.2);P.ap+=rnd(.017,.026)*(1-.25*P.ads);P.ay+=rnd(-.010,.008);R.kick=1;arms.flash();flash.intensity=rnd(22,34);snd.shot();snd.play('cyl_step',{vol:.22,at:.09,wetK:.3});
  const e=eul(),s=lerp(.012,.0020,P.ads)+P.speed*.003,dir=V(rnd(-s,s),rnd(-s,s),-1).normalize().applyEuler(e),o=camera.position.clone(),right=V(1,0,0).applyEuler(e),up=V(0,1,0).applyEuler(e),l=clamp(W.volL(o)*1.7,.04,1.6);
  puff(o.clone().addScaledVector(dir,.7).addScaledVector(right,lerp(.08,0,P.ads)).addScaledVector(up,-.05),dir.clone().multiplyScalar(1.3).add(V(0,.2,0)),.32,.9,.20,l);
  // a magnum round goes through glass, boards, doors and cupboards, then stops in the wall
  let a=o,left=70;for(let i=0;i<5&&left>0;i++){const w=W.cast(a,dir,left),h=W.cast(a,dir,w?w.distance:left,TH.meshes),t=h?.object.thing;if(!h){if(w)fx.impact(w,dir);break}const m=TH.bullet(h,dir);if(m!=='glass'||!t.pane)fx.impact(h,dir,m);const thru=t.pane||t.glass||t.door&&m==='wood'||t.board||t.hung!==undefined||m==='paper'||h.object.part&&m==='wood'||t.mass>0&&t.mass<1.5;if(!thru)break;a=h.point.clone().addScaledVector(dir,.06);left-=h.distance+.06}
  TH.flags.moved=true}
const spring=(k,vk,s,d,dt)=>{R[vk]+=(-s*R[k]-d*R[vk])*dt;R[k]+=R[vk]*dt};
// what is underfoot
function surface(){const p=P.p;if(p.x>12.8&&p.x<17.2&&p.z<-21.9&&p.z>-28.8&&p.y<.05&&p.y>-4.3)return'step_stone';return{K:'step_stone',L:'step_stone',V:'step_metal',P:'step_metal',C0:'step_metal',C1:'step_metal',C2:'step_metal'}[P.zone]||'step_carpet'}
function foot(v){snd.play(surface(),{p:P.p.clone(),vol:v,rate:rnd(.94,1.06)})}

function walk(dt){if(!bench){const c=!!(keys.ControlLeft||keys.KeyC);if(c!==P.crouch){P.crouch=c;snd.play(c?'crouch':'stand',{vol:.75,wetK:.25})}}const f=(keys.KeyW?1:0)-(keys.KeyS?1:0),s=(keys.KeyD?1:0)-(keys.KeyA?1:0),l=Math.hypot(f,s)||1,dg=TH.drag?.t,hv=TH.held?.mass>6,sprint=!!(keys.ShiftLeft&&f>0&&!aim&&!rel&&!P.crouch&&!hv&&!dg),sp=dg?TH.dragV(dg):(P.crouch?1.3:sprint?4.4:aim?1.6:2.6)*(hv?.72:1),sn=Math.sin(P.cy),cs=Math.cos(P.cy);
  if(!bench){const k=P.air?1.5:f||s?8:11;P.v.x=damp(P.v.x,(-sn*f+cs*s)/l*sp,k,dt);P.v.z=damp(P.v.z,(-cs*f-sn*s)/l*sp,k,dt);const ox=P.p.x,oz=P.p.z,g=W.move(P.p,P.v.x*dt,P.v.z*dt,.25,P.h+.12);if(dt>0){TH.player(P.p,V((-sn*f+cs*s)/l*sp,0,(-cs*f-sn*s)/l*sp),P.h+.1,dt);W.collide(P.p,.25,P.h+.12);P.v.x=(P.p.x-ox)/dt;P.v.z=(P.p.z-oz)/dt;
      if(keys.Space&&!P.air&&!P.crouch&&!dg){keys.Space=false;P.v.y=3.05;P.air=true;foot(.5)}
      if(P.air||g<P.p.y-.35){P.air=true;P.v.y-=9.8*dt;P.p.y+=P.v.y*dt;if(P.p.y<=g&&P.v.y<=0){const v=-P.v.y;P.p.y=g;P.v.y=0;P.air=false;foot(clamp(v/3.5,.5,1.4));R.vx-=clamp(v*.5,.5,4);P.ap-=clamp(v*.006,0,.05);P.dip=clamp(v*.03,0,.22)}}else{P.p.y=damp(P.p.y,g,16,dt);P.v.y=0}}}
  P.speed=Math.hypot(P.v.x,P.v.z);return{s,sn,cs,sprint}}

// six empties (and any live rounds) drop out of the open cylinder
function dumpBrass(n){const e=eul(),R_=V(1,0,0).applyEuler(e),U=V(0,1,0).applyEuler(e),D=V(0,0,-1).applyEuler(e),o=camera.position.clone().addScaledVector(R_,-.03).addScaledVector(U,-.10).addScaledVector(D,.42);for(let i=0;i<MAG;i++)throwBit(brass,o.clone().add(V(rnd(-.012,.012),rnd(-.012,.012),rnd(-.012,.012))),D.clone().multiplyScalar(-rnd(.3,.7)).addScaledVector(U,rnd(-.3,.2)).addScaledVector(R_,rnd(-.35,.1)).add(P.v))}
function step(dt){tm+=dt;const{s,sn,cs,sprint}=walk(dt),spd=P.speed;P.sp=damp(P.sp,spd,10,dt);const pb=P.bob;if(!P.air)P.bob+=dt*(spd>.2?2.4+spd*1.28:0);if(Math.floor(pb/Math.PI)!==Math.floor(P.bob/Math.PI)&&spd>.4){foot(clamp(spd/3.4,.28,1)*(P.crouch?.45:.8));if(sprint||Math.random()<.4)snd.play('cloth',{vol:.22*clamp(spd/3,.3,1),wetK:.2})}
  if(spd>1.2&&(papT=(papT||0)-dt)<0&&paper){papT=.11;const n=stir(P.p,.42,P.v.clone().multiplyScalar(.22),.25+spd*.12,spd>3?.8:.35);if(n)snd.play('paper_step',{p:P.p.clone(),vol:.22+.05*spd,rate:rnd(.9,1.1)})}P.dip=damp(P.dip||0,0,7,dt);P.h=damp(P.h,P.crouch?.98:1.52,8,dt);P.ads=damp(P.ads,aim&&!rel&&!sprint&&!TH.held&&!TH.drag&&!insp?1:0,11,dt);P.lean=damp(P.lean,(keys.KeyZ||keys.Mouse4?1:0)-(keys.KeyX||keys.Mouse3?1:0),8,dt);
  // the camera is worn on the chest, so it trails where the gun points
  P.ap=clamp(P.ap,-1.35,1.35);if(TH.drag){const c=TH.drag.yaw0+TH.drag.dy,d=Math.atan2(Math.sin(P.ay-c),Math.cos(P.ay-c));P.ay=c+clamp(d,-.6,.6)}const mx=lerp(.17,.010,P.ads),my=lerp(.10,.007,P.ads),fl=lerp(3.4,16,P.ads);P.cy+=(P.ay-P.cy)*(1-Math.exp(-fl*dt));P.cp+=(P.ap-P.cp)*(1-Math.exp(-fl*dt));P.cy=clamp(P.cy,P.ay-mx,P.ay+mx);P.cp=clamp(P.cp,P.ap-my,P.ap+my);
  const a=clamp(P.sp/2.7,0,1.7)*(1-.45*P.ads),b1=Math.sin(P.bob),b2=Math.abs(Math.cos(P.bob)),br=Math.sin(tm*1.5),n1=Math.sin(tm*7.3)+Math.sin(tm*11.9+1)*.6,n2=Math.sin(tm*8.7+2)+Math.sin(tm*13.1)*.6;R.kick=damp(R.kick,0,16,dt);shake=damp(shake,0,3.2,dt);P.roll=damp(P.roll,-s*.016,5,dt);
  const ln=P.lean*.3,q1=shake*.03;const lv=TH.lift?.v||0;P.lv=damp(P.lv||0,lv,3,dt);const ja=(lv-P.lv)*.045,jv=Math.abs(lv)*.0011*(Math.sin(tm*61)+Math.sin(tm*83+2));camera.position.set(P.p.x-cs*ln+cs*b1*.022*a,P.p.y+P.h-ja+jv-P.dip-Math.abs(P.lean)*.07-b2*.042*a+br*.003,P.p.z+sn*ln-sn*b1*.022*a);
  camera.rotation.set(P.cp+(b2*.011+n1*.0012)*a+br*.0016+R.kick*rnd(-.005,.010)+q1*Math.sin(tm*47),P.cy+(b1*.009+n2*.0012)*a+R.kick*rnd(-.005,.005)+q1*Math.sin(tm*39+1),P.lean*.2+P.roll+b1*.011*a+q1*Math.sin(tm*31+2));
  camera.fov=lerp(FOV,60,P.ads);arms.gk.value=Math.tan(camera.fov*Math.PI/360)/Math.tan(lerp(GUNFOV,35,P.ads)*Math.PI/360);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  const h2=dt/2;for(let i=0;i<2;i++){spring('z','vz',420,30,h2);spring('x','vx',260,21,h2);spring('y','vy',300,22,h2);spring('r','vr',260,20,h2)}
  // reload sounds land on the frames where the parts meet
  if(rel>0){const t0=RT-rel;rel=Math.max(0,rel-dt);const t=RT-rel,at=x=>t0<x&&t>=x,g=(n,v)=>snd.play(n,{vol:v,wetK:.5,rate:rnd(.98,1.02)});if(at(.03)||at(.80))g('cloth',.35);if(at(T_OP-.02))g('cyl_open',.75);if(at(T_EJ-.03)){g('eject',.6);dumpBrass(MAG-ammo,ammo)}if(at(T_IN-.10))g('load',.8);if(at(T_IN)){R.vx+=.7;R.vz-=.2;ammo=MAG}if(at(T_CL-.02)){g('cyl_close',.85);R.vz-=.4;R.vr+=1.6}}
  if(insp>0){const i0=insp;insp=Math.max(0,insp-dt);const cr=x=>i0>3-x&&insp<=3-x;if(cr(.05)||cr(1.4))snd.play('cloth',{vol:.4,wetK:.3});if(cr(1.70))snd.play('cyl_open',{vol:.6,wetK:.4});if(cr(1.88))snd.play('cyl_spin',{vol:.5,wetK:.4});if(cr(2.50))snd.play('cyl_close',{vol:.7,wetK:.4})}
  if(wristT>0)wristT=aim||rel>0||cool>0||TH.held||TH.drag?0:Math.max(0,wristT-dt);
  ready=Math.max(0,ready-dt);draw=damp(draw,1,5,dt);
  arms.update(dt,{ads:P.ads,sprint,crouch:P.crouch,bob:P.bob,amp:a,tm,R,rel,RT,insp,trig:trig&&!TH.held&&!TH.drag,cool,cyc:CYC,ammo,oy:clamp(P.ay-P.cy,-.3,.3),op:clamp(P.ap-P.cp,-.3,.3),draw,cam:camera,hands:TH.hands(camera,dt,arms.d),ready:aim||ready>0||cool>0?1:0,wrist:(keys.KeyQ||wristT>0)&&!rel&&!insp&&!TH.held&&!TH.drag&&!aim});arms.readout(P.hp,11220+tm);
  cool=Math.max(0,cool-dt);if(trig){if(TH.held)throwHeld();else if(TH.drag)TH.endDrag();else if(cool<=0&&!rel&&!sprint&&!insp){if(ammo>0)shoot();else snd.play('dry',{vol:.5,wetK:.4})}trig=false}
  camera.updateMatrixWorld(true);if(arms.muz.visible)flash.position.copy(V(0,.05,-1.5).applyMatrix4(camera.matrixWorld));if(smokeT>0){smokeT-=dt;if(Math.random()<dt*22)puff(V(lerp(.12,0,P.ads),lerp(-.11,-.03,P.ads),-.62).applyMatrix4(camera.matrixWorld),V(0,.28,0).add(P.v),.07,.9,.10*smokeT,clamp(W.volL(camera.position)*1.8,.05,1.6))}
  const fd=V(0,-.05,-1).normalize().applyQuaternion(camera.quaternion);spot.position.copy(camera.position).addScaledVector(V(1,0,0).applyQuaternion(camera.quaternion),-.12).add(V(0,-.16,0)).addScaledVector(fd,.12);spot.target.position.copy(spot.position).add(fd);spot.target.updateMatrixWorld();spot.intensity=lamp?9:0;spot.castShadow=lamp;
  const z=W.zoneAt(P.p);if(z!==P.zone){P.zone=z;W.setEnv(arms.mats,z);setZone(z)}if(W.setView(z,P.p.y))TH.setView();W.time.value=tm;W.skyMesh.position.copy(camera.position);W.rainM.uniforms.cp.value.copy(camera.position);
  if(dt>0){W.tickCity(tm,dt);if(TH.thr>.26)letFly();const mv=TH.step(dt,camera,tm),sw=W.tickSweep(dt,tm);if(sw&&(q==='high'||(swN^=1)))W.sunL.shadow.needsUpdate=true;sounds(dt);reachFor(dt)}tickFx(dt)}
let papT=0,sT=0,swN=0,thT=40;const SERV=V(23.4,1.4,-18.5),TW=V();function sounds(dt){sT-=dt;servoT-=dt;if((thT-=dt)<0){thT=rnd(60,150);snd.play('thunder',{vol:.28+.3*openK,wetK:0})}if(sT>0)return;sT=.05;const p=P.p,near=clamp(1-(P.zone[0]==='D'?Math.min(-p.z,p.x-4,28-p.x):Math.min(-p.z,p.x,32-p.x,50+p.z))/7,0,1)*(['K','L','V','A','DF'].includes(P.zone)||P.zone[0]==='C'?.12:1);openK=0;for(const h of TH.holes)openK=Math.max(openK,1/(1+h.distanceTo(camera.position)*.35));snd.ambience(near,openK,P.zone);
  snd.set('servers',.55,SERV);const b=TH.list.find(t=>t.type==='bot');snd.set('bothum',b&&b.on?(b.hum||0)*.5:0,b?.g.position);const s=W.ship;snd.set('heli',s.visible?.9*(.45+.55*Math.max(openK,near)):0,s.visible?TW.copy(s.position).sub(camera.position).multiplyScalar(.16).add(camera.position):null);}
let openK=0;
let lookN=0;
function reachFor(dt){const d=V(0,0,-1).applyEuler(new THREE.Euler(P.cp,P.cy,0,'YXZ'));const busy=TH.held||TH.drag;if(!busy&&(lookN++%3===0||look?.object.thing.gone))look=TH.aim(camera.position,d);if(!busy&&look){const v=TH.verb(look),n=TH.name(look);if(v||n)tag(look.point,n,v,look.object.thing);else tag()}else{look=null;if(busy){const t=TH.drag?.t||TH.held;tag(t.g.position,TH.name({object:{thing:t}}),TH.drag?'Walk to push or pull, E to let go':'Click to throw, E to put down',t)}else tag()}
  // a tap uses switches and lids, holding the key picks the whole thing up
  if(eDown){eDown+=dt;const t=look?.object.thing;if(t&&(eDown>.28||!switchy(look))){touch(look,eDown>.28||!switchy(look));eDown=0;ePick=true}else if(!t)eDown=0}}
// a small label names what you look at
const TG={x:0,y:0,o:0,s:'',id:null,c:0};
function tag(p,n,v,t){const e=$('hint');if(!p){if(TG.o){TG.o=0;e.style.opacity=0;TG.id=null}return}const q=_t1.copy(p).project(camera);let x=q.x,y=q.y;const a=camera.aspect,K=STYLE.post.K;for(let i=0;i<3;i++){const r=(x*a*x*a+y*y)/(a*a+1),f=(1+K*r)/(1+K);x=q.x/f;y=q.y/f}x=clamp((x*.5+.5)*innerWidth+46,20,innerWidth-300);y=clamp((.5-y*.5)*innerHeight-54,20,innerHeight-90);
  if(TG.id!==t){TG.id=t;TG.x=x;TG.y=y;TG.c=t.conf??=Math.random()<.12?rnd(41,69)|0:rnd(88,99)|0;e.classList.remove('in');void e.offsetWidth;e.classList.add('in')}TG.x+=(x-TG.x)*.22;TG.y+=(y-TG.y)*.22;const s=n+'|'+v;if(s!==TG.s){TG.s=s;$('hn').textContent=n;$('hc').textContent='';$('hv').textContent=v?(v.startsWith('Click')||v.startsWith('Walk')?v:'E  '+v):''}e.style.transform=`translate(${TG.x.toFixed(1)}px,${TG.y.toFixed(1)}px)`;if(!TG.o){TG.o=1;e.style.opacity=1}}
const _t1=V();
const switchy=h=>{const t=h.object.thing;return!t.fixed&&!t.slider&&TH.tap(h)};
function touch(h,hold){if(rel||insp>0&&(insp=0))return;const t=h.object.thing,p=h.point.clone(),k=TH.use(h,camera,hold);if(!TH.held&&!TH.drag){TH.touch(h,k,k==='flat'?.62:.55)}}
function dropHeld(){if(TH.drag){TH.endDrag();return}if(TH.release(P.v))snd.play('grab',{vol:.25})}
function throwHeld(){const t=TH.held;if(!t||TH.thr||t.ht<.35)return;TH.thr=.001;snd.play('cloth',{vol:.5});}
function letFly(){const t=TH.held;if(!t)return;const dir=V(0,.10,-1).normalize().applyEuler(eul()),v=clamp(13/Math.sqrt(t.mass+.7),2.2,11.5);TH.release(dir.multiplyScalar(v).add(P.v));R.vy-=1;R.vx+=1}

// ---------- benchmark ----------
const PATH=[[21.35,-1.75,.62,-.05,0],[16.9,-1.7,.9,-.04,0],[8.9,-3.0,.2,-.04,0],[9.2,-8.2,-1.2,-.05,0],[17.3,-12.6,-1.0,-.04,0],[15,-14,0,-.02,0],[15,-20.5,0,-.12,0],[15,-25,0,-.10,-2],[15,-30,0,0,-4.4],[15,-35.5,.9,.02,-4.4],[14.6,-40.5,2.6,.06,-4.4],[18.4,-32,2.9,.05,-4.4]];
function benchStep(dt){bench.t+=dt;const D=36,x=clamp(bench.t/D,0,.9999)*(PATH.length-1),i=x|0,f=x-i,e=f*f*(3-2*f),a=PATH[i],b=PATH[i+1],ox=P.p.x,oz=P.p.z;P.p.x=lerp(a[0],b[0],e);P.p.z=lerp(a[1],b[1],e);P.p.y=W.ground(P.p.x,P.p.z,P.p.y+.2);P.ay=lerp(a[2],b[2],e);P.ap=lerp(a[3],b[3],e);if(dt){P.v.x=(P.p.x-ox)/dt;P.v.z=(P.p.z-oz)/dt}if((bench.n=(bench.n||0)-dt)<0){trig=true;bench.n=.7}if(ammo<2)ammo=MAG;
  if(bench.t>13&&!bench.boom){bench.boom=true;TH.explode(V(12.8,.3,-8.3))}if(bench.t>D)endBench()}
function startBench(){initAudio(camera,W);Object.assign(P,{ay:START[2],ap:START[3],crouch:false});P.p.set(START[0],0,START[1]);snapCam();ammo=MAG;rel=0;TH.release();bench={t:0,f:[],g:[]};W.sweepT=2;scale=1;resize();$('menu').hidden=true;$('perf').hidden=false;playing=true}
function endBench(){const s=bench.f.sort((a,b)=>b-a),avg=s.reduce((a,b)=>a+b,0)/Math.max(1,s.length),w=s[Math.floor(s.length*.01)]||1,g=bench.g.length?bench.g.reduce((a,b)=>a+b,0)/bench.g.length:0;bench=null;playing=false;$('menu').hidden=false;
  $('status').textContent=`Benchmark (${q==='low'?'Laptop':'Desktop'}): ${(1000/avg).toFixed(0)} FPS average, ${(1000/w).toFixed(0)} FPS in the slowest 1% of frames${g?`, GPU ${g.toFixed(1)} ms per frame`:''}, drawn at ${post.rt.width}\u00d7${post.rt.height}. ${GPU}`}

// ---------- frame ----------
const tq=gl.getExtension('EXT_disjoint_timer_query_webgl2');let tQ=null,gpuMs=0,last=0,acc=0,fc=0,fps=0,py=0,pp=0,slow=0,skip=30;
function frame(now){const raw=now-last;last=now;const dt=Math.min(raw/1000,.05);if(raw>400)skip=10;if(bench)benchStep(dt);step(playing?dt:0);
  const dy=camera.rotation.y-py,dp=camera.rotation.x-pp;py=camera.rotation.y;pp=camera.rotation.x;const vf=camera.fov*Math.PI/180;post.u.mv.value.set(clamp(-dy/(vf*camera.aspect)*.55,-.05,.05),clamp(dp/vf*.55,-.05,.05));
  render(playing?Math.max(dt,.001):.016,now/1000);acc+=raw;fc++;if(bench&&raw<400&&bench.t>.5){bench.f.push(raw);if(gpuMs)bench.g.push(gpuMs)}if(acc>500){fps=fc*1000/acc;acc=fc=0;adapt()}hud()}
function render(dt,t){renderer.info.reset();let mine=false;if(tq&&!tQ){tQ=gl.createQuery();gl.beginQuery(tq.TIME_ELAPSED_EXT,tQ);mine=true}
  renderer.setRenderTarget(post.rt);renderer.render(scene,camera);post.run(dt,t);
  if(mine)gl.endQuery(tq.TIME_ELAPSED_EXT);else if(tQ&&gl.getQueryParameter(tQ,gl.QUERY_RESULT_AVAILABLE)){const v=gl.getQueryParameter(tQ,gl.QUERY_RESULT)/1e6;if(!gl.getParameter(tq.GPU_DISJOINT_EXT))gpuMs=lerp(gpuMs||v,v,.3);gl.deleteQuery(tQ);tQ=null}}
function adapt(){if(!playing||bench)return;if(skip>0){skip-=10;return}const g=Q[q].fps;if(fps<g*.93)slow++;else slow=Math.max(0,slow-1);if(slow>=3&&scale>.55){scale-=.1;slow=0;resize()}else if(scale<.99&&gpuMs&&gpuMs<450/g){scale=Math.min(1,scale+.1);resize()}}
let hs='';function hud(){const s=`${ammo}|${rel>0}`;if(s!==hs){hs=s}
  if(!$('perf').hidden&&fc===1)$('perf').textContent=`${fps.toFixed(0)} FPS\nGPU ${gpuMs?gpuMs.toFixed(1)+' ms':'not reported'}\n3D ${post.rt.width}x${post.rt.height} (${Math.round(scale*100)}%)\ndraw calls ${renderer.info.render.calls}\ntriangles ${(renderer.info.render.triangles/1000).toFixed(0)}k\n${GPU.slice(0,60)}`}

// ---------- input ----------
const locked=()=>document.pointerLockElement===$('c');
// Ctrl leans left, and a browser would close the tab on Ctrl+W. Full screen lets the game keep those keys; otherwise ask before leaving
async function keepKeys(){try{await document.documentElement.requestFullscreen({navigationUI:'hide'});await navigator.keyboard?.lock?.(['KeyW','KeyA','KeyS','KeyD','KeyE','KeyR','KeyF','KeyC','KeyQ','KeyT','KeyZ','KeyX','ControlLeft','ShiftLeft','Space'])}catch{}}
addEventListener('beforeunload',e=>{if(playing&&!bench)e.preventDefault()});
function play(){initAudio(camera,W);playing=true;$('menu').hidden=true;$('hud').hidden=false;skip=30;document.activeElement?.blur();try{$('c').requestPointerLock({unadjustedMovement:true})?.catch?.(()=>{try{$('c').requestPointerLock()?.catch?.(()=>{})}catch{}})}catch{}keepKeys()}
function pause(){playing=false;trig=aim=false;eDown=0;for(const k in keys)keys[k]=false;$('menu').hidden=false;$('hud').hidden=true;$('play').textContent='Resume';document.exitPointerLock?.();if(document.fullscreenElement)document.exitFullscreen?.()}
$('play').onclick=play;$('bench').onclick=startBench;document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>setQ(b.dataset.q));
document.addEventListener('pointerlockchange',()=>{if(!locked()&&playing&&!bench)pause()});addEventListener('blur',()=>{if(playing&&!bench)pause()});
addEventListener('mousemove',e=>{if(!playing||bench)return;const s=.0021*(1-.5*P.ads);P.ay-=clamp(e.movementX,-300,300)*s;P.ap-=clamp(e.movementY,-300,300)*s});
// side buttons lean (3 = back = left, 4 = forward = right); cancelling all three events stops the browser changing page
const side={};for(const n of['mousedown','mouseup','auxclick'])addEventListener(n,e=>{const b=e.button,on=playing&&!bench;if(b<3||!on&&!side[b])return;e.preventDefault();if(n==='mousedown')side[b]=keys['Mouse'+b]=true;else{keys['Mouse'+b]=false;if(n==='mouseup')setTimeout(()=>side[b]=false,50)}});
addEventListener('mousedown',e=>{if(!playing||bench)return;if(e.button===0)trig=true;if(e.button===2){aim=true;if(TH.held||TH.drag)dropHeld()}});addEventListener('mouseup',e=>{if(e.button===2)aim=false});addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{if(e.code==='F3'||e.code==='KeyP'){e.preventDefault();$('perf').hidden=!$('perf').hidden;return}if(!playing)return;if(e.code==='Escape'){if(bench)endBench();else pause();return}if(e.ctrlKey||e.shiftKey||['Space','Tab','KeyQ','KeyS','KeyD','KeyE','KeyF','KeyR','KeyT','KeyC','KeyZ','KeyX'].includes(e.code)&&!e.metaKey)e.preventDefault();if(e.repeat)return;keys[e.code]=true;act(e.code)});
addEventListener('beforeunload',e=>{if(playing&&keys.ControlLeft)e.preventDefault()});
function act(c){if(c==='KeyR'&&!rel&&ammo<MAG&&!TH.held&&!TH.drag){insp=0;rel=RT}if(c==='KeyF'){lamp=!lamp;snd.play('safety',{vol:.45,wetK:.3})}if(c==='KeyQ'&&!rel&&!insp&&!TH.held&&!TH.drag&&!aim){if(wristT<=0)snd.play('cloth',{vol:.4,wetK:.3});wristT=wristT>0?0:3.2}if(c==='KeyT'&&!rel&&!insp&&!TH.held&&!TH.drag){wristT=0;insp=3}if(c==='KeyE'){if(TH.held||TH.drag)dropHeld();else{eDown=.001;ePick=false}}}
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='KeyE'){if(eDown&&look)touch(look,false);eDown=0}});

const STORY='12 November 2037, 03:07. Fifty-eight floors above Wall Street the lights are off, the screens are on and everyone has gone home. The main floor is down the stairs. Dining is one up, by lift. If it looks loose, it is.';
function probes(){TH.quiet=true;W.view=null;W.vk='';for(const n in W.zones)W.zones[n].visible=true;TH.setView0();W.probes([arms.rig,W.shaft,W.rainL,...decals,...bits,TH.fl,spL,...puffs]);TH.quiet=false;P.zone='';W.vk='';W.refreshAlive()}

// ---------- start ----------
async function start(){const tick=k=>$('status').textContent=`Loading ${Math.round(k*100)}%`;const au=loadAudio().catch(e=>console.warn('No sound:',e.message));await W.load(tick);await au;$('status').textContent='Preparing the floor';await new Promise(r=>setTimeout(r,30));
  makeBits();makePaper();arms=new Arms(W,camera,star);TH=new Things(W,fx,snd);TH.lampL=lampL;TH.onRide=dz=>{P.p.y+=dz;W.vk='';for(const b of bits)for(const q of b.b)if(q.on&&TH.inCar(q.p,TH.lift.lv))q.p.y+=dz};W.tops=(x,z)=>TH.tops(x,z);camera.updateMatrixWorld(true);setQ(q);snapCam();TH.alive();W.tickCity(0,.001);probes();arms.onTwitch=()=>snd.play('tick',{vol:.12,wetK:.1});step(0);renderer.compile(scene,camera);
  $('status').textContent=STORY;$('play').disabled=$('bench').disabled=false;renderer.setAnimationLoop(frame)}
// hook used by the automated tests
window.game={probes,P,W,THREE,scene,camera,step,walk,render,post,renderer,keys,snapCam,act,touch,fx,snd,get TH(){return TH},get arms(){return arms},get look(){return look},dropHeld,throwHeld,set:o=>{if('aim'in o)aim=o.aim;if('lamp'in o)lamp=o.lamp;if('trig'in o)trig=o.trig;if('rel'in o)rel=o.rel;if('ammo'in o)ammo=o.ammo;if('insp'in o)insp=o.insp},state:()=>({ammo,z:P.zone,L:+W.volL(camera.position).toFixed(3),info:{...renderer.info.render}}),stop:()=>renderer.setAnimationLoop(null)};
start().catch(e=>{console.error(e);$('status').textContent='Could not load: '+e.message});
