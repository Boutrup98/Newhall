// Small WebGL2 renderer: flat-shaded boxes with ink edges, projected shadows, glows.
'use strict';
const GFX = (() => {
  const canvas = document.getElementById('view');
  const gl = canvas.getContext('webgl2', { antialias: true, stencil: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const STRIDE = 14;
  const VS = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 c; layout(location=3) in vec2 uv; layout(location=4) in vec2 d;
  uniform mat4 VP, M; uniform float shadow;
  out vec3 vW, vN; out vec4 vC; out vec2 vU; out vec2 vD;
  void main(){
    vec4 w = M*vec4(p,1.);
    if(shadow>.5){ float h=min(max(w.y,0.),26.); w.xz += vec2(.42,.3)*h; w.y=.19; }
    vW=w.xyz; vN=mat3(M)*n; vC=c; vU=uv; vD=d; gl_Position=VP*w;
  }`;
  const FS = `#version 300 es
  precision highp float;
  in vec3 vW, vN; in vec4 vC; in vec2 vU; in vec2 vD; out vec4 o;
  uniform float shadow, time, ink, cut; uniform vec3 eye, focus, tint; uniform sampler2D tex;
  float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
  const vec3 INK=vec3(.075,.05,.12);
  void main(){
    if(shadow>.5){ o=vec4(.05,.02,.12,.42); return; }
    int m=int(vC.a+.5);
    if(cut>.5 && vW.y>1.2){
      vec3 ab=focus-eye; float t=clamp(dot(vW-eye,ab)/dot(ab,ab),0.,1.); float r=distance(vW,eye+ab*t);
      if(t<.985 && r<7.5){ float k=mod(floor(gl_FragCoord.x)+2.*floor(gl_FragCoord.y),4.)/4.; if(r<5.5||k>(r-5.5)/2.) discard; }
    }
    vec3 col=vC.rgb; float a=1.;
    if(m==6){ float r=length(vU); if(r>1.) discard; a=pow(1.-r,1.6)*vD.x; o=vec4(col*a,a); return; }
    if(m==9){ float r=length(vU); if(r>1.) discard; o=vec4(r>.8?INK:col,vD.x); return; }
    if(m==10){ o=vec4(col,vD.x); return; }
    if(m==3) col=tint*vC.rgb;
    vec3 N=normalize(vN);
    float l = N.y>.6 ? 1. : dot(N,normalize(vec3(-.62,.35,-.7)))>.15 ? .8 : dot(N,vec3(0.,0.,1.))>.5 ? .6 : .5;
    vec3 light=mix(vec3(.42,.32,.72),vec3(1.06,.95,.98),l);
    float glow=0.;
    if(m==1){
      vec2 seed=floor(vD*3.1)+floor(N.xz*7.);
      if(vU.y<3.8){
        float sx=vU.x/4.; float cell=floor(sx); float f=fract(sx);
        float s=hash(vec2(cell,1.)+seed);
        if(vU.y>3.1){ col=mod(floor(vU.x*1.6),2.)<1.?vec3(.98,.92,.8):(s<.33?vec3(.95,.3,.36):s<.66?vec3(.1,.66,.62):vec3(.98,.72,.2)); }
        else if(vU.y>.55&&f>.08&&f<.92){ col=s<.55?vec3(1.,.82,.45):s<.75?vec3(.5,.9,.92):vec3(.2,.16,.32); glow=s<.75?1.:0.; if(f<.11||f>.89||vU.y<.7||abs(f-.5)<.015)col=INK,glow=1.; }
      } else {
        vec2 g=vec2(vU.x/3.1,(vU.y-3.8)/3.3); vec2 id=floor(g), f=fract(g);
        float s=hash(id+seed);
        if(f.x>.24&&f.x<.76&&f.y>.24&&f.y<.8&&vD.y-vU.y>.5){
          bool e=f.x<.29||f.x>.71||f.y<.29||f.y>.75;
          col=e?INK:s<.3?vec3(1.,.8,.42):s<.36?vec3(1.,.45,.6):s<.42?vec3(.45,.92,.95):vec3(.16,.13,.3);
          glow=(e||s<.42)?1.:0.;
        }
      }
    }
    if(m==5){ col=texture(tex,vU).rgb; glow=1.; }
    if(m==2) glow=1.;
    if(m==7){ float w=sin(vW.z*.55+vW.x*.12+sin(vW.x*.16+time*.5)*1.9+time*.7), b=sin(vW.x*.21-vW.z*.09+time*.3); col=w>.93&&b>.1?vec3(.72,.55,.85):w>.6?col*1.18:col; glow=.6; }
    if(m==8){ float g=hash(floor(vW.xz*2.)); col*=.95+.09*g; }
    vec3 lit=col*light;
    if(l<.7&&glow<.5&&m!=3){ vec2 q=mat2(.707,-.707,.707,.707)*gl_FragCoord.xy/5.; if(length(fract(q)-.5)<.22) lit*=.84; }
    col=mix(lit,col,glow);
    if(m!=2&&m!=4&&m!=5&&m!=7&&m!=8){
      vec2 e2=min(vU,vD-vU); vec2 fw=fwidth(vU)*1.15; 
      if(e2.x<max(ink,fw.x)||e2.y<max(ink,fw.y)) col=INK;
    }
    float f=smoothstep(75.,210.,distance(vW,eye)); col=mix(col,vec3(.36,.17,.42),f*.85);
    o=vec4(col,a);
  }`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  const U = {}; for (const k of ['VP', 'M', 'shadow', 'time', 'ink', 'cut', 'eye', 'focus', 'tint', 'tex']) U[k] = gl.getUniformLocation(prog, k);

  const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
  // Mesh builder ------------------------------------------------------------
  class Mesh {
    constructor() { this.v = []; }
    quad(a, b, c, d, col, mat, uv, dim) {
      const C = typeof col === 'number' ? hex(col) : col;
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const L = Math.hypot(...n) || 1; n = n.map(x => x / L);
      const w = Math.hypot(...e1), h = Math.hypot(...e2);
      uv = uv || [[0, 0], [w, 0], [w, h], [0, h]]; dim = dim || [w, h];
      const P = [a, b, c, d];
      for (const i of [0, 1, 2, 0, 2, 3]) this.v.push(...P[i], ...n, ...C, mat, ...uv[i], ...dim);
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
    flat(x0, x1, z0, z1, y, col, mat = 4) { return this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], col, mat); }
    glow(cx, y, cz, rx, rz, col, k) {
      return this.quad([cx - rx, y, cz + rz], [cx + rx, y, cz + rz], [cx + rx, y, cz - rz], [cx - rx, y, cz - rz], col, 6, [[-1, -1], [1, -1], [1, 1], [-1, 1]], [k, 0]);
    }
    build() { return new Buf(this.v); }
  }
  class Buf {
    constructor(arr, dyn) {
      this.vao = gl.createVertexArray(); this.b = gl.createBuffer(); this.dyn = dyn; this.n = 0;
      gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
      let o = 0; [3, 3, 4, 2, 2].forEach((k, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, STRIDE * 4, o * 4); o += k; });
      if (arr) this.set(arr);
    }
    set(arr) { gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), this.dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); this.n = arr.length / STRIDE; }
    draw() { if (!this.n) return; gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLES, 0, this.n); }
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
  let quality = 1;
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2) * quality, w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
  }
  // scene: {eye,at,up,fov,focus,time,statics[],glows[],items[{buf,m,tint,ink}],glowItems[],dyn,skid,cut}
  function render(s) {
    resize(); const asp = canvas.width / canvas.height;
    const VP = viewProj(s.eye, s.at, s.up || [0, 1, 0], s.fov, asp);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(.36, .17, .42, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.useProgram(prog); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.uniformMatrix4fv(U.VP, false, VP); gl.uniform1f(U.time, s.time); gl.uniform3fv(U.eye, s.eye); gl.uniform3fv(U.focus, s.focus || s.at);
    gl.uniform1i(U.tex, 0); gl.uniform1f(U.shadow, 0); gl.uniform1f(U.cut, s.cut ? 1 : 0); gl.uniform1f(U.ink, .11); gl.uniform3f(U.tint, 1, 1, 1);
    gl.uniformMatrix4fv(U.M, false, I); for (const b of s.statics) b.draw();
    gl.uniform1f(U.cut, 0);
    const items = () => { for (const it of s.items) { gl.uniformMatrix4fv(U.M, false, it.m); gl.uniform3fv(U.tint, it.tint || [1, 1, 1]); gl.uniform1f(U.ink, it.ink || .05); it.buf.draw(); } };
    items();
    // shadows, once per pixel through the stencil
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    gl.uniform1f(U.shadow, 1); gl.uniformMatrix4fv(U.M, false, I); for (const b of s.casters) b.draw();
    for (const it of s.items) if (!it.noShadow) { gl.uniformMatrix4fv(U.M, false, it.m); it.buf.draw(); }
    gl.uniform1f(U.shadow, 0); gl.disable(gl.STENCIL_TEST);
    gl.uniformMatrix4fv(U.M, false, I); if (s.skid) s.skid.draw();
    gl.blendFunc(gl.ONE, gl.ONE);
    for (const b of s.glows) b.draw();
    for (const it of s.glowItems) { gl.uniformMatrix4fv(U.M, false, it.m); it.buf.draw(); }
    gl.uniformMatrix4fv(U.M, false, I); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (s.dyn) s.dyn.draw(); gl.depthMask(true); s.vp = VP;
  }
  const project = (VP, x, y, z) => { const c = i => VP[i] * x + VP[4 + i] * y + VP[8 + i] * z + VP[12 + i], w = c(3); return w > 0 ? [(c(0) / w + 1) / 2 * canvas.clientWidth, (1 - c(1) / w) / 2 * canvas.clientHeight] : null; };
  return { Mesh, Buf, model, render, texture, hex, project, canvas, gl, setQuality: q => quality = q, getQuality: () => quality };
})();
