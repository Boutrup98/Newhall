// Draws the apartment (app/src/main/assets/img/home-*.webp), one picture for each light.
// Usage: node apartment.js out-folder, then photograph the SVG files with any browser at 1920 x 888.
// A tiny flat renderer: boxes and wall panels in perspective, drawn in list order
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nm=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)};
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
function scene(cam,at,f,st){const F=nm(sub(at,cam)),R=nm(cross(F,[0,1,0])),U=cross(R,F),W=1920,H=888,out=[];
 const P=p=>{const d=sub(p,cam),z=Math.max(.15,dot(d,F));return[(W/2+dot(d,R)/z*f),(H/2-dot(d,U)/z*f)]};
 const poly=(pts,fill,o={})=>{if(st.mask){const m=st.part;fill=m==='couch'?'#ff0000':m==='desk'?'#0000ff':m==='door'?'#00ff00':'#000000';o={}}else if(st.tint&&!o.em)fill='#'+[1,3,5].map((i,k)=>Math.min(255,Math.round(parseInt(fill.slice(i,i+2),16)*st.tint[k])).toString(16).padStart(2,'0')).join('');out.push(`<polygon points="${pts.map(p=>P(p).map(v=>v.toFixed(1)).join()).join(' ')}" fill="${fill}"${o.op?` opacity="${o.op}"`:''}${st.ink&&!o.no?` stroke="${st.ink}" stroke-width="${o.w||st.w}" stroke-linejoin="round"`:''}/>`)};
 const sh=st.shade; // [top, front(+z), side(+x), side(-x)]
 const box=(x,y,z,w,h,d,c,o={})=>{const X=x+w,Y=y+h,Z=z+d,T=k=>k<0?mix(c,st.dark,-k):mix(c,st.lite,k);
  if(cam[0]>X)poly([[X,y,z],[X,y,Z],[X,Y,Z],[X,Y,z]],T(sh[2]),o);if(cam[0]<x)poly([[x,y,z],[x,y,Z],[x,Y,Z],[x,Y,z]],T(sh[3]),o);
  if(cam[2]>Z)poly([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],T(sh[1]),o);if(cam[1]>Y)poly([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],T(sh[0]),o)};
 // a rounded shape seen from the front, pulled out from z0 to z1
 const round=(x,y,w,h,r,n=5)=>{const o=[],R=Array.isArray(r)?r:[r,r,r,r];[[x+w-R[0],y+h-R[0],0,R[0]],[x+R[1],y+h-R[1],1,R[1]],[x+R[2],y+R[2],2,R[2]],[x+w-R[3],y+R[3],3,R[3]]].forEach(([a,b,q,e])=>{for(let i=0;i<=(e?n:0);i++){const t=(q+i/n)*Math.PI/2;o.push([a+Math.cos(t)*e,b+Math.sin(t)*e])}});return o};
 const pull=(pr,z0,z1,c,o={})=>{const T=k=>k<0?mix(c,st.dark,-k):mix(c,st.lite,k),n=pr.length;for(let i=0;i<n;i++){const p=pr[i],q=pr[(i+1)%n],nx=q[1]-p[1],ny=p[0]-q[0],l=Math.hypot(nx,ny);if(l<1e-6||(cam[0]-p[0])*nx+(cam[1]-p[1])*ny<=0)continue;const u=ny/l,v=nx/l;poly([[p[0],p[1],z0],[q[0],q[1],z0],[q[0],q[1],z1],[p[0],p[1],z1]],T(u>0?sh[0]*u+(v>0?sh[2]:sh[3])*(1-u):(v>0?sh[2]:sh[3])),o)}poly(pr.map(p=>[p[0],p[1],z1]),T(sh[1]),o)};
 const back=(x0,y0,x1,y1,c,z=.01,o)=>poly([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],c,o),left=(z0,y0,z1,y1,c,x=.01,o)=>poly([[x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0]],c,o),floor=(x0,z0,x1,z1,c,o)=>poly([[x0,.004,z0],[x1,.004,z0],[x1,.004,z1],[x0,.004,z1]],c,o);
 return{out,P,poly,box,round,pull,back,left,floor}}

