/* eslint-disable @typescript-eslint/no-unused-expressions */
// Mesin 3D (WebGL2 murni, tanpa pustaka), disesuaikan dari situs Nusa Inspira Teknologi (folder NIT-web).
// Semua bentuk dibangun dari kode: pulau bertingkat, pion, dan hiasan. Hanya dimuat di browser lewat components/tiga/Tiga.tsx.

const { sin, cos, PI, min, max, hypot, abs } = Math, TAU = PI * 2;
const ctx = (c) => c.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const W = hex("#FFFFFF"), L1 = hex("#5FA6E0"), L2 = hex("#A9D0F0"), L3 = hex("#DCEBF8"), OR = hex("#FF921C"), NV = hex("#0E3D6B"), BL = hex("#1B69BC"), EM = hex("#E3B04B");
export const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;

/* ---------- Geometri ---------- */
const M = () => ({ p: [], n: [], c: [], u: [] });
const tri = (m, a, b, c) => [a, b, c].forEach((v) => { m.p.push(...v[0]); const l = hypot(...v[1]) || 1; m.n.push(v[1][0] / l, v[1][1] / l, v[1][2] / l); m.c.push(...v[2]); m.u.push(v[3] || 0); });
const quad = (m, a, b, c, d) => { tri(m, a, b, c); tri(m, a, c, d); };
const shape = (a, s) => 1 + .1 * sin(2 * a + s) + .07 * sin(3 * a + 2.1 * s) + .035 * sin(5 * a + .7 * s);
const blob = (r, s, n = 72) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, q = r * shape(a, s); return [cos(a) * q, sin(a) * q]; });
const circ = (r, n = 40) => Array.from({ length: n }, (_, a) => [cos(a / n * TAU) * r, sin(a / n * TAU) * r]);
const rrect = (w, d, r, k = 6) => { const o = []; [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([x, z], q) => { for (let i = 0; i <= k; i++) { const a = (q + i / k) * PI / 2; o.push([x * (w / 2 - r) + cos(a) * r, z * (d / 2 - r) + sin(a) * r]); } }); return o; };
/** Papan dari garis tepi `o`, tinggi y0 sampai y1, tepi atas dibulatkan sebesar b. */
function slab(m, o, y0, y1, b, col) {
  const n = o.length, nr = o.map((p, i) => { const a = o[(i + n - 1) % n], c = o[(i + 1) % n], x = c[1] - a[1], z = -(c[0] - a[0]), l = hypot(x, z) || 1; return [x / l, z / l]; });
  const ins = o.map((p, i) => [p[0] - nr[i][0] * b, p[1] - nr[i][1] * b]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, A = o[i], B = o[j], a = nr[i], c = nr[j], I = ins[i], J = ins[j], na = [a[0], 0, a[1]], nc = [c[0], 0, c[1]], up = [0, 1, 0];
    quad(m, [[A[0], y0, A[1]], na, col], [[B[0], y0, B[1]], nc, col], [[B[0], y1 - b, B[1]], nc, col], [[A[0], y1 - b, A[1]], na, col]);
    quad(m, [[A[0], y1 - b, A[1]], na, col], [[B[0], y1 - b, B[1]], nc, col], [[J[0], y1, J[1]], up, col], [[I[0], y1, I[1]], up, col]);
    tri(m, [[0, y1, 0], up, col], [[I[0], y1, I[1]], up, col], [[J[0], y1, J[1]], up, col]);
  }
}
/** Benda putar dari profil [jari-jari, tinggi]. */
function lathe(m, pr, col, x = 0, y = 0, z = 0, k = 24) {
  const nn = pr.map((p, i) => { const a = pr[max(i - 1, 0)], b = pr[min(i + 1, pr.length - 1)]; return [b[1] - a[1], a[0] - b[0]]; });
  for (let i = 0; i < k; i++) {
    const a = i / k * TAU, b = (i + 1) / k * TAU, V = (t, q) => [[x + cos(t) * pr[q][0], y + pr[q][1], z + sin(t) * pr[q][0]], [cos(t) * nn[q][0], nn[q][1], sin(t) * nn[q][0]], col];
    for (let j = 0; j < pr.length - 1; j++) quad(m, V(a, j), V(b, j), V(b, j + 1), V(a, j + 1));
  }
}
function place(m, s, rx, ry, t) {
  const f = (A, i, tr) => { const x = A[i], y = A[i + 1], z = A[i + 2], Y = y * cos(rx) - z * sin(rx), Z = y * sin(rx) + z * cos(rx); A[i] = x * cos(ry) + Z * sin(ry) + tr[0]; A[i + 1] = Y + tr[1]; A[i + 2] = -x * sin(ry) + Z * cos(ry) + tr[2]; };
  for (let i = s; i < m.p.length; i += 3) { f(m.p, i, t); f(m.n, i, [0, 0, 0]); }
}
const pawn = (col, h = 1) => {
  const m = M(), pr = [[.2, 0], [.205, .03], [.19, .07], [.13, .16], [.095, .3], [.085, .4], [.11, .43], [.11, .45], [.06, .47]].map((p) => [p[0] * h, p[1] * h]);
  for (let i = 0; i <= 10; i++) { const a = -1.1 + i / 10 * (PI / 2 + 1.1); pr.push([cos(a) * .145 * h, (.59 + sin(a) * .145) * h]); }
  lathe(m, pr, col); return m;
};
const ball = (r, col) => { const m = M(); lathe(m, Array.from({ length: 13 }, (_, i) => { const a = -PI / 2 + i / 12 * PI; return [cos(a) * r, sin(a) * r]; }), col, 0, 0, 0, 20); return m; };

