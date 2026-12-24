// First-person arms and the revolver: a gloved right hand, a moulded prosthetic left with a readout on the wrist, solved poses, keyframed handling.
import * as THREE from 'three';
import{V,lerp,clamp,damp,rnd}from'./world.js';
const Q=(...a)=>new THREE.Quaternion(...a),E=(x,y,z,o='YXZ')=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,o));
export const ease=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const dec=(s,T)=>new T(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
const BIG=1.06,DOWN=V(0,0,1),_v=V(),_q=Q(),_q2=Q();
class Hand{
  constructor(d,mats,mir){this.root=new THREE.Group();const s=mir?-1:1;
    const hd=mir&&d.headL||d.head,bones=d.bones.map((n,i)=>{const b=new THREE.Bone(),h=hd[i],p=d.par[i]<0?[0,0,0]:hd[d.par[i]];b.position.set((h[0]-p[0])*s,h[1]-p[1],h[2]-p[2]);return b});bones.forEach((b,i)=>d.par[i]<0?this.root.add(b):bones[d.par[i]].add(b));const cuff=new THREE.Bone();bones[0].add(cuff);bones.push(cuff);this.root.updateMatrixWorld(true);const sk=new THREE.Skeleton(bones);
    for(const k of mir?['handL','plateL']:['glove','sleeve']){const m=d[k],g=new THREE.BufferGeometry(),p=dec(m.p,Float32Array),n=dec(m.n,Int8Array),i=dec(m.i,Uint16Array);if(mir){for(let a=0;a<p.length;a+=3){p[a]*=-1;n[a]*=-1}for(let a=0;a<i.length;a+=3){const t=i[a];i[a]=i[a+1];i[a+1]=t}}
      g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(n,3,true));g.setAttribute('uv',new THREE.BufferAttribute(dec(m.u,Float32Array),2));g.setAttribute('skinIndex',new THREE.BufferAttribute(dec(m.j,Uint8Array),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(dec(m.w,Uint8Array),4,true));g.setIndex(new THREE.BufferAttribute(i,1));
      let mt=mats[k];if(k==='handL'){let o=0;m.g.forEach((c,j)=>{if(c)g.addGroup(o,c,j);o+=c})}
      const x=new THREE.SkinnedMesh(g,mt);x.bind(sk,new THREE.Matrix4());x.frustumCulled=false;x.receiveShadow=true;this.root.add(x)}
    this.fore=bones[1];this.fp=this.fore.position.clone();this.cuff=cuff;this.f=bones.slice(2,17);this.mir=mir;this.cur=this.f.map(()=>Q());this.p=V();this.q=Q();this.elbow=V()}
  q4(a,o){return this.mir?o.set(a[0],-a[1],-a[2],a[3]):o.set(...a)}
  // blend towards one or two named poses
  pose(a,b,t,dt,rate=18){const k=dt?1-Math.exp(-rate*dt):1;this.f.forEach((x,i)=>{this.q4(a[i],_q);if(b)_q.slerp(this.q4(b[i],_q2),t);this.cur[i].slerp(_q,k);x.quaternion.copy(this.cur[i])})}
  // put the wrist somewhere and point the forearm at the elbow
  place(p,q){this.root.position.copy(p);if(this.mir){this.root.scale.setScalar(BIG);this.root.position.add(_v.set(.040,0,-.062).multiplyScalar(1-BIG).applyQuaternion(q))}this.root.quaternion.copy(q);_v.copy(this.elbow).sub(p);this.fore.scale.z=clamp(_v.length()/.34,1,2.1);_v.applyQuaternion(_q.copy(q).invert()).normalize();const a=DOWN.angleTo(_v);_q.setFromUnitVectors(DOWN,_v);if(a>1.3)_q.slerp(_q2.identity(),1-1.3/a);this.fore.quaternion.copy(_q);if(this.mir){const z=.255*(1-this.fore.scale.z);this.fore.position.copy(this.fp).add(_v.set(0,0,z).applyQuaternion(_q))}this.cuff.quaternion.copy(_q)}
}
export class Arms{
  constructor(W,camera,star){this.W=W;this.d=W.arms;this.gk={value:1};this.cap={value:.55};const proj0=hk=>s=>{s.uniforms.gk=this.gk;s.uniforms.hk=hk;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float gk,hk;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 gp0=gl_Position;gl_Position.xy*=gk;gl_Position.z=(gl_Position.z/gl_Position.w*.04-.95)*gl_Position.w;gl_Position=mix(gl_Position,gp0,hk);')};const proj=proj0({value:0});this.hk={L:{value:0},R:{value:0}};
    const T=W.T,n=k=>new THREE.Vector2(k,-k),mk=(t,o,pj=proj)=>W.dynMat({map:T[t+'_c'],normalMap:T[t+'_n'],roughnessMap:T[t+'_o'],aoMap:T[t+'_o'],...o},{proj:pj,key:'gun',env:0,frag:s=>{s.uniforms.hcap=this.cap;s.fragmentShader='uniform float hcap;\n'+s.fragmentShader.replace('#include <lights_fragment_begin>','#include <lights_fragment_begin>\n{float hk=max(max(reflectedLight.directDiffuse.r,reflectedLight.directSpecular.r),1e-4);float cap=hcap;float kk=cap*(1.-exp(-hk/cap))/hk;reflectedLight.directDiffuse*=kk;reflectedLight.directSpecular*=kk;}')}});
    const hard=pj=>mk('limb',{metalnessMap:T.limb_o,metalness:1,roughness:1,normalScale:n(.45),side:THREE.DoubleSide},pj),pL=proj0(this.hk.L),pR=proj0(this.hk.R),cl=(pj,c,o={})=>mk(o.t||'glove',{map:null,normalScale:n(1.3),color:new THREE.Color(...c),roughness:1.5,aoMapIntensity:.8,...o.m},pj),
      skin=mk('skin',{roughness:1,metalness:1,metalnessMap:T.skin_o,normalScale:n(.9),aoMapIntensity:1},pL),ML={handL:[skin,cl(pL,[.022,.023,.026],{t:'sleeve'}),cl(pL,[.013,.012,.012],{t:'sleeve',m:{roughness:.55,normalScale:n(.6)}}),cl(pL,[.026,.029,.035],{t:'sleeve',m:{roughness:1}})],plateL:hard(pL)},MR={glove:cl(pR,[.026,.027,.030]),sleeve:cl(pR,[.026,.029,.035],{t:'sleeve',m:{roughness:1}})},iron=hard(proj);this.mats=[...ML.handL,ML.plateL,MR.glove,MR.sleeve,iron];
    this.rig=new THREE.Group();camera.add(this.rig);this.gun=new THREE.Group();this.rig.add(this.gun);const g=this.g={};
    for(const k in W.rev){const d=W.rev[k],q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.BufferAttribute(dec(d.p,Float32Array),3));q.setAttribute('normal',new THREE.BufferAttribute(dec(d.n,Int8Array),3,true));q.setAttribute('uv',new THREE.BufferAttribute(dec(d.u,Float32Array),2));q.setIndex(new THREE.BufferAttribute(dec(d.i,Uint16Array),1));const m=g[k]=new THREE.Mesh(q,iron);m.position.set(...d.at);m.frustumCulled=false;m.receiveShadow=true}
    // the crane swings on a pin below the cylinder; the cylinder turns on its own axis inside it
    const cr=this.crane=new THREE.Group(),cy=this.cylG=new THREE.Group();cr.position.set(0,PIN,0);g.crane.position.y-=PIN;g.rod.position.y-=PIN;cy.position.set(0,AXIS-PIN,0);for(const k of['cyl','rounds','spent']){g[k].position.set(0,0,0);cy.add(g[k])}cr.add(g.crane,g.rod,cy);this.gun.add(g.frame,g.grip,g.trigger,g.hammer,cr);g.spent.visible=false;
    this.spare=new THREE.Group();g.lbody.position.set(0,0,0);this.spR=g.rounds.clone();this.spare.add(g.lbody,this.spR);this.spare.visible=false;this.rig.add(this.spare);this.turn=0;this.turnT=0;
    this.R=new Hand(this.d,MR,false);this.L=new Hand(this.d,ML,true);this.rig.add(this.R.root);this.G=W.grips;this.at={L:0,R:0};this.wp={L:{p:V(),q:Q(),f:null},R:{p:V(),q:Q(),f:null}};this.two=0;this.rig.add(this.L.root);
    // the readout: a thin lit film on the inside of the left forearm, drawn on a canvas once a second
    {const r=this.d.read,c=document.createElement('canvas');c.width=384;c.height=576;this.rc=c.getContext('2d');this.rt=new THREE.CanvasTexture(c);this.rt.colorSpace=THREE.SRGBColorSpace;this.rt.anisotropy=8;const g=new THREE.BufferGeometry(),n=r.w*r.h,p=new Float32Array(n*3),u=new Float32Array(n*2),I=[];for(let j=0;j<r.h;j++)for(let i=0;i<r.w;i++){const k=j*r.w+i;p[k*3]=-r.p[k*3];p[k*3+1]=r.p[k*3+1];p[k*3+2]=r.p[k*3+2];u[k*2]=1-i/(r.w-1);u[k*2+1]=1-j/(r.h-1);if(i&&j)I.push(k,k-1,k-r.w,k-1,k-r.w-1,k-r.w)}g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('uv',new THREE.BufferAttribute(u,2));g.setIndex(I);
      this.rm=new THREE.MeshBasicMaterial({map:this.rt,transparent:true,depthWrite:false,side:THREE.DoubleSide,color:new THREE.Color(1,1,1)});this.rm.onBeforeCompile=proj0(this.hk.L);this.rm.customProgramCacheKey=()=>'rd';const m=this.read=new THREE.Mesh(g,this.rm);m.frustumCulled=false;m.renderOrder=3;this.L.cuff.add(m);this.rk=''}
    this.muz=new THREE.Mesh(new THREE.PlaneGeometry(.15,.15),new THREE.MeshBasicMaterial({map:star,color:new THREE.Color(7,5,3.2),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));this.muz.material.onBeforeCompile=proj;this.muz.material.customProgramCacheKey=()=>'mz';this.muz.position.set(0,.0168,-.182);this.muz.visible=false;this.muz.frustumCulled=false;this.gun.add(this.muz);
    this.LT={};for(const k in this.d.LT){const a=this.d.LT[k];this.LT[k]={p:V(-a.p[0],a.p[1],a.p[2]),q:Q(a.q[0],-a.q[1],-a.q[2],a.q[3])}}
    this.RT={p:V(...this.d.RT.p),q:Q(...this.d.RT.q)};this.one=0;this.slide=0;this.hold=null;this.lp=V();this.lq=Q();this.init=true;this.pull=0;this.sw=V();this.sr=V()}
  // S: game state for this frame
  update(dt,S){const{ads,sprint,crouch,bob:b,amp:a,tm,R,rel,RT,insp,trig,cool,ammo,oy,op,draw,cam}=S,g=this.gun,L=this.L,k=1-ads,t=rel>0?RT-rel:0,on=rel>0,H=S.hands;
    // H: what the hands are doing in the world. {L:{p,q,f}, R:{...}} are wrist places in world space with finger poses
    const wantL=!!H?.L,wantR=!!H?.R;this.spr=damp(this.spr||0,sprint?1:0,8,dt);this.one=damp(this.one,wantL?1:0,wantL?12:7,dt);this.two=damp(this.two,wantR?1:0,wantR?12:6.5,dt);const sp=this.spr,on1=this.one,tw=this.two,br=Math.sin(tm*1.5),b1=Math.sin(b),b2=Math.abs(Math.cos(b)),n1=Math.sin(tm*7.3)+Math.sin(tm*11.9+1)*.6,n2=Math.sin(tm*5.1+2)+Math.sin(tm*8.3)*.5;
    // weight: the pistol lags behind quick turns
    this.sr.x=damp(this.sr.x,clamp(op*1.6,-.12,.12),12,dt);this.sr.y=damp(this.sr.y,clamp(oy*1.6,-.14,.14),12,dt);
    this.rig.rotation.set(op*1.02,oy*1.02,0,'YXZ');
    const bump=(x,w)=>on?Math.exp(-(((t-x)/w)**2)):0,tilt=on?ease(.02,.30,t)*(1-ease(RT-.50,RT-.04,t)):0,up=on?ease(.40,.62,t)*(1-ease(.80,1.08,t)):0,dn=on?ease(.92,1.22,t)*(1-ease(T_CL-.16,T_CL+.10,t)):0,it=insp>0?(3-insp):0,i1=insp>0?ease(0,.4,it)*(1-ease(1.35,1.75,it)):0,i2=insp>0?ease(1.35,1.75,it)*(1-ease(2.6,3,it)):0,seat=bump(T_IN,.05),clap=bump(T_CL+.02,.05),jab=bump(T_EJ,.05);
    g.position.set(lerp(0,.105,k)+b1*.007*a*k-.03*sp-.085*tilt+.035*on1-.04*(i1+i2)-this.sr.y*.05*k+.05*tw+.012*clap,lerp(-.0574,-.092,k)-b2*.006*a*k+br*.0013-.10*sp+.055*tilt+.02*up-.035*dn-.008*seat+.010*jab-.04*on1+.035*(i1+i2)-.30*(1-draw)-.012*(crouch?k:0)-.42*tw,-.40+R.z*.9+.020*tilt-.02*up+.04*sp+.05*on1+.03*(i1+i2)-.006*seat+.10*tw);
    g.rotation.set(R.x*.42+n1*.0009*a+br*.001+.030*k+tilt*.10+up*.72-dn*.42-seat*.03-sp*.62-on1*.14+i1*.12+i2*.10+this.sr.x*.5*k-(1-draw)*.9-tw*.9,R.y*.25+.17*k+tilt*.18+dn*.10-on1*.12-i1*.95+i2*.85+this.sr.y*.7*k+n2*.0006*a-clap*.05,-.045*k+R.r*.12+b1*.012*a*k-tilt*.50+up*.10+sp*.12-on1*.22+i1*.32-i2*.38,'YXZ');
    // moving parts: cylinder steps a sixth of a turn per shot, hammer, trigger, crane, ejector rod
    const op_=on?ease(T_OP,T_OP+.13,t)*(1-ease(T_CL-.11,T_CL,t)):insp>0?ease(1.70,1.84,it)*(1-ease(2.42,2.54,it)):0;this.open=op_;this.crane.rotation.z=op_*1.62;this.g.rod.position.z=on?.0165*ease(T_EJ-.05,T_EJ,t)*(1-ease(T_EJ+.06,T_EJ+.16,t)):0;const ej=this.g.rod.position.z;
    if(cool>0&&!(this.lc>0))this.turnT+=Math.PI/3;this.lc=cool;if(insp>0&&it>1.86&&it<2.38)this.turnT+=dt*9*(1-ease(1.9,2.38,it));this.turn=damp(this.turn,this.turnT,34,dt);this.cylG.rotation.z=-this.turn;
    const cy=clamp((S.cyc-cool)/.16,0,1);this.g.hammer.rotation.x=cool>0?.62*(cy<.10?1-cy/.10:0):trig?.3:0;this.pull=damp(this.pull,trig||cool>S.cyc-.10?1:0,trig?60:20,dt);this.g.trigger.rotation.x=-this.pull*.30;g.matrix.compose(g.position,g.quaternion,g.scale);
    const gone=on&&t>T_EJ,full=on?t>T_IN||(!gone&&ammo>0):ammo>0;this.g.rounds.visible=full;this.g.spent.visible=!full&&!gone;this.g.rounds.position.z=0;this.g.spent.position.z=ej;
    const D=this.d.R,P=this.d.L,cur={},toRig=(o,dx=0,dy=0,dz=0)=>[V(o.p.x+dx,o.p.y+dy,o.p.z+dz).applyMatrix4(g.matrix),Q().copy(g.quaternion).multiply(o.q)];
    // right hand on the grip
    this.idx=damp(this.idx||0,S.ready,12,dt);this.R.pose(D.on,D.pull,this.pull,0);if(this.idx<.99)this.R.f.forEach((x,i)=>{_q.set(...D.hold[i]);x.quaternion.slerp(_q,1-this.idx)});let[rp,rq]=toRig(this.RT);this.R.elbow.set(.24,-.44,.06);
    // left hand on the gun
    let[p,q]=toRig(this.LT.support),A=P.support,B=null,w=0,rate=22;this.spare.visible=false;
    if(on){const keys=this.reloadKeys(toRig,RT);let i=0;while(i<keys.length-2&&t>=keys[i+1][0])i++;const a0=keys[i],a1=keys[i+1],u=clamp((t-a0[0])/(a1[0]-a0[0]),0,1),am=keys[i-1]||a0,ap=keys[i+2]||a1,T1=a1[0]-a0[0],v0=_a.copy(a1[1]).sub(am[1]).multiplyScalar(a0[4]?0:T1/Math.max(a1[0]-am[0],.01)),v1=_b.copy(ap[1]).sub(a0[1]).multiplyScalar(a1[4]?0:T1/Math.max(ap[0]-a0[0],.01)),u2=u*u,u3=u2*u;
      p=a0[1].clone().multiplyScalar(2*u3-3*u2+1).addScaledVector(v0,u3-2*u2+u).addScaledVector(a1[1],-2*u3+3*u2).addScaledVector(v1,u3-u2);const e=u2*(3-2*u);q=a0[2].slerp(a1[2],e);A=P[a0[3]];B=P[a1[3]];w=e;rate=0;if(t>1.00&&t<T_IN+.30){this.carry(p,q,this.LT.load);this.spR.visible=t<T_IN}}
    else if(insp>0){const u=ease(0,.35,it)*(1-ease(2.55,3,it));p.lerp(_a.set(-.17,-.30,-.24),u);q.slerp(E(.2,.35,.7),u);B=P.open;w=u}
    this.wr=damp(this.wr||0,S.wrist?1:0,S.wrist?9:7,dt);const wr=ease(0,1,this.wr);if(wr>.002){p.lerp(_a.set(-.062,.020,-.44),wr);q.slerp(WRQ,wr);if(!B){B=P.fist;w=wr*.62}rate=rate||0}if(draw<1)p.y-=.35*(1-draw);this.rm.color.setScalar(lerp(.30,.62,wr));
    L.elbow.set(lerp(-.25,-.20,wr),lerp(-.46,-.52,wr),lerp(.04,-.16,wr));L.pose(A,B,w,rate?dt:0,rate);
    // hands out in the world: true perspective, attached to the thing itself
    cam.updateMatrixWorld();this.rig.updateMatrix();const inv=_m.copy(cam.matrixWorld).multiply(this.rig.matrix).invert(),iq=_q3.setFromRotationMatrix(inv);
    for(const[n,h,gp,gq]of[['L',L,p,q],['R',this.R,rp,rq]]){const T=H?.[n],W_=this.wp[n];if(T){const lp=_a.copy(T.p).applyMatrix4(inv),lq=_q2.copy(iq).multiply(T.q);if(this.at[n]<.02||!W_.f){W_.p.copy(lp);W_.q.copy(lq)}else{const s=T.snap??1;W_.p.lerp(lp,s);W_.q.slerp(lq,s)}W_.f=T.f;W_.f2=T.f2;W_.c=T.c??1}
      else if(this.at[n]>.01){W_.p.y-=dt*.25;W_.c=damp(W_.c??1,0,9,dt)}
      this.at[n]=damp(this.at[n],T?1:0,T?(T.rate||15):9,dt);if(!T&&this.at[n]<.004)this.at[n]=0;const u=this.at[n],e=u*u*(3-2*u);this.hk[n].value=e;
      if(e>0){gp.lerp(W_.p,e);gp.y+=Math.sin(e*Math.PI)*.012;gq.slerp(W_.q,e);if(W_.f)h.f.forEach((x,i)=>{h.q4(P.open[i],_q);if(W_.f[i])_q.slerp(h.q4(W_.f[i],_q2),W_.c);x.quaternion.slerp(_q,e);h.cur[i].copy(x.quaternion)});h.elbow.set((n==='L'?-1:1)*.26,-.40,.10)}
      h.place(gp,gq)}
    // the limb is good, not perfect: now and then a finger twitches on its own
    if(dt&&(this.twT=(this.twT??30)-dt)<0){this.twT=rnd(25,70);this.tw=.32;this.twF=[3,6,9,12][Math.random()*4|0];this.onTwitch?.()}if(this.tw>0){this.tw-=dt;const a=Math.sin(this.tw*62)*.16*Math.min(1,this.tw*5);for(const j of[0,1])L.f[this.twF+j].quaternion.multiply(_q.setFromAxisAngle(_v.set(0,-1,0),a))}
    if(this.muz.visible&&(this.muz.t-=dt)<0)this.muz.visible=false;this.cap.value=this.muz.visible||cool>.05?.05:.55}
  // left hand through a reload: time, place, turn, finger pose, full stop. Places on the cylinder follow it as it swings.
  reloadKeys(at,RT){const L=this.LT,K=(t,[p,q],f,stop)=>[t,p,q,f,stop],on=(o,r,x=0,y=0,z=0,own)=>{const R=Q().setFromAxisAngle(_v.set(0,0,1),r*1.62),p=V(0,AXIS-PIN,0),d=V(o.p.x+x,o.p.y+y,o.p.z+z);if(own)p.applyQuaternion(R).add(d);else p.add(d).applyQuaternion(R);p.y+=PIN;return at({p,q:own?o.q:R.multiply(o.q)})},low=(t,x,y,z,f)=>{const[,q]=at(L.load);return[t,V(x,y,z),q,f]},c=L.close,r=L.rod,l=L.load;
    return[K(0,at(L.support),'support',1),K(T_OP-.02,on(c,0,-.030,-.010,.0),'close',1),K(T_OP+.13,on(c,1,-.004,0,0),'close'),K(T_EJ-.10,on(r,1,0,0,-.016),'rod',1),K(T_EJ,on(r,1,0,0,0),'rod',1),K(T_EJ+.16,on(r,1,0,0,-.012),'rod'),low(1.00,-.18,-.34,-.24,'load'),low(1.12,-.17,-.35,-.23,'load'),K(T_IN-.24,on(l,1,0,.004,.062,1),'load'),K(T_IN-.12,on(l,1,0,0,.030,1),'load'),K(T_IN,on(l,1,0,0,0,1),'load',1),K(T_IN+.07,on(l,1,0,0,0,1),'load',1),K(T_IN+.20,on(l,1,-.03,-.03,.05,1),'load'),K(T_CL-.14,on(c,1,-.004,0,0),'close',1),K(T_CL,on(c,0,-.026,-.008,0),'close',1),K(RT-.14,at(L.support,-.012,-.008,0),'support'),K(RT,at(L.support),'support',1)]}
  // the speed loader in the hand
  carry(p,q,m){const i=_q.copy(m.q).invert();this.spare.visible=true;this.spare.quaternion.copy(q).multiply(i);this.spare.position.copy(p).sub(_b.copy(m.p).applyQuaternion(this.spare.quaternion))}
  // hp 0..100, secs since midnight. A pale film: figures, a heart line, a bar; amber when hurt
  readout(hp,secs){const t=Math.floor(secs),k=t+'|'+Math.round(hp);if(k===this.rk)return;this.rk=k;const x=this.rc,H=String(Math.floor(t/3600)%24).padStart(2,'0'),M=String(Math.floor(t/60)%60).padStart(2,'0'),S=String(t%60).padStart(2,'0'),ink=hp<35?'#ff9d6b':'#dff3ee',dim=hp<35?'rgba(255,157,107,.62)':'rgba(205,236,230,.62)',f=(w,z)=>`${w} ${z}px "Segoe UI",Inter,system-ui,sans-serif`;
    x.clearRect(0,0,384,576);x.beginPath();x.roundRect(6,6,372,564,34);x.fillStyle='rgba(16,30,32,.34)';x.fill();x.lineWidth=2.5;x.strokeStyle='rgba(205,236,230,.30)';x.stroke();x.textBaseline='alphabetic';
    x.fillStyle=dim;x.font=f(600,30);x.textAlign='left';x.fillText('TIME',36,70);x.fillStyle=ink;x.font=f(600,122);x.fillText(`${H}:${M}`,30,182);x.fillStyle=dim;x.font=f(500,40);x.fillText(`:${S}`,36,238);x.textAlign='right';x.fillText('THU 12',348,238);
    x.fillStyle='rgba(205,236,230,.30)';x.fillRect(36,276,312,2);x.textAlign='left';x.fillStyle=dim;x.font=f(600,30);x.fillText('HEALTH',36,330);x.fillStyle=ink;x.font=f(600,122);x.fillText(String(Math.round(hp)),30,442);
    for(let i=0;i<10;i++){x.fillStyle=i<Math.ceil(hp/10)?ink:'rgba(205,236,230,.18)';x.fillRect(36+i*31.6,486,24,34)}this.rt.needsUpdate=true}
  flash(){const m=this.muz;m.visible=true;m.t=.032;m.rotation.z=rnd(0,6);m.scale.setScalar(rnd(.6,1.15))}
}
// palm to the face, fingers up and a little inwards
const WRQ=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0,0,1),V(-1,0,0),V(0,-1,0))).premultiply(E(-.10,.16,-.30));
const FLAT=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0,0,-1),V(1,0,0),V(0,-1,0)));
export const T_OP=.26,T_EJ=.68,T_IN=1.62,T_CL=2.16;const PIN=.0042,AXIS=.0285;const _q3=Q(),_a=V(),_b=V(),_m=new THREE.Matrix4();

const PC=V(-.021,0,-.062),HOOK=V(-.024,.004,-.105);
// wrist place for a hand laid on a surface (or hooked over it): point, outward normal, preferred finger direction
export function onSurface(side,p,n,f,hook){const s=side==='L'?-1:1,F=f.clone().addScaledVector(n,-f.dot(n));if(F.lengthSq()<.01)F.set(0,1,0).addScaledVector(n,-n.y);F.normalize();const Z=F.clone().negate(),X=n.clone().multiplyScalar(s),Yy=V().crossVectors(Z,X),q=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,Yy,Z)),c=(hook?HOOK:PC).clone();c.x*=s;return{p:p.clone().addScaledVector(n,.004).sub(c.applyQuaternion(q)),q}}
// wrist place for a fitted grip on an object
export function onItem(side,g,op,oq){const m=side==='L'?-1:1,p=V(g.p[0]*m,g.p[1],g.p[2]).applyQuaternion(oq).add(op),q=Q().copy(oq).multiply(Q(g.q[0],g.q[1]*m,g.q[2]*m,g.q[3]));return{p,q,f:g.f}}
