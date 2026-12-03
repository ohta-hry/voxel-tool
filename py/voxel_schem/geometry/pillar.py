"""ピラーの向き・繰り返し・間隔。アプリのJS実装 js/logic/pillar.js と同じ規則。"""

PILLAR_AXES = ('x', 'y', 'z')


def normalize_pillar_axis(value, fallback='y'):
    """pillarAxis を 'x'|'y'|'z' に正規化する。空・不正な値は fallback（縦向き）。"""
    return value if isinstance(value, str) and value in PILLAR_AXES else fallback


def _as_integer(value):
    """整数として読める値だけ int で返す（それ以外は None）。JS の Number.isInteger と同じ範囲:
    bool・文字列は不可。2.0 のような整数値の float は可（JSON では 2 と 2.0 を区別しない）。"""
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return None


def normalize_pillar_repeat(value, fallback=1):
    """繰り返し回数を 1以上の整数に正規化する。不正値は fallback（1回 = 繰り返しなし）。"""
    n = _as_integer(value)
    return n if n is not None and n >= 1 else fallback


def normalize_pillar_gap(value, fallback=1):
    """間隔（1本と次の1本のあいだの空きマス数）を 0以上の整数に正規化する。不正値は fallback。"""
    n = _as_integer(value)
    return n if n is not None and n >= 0 else fallback


def pillar_cross_axes(axis):
    """軸以外の2軸（x, y, z の順）。"""
    return [a for a in PILLAR_AXES if a != axis]


def pillar_pattern(entry, axis):
    """保存データ（pillarRepeatX/Y/Z・pillarGapX/Y/Z）→ ({軸: 繰り返し}, {軸: 間隔})。軸自身の繰り返しは 1 に固定。"""
    repeat, gap = {}, {}
    for a in PILLAR_AXES:
        key = a.upper()
        repeat[a] = 1 if a == axis else normalize_pillar_repeat(entry.get('pillarRepeat' + key))
        gap[a] = normalize_pillar_gap(entry.get('pillarGap' + key))
    return repeat, gap


def pillar_offsets(axis, repeat, gap):
    """1本ごとの原点からのずれ (dx, dy, dz)。軸以外の2方向の格子（x, y, z の順で先の軸が外側のループ）。
    開始位置の差は 1 + 間隔。

    例（その方向だけ）繰り返し2 間隔5 → 0, 6 / 繰り返し4 間隔3 → 0, 4, 8, 12
    """
    a, b = pillar_cross_axes(axis)
    for i in range(repeat[a]):
        for k in range(repeat[b]):
            o = {'x': 0, 'y': 0, 'z': 0}
            o[a] = i * (1 + gap[a])
            o[b] = k * (1 + gap[b])
            yield o['x'], o['y'], o['z']
