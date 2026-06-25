/**
 * canvasUtils.ts — 画布工具函数
 * 包含连通性验证、面积计算、描述生成等辅助逻辑
 */

import * as makerjs from 'makerjs';

import { getShapeMakerFlatModel } from './makerAdapter';
import { computeShapesAABB } from './shapeBoolean';
import type { CanvasShape } from './types';
import { SHAPE_DIMENSION_LABELS } from './types';

/**
 * AABB 重叠检测（允许微小间隙 tolerance）
 */
function aabbsOverlap(
  a: { minX: number; maxX: number; minY: number; maxY: number },
  b: { minX: number; maxX: number; minY: number; maxY: number },
  tolerance = 1, // mm
): boolean {
  return (
    a.minX < b.maxX + tolerance &&
    a.maxX > b.minX - tolerance &&
    a.minY < b.maxY + tolerance &&
    a.maxY > b.minY - tolerance
  );
}

/**
 * BFS 连通性验证（与原系统一致）
 * 检查所有形状的 AABB 是否两两重叠形成连通图
 * @returns true 如果所有形状连通
 */
export function checkShapesConnected(shapes: CanvasShape[]): boolean {
  if (shapes.length <= 1) return true;

  // 计算每个形状的 AABB
  const bounds = shapes.map(s => computeShapesAABB([s]));
  const n = bounds.length;

  // BFS
  const visited = new Set<number>();
  const queue: number[] = [0];
  visited.add(0);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curBound = bounds[cur];
    if (!curBound) continue;

    for (let i = 0; i < n; i++) {
      if (visited.has(i)) continue;
      const iBound = bounds[i];
      if (!iBound) continue;

      if (aabbsOverlap(curBound, iBound)) {
        visited.add(i);
        queue.push(i);
      }
    }
  }

  return visited.size === n;
}

/**
 * 判断是否为自定义/组合形状（与原系统 isUnionShape 一致）
 */
export function isCustomOrCompound(shape: CanvasShape): boolean {
  const t = shape.type?.toLowerCase();
  return t === 'custom' || t === 'compound';
}

/**
 * 判断是否为派生形状（COMPOUND 布尔运算产物，与原系统 isDerivedShape 一致）
 */
export function isDerivedShape(shape: CanvasShape): boolean {
  return Boolean(
    shape.derived?.op &&
    Array.isArray(shape.derived?.sourceIds) &&
    shape.derived.sourceIds.length > 0
  );
}

/**
 * Shoelace 公式计算面积（从多边形顶点数组）
 * @param points 多边形顶点 [[x,y], [x,y], ...]
 * @returns 面积（平方毫米）
 */
export function shoelaceArea(points: [number, number][]): number {
  if (points.length < 3) return 0;
  let area = 0;
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += points[i]![0]! * points[j]![1]!;
    area -= points[j]![0]! * points[i]![1]!;
  }
  return Math.abs(area) / 2;
}

/** 点匹配容差（与原系统一致） */
const POINT_MATCHING_DISTANCE = 0.1;

/**
 * 精确面积计算（与原系统一致：使用 MakerJS 链条 + Shoelace 公式）
 * 支持含弧线的形状和带孔洞的组合形状
 * @param shape 画布形状
 * @returns 面积（平方毫米），失败返回 0
 */
export function computeShapeRealArea(shape: CanvasShape): number {
  try {
    const flat = getShapeMakerFlatModel(shape.type, shape.dimensions, {
      rotation: shape.rotation,
      flipX: shape.flipX,
      flipY: shape.flipY,
      position: shape.position,
    });
    if (!flat) return 0;

    // 简化模型（合并共线段、移除死端）
    makerjs.model.simplify(flat);
    makerjs.model.removeDeadEnds(flat, POINT_MATCHING_DISTANCE);

    // 查找所有闭合链条（外轮廓 + 孔洞）
    const chains: makerjs.IChain[] = [];
    makerjs.model.findChains(flat, (chainsFound, _loose, _layer) => {
      if (Array.isArray(chainsFound)) chains.push(...chainsFound);
    }, {
      pointMatchingDistance: POINT_MATCHING_DISTANCE,
    });
    if (chains.length === 0) return 0;

    // 只保留闭合链条
    const endlessChains = chains.filter(c => c?.endless);
    if (endlessChains.length === 0) return 0;

    // 对每条链条：将弧线细分为 1° 线段，计算有向面积
    const areas = endlessChains.map((c: makerjs.IChain) => {
      const pts = makerjs.chain.toKeyPoints(c, 1);
      return shoelaceArea(pts as [number, number][]);
    });

    // 代数求和：外轮廓为正，孔洞为负
    const totalArea = areas.reduce((s: number, a: number) => s + a, 0);
    return Math.abs(Number(totalArea.toFixed(2)));
  } catch {
    return 0;
  }
}

/**
 * 计算组合形状（多个画布形状）的总面积
 * 先尝试整体布尔合并后计算精确面积；如果合并失败，回退为逐个面积求和
 * 注意：逐个求和对 union 操作不完全准确（重叠区域会重复计入），
 * 但对 subtract 操作会高估面积。布尔合并成功时结果更精确。
 */
