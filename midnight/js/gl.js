// WebGL2 helpers and a very small matrix library. Column-major, like GL.
export let gl = null;
export let hdr = null;          // { internal, format, type } for colour targets

export function initGL(canvas) {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const full = gl.getExtension('EXT_color_buffer_float');
  const half = full || gl.getExtension('EXT_color_buffer_half_float');
  gl.getExtension('OES_texture_float_linear');
  hdr = half ? { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT } : { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE };
  return gl;
}

export function program(vs, fs, name = '') {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n' + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(name + ' shader: ' + gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ' link: ' + gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}

export function texture(w, h, { internal = gl.RGBA8, format = gl.RGBA, type = gl.UNSIGNED_BYTE, data = null, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, mip = false } = {}) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}

export function target(w, h, { depth = false, depthTex = null } = {}) {
  w = Math.max(1, w | 0); h = Math.max(1, h | 0);
  const tex = texture(w, h, hdr), f = gl.createFramebuffer();
  let rb = null;
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  if (depth) {
    rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  }
  if (depthTex) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
  return { f, tex, w, h, free() { gl.deleteFramebuffer(f); gl.deleteTexture(tex); if (rb) gl.deleteRenderbuffer(rb); } };
}

export function multisampled(w, h, want = 4) {
  const max = gl.getInternalformatParameter(gl.RENDERBUFFER, hdr.internal, gl.SAMPLES);
  const samples = Math.min(want, max && max.length ? max[0] : 0);
  const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.bindRenderbuffer(gl.RENDERBUFFER, c);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, hdr.internal, w, h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
  gl.bindRenderbuffer(gl.RENDERBUFFER, d);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
  return { f, w, h, samples, free() { gl.deleteFramebuffer(f); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); } };
}

export function bindTex(unit, tex, loc) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  if (loc) gl.uniform1i(loc, unit);
}

// One triangle that covers the screen, no buffers needed.
export const QUAD = `out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;
let empty = null;
export function noAttribs() { if (!empty) empty = gl.createVertexArray(); gl.bindVertexArray(empty); }
export function fullscreen() { noAttribs(); gl.drawArrays(gl.TRIANGLES, 0, 3); }

// ── vectors and matrices ──
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
export const M = {
  id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  persp(fovy, asp, n, f) {
    const t = 1 / Math.tan(fovy / 2);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  },
  look(e, c, up = [0, 1, 0], roll = 0) {
    const z = V.norm(V.sub(e, c)); let x = V.norm(V.cross(up, z)), y = V.cross(z, x);
    if (roll) { const cs = Math.cos(roll), sn = Math.sin(roll), x2 = V.add(V.mul(x, cs), V.mul(y, sn)); y = V.sub(V.mul(y, cs), V.mul(x, sn)); x = x2; }
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]);
  },
  inv(m) {
    const [a, b, c, d, e, f, g, h, i, j, k, l, n, o, p, q] = m;
    const A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g;
    const G = i * o - j * n, H = i * p - k * n, I = i * q - l * n, J = j * p - k * o, K = j * q - l * o, L = k * q - l * p;
    let t = A * L - B * K + C * J + D * I - E * H + F * G; t = t ? 1 / t : 0;
    return new Float32Array([(f * L - g * K + h * J) * t, (c * K - b * L - d * J) * t, (o * F - p * E + q * D) * t, (k * E - j * F - l * D) * t,
      (g * I - e * L - h * H) * t, (a * L - c * I + d * H) * t, (p * C - n * F - q * B) * t, (i * F - k * C + l * B) * t,
      (e * K - f * I + h * G) * t, (b * I - a * K - d * G) * t, (n * E - o * C + q * A) * t, (j * C - i * E - l * A) * t,
      (f * H - e * J - g * G) * t, (a * J - b * H + c * G) * t, (o * B - n * D - p * A) * t, (i * D - j * B + k * A) * t]);
  },
  xf(m, p) { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w, w]; },
};

// Small seeded generator so every show is the same show.
export function rand(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;

// Tiling noise: four independent fields in RGBA, each a few octaves of value noise.
export function noiseTexture(size = 256) {
  const r = rand(99), d = new Uint8Array(size * size * 4);
  for (let c = 0; c < 4; c++) {
    const acc = new Float32Array(size * size); let amp = 1, tot = 0;
    for (let o = 0; o < 5; o++) {
      const n = (c === 3 ? 16 : 5) << o; if (n > size) break;
      const g = new Float32Array(n * n).map(() => r());
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const fx = x / size * n, fy = y / size * n, ix = fx | 0, iy = fy | 0; let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const a = g[iy * n + ix], b = g[iy * n + (ix + 1) % n], e = g[(iy + 1) % n * n + ix], f = g[(iy + 1) % n * n + (ix + 1) % n];
        acc[y * size + x] += amp * (a + (b - a) * u + (e - a) * v + (a - b - e + f) * u * v);
      }
      tot += amp; amp *= .55;
    }
    for (let i = 0; i < size * size; i++) d[i * 4 + c] = clamp((acc[i] / tot - .5) * 1.7 + .5) * 255;
  }
  return texture(size, size, { data: d, wrap: gl.REPEAT, mip: true });
}
