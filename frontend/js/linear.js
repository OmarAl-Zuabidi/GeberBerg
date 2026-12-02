// Small numeric linear-algebra helpers for the visual labs (pure, DOM-free).
// Exact arithmetic is done by the backend; these are for real-time drawing.

export const EPS = 1e-9;

export const det2 = ([[a, b], [c, d]]) => a * d - b * c;
export const mul2 = ([[a, b], [c, d]], [x, y]) => [a * x + b * y, c * x + d * y];

export function lerpMatrix(A, t) {
  return A.map((row, i) => row.map((v, j) => (1 - t) * (i === j ? 1 : 0) + t * v));
}

/** Eigen-decomposition of a real 2x2 matrix. Vectors are unit length. */
export function eigen2(M) {
  const [[a, b], [c, d]] = M;
  const tr = a + d, det = det2(M);
  const disc = tr * tr - 4 * det;
  if (disc < -EPS) {
    return { real: false, values: [{ re: tr / 2, im: Math.sqrt(-disc) / 2 }, { re: tr / 2, im: -Math.sqrt(-disc) / 2 }], vectors: [] };
  }
  const s = Math.sqrt(Math.max(disc, 0));
  const l1 = (tr + s) / 2, l2 = (tr - s) / 2;
  const unit = (v) => { const n = Math.hypot(v[0], v[1]); return [v[0] / n, v[1] / n]; };
  const vec = (l) => {
    if (Math.abs(b) > EPS) return unit([b, l - a]);
    if (Math.abs(c) > EPS) return unit([l - d, c]);
    return Math.abs(l - a) < EPS ? [1, 0] : [0, 1];
  };
  const scalar = Math.abs(b) < EPS && Math.abs(c) < EPS && Math.abs(a - d) < EPS;
  const repeated = Math.abs(l1 - l2) < EPS;
  const vectors = scalar ? [[1, 0], [0, 1]] : repeated ? [vec(l1)] : [vec(l1), vec(l2)];
  return { real: true, values: [l1, l2], vectors, scalar, repeated };
}

/** Apply a 3x3 matrix to a 3-vector. */
export const mul3 = (M, v) => M.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);

export function rotY(a) { const c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; }
export function rotX(a) { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }

export const CUBE_VERTS = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z])));
export const CUBE_EDGES = (() => {
  const e = [];
  CUBE_VERTS.forEach((p, i) => CUBE_VERTS.forEach((q, j) => {
    if (i < j && p.filter((v, k) => v !== q[k]).length === 1) e.push([i, j]);
  }));
  return e;
})();

export const PRESETS_2D = {
  identity: [[1, 0], [0, 1]],
  rotate90: [[0, -1], [1, 0]],
  rotate45: [[Math.SQRT1_2, -Math.SQRT1_2], [Math.SQRT1_2, Math.SQRT1_2]],
  shear: [[1, 1], [0, 1]],
  scale: [[2, 0], [0, 0.5]],
  reflect: [[1, 0], [0, -1]],
  project: [[1, 0], [0, 0]],
  symmetric: [[2, 1], [1, 2]],
};
