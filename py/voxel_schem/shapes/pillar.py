"""pillar（ピラー）: 指定した軸方向に伸びる 1×1×長さ の柱。軸以外の2方向に、繰り返して並べられる。

- 軸以外のサイズは 1 に固定。保存データの sx/sy/sz のうち、軸に対応する値だけを「長さ」として使う
  （軸以外の値が 1 でなくても無視する）
- pillarRepeatX/Y/Z（各方向の繰り返し回数）と pillarGapX/Y/Z（1本と次の1本のあいだの空きマス数）で、
  軸以外の2方向に柱を並べる（2方向で格子状）。軸自身の繰り返しは無視。キーが無い・不正なら 1 本だけ（従来どおり）
- 全ボクセルを「辺」として返す（1×1×長さ は、箱の辺の定義でも全セルが辺になる）
- 設置タイプ A/B は、軸付きの polished_basalt（styles.py）。C は箱と同じ規則（市松は柱ごとに原点セルが gray。
  並べた柱はどれも同じ模様になる）
"""
from ..voxel import Voxel, PILLAR
from ..geometry.pillar import normalize_pillar_axis, pillar_pattern, pillar_offsets


def pillar_voxels(entry):
    ox, oy, oz = entry['ox'], entry['oy'], entry['oz']
    axis = normalize_pillar_axis(entry.get('pillarAxis'))
    length = entry['s' + axis]   # 軸に対応するサイズ（sx / sy / sz）が長さ
    repeat, gap = pillar_pattern(entry, axis)

    for dx, dy, dz in pillar_offsets(axis, repeat, gap):
        for i in range(length):
            x = ox + dx + (i if axis == 'x' else 0)
            y = oy + dy + (i if axis == 'y' else 0)
            z = oz + dz + (i if axis == 'z' else 0)
            # 市松: 柱ごとに原点セルが 0(gray)。箱と同じ位相
            yield Voxel(x, y, z, kind=PILLAR, edge=True, checker=i % 2, axis=axis)
