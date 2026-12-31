/* Curve Fit Bench - peak by peak. Copyright (c) 2026 Satyajit Puhan. Free to use; modification and redistribution need permission. */
(function () {
"use strict";
function erfcTail(a) {
  let f = 0;
  for (let k = 60; k >= 1; k--) f = (k / 2) / (a + f);
  return Math.exp(-a * a) / ((a + f) * 1.7724538509055160273);
}

function erf(z) {
  const a = Math.abs(z);
  if (!(a < 2.5)) return a !== a ? NaN : (z < 0 ? -1 : 1) * (a > 6 ? 1 : 1 - erfcTail(a));
  const q = z * z;
  let s = z, u = z;
  for (let n = 1; n < 80; n++) { u *= 2 * q / (2 * n + 1); s += u; if (Math.abs(u) <= 1e-17 * Math.abs(s)) break; }
  return 1.1283791670955125739 * s * Math.exp(-q);
}

function erfc(z) { return z > 2.5 ? erfcTail(z) : 1 - erf(z); }

function lgamma(z) {
  const G = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z);
  z -= 1;
  let a = G[0];
  const t = z + 7.5;
  for (let i = 1; i < 9; i++) a += G[i] / (z + i);
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}

function digammaFn(x) {
  if (!(x > 0) || !Number.isFinite(x)) return NaN;
  let r = 0;
  while (x < 6) { r -= 1 / x; x += 1; }
  const f = 1 / (x * x);
  return r + Math.log(x) - 0.5 / x - f * (1 / 12 - f * (1 / 120 - f * (1 / 252 - f / 240)));
}

const FUNCS = {
  sin: [1, Math.sin], cos: [1, Math.cos], tan: [1, Math.tan], asin: [1, Math.asin], acos: [1, Math.acos], atan: [1, Math.atan],
  sinh: [1, Math.sinh], cosh: [1, Math.cosh], tanh: [1, Math.tanh], sech: [1, z => 1 / Math.cosh(z)], coth: [1, z => 1 / Math.tanh(z)],
  exp: [1, Math.exp], ln: [1, Math.log], log: [1, Math.log], log10: [1, Math.log10], log2: [1, Math.log2], sqrt: [1, Math.sqrt], cbrt: [1, Math.cbrt],
  abs: [1, Math.abs], sign: [1, Math.sign], floor: [1, Math.floor], ceil: [1, Math.ceil], erf: [1, erf], erfc: [1, erfc], lgamma: [1, lgamma], gamma: [1, z => Math.exp(lgamma(z))], digamma: [1, digammaFn],
  step: [1, z => (z < 0 ? 0 : 1)], sinc: [1, z => (z === 0 ? 1 : Math.sin(z) / z)], atan2: [2, Math.atan2], pow: [2, Math.pow], min: [2, Math.min], max: [2, Math.max],
  bose: [2, (e, kT) => 1 / (Math.exp(e / (kT || 1e-12)) - 1)], fermi: [2, (e, kT) => 1 / (1 + Math.exp(e / (kT || 1e-12)))],
  voigt: [3, (dx, s, g) => { const r = Math.SQRT2 * Math.abs(s); return faddeevaRe(dx / r, Math.abs(g) / r) / (r * Math.sqrt(Math.PI)); }]
};
const CONSTS = { pi: Math.PI, PI: Math.PI, ln2: Math.LN2 };
/* Real part of the Faddeeva function, Weideman's rational series (N = 40), about 12 digits. */
const FAD = (() => { const N = 40, M = 2 * N, L = Math.sqrt(N / Math.SQRT2), a = [];
  for (let n = 1; n <= N; n++) { let s = 0; for (let k = -M + 1; k < M; k++) { const th = k * Math.PI / M, t = L * Math.tan(th / 2); s += Math.exp(-t * t) * (L * L + t * t) * Math.cos(n * th); } a.push(s / (2 * M)); }
  return { L, a }; })();
function faddeevaRe(x, y) {
  const L = FAD.L, a = FAD.a, dr = L + y, di = -x, q = dr * dr + di * di, nr = L - y, ni = x, Zr = (nr * dr + ni * di) / q, Zi = (ni * dr - nr * di) / q;
  let pr = 0, pi = 0; for (let n = a.length - 1; n >= 0; n--) { const t = pr * Zr - pi * Zi + a[n]; pi = pr * Zi + pi * Zr; pr = t; }
  const ir = dr / q, ii = -di / q, sr = ir * ir - ii * ii, si = 2 * ir * ii;
  return 2 * (pr * sr - pi * si) + ir / Math.sqrt(Math.PI);
}

function tokenize(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t') { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      if (src[j] === 'e' || src[j] === 'E') {
        let k = j + 1;
        if (src[k] === '+' || src[k] === '-') k++;
        if (/[0-9]/.test(src[k] || '')) { k++; while (k < src.length && /[0-9]/.test(src[k])) k++; j = k; }
      }
      const text = src.slice(i, j);
      const v = Number(text);
      if (!Number.isFinite(v)) throw new Error('"' + text + '" is not a valid number');
      out.push({ t: 'num', v: v, s: text }); i = j; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
      out.push({ t: 'id', v: src.slice(i, j) }); i = j; continue;
    }
    if (c === '>' || c === '<' || c === '=' || c === '!') {
      const two = src.slice(i, i + 2);
      if (two === '>=' || two === '<=' || two === '==' || two === '!=') { out.push({ t: two }); i += 2; continue; }
      if (c === '>' || c === '<') { out.push({ t: c }); i++; continue; }
      if (c === '=') { out.push({ t: '==' }); i++; continue; }   // a lone = reads as a test
      throw new Error('"!" must be part of "!="');
    }
    if (c === '≥') { out.push({ t: '>=' }); i++; continue; }
    if (c === '≤') { out.push({ t: '<=' }); i++; continue; }
    if (c === '≠') { out.push({ t: '!=' }); i++; continue; }
    if ('+-*/^(),'.indexOf(c) >= 0) { out.push({ t: c }); i++; continue; }
    if (c === '·' || c === '×') { out.push({ t: '*' }); i++; continue; }
    if (c === '−' || c === '–') { out.push({ t: '-' }); i++; continue; }
    if (c === '√') { out.push({ t: 'id', v: 'sqrt' }); i++; continue; }
    throw new Error('I don’t understand the character "' + c + '"');
  }
  return out;
}

function compileExpr(src) {
  if (!src || !src.trim()) throw new Error('empty expression');
  const toks = tokenize(src.replace(/\*\*/g, '^'));
  if (!toks.length) throw new Error('empty expression');
  let i = 0;
  const names = [];
  const idx = Object.create(null);
  const peek = () => toks[i];
  const eat = t => { if (toks[i] && toks[i].t === t) { i++; return true; } return false; };
  const expect = t => { if (!eat(t)) throw new Error('expected "' + t + '"'); };
  const startsAtom = tk => tk && (tk.t === 'num' || tk.t === 'id' || tk.t === '(');

  function atom() {
    const tk = peek();
    if (!tk) throw new Error('the expression stops early — something is missing at the end');
    if (tk.t === 'num') { i++; const v = tk.v; return () => v; }
    if (tk.t === '(') { i++; const e = expr(); expect(')'); return e; }
    if (tk.t === 'id') {
      i++;
      const name = tk.v;
      if (name === 'x' || name === 'X') return x => x;
      if (name === 'where' || name === 'if') {
        expect('(');
        const c = expr(); expect(',');
        const a = expr(); expect(',');
        const bb = expr();
        expect(')');
        return (x, p) => (c(x, p) ? a(x, p) : bb(x, p));
      }
      const f = FUNCS[name];
      if (f) {
        expect('(');
        const args = [expr()];
        while (eat(',')) args.push(expr());
        expect(')');
        if (args.length !== f[0]) throw new Error(name + '() takes ' + f[0] + ' argument' + (f[0] > 1 ? 's' : ''));
        const fn = f[1];
        if (f[0] === 1) { const a = args[0]; return (x, p) => fn(a(x, p)); }
        if (f[0] === 2) { const a = args[0], b = args[1]; return (x, p) => fn(a(x, p), b(x, p)); }
        if (f[0] === 4) { const a = args[0], b = args[1], c3 = args[2], d4 = args[3]; return (x, p) => fn(a(x, p), b(x, p), c3(x, p), d4(x, p)); }
        if (f[0] > 4) { const na = args.length, vals = new Array(na); return (x, p) => { for (let q = 0; q < na; q++) vals[q] = args[q](x, p); return fn.apply(null, vals); }; }
        const a = args[0], b = args[1], c3 = args[2];
        return (x, p) => fn(a(x, p), b(x, p), c3(x, p));
      }
      if (name in CONSTS) { const v = CONSTS[name]; return () => v; }
      if (!(name in idx)) { idx[name] = names.length; names.push(name); }
      const j = idx[name];
      return (x, p) => p[j];
    }
    throw new Error('unexpected "' + (tk.v !== undefined ? tk.v : tk.t) + '"');
  }
  function power() {
    const base = atom();
    if (eat('^')) { const ex = unary(); return (x, p) => Math.pow(base(x, p), ex(x, p)); }
    return base;
  }
  function unary() {
    if (eat('-')) { const a = unary(); return (x, p) => -a(x, p); }
    if (eat('+')) return unary();
    return power();
  }
  function term() {
    let left = unary();
    for (;;) {
      if (eat('*')) {
        const r = unary(), l = left;
        left = (x, p) => {
          const a = l(x, p);
          if (a === 0) return 0;
          const b = r(x, p);
          if (b === 0) return 0;
          return a * b;
        };
        continue;
      }
      if (eat('/')) { const r = unary(), l = left; left = (x, p) => l(x, p) / r(x, p); continue; }
      if (startsAtom(peek())) {
        const r = unary(), l = left;
        left = (x, p) => {
          const a = l(x, p);
          if (a === 0) return 0;
          const b = r(x, p);
          if (b === 0) return 0;
          return a * b;
        };
        continue;
      }
      return left;
    }
  }
  const tokenText = (a, b) => {
    let out = '';
    for (let q = a; q < b; q++) {
      const tk = toks[q];
      let piece;
      if (tk.t === 'num') piece = tk.s;
      else if (tk.t === 'id') piece = tk.v;
      else piece = tk.t;
      out += (piece === '+' || piece === '-') ? ' ' + piece + ' ' : piece;
    }
    return out.trim();
  };
  function sum() {
    const parts = [];
    let a0 = i;
    let left = term();
    parts.push({ sign: 1, fn: left, a: a0, b: i });
    for (;;) {
      if (eat('+')) { const a = i, r = term(); parts.push({ sign: 1, fn: r, a: a, b: i }); continue; }
      if (eat('-')) { const a = i, r = term(); parts.push({ sign: -1, fn: r, a: a, b: i }); continue; }
      break;
    }
    let combined;
    if (parts.length === 1) combined = parts[0].fn;
    else combined = (x, p) => {
      let acc = 0;
      for (let q = 0; q < parts.length; q++) acc += parts[q].sign * parts[q].fn(x, p);
      return acc;
    };
    // remembered on the function so the caller can draw each addend separately
    combined.__terms = parts.map(q => ({ sign: q.sign, fn: q.fn, label: (q.sign < 0 ? '\u2212' : '') + tokenText(q.a, q.b) }));
    return combined;
  }
  // A comparison yields 1 or 0, so (x>=Eg)*f(x) switches a term on and off
  // exactly the way it is written in a paper.
  function expr() {
    const left = sum();
    const ops = {
      '>': (a, b) => (a > b ? 1 : 0), '>=': (a, b) => (a >= b ? 1 : 0),
      '<': (a, b) => (a < b ? 1 : 0), '<=': (a, b) => (a <= b ? 1 : 0),
      '==': (a, b) => (a === b ? 1 : 0), '!=': (a, b) => (a !== b ? 1 : 0)
    };
    const tk = peek();
    if (tk && ops[tk.t]) {
      const op = ops[tk.t];
      i++;
      const right = sum();
      return (x, p) => op(left(x, p), right(x, p));
    }
    return left;
  }
  const fn = expr();
  if (i < toks.length) {
    const tk = toks[i];
    throw new Error('unexpected "' + (tk.v !== undefined ? tk.v : tk.t) + '" after a complete expression');
  }
  return { fn: fn, params: names, terms: (fn.__terms && fn.__terms.length > 1) ? fn.__terms : null };
}

