/**
 * Guillotine 刀路算法 — 从旧系统 optimization.py 移植
 *
 * 共用于 XML OptimePaths 和 OPT 切割树生成。
 */

import type { LayoutPiece } from './types';

const TOL = 0.5; // 浮点容差 (mm)
const CUT_CODES: Record<number, string> = { 0: 'X', 1: 'Y', 2: 'Z', 3: 'W', 4: 'Q' };

function getCode(depth: number): string {
  return CUT_CODES[depth] ?? 'Q';
}

/** mm 尺寸 → OPT 十六进制 (val × 10) */
export function dimToHex(mm: number): string {
  return Math.round(mm * 10).toString(16).toUpperCase();
}

// ── 公共：Guillotine 分组 ──

/**
 * 找到 guillotine 多路分割的切品分组。
 * vertical=true: 垂直切割线 (沿 x 轴); false: 水平切割线 (沿 y 轴)
 */
export function findCutGroups(
  pieces: LayoutPiece[],
  vertical: boolean,
): LayoutPiece[][] | null {
  if (!pieces || pieces.length < 2) return null;

  const edges = [
    ...new Set(
      pieces.map((p) =>
        Math.round((vertical ? p.x + p.width : p.y + p.height) * 10) / 10,
      ),
    ),
  ].sort((a, b) => a - b);

  const validCuts: number[] = [];
  for (const cut of edges) {
    const left: LayoutPiece[] = [];
    const right: LayoutPiece[] = [];
    let straddled = false;

    for (const p of pieces) {
      const pEnd = vertical ? p.x + p.width : p.y + p.height;
      const pStart = vertical ? p.x : p.y;
      if (pEnd <= cut + TOL) {
        left.push(p);
      } else if (pStart >= cut - TOL) {
        right.push(p);
      } else {
        straddled = true;
        break;
      }
    }
    if (!straddled && left.length && right.length && left.length + right.length === pieces.length) {
      validCuts.push(cut);
    }
  }

  if (!validCuts.length) return null;

  const groups: LayoutPiece[][] = [];
  let remaining = [...pieces];
  for (const cut of validCuts) {
    const group = remaining.filter((p) =>
      (vertical ? p.x + p.width : p.y + p.height) <= cut + TOL,
    );
    remaining = remaining.filter((p) =>
      (vertical ? p.x : p.y) >= cut - TOL,
    );
    if (group.length) groups.push(group);
  }
  if (remaining.length) groups.push(remaining);

  return groups.length > 1 ? groups : null;
}

// ── XML 刀路生成 ──

export interface CutLine {
  sx: number;
  sy: number;
  ex: number;
  ey: number;
}

/**
 * 递归生成 guillotine 切割路径坐标（用于 XML OptimePaths 段）。
 * depth 偶数: 优先垂直; 奇数: 优先水平
 */
