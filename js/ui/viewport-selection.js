import * as THREE from 'three';
import { camera, renderer } from '../scene.js';
import { registry } from '../registry.js';
import { enterEditMode, enterNormalMode } from './edit-mode.js';
import { state } from '../state.js';
import { TIMING } from '../config.js';

/**
 * 3Dビューのダブルクリック（タッチではダブルタップ）で、既存の形状を選択する。
 * 形状のない場所をダブルクリックすると、編集中なら選択を解除して通常モードに戻る。
 * 長押しやドラッグ（視点操作）では選択しない。
 */
export function initViewportSelection() {
  const canvas = renderer.domElement;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  /** 押している最中のタップ候補 @type {{ id: number, x: number, y: number, t: number, moved: boolean } | null} */
  let down = null;
  /** 直前に完了したタップ（ダブルタップの1回目） @type {{ x: number, y: number, t: number } | null} */
  let lastTap = null;

  const reset = () => {
    down = null;
    lastTap = null;
  };

  /** 画面上の位置 (x, y) にある、表示中の形状のインデックス（なければ -1） */
  const pick = (/** @type {number} */ x, /** @type {number} */ y) => {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const entryOf = (/** @type {THREE.Object3D | null} */ object) => {
      while (object && !registry.entries.some(entry => entry.mesh === object)) object = object.parent;
      return object;
    };
    const hits = raycaster.intersectObjects(registry.entries.map(entry => entry.mesh), true);
    const hit = hits.find(result => !!entryOf(result.object)?.visible);
    if (!hit) return -1;
    const object = entryOf(hit.object);
    return registry.entries.findIndex(entry => entry.mesh === object);
  };

  const select = (/** @type {number} */ x, /** @type {number} */ y) => {
    const index = pick(x, y);
    if (index >= 0) enterEditMode(index);
    else if (state.editingIndex >= 0) enterNormalMode();
  };

  canvas.addEventListener('pointerdown', event => {
    // 2本目の指（ピンチなど）が来たら、タップではない
    if (!event.isPrimary) { reset(); return; }
    if (event.button !== 0) { reset(); return; }
    down = { id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now(), moved: false };
  });

  canvas.addEventListener('pointermove', event => {
    if (!down || down.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > TIMING.viewportSelectionMoveTolerancePx) down.moved = true;
  });

  canvas.addEventListener('pointerup', event => {
    if (!down || down.id !== event.pointerId) return;
    const now = performance.now();
    const isTap = !down.moved && now - down.t <= TIMING.viewportSelectionTapMaxMs;
    const { x, y } = down;
    down = null;
    if (!isTap) { lastTap = null; return; }

    const isDouble = lastTap
      && now - lastTap.t <= TIMING.viewportSelectionDoubleTapMs
      && Math.hypot(x - lastTap.x, y - lastTap.y) <= TIMING.viewportSelectionDoubleTapDistancePx;
    if (isDouble) {
      lastTap = null;
      select(x, y);
    } else {
      lastTap = { x, y, t: now };
    }
  });

  canvas.addEventListener('pointercancel', reset);
  window.addEventListener('blur', reset);
}