function solvePentaSPD(d, e, f, b) {
  const n = d.length;
  const m = new Float64Array(n), l = new Float64Array(n), k = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let t = d[i];
    if (i >= 1) t -= l[i - 1] * l[i - 1] * m[i - 1];
    if (i >= 2) t -= k[i - 2] * k[i - 2] * m[i - 2];
    if (!(Math.abs(t) > 1e-300)) return null;
    m[i] = t;
    if (i + 1 < n) {
      let u = e[i];
      if (i >= 1) u -= k[i - 1] * l[i - 1] * m[i - 1];
      l[i] = u / m[i];
    }
    if (i + 2 < n) k[i] = f[i] / m[i];
  }
  const z = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let t = b[i];
    if (i >= 1) t -= l[i - 1] * z[i - 1];
    if (i >= 2) t -= k[i - 2] * z[i - 2];
    z[i] = t;
  }
  for (let i = 0; i < n; i++) z[i] /= m[i];
  const xo = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let t = z[i];
    if (i + 1 < n) t -= l[i] * xo[i + 1];
    if (i + 2 < n) t -= k[i] * xo[i + 2];
    xo[i] = t;
  }
  for (let i = 0; i < n; i++) if (!Number.isFinite(xo[i])) return null;
  return xo;
}

function alsBaseline(y, lambda, pAsym, iters) {
  const n = y.length;
  if (n < 5) return null;
  const w = new Float64Array(n).fill(1);
  let z = null;
  for (let it = 0; it < (iters || 12); it++) {
    // A = diag(w) + lambda * D2' D2   (stencil 1 -4 6 -4 1)
    const d = new Float64Array(n), e = new Float64Array(n), f = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let dd;
      if (i === 0 || i === n - 1) dd = 1;
      else if (i === 1 || i === n - 2) dd = 5;
      else dd = 6;
      d[i] = w[i] + lambda * dd;
    }
    for (let i = 0; i < n - 1; i++) {
      const ee = (i === 0 || i === n - 2) ? -2 : -4;
      e[i] = lambda * ee;
    }
    for (let i = 0; i < n - 2; i++) f[i] = lambda * 1;
    const b = new Float64Array(n);
    for (let i = 0; i < n; i++) b[i] = w[i] * y[i];
    const zz = solvePentaSPD(d, e, f, b);
    if (!zz) return z;
    z = zz;
    for (let i = 0; i < n; i++) w[i] = y[i] > z[i] ? pAsym : (1 - pAsym);
  }
  return z;
}

/* ---------------------------------------------------------------- shapes
   Every shape uses the same first three parameters, so changing the equation
   of a peak keeps what they mean: h = height at the centre, x0 = centre,
   w = full width at half maximum of the symmetric form. */
const LN2 = Math.LN2;
const RHO = eta => Math.min(1, Math.max(0, eta));
function voigtHeight(dx, wg, wl) {
  const s = wg / (2 * Math.sqrt(2 * LN2)), g = wl / 2;
  if (!(s > 1e-9 * wl)) return 1 / (1 + (dx / g) * (dx / g));
  const r = Math.SQRT2 * s, y = g / r;
  return faddeevaRe(dx / r, y) / faddeevaRe(0, y);
}
const SHAPES = {
  lorentz: { label: 'Lorentzian', eq: 'h / (1 + u^2)', use: 'phonon with a lifetime (Raman, IR), XRD size broadening', extra: [],
    f: (x, p) => { const u = 2 * (x - p[1]) / p[2]; return p[0] / (1 + u * u); } },
  gauss: { label: 'Gaussian', eq: 'h*exp(-ln2*u^2)', use: 'disorder or instrument broadening, amorphous bands', extra: [],
    f: (x, p) => { const u = 2 * (x - p[1]) / p[2]; return p[0] * Math.exp(-LN2 * u * u); } },
  pvoigt: { label: 'Pseudo-Voigt', eq: 'h*(eta/(1 + u^2) + (1-eta)*exp(-ln2*u^2))', use: 'mixture; eta = 1 is Lorentzian, 0 is Gaussian', extra: [{ n: 'eta', d: 0.5, lo: 0, hi: 1 }],
    f: (x, p) => { const u = 2 * (x - p[1]) / p[2], e = p[3]; return p[0] * (e / (1 + u * u) + (1 - e) * Math.exp(-LN2 * u * u)); } },
  voigt: { label: 'Voigt', eq: 'Gaussian (w) convolved with Lorentzian (wL)', use: 'instrument width w, natural width wL', extra: [{ n: 'wL', width: 0.5, lo: 0 }],
    f: (x, p) => p[0] * voigtHeight(x - p[1], p[2], p[3]) },
  bwf: { label: 'Fano (BWF)', eq: 'h*(1 + u*k)^2/(1 + u^2),  k = 1/q', use: 'mode coupled to a continuum: metallic nanotubes, graphite G band', extra: [{ n: 'k', d: -0.1, lo: -3, hi: 3 }],
    f: (x, p) => { const u = 2 * (x - p[1]) / p[2], c = 1 + u * p[3]; return p[0] * c * c / (1 + u * u); } },
  alorentz: { label: 'Asymmetric Lorentzian', eq: 'h/(1 + u^2), width w left and wR right', use: 'skewed phonon line', extra: [{ n: 'wR', width: 1, lo: 0 }],
    f: (x, p) => { const u = 2 * (x - p[1]) / (x < p[1] ? p[2] : p[3]); return p[0] / (1 + u * u); } },
  agauss: { label: 'Asymmetric Gaussian', eq: 'h*exp(-ln2*u^2), width w left and wR right', use: 'skewed band, chromatography', extra: [{ n: 'wR', width: 1, lo: 0 }],
    f: (x, p) => { const u = 2 * (x - p[1]) / (x < p[1] ? p[2] : p[3]); return p[0] * Math.exp(-LN2 * u * u); } },
  pearson: { label: 'Pearson VII', eq: 'h/(1 + u^2*(2^(1/m) - 1))^m', use: 'X-ray diffraction lines', extra: [{ n: 'm', d: 1.5, lo: 0.55, hi: 50 }],
    f: (x, p) => { const u = 2 * (x - p[1]) / p[2]; return p[0] * Math.pow(1 + u * u * (Math.pow(2, 1 / p[3]) - 1), -p[3]); } },
  dho: { label: 'Damped oscillator', eq: 'h*w^2*x*x0/((x0^2 - x^2)^2 + w^2*x^2)', use: 'low-frequency Raman, soft modes', extra: [],
    f: (x, p) => { const a = p[1] * p[1] - x * x, b = p[2] * x; return p[0] * p[2] * p[2] * x * p[1] / (a * a + b * b); } },
  doniach: { label: 'Doniach-Sunjic', eq: 'h*cos(pi*a/2 + (1-a)*atan(u))/(cos(pi*a/2)*(1 + u^2)^((1-a)/2))', use: 'XPS core level of a metal; a > 0 puts the tail at low x, a < 0 at high x', extra: [{ n: 'a', d: 0.1, lo: -0.45, hi: 0.45 }],
    f: (x, p) => { const a = Math.abs(p[3]), u = (p[3] < 0 ? -1 : 1) * 2 * (x - p[1]) / p[2]; return p[0] * Math.cos(Math.PI * a / 2 + (1 - a) * Math.atan(u)) / (Math.cos(Math.PI * a / 2) * Math.pow(1 + u * u, (1 - a) / 2)); } },
  emg: { label: 'Tailed Gaussian (EMG)', eq: 'Gaussian (h, x0, w) with an exponential tail t', use: 'chromatography, detectors', extra: [{ n: 't', width: 0.5, lo: 0 }],
    f: (x, p) => { const s = p[2] / 2.3548200450309493, t = Math.max(p[3], 1e-6 * p[2]), d = x - p[1], z = (s / t - d / s) / Math.SQRT2;
      const g = Math.exp(-0.5 * d * d / (s * s)); let v;
      if (z > 5) { const q = 1 / (z * z); v = g * (1 - q * (0.5 - q * (0.75 - q * 1.875))) / (z * Math.sqrt(Math.PI)); }
      else v = Math.exp(0.5 * s * s / (t * t) - d / t) * erfc(z);
      return p[0] * (s / t) * Math.sqrt(Math.PI / 2) * v; } }
};
const SHAPE_KEYS = Object.keys(SHAPES);
const BASES = { none: 0, const: 1, linear: 2, quad: 3, cubic: 4, exp: 3 };
const BASE_LABEL = { none: 'none', const: 'constant', linear: 'straight line', quad: 'quadratic', cubic: 'cubic', exp: 'exponential + constant' };

/* A peak: {shape, p:[h,x0,w,...], fix:[..], lo:[..], hi:[..], expr, names, link}
   link = {w: k} makes the width equal to that of peak k. */
function shapeOf(pk) {
  if (pk.shape !== 'custom') { const s = SHAPES[pk.shape]; return { f: s.f, names: ['h', 'x0', 'w'].concat(s.extra.map(e => e.n)) }; }
  return { f: pk.fn, names: pk.names };
}
/* The user's own equation. x is the axis; h, x0 and w start from the peak that
   was there; any other name is a further free parameter. */