/* Alat bantu model. U = tegak menghadap depan: x ke kanan, z ke bawah, y ke arah pengunjung. */
const bx = (m, w, d, q, y0, y1, c, x = 0, z = 0, a = 0) => { const e = m.p.length; slab(m, rrect(w, d, min(q, w / 2 - .001, d / 2 - .001)), y0, y1, min(.018, (y1 - y0) / 3), c); place(m, e, 0, a, [x, 0, z]); };
const dc = (m, q, y0, y1, c, x = 0, z = 0) => { const e = m.p.length; slab(m, circ(q), y0, y1, min(.018, (y1 - y0) / 3), c); place(m, e, 0, 0, [x, 0, z]); };
const poly = (m, o, y0, y1, c, x = 0, z = 0) => { const e = m.p.length; slab(m, o, y0, y1, .014, c); place(m, e, 0, 0, [x, 0, z]); };
const arc = (m, q, a0, a1, w, y0, y1, c, x = 0, z = 0, n = 14) => { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + .5) / n; bx(m, abs(a1 - a0) / n * q * 1.25, w, .02, y0, y1, c, x + cos(a) * q, z - sin(a) * q, a + PI / 2); } };
const star = (q, k = .45, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * PI - PI / 2, l = i % 2 ? q * k : q; return [cos(a) * l, sin(a) * l]; });
const U = (m, f, y = 1.08, t = .1, x = .1) => { const s = m.p.length; f(); place(m, s, PI / 2 - .16, t, [x, y, -.16]); };

