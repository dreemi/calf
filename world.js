// Floors 57 to 59 and the city around them: materials, baked and switchable light, fog, rain, traffic, searchlight; answers "where is the floor / what blocks me".
import * as THREE from 'three';
import{GLTFLoader}from'three/addons/loaders/GLTFLoader.js';
import{computeBoundsTree,acceleratedRaycast}from'three-mesh-bvh';
import{STYLE}from'./style.js';
THREE.BufferGeometry.prototype.computeBoundsTree=computeBoundsTree;THREE.Mesh.prototype.raycast=acceleratedRaycast;
export const V=(x,y,z)=>new THREE.Vector3(x,y,z),lerp=THREE.MathUtils.lerp,clamp=THREE.MathUtils.clamp,damp=THREE.MathUtils.damp,rnd=(a,b)=>a+Math.random()*(b-a);
const lin=(...c)=>new THREE.Color(...c),S=STYLE;
export const LOGIC=3;                              // layer for meshes that exist only to be hit by rays; they are drawn in batches
// texture set, metalness, tint, roughness factor
const KINDS={pebble:['pebble',0,[1.35,1.35,1.35],1],dcarp:['dcarp',0,[1.25,1.25,1.25],1],carpet:['carpet',0,[1.75,1.8,1.9],1],stone:['stone',0,[1.5,1.5,1.55],1],rubber:['rubber',0,[1,1,1],1],ceil:['ceil',0,[.92,.94,.95],1],wall:['wall',0,[1,1,1],1],desk:['desk',0,[1,1,1],1],metal:['metal',0,[1,1,1],1],plastic:['wall',0,[.80,.80,.78],.7],steel:['steel',1,[1,1,1],1],conc:['conc',0,[1,1,1],1],walnut:['walnut',0,[.60,.68,.74],1],fix:['wall',0,[1.25,1.27,1.27],.8]};
// light groups: r = displays, g = ceiling lights, b = desk lamps, a = candles.  One map per storey: the courtyard shares its plan with the ring, the dining room has its own half
const GRP=`uniform sampler2D tAm;uniform vec4 amB;uniform vec3 cS,cO,cL,cB;
vec4 amv(vec3 w){vec2 u=clamp((w.xz-amB.xy)/amB.zw,.005,.995);u.y=u.y*.5+step(3.5,w.y)*.5;return texture2D(tAm,u);}
vec3 grp(vec4 c,vec3 w){vec4 a=amv(w);return c.r*a.r*cS+c.g*a.g*cO+c.b*a.b*cL+c.a*a.a*cB;}
`,DEC='16.-13.';
export class World{
  constructor(renderer,scene,aniso){Object.assign(this,{r:renderer,scene,aniso,T:{},solid:[],zones:{},env:{},envL:{},dynM:[],floors:[],breach:[],glassM:[]});this.gltf=new GLTFLoader();this.time={value:0};this.px={value:720};this.sun=V(.2,-.3,-1).normalize()}
  tex(n,srgb,o={}){return new THREE.TextureLoader().loadAsync(n).then(t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.flipY=false;t.anisotropy=this.aniso;if(srgb)t.colorSpace=THREE.SRGBColorSpace;Object.assign(t,o);return this.T[n.split('.')[0]]=t})}
  async load(tick){
    const jobs=[],raw={generateMipmaps:false,minFilter:THREE.LinearFilter,channel:1};
    for(const s of['pebble','dcarp','carpet','stone','rubber','ceil','wall','desk','metal','steel','conc','walnut','prop','glove','sleeve','limb'])for(const k of'cno')jobs.push(this.tex(`${s}_${k}.jpg`,k==='c'));
    for(const n of['art','scr_a','scr_b','skin_c'])jobs.push(this.tex(n+'.jpg',true));for(const n of['skin_n','skin_o','crk','crk_n'])jobs.push(this.tex(n+'.jpg'));jobs.push(this.tex('macro.jpg'),this.tex('scr_m.png',false,{generateMipmaps:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,anisotropy:1}),...['lightmap','lamps','bill'].map(n=>this.tex(n+'.jpg',false,raw)));
    const g=['level','props'].map(n=>this.gltf.loadAsync(n+'.glb')),js=['level','vol','arms','props','grips','rev'].map(n=>fetch(n+'.json').then(r=>r.json()));
    const all=[...jobs,...g,...js];let n=0;all.forEach(p=>p.then(()=>tick(++n/all.length)));await Promise.all(all);
    [this.level,this.propsG]=await Promise.all(g);[this.data,this.volD,this.arms,this.propsD,this.grips,this.rev]=await Promise.all(js);this.build()}
  build(){const{data,scene}=this;this.volume();const mm=c=>[Math.min(c[0],c[3]),Math.min(c[1],c[4]),Math.min(c[2],c[5]),Math.max(c[0],c[3]),Math.max(c[1],c[4]),Math.max(c[2],c[5])];this.cols=data.col.map(mm);this.pcol=data.pcol.map(mm);
    this.boxes={};for(const k in data.rooms){const b=mm(data.rooms[k]);this.boxes[k]=[b.slice(0,3),b.slice(3)]}this.boxes.X=[[-60,-9,-90],[80,40,60]];
    const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(this.T.lightmap.image,0,0,1024,1024);this.lmData=x.getImageData(0,0,1024,1024).data;
    const ms=[];this.level.scene.updateMatrixWorld(true);this.level.scene.traverse(o=>o.isMesh&&ms.push(o));const mats={};
    for(const o of ms){const[kind,z]=o.material.name.split('@'),w=o.matrixWorld.clone();
      o.material=kind==='art'||kind==='arte'?mats[kind+z]||=this.mat(kind,z):kind==='tick'?this.tickM||=this.tickMat():kind==='led'?this.ledM||=this.ledMat():mats[kind+z]||=this.mat(kind,z);o.receiveShadow=true;o.castShadow=kind!=='led'&&kind!=='tick';if(['carpet','pebble','dcarp','stone','rubber'].includes(kind))this.floors.push(o);
      (this.zones[z]||=new THREE.Group()).add(o);o.position.set(0,0,0);o.matrixAutoUpdate=false;o.matrix.copy(w);o.kind=kind;o.zone=z;o.geometry.computeBoundsTree();this.solid.push(o)}
    for(const z in this.zones)scene.add(this.zones[z]);scene.updateMatrixWorld(true);
    // the searchlight: off most of the time, then it sweeps in through the south windows with live shadows
    const L=this.sunL=new THREE.DirectionalLight(new THREE.Color(...S.sweep.col),0);L.castShadow=true;const cam=L.shadow.camera;cam.left=-21;cam.right=21;cam.top=9;cam.bottom=-9;cam.near=2;cam.far=70;L.shadow.bias=-.0005;L.shadow.normalBias=.02;L.shadow.radius=2;L.shadow.autoUpdate=false;L.shadow.needsUpdate=true;scene.add(L,L.target);
    const roof=new THREE.Mesh(new THREE.BoxGeometry(33,.3,51.2),new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));roof.position.set(16,3.24,-25);roof.castShadow=true;scene.add(roof);
    this.holoG=new THREE.Group();this.holoK={value:0};this.city();this.rain();this.shafts();this.craft()}
  // ---- light grid and the map of what is switched on
  volume(){const d=this.volD,t=k=>{const x=new THREE.Data3DTexture(Uint8Array.from(atob(d[k]),c=>c.charCodeAt(0)),...d.n);x.format=THREE.RGBAFormat;x.type=THREE.UnsignedByteType;x.minFilter=x.magFilter=THREE.LinearFilter;x.unpackAlignment=1;x.needsUpdate=true;return x};
    this.volRaw=Uint8Array.from(atob(d.a),c=>c.charCodeAt(0));this.volC=Uint8Array.from(atob(d.c),c=>c.charCodeAt(0));
    const AW=this.AW=66,AH=this.AH=204;this.am=new Uint8Array(AW*AH*4);const a=this.amT=new THREE.DataTexture(this.am,AW,AH,THREE.RGBAFormat);a.minFilter=a.magFilter=THREE.LinearFilter;a.needsUpdate=true;this.on={};this.src={r:[],b:[],a:[]};
    this.LU={tAm:{value:a},amB:{value:new THREE.Vector4(-.5,-50.5,33,51)},cS:{value:V(...S.light.screens)},cO:{value:V(...S.light.ceiling)},cL:{value:V(...S.light.lamps)},cB:{value:V(1,1,1)},cA:{value:V(...S.light.ambient)}};
    this.VU={vA:{value:t('a')},vB:{value:t('b')},vC:{value:t('c')},vMin:{value:V(...d.min)},vSize:{value:V(...d.size)},...this.LU}}
  // which displays and lamps still burn near each spot; ceiling lights by room
  refreshAlive(){const{am,AW,AH}=this,N=AW*AH,F=this.acc||=[0,1,2].map(()=>[new Float32Array(N),new Float32Array(N)]);
    [[this.src.r,.25,9],[this.src.b,.2,7],[this.src.a,.12,7]].forEach(([S_,e,R],c)=>{const[w,s]=F[c];w.fill(1e-6);s.fill(c===0?.9e-6:0);for(const q of S_){const lv=q.y>3.5?102:0,ci=(q.x+.5)*2,cj=(q.z+50.5)*2;for(let j=Math.max(0,Math.floor(cj-R*2));j<Math.min(102,cj+R*2);j++)for(let i=Math.max(0,Math.floor(ci-R*2));i<Math.min(AW,ci+R*2);i++){const d=((i+.5-ci)**2+(j+.5-cj)**2)/4;if(d>R*R)continue;const k=1/((d+e)*(d+e)),o=(j+lv)*AW+i;w[o]+=k;s[o]+=k*q.v}}});
    if(!this.rm){this.rm=new Array(N);for(let j=0;j<AH;j++)for(let i=0;i<AW;i++)this.rm[j*AW+i]=this.roomAt(-.25+i*.5,-50.25+(j%102)*.5,j<102?1:5)}
    for(let o=0;o<N;o++){am[o*4]=F[0][1][o]/F[0][0][o]*200;am[o*4+1]=(this.on[this.rm[o]]||0)*255;am[o*4+2]=F[1][1][o]/F[1][0][o]*255;am[o*4+3]=F[2][1][o]/F[2][0][o]*255}this.amT.needsUpdate=true}
  amAt(p){const i=clamp((p.x+.5)*2|0,0,this.AW-1),j=clamp((p.z+50.5)*2|0,0,101)+(p.y>3.5?102:0),o=(j*this.AW+i)*4;return[this.am[o]/255,this.am[o+1]/255,this.am[o+2]/255,this.am[o+3]/255]}
  volL(p){const d=this.volD,i=[p.x,p.y,p.z].map((v,k)=>clamp(Math.floor((v-d.min[k])/d.size[k]*d.n[k]),0,d.n[k]-1)),o=((i[2]*d.n[1]+i[1])*d.n[0]+i[0])*4,f=(a,k)=>2**(a[o+k]/255*16-13),U=this.LU,m=v=>(v.value.x+v.value.y+v.value.z)/3,a=this.amAt(p);
    return(f(this.volRaw,0)+f(this.volRaw,1)+f(this.volRaw,2))/3*m(U.cA)+f(this.volC,0)*a[0]*m(U.cS)+f(this.volC,1)*a[1]*m(U.cO)+f(this.volC,2)*a[2]*m(U.cL)+f(this.volC,3)*a[3]*m(U.cB)}
  mat(kind,z){const T=this.T,art=kind.startsWith('art'),[t,metal,tint,rk]=art?['wall',0,[1,1,1],.8]:KINDS[kind],b=this.boxes[z];
    const m=new THREE.MeshStandardMaterial({map:art?T.art:T[t+'_c'],normalMap:art?null:T[t+'_n'],roughnessMap:T[t+'_o'],lightMap:T.lightmap,lightMapIntensity:Math.PI,metalness:metal,roughness:1,color:lin(...(z==='D'||z==='DF')&&kind==='wall'?[.42,.38,.33]:tint)});m.normalScale.set(1,-1);m.shadowSide=THREE.DoubleSide;if(art){m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1}
    const pc={F:[12.6,1.7,-8.3],O:[29.6,1.7,-2.2],M:[25.4,1.8,-13],K:[6,1.7,-18.5],L:[15,1.7,-19.6],V:[23.4,1.7,-18.45],P:[29,1.6,-17],W:[1.25,1.7,-18.5],GW:[1.8,1.6,-36],GE:[29,1.6,-33],GN:[15,1.6,-48.3],A:[15,-1.6,-35],D:[15.5,5.6,-7],DF:[16.4,5.5,-18],C0:[18.5,-3,-23.05],C1:[18.5,1.4,-23.05],C2:[18.5,5.3,-23.05]}[z]||[15,2,6];(this.probe||={})[z]=pc;
    m.userData.u={tMac:{value:T.macro},bMin:{value:V(...b[0])},bMax:{value:V(...b[1])},bPos:{value:V(...pc)},pL:{value:1},fogC:this.fogC||={value:lin(...S.haze.col)},fogD:this.fogD||={value:S.haze.k},tLamp:{value:T.lamps},tBill:{value:T.bill},gl:this.artGlow||={value:S.light.signs},tm:this.time,...this.LU};
    m.defines={...m.defines,['K_'+kind]:1,...(art?{ART:1}:{}),...(z==='X'?{EXT:1}:{})};
    m.onBeforeCompile=s=>{Object.assign(s.uniforms,m.userData.u);
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;varying vec3 vN2;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vN2=normalize(mat3(modelMatrix)*objectNormal);');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vW,vN2;uniform sampler2D tMac,tLamp,tBill;uniform vec3 bMin,bMax,bPos,fogC,cA;uniform float pL,fogD,gl,tm;${GRP}`)
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec3 orm=texture2D(roughnessMap,vRoughnessMapUv).rgb;vec2 mu=abs(vN2.y)>.6?vW.xz:abs(vN2.x)>.6?vW.zy:vW.xy;vec3 mac=texture2D(tMac,mu*.17+.13).rgb;float mic=texture2D(tMac,mu*1.9).b,dist=distance(vW,cameraPosition);
        #ifndef ART
          diffuseColor.rgb*=mix(.84,1.12,mac.r)*(1.+(mic-.5)*.16);
        #endif
        #ifdef K_carpet
          float wear=smoothstep(.46,.66,mac.g+(mic-.5)*.1);diffuseColor.rgb*=mix(1.,1.45,wear*.6);float stain=smoothstep(.70,.78,texture2D(tMac,mu*.41).r);diffuseColor.rgb*=1.-.45*stain;
        #endif
        #ifdef K_ceil
          float damp=smoothstep(.70,.80,texture2D(tMac,vW.xz*.071+.37).r);diffuseColor.rgb*=1.-damp*vec3(.16,.27,.42);
        #endif
        #if defined(K_wall)||defined(K_plastic)
          float scuff=smoothstep(.55,.0,vW.y+(mic-.5)*.7);diffuseColor.rgb*=1.-.30*scuff*smoothstep(.35,.7,mac.g);
        #endif`)
      .replace('#include <roughnessmap_fragment>',`float roughnessFactor=clamp(orm.g*${rk.toFixed(2)},.04,1.);
        #ifdef K_stone
          roughnessFactor=mix(roughnessFactor,.42,smoothstep(.5,.72,mac.g+(mic-.5)*.2)*.7);
        #endif
        #ifdef K_desk
          roughnessFactor=clamp(roughnessFactor+(mac.g-.5)*.35+(mic-.5)*.12,.14,.8);
        #endif`)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=metalness*orm.b;')
      .replace('#include <emissivemap_fragment>',`
        #ifdef K_fix
          {float g=amv(vW).g;float hy=vW.y>6.95?vW.y-4.3:vW.y>5.?vW.y-3.9:vW.y;totalEmissiveRadiance+=vec3(1.,.97,.90)*g*smoothstep(3.045,3.068,hy)*7.;}
        #endif
        #ifdef K_arte
          totalEmissiveRadiance+=diffuseColor.rgb*gl;diffuseColor.rgb*=.1;
        #endif`)
      .replace('#include <lights_fragment_maps>',`
        vec3 lb=exp2(texture2D(lightMap,vLightMapUv).rgb*${DEC})*cA;vec4 lg=vec4(exp2(texture2D(tLamp,vLightMapUv).rgb*${DEC}),exp2(texture2D(tBill,vLightMapUv).r*${DEC}));vec3 lmI=(lb+grp(lg,vW))*lightMapIntensity;irradiance+=lmI;
        #if defined(USE_ENVMAP)&&!defined(EXT)
          vec3 rv=reflect(-geometryViewDir,geometryNormal);rv=normalize(mix(rv,geometryNormal,pow4(material.roughness)));rv=(vec4(rv,0.)*viewMatrix).xyz;vec3 f1=(bMax-vW)/rv,f2=(bMin-vW)/rv,fm=max(f1,f2);float fd=max(min(min(fm.x,fm.y),fm.z),0.);
          radiance+=textureLod(envMap,vW+rv*fd-bPos,roughnessToMip(material.roughness)).rgb*clamp(.25+dot(lmI,vec3(.33))/pL,.10,1.6);
        #endif`)
      .replace('#include <opaque_fragment>',`outgoingLight=mix(outgoingLight,fogC,1.-exp(-max(dist-2.,0.)*fogD));\n#include <opaque_fragment>`)};
    m.customProgramCacheKey=()=>'w'+kind+(z==='X');return m}
  // the ticker round the main floor: rows of three-colour lamps, one long sentence of prices, invented companies
  tickMat(){const W_=4096,c=document.createElement('canvas');c.width=W_;c.height=64;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#000';x.fillRect(0,0,W_,64);x.font='bold 52px "Arial Narrow",Arial,sans-serif';x.textBaseline='middle';let X=10,sd=9;const R=()=>(sd=(sd*16807)%2147483647)/2147483647,N=['HVNC','KLKP','NDLX','SEAW','LBRC','OAFR','TRVW','GRNL','MTHK','VLTC','PRSM','HE3F','DUCK','BKWH','CRWN','EASTR','ORRY','FJRD','LMNT','QUIL','TOLL','WREN','ZINC','ASHB','DOVR'];
    for(let i=0;X<W_-330;i++){const up=R()<.55,p=(4+R()**3*900).toFixed(2),d=(R()*R()*9).toFixed(2),put=(t,k,g)=>{x.fillStyle=k;x.fillText(t,X,34);X+=x.measureText(t).width+g};put(N[i%N.length],'#ff9a1e',16);put(p,'#ff9a1e',14);put((up?'\u25B2':'\u25BC')+d,up?'#27e04a':'#ff2a18',54)}this.tickW=X;
    const t=new THREE.CanvasTexture(c);t.wrapS=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.flipY=false;const L=this.data.ticker.len,per=X/64*.72,k=Math.max(1,Math.round(L/per));
    return new THREE.ShaderMaterial({uniforms:{t:this.time,m:{value:t},K:{value:V(1/per,X/W_,.42)},g:{value:S.light.ticker}},vertexShader:'varying vec2 u;varying float D;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);D=-p.z;gl_Position=projectionMatrix*p;}',
      fragmentShader:`varying vec2 u;varying float D;uniform sampler2D m;uniform vec3 K;uniform float t,g;void main(){const float P=.72/24.;vec2 q=vec2(u.x+t*K.z,u.y*.72)/P;vec2 c=floor(q)+.5;vec2 fw=fwidth(q);float a=clamp(max(fw.x,fw.y)*1.1-.2,0.,1.);vec2 s=mix(c,q,a)*P;vec2 tu=vec2(fract(s.x*K.x)*K.y,s.y/.72);vec3 col=textureGrad(m,tu,vec2(P*.6*K.x*K.y,0.),vec2(0.,P*.6/.72)).rgb;float d=length(fract(q)-.5);float dot_=mix(smoothstep(.46,.26,d)*2.1,.95,a);col=col*dot_*g+vec3(.006,.005,.004)*mix(smoothstep(.46,.3,d),.5,a);gl_FragColor=vec4(col,1.);}`})}
  // status lights on the racks
  ledMat(){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{t:this.time},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 u;uniform float t;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){vec2 g=vec2(u.x*22.,(1.-fract(u.y))*27.);vec2 i=floor(g),f=fract(g)-vec2(.5,.45);float col=mod(i.x,22.),r=h(i);float bay=step(2.5,mod(i.y,4.));float on=step(.72+.2*bay,r)*step(col,19.);float bl=step(.35,h(vec2(floor(t*(2.+9.*r)+r*40.),r*91.)));vec2 px=f*vec2(.0245,.0733)*vec2(1.,1.);float d=length(px);float a=smoothstep(.0021,.0012,d)+.07*smoothstep(.011,.0,d);vec3 c=r>.93?vec3(1.,.42,.06):r>.75?vec3(.15,1.,.35):vec3(.12,.55,1.);gl_FragColor=vec4(c*a*on*mix(.12,1.,bl)*4.5,1.);}`})}
  // ---- the city, 230 m below and all around
  city(){const sc=this.scene,T=this.T,U=this.cityU={t:this.time,mac:{value:T.macro},glow:{value:lin(...S.city.glow)},high:{value:lin(...S.city.high)},fk:{value:S.city.fog}};
    const FOGF=`const vec3 fogB=vec3(.0098,.0100,.0112);uniform vec3 glow,high;uniform float fk;vec3 hz(vec3 d){float h=d.y;return mix(glow*(1.+1.2*smoothstep(-.05,-.8,h)),high,smoothstep(-.10,.42,h));}vec3 haze(vec3 c,vec3 w){vec3 v=w-cameraPosition;float D=length(v);float low=smoothstep(40.,-230.,w.y);float gf=exp(-max(w.y+230.,0.)/34.);return mix(c,mix(hz(v/D),fogB,gf*.75),1.-exp(-D*fk*(1.+1.6*low+3.2*gf)));}`;this.FOGF=FOGF;
    const sky=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:U,vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',fragmentShader:`varying vec3 d;uniform sampler2D mac;uniform float t;${FOGF}void main(){vec3 v=normalize(d);float h=max(v.y,0.);vec2 q=v.xz/(h+.18);float c=texture2D(mac,q*.05+t*.0012).r*.6+texture2D(mac,q*.16+.3-t*.002).g*.4;vec3 k=hz(v);k+=glow*.8*smoothstep(.40,.66,c)*smoothstep(.02,.25,h)*exp(-h*1.6);k*=mix(1.,.6,smoothstep(.55,.35,c)*smoothstep(0.,.3,h));gl_FragColor=vec4(k,1.);}`});
    const s=this.skyMesh=new THREE.Mesh(new THREE.SphereGeometry(50,32,16),sky);s.frustumCulled=false;s.renderOrder=-5;sc.add(s);
    // seeded towers: setbacks, a clear strip to the south for the wall screen
    let sd=58;const R=()=>(sd=(sd*16807)%2147483647)/2147483647,B=[],bea=[];const tower=(x,z,w,d,top,cr=R())=>{let y0=-232,y=top-R()*20-14*(cr>.5);const seed=R();const n=1+(R()*3|0);let W=w,D=d;for(let i=0;i<n;i++){const y1=i===n-1?top:lerp(-120,top,(i+1)/n*.9+.08);B.push([x,(y0+y1)/2,z,W,y1-y0,D,seed,cr]);W*=.66+R()*.2;D*=.66+R()*.2;y0=y1}if(cr>.62){B.push([x,top+9,z,1.1,18,1.1,0,2]);bea.push([x,top+18.5,z])}else if(top>20)bea.push([x-w*.2,top+1.2,z-d*.2])};
    const near=[[-46,34,30,30,64],[-8,66,34,26,96],[52,52,30,30,40],[92,20,34,34,88],[88,-38,30,30,20],[-54,-14,26,34,30],[30,96,30,30,18],[66,104,36,34,130],[-60,90,40,30,20],[-96,40,34,40,120],[-100,-30,30,30,70],[130,70,40,40,30],[16,-112,40,30,60],[70,-120,40,36,110],[-40,-104,34,30,90],[8,86,56,30,70]];for(const a of near)tower(a[0],a[1],a[2],a[3],a[4]);
    for(let i=0;i<330;i++){const a=R()*6.283,r=150+R()**1.5*900,x=16+Math.cos(a)*r,z=-11+Math.sin(a)*r;tower(x,z,20+R()*34,20+R()*34,-190+R()**2.2*290+(r<300?26:0))}
    const g=new THREE.BoxGeometry(1,1,1),im=this.towers=new THREE.InstancedMesh(g,new THREE.ShaderMaterial({uniforms:U,vertexShader:'varying vec3 w,n;varying vec4 s;varying vec3 hs;attribute vec4 dat;void main(){vec4 p=instanceMatrix*vec4(position,1.);w=p.xyz;n=normal;s=dat;hs=vec3(length(instanceMatrix[0]),length(instanceMatrix[1]),length(instanceMatrix[2]))*(position+.5);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader:`varying vec3 w,n,hs;varying vec4 s;uniform sampler2D mac;uniform float t;${FOGF}float h(vec2 p){uvec2 q=uvec2(ivec2(floor(p*8.)));q=q*1664525u+1013904223u;q.x+=q.y*1664525u;q.y+=q.x*1664525u;q=q^(q>>16u);q.x+=q.y*1664525u;return float(q.x>>8u)/16777216.;}
        void main(){vec3 c;float D=distance(w,cameraPosition);if(abs(n.y)>.5)c=vec3(.004)+glow*.05;else{float u=abs(n.x)>.5?hs.z:hs.x;float ty=s.x;float pw=mix(1.5,3.4,fract(ty*7.3)),ph=mix(3.5,4.3,fract(ty*3.1));vec2 g=vec2(u/pw,w.y/ph),i=floor(g),f=fract(g);float fl=h(vec2(i.y,ty*99.)),fm=step(.962,h(vec2(i.y*1.3+5.,ty*57.)))*step(.35,fract(ty*23.1)),lit=max(step(1.-.012,h(i+ty*313.)),fm*step(.30,h(i*1.9+ty*71.)));float vert=fract(ty*5.7);float wx=smoothstep(.06,.10,f.x)*smoothstep(.94,.90,f.x),wy=vert>.5?smoothstep(.02,.05,f.y)*smoothstep(.98,.95,f.y):smoothstep(.22,.26,f.y)*smoothstep(.90,.86,f.y);
            vec2 fw=fwidth(g);float aa=clamp(max(fw.x,fw.y)*1.3,0.,1.);float m=mix(wx*wy,.62,aa);float hh=h(i*1.7+ty*31.);vec3 tone=fm>.5?mix(vec3(.30,.46,.56),vec3(.42,.52,.55),hh):hh<.6?vec3(1.,.70,.42):vec3(.80,.88,1.);float room=mix(.35+.75*f.y+.35*step(.62,h(floor(g*vec2(4.,1.))+ty)),.9,aa);float bri=fm>.5?mix(.05,.22,h(i*3.1+7.))*mix(1.2,.5,f.y):mix(.12,.55,h(i*3.1+7.))*room;
            float litA=mix(lit,max(.012,fm*.7),smoothstep(.45,1.,aa));c=tone*litA*bri*m*1.15;vec3 wall=mix(vec3(.020,.021,.024),vec3(.036,.028,.024),fract(ty*17.));wall*=.6+.8*texture2D(mac,vec2(u,w.y)*.02).r;c+=wall*(glow*2.4+high*2.)*(.6+.4*n.z)*mix(1.,.35,m)*(1.+1.6*smoothstep(-90.,-230.,w.y));c+=m*(1.-lit)*hz(reflect(normalize(w-cameraPosition),n))*.06;
            }
          if(s.y>1.5)c=vec3(.01);gl_FragColor=vec4(haze(c,w),1.);}`}),B.length);
    const dat=new Float32Array(B.length*4),M=new THREE.Matrix4();B.forEach((b,i)=>{M.makeScale(b[3],b[4],b[5]).setPosition(b[0],b[1],b[2]);im.setMatrixAt(i,M);dat.set([b[6],b[7],0,0],i*4)});g.setAttribute('dat',new THREE.InstancedBufferAttribute(dat,4));im.frustumCulled=false;im.renderOrder=-4;sc.add(im);
    const gr=new THREE.Mesh(new THREE.PlaneGeometry(2600,2600).rotateX(-Math.PI/2),new THREE.ShaderMaterial({uniforms:U,vertexShader:'varying vec3 w;void main(){w=position+vec3(0.,-230.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',fragmentShader:`varying vec3 w;uniform float t;uniform sampler2D mac;${FOGF}void main(){vec2 g=w.xz/vec2(62.,84.);vec2 f=abs(fract(g)-.5);float st=max(smoothstep(.40,.44,f.x),smoothstep(.42,.455,f.y));float ln=fract(f.x>.42?w.z*.035+t*.12*sign(fract(g.x)-.5):w.x*.035+t*.10*sign(fract(g.y)-.5));vec3 c=st*(vec3(1.,.62,.32)*.10+vec3(1.,.85,.7)*smoothstep(.955,.985,ln)*.8)+texture2D(mac,w.xz*.004).r*.02;gl_FragColor=vec4(haze(c*1.6,w),1.);}`}));gr.frustumCulled=false;gr.renderOrder=-4;sc.add(gr);this.ground_=gr;
    // fog lying in the streets: slow sheets, one above the other
    const fg=new THREE.PlaneGeometry(2200,2200).rotateX(-Math.PI/2);this.fogs=[-212,-196,-181,-167,-154].map((y,i)=>{const m=new THREE.Mesh(fg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{...U,k:{value:V(.0016+.0004*i,.13*i,.34-.05*i)}},vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',fragmentShader:`varying vec3 w;uniform sampler2D mac;uniform float t;uniform vec3 k;${FOGF}void main(){vec2 q=w.xz*k.x;float a=texture2D(mac,q+k.y+t*.0011).r*.55+texture2D(mac,q*2.7-t*.0017+k.y).g*.45;float D=distance(w,cameraPosition);a=smoothstep(.30,.72,a)*k.z*smoothstep(1100.,300.,D);gl_FragColor=vec4(fogB*1.15,a);}`}));m.position.y=y;m.frustumCulled=false;m.renderOrder=-3;sc.add(m);return m});
    // red beacons, moving traffic at several heights
    const P=[],A=[],C=[];for(const b of bea){P.push(...b);A.push(0,0,0,R());C.push(1,.05,.025,1.7)}for(let i=0;i<190;i++){const ax=R()<.5,y=-226+R()*2,off=(R()*34-17|0)*(y<-200?62:47)+(y>-200?21:0),L=1500,dir=R()<.5?1:-1;P.push(ax?-L/2:off+dir*4,y,ax?off+dir*4:-L/2);A.push(ax?L*dir:0,0,ax?0:L*dir,R());const w=dir>0;C.push(...(w?[1,.9,.75]:[1,.10,.05]),1.1)}
    const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(P,3));pg.setAttribute('a',new THREE.Float32BufferAttribute(A,4));pg.setAttribute('c',new THREE.Float32BufferAttribute(C,4));const pt=new THREE.Points(pg,new THREE.ShaderMaterial({uniforms:{...U,h:this.px},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:`attribute vec4 a,c;uniform float t,h;varying vec4 k;void main(){vec3 p=position;float on=1.;if(length(a.xyz)>1.){float f=fract(a.w*7.+t*(.006+.008*fract(a.w*31.)));p+=a.xyz*(a.x+a.z>0.?f:f);if(a.x+a.z<0.)p-=vec3(a.x,0.,a.z);on=smoothstep(0.,.05,f)*smoothstep(1.,.95,f);}else on=.25+.75*step(.5,fract(t*.55+a.w));vec4 q=viewMatrix*vec4(p,1.);float D=length(q.xyz);k=vec4(c.rgb*on*c.a*exp(-D*.0022),1.);gl_PointSize=clamp(h*.9/D*c.a,1.4,16.);gl_Position=projectionMatrix*q;}`,fragmentShader:'varying vec4 k;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(k.rgb*(smoothstep(.5,.1,r)+.25*(1.-r)*(1.-r)*step(r,1.)),1.);}'}));pt.frustumCulled=false;pt.renderOrder=-2;sc.add(pt);this.traffic=pt}
  // candle flames waver, displays breathe a little
  tickCity(t,dt){const b=this.LU.cB.value,c=S.light.candle,k=1+.07*Math.sin(t*9.1)+.05*Math.sin(t*15.7+1)+.06*Math.sin(t*3.3+Math.sin(t*1.7)*2);b.set(c[0]*k,c[1]*k*.98,c[2]*k*.95);const s=S.light.screens,n=1+.03*Math.sin(t*2.3)+.025*Math.sin(t*7.1+1);this.LU.cS.value.set(s[0]*n,s[1]*n,s[2]*n)}
  // ---- rain outside
  rain(){const n=2600,p=new Float32Array(n*6),e=new Float32Array(n*2);for(let i=0;i<n;i++){const a=[Math.random(),Math.random(),Math.random()];p.set([...a,...a],i*6);e[i*2]=0;e[i*2+1]=1}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('e',new THREE.BufferAttribute(e,1));
    this.rainM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:this.time,cp:{value:V()},c:{value:V(.032,.034,.038)},cB:{value:V(0,0,0)},sw:this.swU={value:0}},vertexShader:`attribute float e;uniform float t;uniform vec3 cp;varying float o;void main(){vec3 b=vec3(26.,18.,26.);vec3 q=vec3(position.x+t*.06,position.y-t*(1.0+.35*position.z),position.z+t*.03);vec3 w=fract(q-cp/b+.5)*b-b*.5+cp;w+=vec3(.05,.62,.03)*e*(.6+.6*position.x);float ins=step(-.25,w.x)*step(w.x,32.25)*step(-50.3,w.z)*step(w.z,.25)*step(w.y,3.4)+step(3.75,w.x)*step(w.x,28.25)*step(-14.2,w.z)*step(w.z,.25)*step(3.3,w.y)*step(w.y,7.6)+step(12.8,w.x)*step(w.x,20.2)*step(-24.3,w.z)*step(w.z,-13.9)*step(3.3,w.y)*step(w.y,7.6);vec4 v=viewMatrix*vec4(w,1.);o=(1.-ins)*(1.-e*.8)*smoothstep(13.,5.,length(v.xyz));gl_Position=ins>.5?vec4(2.,2.,2.,1.):projectionMatrix*v;}`,fragmentShader:'varying float o;uniform vec3 c,cB;uniform float sw;void main(){gl_FragColor=vec4((c+cB*.10+sw*.25)*o,1.);}'});const m=this.rainL=new THREE.LineSegments(g,this.rainM);m.frustumCulled=false;m.renderOrder=3;this.scene.add(m)}
  // light beams through every south window while the searchlight is on
  shafts(){const v=[],u=[],q=(a,b)=>{for(const[p,s,t]of[[a,0,0],[b,1,0],[b,1,1],[a,0,0],[b,1,1],[a,0,1]]){v.push(p.x,p.y,p.z);u.push(s,t)}};for(const p of this.data.panes){if(p[6]!=='ext'||p[0]!=='y'||p[1]!==0||p[4]>3)continue;const[, ,a,b,y0,y1]=p;for(let i=1;i<6;i++){const X=lerp(a,b,i/6);q(V(X,y0,-.1),V(X,y1,-.1))}for(let i=1;i<7;i++){const Y=lerp(y0,y1,i/7);q(V(a,Y,-.1),V(b,Y,-.1))}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));this.shaft=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{d:this.shD={value:V(0,-.3,-1)},k:this.shK={value:0},c:{value:V(...S.sweep.col)}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,vertexShader:'varying vec2 u;varying float z,y;uniform vec3 d;void main(){u=uv;vec3 p=position+d*uv.y*8.;y=p.y;vec4 q=modelViewMatrix*vec4(p,1.);z=-q.z;gl_Position=projectionMatrix*q;}',fragmentShader:'varying vec2 u;varying float z,y;uniform vec3 c;uniform float k;void main(){float a=smoothstep(0.,.35,u.x)*smoothstep(1.,.65,u.x)*(1.-u.y)*(1.-u.y)*smoothstep(.2,1.6,z)*step(0.,y)*step(y,3.);gl_FragColor=vec4(c*a*.010*k,1.);}'}));this.shaft.frustumCulled=false;this.shaft.renderOrder=2;this.shaft.visible=false;this.scene.add(this.shaft)}
  // the patrol tiltrotor that carries the searchlight
  craft(){const g=this.ship=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:lin(.012,.014,.018)}),b=(x,y,z,a,c,d,r=0)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(a,c,d),m);o.position.set(x,y,z);o.rotation.z=r;g.add(o);return o};b(0,0,0,9,2.2,2.4);b(5.2,-.3,0,2.6,1.5,1.9);b(-6.5,.8,0,5,.8,.8);b(-8.6,1.6,0,1.1,2.8,4.6);b(0,1.4,0,1.6,.35,12);for(const s of[-1,1]){b(0,1.6,s*6,3.,1.2,1.3);const d=new THREE.Mesh(new THREE.CircleGeometry(3.4,28).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:lin(.05,.055,.065),transparent:true,opacity:.35,side:THREE.DoubleSide,depthWrite:false}));d.position.set(0,2.4,s*6);g.add(d)}
    const dot=(x,y,z,c,s)=>{const o=new THREE.Mesh(new THREE.SphereGeometry(s,8,6),new THREE.MeshBasicMaterial({color:lin(...c)}));o.position.set(x,y,z);g.add(o);return o};this.nav=[dot(0,1.7,-7,[6,.3,.2],.16),dot(0,1.7,7,[.3,6,.8],.16),dot(-9,3.2,0,[8,8,9],.14)];this.lampB=dot(4.6,-1.4,-.4,[60,64,70],.42);
    const c=this.cone=new THREE.Mesh(new THREE.CylinderGeometry(.35,5.2,46,28,1,true).translate(0,-23,0).rotateX(-Math.PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{k:this.shK},vertexShader:'varying float y;varying vec3 n,v;void main(){y=-position.z/46.;vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*p;}',fragmentShader:'varying float y;varying vec3 n,v;uniform float k;void main(){float e=pow(abs(dot(normalize(n),v)),1.6);gl_FragColor=vec4(vec3(.8,.92,1.)*e*(1.-abs(y))*(1.-abs(y))*.16*k,1.);}'}));c.frustumCulled=false;g.visible=c.visible=false;this.scene.add(g,c);this.sweepT=S.sweep.first}
  // returns true while the light is moving so shadows refresh
  tickSweep(dt,t){const W=S.sweep;this.sweepT-=dt;if(this.sweepT>0){this.swU.value=0;return false}const k=-this.sweepT/W.length;if(k>=1){this.sweepT=rnd(...W.every);this.sunL.intensity=0;this.shK.value=0;this.shaft.visible=this.ship.visible=this.cone.visible=false;this.dirF=!this.dirF;return true}
    const f=this.dirF?1-k:k,p=V(lerp(-70,105,f),lerp(9,13,Math.sin(f*3.1)),lerp(33,29,Math.sin(f*Math.PI))),tg=V(lerp(4,30,f)+4*Math.sin(t*.9),.4+1.2*Math.sin(t*.7),-6+3*Math.sin(t*.53)),e=clamp(Math.min(k,1-k)*7,0,1)*smooth(clamp(1-Math.abs(f-.5)*2.6+.45,0,1));
    this.ship.visible=this.cone.visible=this.shaft.visible=true;this.ship.position.copy(p);this.ship.rotation.set(0,this.dirF?Math.PI:0,.05*Math.sin(t));this.cone.position.copy(p).add(V(this.dirF?-4.6:4.6,-1.4,0));this.cone.lookAt(tg);this.cone.rotateY(Math.PI);this.nav[2].visible=t%1.1<.09;const d=tg.clone().sub(this.cone.position).normalize();this.sun.copy(d);const L=this.sunL;L.position.copy(V(15,1.5,-6)).addScaledVector(d,-34);L.target.position.set(15,1.5,-6);L.target.updateMatrixWorld();L.intensity=W.power*e;this.shK.value=e;this.swU.value=e;const h=d.z<-.05?1/-d.z:4;this.shD.value.copy(d).multiplyScalar(Math.min(h,2));return true}
  sweepNow(){this.sweepT=0}
  // ---- reflection probe for every room, taken once
  probes(hide){const r=this.r,ct=new THREE.WebGLCubeRenderTarget(192,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),cc=new THREE.CubeCamera(.05,1500,ct),pg=new THREE.PMREMGenerator(r),buf=new Uint16Array(48*48*4);hide.forEach(o=>o.visible=false);
    // the view out of the windows, for raindrops to bend
    for(const p of this.glassHide||[])p.visible=false;const cw=this.cityCube||=new THREE.WebGLCubeRenderTarget(384,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),c2=new THREE.CubeCamera(1,1500,cw);const zs=Object.values(this.zones),vis=zs.map(z=>z.visible);zs.forEach(z=>z.visible=false);const hh=this.holoG.visible;this.holoG.visible=false;for(const o of this.batches||[])o.visible=false;c2.position.set(16,1.6,6);c2.update(r,this.scene);zs.forEach((z,i)=>z.visible=vis[i]);this.holoG.visible=hh;for(const o of this.batches||[])o.visible=true;for(const m of this.glassM)m.uniforms.tC.value=cw.texture;
    for(const z in this.boxes){if(z==='X')continue;const p=this.probe[z];cc.position.set(...p);cc.update(r,this.scene);this.envT?.[z]?.dispose();const pt=pg.fromCubemap(ct.texture);(this.envT||={})[z]=pt;this.env[z]=pt.texture;let s=0;for(let f=0;f<6;f++){r.readRenderTargetPixels(ct,72,72,48,48,buf,f);for(let i=0;i<buf.length;i+=4)for(let k=0;k<3;k++)s+=Math.min(THREE.DataUtils.fromHalfFloat(buf[i+k]),2)/3}this.envL[z]=Math.max(s/(6*2304),.002)}
    this.env.X=this.env.F;this.envL.X=this.envL.F;hide.forEach(o=>o.visible=true);for(const p of this.glassHide||[])p.visible=true;ct.dispose();pg.dispose();this.setEnv(this.dynM,'F');
    for(const o of this.solid){const m=o.material;if(!m.userData.u)continue;m.envMap=this.env[o.zone];m.userData.u.pL.value=Math.max(this.volL(V(...this.probe[o.zone]))*Math.PI,.004);m.needsUpdate=true}for(const m of this.glassM)m.uniforms.tE.value=this.env[m.zone||'F']}
  lmAt(u,v){const i=((clamp(v,0,.9999)*1024|0)*1024+(clamp(u,0,.9999)*1024|0))*4,f=k=>2**(this.lmData[i+k]/255*16-13);return(f(0)+f(1)+f(2))/3}
  roomAt(x,z,y=1){for(const k in this.boxes){if(k==='X')continue;const[a,c]=this.boxes[k];if(x>=a[0]&&x<=c[0]&&z>=a[2]&&z<=c[2]&&y>=a[1]-.6&&y<=c[1]+.3)return k}return'X'}
  zoneAt(p){const y=p.y+1,r=this.roomAt(p.x,p.z,y);if(r!=='X')return r;let b='F',m=99;for(const k in this.boxes){if(k==='X')continue;const[a,c]=this.boxes[k],d=Math.max(a[0]-p.x,p.x-c[0],0)+Math.max(a[2]-p.z,p.z-c[2],0)+4*Math.max(a[1]-y,y-c[1],0);if(d<m){m=d;b=k}}return b}
  // what can possibly be seen from here: the dining room and the floors below never see each other, desks deep in the south wing never see the main floor
  sees(z,y){const low=y<-1.6;return z==='D'||z==='DF'||z==='C2'?{D:1}:low?{A:1,R:1}:'FOMP'.includes(z)?{Q:1,R:1}:{Q:1,R:1,A:1}}
  groupOf(p){return p.y>3.5?'D':p.y<-.3?'A':p.z>-22?'Q':'R'}
  setView(z,y){const v=this.sees(z,y),k=Object.keys(v).join('');if(k===this.vk)return false;this.vk=k;this.view=v;const D=!!v.D;for(const n in this.zones){if(n==='X')continue;this.zones[n].visible=['D','DF','C2'].includes(n)===D}return true}
  inside(x,z){return this.heights(x,z)[0]>-900}
  // ---- walking
  heights(x,z){const o=[],y=-z;for(const f of SLABS)if(x>=f[0]&&x<=f[2]&&y>=f[1]&&y<=f[3])o.push(f[4]);if(!o.length)return[-999];for(const f of this.data.floors)if(x>=f.x0&&x<=f.x1&&y>=f.y0&&y<=f.y1)o.push(f.z);return o}
  ground(x,z,y,step=.5,raw=false){let b=-1e4,lo=1e4;const H=this.heights(x,z);if(this.tops)for(const t of this.tops(x,z))H.push(t);for(const h of H){if(h<=y+step&&h>b)b=h;if(h<lo)lo=h}return b>-1e4||raw?b:lo}
  collide(p,r,h){for(let k=0;k<3;k++)for(const L of[this.cols,this.pcol,this.dcol||[]])for(const c of L){if(c[4]<p.y+.42||c[1]>p.y+h)continue;const x=clamp(p.x,c[0],c[3]),z=clamp(p.z,c[2],c[5]),dx=p.x-x,dz=p.z-z,d=dx*dx+dz*dz;if(d>=r*r)continue;
      if(d>1e-9){const l=Math.sqrt(d);p.x=x+dx/l*r;p.z=z+dz/l*r}else{const e=[p.x-c[0]+r,c[3]+r-p.x,p.z-c[2]+r,c[5]+r-p.z],m=Math.min(...e);if(m===e[0])p.x-=m;else if(m===e[1])p.x+=m;else if(m===e[2])p.z-=m;else p.z+=m}}
    p.x=clamp(p.x,.35,31.65);p.z=clamp(p.z,-49.65,-.35)}
  move(p,dx,dz,r,h){p.x+=dx;p.z+=dz;this.collide(p,r,h);return Math.max(-4.4,this.ground(p.x,p.z,p.y))}
  // ---- rays
  cast(o,d,far,list=this.solid){const r=this.ray||=(()=>{const q=Object.assign(new THREE.Raycaster(),{firstHitOnly:true});q.layers.enable(LOGIC);return q})();r.set(o,d);r.far=far;return r.intersectObjects(list,false)[0]}
  clear(a,b){const d=b.clone().sub(a),l=d.length();return!this.cast(a,d.divideScalar(l),l-.05)}
  // ---- material for things that move: light grid for the diffuse, room reflections scaled by it, live lamps and searchlight
  dynMat(o,x={}){const m=new THREE.MeshStandardMaterial(o),eL={value:.2};m.userData.eL=eL;m.onBeforeCompile=s=>{Object.assign(s.uniforms,this.VU,{eL});x.proj?.(s);
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWv;').replace('#include <fog_vertex>',`#include <fog_vertex>
        {vec4 q=vec4(transformed,1.);
        #ifdef USE_BATCHING
          q=batchingMatrix*q;
        #endif
        #ifdef USE_INSTANCING
          q=instanceMatrix*q;
        #endif
        vWv=(modelMatrix*q).xyz;}`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nprecision highp sampler3D;varying vec3 vWv;uniform sampler3D vA,vB,vC;uniform vec3 vMin,vSize,cA;uniform float eL;${GRP}`).replace('#include <lights_fragment_maps>',`
        {vec3 vn=(vec4(geometryNormal,0.)*viewMatrix).xyz,vp=clamp((vWv+vn*.12+vec3(${x.off||'0.'})-vMin)/vSize,.002,.998);vec3 A=exp2(texture(vA,vp).rgb*${DEC})*cA,D=texture(vB,vp).rgb*3.-1.5;vec4 C=exp2(texture(vC,vp)*${DEC});vec3 G=grp(vec4(C.r,0.,C.b,C.a),vWv),Oh=grp(vec4(0.,C.g,0.,0.),vWv);
        vec3 vi=((A+G)*max(1.+.9*dot(D,vn),.10)+Oh*(.62+.5*vn.y))*PI;irradiance+=vi;
        #if defined(USE_ENVMAP)
          float vl=dot(A+G+Oh,vec3(.33));radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*clamp(.15+vl/eL,.05,5.);
        #endif
        }`);x.frag?.(s)};
    m.customProgramCacheKey=()=>'d'+(x.key||'');if(x.env!==0)this.dynM.push(m);return m}
  // window glass. ext: rain runs down it and bends the city; both kinds mirror the room behind you
  glass(ext,zone='F'){const m=new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,defines:ext?{EXT:1}:zone==='F'?{BAND:1}:{},uniforms:{t:this.time,tC:{value:null},tE:{value:null},mac:{value:this.T.macro},bn:{value:V(0,0,-15)},bx:{value:V(24,3,0)},bp:{value:V(...this.probe.F)},sw:this.swU,cB:{value:V(0,0,0)}},
      vertexShader:'varying vec3 w,n;varying vec2 u;void main(){u=uv;mat4 M=modelMatrix;\n#ifdef USE_INSTANCING\nM=modelMatrix*instanceMatrix;\n#endif\nw=(M*vec4(position,1.)).xyz;n=normalize(mat3(M)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader:`varying vec3 w,n;varying vec2 u;uniform samplerCube tC;uniform samplerCube tE;uniform sampler2D mac;uniform float t,sw;uniform vec3 bn,bx,bp,cB;
        float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        // one layer of drops sliding down lanes, leaving beads behind; xy = slope, z = wetness
        vec3 run(vec2 p,float k,float sp){vec2 g=p*k;float col=floor(g.x);g.y+=t*sp*(.6+.9*h(vec2(col,3.)))+h(vec2(col,9.))*17.;float row=floor(g.y*.34);vec2 id=vec2(col,row);float r=h(id);if(r<.42)return vec3(0.);float x=fract(g.x)-.5,y=fract(g.y*.34);float wob=.24*sin(y*9.+r*40.)*.6+(r-.7)*.5;float cy=.22+.10*sin(t*1.7*r+r*30.);vec2 d=vec2(x-wob*.5,(y-cy)*2.9);float q=length(d*vec2(1.,.8));float s=.17+.10*r;float a=smoothstep(s,s*.72,q);vec2 nn=-d/s*a;float tr=smoothstep(.10,.0,abs(x-wob*.5))*step(cy,y)*(1.-smoothstep(cy,1.,y));vec2 bd=vec2(x-wob*.5,(fract(y*7.)-.5)*.41);float b=smoothstep(.075,.04,length(bd))*step(cy+.03,y)*(1.-y);return vec3(nn-bd*9.*b,max(a,max(b,tr*.22)));}
        vec3 bead(vec2 p,float k){vec2 g=p*k,i=floor(g);float r=h(i);vec2 d=fract(g)-.5-(vec2(h(i+3.),h(i+7.))-.5)*.6;float life=fract(t*.05*(.4+r)+r*9.);float s=.26*r*smoothstep(0.,.25,life)*smoothstep(1.,.9,life);float a=smoothstep(s,s*.6,length(d))*step(.55,r);return vec3(-d/max(s,.02)*a,a);}
        void main(){vec3 N=n*sign(dot(cameraPosition-w,n)),v=normalize(w-cameraPosition);float c=1.-abs(dot(v,N)),F=.04+.96*c*c*c*c*c;vec3 r=reflect(v,N);vec3 q=min(bx,max(bn,w));vec3 f1=(bx-q)/r,f2=(bn-q)/r,fm=max(f1,f2);float fd=max(min(min(fm.x,fm.y),fm.z),0.);vec3 R=textureLod(tE,q+r*fd-bp,1.).rgb;
        #ifdef EXT
          vec2 p=abs(n.x)>.5?w.zy:w.xy;float D=distance(w,cameraPosition);vec3 a=run(p,9.,1.5)+run(p+7.3,17.,2.2)*.8+bead(p,30.)+bead(p+3.7,62.)*smoothstep(7.,2.,D);float wet=clamp(a.z,0.,1.)*smoothstep(26.,7.,D);vec3 X=abs(n.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.);vec3 dn=normalize(v*1.+(X*a.x+vec3(0.,1.,0.)*a.y)*-.62);vec3 cc=textureLod(tC,dn,1.5).rgb;float film=texture2D(mac,p*.35+vec2(0.,t*.015)).r;vec3 hz_=textureLod(tC,v,4.5).rgb;float ha=.05+.10*smoothstep(.4,.7,film);
          vec3 col=mix(hz_*ha,cc*1.25,wet)+R*F*1.4*(1.-wet*.5)+sw*vec3(.8,.92,1.)*(wet*.16+.02)*max(dot(N,vec3(0.,0.,-1.)),0.);gl_FragColor=vec4(col,clamp(mix(ha,.96,wet)+F*.5,0.,1.));
        #else
          float band=0.;
        #ifdef BAND
          band=smoothstep(1.18,1.2,w.y)*smoothstep(1.30,1.28,w.y);
        #endif
          float st=band*step(.42,fract(w.y*32.))*.16;float sm=smoothstep(.55,.75,texture2D(mac,(abs(n.x)>.5?w.zy:w.xy)*.8).r)*.025;gl_FragColor=vec4(min(R,vec3(.8))*(F*.62+.012)+vec3(st+sm)*.05,clamp(F*.45+st*2.2+sm+.02,0.,1.));
        #endif
        }`});m.zone=zone;const Z=this.boxes[zone];m.uniforms.bn.value.set(...Z[0]);m.uniforms.bx.value.set(...Z[1]);m.uniforms.bp.value.set(...this.probe[zone]);this.glassM.push(m);return m}
  setEnv(ms,z){for(const m of ms){const h=!!m.envMap;m.envMap=this.env[z];m.userData.eL.value=this.envL[z];if(!h)m.needsUpdate=true}}
}
// floor plates in plan: x0, y0, x1, y1, height
const SLABS=[[-.05,-.05,32.05,22.02,0],[-.05,22,3.52,50.05,0],[26.48,22,32.05,50.05,0],[3.5,45.98,26.5,50.05,0],[17.4,22,19.6,24.1,0],[3.5,22,26.5,46,-4.4],[3.95,-.05,28.05,14.1,3.9],[13,14,20,22.1,3.9],[17.4,22,19.6,24.1,3.9]];
const smooth=x=>x*x*(3-2*x);