function setCustom(pk, src) {
  const c = compileExpr(src), old = {}; (pk.names || shapeOf(pk).names).forEach((n, i) => { old[n] = { p: pk.p[i], fix: pk.fix[i], lo: pk.lo[i], hi: pk.hi[i] }; });
  if (!c.params.length) throw new Error('the equation has no parameters to fit');
  if (c.params.length > 12) throw new Error('at most 12 parameters in one peak');
  const names = ['h', 'x0', 'w'].filter(n => c.params.includes(n)).concat(c.params.filter(n => !['h', 'x0', 'w'].includes(n)));
  const at = c.params.map(n => names.indexOf(n)), buf = new Array(at.length);
  pk.shape = 'custom'; pk.expr = src; pk.names = names;
  pk.fn = (x, p) => { for (let i = 0; i < at.length; i++) buf[i] = p[at[i]]; const v = c.fn(x, buf); return typeof v === 'number' ? v : NaN; };
  const get = (n, k, d) => (old[n] ? old[n][k] : d);
  pk.p = names.map(n => get(n, 'p', 1)); pk.fix = names.map(n => get(n, 'fix', false));
  pk.lo = names.map(n => get(n, 'lo', -Infinity)); pk.hi = names.map(n => get(n, 'hi', Infinity));
  if (!names.includes('w')) pk.link = null;
  return pk;
}
function newPeak(shape, h, x0, w) {
  const e = SHAPES[shape].extra;
  return { shape, p: [h, x0, w].concat(e.map(q => (q.width !== undefined ? q.width * w : q.d))), fix: [false, false, false].concat(e.map(() => false)),
    lo: [-Infinity, -Infinity, 0].concat(e.map(q => (q.lo === undefined ? -Infinity : q.lo))), hi: [Infinity, Infinity, Infinity].concat(e.map(q => (q.hi === undefined ? Infinity : q.hi))), link: null };
}
function changeShape(pk, shape) {
  const nm = shapeOf(pk).names, val = (n, d) => { const i = nm.indexOf(n); return i < 0 ? d : pk.p[i]; };
  const q = newPeak(shape, val('h', 1), val('x0', 0), Math.abs(val('w', 1)));
  ['h', 'x0', 'w'].forEach((n, i) => { const k = nm.indexOf(n); if (k >= 0) { q.fix[i] = pk.fix[k]; q.lo[i] = pk.lo[k]; q.hi[i] = pk.hi[k]; } });
  q.link = pk.link; q.id = pk.id; return q;
}
function clonePeaks(P) { return P.map(k => Object.assign({}, k, { p: k.p.slice(), fix: k.fix.slice(), lo: k.lo.slice(), hi: k.hi.slice(), link: k.link })); }

/* ---------------------------------------------------------------- baseline */
function baseline(kind, x0, x1) {
  const n = BASES[kind], mid = (x0 + x1) / 2, half = (x1 - x0) / 2 || 1;
  if (kind === 'exp') return { n, f: (x, b) => b[0] + b[1] * Math.exp(-b[2] * (x - mid) / half), guess: null };
  return { n, f: (x, b) => { const t = (x - mid) / half; let s = 0; for (let k = n - 1; k >= 0; k--) s = s * t + b[k]; return s; } };
}

/* ---------------------------------------------------------------- the fit
   Bounded Levenberg-Marquardt. Only the peak a parameter belongs to is
   recomputed for its derivative, so cost grows with points x parameters. */
function solveSPD(A, b, n) { // Cholesky; returns null when not positive definite
  const L = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = A[i * n + j]; for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k];
    if (i === j) { if (!(s > 0)) return null; L[i * n + i] = Math.sqrt(s); } else L[i * n + j] = s / L[j * n + j];
  }
  const solve = r => { const y = new Float64Array(n); for (let i = 0; i < n; i++) { let s = r[i]; for (let k = 0; k < i; k++) s -= L[i * n + k] * y[k]; y[i] = s / L[i * n + i]; }
    for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < n; k++) s -= L[k * n + i] * y[k]; y[i] = s / L[i * n + i]; } return y; };
  return b ? solve(b) : solve;
}
function fitPeaks(data, peaks0, base, opts) {
  opts = opts || {};
  const { x, y, s } = data, n = x.length, peaks = clonePeaks(peaks0), np = peaks.length;
  const bl = baseline(base.kind, x[0], x[n - 1]), b = base.b.slice(0, bl.n); while (b.length < bl.n) b.push(0);
  const w = new Float64Array(n); for (let i = 0; i < n; i++) w[i] = s ? 1 / s[i] : 1;
  const span = x[n - 1] - x[0], ymax = y.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  const root = i => { let k = i, c = 0; while (peaks[k].link !== null && peaks[k].link !== undefined && peaks[peaks[k].link] && peaks[k].link !== k && c++ < np) k = peaks[k].link; return c >= np ? i : k; };
  const wi = k => shapeOf(peaks[k]).names.indexOf('w');
  const linkOf = peaks.map((_, i) => { const r = root(i); return r !== i && wi(i) >= 0 && wi(r) >= 0 ? r : -1; });
  const sync = () => { for (let i = 0; i < np; i++) if (linkOf[i] >= 0) peaks[i].p[wi(i)] = peaks[linkOf[i]].p[wi(linkOf[i])]; };
  sync();
  // free parameters: [peak, index], peak = -1 for the baseline
  const free = [];
  peaks.forEach((pk, i) => pk.p.forEach((_, j) => { if (!pk.fix[j] && !(linkOf[i] >= 0 && j === wi(i))) free.push([i, j]); }));
  for (let j = 0; j < bl.n; j++) if (!base.fix) free.push([-1, j]);
  const m = free.length;
  const F = peaks.map(shapeOf), comp = peaks.map(() => new Float64Array(n)), bv = new Float64Array(n);
  const evalPeak = (i, out) => { const f = F[i].f, p = peaks[i].p; for (let q = 0; q < n; q++) out[q] = f(x[q], p); };
  const evalBase = out => { for (let q = 0; q < n; q++) out[q] = bl.n ? bl.f(x[q], b) : 0; };
  const res = new Float64Array(n), J = new Float64Array(n * m), tmp = new Float64Array(n);
  const total = () => { let c = 0; for (let q = 0; q < n; q++) { let v = bv[q]; for (let i = 0; i < np; i++) v += comp[i][q]; const r = (y[q] - v) * w[q]; res[q] = r; c += r * r; } return Number.isFinite(c) ? c : Infinity; };
  const all = () => { sync(); for (let i = 0; i < np; i++) evalPeak(i, comp[i]); evalBase(bv); return total(); };
  const val = f => (f[0] < 0 ? b[f[1]] : peaks[f[0]].p[f[1]]), set = (f, v) => { if (f[0] < 0) b[f[1]] = v; else peaks[f[0]].p[f[1]] = v; };
  const tiny = 1e-6 * span;
  const lim = f => { if (f[0] < 0) return [-Infinity, Infinity]; const pk = peaks[f[0]], nm = F[f[0]].names[f[1]]; let lo = pk.lo[f[1]], hi = pk.hi[f[1]]; if (/^w[LR]?$|^t$/.test(nm) && pk.shape !== 'custom') lo = Math.max(lo, nm === 'w' || nm === 'wR' ? tiny * 10 : 0); return [lo, hi]; };
  const scaleOf = f => { if (f[0] < 0) return base.kind === 'exp' && f[1] === 2 ? 1 : ymax; const nm = F[f[0]].names[f[1]], pk = peaks[f[0]]; if (nm === 'h') return Math.max(Math.abs(val(f)), 1e-3 * ymax); if (nm === 'x0') { const k = wi(f[0]); return k >= 0 ? Math.max(Math.abs(pk.p[k]), tiny) : span * 0.01; } if (/^w|^t$/.test(nm)) return Math.max(Math.abs(val(f)), Math.abs(pk.p[Math.max(0, wi(f[0]))]) * 1e-2, tiny); return Math.max(Math.abs(val(f)), 0.1); };
  for (const f of free) { const [lo, hi] = lim(f); set(f, Math.min(hi, Math.max(lo, val(f)))); }
  const affected = i => { const o = [i]; for (let k = 0; k < np; k++) if (linkOf[k] === i) o.push(k); return o; };
  const jac = () => {
    for (let c = 0; c < m; c++) {
      const f = free[c], v0 = val(f), [lo, hi] = lim(f), h = 1e-5 * scaleOf(f);
      let a = Math.min(hi, v0 + h), z = Math.max(lo, v0 - h); if (a === z) { for (let q = 0; q < n; q++) J[q * m + c] = 0; continue; }
      const who = f[0] < 0 ? null : (f[1] === wi(f[0]) ? affected(f[0]) : [f[0]]), inv = 1 / (a - z);
      for (let q = 0; q < n; q++) J[q * m + c] = 0;
      for (const [vv, sg] of [[a, 1], [z, -1]]) { set(f, vv);
        if (!who) { evalBase(tmp); for (let q = 0; q < n; q++) J[q * m + c] += sg * tmp[q]; }
        else { sync(); for (const i of who) { evalPeak(i, tmp); for (let q = 0; q < n; q++) J[q * m + c] += sg * tmp[q]; } } }
      set(f, v0); if (who) sync(); for (let q = 0; q < n; q++) { const d = J[q * m + c] * inv * w[q]; J[q * m + c] = Number.isFinite(d) ? d : 0; }
    }
  };
  let chi2 = all(), it = 0, lam = 1e-3, small = 0; const maxIt = opts.maxIter || 200;
  const A = new Float64Array(m * m), g = new Float64Array(m), D = new Float64Array(m), M = new Float64Array(m * m);
  const normal = () => { A.fill(0); g.fill(0); for (let q = 0; q < n; q++) for (let c = 0; c < m; c++) { const d = J[q * m + c]; if (!d) continue; g[c] += d * res[q]; for (let e = 0; e <= c; e++) A[c * m + e] += d * J[q * m + e]; } for (let c = 0; c < m; c++) for (let e = 0; e < c; e++) A[e * m + c] = A[c * m + e]; };
  if (!Number.isFinite(chi2)) return { ok: false, message: 'The starting values give no finite curve. Check your own equation and its values.', peaks, b, chi2 };
  while (m && it++ < maxIt) {
    jac(); normal(); let done = false, moved = false;
    for (let c = 0; c < m; c++) D[c] = Math.max(D[c] * 0.3, A[c * m + c], 1e-300);
    for (let tries = 0; tries < 14; tries++) {
      const old = free.map(val), act = free.map((f, c) => { const [lo, hi] = lim(f); return !((old[c] <= lo && g[c] < 0) || (old[c] >= hi && g[c] > 0)); });
      M.set(A); const r = g.slice(); for (let c = 0; c < m; c++) { if (!act[c]) { for (let e = 0; e < m; e++) M[c * m + e] = M[e * m + c] = 0; M[c * m + c] = 1; r[c] = 0; } else M[c * m + c] += lam * D[c]; }
      const st = solveSPD(M, r, m); if (!st) { lam = Math.max(lam * 8, 1e-8); continue; }
      let rel = 0;
      free.forEach((f, c) => { const [lo, hi] = lim(f), sc = scaleOf(f); let d = st[c]; const nm = f[0] < 0 ? '' : F[f[0]].names[f[1]]; if (nm === 'x0') d = Math.max(-0.7 * sc, Math.min(0.7 * sc, d)); else if (nm && nm !== 'h') d = Math.max(-0.6 * sc, Math.min(1.5 * sc, d)); set(f, Math.min(hi, Math.max(lo, old[c] + d))); rel = Math.max(rel, Math.abs(val(f) - old[c]) / sc); });
      const c2 = all();
      if (c2 <= chi2) { const drop = (chi2 - c2) / (chi2 || 1); chi2 = c2; lam = Math.max(lam / 6, 1e-12); moved = true; small = drop < 1e-10 || rel < 1e-9 ? small + 1 : 0; if (small >= 2 || chi2 === 0) done = true; break; }
      free.forEach((f, c) => set(f, old[c])); lam = Math.max(lam * 5, 1e-10); if (rel < 1e-10) { done = true; break; }
    }
    if (!moved) { all(); done = true; }
    if (done) break;
  }
  chi2 = all();
  if (opts.quick) return { ok: true, peaks, b, chi2, k: m, n };
  // errors
  jac(); normal(); const nu = n - m, red = nu > 0 ? chi2 / nu : NaN;
  const cov = new Float64Array(m * m).fill(NaN), dg = []; for (let c = 0; c < m; c++) dg.push(Math.sqrt(A[c * m + c]) || 0);
  const atEdge = free.map(f => { const [lo, hi] = lim(f), v = val(f); return v <= lo || v >= hi; });
  const keep = free.map((_, c) => c).filter(c => dg[c] > 0 && !atEdge[c]), kk = keep.length;
  if (kk && nu > 0) { const Q = new Float64Array(kk * kk); keep.forEach((c, i) => keep.forEach((e, j) => { Q[i * kk + j] = A[c * m + e] / (dg[c] * dg[e]); }));
    const solve = solveSPD(Q, null, kk); if (solve) for (let j = 0; j < kk; j++) { const u = new Float64Array(kk); u[j] = 1; const v = solve(u); for (let i = 0; i < kk; i++) cov[keep[i] * m + keep[j]] = v[i] / (dg[keep[i]] * dg[keep[j]]) * (s ? 1 : red); } }
  const errOf = c => { const v = Math.sqrt(cov[c * m + c]); return Number.isFinite(v) ? v : NaN; };
  const perr = peaks.map((pk, i) => pk.p.map((_, j) => { let c = free.findIndex(f => f[0] === i && f[1] === j); if (c < 0 && linkOf[i] >= 0 && j === wi(i)) c = free.findIndex(f => f[0] === linkOf[i] && f[1] === wi(linkOf[i])); return c < 0 ? 0 : errOf(c); }));
  // derived numbers with errors: true maximum position, full width, area
  const derived = peaks.map((pk, i) => measure(F[i].f, pk, x));
  const grad = (i, key) => { const G = new Float64Array(m); free.forEach((f, c) => { const own = f[0] === i || (f[0] >= 0 && linkOf[i] === f[0] && f[1] === wi(f[0])); if (!own || atEdge[c]) return; const v0 = val(f), h = 1e-4 * scaleOf(f), [lo, hi] = lim(f), a = Math.min(hi, v0 + h), z = Math.max(lo, v0 - h); set(f, a); sync(); const u = measure(F[i].f, peaks[i], x)[key]; set(f, z); sync(); const l = measure(F[i].f, peaks[i], x)[key]; set(f, v0); sync(); G[c] = (u - l) / (a - z); }); return G; };
  const spread = G => { let v = 0; for (let c = 0; c < m; c++) for (let e = 0; e < m; e++) if (G[c] && G[e]) v += G[c] * G[e] * cov[c * m + e]; return v >= 0 ? Math.sqrt(v) : NaN; };
  derived.forEach((d, i) => { d.areaG = grad(i, 'area'); d.areaErr = spread(d.areaG); d.fwhmErr = spread(grad(i, 'fwhm')); d.posErr = spread(grad(i, 'pos')); });
  let mean = 0; for (let q = 0; q < n; q++) mean += y[q] / n; let st = 0, sr = 0; for (let q = 0; q < n; q++) { st += (y[q] - mean) ** 2; sr += (res[q] / w[q]) ** 2; }
  const c = s ? chi2 : n * Math.log(chi2 / n);
  return { ok: true, peaks, b, chi2, k: m, n, nu, red, perr, derived, cov, free, atEdge: free.filter((_, i) => atEdge[i]), spread, r2: 1 - sr / st, rmse: Math.sqrt(sr / n), aicc: c + 2 * m + 2 * m * (m + 1) / Math.max(1, n - m - 1), bic: c + m * Math.log(n), iter: it, converged: it < maxIt,
    comp: comp.map(v => Array.from(v)), base: Array.from(bv), total: x.map((_, q) => bv[q] + comp.reduce((t, v) => t + v[q], 0)), resid: x.map((_, q) => res[q]), baseF: v => (bl.n ? bl.f(v, b) : 0), sigma: !!s };
}
/* Position of the extremum, full width at half height and area, measured on the
   curve itself, so they mean the same for every shape. Area is over the data range. */