/** Hiasan di puncak pulau: satu fungsi per model. */
const deco = {
  buku(m) { [[BL, .12], [W, -.18], [OR, .3]].forEach(([c, a], k) => { const s = m.p.length; slab(m, rrect(.62 - k * .05, .44 - k * .03, .05), 0, .12, .02, c); place(m, s, 0, a, [.12, .66 + k * .12, -.16]); }); },
  headphone(m) { U(m, () => { arc(m, .36, 0, PI, .09, -.06, .06, NV, 0, -.02, 20); for (const s of [-1, 1]) { bx(m, .17, .4, .08, -.13, .13, BL, s * .37, .14); bx(m, .09, .32, .04, -.1, .1, OR, s * .27, .14); } }, 1.03); },
  percakapan(m) { const s = m.p.length; slab(m, rrect(.8, .54, .17), -.07, .07, .03, W); for (const x of [-.2, 0, .2]) dc(m, .055, .07, .1, BL, x); const e = m.p.length; slab(m, [[0, -.03], [-.13, 0], [-.1, .24], [.13, 0]], -.06, .06, .01, W); place(m, e, 0, 0, [-.14, 0, .25]); place(m, s, PI / 2 - .12, .12, [.1, 1.17, -.16]); },
  kalender(m) { U(m, () => { bx(m, .68, .62, .08, -.06, .06, W); bx(m, .68, .17, .07, -.065, .075, OR, 0, -.225); for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) bx(m, .11, .1, .02, .06, .08, r && c === 1 ? OR : BL, (c - 1) * .19, .02 + r * .17); }, 1); },
  laptop(m) { let s = m.p.length; slab(m, rrect(.8, .5, .06), 0, .05, .015, W); slab(m, rrect(.62, .26, .03), .05, .062, .004, L1); place(m, s, 0, -.12, [.08, .66, -.02]); s = m.p.length; slab(m, rrect(.8, .54, .06), -.025, .025, .012, NV); slab(m, rrect(.7, .44, .03), .02, .036, .004, BL); [[-.12, .32, W], [-.02, .52, L2], [-.17, .22, OR]].forEach(([x, w, c], i) => bx(m, w, .05, .02, .036, .048, c, x, -.12 + i * .12)); place(m, s, PI / 2 - .22, -.12, [.11, .96, -.3]); },
  grafik(m) { [.2, .36, .54, .78].forEach((h, k) => { const e = m.p.length; slab(m, rrect(.18, .2, .04), 0, h, .02, k === 3 ? OR : k % 2 ? BL : NV); place(m, e, 0, 0, [-.24 + k * .22, .66, -.16]); }); },
  toga(m) { let e = m.p.length; slab(m, circ(.23), 0, .26, .03, BL); place(m, e, 0, 0, [.08, .66, -.14]); e = m.p.length; slab(m, rrect(.8, .8, .04), 0, .06, .018, NV); place(m, e, 0, .62, [.08, .9, -.14]); e = m.p.length; slab(m, rrect(.05, .42, .02), 0, .02, .006, OR); place(m, e, 0, .9, [.24, .96, 0]); e = m.p.length; slab(m, circ(.05, 12), -.3, 0, .015, OR); place(m, e, 0, 0, [.42, .98, .13]); },
  bohlam(m) { lathe(m, [[0, 0], [.12, .01], [.13, .05], [.13, .2], [.1, .24]], NV, .08, .66, -.16); lathe(m, [[.1, .22], [.14, .28], [.26, .45], [.3, .6], [.27, .74], [.18, .85], [.07, .91], [0, .92]], OR, .08, .66, -.16); },
  target(m) { const s = m.p.length; [[.42, BL], [.31, W], [.2, BL], [.1, OR]].forEach(([r, c], k) => slab(m, circ(r), -.05, .03 + k * .03, .012, c)); place(m, s, PI / 2 - .2, .1, [.1, 1.1, -.16]); },
  roket(m) { lathe(m, [[.1, .08], [.16, .16], [.19, .4], [.17, .6]], W, .08, .7, -.14); lathe(m, [[.17, .6], [.12, .76], [.05, .88], [0, .92]], OR, .08, .7, -.14); lathe(m, [[0, 0], [.08, .01], [.11, .09]], NV, .08, .7, -.14); for (let k = 0; k < 3; k++) { const e = m.p.length; slab(m, [[.12, .02], [.3, .02], [.34, -.02], [.12, -.02]], 0, .26, .008, BL); place(m, e, 0, k * TAU / 3 + .5, [.08, .68, -.14]); } },
  dokumen(m) { U(m, () => { bx(m, .62, .84, .06, -.05, .04, W); bx(m, .3, .06, .03, .04, .06, BL, -.1, -.28); [-.12, .02, .16].forEach((z, i) => bx(m, i === 2 ? .24 : .44, .05, .02, .04, .055, L1, i === 2 ? -.1 : 0, z)); dc(m, .1, .04, .08, OR, .17, .27); }); },
  medali(m) { U(m, () => { bx(m, .15, .44, .02, -.04, .02, BL, -.13, -.24, -.4); bx(m, .15, .44, .02, -.045, .015, NV, .13, -.24, .4); dc(m, .28, -.05, .07, OR, 0, .14); dc(m, .21, .07, .09, W, 0, .14); poly(m, star(.16), .085, .12, OR, 0, .14); }); },
  piala(m) { const x = .1, z = -.16; lathe(m, [[0, 0], [.22, 0], [.22, .1], [.16, .13], [0, .13]], NV, x, .66, z); lathe(m, [[.05, .12], [.05, .26], [.13, .34], [.25, .52], [.29, .84], [.24, .84], [.2, .56], [0, .42]], OR, x, .66, z); U(m, () => { arc(m, .16, PI / 2, PI * 1.5, .05, -.03, .03, OR, -.26, 0); arc(m, .16, -PI / 2, PI / 2, .05, -.03, .03, OR, .26, 0); }, 1.27, 0); },
  robot(m) { U(m, () => { bx(m, .76, .56, .15, -.14, .12, W); bx(m, .6, .36, .1, .12, .15, NV); dc(m, .065, .15, .18, OR, -.14, -.03); dc(m, .065, .15, .18, OR, .14, -.03); bx(m, .18, .04, .02, .15, .17, W, 0, .1); bx(m, .08, .22, .03, -.07, .07, BL, -.42); bx(m, .08, .22, .03, -.07, .07, BL, .42); bx(m, .04, .16, .015, -.02, .02, NV, 0, -.34); dc(m, .07, -.05, .05, OR, 0, -.45); }, 1); },
  perisai(m) { U(m, () => { const o = [[0, -.42], [-.36, -.3], [-.36, .04], [-.22, .3], [0, .46], [.22, .3], [.36, .04], [.36, -.3]].reverse(); poly(m, o, -.09, .06, BL); poly(m, o.map((p) => p.map((v) => v * .78)), .05, .085, W); bx(m, .2, .08, .03, .08, .13, OR, -.1, .06, -.75); bx(m, .36, .08, .03, .08, .13, OR, .07, 0, .85); }, 1.13); },
  koper(m) { U(m, () => { arc(m, .15, 0, PI, .06, -.04, .04, NV, 0, -.24); bx(m, .9, .58, .1, -.13, .11, BL, 0, .06); bx(m, .9, .07, .02, .1, .125, NV, 0, .04); bx(m, .15, .15, .03, .11, .15, OR, 0, .05); }, 1.01); },
  gedung(m) { [[-.12, -.2, .34, .86, W, BL], [.24, -.14, .32, .56, BL, W]].forEach(([x, z, w, h, c, g]) => { let e = m.p.length; slab(m, rrect(w, .32, .03), 0, h, .02, c); slab(m, rrect(w * .5, .16, .02), h - .01, h + .05, .01, OR); place(m, e, 0, 0, [x, .66, z]); for (let y = .14; y < h - .08; y += .17) for (const d of [-1, 1]) { e = m.p.length; bx(m, w * .27, .09, .012, 0, .016, g); place(m, e, PI / 2, 0, [x + d * w * .22, .66 + y, z + .16]); } }); },
  globe(m) { const x = .1, z = -.16, y = 1.16, R = .34, ba = (a, b, c, k = 14, g = 0) => lathe(m, Array.from({ length: k + 1 }, (_, i) => { const t = a + (b - a) * i / k; return [cos(t) * (R + g), sin(t) * (R + g)]; }), c, x, y, z, 32); ba(-PI / 2, PI / 2, BL, 20); [[-.62, -.5], [-.06, .06], [.5, .62]].forEach(([a, b]) => ba(a, b, L2, 3, .008)); lathe(m, [[0, 0], [.22, 0], [.22, .06], [.07, .1], [.05, .2]], NV, x, .66, z); U(m, () => arc(m, .42, -PI * .55, PI * .45, .05, -.03, .03, OR), y, 0); },
  pencari(m) { U(m, () => { bx(m, .42, .11, .05, -.05, .05, OR, .3, .3, -PI / 4); dc(m, .32, -.06, .05, BL, -.06, -.06); dc(m, .24, .05, .07, W, -.06, -.06); arc(m, .16, PI * .55, PI * .95, .045, .065, .085, L1, -.06, -.06, 6); }, 1.12); },
};
/** Pulau bertingkat. q = {r: radius, s: bibit bentuk, n: tingkat, model} */
const isle = (q) => { const m = M(), h = [.26, .46, .66, .92], sc = [1, .8, .62, .42], cs = [L1, L2, L3, W]; for (let k = 0; k < q.n; k++) slab(m, blob(q.r * sc[k], q.s), k ? h[k - 1] - .02 : 0, h[k], .045, k === q.n - 1 ? W : cs[k]); deco[q.model]?.(m); return m; };
const bridge = (a, b, tb) => {
  const m = M(), dx = b[0] - a[0], dz = b[1] - a[1], d = hypot(dx, dz), ux = dx / d, uz = dz / d, s = .55, e = d - .42, P = (t) => { const r = s + (e - s) * t; return [a[0] + ux * r, .9 + (tb - .9) * t + 1.25 * 4 * t * (1 - t), a[1] + uz * r]; };
  const ring = (t) => { const p = P(t), q = P(t + .01), T = q.map((v, i) => v - p[i]), l = hypot(...T); T.forEach((v, i) => (T[i] = v / l)); const S = [-uz, 0, ux], V = [S[1] * T[2] - S[2] * T[1], S[2] * T[0] - S[0] * T[2], S[0] * T[1] - S[1] * T[0]]; return Array.from({ length: 9 }, (_, i) => { const A = i / 8 * TAU, n = S.map((v, j) => v * cos(A) + V[j] * sin(A)); return [p.map((v, j) => v + n[j] * .045), n, W, t]; }); };
  let r0 = ring(0); for (let i = 1; i <= 56; i++) { const r1 = ring(i / 56); for (let j = 0; j < 8; j++) quad(m, r0[j], r0[j + 1], r1[j + 1], r1[j]); r0 = r1; } return m;
};
const HUB = { x: 0, z: 0, r: 1.6, s: .6, n: 4, top: .92 }, SEED = [2.2, 4.1, 5.3, 1.1, 3.3, .5];
const spots = (n) => n === 4 ? [[-2.8, 1.35, 1.02], [.75, 3.05, 1], [3.15, -.8, 1.02], [-.8, -2.95, 1]] : n === 3 ? [[-2.55, 1.95, 1.12], [2.75, 1.15, 1.15], [.55, -3.1, 1.12]] : Array.from({ length: n }, (_, k) => { const a = (150 - k * (n === 5 ? 68 : 57)) * PI / 180; return [cos(a) * 3.25, sin(a) * 3.05, n === 5 ? .94 : .85]; });
const extras = (list) => [[-2.7, -1.35, .5, 1.2], [3, -1.75, .42, 3.3], [-.25, 3.55, .36, .2]].filter((d) => list.every((p) => hypot(p[0] - d[0], p[1] - d[1]) > (p[2] + d[2]) * 1.12 + .3)).slice(0, 6 - list.length);

