// One baked fiber light field, a color ramp and articulated, deformable patches.
// Every palette is also available to the Canvas renderer and the PNG exporter.
export const coats = [
  ['Tangerine', '#82170a', '#da3504', '#ff6609', '#ff9a24', '#ffe398'],
  ['Bubblegum', '#8a154c', '#dd2778', '#ff64ae', '#ff99ce', '#ffe5f8'],
  ['Grape', '#2b1069', '#5723be', '#8a54f9', '#b697ff', '#f6e6ff'],
  ['Lagoon', '#082569', '#0457be', '#249ff7', '#71d9ff', '#e1ffff'],
  ['Lime', '#265010', '#619610', '#a3d71d', '#cbf458', '#ffffc6'],
  ['Lemon', '#a64400', '#ed8f00', '#ffcb0a', '#ffe347', '#ffffcb'],
];
export const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export const cuts = ['Cloud', 'Shaggy', 'Spiky'];
const cache = new Map();
const grooms = [];
const ramp = canvas(256, coats.length),
  rc = ramp.getContext('2d');
coats.forEach((colors, i) => {
  const g = rc.createLinearGradient(0, 0, 256, 0);
  colors.slice(1).forEach((color, k) => g.addColorStop(k / 4, color));
  rc.fillStyle = g;
  rc.fillRect(0, i, 256, 1);
});
const lut = rc.getImageData(0, 0, 256, coats.length).data;
let groom;
export async function prepare() {
  const styles = [...document.querySelectorAll('[data-style-map]')].map(
    (el) =>
      new Promise((resolve) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = el.href;
      }),
  );
  groom = new Image();
  groom.src = document.querySelector('[data-groom]').href;
  try {
    await new Promise((resolve, reject) => {
      groom.onload = resolve;
      groom.onerror = reject;
      if (groom.complete) groom.naturalWidth ? resolve() : reject();
    });
  } catch {
    // A blocked asset still leaves a printable, softly shaded body.
    groom = canvas(512);
    const c = groom.getContext('2d'),
      g = c.createRadialGradient(175, 145, 15, 256, 256, 218);
    g.addColorStop(0, '#eee');
    g.addColorStop(0.55, '#aaa');
    g.addColorStop(0.94, '#555');
    g.addColorStop(1, '#3330');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
  }
  grooms.push(groom, ...(await Promise.all(styles)).map((item) => item || groom));
}
export function tinted(color, small = false, cut = 0) {
  const groom = grooms[cut];
  const id = color + (small ? 10 : 0) + cut * 20;
  if (cache.has(id)) return cache.get(id);
  const n = small ? 320 : groom.width,
    pic = canvas(n),
    c = pic.getContext('2d');
  c.drawImage(groom, 0, 0, n, n);
  const im = c.getImageData(0, 0, n, n),
    d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const k = 4 * (color * 256 + d[i]);
    d[i] = lut[k];
    d[i + 1] = lut[k + 1];
    d[i + 2] = lut[k + 2];
  }
  c.putImageData(im, 0, 0);
  if (cache.size >= 12) cache.delete(cache.keys().next().value);
  cache.set(id, pic);
  return pic;
}

