// telecamere nuove del replay (bozza): laterale che insegue col teleobiettivo, fissa dietro la porta, regia che le monta
(()=>{const V=(x,y,z)=>new THREE.Vector3(x,y,z),ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const T={look:null,fov:null,last:-1};window.CAMT=T;
// punto da inseguire: chi ha il disco (o il disco), visto un po' in anticipo; vicino alla porta entra anche il portiere
function aim(i){const f=replayFrames[Math.max(0,Math.min(replayFrames.length-1,Math.round(i)))],p=f.puck;let b=null,bd=9;f.skaters.forEach((s,k)=>{const sk=skaters[k];if(!sk||sk.isGoalie||s.y>5)return;const d=Math.hypot(s.x-p.x,s.z-p.z);if(d<bd){bd=d;b=s}});const k=b?1-ss(1.6,5,bd):0;return V(p.x+(b?b.x-p.x:0)*k*.75,0,p.z+(b?b.z-p.z:0)*k*.75)}
function puckAt(i){const n=replayFrames.length-1,a=Math.max(0,Math.min(n,Math.floor(i))),b=Math.min(n,a+1),k=i-a,p=replayFrames[a].puck,q=replayFrames[b].puck;return V(p.x+(q.x-p.x)*k,0,p.z+(q.z-p.z)*k)}
function smooth(i){const o=V(0,0,0);let w=0;for(let d=-12;d<=15;d+=3){const g=Math.exp(-((d-2)**2)/110);o.addScaledVector(aim(i+d),g);w+=g}return o.multiplyScalar(1/w)}
window.CAMS={
 laterale(i,G,dir){const a=smooth(i),near=ss(20,7,Math.abs(a.z-G)+Math.abs(a.x)*.4),pos=V(LX,LY,G*.30),look=V(a.x*(1-.35*near),.55,a.z+(G-a.z)*.42*near),span=5.4+2.6*near;
  // il disco non esce mai: oltre un terzo del quadro la ripresa gli va dietro
  const p=puckAt(i),A=Math.atan2(look.x-pos.x,look.z-pos.z),P=Math.atan2(p.x-pos.x,p.z-pos.z),D=look.distanceTo(pos),max=Math.atan(span*16/9*.33/D);let e=Math.atan2(Math.sin(P-A),Math.cos(P-A));
  if(Math.abs(e)>max){const r=e-Math.sign(e)*max,h=Math.hypot(look.x-pos.x,look.z-pos.z);look.x=pos.x+Math.sin(A+r)*h;look.z=pos.z+Math.cos(A+r)*h}
  const dist=look.distanceTo(pos);return{pos,look,fov:2*Math.atan(span/2/dist)*57.3}},
 porta(i,G){const s=Math.sign(G),a=smooth(i);return{pos:V(1.5,3.0,G+s*4.4),look:V(a.x*.14,.55,G-s*5.5),fov:46}}};
window.LX=16.6;window.LY=6.4;
window.camAt=(name,i)=>{const G=replayGoalSide==='home'?-goalOffsetZ:goalOffsetZ,c=CAMS[name](i,G);camera.position.copy(c.pos);camera.up.set(0,1,0);camera.lookAt(c.look);camera.fov=c.fov;camera.updateProjectionMatrix()};
window.VIEW=null;const old=updateReplayCamera;updateReplayCamera=function(){if(VIEW)camAt(VIEW,replayIndex);else{if(camera.fov!==replayBaseFov){camera.fov=replayBaseFov;camera.updateProjectionMatrix()}old()}};
})();