/* ---------- Shader dan kamera ---------- */
function kit(gl) {
  const prog = (v, f) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, "#version 300 es\nprecision highp float;" + s); gl.compileShader(h); gl.attachShader(p, h); }); ["p", "n", "c", "u"].forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("shader"); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const q = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[q] = gl.getUniformLocation(p, q); } return { p, U: u }; };
  const solid = prog(`in vec3 p,n,c;in float u;uniform mat4 V;uniform vec4 T;out vec3 N,C,Q;out float t;void main(){Q=p*T.w+T.xyz;N=n;C=c;t=u;gl_Position=V*vec4(Q,1.);}`,
    `in vec3 N,C,Q;in float t;uniform vec3 E;uniform vec3 B;uniform float H;out vec4 o;void main(){vec3 X=B.x<0.?mix(C,vec3(1.,.573,.11),H*t):C;vec3 n=normalize(N),l=normalize(vec3(-.55,.95,.5)),v=normalize(E-Q);
     if(B.x>=0.&&t>B.x)discard;float d=max(dot(n,l)*.5+.5,0.);vec3 amb=mix(vec3(.42,.6,.82),vec3(1.),n.y*.5+.5);vec3 k=X*mix(amb*.72,vec3(1.03,1.02,1.),smoothstep(.35,.95,d));
     k*=mix(.86,1.,smoothstep(0.,.35,Q.y));k+=pow(max(dot(n,normalize(l+v)),0.),48.)*.22;k+=pow(1.-max(dot(n,v),0.),4.)*vec3(.16,.24,.32)*.6;
     if(B.x>=0.){float g=exp(-pow((t-B.y)*11.,2.))*B.z;k=mix(k,vec3(1.,.6,.14),g);}o=vec4(k,1.);}`);
  const sea = prog(`in vec3 p;uniform mat4 V;out vec2 q;void main(){q=p.xz;gl_Position=V*vec4(p,1.);}`,
    `in vec2 q;uniform vec4 S[7];uniform float K[7];uniform float t;out vec4 o;
     float D(vec2 p){float s=0.;for(int i=0;i<7;i++){vec2 w=p-S[i].xy;float a=atan(w.y,w.x),k=S[i].w;float r=S[i].z*(1.+.1*sin(2.*a+k)+.07*sin(3.*a+2.1*k)+.035*sin(5.*a+.7*k))*K[i];s+=exp(-3.2*(length(w)-r))*step(.02,K[i]);}return -log(s+1e-6)/3.2;}
     void main(){float d=D(q),sh=(1.-smoothstep(-.3,.28,D(q+vec2(-.34,.3))))*.42;float f=exp(-max(d,0.)*.62)*(1.-smoothstep(2.4,3.6,d));
     float x=d*2.3-t*.22,w=fwidth(d)*2.3,g=abs(fract(x)-.5),ln=(1.-smoothstep(.018,w*1.3+.019,g))*f*.5*smoothstep(.02,.16,d);
     float foam=(1.-smoothstep(0.,.15,d))*.5;vec3 c=vec3(.8,.92,1.);float a=max(ln,foam);vec3 k=c*a;float A=a+sh*(1.-a);k+=vec3(.03,.13,.27)*sh*(1.-a);o=vec4(k,A);}`);
  const up = (m) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); [[m.p, 3], [m.n, 3], [m.c, 3], [m.u, 1]].forEach(([d, s], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, 0, 0); }); return { v, n: m.p.length / 3 }; };
  const pl = M(), q = (x, z) => [[x, 0, z], [0, 1, 0], W]; quad(pl, q(-18, -18), q(18, -18), q(18, 18), q(-18, 18));
  const plane = up(pl);
  /** Laut bergaris kontur, lalu siapkan program benda padat. */
  const mulai = (c, S, Kk, t) => {
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    gl.useProgram(sea.p); gl.uniformMatrix4fv(sea.U.V, false, c.V); gl.uniform4fv(sea.U.S, S); gl.uniform1fv(sea.U.K, Kk); gl.uniform1f(sea.U.t, t); gl.bindVertexArray(plane.v); gl.drawArrays(gl.TRIANGLES, 0, plane.n);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.useProgram(solid.p); gl.uniformMatrix4fv(solid.U.V, false, c.V); gl.uniform3fv(solid.U.E, c.E); gl.uniform3f(solid.U.B, -1, 0, 0); gl.uniform1f(solid.U.H, 0);
  };
  const put = (m, x, y, z, s) => { if (s <= .01) return; gl.uniform4f(solid.U.T, x, y, z, s); gl.bindVertexArray(m.v); gl.drawArrays(gl.TRIANGLES, 0, m.n); };
  return { gl, up, mulai, put, B: (a, b, c) => gl.uniform3f(solid.U.B, a, b, c), H: (h) => gl.uniform1f(solid.U.H, h) };
}
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
function view(yaw, pitch, dist, aspect, cx, cy) {
  const E = [sin(yaw) * cos(pitch) * dist, sin(pitch) * dist + .3, cos(yaw) * cos(pitch) * dist], z = [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)], x = [cos(yaw), 0, -sin(yaw)], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], f = 1 / .268, n = 1, r = 120;
  return { E, V: mul([f / aspect, 0, 0, 0, 0, f, 0, 0, -cx, -cy, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0], [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dt(x, E), -dt(y, E), -dt(z, E), 1]) };
}
const back = (x) => { x = min(max(x, 0), 1); return 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2; }, ease = (x) => { x = min(max(x, 0), 1); return x * x * (3 - 2 * x); };
const hover = () => matchMedia("(hover:hover)").matches;