export function buildCutPaths(
  pieces: LayoutPiece[],
  x0: number, y0: number, w: number, h: number,
  depth = 0,
): CutLine[] {
  if (pieces.length <= 1) return [];

  const preferVertical = depth % 2 === 0;

  for (const vertical of [preferVertical, !preferVertical]) {
    const groups = findCutGroups(pieces, vertical);
    if (!groups || groups.length < 2) continue;

    const cuts: CutLine[] = [];

    if (vertical) {
      const sorted = groups.sort((a, b) => Math.min(...a.map((p) => p.x)) - Math.min(...b.map((p) => p.x)));
      const regions: { group: LayoutPiece[]; gx: number; gy: number; gw: number; gh: number; cutPos: number | null }[] = [];
      let cur = x0;
      for (let i = 0; i < sorted.length; i++) {
        const gx = cur;
        if (i < sorted.length - 1) {
          const cutPos = Math.max(...sorted[i]!.map((p) => Math.round((p.x + p.width) * 100) / 100));
          regions.push({ group: sorted[i]!, gx, gy: y0, gw: cutPos - cur, gh: h, cutPos });
          cur = cutPos;
        } else {
          regions.push({ group: sorted[i]!, gx, gy: y0, gw: x0 + w - cur, gh: h, cutPos: null });
        }
      }
      for (const r of regions) {
        if (r.cutPos != null) cuts.push({ sx: r.cutPos, sy: y0, ex: r.cutPos, ey: y0 + h });
      }
      for (const r of regions) {
        cuts.push(...buildCutPaths(r.group, r.gx, r.gy, r.gw, r.gh, depth + 1));
      }
    } else {
      const sorted = groups.sort((a, b) => Math.min(...a.map((p) => p.y)) - Math.min(...b.map((p) => p.y)));
      const regions: { group: LayoutPiece[]; gx: number; gy: number; gw: number; gh: number; cutPos: number | null }[] = [];
      let cur = y0;
      for (let i = 0; i < sorted.length; i++) {
        const gy = cur;
        if (i < sorted.length - 1) {
          const cutPos = Math.max(...sorted[i]!.map((p) => Math.round((p.y + p.height) * 100) / 100));
          regions.push({ group: sorted[i]!, gx: x0, gy, gw: w, gh: cutPos - cur, cutPos });
          cur = cutPos;
        } else {
          regions.push({ group: sorted[i]!, gx: x0, gy, gw: w, gh: y0 + h - cur, cutPos: null });
        }
      }
      for (const r of regions) {
        if (r.cutPos != null) cuts.push({ sx: x0, sy: r.cutPos, ex: x0 + w, ey: r.cutPos });
      }
      for (const r of regions) {
        cuts.push(...buildCutPaths(r.group, r.gx, r.gy, r.gw, r.gh, depth + 1));
      }
    }

    return cuts;
  }

  return [];
}

// ── OPT 切割树生成 ──

export interface OptTreeResult {
  tree: string;
  nextCounter: number;
  mapping: Map<number, string>;
}

/**
 * 为多组切品生成多路分割条带字符串。
 */
function buildMultiwayStrips(
  groups: LayoutPiece[][], vertical: boolean,
  x0: number, y0: number, w: number, h: number,
  counter: number, depth: number, code: string,
): OptTreeResult {
  let result = '';
  const mapping = new Map<number, string>();

  const childCodeA = CUT_CODES[depth + 1] ?? 'Q';
  const childCodeB = CUT_CODES[depth + 2] ?? 'Q';
  const qOverflow = childCodeA === childCodeB;

  if (vertical) {
    const sorted = [...groups].sort((a, b) => Math.min(...a.map((p) => p.x)) - Math.min(...b.map((p) => p.x)));
    let offset = x0;

    for (let i = 0; i < sorted.length; i++) {
      const group = sorted[i];
      const groupStart = Math.min(...group!.map((p) => p.x));

      if (groupStart > offset + TOL) {
        const gap = groupStart - offset;
        const gapCode = code === 'Q' ? 'q' : code;
        result += `${gapCode}${dimToHex(gap)}`;
        offset = groupStart;
      }

      const boundaryDim = i < sorted.length - 1
        ? Math.max(...group!.map((p) => p.x + p.width)) - offset
        : (x0 + w) - offset;

      let stripDim = boundaryDim;
      if (qOverflow && group!.length === 1) stripDim = group![0]!.width!;

      const sub = buildOptTree(group!, offset, y0, stripDim, h, counter, depth + 1);
      result += `${code}${dimToHex(stripDim)}${sub.tree}`;
      sub.mapping.forEach((v, k) => mapping.set(k, v));
      counter = sub.nextCounter;
      offset += boundaryDim;
    }
  } else {
    const sorted = [...groups].sort((a, b) => Math.min(...a.map((p) => p.y)) - Math.min(...b.map((p) => p.y)));
    let offset = y0;

    for (let i = 0; i < sorted.length; i++) {
      const group = sorted[i];
      const groupStart = Math.min(...group!.map((p) => p.y));

      if (groupStart > offset + TOL) {
        const gap = groupStart - offset;
        const gapCode = code === 'Q' ? 'q' : code;
        result += `${gapCode}${dimToHex(gap)}`;
        offset = groupStart;
      }

      const boundaryDim = i < sorted.length - 1
        ? Math.max(...group!.map((p) => p.y + p.height)) - offset
        : (y0 + h) - offset;

      let stripDim = boundaryDim;
      if (qOverflow && group!.length === 1) stripDim = group![0]!.height!;

      const sub = buildOptTree(group!, x0, offset, w, stripDim, counter, depth + 1);
      result += `${code}${dimToHex(stripDim)}${sub.tree}`;
      sub.mapping.forEach((v, k) => mapping.set(k, v));
      counter = sub.nextCounter;
      offset += boundaryDim;
    }
  }

  return { tree: result, nextCounter: counter, mapping };
}

