// Trace an emitting volume in horizon-radius units. The direction bends toward
// the centre, with absorption along the path. This is a visual approximation.
export const diskShader = `
uniform vec3 eye;
uniform sampler2D tex;
uniform float t,extent,rate;
void main(){
 vec3 n=normalize(vec3(-.315,.93,.183)),u=normalize(cross(n,vec3(0,0,1))),v=cross(n,u);
 vec3 rd=normalize(N*extent-eye),p=eye;
 float r0=length(eye),along=dot(-p,rd),impact=length(cross(p,rd));
 float edge=sqrt(max(0.,extent*extent-impact*impact));
 float start=max(0.,along-edge);
 p+=rd*start;
 vec3 glow=vec3(0.);
 float trans=1.;
 float aa=max(.014,fwidth(impact));
 for(int i=0;i<56;i++){
   float r=length(p);
   if(r<1.004){trans=0.;break;}
   if(r>extent+.01 && dot(rd,p)>0.)break;
   float h=dot(p,n),rr=length(p-h*n);
   float stepLen=max(.045,min(.16*r,.07+abs(h)*.68+rr*.018));
   if(rr>1.57&&rr<extent&&abs(h)<.24*rr+.16){
     float angle=atan(dot(p,v),dot(p,u))*.159155;
     float z=angle+.19*log(rr)-rate*t*.049/pow(rr,.9);
     vec2 uv=vec2(rr*.31+abs(h)*.26,z*2.);
     float g=textureLod(tex,uv,1.2).g;
     float threads=textureLod(tex,uv*vec2(4.,1.)+g*.11,1.).b;
     float braid=.7+.3*sin(rr*94.+g*13.+threads*8.-t*rate*.47);
     float density=exp(-abs(h)/(.03+rr*(.026+.049*g)))*smoothstep(1.58,2.32,rr)*(1.-smoothstep(3.,extent,rr));
     float opacity=1.-exp(-density*(.6+threads*3.)*braid*stepLen*4.);
     float dop=clamp(1.+dot(rd,cross(n,p)/rr)*.54,.38,1.55);
     float heat=clamp((3.9/rr)*(.38+g*.58+threads*.35)*dop,0.,1.6);
     vec3 col=mix(vec3(.7,.064,.009),vec3(1.6,.68,.13),smoothstep(.1,.86,heat));
     col=mix(col,vec3(1.9,1.69,1.37),smoothstep(.87,1.59,heat));
     glow+=trans*opacity*col*heat*(.24+threads*1.18)*dop;
     trans*=1.-opacity;
   }
   if(trans<.01)break;
   rd=normalize(rd-(p-rd*dot(rd,p))*(1.31*stepLen/(r*r*r)));
   p+=rd*stepLen;
 }
 float rim=abs(impact-2.16);
 if(along>0. && r0>2.2)glow+=vec3(1.,.66,.31)*(.23*exp(-rim*3.)+1.28*exp(-rim/max(aa,.026)));
 float alpha=1.-trans;
 gl_FragColor=vec4(1.-exp(-glow),max(alpha,min(1.,length(glow))));
}`