/* ---------- Jeda untuk seluruh gerak 3D ---------- */
let gerak = !calm;
const bangun = new Set();
export function aturGerak(v) { gerak = v && !calm; bangun.forEach((f) => f()); }

/** Kepulauan besar di hero. root berisi canvas, .tags > a (label tiap pulau, sudah dirender React), dan .cta. */
export function kepulauan(root, models) {
  const cv = root.querySelector("canvas"), gl = ctx(cv); if (!gl) return null;
  const tags = [...root.querySelectorAll(".tags > a")], ab = new AbortController(), on = (t, e, f, o = {}) => t.addEventListener(e, f, { ...o, signal: ab.signal });
  const K = kit(gl), { up, put } = K, pO = up(pawn(OR)), pN = up(pawn(NV)), pB = up(pawn(BL)), P = [pO, pN, pB, pO, pN, pB], sp = spots(models.length);
  const hub = { ...HUB, mesh: up(isle(HUB)), born: .15, folk: [[up(pawn(OR, 1.35)), 0, -.08], [pN, -.33, .16], [pB, .33, .16]] };
  const nodes = models.map((model, i) => { const [x, z, r] = sp[i]; return { x, z, r, s: SEED[i], top: .66, born: .28 + i * .13, mesh: up(isle({ r, s: SEED[i], n: 3, model })), folk: [[P[i], -.4, .26]] }; });
  const decor = extras(sp).map((d, i) => ({ x: d[0], z: d[1], r: d[2], s: d[3], born: .7 + i * .13, mesh: up(isle({ r: d[2], s: d[3], n: 2 })) }));
  const bridges = nodes.map((n, q) => ({ m: up(bridge([0, 0], [n.x, n.z], .66)), born: 1.5 + q * .2 })), all = [hub, ...nodes, ...decor].slice(0, 7);
  let time = calm ? 9 : 0, last = 0, vis = true, raf = 0, yaw = 0, tyaw = 0, px = 0, py = 0, sx = 0, sy = 0, drag = null, w = 0, h = 0, aspect = 1, dist = 1, cx = 0, cy = 0, pitch = .5;
  function size() {
    w = root.clientWidth; h = root.clientHeight; if (!w || !h) return; const r = min(devicePixelRatio || 1, 2); cv.width = w * r; cv.height = h * r; gl.viewport(0, 0, cv.width, cv.height); aspect = w / h;
    const F = .268, k = nodes.length > 3 ? 1.07 : 1, cta = root.querySelector(".cta");
    if (w <= 1023) { const top = cta.getBoundingClientRect().bottom - root.getBoundingClientRect().top + 24, room = h - top; pitch = .74; dist = max(4.35 / (F * aspect), 3.75 / (F * room / h)) * k; cx = 0; cy = 1 - (top + room * .53) / h * 2; }
    else { pitch = .52; dist = max(4.3 / (F * aspect * .52), 4.35 / F) * k; cx = .47; cy = -.04; }
  }
  function draw() {
    if (!w || !h) return;
    const sc = min(max(-root.getBoundingClientRect().top / h, 0), 1), c = view(-.3 + yaw + sx * .1 + sin(time * .22) * .13, pitch + sy * .05 + sc * .35, dist, aspect, cx, cy), g = (n) => back((time - n.born) / .9);
    const S = new Float32Array(28).fill(99), Kk = new Float32Array(7); all.forEach((n, i) => { S.set([n.x, n.z, n.r, n.s], i * 4); Kk[i] = max(g(n), 0); });
    K.mulai(c, S, Kk, time); all.forEach((n) => put(n.mesh, n.x, 0, n.z, g(n)));
    const N = nodes.length, ph = (k) => (max(time - bridges[k].born - 1.1, 0) / 3.6 + k / N) % 1, onB = (k) => time > bridges[k].born + 1.1;
    [hub, ...nodes].forEach((n, i) => n.folk.forEach(([m, dx, dz], k) => { const s = back((time - n.born - .85 - k * .09) / .6), p = i && onB(i - 1) ? (ph(i - 1) - .72) / .16 : -1, y = p > 0 && p < 1 ? sin(p * PI) * .3 : 0; put(m, n.x + dx, n.top * max(g(n), 0) + y, n.z + dz, s); }));
    bridges.forEach((b, k) => { K.B(ease(time - b.born) * 1.02, onB(k) ? ph(k) / .72 : -1, onB(k) ? 1 : 0); put(b.m, 0, 0, 0, time > b.born ? 1 : 0); });
    /* Label mengikuti pulau, lalu saling mendorong supaya tidak bertumpuk. */
    const L = tags.map((el, i) => { const q = nodes[i], hi = q.z < -.7, p = hi ? [q.x + .1, 1.42, q.z - .14] : [q.x, -.05, q.z + q.r * 1.02], o = [0, 1, 3].map((r) => c.V[r] * p[0] + c.V[4 + r] * p[1] + c.V[8 + r] * p[2] + c.V[12 + r]), lw = el.offsetWidth, lh = el.offsetHeight, X = (o[0] / o[2] * .5 + .5) * w - lw / 2, Y = (.5 - o[1] / o[2] * .5) * h - (hi ? lh + 8 : 4); return { el, W: lw, H: lh, X: min(max(X, 12), w - lw - 12), Y: min(max(Y, 8), h - lh - 12), on: time > q.born + 1.4 }; });
    for (let k = 0; k < 3; k++) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = min(a.X + a.W, b.X + b.W) - max(a.X, b.X) + 8, dy = min(a.Y + a.H, b.Y + b.H) - max(a.Y, b.Y) + 6; if (dx > 0 && dy > 0) { const u = a.Y <= b.Y ? a : b, d = u === a ? b : a; u.Y = max(u.Y - dy / 2, 8); d.Y = min(d.Y + dy / 2, h - d.H - 12); } }
    L.forEach((o) => { o.el.style.transform = `translate(${o.X.toFixed(1)}px,${o.Y.toFixed(1)}px)`; o.el.style.opacity = o.on ? "1" : "0"; });
  }
  function tick(t) {
    raf = 0; if (ab.signal.aborted) return; const dt = min((t - last) / 1000 || 0, .05); last = t; if (gerak) time += dt; else if (!calm) time = max(time, 4.5);
    yaw += (tyaw - yaw) * min(dt * 7, 1); sx += (px - sx) * min(dt * 4, 1); sy += (py - sy) * min(dt * 4, 1); draw();
    if (vis && (gerak || abs(tyaw - yaw) > .001 || abs(px - sx) > .002 || drag)) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf && vis && !ab.signal.aborted) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  on(cv, "pointerdown", (e) => { drag = { x: e.clientX, y: tyaw }; cv.setPointerCapture(e.pointerId); wake(); });
  on(cv, "pointermove", (e) => { if (drag) tyaw = min(max(drag.y + (e.clientX - drag.x) * .006, -.85), .85); });
  ["pointerup", "pointercancel"].forEach((n) => on(cv, n, () => (drag = null)));
  if (hover() && !calm) on(root, "pointermove", (e) => { if (!gerak) return; const b = root.getBoundingClientRect(); px = (e.clientX - b.left) / w * 2 - 1; py = (e.clientY - b.top) / h * 2 - 1; wake(); });
  const io = new IntersectionObserver((e) => { vis = e[0].isIntersecting; wake(); }), ro = new ResizeObserver(() => { size(); draw(); wake(); });
  size(); io.observe(root); ro.observe(root); on(window, "scroll", () => { if (!gerak) wake(); }, { passive: true }); bangun.add(wake);
  return () => { ab.abort(); bangun.delete(wake); cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); gl.getExtension("WEBGL_lose_context")?.loseContext(); };
}

