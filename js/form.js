import { UI } from './config.js';

const DEFAULT_GAP = 1; // 間隔欄の初期値（logic/pillar.js の PILLAR_DEFAULT_GAP と同じ）
import { state } from './state.js';
import { inputById } from './dom-utils.js';
import { readParamsFromState, getShape } from './shapes/index.js';

// 基準点(ox,oy,oz)・サイズ(sx,sy,sz)のスピナー入力を読み書きする
/** @param {string} id */
const el = id => inputById(id);

// gx/gy/gz は、ピラーの「間隔」欄（x/y/z の行の右側。0以上。ピラー以外では使わない）
/** @returns {{ ox: number, oy: number, oz: number, sx: number, sy: number, sz: number, gx: number, gy: number, gz: number }} */
export function getValues() {
  /** @param {string} id */
  const origin = id => Math.max(UI.minOrigin, parseInt(el(id).value) || UI.minOrigin);
  /** @param {string} id */
  const size   = id => Math.max(UI.minSize,   parseInt(el(id).value) || UI.minSize);
  /** @param {string} id */
  const gap = id => { const n = parseInt(el(id).value); return Number.isFinite(n) ? Math.max(0, n) : DEFAULT_GAP; };
  return {
    ox: origin('ox'), oy: origin('oy'), oz: origin('oz'), sx: size('sx'), sy: size('sy'), sz: size('sz'),
    gx: gap('gx'), gy: gap('gy'), gz: gap('gz'),
  };
}

/** 間隔欄を初期値に戻す */
export function resetGaps() {
  for (const id of ['gx', 'gy', 'gz']) el(id).value = String(DEFAULT_GAP);
}

/** @param {number} ox @param {number} oy @param {number} oz @param {number} sx @param {number} sy @param {number} sz
 * @param {{ gx?: number, gy?: number, gz?: number }} [gaps]  省略すると間隔欄はそのまま（渡すと、その値にする） */
export function setValues(ox, oy, oz, sx, sy, sz, gaps) {
  el('ox').value = String(ox); el('oy').value = String(oy); el('oz').value = String(oz);
  el('sx').value = String(sx); el('sy').value = String(sy); el('sz').value = String(sz);
  if (gaps) for (const id of ['gx', 'gy', 'gz']) el(id).value = String(gaps[id] ?? DEFAULT_GAP);
  // サイズ欄の「変更前の値」。直接入力の増減幅を求める形状固有の連動規則（楕円など）が使う
  for (const id of ['sx', 'sy', 'sz']) el(id).dataset.prev = el(id).value;
}

// 現在のフォーム値 + 指定タイプ（省略=選択中）・形状固有パラメータから、形状の仕様（spec）を作る
// サイズ欄の意味が違う形状（ピラーの「長さ」）は、shape.sizeFromForm で実際のサイズに直す
// 入力欄の値から作る固有パラメータ（ピラーの繰り返し・間隔）は、shape.paramsFromForm で params に足す
/** @param {string} [type]
 * @returns {import('./types.js').ShapeSpec} */
export function readShapeSpec(type = state.activeType) {
  const values = getValues();
  const shape = getShape(type);
  const sizes = shape.sizeFromForm?.(values, state) ?? {};
  const formParams = shape.paramsFromForm?.(values, state);
  const params = formParams ? { ...readParamsFromState(type), ...formParams } : readParamsFromState(type);
  return { type, ...values, ...sizes, params };
}

// 入力欄の値を、その形状が実際に使う値にそろえて書き戻す（形状を切り替える前に使う）
// 例: ピラー→直方体のとき、隠れていた古いサイズ欄が残らないようにする
/** @param {string} type */
export function commitSizesToForm(type) {
  const s = readShapeSpec(type);
  setValues(s.ox, s.oy, s.oz, s.sx, s.sy, s.sz);
}
