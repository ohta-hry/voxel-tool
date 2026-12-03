import { UI } from '../config.js';
import { dom } from '../dom.js';
import { queryAll } from '../dom-utils.js';
import { state, batch } from '../state.js';
import { registry } from '../registry.js';
import { syncStateFromEntry, getShape } from '../shapes/index.js';
import { getValues, setValues, resetGaps } from '../form.js';
import { updatePreview } from '../preview.js';
import { resetBoxSelect } from './dropdown.js';
import { setActiveType } from './type-grid.js';
import { updateRoofAxisButtons } from './roof-controls.js';

/** @param {boolean} on */
function setEditingHighlight(on) {
  queryAll('.tab-content').forEach(t => t.classList.toggle('editing', on));
}

function setButtonsNormal() {
  dom.btnPrimary.textContent = '▶ 配置';
  dom.btnPrimary.className = 'action-btn';
  dom.btnMiddle.textContent = '⌂ 原点';
  dom.btnMiddle.className = 'action-btn';
  dom.btnSecondary.textContent = '✕ クリア';
  dom.btnSecondary.className = 'action-btn';
}

function setButtonsEdit() {
  dom.btnPrimary.textContent = '✓ 編集';
  dom.btnPrimary.className = 'action-btn edit-mode';
  dom.btnMiddle.textContent = '⑂ 派生作成';
  dom.btnMiddle.className = 'action-btn derive-mode';
  dom.btnSecondary.textContent = '🗑 削除';
  dom.btnSecondary.className = 'action-btn cancel-mode';
}

// 編集状態の解除（ハイライト・選択・ボタン表示を通常に戻す）
function leaveEditState() {
  if (state.editingIndex >= 0) registry.highlight(state.editingIndex, false);
  state.editingIndex = -1;
  resetBoxSelect();
  setButtonsNormal();
  setEditingHighlight(false);
}

/** 通常（新規配置）モードへ戻し、フォームを初期値にする */
export function enterNormalMode() {
  leaveEditState();
  const d = UI.defaultBox;
  setValues(d.ox, d.oy, d.oz, d.sx, d.sy, d.sz, {});
  updatePreview();
}

// 派生作成: 編集モードを終了し、スピナー値は維持したまま新規配置状態にする

export function startDerive() {
  const { ox, oy, oz, sx, sy, sz } = getValues();
  leaveEditState();
  setValues(ox, oy, oz, sx, sy, sz);
  updateRoofAxisButtons();
  updatePreview();
}

/** @param {number} idx 編集するボックスの添字 */
export function enterEditMode(idx) {
  if (state.editingIndex >= 0) registry.highlight(state.editingIndex, false);
  state.editingIndex = idx;
  dom.boxSelect.value = String(idx);
  registry.highlight(idx, true);

  const e = registry.get(idx);
  // サイズ欄の意味が違う形状（ピラーの繰り返し・間隔）は、shape.sizesToForm で入力欄の値に直す
  const sizes = getShape(e.type).sizesToForm?.(e) ?? e;
  setValues(e.ox, e.oy, e.oz, sizes.sx, sizes.sy, sizes.sz, sizes.gx === undefined ? {} : sizes);

  // エントリの形状固有パラメータ（屋根の勾配軸など）をUI状態へ反映する
  // 変更はまとめて通知し、プレビュー/ボタン表示の更新を1回にする
  batch(() => {
    syncStateFromEntry(e);
    setActiveType(e.type);
  });
  updateRoofAxisButtons();

  setButtonsEdit();
  setEditingHighlight(true);
  updatePreview();
}