/* ---------- Model kecil: satu konteks WebGL dipakai bersama oleh semua kanvas ---------- */
let K, off, pw, raf = 0, list = [];
const cache = new Map();
const init = () => { if (K !== undefined) return K; off = document.createElement("canvas"); const g = ctx(off); if (!g) return (K = null); K = kit(g); const u = K.up; pw = { o: u(pawn(OR)), n: u(pawn(NV)), b: u(pawn(BL)), O: u(pawn(OR, 1.35)), w: u(ball(.055, W)), e: u(ball(.07, OR)), m: u(ball(.52, EM)) }; return K; };
const wave = (t, d, p, l) => { const k = ((t + p - d) % p) / l; return t > d && k < 1 ? sin(k * PI) ** 2 : 0; };
const hop = (d) => (t) => wave(t, d, 3.6, .6) * .34;

/** Menara berlapis; tiap lapis satu langkah. */
function menara(P) {
  const D = [], cs = [L1, L2, L3, W], n = P.length;
  P.forEach((d, i) => {
    const m = M(), last = i === n - 1; slab(m, rrect(2.8, 2.8, .55, 10), 0, .24, .05, last ? W : cs[i % 3]); m.u = m.u.map(() => 1);
    if (d === "langkah") [[-.8, .7], [0, .7], [0, -.1], [.8, -.1], [.8, -.85]].forEach(([x, z], k, a) => { let e = m.p.length; slab(m, blob(.2, 0, 24), 0, .12, .025, k === 4 ? OR : NV); place(m, e, 0, 0, [x, .24, z]); if (k) { const b = a[k - 1]; e = m.p.length; slab(m, rrect(abs(x - b[0]) + .08, abs(z - b[1]) + .08, .03), 0, .05, .01, W); place(m, e, 0, 0, [(x + b[0]) / 2, .24, (z + b[1]) / 2]); } });
    if (d === "grafik") [.2, .34, .48, .64].forEach((h, k) => { const e = m.p.length; slab(m, rrect(.38, .38, .07), 0, h, .03, k === 3 ? OR : BL); place(m, e, 0, 0, [-.84 + k * .56, .24, .35 - k * .12]); });
    if (d === "puncak") [.98, .72, .46].forEach((r, k) => { const e = m.p.length; slab(m, circ(r, 56), 0, .12, .03, [L2, L3, W][k]); place(m, e, 0, 0, [0, .24 + k * .11, 0]); });
    D.push([K.up(m), 0, 0, 0, i]);
    if (d === "figur") [[pw.n, -.7, .45], [pw.o, .02, .6], [pw.b, .72, .3], [pw.b, -.3, -.45], [pw.n, .5, -.55]].forEach(([p, x, z]) => D.push([p, x, .24, z, i]));
    if (d === "puncak" && last) D.push([pw.O, 0, .58, 0, i]);
  });
  return { D, s: [[0, 0, 1.75, 0]], n };
}
/* Gunung progres (buku 4.6) dalam bentuk 3D: lima teras; posisi 0 = kaki, 4 = puncak. */
const GR = [2, 1.56, 1.15, .78, .42], GH = [.28, .78, 1.34, 1.96, 2.64], TERAS = [[118, 1.72], [62, 1.3], [112, .93], [66, .58], [90, .0]].map(([a, r], i) => { const t = a * PI / 180, q = r * shape(t, .6); return [cos(t) * q, GH[i], sin(t) * q]; });
const jalur = (at) => { const i = min(Math.floor(at), 3), f = at - i, a = TERAS[i], b = TERAS[i + 1]; return [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * f + (j === 1 ? .22 * 4 * f * (1 - f) : j === 2 ? .2 * 4 * f * (1 - f) : 0)); };
function gunung() {
  const m = M(), cs = [L1, hex("#7FBAE8"), L2, L3, W]; GR.forEach((r, k) => slab(m, blob(r, .6), k ? GH[k - 1] - .02 : 0, GH[k], .06, cs[k]));
  const b = M(); let e = b.p.length; slab(b, rrect(.05, .05, .02), 0, 1.05, .01, NV); place(b, e, 0, 0, [-.2, GH[4], -.1]); e = b.p.length; poly(b, [[0, -.17], [0, .17], [.5, 0]].reverse(), -.02, .02, OR); place(b, e, PI / 2, 0, [-.18, GH[4] + .86, -.1]);
  return { D: [[K.up(m), 0, 0, 0], [K.up(b), 0, 0, 0]], s: [[0, 0, 2, .6]] };
}
function pulau(k) {
  const sd = 2.2 + (k.length * 1.37 + k.charCodeAt(0)) % 3.4, D = [[K.up(isle({ r: 1.12, s: sd, n: 3 })), 0, 0, 0, () => 0]];
  if (deco[k]) { const m = M(); deco[k](m); D.push([K.up(m), 0, 0, 0, (t) => .1 * (1 - cos(t * 1.5))]); }
  D.push([["buku", "toga", "headphone", "laptop"].includes(k) ? pw.o : pw.n, -.52, .66, .3, hop(.5)]); return { D, s: [[0, 0, 1.12, sd]] };
}
const buat = (k, lapis) => { const key = k + lapis; if (!cache.has(key)) cache.set(key, k === "menara" ? menara(lapis.split(",")) : k === "gunung" ? gunung() : pulau(k)); return cache.get(key); };