// Coordinates relative to body radius. The feet and paws lag behind a pull.
export function parts(p) {
  const { x, y, rx, ry, angle, dx, dy, wave, hop } = p;
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const a = [];
  function patch(u, v, w, h, r, tone, drag = 0) {
    const X = u * rx,
      Y = v * ry;
    a.push([
      x + X * cos - Y * sin + dx * drag,
      y + Y * cos + X * sin + dy * drag,
      w * rx,
      h * ry,
      r + angle,
      tone,
    ]);
  }
  patch(-0.41, 0.856 - 0.29 * (p.glass || 0) - hop * 0.13, 0.32, 0.21, -0.23 - hop * 0.51, -0.095, -0.32);
  patch(0.41, 0.856 - 0.29 * (p.glass || 0) + hop * 0.1, 0.32, 0.21, 0.23 - hop * 0.49, -0.095, -0.32);
  const press = p.glass || 0;
  const pawsFront = press > 0.48;
  if (pawsFront) patch(0, 0, 1, 0.966, 0, 0);
  patch(
    -0.915 + 0.075 * press - 0.12 * (p.otherWave || 0),
    0.246 + 0.134 * press - 0.48 * (p.otherWave || 0),
    0.205 + 0.052 * press,
    0.348 - 0.08 * press,
    0.67 * (1 - press) - 0.24 * press + 1.2 * (p.otherWave || 0),
    -0.058 + 0.03 * press,
    -0.24,
  );
  patch(
    0.925 - 0.085 * press + 0.12 * wave,
    0.167 + 0.213 * press - 0.44 * wave,
    0.205 + 0.052 * press,
    0.35 - 0.082 * press,
    -0.82 * (1 - press) + 0.24 * press - 0.99 * wave,
    -0.038 + 0.016 * press,
    -0.24,
  );
  if (!pawsFront) patch(0, 0, 1, 0.966, 0, 0);
  return a;
}
function writeParts(p, boxes, angles) {
  const { x, y, rx, ry, angle, dx, dy, wave, hop } = p;
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  let i = 0;
  function put(u, v, w, h, r, tone, drag = 0) {
    const X = u * rx,
      Y = v * ry,
      b = i * 4,
      a = i * 2;
    boxes[b] = x + X * cos - Y * sin + dx * drag;
    boxes[b + 1] = y + Y * cos + X * sin + dy * drag;
    boxes[b + 2] = w * rx;
    boxes[b + 3] = h * ry;
    angles[a] = r + angle;
    angles[a + 1] = tone;
    i++;
  }
  const press = p.glass || 0;
  const other = p.otherWave || 0;
  put(-0.41, 0.856 - 0.29 * press - hop * 0.13, 0.32, 0.21, -0.23 - hop * 0.51, -0.095, -0.32);
  put(0.41, 0.856 - 0.29 * press + hop * 0.1, 0.32, 0.21, 0.23 - hop * 0.49, -0.095, -0.32);
  const pawsFront = press > 0.48;
  if (pawsFront) put(0, 0, 1, 0.966, 0, 0);
  put(
    -0.915 + 0.075 * press - 0.12 * other,
    0.246 + 0.134 * press - 0.48 * other,
    0.205 + 0.052 * press,
    0.348 - 0.08 * press,
    0.67 * (1 - press) - 0.24 * press + 1.2 * other,
    -0.058 + 0.03 * press,
    -0.24,
  );
  put(
    0.925 - 0.085 * press + 0.12 * wave,
    0.167 + 0.213 * press - 0.44 * wave,
    0.205 + 0.052 * press,
    0.35 - 0.082 * press,
    -0.82 * (1 - press) + 0.24 * press - 0.99 * wave,
    -0.038 + 0.016 * press,
    -0.24,
  );
  if (!pawsFront) put(0, 0, 1, 0.966, 0, 0);
}
export function flatBody(c, p, small = false) {
  const pic = tinted(p.color, small, p.cut);
  for (const [x, y, w, h, r, tone] of parts(p)) {
    c.save();
    c.translate(x, y);
    c.rotate(r);
    if (tone) c.globalAlpha = 0.99;
    c.drawImage(pic, -w * 1.24, -h * 1.24, 2.48 * w, 2.48 * h);
    c.restore();
  }
}