const LIGHT={
 morning:{sky:'#ffe9cf',far:'#e9c3ae',near:'#d9ab98',patch:'#e8c6a0',pop:.42,tint:[1.12,1.1,1.08],lite:'#fff0d8',vig:.42},
 day:{sky:'#d3e8ea',far:'#a5c0c8',near:'#8fadb8',patch:'#d8ccb0',pop:.5,tint:[1.2,1.22,1.2],lite:'#ffffff',vig:.34},
 evening:{sky:'#ffdca4',far:'#f0b27e',near:'#e09c6e',patch:'#d79f70',pop:.55,tint:[1,1,1],lite:'#ffd9a0',vig:.62},
 night:{sky:'#1a2440',far:'#10182c',near:'#0b1120',patch:'#4a5a7c',pop:.12,tint:[.62,.68,.84],lite:'#ffd9a0',vig:.7,lamp:1,lit:1},
 rain:{sky:'#9caab0',far:'#7f9098',near:'#6d7f88',patch:'#8a9494',pop:.16,tint:[.86,.92,.98],lite:'#e8eef0',vig:.55,lamp:1},
 mask:{mask:1,lite:'#ffffff',vig:0}}; // the mask shows what can be tapped: green door, red couch, blue desk
const fs=require('fs'),dir=process.argv[2]||'.';
for(const [name,V] of Object.entries(LIGHT)){const st={dark:'#1c2430',lite:V.lite,shade:[.16,-.12,-.36,-.3],tint:V.tint,mask:V.mask,part:''},s=scene([6.9,2.15,7.6],[2.75,1.0,0.4],1500,st),{out,poly,box,round,pull,back,left,floor,P}=s;
floor(0,0,9,7,'#4a4c4e');back(0,0,9,2.9,'#6f807f',0);left(0,0,7,2.9,'#566769',0);poly([[0,2.9,0],[9,2.9,0],[9,2.9,7],[0,2.9,7]],'#465457');
for(let z=.7;z<7;z+=.7)poly([[0,.005,z],[9,.005,z],[9,.005,z+.02],[0,.005,z+.02]],'#424446');
back(0,0,9,.14,'#5c6b6b');left(0,0,7,.14,'#475557');
// window with the city outside
back(3.55,.98,6.75,2.42,'#c99b74');back(3.68,1.1,6.62,2.3,V.sky,.01,{em:1});[[3.68,.5,.35],[4.1,.42,.62],[4.55,.34,.3],[4.95,.5,.5],[5.5,.3,.85],[5.85,.4,.42],[6.25,.37,.66]].forEach(([x,w,h])=>back(x,1.1,x+w,1.1+h,V.far,.01,{em:1}));back(4.2,1.1,4.6,1.36,V.near,.01,{em:1});back(5.2,1.1,5.8,1.3,V.near,.01,{em:1});if(V.lit)for(const [x,w,h] of [[3.68,.5,.35],[4.1,.42,.62],[4.95,.5,.5],[5.5,.3,.85],[5.85,.4,.42],[6.25,.37,.66]])for(let u=.07;u<w-.08;u+=.1)for(let v=.08;v<h-.06;v+=.11)if((Math.round(x*70+u*130+v*170))%5<2)back(x+u,1.1+v,x+u+.045,1.1+v+.05,'#ffd68f',.01,{em:1});
for(let i=0;i<7;i++)back(3.68,2.26-i*.075,6.62,2.292-i*.075,'#7d6a5c');back(5.12,1.1,5.17,2.3,'#c99b74');
// light on the floor
poly([[2.6,.006,1.5],[4.7,.006,1.5],[3.7,.006,3.4],[1.5,.006,3.4]],V.patch,{op:V.pop,em:1});poly([[4.85,.006,1.5],[5.9,.006,1.5],[5.0,.006,3.4],[3.9,.006,3.4]],V.patch,{op:V.pop,em:1});
// door
st.part='door';
left(1.75,0,2.85,2.22,'#3c484b');left(1.83,0,2.77,2.14,'#8a5a45',.02);left(1.95,1.2,2.65,1.98,'#7b4e3c',.03);left(1.95,.2,2.65,1.05,'#7b4e3c',.03);box(.02,1.0,2.6,.06,.1,.07,'#e0b56a');st.part='';floor(.05,1.85,.65,2.75,'#7a5148');
left(3.0,1.25,3.12,1.42,'#c9c2b2',.02);left(3.5,1.15,4.5,2.1,'#e6d8b8',.02);left(3.58,1.23,4.42,2.02,'#3d5a6b',.03);
// posters
back(.55,1.35,1.35,2.35,'#e6d8b8');back(.62,1.42,1.28,2.28,'#d0694c',.02);poly([[.62,1.42,.03],[1.28,1.42,.03],[1.28,1.7,.03],[.98,1.95,.03],[.62,1.62,.03]],'#33505c');back(1.6,1.55,2.35,2.1,'#e6d8b8');back(1.66,1.61,2.29,2.04,'#54776f',.02);back(2.5,1.75,2.95,2.3,'#caa36a');back(2.55,1.8,2.9,2.25,'#2f3d4a',.02);
// shelf
box(.75,1.17,.02,1.9,.05,.22,'#7b5a45');[['#a8574a',.06,.2],['#d8c79c',.05,.24],['#3d5a6b',.08,.18],['#6d8f7d',.05,.22]].reduce((x,[c,w,h])=>(box(x,1.22,.05,w,h,.14,c),x+w+.01),.85);box(2.2,1.22,.06,.16,.12,.14,'#7c6a58');[-.1,.05,.16].forEach((d,i)=>poly([[2.28,1.33,.13],[2.28+d,1.56-i*.04,.13],[2.34+d,1.5-i*.04,.13]],'#6d8f5d'));
// couch
st.part='couch';
{const K='#3d6d67',S='#4c807a',W='#6b4632';
for(const [x,z] of [[.72,.2],[3.12,.2],[.72,.92],[3.12,.92]])box(x,0,z,.08,.12,.08,W);
pull(round(.72,.3,2.5,.66,[.1,.1,0,0]),.12,.36,K);
pull(round(.58,.11,.24,.6,[.11,.11,.02,.02]),.12,1.02,K);
box(.82,.11,.36,2.4,.26,.655,K);
pull(round(.84,.44,1.12,.5,[.09,.09,.04,.04]),.36,.52,S);pull(round(1.98,.44,1.12,.5,[.09,.09,.04,.04]),.36,.52,S);
pull(round(.84,.35,1.12,.19,.06),.42,1.04,S);pull(round(1.98,.35,1.12,.19,.06),.42,1.04,S);
pull([[1.0,.55],[1.38,.54],[1.42,.9],[1.02,.92]],.54,.64,'#d98d55');pull([[2.6,.55],[2.98,.56],[2.94,.88],[2.58,.86]],.54,.64,'#e0c891');
pull(round(3.12,.11,.24,.6,[.11,.11,.02,.02]),.12,1.02,K);
pull(round(3.105,.26,.27,.465,[.125,.125,.01,.01]),.4,.8,'#d8c79c');for(const z of [.45,.51,.69,.75])poly([[3.378,.27,z],[3.378,.27,z+.025],[3.378,.6,z+.025],[3.378,.6,z]],'#b5714c');pull(round(3.12,.11,.24,.6,[.11,.11,.02,.02]),.8,1.02,K);}
st.part='';
// lamp
box(3.5,0,.3,.3,.03,.3,'#2f3a3f');box(3.63,.03,.43,.04,1.45,.04,'#2f3a3f');box(3.47,1.45,.27,.36,.3,.36,V.lamp?'#ffdf9e':'#d9c08a',{em:V.lamp});
// desk, computer, chair
st.part='desk';
box(4.25,0,.2,.06,.74,.7,'#5d4638');box(6.35,0,.2,.06,.74,.7,'#5d4638');box(5.75,.2,.22,.6,.52,.66,'#6f5443');back(5.8,.48,6.3,.68,'#5d4638',.89);back(5.8,.24,6.3,.45,'#5d4638',.89);box(4.2,.74,.15,2.26,.06,.8,'#8d6b52');
box(5.05,.8,.33,.3,.02,.2,'#23292e');box(5.17,.8,.38,.06,.16,.05,'#23292e');box(4.78,.93,.38,.86,.52,.05,'#23292e');back(4.82,.97,5.6,1.41,'#27414d',.44,{em:1});for(const u of [-.097,.017])for(const v of [-.097,.017])poly(round(5.21+u,1.19+v,.08,.08,.02,3).map(p=>[p[0],p[1],.45]),'#f4f7f6',{em:1}); // the same four squares as on the car button
box(4.9,.8,.62,.6,.025,.18,'#c9c2b2');box(5.6,.8,.66,.08,.025,.12,'#c9c2b2');box(4.42,.8,.5,.11,.13,.11,'#d0694c');box(5.95,.8,.3,.3,.12,.24,'#d8c79c');box(5.97,.92,.32,.26,.05,.2,'#3d5a6b');
{const D='#2f3a3f',R='#b0563f',cx=5.2,cz=1.36;
// star base on wheels, back legs first
for(const a of [4.4,5.65,3.14,.62,1.88].sort((p,q)=>Math.sin(p)-Math.sin(q))){const c=Math.cos(a),n=Math.sin(a),e=[cx+c*.33,cz+n*.33],w=.026;box(e[0]-.03,0,e[1]-.03,.06,.06,.06,'#20282c');
const L=[cx-n*w,.13,cz+c*w],M=[cx+n*w,.13,cz-c*w],E=[e[0]-n*w,.085,e[1]+c*w],F=[e[0]+n*w,.085,e[1]-c*w],dn=p=>[p[0],p[1]-.035,p[2]];poly([dn(L),dn(E),E,L],mix(D,'#1c2430',.25));poly([dn(M),dn(F),F,M],mix(D,'#1c2430',.25));poly([dn(E),dn(F),F,E],mix(D,'#1c2430',.1));poly([L,E,F,M],mix(D,V.lite,.14))}
box(cx-.035,.1,cz-.035,.07,.32,.07,D);box(cx-.12,.4,cz-.12,.24,.035,.24,D);
box(4.86,.47,1.3,.03,.2,.05,D);pull(round(4.835,.66,.08,.045,.02,2),1.16,1.48,D);
pull(round(4.92,.435,.56,.11,.05),1.08,1.62,R);
box(5.51,.47,1.3,.03,.2,.05,D);pull(round(5.485,.66,.08,.045,.02,2),1.16,1.48,D);
pull(round(4.94,.6,.52,.44,[.13,.13,.09,.09]),1.56,1.65,R);
pull(round(cx-.04,.42,.08,.42,[.03,.03,0,0],3),1.65,1.685,D);}
st.part='';
// rug, table
floor(1.0,1.9,3.5,3.5,'#8c4f44',{op:.92});floor(1.12,2.0,3.38,3.4,'#a3604f',{op:.92});box(1.6,0,2.35,.06,.32,.06,'#4a372c');box(2.8,0,2.35,.06,.32,.06,'#4a372c');box(1.6,0,2.95,.06,.32,.06,'#4a372c');box(2.8,0,2.95,.06,.32,.06,'#4a372c');box(1.55,.32,2.3,1.36,.05,.76,'#7b5a45');box(1.8,.37,2.45,.42,.03,.3,'#e6d8b8');box(2.5,.37,2.6,.1,.12,.1,'#3d5a6b');
box(.12,0,3.35,.5,.4,.55,'#a98a63');box(.18,.4,3.42,.4,.28,.42,'#957752');
const L=P([3.65,1.55,.45]),glow=V.lamp?`<circle cx="${L[0]}" cy="${L[1]+60}" r="620" fill="url(#l)" style="mix-blend-mode:screen"/>`:'';
if(V.mask){fs.writeFileSync(dir+'/home-mask.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 888" width="1920" height="888" shape-rendering="crispEdges"><rect width="1920" height="888"/>${out.join('')}</svg>`);continue}
fs.writeFileSync(dir+'/home-'+name+'.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 888" width="1920" height="888"><defs><filter id="r" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5"/></filter><filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  .9 0 0 0 -.32"/></filter><radialGradient id="v" cx=".56" cy=".4" r=".8"><stop offset=".4" stop-color="#1b1f2c" stop-opacity="0"/><stop offset="1" stop-color="#1b1f2c" stop-opacity="${V.vig}"/></radialGradient><radialGradient id="l"><stop offset="0" stop-color="#ffb45e" stop-opacity=".62"/><stop offset=".35" stop-color="#e08a3c" stop-opacity=".26"/><stop offset="1" stop-color="#c0702c" stop-opacity="0"/></radialGradient></defs><rect width="1920" height="888" fill="#33353a"/><g filter="url(#r)">${out.join('')}</g>${glow}<rect width="1920" height="888" fill="url(#v)"/><rect width="1920" height="888" filter="url(#g)" opacity=".22" style="mix-blend-mode:overlay"/></svg>`);
}