function satu(o, t) {
  const r = min(devicePixelRatio || 1, 2), cw = o.c.clientWidth, ch = o.c.clientHeight; if (!cw || !ch) return false; const w = Math.round(cw * r), h = Math.round(ch * r);
  if (o.c.width !== w || o.c.height !== h) { o.c.width = w; o.c.height = h; }
  if (off.width < w || off.height < h) { off.width = max(off.width, w); off.height = max(off.height, h); } // hanya membesar: tidak dialokasikan ulang tiap bingkai
  if (gerak) o.tm += min(max(t - o.lt, 0) / 1000, .05); o.lt = t;
  const V = o.k === "menara", G = o.k === "gunung", b = o.c.getBoundingClientRect(), p = min(max((b.top + b.height / 2) / innerHeight, -.2), 1.2);
  const goal = calm ? 0 : (o.kecil ? 0 : (.5 - p) * (G ? .5 : 1.1)) + o.hx * .4 + sin(o.tm * .75) * (G ? .16 : .42) + o.dr; o.yaw += (goal - o.yaw) * (calm ? 1 : .14);
  const as = w / h, N = V ? o.n : 0, F = .268, ds = V ? max(13.6 * max(1, (N + .35) / 4.35), 2.5 / (F * as)) : G ? max(9.6, 2.45 / (F * as)) : o.kecil ? max(5.7, 1.3 / (F * as)) : max(6.6, 1.55 / (F * as));
  const c = view((V ? -.62 : G ? -.2 : -.35) + o.yaw, V ? .5 : G ? .34 : .52, ds, as, 0, V ? -.565 * 12.6 / ds * min(1.25, (N + .6) / 4.6) : G ? -.5 * 9.6 / ds : o.kecil ? -.3 : -.2), q = calm || V ? 1 : back((t - o.born) / 800), g = K.gl;
  let sibuk = false; for (let i = 0; i < N; i++) { const L = i > o.a ? .42 : 0, H = i === o.a ? 1 : 0; o.l[i] += (L - o.l[i]) * (calm ? 1 : .13); o.g[i] += (H - o.g[i]) * (calm ? 1 : .16); if (abs(L - o.l[i]) > .003 || abs(H - o.g[i]) > .01) sibuk = true; }
  g.viewport(0, 0, w, h); const S = new Float32Array(28).fill(99), Kk = new Float32Array(7); o.s.forEach((v, i) => { S.set(v, i * 4); Kk[i] = max(q, 0); });
  K.mulai(c, S, Kk, o.tm);
  if (V) { o.D.forEach(([m, x, y, z, i]) => { const f = calm ? 1 : ease((t - o.born - i * 150) / 750); if (f < .01) return; K.H(o.g[i]); K.put(m, x, y + .12 + i * .98 + o.l[i] + (1 - f) * 2.4 + i * .045 * (1 - cos(o.tm * 1.2)), z, 1); }); }
  else if (G) {
    const d = o.at - o.pos; if (abs(d) > .002) { o.pos += calm ? d : d * .05; sibuk = true; }
    K.put(pw.m, 1.75, (3.1 + sin(o.tm * .6) * .08) * q, -2.2, q); o.D.forEach(([m, x, y, z]) => K.put(m, x, y, z, q));
    for (let i = 1; i < 24; i++) { const a = i / 6, s = jalur(a); if (i % 6) K.put(a <= o.pos ? pw.e : pw.w, s[0] * q, (s[1] + .07) * q, s[2] * q, q); }
    const s = jalur(o.pos); K.put(pw.O, s[0] * q, (s[1] + hop(.8)(o.tm)) * q, s[2] * q, q * .95);
  } else if (q > .01) o.D.forEach(([m, x, y, z, f]) => K.put(m, x * q, (y + f(o.tm)) * q, z * q, q));
  o.x.clearRect(0, 0, w, h); o.x.drawImage(off, 0, off.height - h, w, h, 0, 0, w, h);
  if (!o.siap) { o.siap = true; o.c.dataset.siap = "1"; o.saatSiap?.(); }
  return sibuk || gerak || (!calm && (t - o.born < 1400 || abs(goal - o.yaw) > .002));
}
const tick = (t) => { raf = 0; let lagi = false; list.forEach((o) => { if (o.on) lagi = satu(o, t) || lagi; }); if (lagi) raf = requestAnimationFrame(tick); };
const wake = () => { if (!raf && list.length) raf = requestAnimationFrame(tick); };
bangun.add(wake);
const io = new IntersectionObserver((es) => { es.forEach((e) => { const o = list.find((m) => m.c === e.target); if (!o) return; o.on = e.isIntersecting; if (o.on && !o.born) o.born = performance.now(); }); wake(); }, { threshold: .05 });
addEventListener("scroll", wake, { passive: true }); addEventListener("resize", wake);

