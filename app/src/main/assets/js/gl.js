// WebGL2 renderer: wet-night city lighting, street lamps, headlights, road reflections, bloom.
'use strict';
const GFX = (() => {
  const canvas = document.getElementById('view');
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const STRIDE = 14;
  const VS = `
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 c; layout(location=3) in vec2 uv; layout(location=4) in vec2 d;
  uniform mat4 VP, M; uniform vec3 eye;
  #ifdef SHADOW
  uniform vec3 sunD;
  #endif
  #ifdef ITEM
  uniform sampler2D shad; out float vS; out vec3 vO, vK;
  #endif
  out vec3 vW, vN; out vec4 vC; out vec2 vU; out vec2 vD;
  void main(){
    vec4 w = M*vec4(p,1.);
    
    #ifdef SHADOW
    w.xz-=sunD.xz/max(sunD.y,.3)*max(w.y-.1,0.); w.y=.1; // flatten everything onto the street, along the sunlight
    #endif
    #ifdef ITEM
    vec4 g=VP*vec4(M[3].x,.1,M[3].z,1.); vec2 su=g.xy/g.w*.5+.5; vS=su.x<0.||su.y<0.||su.x>1.||su.y>1.?1.:textureLod(shad,su,0.).r; vO=p; vK=n; // is this car in a building's shadow?
    #endif
    vW=w.xyz; vN=mat3(M)*n; vC=vec4(c.rgb,c.a*255.); vU=uv; vD=d; gl_Position=VP*w;
    #ifdef REFL
    vec3 ev=vec3(eye.x,-eye.y,eye.z);
    #else
    vec3 ev=eye;
    #endif
    #ifndef SHADOW
    if(vC.a>.5&&vC.a<1.5&&dot(vN,ev-vW)<0.) gl_Position=vec4(2.,2.,2.,1.); // walls facing away
    #endif
  }`;
  const FS = `
  precision highp float;
  in vec3 vW, vN; in vec4 vC; in vec2 vU; in vec2 vD; out vec4 o;
  uniform float time, wet, rain, emis, winLit, fogD; uniform vec3 eye, focus, tint, sunD, sunC, skyC, horC, gndC, fogC, lampC; uniform vec2 res; uniform vec3 lamps[6]; uniform vec4 headP; uniform vec3 headD;
  #ifdef GROUND
  uniform sampler2D shad;
  #endif
  #ifdef ITEM
  in float vS; in vec3 vO, vK; uniform vec4 lvA; uniform vec3 lvC;
  float band(float v,float a,float b){ float e=fwidth(v)*.7+1e-4; return smoothstep(a-e,a+e,v)*smoothstep(b+e,b-e,v); }
  // patterns on the paint. lvA: kind, half length, half width, height of the shoulder.
  vec3 livery(vec3 col){
    int t=int(lvA.x+.5); float x=vO.x, y=vO.y, z=vO.z, c=z/lvA.z, ac=abs(c), sh=lvA.w; vec3 n=normalize(vK), C=pow(lvC,vec3(2.2))*.8; bool side=abs(n.z)>.62;
    float k=0.;
    if(t==1) k=band(ac,.09,.33);
    if(t==2) k=side?0.:max(band(c,-.62,-.27),band(c,-.21,-.16));
    if(t==3) k=side?max(band(y,sh-.2,sh-.06),band(y,sh-.26,sh-.235)):n.y>.5?max(band(ac,.6,.7),band(ac,.54,.565)):0.;
    if(t==4) k=side?smoothstep(-.006,.006,y-sh-.17):max(smoothstep(.5,.56,n.y),smoothstep(-.006,.006,y-sh-.17));
    if(t==5){ float u=side?x-(y-sh-.3)*.75+lvA.z*.55:x+abs(z)*.55; u+=lvA.y*.16; k=max(band(u,-1.15,-.5),max(band(u,-.3,-.08),band(u,.08,.15))); }
    if(t==6){ vec2 q=(side?vec2(x,y):vec2(x,abs(n.x)>.7?y:z))/.2, i=floor(q), f=abs(fract(q)-.5); float g=clamp((lvA.y*.12-(i.x+.5)*.2)/(lvA.y*.75),0.,1.), e=fwidth(q.x)+fwidth(q.y); k=mod(i.x+i.y,2.)<.5?smoothstep(e*.5,-e*.5,max(f.x,f.y)-.52*sqrt(g)):0.; if(g<=0.) k=0.; }
    return mix(col,C,k); }
  #endif
  uniform sampler2D tex, refl, noi;
  float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
  float ns(vec2 p){ return texture(noi,p/64.).r; }
  float fbm(vec2 p){ return texture(noi,p/64.).g; }
  #ifdef GROUND
  float bxm(vec2 p,vec2 h,float e){ vec2 d=abs(p)-h; return smoothstep(e,-e,max(d.x,d.y)); }
  // A repair in the road: a rectangle of newer or older asphalt with a dark sealed edge. q: metres along the road and across the lane, chance: how often there is one,
  // len: how long the street is; a repair never reaches a crossing
  float patchy(vec2 q,float cell,float chance,float side,float seed,float strong,float e,float len){
    float n=floor(q.x/cell); vec2 k=vec2(n*3.1+seed,side*7.+seed); if(hash(k)>chance) return 1.; float a=hash(k+1.7), b=hash(k+5.3), c=hash(k+9.1);
    vec2 h=vec2(1.1+3.4*a*a+1.2*c,.75+1.25*b); float m=(n+.5)*cell+(c-.5)*(cell-2.*h.x)*.8; if(m-h.x<2.||m+h.x>len-2.) return 1.; vec2 p=vec2(q.x-m,q.y-(a-.5)*1.6)+(ns(q*1.3+seed)-.5)*.16;
    float tone=mix(1.,c<.62?.56:1.42,strong)*(.93+.14*ns(q*4.)); return mix(mix(1.,.42,bxm(p,h,.05+e)*strong),tone,bxm(p,h-.13,.05+e)); }
  // How worn the road is, by district (see ROADQ in world.js). d.x: -kind for a street (with its length behind the point) and 901 and up for a crossing, d.y: half the width, plus 100 for each number of the street.
  // t: what changes gradually from road to road: how light, how dusty, and how far from a crossing (0 to 1)
  vec3 roadWear(vec2 q,vec2 d,vec3 t,vec2 w,float D){
    bool street=d.x<-.5; if(!street&&d.x<900.) return vec3(1.); float big=smoothstep(.3,.75,fbm(w*.07+11.)), f=.5+t.x, on=t.z; vec3 tint=mix(vec3(1.),vec3(1.05,1.,.92),t.y);
    float z=street?floor(-d.x+.001):0.; bool port=z==2., res=z==3., up=z==4., hwy=z==5.; float amp=.1+(port||up?.1:hwy||res?-.03:.03)*on; f*=1.-amp+2.*amp*big;
    if(street){ float len=(-d.x-z)*10000., hw=mod(d.y,100.), num=floor(d.y/100.), e=clamp(D/900.,.012,.09), av=abs(q.y), wide=step(10.,hw), x=av-(wide>.5?(av<5.9?3.:8.6):hw*.41), sd=(q.y<0.?0.:1.)+(wide>.5&&av>5.9?2.:0.)+num*4.; vec2 lp=vec2(q.x,(q.y<0.?-1.:1.)*x);
      f*=1.+on*exp(-pow((abs(x)-.85)/.34,2.))*(port?.2:up?.22:hwy?.13:res?.06:.12)*(.6+.8*fbm(vec2(q.x*.12,sd*5.))); f*=1.-on*exp(-x*x*9.)*smoothstep(.35,.7,fbm(vec2(q.x*.22,sd*9.)))*(port?.45:res?.1:.22);
      float s=port?1.:up?.9:res?.6:hwy?.5:.9; f*=patchy(lp,12.,port?.88:up?.62:hwy?.1:res?.2:.5,sd,1.,s,e,len)*patchy(lp,31.,port?.85:up?.6:hwy?.05:res?.1:.4,sd,4.,s,e,len); if(port) f*=patchy(lp,19.,.55,sd,8.,.8,e,len);
      float g=smoothstep(1.5,.1,hw-av+(fbm(vec2(q.x*.35,sd*3.))-.5)*2.2)*t.y*on; f*=mix(1.,1.35,g); tint=mix(tint,vec3(1.3,1.02,.68),g*.75); } // dirt along the edges
    return tint*f; }
  #endif
  #ifdef STUDIO
  // the garage: a dark room with a wide light above, two thin ones beside it and tall panels at the sides
  float bx(float v,float a,float s){ return smoothstep(a+s,a-s,abs(v)); }
  vec3 env(vec3 R){ vec3 c=mix(vec3(.018,.019,.023),vec3(.07,.073,.085),smoothstep(-.05,.9,R.y));
    if(R.y>.03){ vec2 p=R.xz/R.y; c+=vec3(1.75,1.8,1.9)*bx(p.x,2.3,.12)*bx(p.y,.42,.07)+vec3(.95,.97,1.05)*bx(p.x,2.8,.2)*(bx(p.y-1.45,.09,.04)+bx(p.y+1.45,.09,.04)); }
    vec2 h=normalize(R.xz+1e-4); c+=vec3(.9,.93,1.)*bx(R.y-.2,.15,.05)*(smoothstep(.86,.93,dot(h,vec2(.8,.6)))+smoothstep(.86,.93,dot(h,vec2(-.85,.53)))*.8)+vec3(.8,.85,1.)*.12*bx(R.y-.12,.05,.03)*smoothstep(.2,.7,-h.y);
    return R.y<0.?mix(vec3(.02,.019,.018),c,smoothstep(-.14,0.,R.y)):c; }
  vec3 envS(vec3 R,vec3 N){ return mix(env(R),vec3(.16,.165,.18),clamp(length(fwidth(N))*1.6-.12,0.,.92)); } // calm on edges thinner than a pixel
  #else
  vec3 env(vec3 R){ float u=max(R.y,0.); vec3 c=mix(horC,skyC,pow(u,.45)); c+=sunC*pow(max(dot(R,sunD),0.),180.)*2.5;
    float az=atan(R.z,R.x)*4.; float h=.16+.3*hash(vec2(floor(az),3.)); float bl=smoothstep(h+.02,h-.02,R.y); vec3 city=gndC*.5+winLit*lampC*step(.55,hash(vec2(floor(az*5.),floor(R.y*22.))))*.9; c=mix(c,city,bl); return R.y<0.?mix(gndC*.35,c,smoothstep(-.12,0.,R.y)):c; }
  #endif
  void main(){
    #ifdef SHADOW
    o=vec4(0.);
    #else
    int m=int(vC.a+.5), m0=m;
    #ifdef SKY
    { vec3 d=normalize(vW-eye); float u=max(d.y,0.); vec3 c=mix(fogC,mix(horC,skyC,pow(u,.4)),smoothstep(-.01,.16,d.y)); float k=pow(max(dot(d,sunD),0.),500.)*8.+pow(max(dot(d,sunD),0.),12.)*.35; c+=sunC*k; vec2 q=d.xz/(d.y+.14); float cl=smoothstep(.46,.78,fbm(q*1.3+4.)*.75+fbm(q*3.7)*.3)*smoothstep(.02,.2,d.y); c=mix(c,horC*.75+sunC*.16+.02*emis,cl*.8); o=vec4(c,1.); }
    #else
    vec3 col=vC.rgb*vC.rgb*(vC.rgb*.2+.8); float D=distance(vW,eye);
    #ifdef BLEND
    #ifdef STUDIO
    if(m==12){ vec3 N=normalize(vN), V=normalize(eye-vW), e=env(reflect(-V,N)); float fr=.07+.93*pow(1.-max(dot(N,V),0.),5.), a=clamp(.34+fr,0.,1.); o=vec4((vec3(.004,.006,.008)*.34+e*fr*1.5)/a,a); return; }
    #endif
    if(m==6){ float r=length(vU); if(r>1.) discard; float a=pow(1.-r,2.)*vD.x*emis; o=vec4(col*a*.55,0.); return; }
    if(m==22){ // one headlight on the road: white and narrow at the lamp, then wider, warmer and softer
      float t=clamp(vU.x*.5+.5,0.,1.), w=.075+.5*t, q=vU.y/w, a=exp(-q*q*2.2)*(1.-t)*(1.-t)*(.26+.34*exp(-t*6.)); vec2 h=vec2((t-.085)*7.,vU.y*4.2); a*=smoothstep(0.,.09,t); float hot=exp(-dot(h,h)*8.)*1.1; a+=exp(-q*q*7.)*exp(-t*5.)*.35; a*=smoothstep(1.,.6,abs(vU.y));
      o=vec4((mix(vec3(1.,.96,.86),vec3(1.,.88,.64),smoothstep(0.,.7,t))*a+hot)*vD.x*emis,0.); return; }
    if(m==16){ o=vec4(vC.rgb*vU.x,vD.x); return; } // flat colour, vU.x is the brightness
    if(m==9){ float r=length(vU); if(r>1.) discard; if(vC.r>.95&&vC.b<.3){ o=vec4(vec3(6.,2.6,.7)*(1.-r),vD.x); return; } o=vec4(col*(.08+skyC.b*.6)+lampC*.05,vD.x*.4*(1.-r*r)); return; }
    if(m==14){ float r=length(vU); if(r>1.) discard; o=vec4(0.,0.,0.,vD.x*(1.-r*r)); return; }
    o=vec4(col*(.6+emis*.5),vD.x*.8);
    #else
    #ifdef SOFT
    if(m==17||m==18){ float w=vU.x+(fbm(vW.xz*.16)-.5)*1.1+(fbm(vW.xz*.9+7.)-.5)*.5+(ns(vW.xz*5.)-.5)*.16; if(w<.5) discard; col*=.9+.1*smoothstep(.5,.62,w); if(m==17) col=mix(col,vC.rgb*vC.rgb*vec3(1.35,.95,.8),.3*smoothstep(.72,.5,w)); m=4; }
    #endif
    vec3 N=normalize(vN), V=normalize(eye-vW); if(m==11&&dot(N,V)<0.) N=-N;
    if(m==3) col=pow(tint,vec3(2.2))*vC.rgb*.8;
    #ifdef ITEM
    if(m==3&&lvA.x>.5) col=livery(col);
    #endif
    float mx=max(vC.r,max(vC.g,vC.b)), mn=min(vC.r,min(vC.g,vC.b)); if((m==4||m==0||m==8)&&mx-mn<.27&&vC.b>=vC.g) col=vec3(dot(col,vec3(.3,.5,.2)))*vec3(1.02,1.,.95);
    if(m==0) col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,.5);
    float rough=.9, f0=.02, em=0.; vec3 E=vec3(0.); float ao=1.;
    #ifdef WALL
    if(m==1){
      col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,.82); col=mix(col,vec3(.55,.48,.4),.12);
      vec2 seed=floor(vD*3.1)+floor(N.xz*7.); float kind=hash(seed+3.);
      vec2 bk=vec2(vU.x/.55+mod(floor(vU.y/.2),2.)*.5,vU.y/.2); float fade=1.-smoothstep(25.,60.,D); if(BRICK&&kind<.5&&fade>0.){ vec2 q=fract(bk); col*=1.-.28*fade*(step(q.x,.07)+step(q.y,.14)); col*=.9+.2*hash(floor(bk))*fade; }
      col*=.72+.42*fbm(vU*vec2(.5,.16)+seed); col*=1.-.25*smoothstep(2.5,0.,vD.y-vU.y);
      vec3 R=reflect(-V,N); vec3 er=env(R); float fr=.06+.94*pow(1.-max(dot(N,V),0.),5.);
      if(vU.y<3.8){
        float f=fract(vU.x/4.), s=hash(vec2(floor(vU.x/4.),1.)+seed);
        if(vU.y>3.05){ col=mix(col*.5,s<.33?vec3(.28,.05,.05):s<.66?vec3(.04,.14,.13):vec3(.3,.26,.18),.8); }
        else if(vU.y>.45&&f>.05&&f<.95){ float sh=.55+.45*fbm(vec2(vU.x*2.3,vU.y*3.)); E=(s<.6?vec3(1.,.66,.34):s<.8?vec3(.55,.75,1.):vec3(.06))*sh*winLit*1.5*(.5+vU.y*.25); col=vec3(.02); E+=er*fr; if(f<.075||f>.925||abs(f-.5)<.01||vU.y<.55){ col=vec3(.03); E=vec3(0.); } rough=.2; }
        else col*=.5;
      } else {
        vec2 g=vec2(vU.x/3.1,(vU.y-3.8)/3.3), id=floor(g), f=fract(g); float s=hash(id+seed);
        if(vD.y-vU.y>.6){
          if(f.x>.24&&f.x<.76&&f.y>.2&&f.y<.8){ bool fm=f.x<.265||f.x>.735||f.y<.225||f.y>.78||abs(f.x-.5)<.008; col=vec3(.025); float cur=step(f.x,.24+.2*hash(id+5.))+step(.76-.2*hash(id+9.),f.x); vec3 room=mix(vec3(1.,.62,.3),vec3(.8,.85,1.),step(.8,hash(id+seed+2.)))*(.5+.5*fbm(f*5.+id))*(cur>0.?.55:1.); E=s<.36?room*winLit*1.2:cur*vec3(.05); E+=er*(fr+.12); if(f.y>.72) E*=.5; if(fm){ col=vec3(.5,.48,.44)*.5; E=vec3(0.); } }
          else if(f.x>.2&&f.x<.8&&f.y>.14&&f.y<.2) col=vec3(.42,.4,.37); else if(f.x>.2&&f.x<.8&&f.y>.09&&f.y<=.14) col*=.55;
        }
      }
      ao=mix(.55,1.,smoothstep(0.,6.,vW.y));
    }
    #endif
    float mir=0.;
    #ifndef REFL
    #ifndef STUDIO
    if(m==0||m==4) col*=.8+.35*fbm(vW.xz*1.3+vW.y);
    #endif
    #ifdef GROUND
    if(m==15){ float k=smoothstep(110.,40.,D), a=abs(fract(vU.y/1.25)-.5); col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,.72); col*=(.48+.45*fbm(vW.xz*.35))*(1.-.3*k*smoothstep(.2,.42,a)); }
    bool grass=m==4&&vC.g>vC.r+.05&&vC.g>vC.b+.08; if(grass){ col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,.72)*(.62+.6*fbm(vW.xz*.5)); }
    if(m==4&&!grass&&(vW.y>.1||vW.y<-.03)&&vW.y<.2&&mx-mn<.27&&mx<.72){ vec2 q=abs(fract(vW.xz/2.)-.5); float w=clamp(D/900.,.008,.03); if(max(q.x,q.y)>.5-w) col*=.62; col*=.92+.16*hash(floor(vW.xz/2.)); col*=1.-.25*smoothstep(.62,.7,fbm(vW.xz*.4)); }
    if(m==4&&!grass&&vW.y>.01&&vW.y<.05) col*=.55+.5*smoothstep(.35,.6,fbm(vW.xz*1.8));
    
    if(m==8){ float n=fbm(vW.xz*.22), g=hash(floor(vW.xz*14.)); col=vec3(.052,.052,.055)*(.72+.6*n)*(.85+.3*g*(1.-smoothstep(20.,60.,D))); mir=wet*(.25+.75*smoothstep(.42,.6,fbm(vW.xz*.13+4.))); col*=roadWear(vU,vD,vC.rgb,vW.xz,D); }
    if(m==4) mir=grass?0.:wet*.35;
    #ifdef SOFT
    // the beach where it meets the sea. vU.x: metres inland from the water's edge (below zero: out in the sea), vU.y: 0 to 1, how much of a beach it is
    vec3 sand=col; float shoreS=0.; if(m==24){ if(vU.x>0.&&vU.y<.05+.7*fbm(vW.xz*.3)) discard; sand*=(.8+.35*fbm(vW.xz*1.3))*(1.-.38*wet); m=7; m0=24; }
    #endif
    if(m==4||m==8||m==15) col*=1.-.38*wet*(m==8?.6:1.);
    if(m==7){ vec2 p=vW.xz; vec2 dn=vec2(ns(p*.5+time)-ns(p*.5+time+vec2(.4,0.)),ns(p*.5-time)-ns(p*.5-time+vec2(0.,.4)))+.5*vec2(ns(p*1.7+time)-ns(p*1.7+time+.3),ns(p*1.6-time*1.2)-ns(p*1.6-time*1.2+.3)); N=normalize(vec3(dn.x*.45,1.,dn.y*.45)); col=vec3(.012,.05,.06); vec3 R=reflect(-V,N); R.y=abs(R.y)+.12; E=env(R)*(.06+.94*pow(1.-max(dot(N,V),0.),4.)); E=min(E,skyC*.5+lampC*.14+.03)*(1.+.25*rain); }
    #ifdef SOFT
    if(m0==24){ vec2 p=vW.xz; float calm=step(1.5,vU.y), fd=smoothstep(0.,1.,vU.y), w1=(fbm(p*.07)-.5)*(1.-.45*calm), swash=(1.-.8*calm)*sin(time*.55+fbm(p*.03)*9.)*.9, s=vU.x-1.6+w1*5.+(fbm(p*.45+3.)-.5)*1.3; s=mix(vU.x,s,fd); swash*=fd; float e=s-swash; // e: how far above this moment's waves
      float wetS=fd*smoothstep(5.5,.3,s+w1*2.)*smoothstep(13.,8.,vU.x), d=max(-e,0.), deep=max(max(1.-exp(-d*.17),1.-fd),smoothstep(-15.,-24.,vU.x)); vec3 wsand=sand*mix(1.,.6,wetS), shal=mix(wsand*vec3(.62,.95,.9),vec3(.03,.17,.18),smoothstep(0.,9.,d)); 
      if(calm>.5) shal=mix(wsand*vec3(.6,.85,.7),vec3(.035,.13,.12),smoothstep(0.,7.,d)); float in1=smoothstep(-.25,.35,-e); col=mix(wsand,mix(shal,col,deep),in1); E*=in1*mix(1.,smoothstep(0.,12.,d),fd); N=normalize(mix(vec3(0.,1.,0.),N,in1*smoothstep(0.,6.,d)));
      float lace=smoothstep(.36,.62,fbm(p*.9+time*.05)), f1=smoothstep(1.1,0.,abs(e+.45))*lace*.5, f2=smoothstep(.9,0.,abs(e+4.6+w1*4.+sin(time*.4+p.y*.05)*1.2))*smoothstep(.45,.7,fbm(p*.6+7.))*.28; col=mix(col,vec3(.72,.76,.74),clamp(f1+f2,0.,1.)*fd*(1.-.88*calm)); mir=wet*.3*(1.-in1); }
    #endif
    #endif
    #endif
    if(m==11){ col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,.72)*.62; col*=.7+.6*ns(vW.xz*3.+vW.y*2.); }
    if(m==5){ vec3 t=pow(texture(tex,vU).rgb,vec3(2.2)); col=t; E=t*emis*.95; }
    if(m==23) E=col*(.8+emis*2.4); // a traffic light: clear in daylight too
    #ifdef WALL
    if(m==25) E=col/max(max(col.r,col.g),max(col.b,.02))*winLit*1.5; // a large lit window: some glow, but the building still shows
    #endif
    if(m==2){ E=col*(.12+emis*2.9);
    #ifdef STUDIO
    E=col*1.9;
    #endif
    }
    float sh=1.;
    #ifdef GROUND
    { vec2 q=texture(shad,gl_FragCoord.xy/res).rg; sh=min(q.r,q.g); }
    #endif
    #ifdef ITEM
    sh=vS;
    #endif
    #ifdef WALL
    if(m==1) sh=smoothstep(-2.5,2.5,vW.y-15.+24.*sunD.y/max(length(sunD.xz),.05)); // the building across the street
    #endif
    float nl=max(dot(N,sunD),0.); if(m==11) nl=nl*.7+.25;
    vec3 amb=mix(gndC,mix(skyC,horC,.35),N.y*.5+.5)*ao; amb+=lampC*winLit*exp(-max(vW.y-.5,0.)/4.5)*(N.y>.7?.10:.34);
    vec3 c=col*(sunC*nl*sh+amb), sp=vec3(0.);
    #ifdef STUDIO
    float low=vW.y>-.17?mix(.3,1.,smoothstep(-.12,.6,vW.y)):1.; c=col*(vec3(.95,.97,1.)*pow(max(N.y*.5+.5,0.),2.)*.95+vec3(.55,.57,.6)*max(dot(N,normalize(vec3(.8,.35,.6))),0.)*.6+vec3(.5,.52,.58)*max(dot(N,normalize(vec3(-.85,.3,.5))),0.)*.6+.05)*1.22*low; if(m==3) c=c*.62+col*pow(max(dot(N,V),0.),2.5)*.16*low;
    #endif
    #ifndef REFL
    #ifdef ITEM
    for(int i=0;i<6;i++){ vec3 l=lamps[i]-vW; float d2=dot(l,l); l/=sqrt(d2); float at=26./(d2+9.); c+=col*lampC*at*(max(dot(N,l),0.)*.9+.1); sp+=lampC*at*pow(max(dot(N,normalize(l+V)),0.),90.)*3.; }
    #endif
    if(headP.w>0.){ vec3 l=headP.xyz-vW; float d2=dot(l,l); l/=sqrt(d2); float cone=smoothstep(.80,.97,dot(-l,headD)); float al=max(dot(vW-headP.xyz,headD),0.), lt=abs(dot(vW.xz-headP.xz,vec2(-headD.z,headD.x))), wd=.3+al*.11; float two=exp(-pow((lt-.66)/wd,2.)); /* two lamps, which become one light further away */ float k=headP.w*cone*mix(two,1.,smoothstep(7.,20.,al))*34./(d2+16.)*(m==8||m==4?.55+.45*max(dot(N,l),0.):max(dot(N,l),0.)); c+=(col+.012)*vec3(1.,.94,.82)*k; }
    #endif
    #ifndef GROUND
    vec3 H=normalize(V+sunD); float ndh=max(dot(N,H),0.);
    if(m==3||m==12){ vec3 R=reflect(-V,N); float fr=(m==12?.08:.05)+.95*pow(1.-max(dot(N,V),0.),5.); if(m==12) c=vec3(.006,.008,.01); 
      #ifdef STUDIO
      c+=envS(R,N)*(m==12?fr*1.3:.055+.945*pow(1.-max(dot(N,V),0.),5.))*mix(.5,1.,low); }
      #else
      c+=sp+env(R)*fr*(m==12?1.3:.85)+sunC*sh*(pow(ndh,420.)*7.+pow(ndh,40.)*.07); }
      #endif
    if(m==20||m==21){ vec3 R=reflect(-V,N); float f=pow(1.-max(dot(N,V),0.),5.); 
      #ifdef STUDIO
      c=m==20?c*.75+envS(normalize(R+N*.5),N)*mix(col*1.15,vec3(1.),f*.5):c+envS(R,N)*(.03+.4*f); }
      #else
      c=m==20?c*.75+env(normalize(R+N*.5))*mix(col*1.15,vec3(1.),f*.5):c+env(R)*(.03+.4*f); }
      #endif
    #endif
    #ifdef GROUND
    if(mir>0.){ vec2 d=vec2(ns(vW.xz*2.3)-.5,ns(vW.xz*2.1+9.)-.5)*mix(.03,.006,mir);
      if(rain>0.&&D<75.) for(int k=0;k<2;k++){ vec2 p=vW.xz*(k==0?.9:1.4)+float(k)*7.3, id=floor(p); float h=hash(id), t=fract(time*1.5+h*9.); vec2 q=fract(p)-.5-(vec2(hash(id+3.),hash(id+8.))-.5)*.4; float l=length(q), ring=smoothstep(.07,0.,abs(l-t*.42))*(1.-t)*rain; d+=q/max(l,.02)*ring*.03; c+=ring*(horC*.10+lampC*.03); } // raindrop rings
      vec2 uv=gl_FragCoord.xy/res; vec3 r=vec3(0.); for(int i=0;i<4;i++) r+=texture(refl,uv+d+vec2(0.,(float(i)-1.5)*.011*(1.6-mir))).rgb; r*=.25; float fr=.42+.58*pow(1.-max(V.y,0.),2.); c=c*(1.-.4*mir)+r*fr*mir; }
    #endif
    c+=E;
    float f=1.-exp(-pow(D/fogD,1.7)); vec3 fc=fogC+sunC*.18*pow(max(dot(-V,sunD),0.),6.); c=mix(c,fc,f);
    o=vec4(c,1.);
    #endif
    #endif
    #endif
  }`;
  const PV = `#version 300 es
  out vec2 u; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); u=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
  const PF = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; uniform sampler2D a,b; uniform int k; uniform vec2 d; uniform vec4 g;
  void main(){
    if(k==0){ vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=min(texture(a,u+d*vec2(float(i&1)-.5,float(i>>1)-.5)).rgb,vec3(12.)); c/=4.; float l=max(c.r,max(c.g,c.b)); o=vec4(c*smoothstep(.85,1.9,l),1.); return; }
    if(k==1){ vec3 c=vec3(0.); float w=0.; for(int i=-4;i<=4;i++){ float q=exp(-float(i*i)/9.); c+=texture(a,u+d*float(i)).rgb*q; w+=q; } o=vec4(c/w,1.); return; }
    vec3 c=texture(a,u).rgb+texture(b,u).rgb*g.y; c*=g.x; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));
    float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,g.z); vec2 q=u-.5; c*=1.-dot(q,q)*.75; c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5)-.5)*.022; o=vec4(c,1.);
  }`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
  const NAMES = ['VP', 'M', 'time', 'eye', 'focus', 'tint', 'tex', 'noi', 'wet', 'rain', 'emis', 'winLit', 'fogD', 'sunD', 'sunC', 'skyC', 'horC', 'gndC', 'fogC', 'lampC', 'res', 'refl', 'headP', 'headD', 'shad', 'lvA', 'lvC'];
  // One source, several small programs: only the ones that need it pay for discard, sky or reflections.
  const make = defs => { const p = gl.createProgram(), H = '#version 300 es\n' + defs.map(d => `#define ${d}\n`).join('') + (defs.includes('REFL') ? '#define BRICK false\n' : '#define BRICK true\n'); gl.attachShader(p, sh(gl.VERTEX_SHADER, H + VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, H + FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const U = { p }; for (const k of NAMES) U[k] = gl.getUniformLocation(p, k); U.lamps = gl.getUniformLocation(p, 'lamps[0]'); return U; };
  const PR = { item: make(['ITEM']), wall: make(['WALL']), ground: make(['GROUND']), soft: make(['GROUND', 'SOFT']), refl: make(['REFL', 'WALL']), blend: make(['BLEND']), sky: make(['SKY']), studio: make(['ITEM', 'STUDIO']), glass: make(['BLEND', 'STUDIO']), shadow: make(['SHADOW']) };
  { // tiling noise, computed once: r = value noise, g = four octaves of it. 64 cells across.
    const N = 512, px = new Uint8Array(N * N * 4), lat = new Float32Array(64 * 64); let sd = 7; for (let i = 0; i < 4096; i++) lat[i] = (sd = sd * 16807 % 2147483647) / 2147483647;
    const v = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const L = (a, b) => lat[(a & 63) + (b & 63) * 64]; return (L(i, j) * (1 - f) + L(i + 1, j) * f) * (1 - g) + (L(i, j + 1) * (1 - f) + L(i + 1, j + 1) * f) * g; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = x / 8, b = y / 8, n = v(a, b), o = (x + y * N) * 4; px[o] = n * 255; px[o + 1] = (n * .5 + v(a * 2 + 7, b * 2 + 7) * .27 + v(a * 4 + 3, b * 4 + 3) * .15 + v(a * 8, b * 8) * .08) * 255; }
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.activeTexture(gl.TEXTURE0);
  }

  const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
  // Mesh builder ------------------------------------------------------------
  class Mesh {
    constructor() { this.v = []; }
    quad(a, b, c, d, col, mat, uv, dim) { // called a million times while the city is built, so it makes no arrays of its own
      let r, g, l; if (typeof col === 'number') { r = (col >> 16 & 255) / 255; g = (col >> 8 & 255) / 255; l = (col & 255) / 255; } else { r = col[0]; g = col[1]; l = col[2]; }
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2]; let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      const w = Math.hypot(ux, uy, uz), h = Math.hypot(wx, wy, wz), D0 = dim ? dim[0] : w, D1 = dim ? dim[1] : h, v = this.v;
      const a0 = uv ? uv[0][0] : 0, a1 = uv ? uv[0][1] : 0, b0 = uv ? uv[1][0] : w, b1 = uv ? uv[1][1] : 0, c0 = uv ? uv[2][0] : w, c1 = uv ? uv[2][1] : h, d0 = uv ? uv[3][0] : 0, d1 = uv ? uv[3][1] : h;
      v.push(a[0], a[1], a[2], nx, ny, nz, r, g, l, mat, a0, a1, D0, D1, b[0], b[1], b[2], nx, ny, nz, r, g, l, mat, b0, b1, D0, D1, c[0], c[1], c[2], nx, ny, nz, r, g, l, mat, c0, c1, D0, D1);
      v.push(a[0], a[1], a[2], nx, ny, nz, r, g, l, mat, a0, a1, D0, D1, c[0], c[1], c[2], nx, ny, nz, r, g, l, mat, c0, c1, D0, D1, d[0], d[1], d[2], nx, ny, nz, r, g, l, mat, d0, d1, D0, D1);
      return this;
    }
    // frustum: base rect at y0, top rect at y1
    fr(x0, x1, z0, z1, y0, X0, X1, Z0, Z1, y1, col, mat = 0, top = col, topMat = mat === 1 ? 0 : mat) {
      const s = (a, b, A, B) => this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [B[0], y1, B[1]], [A[0], y1, A[1]], col, mat);
      s([x0, z1], [x1, z1], [X0, Z1], [X1, Z1]); s([x1, z1], [x1, z0], [X1, Z1], [X1, Z0]);
      s([x1, z0], [x0, z0], [X1, Z0], [X0, Z0]); s([x0, z0], [x0, z1], [X0, Z0], [X0, Z1]);
      return this.quad([X0, y1, Z1], [X1, y1, Z1], [X1, y1, Z0], [X0, y1, Z0], top, topMat);
    }
    box(cx, y, cz, sx, sy, sz, col, mat = 0, top, topMat) {
      const a = cx - sx / 2, b = cx + sx / 2, c = cz - sz / 2, d = cz + sz / 2;
      return this.fr(a, b, c, d, y, a, b, c, d, y + sy, col, mat, top, topMat);
    }
    vx(p, n, col, mat) { const k = typeof col === 'number'; this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], k ? (col >> 16 & 255) / 255 : col[0], k ? (col >> 8 & 255) / 255 : col[1], k ? (col & 255) / 255 : col[2], mat, 0, 0, 9, 9); }
    grid(P, C) { // P[i][j] points, smooth normals; C(i,j) -> [col,mat] or null
      const n = P.length, k = P[0].length, N = P.map(r => r.map(() => [0, 0, 0])); for (let i = 0; i < n - 1; i++) for (let j = 0; j < k - 1; j++) { const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1], u = [0, 1, 2].map(q => c[q] - a[q]), v = [0, 1, 2].map(q => d[q] - b[q]), x = cross(u, v); for (const [e, f] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) for (let q = 0; q < 3; q++) N[e][f][q] += x[q]; }
      for (const r of N) r.forEach((v, i) => r[i] = norm(v)); for (let i = 0; i < n - 1; i++) for (let j = 0; j < k - 1; j++) { const c = C(i, j); if (c) for (const [e, f] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) this.vx(P[e][f], N[e][f], c[0], c[1]); } return this; }
    ell(cx, cy, cz, rx, ry, rz, col, mat = 0, a = 10, b = 7) { const P = []; for (let i = 0; i <= a; i++) { const r = []; for (let j = 0; j <= b; j++) { const t = i / a * 6.2832, f = j / b * 3.1416; r.push([cx + rx * Math.cos(t) * Math.sin(f), cy - ry * Math.cos(f), cz - rz * Math.sin(t) * Math.sin(f)]); } P.push(r); } return this.grid(P, () => [col, mat]); }
    flat(x0, x1, z0, z1, y, col, mat = 4) { return this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], col, mat); }
    glow(cx, y, cz, rx, rz, col, k) {
      return this.quad([cx - rx, y, cz + rz], [cx + rx, y, cz + rz], [cx + rx, y, cz - rz], [cx - rx, y, cz - rz], col, 6, [[-1, -1], [1, -1], [1, 1], [-1, 1]], [k, 0]);
    }
    beam(x0, x1, z, w, y, k) { return this.quad([x0, y, z + w], [x1, y, z + w], [x1, y, z - w], [x0, y, z - w], [1, 1, 1], 22, [[-1, 1], [1, 1], [1, -1], [-1, -1]], [k, 0]); } // a headlight
    build() { const b = new Buf(this.v); this.v = []; return b; }
  }
  const BALL = new Float32Array(6);
  // 14 numbers per vertex packed into 36 bytes
  function pack(arr) {
    const n = arr.length / 14, ab = new ArrayBuffer(n * 36), f = new Float32Array(ab), i8 = new Int8Array(ab), u8 = new Uint8Array(ab);
    for (let i = 0, a = 0, w = 0, b = 0; i < n; i++, a += 14, w += 9, b += 36) { f[w] = arr[a]; f[w + 1] = arr[a + 1]; f[w + 2] = arr[a + 2]; for (let k = 0; k < 3; k++) { i8[b + 12 + k] = Math.round(arr[a + 3 + k] * 127); u8[b + 16 + k] = Math.round(arr[a + 6 + k] * 255); } u8[b + 19] = arr[a + 9]; f[w + 5] = arr[a + 10]; f[w + 6] = arr[a + 11]; f[w + 7] = arr[a + 12]; f[w + 8] = arr[a + 13]; }
    return ab;
  }
  // What a camera can see. A mesh knows the box around every piece of PART corners, so that whatever lies outside the picture is never sent to be drawn
  const PART = 1200; let cam = null;
  function planes(m) { const P = []; for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) P.push(m[3] + s * m[i], m[7] + s * m[4 + i], m[11] + s * m[8 + i], m[15] + s * m[12 + i]); return P; }
  const sees = (P, x0, y0, z0, x1, y1, z1) => { for (let i = 0; i < 24; i += 4) { const a = P[i], b = P[i + 1], c = P[i + 2]; if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + P[i + 3] < 0) return false; } return true; };
  // sh: [x, z] when the box falls on the street as a shadow, this far for each metre of height
  const boxIn = (B, i, sh) => { if (!sh) return sees(cam, B[i], B[i + 1], B[i + 2], B[i + 3], B[i + 4], B[i + 5]); const t = Math.max(0, B[i + 4]), X = -sh[0] * t, Z = -sh[1] * t; return sees(cam, B[i] + Math.min(0, X), 0, B[i + 2] + Math.min(0, Z), B[i + 3] + Math.max(0, X), .2, B[i + 5] + Math.max(0, Z)); };
  function boxes(ab, n) {
    const f = new Float32Array(ab), B = new Float32Array((Math.ceil(n / PART) + 1) * 6); for (let i = 0; i < B.length; i += 6) { B[i] = B[i + 1] = B[i + 2] = 1e9; B[i + 3] = B[i + 4] = B[i + 5] = -1e9; }
    for (let i = 0, w = 0; i < n; i++, w += 9) { const o = (Math.floor(i / PART) + 1) * 6; for (let k = 0; k < 3; k++) { const v = f[w + k]; if (v < B[o + k]) B[o + k] = v; if (v > B[o + 3 + k]) B[o + 3 + k] = v; } }
    for (let o = 6; o < B.length; o += 6) for (let k = 0; k < 3; k++) { if (B[o + k] < B[k]) B[k] = B[o + k]; if (B[o + 3 + k] > B[3 + k]) B[3 + k] = B[o + 3 + k]; } return B; // the first box holds them all
  }
  const part = v => { const ab = pack(v), n = v.length / 14; return { ab, n, B: boxes(ab, n) }; };
  class Buf {
    constructor(arr, dyn) {
      this.vao = gl.createVertexArray(); this.b = gl.createBuffer(); this.dyn = dyn; this.n = 0;
      gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
      [[3, gl.FLOAT, false, 0], [3, gl.BYTE, true, 12], [4, gl.UNSIGNED_BYTE, true, 16], [2, gl.FLOAT, false, 20], [2, gl.FLOAT, false, 28]].forEach(([k, t, nm, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, t, nm, 36, o); });
      if (arr) this.set(arr);
    }
    set(arr) { const q = arr instanceof ArrayBuffer ? arr : pack(arr); this.n = q.byteLength / 36; gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferData(gl.ARRAY_BUFFER, q, this.dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); this.box = this.dyn ? null : boxes(q, this.n); this.at = null; }
    // or filled bit by bit: first the room for n corners, then the parts (see part) one after the other
    room(n) { this.n = 0; this.box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; this.at = []; gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferData(gl.ARRAY_BUFFER, n * 36, gl.STATIC_DRAW); return this; }
    add(p) { gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferSubData(gl.ARRAY_BUFFER, this.n * 36, p.ab); const B = this.box; for (let k = 0; k < 3; k++) { B[k] = Math.min(B[k], p.B[k]); B[3 + k] = Math.max(B[3 + k], p.B[3 + k]); } for (let i = 6, o = 0; o < p.n; i += 6, o += PART) { this.at.push(this.n + o); for (let k = 0; k < 6; k++) B.push(p.B[i + k]); } this.n += p.n; }
    free() { gl.deleteBuffer(this.b); gl.deleteVertexArray(this.vao); this.n = 0; }
    draw() { if (!this.n) return; gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLES, 0, this.n); }
    drawSeen(sh) { // a mesh that stands still: only the pieces in the picture
      if (!this.n) return; const B = this.box; if (!B) return this.draw(); if (!boxIn(B, 0, sh)) return; if (this.n <= PART) return this.draw(); let a = -1; gl.bindVertexArray(this.vao);
      const at = this.at, m = at ? at.length : Math.ceil(this.n / PART); for (let j = 0, k = 6; j < m; j++, k += 6) { const i = at ? at[j] : j * PART, y = boxIn(B, k, sh); if (y && a < 0) a = i; if (!y && a >= 0) { gl.drawArrays(gl.TRIANGLES, a, i - a); a = -1; } } if (a >= 0) gl.drawArrays(gl.TRIANGLES, a, this.n - a);
    }
    seenAt(m, sh) { // a mesh at a place: the ball around it
      const B = this.box; if (!this.n || !B) return !!this.n; let r = 0; for (let k = 0; k < 3; k++) { const q = Math.max(Math.abs(B[k]), Math.abs(B[3 + k])); r += q * q * (m[k * 4] ** 2 + m[k * 4 + 1] ** 2 + m[k * 4 + 2] ** 2); } r = Math.sqrt(r); const x = m[12], y = m[13], z = m[14]; BALL[0] = x - r; BALL[1] = y - r; BALL[2] = z - r; BALL[3] = x + r; BALL[4] = y + r; BALL[5] = z + r; return boxIn(BALL, 0, sh);
    }
  }
  // Matrices ----------------------------------------------------------------
  const I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const mul = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s; } return r; };
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function viewProj(eye, at, up, fov, asp) {
    const f = norm([at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]]), s = norm(cross(f, up)), u = cross(s, f);
    const V = new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -(s[0] * eye[0] + s[1] * eye[1] + s[2] * eye[2]), -(u[0] * eye[0] + u[1] * eye[1] + u[2] * eye[2]), f[0] * eye[0] + f[1] * eye[1] + f[2] * eye[2], 1]);
    const t = 1 / Math.tan(fov / 2), n = 1.5, F = 420;
    return mul(new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (F + n) / (n - F), -1, 0, 0, 2 * F * n / (n - F), 0]), V);
  }
  // model: forward = +x, heading turns x toward z; pitch lifts the nose; roll about forward
  // The view of this frame, before it is drawn: is this box in it?
  const look = s => { cam = planes(viewProj(s.eye, s.at, s.up || [0, 1, 0], s.fov, canvas.clientWidth / (canvas.clientHeight || 1))); }, inView = (...b) => !cam || sees(cam, ...b);
  function model(x, y, z, h = 0, pitch = 0, roll = 0, sx = 1, sy = sx, sz = sx) {
    const ch = Math.cos(h), sn = Math.sin(h), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    const X = [ch * cp, sp, sn * cp], R = [-sn, 0, ch], Uv = cross(R, X);
    const Y = [0, 1, 2].map(i => Uv[i] * cr + R[i] * sr), Z = [0, 1, 2].map(i => R[i] * cr - Uv[i] * sr);
    return new Float32Array([X[0] * sx, X[1] * sx, X[2] * sx, 0, Y[0] * sy, Y[1] * sy, Y[2] * sy, 0, Z[0] * sz, Z[1] * sz, Z[2] * sz, 0, x, y, z, 1]);
  }
  function texture(cv) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  // Graphics levels: 0 low, 1 medium, 2 high
  const TIERS = [{ dpr: 1, ms: 0, refl: 0, blur: 1 }, { dpr: 1.25, ms: 2, refl: 3, blur: 1 }, { dpr: 1.6, ms: 4, refl: 2, blur: 2 }];
  let tier = 1, quality = 1, T = null;
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, TIERS[tier].dpr) * quality, w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
  }
  // The packed float format costs half the memory traffic of a 16-bit one
  const FMT = gl.getExtension('EXT_color_buffer_float') ? [gl.R11F_G11F_B10F, gl.RGB, gl.UNSIGNED_INT_10F_11F_11F_REV] : gl.getExtension('EXT_color_buffer_half_float') ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
  const maxMS = gl.getParameter(gl.MAX_SAMPLES);
  const post = gl.createProgram(); gl.attachShader(post, sh(gl.VERTEX_SHADER, PV)); gl.attachShader(post, sh(gl.FRAGMENT_SHADER, PF)); gl.linkProgram(post); const Q = {}; for (const k of ['a', 'b', 'k', 'd', 'g']) Q[k] = gl.getUniformLocation(post, k);
  const evao = gl.createVertexArray();
  const RV = `#version 300 es
  uniform mat4 VP; uniform vec3 eye, at; uniform float time, asp; out float a; out float e;
  float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
  void main(){ float i=float(gl_VertexID/6); int c=gl_VertexID%6; vec2 q=c==0?vec2(-1,0):c==1||c==3?vec2(1,0):c==2||c==4?vec2(-1,1):vec2(1,1);
    vec3 s=vec3(h(i),h(i+.37),h(i+.71)); const float R=74., H=34.; vec2 b=mod(s.xy*R-at.xz+R*.5,R)-R*.5+at.xz; float y=H*(1.-fract(s.z+time*(1.25+.35*h(i+.5)))); vec3 p=vec3(b.x+y*.10,y,b.y+y*.05), t=p+vec3(.16,1.55,.08);
    vec4 A=VP*vec4(p,1.), B=VP*vec4(t,1.); vec2 d=normalize((B.xy/B.w-A.xy/A.w)*vec2(asp,1.)+1e-5); vec4 P=q.y<.5?A:B; P.xy+=vec2(-d.y/asp,d.x)*q.x*.0017*P.w; gl_Position=P; e=q.y; a=.5+.5*h(i+.9); }`;
  const RF = `#version 300 es
  precision mediump float; in float a; in float e; uniform vec3 col; out vec4 o; void main(){ o=vec4(col,a*(.2+.5*e)); }`;
  const rprog = gl.createProgram(); gl.attachShader(rprog, sh(gl.VERTEX_SHADER, RV)); gl.attachShader(rprog, sh(gl.FRAGMENT_SHADER, RF)); gl.linkProgram(rprog); const RU = {}; for (const k of ['VP', 'eye', 'at', 'time', 'asp', 'col']) RU[k] = gl.getUniformLocation(rprog, k);
  const tx = (w, h) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, FMT[0], w, h, 0, FMT[1], FMT[2], null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; }, drop = o => { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); };
  const mask = (w, h) => { const o = tx(w, h); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, o.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); return o; };
  const rbuf = (att, fmt, w, h, ms) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); ms ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, fmt, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, att, gl.RENDERBUFFER, b); return b; };
  function targets(w, h) {
    if (T) { [T.m, T.r, T.b0, T.b1, T.sh].forEach(o => o && drop(o)); if (T.ms) gl.deleteFramebuffer(T.c); T.rb.forEach(q => gl.deleteRenderbuffer(q)); }
    const t = TIERS[tier], ms = Math.min(t.ms, maxMS), rb = [], out = tx(w, h); let c = out.f;
    if (ms) { c = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, c); rb.push(rbuf(gl.COLOR_ATTACHMENT0, FMT[0], w, h, ms)); } rb.push(rbuf(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24, w, h, ms));
    let m = null; if (t.refl) { m = tx(Math.round(w / t.refl), Math.round(h / t.refl)); rb.push(rbuf(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT16, m.w, m.h, 0)); }
    T = { sh: mask(Math.round(w / (tier ? 1.5 : 2)), Math.round(h / (tier ? 1.5 : 2))), w, h, c, ms, m, rb, r: out, b0: tx(w >> 2, h >> 2), b1: tx(w >> 2, h >> 2), tier };
  }
  let style = { sun: [-.45, .8, .3], sunC: [.12, .17, .32], skyC: [.04, .055, .12], horC: [.13, .085, .165], gndC: [.06, .04, .07], fogC: [.058, .04, .095], lampC: [1.3, .62, .26], emis: 1.5, winLit: 1, fogD: 210, wet: 1, expo: 1.4, bloom: .62, sat: 1.1 };
  let sky = null; const WHITE = [1, 1, 1], NOLAMP = new Float32Array(18);
  // s: ground[], walls[] (near first), mirror[] (walls to reflect), items, blobs, glows, glowItems, skid, dyn
  function render(s) {
    if (!sky) { const q = new Mesh(); q.ell(0, 0, 0, 400, 400, 400, 0xffffff, 13, 24, 16); sky = q.build(); }
    resize(); const w = canvas.width, h = canvas.height, S = style; if (!T || T.w !== w || T.h !== h || T.tier !== tier) targets(w, h);
    const VP = viewProj(s.eye, s.at, s.up || [0, 1, 0], s.fov, w / h), L = norm(S.sun), F = s.focus || s.at, wet = T.m ? S.wet : 0; let U;
    const use = (pr, vp) => { U = pr; gl.useProgram(U.p); gl.uniform1i(U.tex, 0); gl.uniform1i(U.refl, 1); gl.uniform1i(U.noi, 2); gl.uniform1i(U.shad, 6); for (const k of ['sunC', 'skyC', 'horC', 'gndC', 'fogC', 'lampC']) gl.uniform3fv(U[k], S[k]); gl.uniform3fv(U.sunD, L); for (const k of ['emis', 'winLit', 'fogD']) gl.uniform1f(U[k], S[k]); gl.uniform1f(U.time, s.time); gl.uniform3fv(U.eye, s.eye); gl.uniform3fv(U.focus, F); gl.uniform1f(U.wet, wet); gl.uniform1f(U.rain, S.rain || 0); gl.uniform2f(U.res, w, h); gl.uniform3fv(U.lamps, s.lamps || NOLAMP); gl.uniform4fv(U.headP, s.headP ? [s.headP[0], s.headP[1], s.headP[2], s.headP[3] * Math.min(1, S.emis / 1.5)] : [0, 0, 0, 0]); gl.uniform3fv(U.headD, s.headD || [1, 0, 0]); gl.uniformMatrix4fv(U.VP, false, vp); gl.uniformMatrix4fv(U.M, false, I); gl.uniform3f(U.tint, 1, 1, 1); };
    let fall = null; const world = a => { for (const b of a) b.drawSeen(fall); }, items = f => { for (const it of s.items) if ((f === 2 ? !it.noShadow : !f || it.mirror) && it.buf.seenAt(it.m, fall)) { gl.uniformMatrix4fv(U.M, false, it.m); gl.uniform3fv(U.tint, it.tint || WHITE); if (U.lvA) { const v = it.lv; if (v) { gl.uniform4fv(U.lvA, v.a); gl.uniform3fv(U.lvC, v.c); } else gl.uniform4f(U.lvA, 0, 0, 0, 0); } (f === true && it.lo || it.buf).draw(); } gl.uniformMatrix4fv(U.M, false, I); gl.uniform3f(U.tint, 1, 1, 1); };
    const clear = () => { gl.clearColor(...S.fogC, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.depthMask(true); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    // sun shadows: red = buildings and trees, green = cars and street furniture
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, T.sh.f); gl.viewport(0, 0, T.sh.w, T.sh.h); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    if (S.shadow) { gl.disable(gl.DEPTH_TEST); use(PR.shadow, VP); cam = planes(VP); fall = [L[0] / Math.max(L[1], .3), L[2] / Math.max(L[1], .3)]; gl.colorMask(true, false, false, false); world(s.walls); gl.colorMask(false, true, false, false); items(2); fall = null; gl.colorMask(true, true, true, true); gl.enable(gl.DEPTH_TEST); }
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, T.sh.t); gl.activeTexture(gl.TEXTURE0);
    if (wet) { gl.bindFramebuffer(gl.FRAMEBUFFER, T.m.f); gl.viewport(0, 0, T.m.w, T.m.h); clear(); const MP = mul(VP, new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])); cam = planes(MP); use(PR.refl, MP); world(s.mirror); items(true); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.m.t); gl.activeTexture(gl.TEXTURE0); }
    // nearest things first, so hidden pixels are never shaded
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.c); gl.viewport(0, 0, w, h); clear(); cam = planes(VP); use(s.studio ? PR.studio : PR.item, VP); items(); use(PR.wall, VP); world(s.walls); use(PR.ground, VP); world(s.ground); if (s.soft) { use(PR.soft, VP); s.soft.drawSeen(); }
    if (!s.cut) { use(PR.sky, VP); gl.depthMask(false); gl.uniformMatrix4fv(U.M, false, model(...s.eye)); sky.draw(); }
    use(PR.blend, VP); gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); for (const it of s.blobs || []) { gl.uniformMatrix4fv(U.M, false, it.m); it.buf.draw(); } gl.uniformMatrix4fv(U.M, false, I); if (s.studio) { use(PR.glass, VP); for (const it of s.glass || []) { gl.uniformMatrix4fv(U.M, false, it.m); it.buf.draw(); } gl.uniformMatrix4fv(U.M, false, I); } if (s.skid) s.skid.draw(); gl.blendFunc(gl.ONE, gl.ONE); for (const b of s.glows) b.drawSeen(); for (const it of s.glowItems) if (it.buf.seenAt(it.m)) { gl.uniformMatrix4fv(U.M, false, it.m); it.buf.draw(); }
    gl.uniformMatrix4fv(U.M, false, I); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); if (s.arrows) s.arrows.draw(); if (s.dyn) s.dyn.draw();
    if (S.rain > .02) { gl.useProgram(rprog); gl.bindVertexArray(evao); gl.uniformMatrix4fv(RU.VP, false, VP); gl.uniform3fv(RU.at, s.at); gl.uniform1f(RU.time, s.time % 600); gl.uniform1f(RU.asp, w / h); gl.uniform3fv(RU.col, S.horC.map((v, i) => v * .8 + S.lampC[i] * .12 + .05)); gl.disable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLES, 0, 6 * Math.round([500, 1000, 1500][tier] * S.rain)); }
    gl.disable(gl.BLEND); gl.depthMask(true);
    if (T.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.c); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.r.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); } else gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
    gl.useProgram(post); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(evao); gl.uniform1i(Q.a, 3); gl.uniform1i(Q.b, 4); const P = (k, src, dst, dx, dy) => { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : w, dst ? dst.h : h); gl.uniform1i(Q.k, k); gl.uniform2f(Q.d, dx, dy); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, null); P(0, T.r, T.b0, 2 / w, 2 / h); for (let k = 1; k <= TIERS[tier].blur; k++) { const q = k * 1.7; P(1, T.b0, T.b1, q / T.b0.w, 0); P(1, T.b1, T.b0, 0, q / T.b0.h); } gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, T.b0.t); gl.uniform4f(Q.g, S.expo, S.bloom, S.sat, 0); P(2, T.r, null, 0, 0);
    gl.activeTexture(gl.TEXTURE0); s.vp = VP;
  }
  const project = (VP, x, y, z) => { const c = i => VP[i] * x + VP[4 + i] * y + VP[8 + i] * z + VP[12 + i], w = c(3); return w > 0 ? [(c(0) / w + 1) / 2 * canvas.clientWidth, (1 - c(1) / w) / 2 * canvas.clientHeight] : null; };
  return { setStyle: x => style = x, Mesh, Buf, pack, part, model, look, inView, render, texture, hex, project, canvas, gl, setTier: t => tier = t, getTier: () => tier, setQuality: q => quality = q, getQuality: () => quality };
})();