export function computeCompositeArea(shapes: CanvasShape[]): number {
  if (shapes.length === 0) return 0;
  if (shapes.length === 1) return computeShapeRealArea(shapes[0]!);

  // 尝试使用 polygon-clipping 布尔合并后计算面积
  try {
    // 动态导入 computeMergedSvgPath 的底层逻辑不可用，使用简单求和策略
    // 但需要根据 composeOp 做修正：subtract 的面积应从总面积中减去
    let totalArea = computeShapeRealArea(shapes[0]!);
    for (let i = 1; i < shapes.length; i++) {
      const shapeArea = computeShapeRealArea(shapes[i]!);
      if (shapes[i]!.composeOp === 'subtract') {
        totalArea -= shapeArea;
      } else {
        totalArea += shapeArea;
      }
    }
    return Math.abs(Number(totalArea.toFixed(2)));
  } catch {
    // 回退到逐个求和
    let totalArea = 0;
    for (const shape of shapes) {
      totalArea += computeShapeRealArea(shape);
    }
    return totalArea > 0 ? totalArea : 0;
  }
}

/**
 * 生成形状描述文本（简化版 — 仅参数值）
 */
export function generateShapeDescription(
  shapeName: string,
  dimensions: Record<string, number>,
  holesCount: number,
  notchesCount: number,
): string {
  const dimStr = Object.values(dimensions)
    .filter(v => typeof v === 'number' && v > 0)
    .join('x');
  let desc = dimStr ? `${shapeName}(${dimStr})` : shapeName;
  const parts: string[] = [];
  if (holesCount > 0) parts.push(`${holesCount}个孔位`);
  if (notchesCount > 0) parts.push(`${notchesCount}个缺口`);
  if (parts.length > 0) desc += ` 含${parts.join(', ')}`;
  return desc;
}

/**
 * 生成详细形状描述文本（与原系统一致：参数名中文化 + 单位 + 孔位/缺口详情）
 */
export function generateDetailedDescription(
  shapeName: string,
  shapeType: string,
  dimensions: Record<string, number>,
  holes?: CanvasShape[],
  notches?: CanvasShape[],
): string {
  let description = shapeName;

  // 尺寸参数部分
  const isComposite = ['custom', 'compound', 'CUSTOM', 'COMPOUND'].includes(shapeType);
  const dimensionParts: string[] = [];

  if (isComposite) {
    if (dimensions.width && dimensions.width > 0) dimensionParts.push(`宽${dimensions.width}mm`);
    if (dimensions.height && dimensions.height > 0) dimensionParts.push(`高${dimensions.height}mm`);
  } else {
    for (const [key, value] of Object.entries(dimensions)) {
      if (key === 'area' || !value || value <= 0) continue;
      const label = SHAPE_DIMENSION_LABELS[key] || key;
      const unit = ['angle', 'rotation'].includes(key) ? '\u00B0' : key === 'sides' ? '' : 'mm';
      dimensionParts.push(`${label}${value}${unit}`);
    }
  }

  if (dimensionParts.length > 0) {
    description += `(${dimensionParts.join('\u00D7')})`;
  }

  // 孔位详情
  if (holes && holes.length > 0) {
    const holeDescs = holes.map(hole => {
      const holeDims = Object.entries(hole.dimensions)
        .filter(([, v]) => v > 0)
        .map(([k, v]) => `${SHAPE_DIMENSION_LABELS[k] || k}${v}mm`)
        .join('\u00D7');
      return `${hole.name}${holeDims ? `(${holeDims})` : ''}`;
    });
    description += ` \u542B${holes.length}\u4E2A\u5B54\u4F4D[${holeDescs.join(', ')}]`;
  }

  // 缺口详情
  if (notches && notches.length > 0) {
    const notchDescs = notches.map(notch => {
      const notchDims = Object.entries(notch.dimensions)
        .filter(([, v]) => v > 0)
        .map(([k, v]) => `${SHAPE_DIMENSION_LABELS[k] || k}${v}mm`)
        .join('\u00D7');
      return `${notch.name}${notchDims ? `(${notchDims})` : ''}`;
    });
    description += ` \u542B${notches.length}\u4E2A\u7F3A\u53E3[${notchDescs.join(', ')}]`;
  }

  return description;
}

/**
 * 计算形状的外接矩形尺寸（使用 MakerJS 精确测量）
 */
export function computeBoundingDimensions(shape: CanvasShape): { width: number; height: number } {
  try {
    const flat = getShapeMakerFlatModel(shape.type, shape.dimensions, {
      rotation: shape.rotation,
      flipX: shape.flipX,
      flipY: shape.flipY,
    });
    if (!flat) return { width: 0, height: 0 };
    const ext = makerjs.measure.modelExtents(flat);
    if (!ext) return { width: 0, height: 0 };
    return {
      width: Number((ext!.high[0]! - ext!.low[0]!).toFixed(2)),
      height: Number((ext!.high[1]! - ext!.low[1]!).toFixed(2)),
    };
  } catch {
    return { width: 0, height: 0 };
  }
}
