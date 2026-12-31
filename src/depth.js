import { clamp } from './universe'
export function layer(b, h) {
  if (!b || b.hole || !(b.gas || b.star)) return ''
  const f = -h / b.radius
  if (b.star) {
    if (f < -0.05) return ''
    return f < 0
      ? 'Corona'
      : f < 0.03
        ? 'Photosphere'
        : f < 0.3
          ? 'Convection zone'
          : f < 0.75
            ? 'Radiative interior'
            : 'Stellar core'
  }
  if (h > b.atmo) return ''
  if (h > 0) return 'Upper cloud deck'
  if (f < 0.018) return 'Lightning belt'
  if (f > 0.75) return 'Diffuse core'
  if (b.acid) return f < 0.16 ? 'Sulfuric acid ocean' : 'Dense acid mantle'
  if (b.type === 7 || b.type === 10)
    return f < 0.16 ? 'Supercritical ocean' : 'Ionic mantle'
  return f < 0.16 ? 'Liquid hydrogen' : 'Metallic hydrogen'
}
// Directional cloud volumes in world space, using a tangent basis for the fluid horizon.
export const volumes = `
uniform vec3 bodyPoint;
float oceanHeight(vec3 p){
 vec3 path=p*165.;
 float height=sin(path.x+path.y*.71+t*.82)*.00049+sin(path.z*.81-path.x*.37+t*.59)*.00038;
 height+=.00022*sin(dot(path,vec3(1.43,-1.58,1.25))+t*1.5);
 height+=.00011*cos(dot(path,vec3(4.2,3.1,-2.22))+t*1.83);
 return length(p)-.982-height;
}
vec3 waveSurface(vec3 rd,vec3 point,vec3 skyCol,vec3 deep,vec3 crest){
 float d0=oceanHeight(point);
 float side=sign(d0);
 float a0=dot(rd,point),disc=a0*a0-dot(point,point)+.982*.982;
 if(disc<-.003||a0>0.&&side>0.)return skyCol;
 float travel=max(0.,-a0-side*sqrt(max(0.,disc))-.017);
 for(int i=0;i<32;i++){
   vec3 p=point+rd*travel;
   float d=oceanHeight(p)*side;
   if(d<.000018){
     vec2 o=vec2(.000024,0.);
     vec3 N=normalize(vec3(oceanHeight(p+o.xyy),oceanHeight(p+o.yxy),oceanHeight(p+o.yyx))-d*side);
     vec2 uv=vec2(atan(p.x,p.z)*.159155,asin(p.y)*.31831)*128.;
     vec2 rip=texture2D(tex,uv+t*.014).gb-.5;
     N=normalize(N+vec3(rip,.06)*.28)*side;
     float fres=pow(1.-max(0.,dot(N,-rd)),3.);
     float glint=pow(max(dot(reflect(rd,N),normalize(vec3(-.49,.77,.23))),0.),32.);
     float foam=smoothstep(.00026,.00136,length(p)-.982+rip.x*.00094);
     vec3 water=mix(deep,crest,.19+dot(N,normalize(p))*.19);
     return mix(mix(water,skyCol,.1+fres*.85)+foam*vec3(.66,.78,.76)+glint,skyCol,smoothstep(.04,.19,travel));
   }
   travel+=max(.00002,d*.81);
   if(travel>.24)break;
 }
 return skyCol;
}
uniform float stellar,acid,penetration,phase,detail;
vec3 layerColor(vec3 rd,vec3 axis){
 vec3 side=normalize(cross(axis,abs(axis.y)>.98?vec3(1.,0.,0.):vec3(0.,1.,0.)));
 vec3 local=vec3(dot(rd,side),dot(axis,rd),dot(rd,cross(side,axis)));
 float f=penetration;
 float hot=stellar;
 vec3 ambient=mix(vec3(.076,.043,.078),vec3(.062,.13,.21),icy);
 vec3 high=mix(vec3(1.,.74,.47),vec3(.48,.95,1.),icy);
 high=mix(high,vec3(.94,.88,.29),acid);
 if(hot>.5){ambient=vec3(.33,.022,.009);high=vec3(1.6,.64,.18);}
 vec3 col=vec3(0.);
 float tr=1.;
 float drift=t*.032;
 for(int j=0;j<10;j++){
  if(float(j)>=detail)break;
  float z=(float(j)+.3)*2.7/detail;
  vec3 a=rd*z+bodyPoint*64.+vec3(drift,phase*.05-f*4.,drift*.7);
  vec2 uv=(a.xz*.18+a.y*vec2(.07,.31));
  vec2 curl=texture2D(tex,uv*.52+drift*.07).gb-.5;
  float cell=texture2D(tex,uv+curl*.21).g;
  float edges=texture2D(tex,uv*2.8+curl*.34+cell*.21).b;
  float k=smoothstep(.30,.68,.55*cell+.45*edges+.08*local.y);
  k*=.65+.35*sin(a.x*2.3+a.z*.8+edges*2.5+phase);
  float density=.041+.44*k;
  vec3 light=mix(ambient,high,k*(.75+.26*local.y));
  if(hot>.5){
    float plume=1.-smoothstep(.0,.12,abs(edges+cell-1.14));
    light+=vec3(1.,.62,.16)*plume*plume;
    light=mix(light,vec3(1.35,1.03,.57)*(.6+edges*.5),smoothstep(.28,.88,f));
  }
  col+=tr*density*light;tr*=1.-density;
 }
 col+=high*tr*.36;
 float ridge=texture2D(tex,local.xy*.55+local.z*.43+vec2(t*.014,f*18.)).g;
 float curl2=texture2D(tex,local.xz*2.2+ridge*.36+drift*.11).b;
 col*=.57+.83*ridge+.33*curl2;
 col+=high*.35*smoothstep(.62,.91,ridge+.18*curl2);
 if(hot>.5){
    vec3 x=bodyPoint*92.+rd*2.;
    float plasma=fogNoise(x+t*.081+.7*sin(x.yzx*1.86+t*.16));
    float thread=exp(-abs(plasma-.52)*49.);
    return col*(.46+plasma)+vec3(1.,.57,.13)*thread*.57;
 }
 float arc=pow(max(0.,cos(t*1.37+sin(t*2.72))),55.);
 col+=arc*vec3(.29,.4,.6)*(.25+pow(max(0.,local.z),5.));
 float line=local.y+clamp((f-.018)*64.,-.98,1.3);
 float dist=1./max(.026,abs(line));
 vec2 sea=local.xz*dist*.065+vec2(t*.009,phase*.01);
 vec2 slope=texture2D(tex,sea*1.3).gb-.5;
 float chop=texture2D(tex,sea*4.2+slope*.23+t*.023).g;
 float foam=smoothstep(.65,.86,chop+.23*slope.x);
 float light=pow(max(0.,dot(normalize(vec3(slope.x,.58,slope.y)),normalize(vec3(.29,.79,.52)-local*.2))),19.);
 vec3 deep=mix(vec3(.006,.061,.13),vec3(.018,.17,.21),icy);
 vec3 crest=mix(vec3(.23,.71,.81),vec3(.43,1.,.86),icy);
 if(acid>.5){deep=vec3(.11,.15,.014);crest=vec3(.81,1.,.27);}
 if(f>-.08&&f<.034)col=waveSurface(rd,bodyPoint,col,deep,crest);
 float depthMix=smoothstep(.0,.006,-oceanHeight(bodyPoint));
 float shaft=pow(max(0.,local.y*.5+.5),4.)*(.45+chop*.55);
 vec2 q=vec2(atan(local.x,local.z)*.15915,asin(clamp(local.y,-1.,1.))*.3183);
 q+=bodyPoint.xy*6.+bodyPoint.z*3.;float w=texture2D(tex,q*vec2(5.,3.)+t*.007).b;
 float c=texture2D(tex,q*vec2(3.,8.)-t*.014+w*.22).g;
 float vein=1.-smoothstep(.002,.065,abs(c+w-1.02));
 vec3 abyss=deep*(.6+c)+crest*(shaft*.65+vein*.12);
 abyss=mix(abyss,vec3(.043,.09,.17)+vec3(.43,.76,.97)*(vein*.44+c*c*.52+shaft*.25),smoothstep(.13,.21,f)*(1.-acid));
 abyss=mix(abyss,vec3(1.,.46,.21)*(.21+w*c+vein*.52),smoothstep(.7,.93,f));
 return mix(col,abyss,depthMix);
}
`