/** Pasang satu model di kanvas. Mengembalikan kendali, atau null bila WebGL2 tidak tersedia. */
export function pasang(c, { model, lapis = "", at = 0, kecil = false, saatSiap }) {
  if (!init()) return null;
  const ab = new AbortController(), on = (t, e, f) => t.addEventListener(e, f, { signal: ab.signal }), v = buat(model, lapis), n = v.n ?? 0;
  const o = { c, x: c.getContext("2d"), k: model, n, ...v, a: 0, at, pos: calm ? at : 0, l: Array(n).fill(0), g: Array(n).fill(0), born: 0, on: false, hx: 0, yaw: 0, kecil, tm: 0, lt: 0, dr: 0, saatSiap };
  list.push(o); io.observe(c);
  if (!kecil) {
    let g = null; on(c, "pointerdown", (e) => { g = { x: e.clientX, d: o.dr }; c.setPointerCapture(e.pointerId); }); on(c, "pointermove", (e) => { if (g) { o.dr = g.d + (e.clientX - g.x) * .012; wake(); } }); ["pointerup", "pointercancel"].forEach((k) => on(c, k, () => (g = null)));
  }
  const b = c.closest("[data-hover]") ?? c; if (!calm && hover()) { on(b, "pointermove", (e) => { const r = b.getBoundingClientRect(); o.hx = (e.clientX - r.left) / r.width * 2 - 1; wake(); }); on(b, "pointerleave", () => { o.hx = 0; wake(); }); }
  return { pilih(i) { o.a = i; wake(); }, ke(x) { o.at = x; wake(); }, lepas() { ab.abort(); io.unobserve(c); list = list.filter((m) => m !== o); } };
}
