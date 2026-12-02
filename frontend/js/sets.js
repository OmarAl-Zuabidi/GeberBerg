// Set algebra via Boolean algebra: a Venn region is a truth assignment to (A, B, C).
import { parse, evaluate, variables, ParseError } from './logic.js';

export const NAMES = ['A', 'B', 'C'];

/** Parse a list such as "1, 2 3;4" into unique tokens (kept in insertion order). */
export function parseElements(text) {
  return [...new Set(text.split(/[\s,;،]+/).filter(Boolean))].slice(0, 40);
}

/** Region code 0..7 -> {A,B,C} booleans. Code bit order: A=4, B=2, C=1. */
export const envOfCode = (code) => ({ A: !!(code & 4), B: !!(code & 2), C: !!(code & 1) });

export function compileExpr(text) {
  const node = parse(text, { sets: true });
  const bad = variables(node).filter((v) => !NAMES.includes(v));
  if (bad.length) throw new ParseError(`unknown set '${bad[0]}' (use A, B, C)`);
  return node;
}

/** The set of region codes (0..7) where the expression holds. */
export function regionsOf(node) {
  const r = new Set();
  for (let code = 0; code < 8; code++) if (evaluate(node, envOfCode(code))) r.add(code);
  return r;
}

/** Which region does element x belong to, given the three sets? */
export const codeOfElement = (x, sets) => (sets[0].includes(x) ? 4 : 0) | (sets[1].includes(x) ? 2 : 0) | (sets[2].includes(x) ? 1 : 0);

/** Elements (from the universe) that satisfy the expression. */
export function evalExpr(node, sets, universe) {
  const regions = regionsOf(node);
  return universe.filter((x) => regions.has(codeOfElement(x, sets)));
}

export const sameRegions = (a, b) => {
  const ra = regionsOf(a), rb = regionsOf(b);
  return ra.size === rb.size && [...ra].every((x) => rb.has(x));
};

export function universeOf(sets, extra = []) {
  return [...new Set([...extra, ...sets.flat()])];
}

// Circle geometry for the canvas: three overlapping circles.
export function circles(w, h) {
  const r = Math.min(w, h) * 0.27, cx = w / 2, cy = h / 2 + r * 0.12, d = r * 0.62;
  return [
    { x: cx - d, y: cy - d * 0.8, r },
    { x: cx + d, y: cy - d * 0.8, r },
    { x: cx, y: cy + d * 0.95, r },
  ];
}

export function codeAtPoint(px, py, cs) {
  const inside = cs.map((c) => (px - c.x) ** 2 + (py - c.y) ** 2 <= c.r ** 2);
  return (inside[0] ? 4 : 0) | (inside[1] ? 2 : 0) | (inside[2] ? 1 : 0);
}

// Cardinality demo: enumerate the bijection N -> Z (0, 1, -1, 2, -2, ...).
export const natToInt = (n) => (n % 2 === 0 ? 0 - n / 2 : (n + 1) / 2);
