// Recorded sounds, played through the echo of whichever room you are standing in.
import*as THREE from'three';
let ac,D,B={},out,sfxBus,amb,wet,cur=null,zone='',raw=null,cam=null,W=null,ringF,loops={};const last={};
export async function loadAudio(){const j=await(await fetch('snd.json')).json();raw={j};await Promise.all(['shots','snd','ir'].map(async n=>raw[n]=await(await fetch(n+'.ogg')).arrayBuffer()))}
export async function initAudio(c,w){cam=c;W=w;if(ac){ac.resume();return}ac=new AudioContext({latencyHint:'interactive'});ac.resume();D=raw.j;
  out=ac.createDynamicsCompressor();out.threshold.value=-9;out.knee.value=8;out.ratio.value=9;out.attack.value=.0015;out.release.value=.14;const master=ac.createGain();master.gain.value=.95;ringF=ac.createBiquadFilter();ringF.type='lowpass';ringF.frequency.value=20000;out.connect(ringF).connect(master).connect(ac.destination);
  sfxBus=ac.createGain();sfxBus.connect(out);amb=ac.createGain();amb.connect(out);wet=ac.createGain();wet.gain.value=1;
  await Promise.all(['shots','snd','ir'].map(async n=>B[n]=await ac.decodeAudioData(raw[n])));raw=null;zone='';setZone('F');
  for(const n of['rainw','rainout','hvac'])loop(n,0)}
// swap in the echo of a new room
export function setZone(z){z=D?.alias?.[z]||z;if(!B.ir||z===zone||!D.ir[z])return;zone=z;const[o,d]=D.ir[z],R=B.ir.sampleRate,n=Math.floor(d*R),b=ac.createBuffer(2,n,R);for(let c=0;c<2;c++)b.copyToChannel(B.ir.getChannelData(c).subarray(Math.floor(o*R),Math.floor(o*R)+n),c);
  const v=new ConvolverNode(ac,{disableNormalization:true,buffer:b}),g=ac.createGain(),t=ac.currentTime;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(D.irg/.95,t+.25);wet.connect(v).connect(g).connect(out);if(cur){const c=cur;c.g.gain.cancelScheduledValues(t);c.g.gain.setValueAtTime(c.g.gain.value,t);c.g.gain.linearRampToValueAtTime(0,t+.35);setTimeout(()=>{try{wet.disconnect(c.v)}catch{}c.v.disconnect();c.g.disconnect()},1500)}cur={v,g}}
const pick=(n,l)=>{let i=Math.floor(Math.random()*l.length);if(l.length>1&&i===last[n])i=(i+1)%l.length;last[n]=i;return l[i]};
function voice(p){const g=ac.createGain();if(!p){g.connect(sfxBus);return{g,w:.35,d:1}}
  const d=p.distanceTo(cam.position),pn=new PannerNode(ac,{panningModel:'HRTF',distanceModel:'inverse',refDistance:1.3,rolloffFactor:.9});const v=p.clone().sub(cam.position).applyQuaternion(cam.quaternion.clone().invert());pn.positionX.value=v.x;pn.positionY.value=v.y;pn.positionZ.value=v.z;
  // walls in the way take the top end off
  let tail=pn;if(d>1.2&&W&&!W.clear(cam.position,p.clone().lerp(cam.position,Math.min(.15/d,.5)))){const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=900;pn.connect(f);tail=f}
  g.connect(pn);tail.connect(sfxBus);return{g,pn,w:.55/(1+d*.05),d}}
export const snd={
  play(n,{p=null,vol=1,rate=1,at=0,wetK=1}={}){if(!B.snd||!D.snd[n]||vol<.01)return;const[o,d]=pick(n,D.snd[n]),s=ac.createBufferSource(),t=ac.currentTime+at;s.buffer=B.snd;s.playbackRate.value=rate;const v=voice(p);v.g.gain.value=vol;s.connect(v.g);const w=ac.createGain();w.gain.value=vol*v.w*wetK;s.connect(w).connect(wet);s.start(t,o,d);s.onended=()=>{v.g.disconnect();v.pn?.disconnect();w.disconnect()}},
  // the shot is stored with its room echo already in it, exactly as the overloaded microphone would hear it
  shot(){if(!B.shots)return;const[o,d]=pick('shot'+zone,D.shots[zone]||D.shots.F),s=ac.createBufferSource(),g=ac.createGain(),t=ac.currentTime;s.buffer=B.shots;s.playbackRate.value=.975+Math.random()*.05;g.gain.value=1.15;s.connect(g).connect(out);s.start(t,o,d);duck(.22,.55)},
  boom(p){if(!B.snd)return;const d=p.distanceTo(cam.position);snd.play('boom',{vol:Math.min(1.6,5/(1+d*.4)),wetK:4.5});duck(.12,1.8);if(d<9){const t=ac.currentTime,k=1-d/9;ringF.frequency.cancelScheduledValues(t);ringF.frequency.setValueAtTime(Math.max(420,3000*(1-k)),t+.12);ringF.frequency.exponentialRampToValueAtTime(20000,t+1.2+3*k);}},
  set(n,v,p){if(!B.snd)return;const l=loops[n]||(v>.002?loop(n,0,true):null);if(!l)return;l.g.gain.setTargetAtTime(v,ac.currentTime,.12);if(p&&l.pn){const q=p.clone().sub(cam.position).applyQuaternion(cam.quaternion.clone().invert());l.pn.positionX.setTargetAtTime(q.x,ac.currentTime,.04);l.pn.positionY.setTargetAtTime(q.y,ac.currentTime,.04);l.pn.positionZ.setTargetAtTime(q.z,ac.currentTime,.04)}},
  // near: how close the windows are (0..1); open: how much weather comes in through broken ones
  ambience(near,open,room){const t=ac?.currentTime,g=(n,v,f)=>{const l=loops[n];if(!l)return;l.g.gain.setTargetAtTime(v,t,.5);if(f)l.f.frequency.setTargetAtTime(f,t,.5)};if(!t)return;g('rainw',.08+.34*near,700+5200*near);g('rainout',.02+.75*open,500+9000*open);g('hvac',{V:.30,L:.24,A:.22,K:.24,D:.10,O:.12}[D.alias[room]||room]??.20,2600)},
  get ready(){return!!B.snd},get ctx(){return ac}};
function duck(v,r){const t=ac.currentTime;for(const b of[sfxBus,amb]){b.gain.cancelScheduledValues(t);b.gain.setValueAtTime(v,t);b.gain.setTargetAtTime(1,t+.08,r/2)}}
function loop(n,v,sp){const[o,d]=D.snd[n][0],s=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter();s.buffer=B.snd;s.loop=true;s.loopStart=o;s.loopEnd=o+d-.002;f.type='lowpass';f.frequency.value=9000;g.gain.value=v;let pn;s.connect(f).connect(g);if(sp){pn=new PannerNode(ac,{panningModel:'HRTF',distanceModel:'inverse',refDistance:1,rolloffFactor:1.2});g.connect(pn).connect(amb);const w=ac.createGain();w.gain.value=.3;g.connect(w).connect(wet)}else g.connect(amb);s.start(0,o);return loops[n]={g,f,pn}}
