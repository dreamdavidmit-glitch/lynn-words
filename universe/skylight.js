// The satellite is intersected in view space, including its shadow on the rings.
// The same radiance function also illuminates the water on low-power devices.
const noise=`
float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){return n(p)*.54+n(p*2.14)*.27+n(p*4.7)*.14+n(p*10.7)*.06;}
`;
export const vtx=`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const atm=`uniform float seconds,polar,dry;uniform vec3 sun,horizon,zenith,ray;varying vec3 w;
vec3 air(vec3 dir){
  vec3 c=mix(horizon,zenith,smoothstep(-.025,.67,max(0.,dir.y)));
  float scatter=max(0.,dot(dir,sun));
  return c+ray*(.164*pow(scatter,5.)+.42*pow(scatter,92.)+1.12*pow(scatter,1550.)+3.8*smoothstep(.99968,.99985,scatter));
}
vec3 satellite(vec3 v,vec3 c){
  float phase=sin(seconds*.003);
  vec3 center=normalize(vec3(.101+phase*.05+dry*.15-polar*.219,.345+dry*.076+polar*.064,-1.));
  float radius=.148+polar*.03-dry*.042;
  float along=dot(center,v);
  if(along<.875)return c;
  float d=along*along+radius*radius-1.;
  vec3 plane=normalize(vec3(-.32+polar*.63,1.,-.21+polar*.11));
  vec3 key=normalize(vec3(-.82,.36,.24));
  float t=dot(center,plane)/(dot(v,plane)+.00001);
  float nearT=along-sqrt(max(0.,d));
  float trans=mix(.89,.687,smoothstep(-.36,.36,sun.y))*smoothstep(.035,.19,v.y);
  if(d>0.){
    vec3 p=(v*nearT-center)/radius;
    float a=dot(p,plane),lat=a+fb(p.xy*6.+vec2(.011*seconds,0.))*.115;
    float band=fb(vec2(p.x*.94+seconds*.007,lat*18.))+.14*sin(56.*lat)+.06*sin(189.*lat);
    vec3 tint=mix(vec3(.24,.12,.38),vec3(1.,.67,.49),smoothstep(.12,.83,band));
    if(polar>.5){
      float land=fb((p.xy+vec2(seconds*.001,0.))*5.6);
      tint=mix(vec3(.043,.18,.46),vec3(.17,.58,.54),smoothstep(.46,.51,land));
      tint=mix(tint,vec3(.83,.75,.98),smoothstep(.46,.68,fb(p.xy*10.+land*1.9)));
    }
    float lit=dot(p,key),rim=pow(1.-max(.0,-dot(p,v)),2.);
    float shade=1.;
    if(polar<.5){
      float l=dot(p,plane)/dot(-key,plane);
      float rr=length(p+l*key);
      shade-=step(0.,l)*.51*smoothstep(1.28,1.43,rr)*(1.-smoothstep(1.88,2.23,rr));
    }
    vec3 col=tint*(.09+shade*smoothstep(-.16,1.,lit)*.9)+rim*vec3(.52,.38,.59)*(.28+max(0.,lit));
    c=mix(c,col+c*.31,trans*smoothstep(0.,.00045,d));
  }
  if(polar<.5&&t>0.&&(d<0.||t<nearT)){
    vec3 p=(v*t-center)/radius;
    float r=length(p);
    float opacity=smoothstep(1.23,1.42,r)*(1.-smoothstep(1.97,2.36,r));
    float band=.52+.27*n(vec2(151.*r,.6))+.155*sin(74.*r);
    float gap=smoothstep(.008,.038,abs(r-1.851))*.97+.03;
    float shadow=dot(p,key)<0.?smoothstep(.91,1.13,length(cross(key,p))):1.;
    c=mix(c,vec3(1.,.79,.57)*(.18+shadow*.76),opacity*band*trans*gap);
  }
  return c;
}`;
export const clouds=noise+atm+`
void main(){
  vec3 v=normalize(w-cameraPosition);
  float night=1.-smoothstep(-.44,.11,sun.y);
  vec3 c=air(v);
  vec2 sky=vec2(atan(v.x,-v.z),asin(clamp(v.y,-1.,1.)));
  float field=fb(sky*vec2(3.,7.)+vec2(0.,sky.x*3.));
  c+=vec3(.118,.065,.19)*night*smoothstep(.27,.78,field);
  vec2 star=sky*215.;
  c+=night*smoothstep(.09,.29,v.y)*step(.967,hash(floor(star)))*exp(-35.*dot(fract(star)-.5,fract(star)-.5));
  c=satellite(v,c);
  vec2 q=v.xz/(max(.0,v.y)+.078)*vec2(1.42,2.98)+seconds*.008;
  float d=fb(q+fb(q*1.67));
  float mask=smoothstep(.48,.71,d)*smoothstep(.012,.25,v.y);
  c=mix(c,horizon*.77+ray*(.035+max(0.,d-.47))*.65,mask*(.52-.34*night));
  if(polar>.5){
    float a=sky.x;
    for(int i=0;i<2;i++){
      float x=a-float(i)*.66;
      float wave=.285+float(i)*.14+.072*sin(x*5.+seconds*.035)+.027*sin(x*16.+seconds*.084);
      float h=v.y-wave;
      float ribbon=exp(-abs(h)*14.)*smoothstep(-.022,.028,h)*(.3+.67*fb(vec2(x*171.,seconds*.093)));
      c+=mix(vec3(.034,.49,.35),vec3(.38,.11,.56),smoothstep(0.,.13,h))*ribbon*night;
    }
  }
  gl_FragColor=vec4(c,1.);
}`;
export const water=noise+atm+`
uniform sampler2D mirror;uniform mat4 project;uniform float reflections;
void main(){
  vec3 v=normalize(w-cameraPosition);
  vec2 q=w.xz*vec2(1.1,4.8);
  float a=fb(q+seconds*.21)-.5,b=fb(q*.91-seconds*.33)-.5;
  vec3 N=normalize(vec3(a*.18,1.,b*.22));vec3 r=reflect(v,N);
  vec3 reflected=air(r);
  if(reflections>.5){
    vec4 clip=project*vec4(w,1.);
    vec2 uv=clip.xy/clip.w*.5+.5+N.xz*.15;
    reflected=mix(reflected,texture2D(mirror,clamp(uv,.002,.998)).rgb,.93);
  }else reflected=satellite(r,reflected);
  float fres=.23+.72*pow(1.-clamp(-dot(N,v),0.,1.),3.);
  vec3 base=mix(vec3(.012,.19,.214),vec3(.067,.078,.25),polar)*max(.36,.48+sun.y);
  vec3 c=mix(base,reflected,fres)+ray*pow(max(0.,dot(r,sun)),390.)*.91;
  c+=vec3(.013,.043,.04)*smoothstep(.48,.88,a+b+.22);
  gl_FragColor=vec4(c,1.);
}`;
