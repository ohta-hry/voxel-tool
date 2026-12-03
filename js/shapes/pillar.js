import * as THREE from 'three';
import { SHAPE_TYPE } from '../constants.js';
import {
  normalizePillarAxis, normalizePillarPattern,
  pillarLength, pillarSizes, pillarCrossAxes, pillarOffsets, PILLAR_DEFAULT_GAP,
} from '../logic/pillar.js';
import { TYPE_SVGS } from '../type-icons.js';
import { boxShape } from './box.js';
import { setCellGroupVisibility, highlightCellGroup, setCellGroupColor } from './cell-group.js';

// ピラー: 指定した軸方向に伸びる 1×1×長さ の柱。形状固有パラメータ
//   params = { axis: 'x'|'y'|'z', repeat: {x,y,z}, gap: {x,y,z} }
// ・1本は 1×1×長さ。軸以外の sx/sy/sz は 1 に固定する。保存データの sx/sy/sz のうち、軸に対応する値だけを
//   長さとして使う（Python 側 py/voxel_schem/shapes/pillar.py も同じ規則）。
// ・repeat / gap は軸以外の2方向それぞれの「繰り返し回数」と「1本と次の1本のあいだの空きマス数」。
//   入力欄では、軸以外の行のサイズ欄 = 繰り返し、その右の欄 = 間隔（ui/pillar-controls.js）。繰り返しがすべて1なら従来どおり1本。
// ・描画は、1本ごとの直方体メッシュを Group にまとめる（屋根などと同じ扱い）。

/** 仕様 → 軸・長さ・繰り返し・間隔（どんな保存データ・入力欄の値でも使える形にそろえる）
 * @param {{ sx: number, sy: number, sz: number, params?: Record<string, any> }} spec */
function pillarSpec(spec) {
  const axis = normalizePillarAxis(spec.params?.axis);
  return { axis, length: pillarLength(axis, spec), ...normalizePillarPattern(axis, spec.params) };
}

/** 伸びる方向の位置 offset を、x/y/z の位置に直す
 * @param {string} axis @param {number} offset @returns {[number, number, number]} */
function alongAxis(axis, offset) {
  return [axis === 'x' ? offset : 0, axis === 'y' ? offset : 0, axis === 'z' ? offset : 0];
}

/** @type {import('../types.js').ShapeDefinition} */
export const pillarShape = {
  ...boxShape,
  id: SHAPE_TYPE.PILLAR,
  label: 'ピラー',
  desc: '指定した軸方向に\n伸びる1×1の柱',
  icon: TYPE_SVGS.pillar,
  category: 'pillar', // 他の形状との相互変換はしない（編集中に category をまたぐ変更は禁止）
  controlsId: 'pillar-axis-row', // 選択中のみ表示する軸ボタン

  // 1本ごとの直方体を並べる。ジオメトリは全部の柱で共有する
  build(spec, { mat, edgeMat }) {
    const { axis, length, repeat, gap } = pillarSpec(spec);
    const { sx, sy, sz } = pillarSizes(axis, length);
    const geo = new THREE.BoxGeometry(sx, sy, sz);
    const edgeGeo = new THREE.EdgesGeometry(geo);

    const group = new THREE.Group();
    for (const [dx, dy, dz] of pillarOffsets(axis, repeat, gap)) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(spec.ox + dx + sx / 2, spec.oy + dy + sy / 2, spec.oz + dz + sz / 2);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const edges = new THREE.LineSegments(edgeGeo, edgeMat);
      edges.visible = true;
      mesh.add(edges);
      group.add(mesh);
    }
    return group;
  },

  setVisibility: setCellGroupVisibility,
  highlight: highlightCellGroup,
  setColor: setCellGroupColor,

  // 辺ボクセル表示: 全セルが辺（並べた柱すべて）
  edgeVoxels(spec) {
    const { axis, length, repeat, gap } = pillarSpec(spec);
    /** @type {import('../types.js').Voxel3[]} */
    const voxels = [];
    for (const [dx, dy, dz] of pillarOffsets(axis, repeat, gap)) {
      for (let i = 0; i < length; i++) {
        const [ax, ay, az] = alongAxis(axis, i);
        voxels.push([dx + ax, dy + ay, dz + az]);
      }
    }
    return voxels;
  },

  // フォーム（軸の欄 = 長さ）→ 1本分の 1×1×長さ のサイズ。readShapeSpec が使う
  sizeFromForm: (values, state) => pillarSizes(state.pillarAxis, pillarLength(state.pillarAxis, values)),

  // フォーム → 繰り返し・間隔。繰り返しがOFFのときは、繰り返しはすべて1（間隔は入力欄のまま）
  paramsFromForm(values, state) {
    const on = state.pillarRepeatOn;
    return normalizePillarPattern(state.pillarAxis, {
      repeat: on ? { x: values.sx, y: values.sy, z: values.sz } : {},
      gap: { x: values.gx, y: values.gy, z: values.gz },
    });
  },

  // 編集開始時: エントリ → フォームの値（軸の欄 = 長さ / 軸以外の欄 = 繰り返し / g? = 間隔）
  sizesToForm(entry) {
    const { axis, length, repeat, gap } = pillarSpec(entry);
    return {
      sx: axis === 'x' ? length : repeat.x, sy: axis === 'y' ? length : repeat.y, sz: axis === 'z' ? length : repeat.z,
      gx: gap.x, gy: gap.y, gz: gap.z,
    };
  },

  // 他の形状からピラーを選んだとき: 軸の欄の値だけ長さとして引き継ぎ、繰り返し・間隔は初期値にする
  sizesOnSelect(values, state) {
    const axis = state.pillarAxis;
    return {
      ...pillarSizes(axis, pillarLength(axis, values)),
      gx: PILLAR_DEFAULT_GAP, gy: PILLAR_DEFAULT_GAP, gz: PILLAR_DEFAULT_GAP,
    };
  },

  params: {
    normalize: p => ({ axis: normalizePillarAxis(p?.axis), ...normalizePillarPattern(normalizePillarAxis(p?.axis), p) }),
    // 軸と ON/OFF だけを返す。repeat / gap は入力欄から（paramsFromForm）
    fromState: state => ({ axis: state.pillarAxis }),
    // 編集開始時: このエントリの軸と、繰り返しON/OFF（軸以外のどちらかが2以上ならON）をUI状態へ反映
    toState(p, state) {
      state.pillarAxis = p.axis;
      state.pillarRepeatOn = pillarCrossAxes(p.axis).some(a => p.repeat[a] > 1);
    },
    serialize: p => ({
      pillarAxis: p.axis,
      pillarRepeatX: p.repeat.x, pillarRepeatY: p.repeat.y, pillarRepeatZ: p.repeat.z,
      pillarGapX: p.gap.x, pillarGapY: p.gap.y, pillarGapZ: p.gap.z,
    }),
    deserialize: raw => {
      const axis = normalizePillarAxis(raw.pillarAxis);
      return {
        axis,
        ...normalizePillarPattern(axis, {
          repeat: { x: raw.pillarRepeatX, y: raw.pillarRepeatY, z: raw.pillarRepeatZ },
          gap: { x: raw.pillarGapX, y: raw.pillarGapY, z: raw.pillarGapZ },
        }),
      };
    },
  },

  typeLabel: entry => {
    const { axis, repeat, gap } = entry.params;
    const parts = pillarCrossAxes(axis).filter(a => repeat[a] > 1).map(a => `${a}×${repeat[a]}間隔${gap[a]}`);
    return ` [ピラー(${axis})${parts.length ? ' ' + parts.join(' ') : ''}]`;
  },
};
