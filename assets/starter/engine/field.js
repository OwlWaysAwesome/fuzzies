/* field.js: draws soft bodies as a height field (WebGL2), shaded by a swappable material.
   Pass 1 splats every blob into a half-float texture: R height, GB gradient, A heat.
   Pass 2 thresholds that texture and lights it. Blobs merge because their heights add.
   Falls back to flat Canvas2D ellipses. No dependencies. */
export const MATERIALS = {
  // Wet and dark or bright: studio softbox, strip light, sharp highlight, bounce from the page. Ink, oil, syrup, lacquer.
  liquid: `vec4 shade(float f,vec2 g,float heat,vec2 px){
    vec3 d0=dome(f,g); float curved=smoothstep(.998,.95,d0.z);                       // wide flat stretches get slow silk, not glare
    vec2 rip=(vec2(vn(px*.021+uT*.35),vn(px*.021+9.-uT*.3))-.5)*.14*curved+vec2(sin(px.y*.008+px.x*.003+uT*.5),sin(px.x*.007-px.y*.004-uT*.4))*.09*(1.-curved);
    vec3 n=normalize(d0+vec3(rip*inside(f),0.));
    vec3 l=normalize(vec3(uLight-px,380.)), h=normalize(l+vec3(0.,0.,1.)), r=reflect(vec3(0.,0.,-1.),n);
    float wrap=pow(max(dot(n,l)*.5+.5,0.),2.), fr=pow(1.-n.z,3.), k=inside(f);
    float box=band(r.x+.42,.26,.16)*band(r.y+.60,.22,.16)*curved, strip=band(r.x-.84,.03,.13)*band(r.y-.05,.3,.5);
    float sp=pow(max(dot(n,h),0.),110.)*.9+pow(max(dot(n,h),0.),16.)*.16*curved;
    vec3 base=mix(uBody,uAccent,heat*.85);
    vec3 c=base*(.20+1.12*wrap)*mix(.62,1.,k)+uRim*(box*.32+strip*.17+sp*(.25+.75*curved)+fr*.10)+uGround*fr*max(n.y,0.)*.9;
    return vec4(c+grain(px),1.)*edge(f); }`,
  // Matte, thumbed, warm in the shadows. Clay, dough, plasticine, wax.
  clay: `vec4 shade(float f,vec2 g,float heat,vec2 px){
    float th=vn(px*.06)+.5*vn(px*.17); vec3 n=normalize(dome(f,g)+vec3((vec2(vn(px*.05),vn(px*.05+7.))-.5)*.30*inside(f),0.));
    vec3 l=normalize(vec3(uLight-px,420.)); float d=dot(n,l), wrap=smoothstep(-.55,1.,d), k=inside(f);
    vec3 base=mix(uBody,uAccent,heat*.85), deep=base*base*.55+base*.12;
    vec3 c=mix(deep,base*1.08,wrap)*(.95+.07*th)*mix(.78,1.,k)+uRim*(pow(max(d,0.),9.)*.13+pow(1.-n.z,3.)*.16)+uGround*pow(1.-n.z,2.)*max(n.y,0.)*.35;
    return vec4(c+grain(px),1.)*edge(f); }`,
  // Light travels through it: bright where thin and on the side away from the lamp. Jelly, glass, soap, fruit.
  jelly: `vec4 shade(float f,vec2 g,float heat,vec2 px){
    vec3 n=dome(f,g); vec3 l=normalize(vec3(uLight-px,320.)), h=normalize(l+vec3(0.,0.,1.)), r=reflect(vec3(0.,0.,-1.),n);
    float k=inside(f), thru=pow(max(dot(-n.xy,l.xy)*.5+.5,0.),2.2)*(1.-n.z*.55), fr=pow(1.-n.z,2.5);
    vec3 base=mix(uBody,uAccent,heat*.85); float swirl=vn(px*.012+vec2(uT*.12,-uT*.09));
    vec3 c=base*(.52+.34*swirl)+mix(base,uRim,.45)*(thru*.85+fr*.30)+uRim*(pow(max(dot(n,h),0.),140.)+band(r.x+.45,.24,.08)*band(r.y+.62,.20,.08)*.42);
    float a=edge(f)*mix(.94,.80,k); return vec4(c+grain(px),1.)*a; }`,
  // A soft halo of fibres that leans with the surface. Felt, moss, peach skin, a small animal.
  fuzz: `vec4 shade(float f,vec2 g,float heat,vec2 px){
    vec2 d=-g/(length(g)+.02), t=vec2(-d.y,d.x); float hair=vn(vec2(dot(px,t)*.42,dot(px,d)*.07)+uT*.05), fine=vn(vec2(dot(px,t)*1.1,dot(px,d)*.16));
    float F2=f+(hair-.62)*.30*(1.-inside(f)); float a=edge(F2); vec3 n=dome(max(f,T),g); vec3 l=normalize(vec3(uLight-px,420.));
    float wrap=smoothstep(-.7,1.,dot(n,l)); vec3 base=mix(uBody,uAccent,heat*.85);
    vec3 c=base*(.34+.80*wrap)*(.84+.32*mix(hair,fine,.5))+mix(base,uRim,.6)*pow(1.-n.z,2.)*(.25+.55*wrap);
    return vec4(c+grain(px),1.)*a; }`,
  // Printed dots whose size follows the light. Good for editorial, news, music.
  halftone: `vec4 shade(float f,vec2 g,float heat,vec2 px){
    float a=edge(f); vec3 n=normalize(vec3(-g*1.5,1.)); vec3 l=normalize(vec3(uLight-px,420.));
    float tone=clamp(1.12-dot(n,l)*.72-(1.-edge(f-.10))*.25,.0,1.);
    float s=7.; mat2 r=mat2(.809,.588,-.588,.809); vec2 q=r*px/s; float d=length(fract(q)-.5);
    float dotr=sqrt(tone)*.74, w=fwidth(length(q))+.03; float ink=1.-smoothstep(dotr-w,dotr+w,d);
    vec3 c=mix(uRim,mix(uBody,uAccent,step(.45,heat)),ink); return vec4(c,1.)*a; }`,
  // Survey lines at equal heights. Good for maps, data, sound, science.
  contour: `vec4 shade(float f,vec2 g,float heat,vec2 px){
    float a=edge(f), h=height(f)*9.-uT*.12, w=max(fwidth(h),1e-4)*1.1;
    float ln=1.-smoothstep(w*.55,w*1.35,abs(fract(h)-.5)); float o=1.-smoothstep(.0,.05,abs(f-T)/max(fwidth(f),1e-4)*.03);
    vec3 c=mix(uBody,mix(uRim,uAccent,heat),max(ln,o)); return vec4(c,1.)*a; }`,
  // No surface at all, only light. Good for heat, energy, attention, sleep.
  ember: `vec4 shade(float f,vec2 g,float heat,vec2 px){
    float h=height(f), a=smoothstep(.0,.85,h); a*=a*(3.-2.*a);
    vec3 c=mix(uBody,uAccent,smoothstep(.12,.62,h)); c=mix(c,uRim,smoothstep(.58,.98,h));
    float grain=fract(52.9829189*fract(dot(px,vec2(.06711056,.00583715))))-.5; return vec4(c+grain*.03,1.)*a; }`,
};
const T = 0.28, REACH = 1.7, MAX = 2400, STRIDE = 8;
const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
const SPLAT_V = `#version 300 es
in vec2 q;in vec4 a;in vec3 b;uniform vec2 uSize;out vec2 v;flat out vec4 r;flat out vec2 w;
void main(){float c=cos(b.x),s=sin(b.x);v=q;vec2 k=q*a.zw*${REACH};vec2 p=a.xy+vec2(c*k.x-s*k.y,s*k.x+c*k.y);
float m=min(a.z,a.w);r=vec4(c,s,m/a.z,m/a.w);w=b.yz;vec2 n=p/uSize*2.-1.;gl_Position=vec4(n.x,-n.y,0.,1.);}`;
// kernel (1-d^2)^3 and its analytic gradient, so normals stay smooth at half resolution
const SPLAT_F = `#version 300 es
precision highp float;in vec2 v;flat in vec4 r;flat in vec2 w;out vec4 o;
void main(){float d=dot(v,v);if(d>=1.)discard;float k=1.-d,f=w.x*k*k*k;vec2 g=-6.*w.x*k*k*v*r.zw;
o=vec4(f,r.x*g.x-r.y*g.y,r.y*g.x+r.x*g.y,f*w.y);}`;
const SHADE_V = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`;
const shadeF = (body) => `#version 300 es
precision highp float;uniform sampler2D uF;uniform vec2 uRes,uLight;uniform float uT,uK;uniform vec3 uBody,uRim,uAccent,uGround;uniform vec4 uShadow;out vec4 o;
const float T=${T};
float edge(float f){float w=max(fwidth(f)*.8,1e-4);return smoothstep(T-w,T+w,f);}
float height(float f){return 1.-exp(-1.5*max(f,0.));}
float inside(float f){return 1.-exp(-1.7*max(f-T,0.));}                         // 0 at the edge, towards 1 deep in
float band(float v,float w,float s){return smoothstep(w+s,w,abs(v));}
float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*43.7);}
float vn(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hs(i),hs(i+vec2(1,0)),u.x),mix(hs(i+vec2(0,1)),hs(i+1.),u.x),u.y);}
vec3 grain(vec2 p){return vec3((fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))-.5)*.014);} // hides banding
vec3 dome(float f,vec2 g){float k=inside(f),z=sqrt(max(0.,1.-(1.-k)*(1.-k)));return normalize(vec3(-g/(length(g)+.10)*sqrt(max(0.,1.-z*z)),z+.03));}
${body}
void main(){vec2 uv=gl_FragCoord.xy/uRes;vec4 F=texture(uF,uv);vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uK;
vec4 c=F.r>.01?shade(F.r,F.gb*exp(-1.1*max(F.r-T,0.)),clamp(F.a/max(F.r,.001),0.,1.),px):vec4(0.);c=clamp(c,0.,1.);c.rgb=min(c.rgb,c.a);
float s=smoothstep(.015,T*1.5,texture(uF,uv+vec2(-9.,24.)*uK/uRes).r)*uShadow.a*(1.-c.a);  // the body's own falloff is the blur
c+=vec4(uShadow.rgb*s,s);if(c.a<=.002)discard;o=c;}`;

export function createField(canvas, { material = 'liquid', look = {} } = {}) {
  const data = new Float32Array(MAX * STRIDE);
  let gl, flat, n = 0, W = 1, H = 1, K = 1, fw = 2, fh = 2, tex, fbo, splat, shade, vao, buf, empty, box, dropped = 0;
  const api = {
    kind: 'none', canvas, look: { body: [.05, .05, .06], rim: [.75, .75, .8], accent: [.9, .4, .2], ground: [.5, .5, .5], shadow: [0, 0, 0, .28], light: [200, -200], ...look },
    get count() { return n; }, get dropped() { return dropped; }, onRestore() {},
    begin() { n = 0; dropped = 0; box = [1e9, 1e9, -1e9, -1e9]; },
    /* x, y, radii, rotation, weight (1 = visible at its own radius when alone), heat 0..1 */
    blob(x, y, rx, ry = rx, rot = 0, weight = 1, heat = 0) {
      if (!(rx > .3) || !(ry > .3) || !Number.isFinite(x + y + rx + ry + rot)) return;
      const R = Math.max(rx, ry) * REACH;
      if (x + R < 0 || x - R > W || y + R < 0 || y - R > H) return;
      if (n >= MAX) { dropped++; return; }
      data.set([x, y, rx, ry, rot, weight, heat, 0], n++ * STRIDE);
      box[0] = Math.min(box[0], x - R); box[1] = Math.min(box[1], y - R); box[2] = Math.max(box[2], x + R); box[3] = Math.max(box[3], y + R);
    },
    /* path(t) -> [x, y, radius] for t in 0..1. Spacing follows the radius so the limb never beads. */
    strand(path, heat = 0) {
      let t = 0, p = path(0), guard = 0;
      while (t <= 1 && guard++ < 600) {
        const r = Math.max(.8, p[2]), e = 1e-3, q = path(Math.min(1, t + e)), b = path(Math.max(0, t - e));
        const speed = Math.max(1, Math.hypot(q[0] - b[0], q[1] - b[1]) / (Math.min(1, t + e) - Math.max(0, t - e)));
        const step = Math.min(.25, (.6 * r) / speed);
        api.blob(p[0], p[1], r, r, 0, .478 * (step * speed) / (.6 * r), heat);
        t += step; p = path(Math.min(1, t));
      }
    },
    resize(w, h, dpr) {
      W = w; H = h; K = dpr; canvas.width = Math.round(w * K); canvas.height = Math.round(h * K);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; if (gl) target();
    },
    end(time) { gl ? drawGL(time) : flat && drawFlat(); },
    fail() { toFlat(); },
  };
  function program(vs, fs, names) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p); p.u = Object.fromEntries(names.map((k) => [k, gl.getUniformLocation(p, k)])); return p;
  }
  function target() {
    if (tex) { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); }
    const s = K > 1 ? .5 : .75; fw = Math.max(2, Math.round(canvas.width * s)); fh = Math.max(2, Math.round(canvas.height * s));
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, fw, fh, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (!ok && !gl.isContextLost()) throw Error('half-float target unsupported');
  }
  function build() {
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('no float target');
    tex = fbo = null;
    splat = program(SPLAT_V, SPLAT_F, ['uSize']);
    shade = program(SHADE_V, shadeF(MATERIALS[material] || material), ['uF', 'uRes', 'uLight', 'uT', 'uK', 'uBody', 'uRim', 'uAccent', 'uGround', 'uShadow']);
    empty = gl.createVertexArray(); vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
    const q = gl.getAttribLocation(splat, 'q'); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0);
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (const [name, size, at] of [['a', 4, 0], ['b', 3, 4]]) {
      const l = gl.getAttribLocation(splat, name); gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, size, gl.FLOAT, false, STRIDE * 4, at * 4); gl.vertexAttribDivisor(l, 1);
    }
    gl.bindVertexArray(null); target();
  }
  function drawGL(time) {
    if (gl.isContextLost()) return;
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (!n) return;
    // Only touch the pixels the body covers: an actor in a corner costs a corner.
    box[2] += 12; box[3] += 28; // room for the shadow
    const cut = (w, h) => {
      const x0 = Math.max(0, Math.floor(box[0] / W * w) - 2), x1 = Math.min(w, Math.ceil(box[2] / W * w) + 2);
      const y0 = Math.max(0, Math.floor((1 - box[3] / H) * h) - 2), y1 = Math.min(h, Math.ceil((1 - box[1] / H) * h) + 2);
      gl.scissor(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, fw, fh); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); cut(fw, fh);
    gl.useProgram(splat); gl.uniform2f(splat.u.uSize, W, H); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * STRIDE)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND); cut(canvas.width, canvas.height);
    const u = shade.u, L = api.look; gl.useProgram(shade); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.uF, 0);
    gl.uniform2f(u.uRes, canvas.width, canvas.height); gl.uniform2fv(u.uLight, L.light); gl.uniform1f(u.uT, time % 1000); gl.uniform1f(u.uK, K);
    gl.uniform3fv(u.uBody, L.body); gl.uniform3fv(u.uRim, L.rim); gl.uniform3fv(u.uAccent, L.accent); gl.uniform3fv(u.uGround, L.ground); gl.uniform4fv(u.uShadow, L.shadow);
    gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  }
  function drawFlat() {
    const c = flat; c.setTransform(K, 0, 0, K, 0, 0); c.clearRect(0, 0, W, H);
    c.fillStyle = `rgb(${api.look.body.map((v) => Math.round(v * 255))})`; c.beginPath();
    for (let i = 0; i < n; i++) { let [x, y, a, b, r, w] = data.subarray(i * STRIDE, i * STRIDE + 6); if (w < .45) { a *= .72; b *= .72; } // faint blobs only bulge the edge
      c.moveTo(x + a * Math.cos(r), y + a * Math.sin(r)); c.ellipse(x, y, a, b, r, 0, 7); }
    c.fill();
  }
  function toFlat() { // a canvas that ever had a GL context can never give a 2D one, so swap the element
    const c = canvas.cloneNode(false); canvas.replaceWith(c); canvas = api.canvas = c; gl = null; flat = c.getContext('2d');
    api.kind = flat ? 'flat' : 'none'; api.resize(W, H, K); api.onRestore();
  }
  try {
    gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) throw Error('no webgl2'); build(); api.kind = 'gl';
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => gl && gl.isContextLost() && toFlat(), 1500); });
    canvas.addEventListener('webglcontextrestored', () => { try { build(); api.onRestore(); } catch { toFlat(); } });
  } catch (e) { console.info('field: flat fallback,', e.message); toFlat(); }
  return api;
}