function measure(f, pk, x) {
  const a = x[0], z = x[x.length - 1], nm = pk.shape === 'custom' ? pk.names : ['h', 'x0', 'w'], ic = nm.indexOf('x0'), iw = nm.indexOf('w'), p = pk.p;
  const c0 = ic >= 0 ? p[ic] : NaN, w0 = iw >= 0 ? Math.abs(p[iw]) : (z - a) / 50, g = t => { const v = f(t, p); return Number.isFinite(v) ? v : 0; };
  // composite Gauss-Legendre in pieces that shrink towards the centre
  const cut = new Set([a, z]), mid = Number.isFinite(c0) ? c0 : (a + z) / 2; for (const k of [0, 0.25, 0.5, 1, 1.5, 2.5, 4, 7, 12, 25, 60, 150]) for (const sg of [-1, 1]) { const t = mid + sg * k * w0; if (t > a && t < z) cut.add(t); }
  if (pk.shape === 'custom') for (let i = 1; i < 200; i++) cut.add(a + (z - a) * i / 200);
  const e = [...cut].sort((p, q) => p - q), X = [0.1488743389816312, 0.4333953941292472, 0.6794095682990244, 0.8650633666889845, 0.9739065285171717], W = [0.2955242247147529, 0.2692667193099963, 0.2190863625159820, 0.1494513491505806, 0.0666713443086881];
  let area = 0; for (let i = 1; i < e.length; i++) { const m = (e[i] + e[i - 1]) / 2, h = (e[i] - e[i - 1]) / 2; let s = 0; for (let k = 0; k < 5; k++) s += W[k] * (g(m + h * X[k]) + g(m - h * X[k])); area += s * h; }
  // extremum: scan, then golden section
  const lo = Number.isFinite(c0) ? c0 - 4 * w0 : a, hi = Number.isFinite(c0) ? c0 + 4 * w0 : z, N = 160; const sgn = Math.abs(p[Math.max(0, nm.indexOf('h'))]) > 0 && nm.includes('h') ? Math.sign(p[nm.indexOf('h')]) || 1 : 1;
  let bi = 0, bv = -Infinity; for (let i = 0; i <= N; i++) { const v = sgn * g(lo + (hi - lo) * i / N); if (v > bv) { bv = v; bi = i; } }
  let l = lo + (hi - lo) * Math.max(0, bi - 1) / N, r = lo + (hi - lo) * Math.min(N, bi + 1) / N; for (let i = 0; i < 60; i++) { const q = (r - l) * 0.381966, u = l + q, v = r - q; if (sgn * g(u) > sgn * g(v)) r = v; else l = u; }
  const pos = (l + r) / 2, top = g(pos), half = Math.abs(top) / 2;
  const edge = d => { let t = pos, st = w0 / 8, k = 0; while (sgn * g(t + d * st) > half && k++ < 400) { t += d * st; if (k % 20 === 0) st *= 2; } if (k >= 400) return NaN; let u = t, v = t + d * st; for (let i = 0; i < 50; i++) { const q = (u + v) / 2; if (sgn * g(q) > half) u = q; else v = q; } return (u + v) / 2; };
  return { pos, top, fwhm: top ? edge(1) - edge(-1) : NaN, area };
}

