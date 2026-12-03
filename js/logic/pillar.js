import { PILLAR_AXIS } from '../constants.js';

/** @type {Set<string>} */
const VALID_AXES = new Set(Object.values(PILLAR_AXIS));

// ピラーの軸を 'x'|'y'|'z' に補正する。不正値は fallback（縦）。Python の normalize_pillar_axis と同じ規則
/** @param {unknown} [value]
 * @param {import('../types.js').PillarAxis} [fallback]
 * @returns {import('../types.js').PillarAxis} */
export function normalizePillarAxis(value, fallback = PILLAR_AXIS.Y) {
  return typeof value === 'string' && VALID_AXES.has(value)
    ? /** @type {import('../types.js').PillarAxis} */ (value)
    : fallback;
}

// 軸に対応するサイズ（x→sx / y→sy / z→sz）が「長さ」
/** @param {string} axis @param {{ sx: number, sy: number, sz: number }} sizes */
export function pillarLength(axis, { sx, sy, sz }) {
  return axis === PILLAR_AXIS.X ? sx : axis === PILLAR_AXIS.Z ? sz : sy;
}

// 長さ → サイズ（軸以外は 1 に固定）
/** @param {string} axis @param {number} length */
export function pillarSizes(axis, length) {
  return {
    sx: axis === PILLAR_AXIS.X ? length : 1,
    sy: axis === PILLAR_AXIS.Y ? length : 1,
    sz: axis === PILLAR_AXIS.Z ? length : 1,
  };
}

// ── 繰り返し・間隔 ────────────────────────────────────────────────────────────
// ピラー（1×1×長さ）を、軸以外の2方向それぞれに「繰り返し」回数ぶん並べる（2方向で格子状になる）。
// 間隔は、1本と次の1本のあいだに空くマス数（開始位置の差は 1 + 間隔）。
//   例（その方向だけ繰り返したとき） 繰り返し2 間隔5 → ■□□□□□■ / 繰り返し4 間隔3 → ■□□□■□□□■□□□■
// 入力欄: 軸の行 = 長さ / 軸以外の行 = サイズ欄が「繰り返し」、その右の欄が「間隔」。
// Python の normalize_pillar_repeat / normalize_pillar_gap / pillar_offsets と同じ規則。

export const PILLAR_DEFAULT_REPEAT = 1;
export const PILLAR_DEFAULT_GAP = 1;
const AXES = /** @type {const} */ (['x', 'y', 'z']);

// 繰り返し回数: 1以上の整数。不正値は fallback（1回 = 繰り返しなし）
/** @param {unknown} [value] @param {number} [fallback] */
export function normalizePillarRepeat(value, fallback = PILLAR_DEFAULT_REPEAT) {
  return Number.isInteger(value) && /** @type {number} */ (value) >= 1 ? /** @type {number} */ (value) : fallback;
}

// 間隔: 0以上の整数（空きマス数）。不正値は fallback
/** @param {unknown} [value] @param {number} [fallback] */
export function normalizePillarGap(value, fallback = PILLAR_DEFAULT_GAP) {
  return Number.isInteger(value) && /** @type {number} */ (value) >= 0 ? /** @type {number} */ (value) : fallback;
}

// 軸以外の2軸（x, y, z の順）
/** @param {string} axis @returns {('x'|'y'|'z')[]} */
export function pillarCrossAxes(axis) {
  return AXES.filter(a => a !== axis);
}

// params の repeat / gap（{x,y,z}）を、欠損・不正値を補って正規化する。軸自身の繰り返しは 1 に固定
/** @param {string} axis @param {Record<string, any>} [p] */
export function normalizePillarPattern(axis, p) {
  const repeat = { x: 1, y: 1, z: 1 };
  const gap = { x: PILLAR_DEFAULT_GAP, y: PILLAR_DEFAULT_GAP, z: PILLAR_DEFAULT_GAP };
  for (const a of AXES) {
    repeat[a] = a === axis ? 1 : normalizePillarRepeat(p?.repeat?.[a]);
    gap[a] = normalizePillarGap(p?.gap?.[a]);
  }
  return { repeat, gap };
}

// 1本ごとの原点からのずれ [dx, dy, dz]。軸以外の2方向の格子（x, y, z の順で先の軸が外側のループ）
/** @param {string} axis @param {{x:number,y:number,z:number}} repeat @param {{x:number,y:number,z:number}} gap
 * @returns {[number, number, number][]} */
export function pillarOffsets(axis, repeat, gap) {
  const [a, b] = pillarCrossAxes(axis);
  /** @type {[number, number, number][]} */
  const offsets = [];
  for (let i = 0; i < repeat[a]; i++) {
    for (let k = 0; k < repeat[b]; k++) {
      const o = { x: 0, y: 0, z: 0 };
      o[a] = i * (1 + gap[a]);
      o[b] = k * (1 + gap[b]);
      offsets.push([o.x, o.y, o.z]);
    }
  }
  return offsets;
}
