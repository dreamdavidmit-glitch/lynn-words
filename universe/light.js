// Shaders output linear radiance. A single lens pass handles exposure and film response.
export const vertex=`
varying vec3 p,n,wp;
void main(){
  p=normalize(position);
  wp=(modelMatrix*vec4(position,1.)).xyz;
  n=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
const noise=`
uniform sampler2D grain;
uniform float t,seed;
uniform vec3 tint,air,sea;
uniform float water,cloud,power,detail,aurora;
varying vec3 p,n,wp;
float noise3(vec3 v){
  vec3 i=floor(v),f=fract(v);
  f=f*f*(3.-2.*f);
  vec2 st=i.xy+vec2(37.,17.)*i.z+f.xy;
  vec2 v2=texture2D(grain,(st+.5)/256.).rg;
  return mix(v2.x,v2.y,f.z);
}
float fb(vec3 v){
  float s=0.,w=.51;
  for(int i=0;i<7;i++){
    s+=w*noise3(v);
    if(float(i)>=detail)break;
    v=vec3(.8*v.x+.6*v.y,-.6*v.x+.8*v.y,v.z).yzx*2.07+2.17;
    w*=.5;
  }
  return s;
}
const vec3 sun=vec3(-.786,.484,.378);
const vec3 warm=vec3(1.17,1.03,.93);
`;
export const surface=noise+`
uniform float kind,illumination,matte,reflectivity,radiance,useImage,ringed;
uniform vec3 ringAxis;
uniform vec3 lightHue;
uniform sampler2D surfaceTex;
void main(){
  vec3 N=normalize(n),V=normalize(cameraPosition-wp),P=normalize(p);
  float m=clamp(dot(N,V),0.,1.),mu=dot(N,sun),light=smoothstep(-.14,.32,mu);
  float lat=abs(P.y);
  vec3 uv=P*(kind==1.?3.6:2.15)+seed;
  float warp=fb(uv*1.6),h=fb(uv+warp*.83);
  float rough=fb(uv*11.+warp);
  float ice=smoothstep(.77,.95,lat+(h-.5)*.42+rough*.09);
  float threshold=.27+water*.45;
  float land=smoothstep(threshold-.012,threshold+.009,h);
  vec3 ivory=vec3(.76,.82,.98);
  vec3 earth=mix(tint*.32,tint*1.45,clamp(rough*1.5-.12,0.,1.));
  earth=mix(earth,vec3(.85,.70,.59),smoothstep(.56,.74,h+rough*.06)*.63);
  vec3 ocean=sea*(.45+rough*.7)+vec3(.027,.124,.169)*smoothstep(threshold-.043,threshold,h);
  float relief=smoothstep(threshold+.025,threshold+.17,h);
  earth*=.86+.27*relief+.09*sin((rough+h)*43.)*relief;
  vec3 albedo=mix(ocean,earth,land);
  if(kind==1.){ // glaciated regolith and impact basins
    float crater=abs(noise3(uv*6.)-.35);
    albedo=mix(tint*.21,tint*1.22,rough*.7+h*.42)*(.65+.37*smoothstep(.0,.05,crater));
    albedo+=.12*pow(1.-smoothstep(.01,.045,abs(crater-.04)),2.);
    land=1.;ice*=.4;
  }else if(kind==2.||kind==3.){
    albedo=tint*(.21+.86*h+.4*rough);
    albedo*=.88+.12*sin(uv.y*43.+warp*21.);
    if(kind==3.)albedo*=.4;
    ice*=.26;land=1.;
  }else if(kind==4.){
    float v=P.y+warp*.12+.022*rough;
    float stripes=.5+.26*sin(v*42.)+.14*sin(v*124.)+.09*sin(v*236.);
    albedo=mix(sea,tint*1.3,stripes)*(.62+rough*.57);ice=0.;land=1.;
  }
  albedo=mix(albedo,ivory,ice);
  if(useImage>.5){
    vec2 tc=vec2(.5+atan(P.z,P.x)/6.283185,.5+asin(clamp(P.y,-1.,1.))/3.141592);
    albedo=mix(albedo,texture2D(surfaceTex,tc).rgb,.91);
  }
  vec3 bump=normalize(N+.17*(rough-.5)*land*normalize(vec3(h-.4,warp-.6,.37)));
  float lambert=max(.0,dot(bump,sun)+.045);
  vec3 lit=albedo*(warm*lambert*1.68+vec3(.073,.061,.145));
  float spec=pow(max(0.,dot(reflect(-sun,N),V)),78.);
  lit+=warm*spec*(1.-land)*(.17+.22*rough)*light;
  float night=1.-smoothstep(-.18,.06,mu);
  float lights=smoothstep(.79,.96,noise3(uv*164.))*smoothstep(.48,.64,rough)*land*night;
  if(kind==0.)lit+=vec3(1.95,.83,.26)*lights*(1.-ice)*.85;
  float veil=pow(1.-m,3.);
  if(ringed>.5&&mu>0.){
    float t=-dot(N,ringAxis)/max(.001,abs(dot(sun,ringAxis)))*sign(dot(sun,ringAxis));
    float radius=length(N+sun*t);
    float shade=smoothstep(1.34,1.48,radius)*(1.-smoothstep(1.97,2.20,radius));
    lit*=1.-.36*step(0.,t)*shade*(.84+.16*sin(radius*129.));
  }
  lit+=air*(veil*(.19+light*1.28)+.038*light);
  lit+=vec3(.9,.31,.16)*.11*exp(-abs(mu)*14.)*(1.-m);
  float ribbon=abs(lat-.73-warp*.17);
  lit+=aurora*night*exp(-ribbon*63.)*(.14+.5*rough)*vec3(.16,.84,.68);
  float sheen=pow(max(.0,dot(reflect(-sun,bump),V)),mix(85.,8.,matte));
  lit=lit*lightHue*illumination+sheen*(1.-matte)*(.05+.51*reflectivity)*land*light+albedo*radiance;
  gl_FragColor=vec4(lit*power,1.);
}`;
export const clouds=noise+`
void main(){
  vec3 P=normalize(p),N=normalize(n);
  float mu=dot(N,sun);
  vec3 q=P*4.8+seed;
  float wind=fb(q*1.3);
  q+=vec3(wind*.97,wind*.28,wind*.65);
  float density=fb(q)+.12*fb(q*6.4);
  float a=smoothstep(.71-.24*cloud,.795-.19*cloud,density)*min(1.,cloud*2.4);
  vec3 c=vec3(.048,.046,.108)+warm*max(.0,mu+.12)*1.23;
  a*=.8+.2*fb(q*11.);
  gl_FragColor=vec4(c,a*.88);
}`;
export const rim=noise+`
void main(){
  vec3 N=normalize(n),V=normalize(cameraPosition-wp);
  float edge=pow(max(0.,1.+dot(N,V)),4.)*smoothstep(.0,.26,-dot(N,V));
  gl_FragColor=vec4(air*(.24+max(.0,dot(N,sun))*1.55),edge*.69);
}`;
export const plasma=noise+`
uniform float variant;
void main(){
  vec3 P=normalize(p),V=normalize(cameraPosition-wp);
  float edge=pow(1.-max(.0,dot(normalize(n),V)),2.);
  vec3 q=P*(variant==1.?3.:5.5)+seed;
  float v=fb(q+t*.047);
  float f=fb(q*2.+v*2.7-vec3(0.,t*.13,0.));
  float flare=pow(abs(sin(t*.28+seed)),24.)*smoothstep(.56,.69,v);
  float cells=fb(q*5.+v+t*.12);
  vec3 c=tint*(.18+3.8*pow(f,2.6)+cells*.43+flare);
  c+=tint*(edge*.72+smoothstep(.55,.72,f)*1.27);
  c+=mix(tint,vec3(1.),.6)*(.17+.27*cells);
  if(variant==1.)c=mix(c,tint*2.+.3,.6);
  gl_FragColor=vec4(c*power,1.);
}`;
export const rings=`
varying vec2 u;
varying vec3 w;
uniform vec3 tint;
uniform float intensity,phase;
void main(){
 float x=u.x;
 float aa=min(.08,fwidth(x));
 float split=.585+.119*sin(phase*.68);
 float grain=.164*sin(x*(113.+phase*.3))+.081*sin(x*207.+phase);
 grain+=.06*cos(531.*x+phase*.66)*(1.-smoothstep(.003,.01,aa));
 float bed=.4+.18*sin(15.*x+.17*phase)+grain*(1.-smoothstep(.012,.06,aa));
 float envelope=smoothstep(.06,.19,x)*(1.-smoothstep(.68,.97,x));
 float band=(bed+.24*(1.-smoothstep(.34,.41,x)))*envelope;
 band*=.054+.946*smoothstep(.01,.02+aa,abs(x-split));
 band*=.35+.65*smoothstep(.002,.005+aa,abs(x-split-.127));
 band+=.22*exp(-abs(x-.967)*85.);
 vec3 dir=normalize(w);
 float d=length(cross(dir,vec3(-.786,.484,.378)))*(1.3+.92*x);
 float shadow=1.-.77*step(.0,dot(dir,vec3(.786,-.484,-.378)))*(1.-smoothstep(.89,1.08,d));
 vec3 color=mix(tint,vec3(1.,.763,.508),.36+.206*cos(phase*.33+x*4.3));
 gl_FragColor=vec4((color+.062)*shadow,band*intensity*.8);
}`;
export const sky=noise+`
uniform float density,festivalColor;
void main(){
 vec3 P=normalize(p);
 vec3 q=P*2.8+vec3(.18,1.23,.36+t*.00055);
 float v=fb(q*1.28),h=fb(q*3.4+v);
 float distanceToArm=abs(P.y-P.x*.39-.04+(v-.52)*.64);
 float arm=exp(-distanceToArm*4.6);
 float curls=fb(q*6.5+v*2.+h);
 float extinction=smoothstep(.33,.61,h+v*.2-.12);
 vec3 bg=vec3(.0024,.0028,.012)+vec3(.009,.006,.024)*v;
 vec3 gas=mix(vec3(.047,.093,.22),vec3(.133,.065,.208),smoothstep(.21,.62,v));
 bg+=gas*(.12+arm*.78)*density*extinction*(.26+curls);
 bg+=vec3(.225,.143,.19)*pow(arm,2.3)*smoothstep(.49,.8,curls)*h*density;
 bg+=festivalColor*vec3(.31,.129,.025)*smoothstep(.44,.81,h)*density;gl_FragColor=vec4(bg,1.);
}`;
export const post=`
varying vec2 u;
uniform sampler2D frame,zbuf;
uniform float exposure,bloom,aperture,focus,aspect,filterId;
void main(){
 vec3 c=texture2D(frame,u).rgb;
 float z=texture2D(zbuf,u).r;
 float depth=.04*900./(900.-z*(900.-.04));
 float blur=aperture*min(.021,abs(depth-focus)/max(.01,depth)*.018);
 vec3 halo=vec3(0.),b=c;
 for(int i=0;i<12;i++){
   float a=float(i)*2.39996;
   vec2 disk=vec2(cos(a)/aspect,sin(a))*sqrt((float(i)+.5)/12.);
   if(bloom>.001)halo+=max(texture2D(frame,u+disk*.011).rgb-.86,0.);
   if(blur>.0002)b+=texture2D(frame,u+disk*blur).rgb;
 }
 if(blur>.0002)c=b/13.;
 c=(c+halo*(bloom*.083))*exposure;
 if(filterId==1.)c*=vec3(1.22,1.05,.86);
 if(filterId==2.)c*=vec3(.83,1.08,1.24);
 if(filterId==3.)c=vec3(dot(c,vec3(.22,.7,.08)));
 c*=1.-.21*dot(u-.5,u-.5);
 c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),.0,1.);
 gl_FragColor=vec4(pow(c,vec3(.454545)),1.);
}`;