/* ---------------------------------------------------------------- finding peaks and choosing equations */
function guessBase(data, kind) {
  const { x, y } = data, n = x.length, bl = baseline(kind, x[0], x[n - 1]); if (!bl.n) return { kind, b: [] };
  let z = alsBaseline(y, Math.pow(n / 8, 4) * 0.5 + 10, 0.01, 15) || y;
  if (kind === 'exp') { const m = Math.min(...z), A = Math.max(z[0] - m, 1e-9), B = Math.max(z[n - 1] - m, A * 1e-3); return { kind, b: [m, Math.sqrt(A * B), Math.max(0.2, Math.min(4, Math.log(A / B) / 2))] }; }
  const K = bl.n, A = new Float64Array(K * K), g = new Float64Array(K), mid = (x[0] + x[n - 1]) / 2, half = (x[n - 1] - x[0]) / 2;
  for (let i = 0; i < n; i++) { const t = (x[i] - mid) / half, v = []; for (let k = 0; k < K; k++) v.push(t ** k); for (let a = 0; a < K; a++) { g[a] += v[a] * z[i]; for (let c = 0; c < K; c++) A[a * K + c] += v[a] * v[c]; } }
  const s = solveSPD(A, g, K); return { kind, b: s ? Array.from(s) : new Array(K).fill(0) };
}
function autoPeaks(data, base, max, shape) {
  const { x, y } = data, n = x.length, bl = baseline(base.kind, x[0], x[n - 1]), d = x.map((v, i) => y[i] - (bl.n ? bl.f(v, base.b) : 0));
  const dif = []; for (let i = 1; i < n; i++) dif.push(Math.abs(y[i] - y[i - 1])); dif.sort((p, q) => p - q); const noise = dif[dif.length >> 1] * 1.05 || 1e-12;
  const step = (x[n - 1] - x[0]) / (n - 1), P = []; let B = base, cur = d, best = null;
  for (let round = 0; round < max; round++) {
    // the scale and place where a bump explains the most of what is left
    let top = null; for (let wpts = 2; wpts < n / 3; wpts *= 1.5) { const h = Math.ceil(wpts * 1.5), stride = Math.max(1, Math.floor(wpts / 4)); const K = []; let kk = 0, mean = 0; for (let j = -h; j <= h; j++) { const v = Math.exp(-LN2 * 4 * (j / wpts) ** 2); K.push(v); mean += v; } mean /= K.length; for (let j = 0; j < K.length; j++) { K[j] -= mean; kk += K[j] ** 2; }
      for (let i = 0; i < n; i += stride) { let s = 0; for (let j = Math.max(-h, -i); j <= Math.min(h, n - 1 - i); j++) s += K[j + h] * cur[i + j]; const sc = s / Math.sqrt(kk); if (!top || sc > top.sc) top = { sc, i, w: wpts * step, h: s / kk }; } }
    if (!top || top.sc < 6 * noise) break;
    const cand = P.concat([newPeak('pvoigt', Math.max(top.h, noise), x[top.i], top.w)]); cand[cand.length - 1].id = cand.length;
    for (const q of cand) { q.lo[1] = x[0]; q.hi[1] = x[n - 1]; q.hi[2] = 0.7 * (x[n - 1] - x[0]); }
    const r = fitPeaks(data, cand, B, { quick: true, maxIter: 80 });
    const bic = data.s ? r.chi2 + r.k * Math.log(n) : n * Math.log(r.chi2 / n) + r.k * Math.log(n);
    if (!r.ok || r.peaks.some(q => q.p[1] <= x[0] || q.p[1] >= x[n - 1] || q.p[2] >= 0.69 * (x[n - 1] - x[0]) || q.p[2] < step || !(q.p[0] > 2 * noise)) && best !== null) break;
    if (best !== null && !(bic < best - 10)) break;
    best = bic; P.length = 0; r.peaks.forEach(q => P.push(q)); B = { kind: base.kind, b: r.b };
    const bb = baseline(B.kind, x[0], x[n - 1]); cur = x.map((v, i) => y[i] - (bb.n ? bb.f(v, B.b) : 0) - P.reduce((t, q) => t + SHAPES[q.shape].f(v, q.p), 0));
  }
  const ic = P.map(q => { const v = shape === 'pvoigt' ? q : changeShape(q, shape); v.lo[1] = -Infinity; v.hi[1] = v.hi[2] = Infinity; return v; }).sort((p, q) => p.p[1] - q.p[1]); return { peaks: ic, base: B };
}
/* Try the listed shapes on one peak at a time, refitting everything, and keep a
   change only when the Bayesian criterion improves by more than 6. */
async function suggestShapes(data, peaks, base, list, tick) {
  const n = data.x.length, score = r => (data.s ? r.chi2 : n * Math.log(r.chi2 / n)) + r.k * Math.log(n);
  let cur = fitPeaks(data, peaks, base, { quick: true }), P = cur.peaks, B = { kind: base.kind, b: cur.b, fix: base.fix }, best = score(cur); const log = [];
  for (let pass = 0; pass < 3; pass++) { let changed = false;
    const order = P.map((_, i) => i).sort((a, b) => Math.abs(P[b].p[0]) - Math.abs(P[a].p[0]));
    for (const i of order) { if (P[i].shape === 'custom') continue; let win = null; const row = {};
      for (const sh of list) { if (sh === P[i].shape) { row[sh] = best; continue; } if (sh === 'dho' && data.x[0] < 0) continue;
        const Q = clonePeaks(P); Q[i] = changeShape(Q[i], sh); const r = fitPeaks(data, Q, B, { quick: true, maxIter: 80 }), sc = score(r); row[sh] = sc; if (tick) await tick();
        const need = SHAPES[sh].extra.length > SHAPES[P[i].shape].extra.length ? 6 : 0.5; if (sc < best - need && (!win || sc < win.sc)) win = { sc, r }; }
      if (win) { best = win.sc; P = win.r.peaks; B = { kind: base.kind, b: win.r.b, fix: base.fix }; changed = true; } log[i] = row; }
    const at = P.map((_, i) => i).sort((a, b) => P[a].p[1] - P[b].p[1]);
    for (let a = 0; a + 1 < at.length; a++) { const i = at[a], j = at[a + 1]; if (P[i].shape === 'custom' || P[j].shape === 'custom') continue; let win = null;
      for (const s1 of new Set(['lorentz', 'gauss', P[i].shape])) for (const s2 of new Set(['lorentz', 'gauss', P[j].shape])) { if (s1 === P[i].shape && s2 === P[j].shape) continue;
        const Q = clonePeaks(P); Q[i] = changeShape(Q[i], s1); Q[j] = changeShape(Q[j], s2); const r = fitPeaks(data, Q, B, { quick: true, maxIter: 80 }), sc = score(r); if (tick) await tick(); if (sc < best - 0.5 && (!win || sc < win.sc)) win = { sc, r }; }
      if (win) { best = win.sc; P = win.r.peaks; B = { kind: base.kind, b: win.r.b, fix: base.fix }; changed = true; } }
    if (!changed) break; }
  // drop any extra parameter that is not worth its place
  for (let i = 0; i < P.length; i++) { if (P[i].shape === 'custom' || !SHAPES[P[i].shape].extra.length) continue; for (const sh of ['lorentz', 'gauss']) { const Q = clonePeaks(P); Q[i] = changeShape(Q[i], sh); const r = fitPeaks(data, Q, B, { quick: true, maxIter: 80 }), sc = score(r); if (sc < best + 6) { best = sc; P = r.peaks; B = { kind: base.kind, b: r.b, fix: base.fix }; break; } } }
  return { peaks: P, base: B, log };
}

/* ---------------------------------------------------------------- interface */
const $ = id => document.getElementById(id), P = { data: null, raw: null, peaks: [], base: { kind: 'linear', b: [0, 0], fix: false }, fit: null, busy: false, add: false, undo: [], nextId: 1, ref: 0, name: '' };
const el = (tag, at, ...kids) => { const e = document.createElement(tag); for (const k in at || {}) { if (k === 'class') e.className = at[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), at[k]); else if (at[k] === true) e.setAttribute(k, ''); else if (at[k] !== false && at[k] !== null && at[k] !== undefined) e.setAttribute(k, at[k]); } kids.flat().forEach(c => e.append(c)); return e; };
const css = v => getComputedStyle($('pk')).getPropertyValue(v).trim();
const colour = pk => (pk.id <= 8 ? css('--s' + pk.id) : css('--ink-3'));
const g4 = v => (Number.isFinite(v) ? (v !== 0 && (Math.abs(v) < 1e-3 || Math.abs(v) >= 1e6) ? v.toExponential(3) : String(+v.toPrecision(5))) : '–');
function pair(v, e) { // value and error, error to two figures
  if (!(e > 0) || !Number.isFinite(e)) return [g4(v), '']; const ex = Math.floor(Math.log10(+e.toPrecision(2))), d = 1 - ex; if (d > 9 || Math.abs(v) >= 1e7) return [v.toExponential(3), e.toExponential(1)];
  const f = z => (d >= 0 ? z.toFixed(d) : String(Math.round(z / 10 ** -d) * 10 ** -d)); return [f(v), f(e)]; }
const pmText = (v, e) => { const [a, b] = pair(v, e); return b ? a + ' ± ' + b : a; };
function say(t, bad) { const m = $('pk-msg'); m.textContent = t || ''; m.className = 'pk-msg' + (bad ? ' bad' : ''); }

