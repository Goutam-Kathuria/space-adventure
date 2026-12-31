import * as T from 'three'
const geom=(a)=>a
let fabric
function cloth(){
 if(fabric)return fabric
 const c=document.createElement('canvas');c.width=c.height=128
 const x=c.getContext('2d');x.fillStyle='#a6a9aa';x.fillRect(0,0,128,128)
 let v=411
 for(let y=0;y<128;y++)for(let a=0;a<128;a++){
  v=(v*1664525+1013904223)>>>0
  const n=140+(v>>>25)+(a%3===0?12:0)-(y%4===0?15:0)
  x.fillStyle='rgb('+n+','+n+','+n+')';x.fillRect(a,y,1,1)
 }
 fabric=new T.CanvasTexture(c);fabric.wrapS=fabric.wrapT=T.RepeatWrapping;fabric.repeat.set(3,3);return fabric
}
const mat=(color,roughness=.65,metalness=.08,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map})
function mesh(g,geo,m,x,y,z,rx=0,ry=0,rz=0){
 const a=new T.Mesh(geo,m);a.position.set(x,y,z);a.rotation.set(rx,ry,rz);a.castShadow=true;a.receiveShadow=true;g.add(a);return a
}
function ball(g,m,x,y,z,a,b,c){const q=mesh(g,new T.SphereGeometry(1,24,18),m,x,y,z);q.scale.set(a,b,c);return q}
function cube(g,m,x,y,z,a,b,c){return mesh(g,new T.BoxGeometry(a,b,c),m,x,y,z)}
function cylinder(g,m,x,y,z,a,b,h,rot=0){return mesh(g,new T.CylinderGeometry(a,b,h,20),m,x,y,z,rot)}
function ring(g,m,x,y,z,r,w,rx=Math.PI/2){return mesh(g,new T.TorusGeometry(r,w,10,30),m,x,y,z,rx)}
function webbing(g,m,a,b,width){
 const p=new T.Vector3(...a),q=new T.Vector3(...b)
 const n=cube(g,m,0,0,0,width,p.distanceTo(q),.025);n.position.copy(p).lerp(q,.5);n.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize())
}
export function crewModel(role){
 const g=new T.Group(), textile=mat(role==='Reyes'?0xa49f8a:role==='Sato'?0x8f9b9c:role==='Quartermaster'?0x6c8180:0x9b9f9d,.92,.01,cloth()),
 graphite=mat(0x20282b,.84), plate=mat(0x65727a,.41,.48), trim=mat(role==='Reyes'?0xc06432:role==='Sato'?0xb9a350:0x627a72,.54,.2),
 glass=mat(0x172d37,.14,.63),light=new T.MeshBasicMaterial({color:0x6de8dc})
 // Human-scale adult proportions: 1.82 m, helmet 25 cm, shoulders 47 cm.
 const torso=mesh(g,new T.LatheGeometry([[0,0],[.145,.01],[.175,.11],[.205,.28],[.235,.4],[.21,.48],[.13,.52],[0,.54]].map(([x,y])=>new T.Vector2(x,y)),32),textile,0,.84,0);torso.scale.z=.61
 ball(g,textile,0,.84,0,.19,.16,.135)
 cylinder(g,graphite,0,1.39,0,.104,.117,.09)
 ring(g,plate,0,1.43,0,.113,.015)
 ball(g,plate,0,1.59,0,.143,.174,.153)
 ball(g,glass,0,1.603,.083,.128,.112,.095)
 ring(g,graphite,0,1.602,.146,.112,.009,0)
 cube(g,graphite,0,1.513,.149,.118,.025,.035)
 for(const a of [-1,1]){
  cylinder(g,plate,a*.147,1.59,0,.042,.042,.035,0).rotation.z=Math.PI/2
  cube(g,trim,a*.09,1.628,-.075,.025,.09,.07)
 }
 // Backpack frame, oxygen cylinders, chest harness and telemetry.
 cube(g,graphite,0,1.14,-.18,.30,.44,.14)
 cube(g,plate,0,1.14,-.25,.27,.40,.05)
 for(const a of [-1,1]){
  cylinder(g,plate,a*.105,1.15,-.29,.057,.057,.38)
  ring(g,graphite,a*.105,1.03,-.29,.059,.012)
  ring(g,graphite,a*.105,1.27,-.29,.059,.012)
  webbing(g,graphite,[a*.126,1.36,.09],[a*.09,.91,.13],.043)
  cube(g,trim,a*.12,.91,.135,.076,.065,.03)
 }
 cube(g,graphite,0,.94,.13,.31,.062,.045)
 cube(g,plate,0,1.19,.141,.166,.13,.052)
 cube(g,graphite,0,1.211,.17,.13,.054,.013)
 cube(g,light,-.03,1.216,.18,.051,.011,.006)
 for(let i=0;i<3;i++)cube(g,trim,.016+i*.023,1.195,.18,.012,.013,.007)
 const arms=[],legs=[]
 for(const a of [-1,1]){
  const arm=new T.Group();g.add(arm);arm.position.set(a*.226,1.31,0);arm.rotation.z=a*.075
  ball(arm,textile,0,-.025,0,.097,.105,.095)
  ball(arm,trim,0,-.032,-.006,.103,.082,.098)
  cylinder(arm,textile,0,-.165,0,.069,.085,.24)
  ball(arm,graphite,0,-.28,.005,.075,.063,.068)
  cylinder(arm,textile,0,-.394,.012,.062,.074,.21)
  for(let j=0;j<3;j++)ring(arm,graphite,0,-.48+j*.019,.013,.064,.006)
  ball(arm,graphite,0,-.535,.018,.064,.083,.045)
  ball(arm,graphite,-a*.044,-.525,.045,.026,.044,.027)
  if(a===-1){cube(arm,plate,0,-.397,.072,.091,.106,.039);cube(arm,light,0,-.376,.095,.065,.034,.006)}
  arms.push(arm)
  const leg=new T.Group();g.add(leg);leg.position.set(a*.102,.81,0)
  ball(leg,textile,0,-.135,0,.103,.194,.105)
  cylinder(leg,textile,0,-.343,0,.077,.098,.19)
  ball(leg,graphite,0,-.398,.023,.083,.073,.085)
  ball(leg,plate,0,-.4,.078,.068,.067,.046)
  cylinder(leg,textile,0,-.555,0,.075,.084,.25)
  for(let j=0;j<3;j++)ring(leg,graphite,0,-.652+j*.022,0,.075,.008)
  ball(leg,graphite,0,-.732,.065,.08,.076,.158)
  cube(leg,graphite,0,-.792,.055,.156,.032,.27)
  legs.push(leg)
 }
 g.userData.arms=arms;g.userData.legs=legs
 return g
}
export function depotModel(){
 const g=new T.Group(),dark=mat(0x29383c,.55,.25),metal=mat(0x87928d,.66,.25),amber=mat(0xbe8542,.53,.3),lit=new T.MeshBasicMaterial({color:0x53c7c7})
 cube(g,dark,0,.11,0,5.8,.22,3.8)
 for(const a of [-1,1]){
  cube(g,metal,a*2.6,1.35,0,.22,2.7,.22)
  cube(g,dark,a*2.14,.61,-.55,1.1,1.22,1.25)
  for(let j=0;j<3;j++)cube(g,metal,a*2.14,.33+j*.36,.092,1.02,.055,.03)
  cube(g,amber,a*2.14,.91,.1,.74,.11,.025)
 }
 cube(g,metal,0,2.68,0,5.8,.22,3.5)
 cube(g,dark,0,2.49,1.65,5.3,.46,.13)
 cube(g,lit,0,2.51,1.73,2.6,.09,.015)
 cube(g,metal,0,.62,-.63,2.05,1.2,.86)
 cube(g,graphiteFallback(),0,1.27,-.64,2.12,.12,1)
 cube(g,lit,0,1.15,-.16,.32,.18,.02)
 return g
}
function graphiteFallback(){return mat(0x222c32,.6,.2)}
