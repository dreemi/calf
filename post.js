import * as THREE from 'three';import{STYLE}from'./style.js';const S=STYLE.post,v3=a=>`vec3(${a.map(x=>x.toFixed(3)).join(',')})`;
// One combined pass: lens distortion, motion blur, fringing, bloom, exposure, tone curve, video compression, grain.
const vs=`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export function makePost(r){
  const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),geo=new THREE.PlaneGeometry(2,2),sc=new THREE.Scene(),quad=new THREE.Mesh(geo);quad.frustumCulled=false;sc.add(quad);
  const one=()=>new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false});
  let a=one(),b=one(),first=true,rt;
  const opt={depthTest:false,depthWrite:false,toneMapped:false,vertexShader:vs};
  const mExp=new THREE.ShaderMaterial({...opt,uniforms:{t:{value:null},p:{value:null},k:{value:1},lv:{value:7}},fragmentShader:`varying vec2 u;uniform sampler2D t,p;uniform float k,lv;
    void main(){float s=0.,w=0.;for(int i=0;i<5;i++)for(int j=0;j<5;j++){vec2 q=(vec2(i,j)+.5)/5.;float a=1.-.7*length(q-.5);s+=a*log2(max(dot(min(textureLod(t,q,lv).rgb,vec3(12.)),vec3(.25,.65,.1)),1e-4));w+=a;}
    float l=s/w,o=texture2D(p,vec2(.5)).r;float sp=l>o?1.:.55;gl_FragColor=vec4(mix(o,l,clamp(k*sp,0.,1.)),0.,0.,1.);}`});
  const mOut=new THREE.ShaderMaterial({...opt,uniforms:{t:{value:null},e:{value:null},mv:{value:new THREE.Vector2()},asp:{value:1},time:{value:0},px:{value:new THREE.Vector2()},K:{value:S.K},ads:{value:0},white:{value:0},nk:{value:0}},fragmentShader:`varying vec2 u;uniform sampler2D t,e;uniform vec2 mv,px;uniform float asp,time,K,ads,white,nk;
    float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    vec2 lens(vec2 v){vec2 p=v*2.-1.;vec2 a=p*vec2(asp,1.);float r=dot(a,a)/(asp*asp+1.);return p*(1.+K*r)/(1.+K)*.5+.5;}
    vec3 tone(vec3 x){x=x*(2.43*x+.03)/(x*(2.35*x+.62)+.14);return clamp(x,0.,1.);}
    vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));}
    void main(){vec2 q=lens(u),d=q-.5;float r2=dot(d,d);vec3 c=vec3(0.),w=vec3(0.);float n=h(gl_FragCoord.xy+fract(time)*91.);
      for(int i=0;i<6;i++){float f=(float(i)+n)/6.;vec3 k=max(vec3(1.-f*2.,1.-abs(f*2.-1.),f*2.-1.),.0)+.12;vec2 s=q+mv*(f-.5)+d*r2*(f-.5)*.016;c+=texture2D(t,s).rgb*k;w+=k;}
      c/=w;
      vec3 bl=vec3(0.);for(int i=0;i<4;i++){float l=float(i)+3.;vec2 o=exp2(l)*px*.5;bl+=textureLod(t,q+o,l).rgb+textureLod(t,q-o,l).rgb+textureLod(t,q+vec2(o.x,-o.y),l).rgb+textureLod(t,q+vec2(-o.x,o.y),l).rgb;}
      bl/=16.;vec3 an=vec3(0.);for(int i=-4;i<=4;i++){float f=float(i);an+=textureLod(t,q+vec2(f*f*sign(f)*.0095,0.),4.5).rgb*exp(-abs(f)*.55);}an=max(an/4.2-.55,0.)*vec3(.35,.75,1.)*.16;c=mix(c,bl,${S.bloom.toFixed(3)})+an;
      vec2 g=1.5*px;vec3 nb=(texture2D(t,q+vec2(g.x,0.)).rgb+texture2D(t,q-vec2(g.x,0.)).rgb+texture2D(t,q+vec2(0.,g.y)).rgb+texture2D(t,q-vec2(0.,g.y)).rgb)*.25;
      c=max(c+clamp((c-nb)*.35,-.25*c,.25*c),0.);
      float le=clamp(texture2D(e,vec2(.5)).r,-7.6,2.4),ex=.165/exp2(le)*exp2(.23*min(le+1.4,0.)); c=c*ex+white;
      c*=mix(1.,${S.vig.toFixed(2)},smoothstep(.12,.62,r2));
      c=tone(c);float y=dot(c,vec3(.3,.59,.11));c=mix(vec3(y),c,${S.sat.toFixed(2)});c=max(c,0.);c=mix(c*${v3(S.shadow)},c*${v3(S.high)},smoothstep(.06,.55,y));
      c=enc(c);vec2 bk=floor(gl_FragCoord.xy/8.);float dk=1.-smoothstep(.0,.45,y);c+=(h(bk+floor(time*12.))-.5)*.010*dk;
      c+=(h(gl_FragCoord.xy+floor(time*30.)*17.)-.5)*mix(.026,.060,dk)*${S.grain.toFixed(2)};gl_FragColor=vec4(c,1.);}`});
  const draw=(m,t)=>{quad.material=m;r.setRenderTarget(t);r.render(sc,cam)};
  return{u:mOut.uniforms,get rt(){return rt},
    size(w,h,s){rt?.dispose();rt=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples:s,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter});mOut.uniforms.px.value.set(1/w,1/h);mExp.uniforms.lv.value=Math.max(0,Math.log2(Math.max(w,h))-3.2)},
    run(dt,time){mExp.uniforms.t.value=rt.texture;mExp.uniforms.p.value=a.texture;mExp.uniforms.k.value=first?1:1-Math.exp(-dt*3.2);first=false;draw(mExp,b);[a,b]=[b,a];
      mOut.uniforms.t.value=rt.texture;mOut.uniforms.e.value=a.texture;mOut.uniforms.time.value=time%100;draw(mOut,null)},
    snap(){first=true}};
}