/* ---- data */
function parse(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean); let comma = false;
  if (/[;\t]/.test(text) && lines.filter(l => /^-?\d+,\d+\s*[;\t]/.test(l)).length > lines.length / 3) comma = true;
  const rows = []; let head = null;
  for (const l of lines) { const c = l.split(comma ? /[;\t]+|\s{1,}/ : /[,;\t]+|\s+/).filter(s => s !== ''); const v = c.map(s => Number(comma ? s.replace(',', '.') : s)); if (v.length >= 2 && Number.isFinite(v[0]) && Number.isFinite(v[1])) rows.push(v); else if (!rows.length && !/^[#%]/.test(l)) head = l.split(/[,;\t]+/).map(s => s.trim()); }
  return { rows, head };
}
function load(text, name) {
  const { rows, head } = parse(text); if (rows.length < 8) { say('I need at least 8 rows with x and y.', true); return false; }
  const m = new Map(); rows.sort((a, b) => a[0] - b[0]); rows.forEach(r => { if (!m.has(r[0])) m.set(r[0], r); });
  P.raw = [...m.values()]; P.name = name || 'pasted data'; if (head && head.length >= 2) { $('pk-xl').value = head[0]; $('pk-yl').value = head[1]; }
  const three = P.raw.every(r => r[2] > 0); $('pk-sig').disabled = !three; $('pk-sig').checked = three && !!head && /sig|err|unc|^d/i.test(head[2] || '');
  $('pk-x0').value = ''; $('pk-x1').value = ''; P.peaks = []; P.nextId = 1; P.undo = []; useRange(); return true;
}
function useRange() {
  if (!P.raw) return; const a = $('pk-x0').value === '' ? -Infinity : +$('pk-x0').value, b = $('pk-x1').value === '' ? Infinity : +$('pk-x1').value;
  const R = P.raw.filter(r => r[0] >= Math.min(a, b) && r[0] <= Math.max(a, b)); if (R.length < 8) { say('Fewer than 8 points in this range.', true); return; }
  P.data = { x: R.map(r => r[0]), y: R.map(r => r[1]), s: $('pk-sig').checked ? R.map(r => r[2]) : null }; P.fit = null; setBase(P.base.kind);
}
function setBase(kind) { P.base = P.data ? guessBase(P.data, kind) : { kind, b: [] }; P.base.fix = false; $('pk-base').value = kind; P.fit = null; draw(); list(); }
const snap = () => { P.undo.push({ peaks: clonePeaks(P.peaks), base: { ...P.base, b: P.base.b.slice() }, nextId: P.nextId }); if (P.undo.length > 40) P.undo.shift(); };
function nextId() { for (let i = 1; ; i++) if (!P.peaks.some(p => p.id === i)) return i; }
const order = () => { const old = P.peaks.slice(), at = p => { const i = shapeOf(p).names.indexOf('x0'); return i < 0 ? Infinity : p.p[i]; }; P.peaks.sort((a, b) => at(a) - at(b)); P.peaks.forEach(p => { if (p.link !== null && p.link !== undefined) p.link = P.peaks.indexOf(old[p.link]); if (p.link < 0) p.link = null; }); };

/* ---- actions */
const pause = () => new Promise(r => setTimeout(r, 0));
async function work(label, job) { if (P.busy || !P.data) return; P.busy = true; $('pk').classList.add('busy'); say(label); await pause(); await pause(); try { await job(); } catch (e) { say(e.message, true); } P.busy = false; $('pk').classList.remove('busy'); }
function fitNow() {
  if (!P.peaks.length) { say('Add a peak first: press “Find peaks”, or “Add a peak” and click on the plot.', true); return; }
  const free = P.peaks.reduce((t, p) => t + p.p.length, 0) + BASES[P.base.kind]; if (free >= P.data.x.length) { say('More parameters than points. Remove a peak or widen the range.', true); return; }
  const r = fitPeaks(P.data, P.peaks, P.base); if (!r.ok) { say(r.message, true); return; }
  P.peaks = r.peaks; P.base.b = r.b; P.fit = r; list(); draw(); results();
  const edge = r.atEdge.filter(f => f[0] >= 0).map(f => 'peak ' + (f[0] + 1) + ' ' + shapeOf(P.peaks[f[0]]).names[f[1]]);
  const noErr = r.perr.some((e, i) => e.some((v, j) => !Number.isFinite(v)));
  say((r.converged ? 'Fitted.' : 'Stopped after 200 steps; press Fit again to continue.') + (edge.length ? ' At a limit, so no error is given: ' + edge.join(', ') + '.' : noErr ? ' Some parameters are not determined separately by these data.' : ''), !r.converged);
}
const doFit = () => work('Fitting…', () => { snap(); fitNow(); });
const doFind = () => work('Looking for peaks…', async () => { snap(); const n = Math.max(1, Math.min(20, +$('pk-max').value || 6)); const r = autoPeaks(P.data, guessBase(P.data, P.base.kind), n, $('pk-shape').value); if (!r.peaks.length) { say('No peak stands out from the noise. Add one by hand.', true); return; } P.peaks = r.peaks; P.peaks.forEach((p, i) => { p.id = i + 1; }); P.base = Object.assign({ fix: false }, r.base); fitNow(); if (P.fit) P.ref = P.fit.derived.reduce((b, d, i, A) => (d.area > A[b].area ? i : b), 0); results(); if (P.fit) say('Found ' + r.peaks.length + (r.peaks.length === 1 ? ' peak' : ' peaks') + '. Now choose an equation for each one, then press Fit.'); });
const doSuggest = () => work('Trying equations for each peak…', async () => {
  if (!P.peaks.length) { say('Find or add the peaks first.', true); return; } snap(); const before = P.peaks.map(p => p.shape); let k = 0;
  const r = await suggestShapes(P.data, P.peaks, P.base, /eV/.test($('pk-xl').value) ? ['lorentz', 'gauss', 'pvoigt', 'doniach', 'agauss'] : ['lorentz', 'gauss', 'pvoigt', 'bwf', 'alorentz', 'agauss'], async () => { if (++k % 3 === 0) { say('Trying equations for each peak… ' + k); await pause(); } });
  P.peaks = r.peaks; P.base.b = r.base.b; fitNow(); const ch = P.peaks.map((p, i) => (p.shape !== before[i] ? 'peak ' + (i + 1) + ' → ' + SHAPES[p.shape].label : null)).filter(Boolean);
  if (P.fit) say((ch.length ? 'Changed: ' + ch.join(', ') + '.' : 'Your equations are already the best of those tried.') + ' This goes by the data alone; the physics is your decision.'); });
function edited() { P.fit = null; draw(); results(); }

/* ---- list of peaks */
function list() {
  const box = $('pk-list'); box.textContent = ''; $('pk-undo').disabled = !P.undo.length;
  if (!P.peaks.length) { box.append(el('p', { class: 'pk-empty' }, P.data ? 'No peaks yet. Press “Find peaks”, or “Add a peak” and click on the plot.' : 'Load some data first, or choose an example.')); return; }
  P.peaks.forEach((pk, i) => {
    const nm = shapeOf(pk).names, sel = el('select', { 'aria-label': 'Equation for peak ' + (i + 1), onchange: e => { snap(); const v = e.target.value; if (v === 'custom') { const s = SHAPES[pk.shape]; const start = pk.shape === 'custom' ? pk.expr : s && !/convolved|width|with/.test(s.eq) ? s.eq.split(',')[0].replace(/\bu\b/g, '(2*(x-x0)/w)').replace('h*(1 + (2*(x-x0)/w)*k)', 'h*(1 + (2*(x-x0)/w)*k)') : 'h*exp(-ln2*(2*(x-x0)/w)^2)'; try { setCustom(pk, start); } catch (x) { setCustom(pk, 'h*exp(-ln2*(2*(x-x0)/w)^2)'); } } else P.peaks[i] = changeShape(pk, v); edited(); list(); } },
      SHAPE_KEYS.map(k => el('option', { value: k, selected: k === pk.shape }, SHAPES[k].label)), el('option', { value: 'custom', selected: pk.shape === 'custom' }, 'My own equation…'));
    const card = el('div', { class: 'pk-peak' });
    card.append(el('div', { class: 'pk-head' }, el('span', { class: 'pk-dot', style: 'background:' + colour(pk) }), el('b', {}, 'Peak ' + (i + 1)), sel, el('button', { type: 'button', class: 'pk-x', 'aria-label': 'Remove peak ' + (i + 1), title: 'Remove this peak', onclick: () => { snap(); P.peaks.forEach(q => { if (q.link === i) q.link = null; else if (q.link > i) q.link--; }); P.peaks.splice(i, 1); edited(); list(); } }, '×')));
    if (pk.shape === 'custom') {
      const inp = el('input', { type: 'text', class: 'pk-eq', value: pk.expr, spellcheck: 'false', 'aria-label': 'Your equation for peak ' + (i + 1) }), er = el('p', { class: 'pk-err' });
      inp.addEventListener('change', () => { try { const q = clonePeaks([pk])[0]; setCustom(q, inp.value); snap(); P.peaks[i] = q; edited(); list(); } catch (e) { er.textContent = e.message; } });
      card.append(inp, er, el('p', { class: 'pk-use' }, 'Use x, and h, x0, w for height, centre and width. Any other name becomes a free parameter.'));
    } else card.append(el('p', { class: 'pk-use' }, el('code', {}, SHAPES[pk.shape].eq), el('br'), SHAPES[pk.shape].use));
    const t = el('div', { class: 'pk-params' }, el('span'), el('span', {}, 'value'), el('span', {}, 'error'), el('span', {}, 'hold'), el('span', {}, 'min'), el('span', {}, 'max'));
    nm.forEach((n, j) => {
      const tied = n === 'w' && pk.link !== null && pk.link !== undefined, num = (v, set, lab) => el('input', { type: 'text', inputmode: 'decimal', value: Number.isFinite(v) ? g4(v) : '', disabled: tied, 'aria-label': lab + ' of ' + n + ', peak ' + (i + 1), onchange: e => { const q = e.target.value.trim().replace(',', '.'); const z = q === '' ? null : Number(q); if (q !== '' && !Number.isFinite(z)) { e.target.value = ''; return; } snap(); set(z); edited(); $('pk-undo').disabled = false; } });
      const err = P.fit ? P.fit.perr[i][j] : null;
      t.append(el('span', { class: 'pk-n' }, n), num(pk.p[j], z => { if (z !== null) pk.p[j] = z; }, 'Value'), el('span', { class: 'pk-e' }, err === null ? '' : pk.fix[j] ? 'held' : Number.isFinite(err) ? '± ' + (pair(pk.p[j], err)[1] || '0') : '–'),
        el('input', { type: 'checkbox', checked: pk.fix[j], disabled: tied, 'aria-label': 'Hold ' + n + ' of peak ' + (i + 1), onchange: e => { snap(); pk.fix[j] = e.target.checked; edited(); } }),
        num(pk.lo[j], z => { pk.lo[j] = z === null ? -Infinity : z; }, 'Minimum'), num(pk.hi[j], z => { pk.hi[j] = z === null ? Infinity : z; }, 'Maximum'));
    });
    card.append(t);
    if (P.peaks.length > 1 && nm.includes('w')) card.append(el('label', { class: 'pk-link' }, 'Width ', el('select', { onchange: e => { snap(); pk.link = e.target.value === '' ? null : +e.target.value; edited(); list(); } }, el('option', { value: '' }, 'free'), P.peaks.map((q, k) => (k !== i && shapeOf(q).names.includes('w') && q.link !== i ? el('option', { value: k, selected: pk.link === k }, 'same as peak ' + (k + 1)) : '')))));
    box.append(card);
  });
}

/* ---- results */
function results() {
  const r = P.fit, box = $('pk-res'); box.textContent = ''; ['pk-csv', 'pk-par', 'pk-tex'].forEach(k => { $(k).disabled = !r; }); $('pk-png').disabled = !P.data;
  if (!r) { box.append(el('p', { class: 'pk-empty' }, P.peaks.length ? 'Dashed curves show the current values. Press Fit.' : 'The numbers appear here after a fit.')); return; }
  const st = [r.sigma ? ['χ²/ν', g4(r.red)] : null, ['points', r.n], ['free parameters', r.k], ['R²', r.r2.toFixed(5)], ['RMSE', g4(r.rmse)], ['AICc', r.aicc.toFixed(1)], ['BIC', r.bic.toFixed(1)]].filter(Boolean);
  box.append(el('div', { class: 'pk-stats' }, st.map(([a, b]) => el('div', {}, el('b', {}, String(b)), el('span', {}, a)))));
  if (P.ref >= P.peaks.length) P.ref = 0; const A = r.derived[P.ref];
  const T = el('table', { class: 'data' }, el('thead', {}, el('tr', {}, ['Peak', 'Equation', 'Position', 'Full width', 'Height', 'Area', 'Area ratio'].map((h, i) => el('th', { class: i > 1 ? 'n' : '' }, h)))));
  const tb = el('tbody'); P.peaks.forEach((p, i) => { const d = r.derived[i], G = d.areaG.map((v, c) => v / A.area - d.area * A.areaG[c] / A.area ** 2), ih = shapeOf(p).names.indexOf('h');
    const he = ih >= 0 && ['bwf', 'emg', 'doniach'].indexOf(p.shape) < 0 ? r.perr[i][ih] : ih >= 0 ? r.perr[i][ih] * Math.abs(d.top / p.p[ih]) : NaN;
    tb.append(el('tr', {}, el('td', {}, el('span', { class: 'pk-dot', style: 'background:' + colour(p) }), String(i + 1)), el('td', {}, p.shape === 'custom' ? 'own equation' : SHAPES[p.shape].label), el('td', { class: 'n' }, pmText(d.pos, d.posErr)), el('td', { class: 'n' }, pmText(d.fwhm, d.fwhmErr)), el('td', { class: 'n' }, pmText(d.top, he)), el('td', { class: 'n' }, pmText(d.area, d.areaErr)), el('td', { class: 'n' }, i === P.ref ? '1' : pmText(d.area / A.area, r.spread(G))))); });
  T.append(tb); box.append(el('div', { class: 'tbl-wrap' }, T));
  if (P.peaks.length > 1) box.append(el('label', { class: 'pk-link' }, 'Area ratio relative to ', el('select', { onchange: e => { P.ref = +e.target.value; results(); } }, P.peaks.map((_, i) => el('option', { value: i, selected: i === P.ref }, 'peak ' + (i + 1))))));
  box.append(el('p', { class: 'pk-use' }, 'Position, width and height are read from the fitted curve, so they mean the same for every equation. Area is counted inside the fitted x range. ' + (r.sigma ? 'Errors use your σ column.' : 'No errors on y were given, so the errors here come from the scatter about the fit.')));
}

/* ---- plot */
const V = { L: 64, R: 14, T: 14, gap: 18, res: 84, B: 46 };
function ticks(a, b, n) { const s = (b - a) / n, m = 10 ** Math.floor(Math.log10(s)), q = s / m, st = (q < 1.5 ? 1 : q < 3.5 ? 2 : q < 7.5 ? 5 : 10) * m, o = []; for (let v = Math.ceil(a / st) * st; v <= b + st * 1e-9; v += st) o.push(Math.abs(v) < st * 1e-9 ? 0 : v); return { o, st }; }
const tk = (v, st) => (Math.abs(v) >= 1e6 || (v !== 0 && Math.abs(st) < 1e-4) ? v.toExponential(1) : v.toFixed(Math.max(0, Math.min(8, -Math.floor(Math.log10(st) + 1e-9)))));
function draw(target, scale) {
  const cv = target || $('pk-cv'), W = Math.max(280, $('pk-plot').clientWidth), H = Math.max(380, Math.min(560, W * 0.62)), k = scale || window.devicePixelRatio || 1; cv.width = W * k; cv.height = H * k; if (!target) cv.style.height = H + 'px';
  const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = css('--paper'); c.fillRect(0, 0, W, H); const D = P.data; if (!D) { c.fillStyle = css('--ink-3'); c.font = '15px ' + css('--sans'); c.textAlign = 'center'; c.fillText('Paste a spectrum or choose an example', W / 2, H / 2); return; }
  const n = D.x.length, x0 = D.x[0], x1 = D.x[n - 1], bl = baseline(P.base.kind, x0, x1), B = v => (bl.n ? bl.f(v, P.base.b) : 0), S = P.peaks.map(shapeOf), hasFit = P.peaks.length > 0;
  let lo = Math.min(...D.y), hi = Math.max(...D.y); P.peaks.forEach((p, i) => { const q = S[i].names.indexOf('x0'), v = S[i].f(q >= 0 ? p.p[q] : (x0 + x1) / 2, p.p) + B(p.p[Math.max(0, q)]); if (Number.isFinite(v)) { hi = Math.max(hi, Math.min(v, hi + 0.5 * (hi - lo))); lo = Math.min(lo, Math.max(v, lo - 0.5 * (hi - lo))); } }); const pad = (hi - lo) * 0.07 || 1; lo -= pad; hi += pad * 1.6;
  const pB = H - V.B - V.res - V.gap, X = v => V.L + (v - x0) / (x1 - x0) * (W - V.L - V.R), Y = v => pB - (v - lo) / (hi - lo) * (pB - V.T); Object.assign(V, { W, H, pB, x0, x1, lo, hi, X, Y, inv: px => x0 + (px - V.L) / (W - V.L - V.R) * (x1 - x0), invY: py => lo + (pB - py) / (pB - V.T) * (hi - lo) });
  c.font = '12px ' + css('--mono'); c.lineWidth = 1; const tx = ticks(x0, x1, W < 520 ? 4 : 8), ty = ticks(lo, hi, 5);
  c.strokeStyle = css('--grid'); c.fillStyle = css('--ink-2'); c.textAlign = 'center'; for (const v of tx.o) { c.beginPath(); c.moveTo(X(v), V.T); c.lineTo(X(v), pB); c.moveTo(X(v), pB + V.gap); c.lineTo(X(v), H - V.B); c.stroke(); c.fillText(tk(v, tx.st), X(v), H - V.B + 16); }
  c.textAlign = 'right'; for (const v of ty.o) { c.beginPath(); c.moveTo(V.L, Y(v)); c.lineTo(W - V.R, Y(v)); c.stroke(); c.fillText(tk(v, ty.st), V.L - 7, Y(v) + 4); }
  c.fillStyle = css('--ink'); c.textAlign = 'center'; c.font = '13px ' + css('--sans'); c.fillText($('pk-xl').value, (V.L + W - V.R) / 2, H - 10); c.save(); c.translate(13, (V.T + pB) / 2); c.rotate(-Math.PI / 2); c.fillText($('pk-yl').value, 0, 0); c.restore();
  c.save(); c.beginPath(); c.rect(V.L, V.T, W - V.L - V.R, pB - V.T); c.clip();
  const N = Math.min(3000, Math.max(600, Math.round((W - V.L - V.R) * 2))), xs = []; for (let i = 0; i <= N; i++) xs.push(x0 + (x1 - x0) * i / N); P.peaks.forEach((p, i) => { const q = S[i].names.indexOf('x0'), w = S[i].names.indexOf('w'); if (q >= 0 && w >= 0) for (let j = -12; j <= 12; j++) { const v = p.p[q] + j * Math.abs(p.p[w]) / 12; if (v > x0 && v < x1) xs.push(v); } }); xs.sort((a, b) => a - b);
  const bY = xs.map(B), cY = S.map((s, i) => xs.map(v => { const q = s.f(v, P.peaks[i].p); return Number.isFinite(q) ? q : 0; }));
  P.peaks.forEach((p, i) => { c.beginPath(); xs.forEach((v, q) => c.lineTo(X(v), Y(bY[q] + cY[i][q]))); for (let q = xs.length - 1; q >= 0; q--) c.lineTo(X(xs[q]), Y(bY[q])); c.closePath(); c.fillStyle = colour(p); c.globalAlpha = 0.16; c.fill(); c.globalAlpha = 1; c.strokeStyle = colour(p); c.lineWidth = 1.6; c.beginPath(); xs.forEach((v, q) => c.lineTo(X(v), Y(bY[q] + cY[i][q]))); c.stroke(); });
  if (bl.n) { c.strokeStyle = css('--ink-3'); c.setLineDash([5, 4]); c.lineWidth = 1.4; c.beginPath(); xs.forEach((v, q) => c.lineTo(X(v), Y(bY[q]))); c.stroke(); c.setLineDash([]); }
  c.fillStyle = css('--ink-2'); const rr = n > 1200 ? 1.2 : n > 400 ? 1.7 : 2.4; if (D.s && n <= 400) { c.strokeStyle = css('--ink-3'); c.lineWidth = 1; for (let i = 0; i < n; i++) { c.beginPath(); c.moveTo(X(D.x[i]), Y(D.y[i] - D.s[i])); c.lineTo(X(D.x[i]), Y(D.y[i] + D.s[i])); c.stroke(); } } for (let i = 0; i < n; i++) { c.beginPath(); c.arc(X(D.x[i]), Y(D.y[i]), rr, 0, 7); c.fill(); }
  if (hasFit) { c.strokeStyle = css('--ink'); c.lineWidth = 2; if (!P.fit) c.setLineDash([7, 4]); c.beginPath(); xs.forEach((v, q) => { let t = bY[q]; for (const k2 of cY) t += k2[q]; c.lineTo(X(v), Y(t)); }); c.stroke(); c.setLineDash([]); }
  c.restore(); V.handles = [];
  P.peaks.forEach((p, i) => { const q = S[i].names.indexOf('x0'); if (q < 0) return; const v = p.p[q]; if (v < x0 || v > x1) return; const hx = X(v), hy = Math.max(V.T + 11, Math.min(pB - 8, Y(B(v) + S[i].f(v, p.p)))); V.handles.push({ i, x: hx, y: hy }); if (target && !P.labels) { /* numbers stay in the figure */ } c.beginPath(); c.arc(hx, hy, 9.5, 0, 7); c.fillStyle = css('--paper'); c.fill(); c.lineWidth = 2; c.strokeStyle = colour(p); c.stroke(); c.fillStyle = css('--ink'); c.font = '600 11px ' + css('--sans'); c.textAlign = 'center'; c.fillText(String(i + 1), hx, hy + 4); });
  // residuals
  const rT = pB + V.gap, rB = H - V.B, R = D.x.map((v, i) => { let t = B(v); S.forEach((s, j) => { t += s.f(v, P.peaks[j].p); }); return (D.y[i] - t) / (D.s ? D.s[i] : 1); }), so = R.map(Math.abs).sort((a, b) => a - b), rm = (so[Math.floor(0.995 * (n - 1))] || 1) * 1.15; V.R0 = R;
  c.strokeStyle = css('--rule'); c.lineWidth = 1; c.strokeRect(V.L, V.T, W - V.L - V.R, pB - V.T); c.strokeRect(V.L, rT, W - V.L - V.R, rB - rT);
  if (hasFit) { const Q = v => (rT + rB) / 2 - Math.max(-1, Math.min(1, v / rm)) * (rB - rT) / 2 * 0.92; c.strokeStyle = css('--ink-3'); c.beginPath(); c.moveTo(V.L, Q(0)); c.lineTo(W - V.R, Q(0)); c.stroke(); c.fillStyle = css('--ink-2'); R.forEach((v, i) => { c.beginPath(); c.arc(X(D.x[i]), Q(v), Math.min(rr, 1.8), 0, 7); c.fill(); }); c.font = '11px ' + css('--mono'); c.textAlign = 'right'; const u = +rm.toPrecision(1); if (u < rm) { c.fillText(g4(u), V.L - 7, Q(u) + 4); c.fillText(g4(-u), V.L - 7, Q(-u) + 4); } c.textAlign = 'left'; c.fillStyle = css('--ink-3'); c.fillText(D.s ? 'residual / σ' : 'residual', V.L + 7, rT + 14); }
  else { c.fillStyle = css('--ink-3'); c.textAlign = 'center'; c.font = '12px ' + css('--sans'); c.fillText('residuals appear here', (V.L + W - V.R) / 2, (rT + rB) / 2 + 4); }
}
function pointer() {
  const cv = $('pk-cv'), tip = $('pk-tip'); let drag = null; const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * V.W / r.width, (e.clientY - r.top) * V.H / r.height]; };
  cv.addEventListener('pointerdown', e => { if (!P.data || P.busy) return; const [x, y] = at(e), h = (V.handles || []).find(q => Math.hypot(q.x - x, q.y - y) < 14);
    if (P.add && x > V.L && x < V.W - V.R && y < V.pB) { snap(); const v = V.inv(x), bl = baseline(P.base.kind, V.x0, V.x1), b = bl.n ? bl.f(v, P.base.b) : 0, pk = newPeak($('pk-shape').value, V.invY(y) - b, v, (V.x1 - V.x0) / 30); pk.id = nextId(); P.peaks.push(pk); order(); addMode(false); edited(); list(); return; }
    if (h) { snap(); drag = P.peaks[h.i]; cv.setPointerCapture(e.pointerId); e.preventDefault(); } });
  cv.addEventListener('pointermove', e => { if (!P.data || !V.inv) return; const [x, y] = at(e);
    if (drag) { const nm = shapeOf(drag).names, v = Math.max(V.x0, Math.min(V.x1, V.inv(x))), bl = baseline(P.base.kind, V.x0, V.x1); if (!drag.fix[nm.indexOf('x0')]) drag.p[nm.indexOf('x0')] = v; const ih = nm.indexOf('h'); if (ih >= 0 && !drag.fix[ih]) { const g = Math.max(V.lo, Math.min(V.hi, V.invY(y))) - (bl.n ? bl.f(v, P.base.b) : 0); if (Number.isFinite(g) && g !== 0) drag.p[ih] = g; } P.fit = null; draw(); tip.hidden = true; return; }
    const near = (V.handles || []).some(q => Math.hypot(q.x - x, q.y - y) < 14); cv.style.cursor = P.add ? 'crosshair' : near ? 'grab' : 'default';
    if (x < V.L || x > V.W - V.R || y > V.H - V.B) { tip.hidden = true; return; } const v = V.inv(x), X = P.data.x; let lo = 0, hi = X.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (X[m] < v) lo = m; else hi = m; } const i = v - X[lo] < X[hi] - v ? lo : hi;
    tip.textContent = 'x ' + g4(X[i]) + '   y ' + g4(P.data.y[i]) + (P.peaks.length ? '   residual ' + g4(V.R0[i]) : ''); tip.hidden = false; const r = cv.getBoundingClientRect(), px = V.X(X[i]) * r.width / V.W; tip.style.left = Math.min(r.width - tip.offsetWidth - 6, Math.max(4, px + 10)) + 'px'; tip.style.top = Math.max(2, y * r.height / V.H - 34) + 'px'; });
  const up = () => { if (drag) { drag = null; order(); edited(); list(); } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { tip.hidden = true; });
}
function addMode(on) { P.add = on; $('pk-add').setAttribute('aria-pressed', on); if (on) say('Click on the plot at the top of the new peak.'); else say(''); }

