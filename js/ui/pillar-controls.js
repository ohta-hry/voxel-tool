import { dom } from '../dom.js';
import { state } from '../state.js';
import { SHAPE_TYPE, PILLAR_AXIS } from '../constants.js';
import { getValues, setValues } from '../form.js';
import { pillarLength } from '../logic/pillar.js';
import { paintButton } from './roof-controls.js';

const AXIS_BUTTONS = [
  [PILLAR_AXIS.X, () => dom.btnPillarX],
  [PILLAR_AXIS.Y, () => dom.btnPillarY],
  [PILLAR_AXIS.Z, () => dom.btnPillarZ],
];

/** 軸ボタンと、繰り返しON/OFFボタンの表示を state に合わせる */
export function updatePillarAxisButtons() {
  for (const [axis, getBtn] of AXIS_BUTTONS) paintButton(getBtn(), axis === state.pillarAxis);
  paintButton(dom.btnPillarRepeat, state.pillarRepeatOn);
}

/**
 * ピラー選択中のサイズ欄:
 *  ・繰り返しOFF: 軸に対応する1つだけを「長さ」として表示（他は隠す。値は読まれない）。間隔欄も出さない
 *  ・繰り返しON : 軸の行は長さ1つ。軸以外の行は「繰り返し」（サイズ欄）と「間隔」（右の欄）の2つ
 * ピラー以外では、見出しも欄も通常どおり。
 */
export function syncPillarForm() {
  const isPillar = state.activeType === SHAPE_TYPE.PILLAR;
  const repeatOn = isPillar && state.pillarRepeatOn;
  dom.spinPanel.classList.toggle('rep-on', repeatOn);
  dom.sizeHeader.textContent = !isPillar ? 'サイズ' : repeatOn ? '長さ/繰り返し' : '長さ';
  for (const axis of Object.values(PILLAR_AXIS)) {
    const isAxis = axis === state.pillarAxis;
    dom.sizeWraps[axis].style.visibility = (!isPillar || repeatOn || isAxis) ? 'visible' : 'hidden';
    dom.gapWraps[axis].classList.toggle('axis-row', isAxis);
  }
}

/** 軸を切り替える。軸の欄の長さは新しい軸の欄に移し、元の軸の欄は 1（繰り返しなし）にする。間隔欄は行ごとにそのまま */
function changePillarAxis(/** @type {import('../types.js').PillarAxis} */ next) {
  if (next === state.pillarAxis) return;
  const v = getValues();
  const length = pillarLength(state.pillarAxis, v);
  /** @type {Record<string, number>} */
  const sizes = { sx: v.sx, sy: v.sy, sz: v.sz };
  sizes['s' + state.pillarAxis] = 1;
  sizes['s' + next] = length;
  setValues(v.ox, v.oy, v.oz, sizes.sx, sizes.sy, sizes.sz);
  state.pillarAxis = next; // 以降の表示とプレビューの更新は reactions.js 経由
}

export function initPillarControls() {
  for (const [axis, getBtn] of AXIS_BUTTONS) {
    getBtn().addEventListener('click', () => changePillarAxis(axis));
  }
  dom.btnPillarRepeat.addEventListener('click', () => {
    state.pillarRepeatOn = !state.pillarRepeatOn;
  });
  updatePillarAxisButtons();
  syncPillarForm();
}