/**
 * 递归构建 OPT 切割树字符串（多路分割版本）。
 * depth 偶数: 优先垂直; 奇数: 优先水平
 */
export function buildOptTree(
  pieces: LayoutPiece[],
  x0: number, y0: number, w: number, h: number,
  counter: number, depth = 0,
): OptTreeResult {
  if (!pieces.length) return { tree: '', nextCounter: counter, mapping: new Map() };

  const code = getCode(depth);
  const preferVertical = depth % 2 === 0;

  // 单件
  if (pieces.length === 1) {
    const p = pieces[0];
    const localId = counter;
    const pieceNode = `N${localId.toString(16).toUpperCase()}`;

    let gapPrefix = '';
    const gapCode = code === 'Q' ? 'q' : code;
    if (preferVertical && p!.x > x0 + TOL) {
      gapPrefix = `${gapCode}${dimToHex(p!.x - x0)}`;
    } else if (!preferVertical && p!.y > y0 + TOL) {
      gapPrefix = `${gapCode}${dimToHex(p!.y - y0)}`;
    }

    // 切品恰好填满区域
    if (!gapPrefix && Math.abs(p!.width - w) <= TOL && Math.abs(p!.height - h) <= TOL) {
      return { tree: pieceNode, nextCounter: counter + 1, mapping: new Map([[localId, p!.id]]) };
    }

    const codeA = getCode(depth);
    const codeB = getCode(depth + 1);

    let result: string;
    if (codeA === codeB) {
      result = preferVertical
        ? `${codeA}${dimToHex(p!.width)}${pieceNode}`
        : `${codeA}${dimToHex(p!.height)}${pieceNode}`;
    } else {
      result = preferVertical
        ? `${codeA}${dimToHex(p!.width)}${codeB}${dimToHex(p!.height)}${pieceNode}`
        : `${codeA}${dimToHex(p!.height)}${codeB}${dimToHex(p!.width)}${pieceNode}`;
    }

    return { tree: gapPrefix + result, nextCounter: counter + 1, mapping: new Map([[localId, p!.id]]) };
  }

  // 1. 首选方向多路分割
  let groups = findCutGroups(pieces, preferVertical);
  if (groups) {
    return buildMultiwayStrips(groups, preferVertical, x0, y0, w, h, counter, depth, code);
  }

  // 2. 非首选方向（包装一层校正 depth/code 对齐）
  const nextCode = getCode(depth + 1);
  groups = findCutGroups(pieces, !preferVertical);
  if (groups) {
    const inner = buildMultiwayStrips(groups, !preferVertical, x0, y0, w, h, counter, depth + 1, nextCode);
    const wrapper = preferVertical
      ? `${code}${dimToHex(w)}${inner.tree}`
      : `${code}${dimToHex(h)}${inner.tree}`;
    return { tree: wrapper, nextCounter: inner.nextCounter, mapping: inner.mapping };
  }

  // 3. Fallback: 逐个包装
  let result = '';
  const mapping = new Map<number, string>();
  const codeA = getCode(depth);
  const codeB = getCode(depth + 1);

  const sorted = [...pieces].sort((a, b) => a.x - b.x || a.y - b.y);
  for (const p of sorted) {
    const localId = counter;
    const nNode = `N${localId.toString(16).toUpperCase()}`;
    if (codeA === codeB) {
      result += preferVertical
        ? `${codeA}${dimToHex(p.width)}${nNode}`
        : `${codeA}${dimToHex(p.height)}${nNode}`;
    } else if (preferVertical) {
      result += `${codeA}${dimToHex(p.width)}${codeB}${dimToHex(p.height)}${nNode}`;
    } else {
      result += `${codeA}${dimToHex(p.height)}${codeB}${dimToHex(p.width)}${nNode}`;
    }
    mapping.set(localId, p.id);
    counter++;
  }

  return { tree: result, nextCounter: counter, mapping };
}