/* ---- export */
function save(name, text, type) { const a = el('a', { href: URL.createObjectURL(text instanceof Blob ? text : new Blob([text], { type: type || 'text/csv' })), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
const q = s => (/[",\n]/.test(s) ? '"' + String(s).replace(/"/g, '""') + '"' : s);
function curvesCsv() { const r = P.fit, D = P.data; return [['x', 'y'].concat(D.s ? ['sigma'] : [], ['fit', 'residual', 'baseline'], P.peaks.map((p, i) => 'peak_' + (i + 1) + '_' + p.shape)).join(',')].concat(D.x.map((v, i) => [v, D.y[i]].concat(D.s ? [D.s[i]] : [], [r.total[i], D.y[i] - r.total[i], r.base[i]], r.comp.map(c => c[i])).map(z => +z.toPrecision(10)).join(','))).join('\n') + '\n'; }
function paramsCsv() { const r = P.fit, o = [['peak', 'equation', 'parameter', 'value', 'error']]; P.peaks.forEach((p, i) => { const e = p.shape === 'custom' ? p.expr : SHAPES[p.shape].label, d = r.derived[i], ev = v => (Number.isFinite(v) ? +v.toPrecision(4) : ''); shapeOf(p).names.forEach((n, j) => o.push([i + 1, e, n, +p.p[j].toPrecision(9), p.fix[j] ? 'held' : ev(r.perr[i][j])])); o.push([i + 1, e, 'position of maximum', +d.pos.toPrecision(9), ev(d.posErr)], [i + 1, e, 'full width at half maximum', +d.fwhm.toPrecision(9), ev(d.fwhmErr)], [i + 1, e, 'area in range', +d.area.toPrecision(9), ev(d.areaErr)]); }); r.b.forEach((v, j) => o.push(['baseline', BASE_LABEL[P.base.kind], 'b' + j, +v.toPrecision(9), (() => { const c = r.free.findIndex(f => f[0] < 0 && f[1] === j); return c < 0 ? '' : +Math.sqrt(r.cov[c * r.k + c]).toPrecision(4); })()])); o.push(['fit', '', 'chi2/nu', +r.red.toPrecision(6), ''], ['fit', '', 'R2', +r.r2.toPrecision(8), '']); return o.map(a => a.map(q).join(',')).join('\n') + '\n'; }
function tex() { const r = P.fit, m = (v, e) => { const [a, b] = pair(v, e); return '$' + (b ? a + ' \\pm ' + b : a).replace(/e([+-]?)(\d+)/g, (_, s, d) => '\\times10^{' + (s === '-' ? '-' : '') + d + '}') + '$'; }; return ['\\begin{tabular}{clccc}', '\\hline', 'Peak & Equation & Position & FWHM & Area \\\\', '\\hline'].concat(P.peaks.map((p, i) => { const d = r.derived[i]; return [i + 1, p.shape === 'custom' ? 'own' : SHAPES[p.shape].label, m(d.pos, d.posErr), m(d.fwhm, d.fwhmErr), m(d.area, d.areaErr)].join(' & ') + ' \\\\'; }), ['\\hline', '\\end{tabular}', '']).join('\n'); }

/* ---- examples: simulated, with the shapes named so the answer can be checked */
const EX = {
  carbon: { x: [900, 1900, 1000], xl: 'Raman shift (cm⁻¹)', yl: 'Intensity (counts)', noise: 7, base: v => 120 + 0.05 * (v - 900), p: [['gauss', 90, 1200, 150], ['lorentz', 620, 1348, 96], ['gauss', 150, 1510, 130], ['bwf', 560, 1588, 58, -0.14], ['lorentz', 170, 1617, 24]] },
  silicon: { x: [380, 600, 900], xl: 'Raman shift (cm⁻¹)', yl: 'Intensity (counts)', noise: 9, base: v => 60, p: [['gauss', 420, 480, 62], ['gauss', 190, 510, 14], ['lorentz', 900, 519.6, 6.5]] },
  tube: { x: [1450, 1700, 700], xl: 'Raman shift (cm⁻¹)', yl: 'Intensity (counts)', noise: 6, base: v => 40, p: [['bwf', 420, 1546, 46, -0.28], ['lorentz', 700, 1589, 13]] },
  xps: { x: [280, 296, 640], xl: 'Binding energy (eV)', yl: 'Counts', noise: 14, base: v => 300 + 12 * (v - 280), p: [['doniach', 2100, 284.4, 0.75, -0.12], ['gauss', 520, 286.1, 1.3], ['gauss', 260, 288.7, 1.4]] }
};
function example(k) { const e = EX[k], n = e.x[2], X = [], Y = []; let s = 20261231 + k.length; const u = () => { s = (s * 1664525 + 1013904223) % 4294967296; return (s + 0.5) / 4294967296; }; const pk = e.p.map(a => { const z = newPeak(a[0], a[1], a[2], a[3]); if (a.length > 4) z.p[3] = a[4]; return z; }); for (let i = 0; i < n; i++) { const v = e.x[0] + (e.x[1] - e.x[0]) * i / (n - 1); X.push(v); Y.push(e.base(v) + pk.reduce((t, z) => t + SHAPES[z.shape].f(v, z.p), 0) + e.noise * Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u())); }
  $('pk-text').value = X.map((v, i) => v.toFixed(3) + '\t' + Y[i].toFixed(2)).join('\n'); if (load($('pk-text').value, k + ' (simulated example)')) { $('pk-xl').value = e.xl; $('pk-yl').value = e.yl; P.peaks = pk.map((z, i) => { const c = newPeak('lorentz', z.p[0] * 0.8, z.p[1] + z.p[2] * 0.08, z.p[2] * 1.15); c.id = i + 1; return c; }); P.ref = pk.reduce((b, z, i) => (z.p[0] * z.p[2] > pk[b].p[0] * pk[b].p[2] ? i : b), 0); draw(); list(); results(); return true; } return false; }

/* ---- wiring */
$('pk-shape').append(...SHAPE_KEYS.map(k => el('option', { value: k }, SHAPES[k].label))); $('pk-base').append(...Object.keys(BASES).map(k => el('option', { value: k }, BASE_LABEL[k]))); $('pk-base').value = 'linear';
$('pk-load').addEventListener('click', () => { if (load($('pk-text').value)) { say(P.raw.length + ' points loaded.'); results(); } });
$('pk-file').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; const t = await f.text(); $('pk-text').value = t.length > 400000 ? '' : t; if (load(t, f.name)) { say(P.raw.length + ' points loaded from ' + f.name + '.'); results(); } e.target.value = ''; });
$('pk-ex').addEventListener('change', e => { if (e.target.value) { example(e.target.value); say('Simulated example, all peaks set to Lorentzian. Press “Suggest equations”, or choose them yourself and press Fit.'); } });
for (const k of ['pk-x0', 'pk-x1', 'pk-sig']) $(k).addEventListener('change', () => { useRange(); results(); }); for (const k of ['pk-xl', 'pk-yl']) $(k).addEventListener('input', () => draw());
$('pk-base').addEventListener('change', e => { if (P.data) snap(); setBase(e.target.value); results(); });
$('pk-find').addEventListener('click', doFind); $('pk-fit').addEventListener('click', doFit); $('pk-suggest').addEventListener('click', doSuggest); $('pk-add').addEventListener('click', () => { if (!P.data) say('Load some data first.', true); else addMode(!P.add); });
$('pk-undo').addEventListener('click', () => { const u = P.undo.pop(); if (!u) return; P.peaks = u.peaks; P.base = u.base; $('pk-base').value = P.base.kind; P.fit = null; draw(); list(); results(); });
$('pk-csv').addEventListener('click', () => save('peaks_curves.csv', curvesCsv())); $('pk-par').addEventListener('click', () => save('peaks_parameters.csv', paramsCsv())); $('pk-png').addEventListener('click', () => { const c = document.createElement('canvas'); draw(c, 3); c.toBlob(b => save('peaks.png', b)); draw(); });
$('pk-tex').addEventListener('click', async () => { try { await navigator.clipboard.writeText(tex()); say('LaTeX table copied.'); } catch (e) { save('peaks.tex', tex(), 'text/plain'); } });
let rs; window.addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => draw(), 80); }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { draw(); list(); results(); }); if (document.fonts) document.fonts.ready.then(() => draw());
pointer(); example('carbon'); fitNow(); say('Simulated example: five carbon bands, all fitted as Lorentzians. Choose an equation for each peak, or press “Suggest equations”.');
if (location.hash === '#test') window.PEAKS = { P, doFit, doFind, doSuggest, load, curvesCsv, paramsCsv, tex, example, SHAPES, setCustom, fitNow };

})();