const vertex = /* glsl */ `#version 300 es
uniform vec2 resolution, pull, gaze;
uniform vec4 trail[14], response;
uniform int bodyIndex, trailCount;
uniform vec4 patchBox[5];
uniform vec2 turn[5];
uniform float time;
out vec2 uv;
out float value;
out vec2 screen;
void main(){
  int id=gl_InstanceID;
  // Grid ribbons share degenerate end vertices, no buffer upload per frame.
  int cell=gl_VertexID%68;
  int row=gl_VertexID/68;
  int col=clamp((cell-1)/2,0,32);
  int low=1-cell%2;
  if(cell==0)low=0;
  if(cell==67)low=1;
  uv=vec2(float(col),float(row+low))/32.;
  vec2 p=(uv-.5)*2.48;
  float d=length(p);
  float ripple=sin(7.*p.y+4.*p.x+time*3.)*.005+cos(p.x*8.-time*2.)*.004;
  p+=p*ripple*d;
  vec4 box=patchBox[id];
  vec2 v=turn[id]; value=v.y;
  float co=cos(v.x),si=sin(v.x);
  vec2 pos=box.xy+mat2(co,si,-si,co)*(p*box.zw);
  if(id==bodyIndex){
    pos+=pull*(.49-.30*min(1.45,d*d)+.11*dot(p,gaze));
    if(trailCount>0){
      // A short comb history, in body coordinates. Each contact decays independently.
      vec2 motion=vec2(0.);
      float parted=0.;
      float sharpness=mix(13.,22.,response.x);
      for(int i=0;i<14;i++){
        if(i>=trailCount) break;
        vec2 tv=trail[i].zw;
        if(dot(tv,tv)<.0001) continue;
        vec2 q=p-trail[i].xy;
        float influence=exp(-dot(q,q)*sharpness);
        vec2 tangent=vec2(-tv.y,tv.x);
        float side=dot(tangent,q);
        motion+=(tv*.66+tangent*clamp(side*10.,-1.,1.))*influence;
        parted+=influence*length(tv)*(.4-dot(q,tv));
      }
      pos+=motion*box.zw*(.049+.011*sin(32.*p.x+17.*p.y));
      value+=parted*.042;
    }
    float tip=smoothstep(.61,1.04,d);
    float wave=sin(16.*d-9.*response.z)*response.y;
    pos+=box.zw*(p*wave*.017+vec2(-p.y,p.x)*tip*response.w);
    value+=wave*.045;
  }
  screen=pos;
  gl_Position=vec4((pos/resolution*2.-1.)*vec2(1.,-1.),0.,1.);
}`;
const fragment = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D fibers, palette;
uniform vec2 gaze;
uniform float coat;
uniform vec4 dye;
in vec2 screen;
in vec2 uv;
in float value;
out vec4 pixel;
void main(){
  vec4 hair=texture(fibers,uv);
  vec2 n=uv*2.-1.;
  float light=hair.r+value+dot(n,gaze)*.055;
  vec3 albedo=texture(palette,vec2(clamp(light,0.,1.),coat)).rgb;
  if(dye.w>0.){
    float ring=distance(screen,dye.xy)-dye.z;
    float dyeMix=smoothstep(-32.,32.,ring);
    vec3 before=texture(palette,vec2(clamp(light,0.,1.),dye.w)).rgb;
    albedo=mix(albedo,before,dyeMix)+vec3(.14,.092,.068)*(1.-smoothstep(0.,30.,abs(ring)));
  }
  pixel=vec4(albedo*hair.a,hair.a);
}`;
function pipeline(gl) {
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const u = Object.fromEntries(
    'resolution pull gaze trail trailCount response bodyIndex dye patchBox turn time fibers palette coat'
      .split(' ')
      .map((key) => [key, gl.getUniformLocation(program, key)]),
  );
  const textures = [ramp, ...grooms].map((image, i) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
    if (i) gl.generateMipmap(gl.TEXTURE_2D);
    if (!i) gl.uniform1i(u.palette, 0);
    return texture;
  });
  const empty = new Float32Array(40),
    boxes = new Float32Array(20),
    angles = new Float32Array(10);
  return {
    clear() {
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    draw(w, h, t, p) {
      if (!p) return;
      writeParts(p, boxes, angles);
      gl.uniform1i(u.fibers, 1 + (p.cut || 0));
      const count = p.trail && p.trailCount ? p.trailCount : 0;
      gl.uniform1i(u.trailCount, count);
      if (count) gl.uniform4fv(u.trail, p.trail);
      gl.uniform1i(u.bodyIndex, (p.glass || 0) > 0.48 ? 2 : 4);
      gl.uniform4f(u.response, p.macro || 0, p.ripple || 0, p.wake || 0, p.lag || 0);
      if (p.dye) gl.uniform4f(u.dye, p.dye.x, p.dye.y, p.dye.r, (p.dye.color + 0.5) / coats.length);
      else gl.uniform4f(u.dye, 0, 0, 0, 0);
      gl.uniform2f(u.resolution, w, h);
      gl.uniform2f(u.pull, p.dx, p.dy);
      gl.uniform2f(u.gaze, p.lx, p.ly);
      gl.uniform1f(u.time, t);
      gl.uniform1f(u.coat, (p.color + 0.5) / coats.length);
      gl.uniform4fv(u.patchBox, boxes);
      gl.uniform2fv(u.turn, angles);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 68 * 32, 5);
    },
    dispose() {
      textures.forEach((v) => gl.deleteTexture(v));
      gl.deleteProgram(program);
    },
  };
}
export function createFur(element) {
  let gl = element.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
    }),
    gpu,
    ctx,
    w,
    h,
    dpr,
    poses = [];
  const field = {
    canvas: element,
    look: { light: [0, 0] },
    kind: 'gl',
    count: 0,
    dropped: 0,
    resize(W, H, d) {
      w = W;
      h = H;
      dpr = d;
      element.width = w * d;
      element.height = h * d;
      element.style.width = w + 'px';
      element.style.height = h + 'px';
      if (gl) gl.viewport(0, 0, element.width, element.height);
      else ctx.setTransform(d, 0, 0, d, 0, 0);
    },
    begin() {
      poses.length = 0;
      field.count = 0;
    },
    body(p) {
      poses.push(p);
      field.count += 5;
    },
    end(t) {
      if (gl) {
        gpu.clear();
        for (const pose of poses) gpu.draw(w, h, t, pose);
      } else {
        ctx.clearRect(0, 0, w, h);
        for (const pose of poses) flatBody(ctx, pose, pose.rx < 110);
      }
    },
    fail() {
      if (gl) {
        const replacement = element.cloneNode();
        element.replaceWith(replacement);
        element = field.canvas = replacement;
        gpu?.dispose();
        gl = null;
      }
      ctx = element.getContext('2d');
      field.kind = 'flat';
      if (w) field.resize(w, h, dpr);
    },
    onRestore() {},
  };
  if (gl) {
    try {
      gpu = pipeline(gl);
    } catch (error) {
      console.error(error);
      field.fail();
    }
    element.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      field.fail();
      field.onRestore();
    });
    addEventListener('pagehide', (e) => {
      if (!e.persisted && gl) gpu.dispose();
    });
  } else field.fail();
  return field;
}
