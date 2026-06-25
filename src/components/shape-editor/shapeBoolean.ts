/**
 * shapeBoolean.ts
 * SVG 路径解析 → 多边形转换 → 布尔运算（合并/相减）→ SVG 路径输出
 * 用于将画布上多个图形合并渲染为一个组合图形
 */
import polygonClipping, { type MultiPolygon, type Polygon, type Ring, type Pair } from 'polygon-clipping';

import { generateDynamicSvgPath } from './makerAdapter';
import type { CanvasShape, SizeCardSnapshot } from './types';

/* ============================================================
   1. SVG Path 解析器
   ============================================================ */

interface SvgCmd {
  type: string;          // M L H V A Q C Z (大写 = 绝对坐标)
  values: number[];
}

/** 将 SVG path d 属性字符串解析为命令数组 */
function parseSvgPath(d: string): SvgCmd[] {
  const commands: SvgCmd[] = [];
  // 匹配命令字母后面跟的所有数值
  const re = /([MmLlHhVvAaQqCcZz])([^MmLlHhVvAaQqCcZz]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(d)) !== null) {
    const type = m[1];
    const rawNums = m[2]!.trim();
    const values: number[] = [];
    if (rawNums) {
      // 处理逗号、空格、负号分隔的数字
      const numRe = /-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi;
      let nm: RegExpExecArray | null;
      while ((nm = numRe.exec(rawNums)) !== null) {
        values.push(parseFloat(nm[0]));
      }
    }
    commands.push({ type: type!, values });
  }
  return commands;
}

/* ============================================================
   2. 圆弧 → 多段线近似
   ============================================================ */

/** SVG Arc 参数转换为中心参数化 (center, startAngle, endAngle, rx, ry, rotation) */
function arcToCenterParam(
  x1: number, y1: number,
  rx: number, ry: number,
  phi: number, // rotation in degrees
  fa: number,  // large-arc flag
  fs: number,  // sweep flag
  x2: number, y2: number,
) {
  // 参考 W3C SVG 规范 F.6
  const cosPhi = Math.cos(phi * Math.PI / 180);
  const sinPhi = Math.sin(phi * Math.PI / 180);

  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cosPhi * dx + sinPhi * dy;
  const y1p = -sinPhi * dx + cosPhi * dy;

  let rxSq = rx * rx;
  let rySq = ry * ry;
  const x1pSq = x1p * x1p;
  const y1pSq = y1p * y1p;

  // 校正半径
  const lambda = x1pSq / rxSq + y1pSq / rySq;
  if (lambda > 1) {
    const s = Math.sqrt(lambda);
    rx *= s; ry *= s;
    rxSq = rx * rx; rySq = ry * ry;
  }

  const num = Math.max(0, rxSq * rySq - rxSq * y1pSq - rySq * x1pSq);
  const den = rxSq * y1pSq + rySq * x1pSq;
  let sq = den === 0 ? 0 : Math.sqrt(num / den);
  if (fa === fs) sq = -sq;

  const cxp = sq * rx * y1p / ry;
  const cyp = -sq * ry * x1p / rx;

  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;

  const theta1 = Math.atan2((y1p - cyp) / ry, (x1p - cxp) / rx);
  let dTheta = Math.atan2((-y1p - cyp) / ry, (-x1p - cxp) / rx) - theta1;

  if (fs === 0 && dTheta > 0) dTheta -= 2 * Math.PI;
  if (fs === 1 && dTheta < 0) dTheta += 2 * Math.PI;

  return { cx, cy, rx, ry, theta1, dTheta, phi };
}

/** 将圆弧近似为多边形点 */
function arcToPoints(
  x1: number, y1: number,
  rx: number, ry: number,
  rotation: number, fa: number, fs: number,
  x2: number, y2: number,
  segments = 32,
): Pair[] {
  if (rx === 0 || ry === 0) return [[x2, y2]];

  const { cx, cy, rx: arx, ry: ary, theta1, dTheta, phi } = arcToCenterParam(
    x1, y1, Math.abs(rx), Math.abs(ry), rotation, fa, fs, x2, y2,
  );
  const cosPhi = Math.cos(phi * Math.PI / 180);
  const sinPhi = Math.sin(phi * Math.PI / 180);
  const n = Math.max(segments, Math.ceil(Math.abs(dTheta) / (Math.PI / 16)));
  const points: Pair[] = [];

  for (let i = 1; i <= n; i++) {
    const t = theta1 + dTheta * (i / n);
    const cosT = Math.cos(t);
    const sinT = Math.sin(t);
    const x = cosPhi * arx * cosT - sinPhi * ary * sinT + cx;
    const y = sinPhi * arx * cosT + cosPhi * ary * sinT + cy;
    points.push([x, y]);
  }
  return points;
}

/* ============================================================
   3. 二次/三次贝塞尔 → 多段线近似
   ============================================================ */

function quadBezierToPoints(
  x0: number, y0: number,
  cx: number, cy: number,
  x1: number, y1: number,
  segments = 16,
): Pair[] {
  const pts: Pair[] = [];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const u = 1 - t;
    const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
    const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    pts.push([x, y]);
  }
  return pts;
}

function cubicBezierToPoints(
  x0: number, y0: number,
  cx1: number, cy1: number,
  cx2: number, cy2: number,
  x1: number, y1: number,
  segments = 16,
): Pair[] {
  const pts: Pair[] = [];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const u = 1 - t;
    const x = u * u * u * x0 + 3 * u * u * t * cx1 + 3 * u * t * t * cx2 + t * t * t * x1;
    const y = u * u * u * y0 + 3 * u * u * t * cy1 + 3 * u * t * t * cy2 + t * t * t * y1;
    pts.push([x, y]);
  }
  return pts;
}

/* ============================================================
   4. SVG Path → 多边形点集
   ============================================================ */

/** 将 SVG path d 字符串转为多边形环数组（支持 M/L/H/V/A/Q/C/Z） */
function svgPathToRings(d: string): Ring[] {
  const cmds = parseSvgPath(d);
  const rings: Ring[] = [];
  let currentRing: Pair[] = [];
  let cx = 0, cy = 0; // 当前点
  let sx = 0, sy = 0; // 子路径起点

  for (const cmd of cmds) {
    const { type, values } = cmd;
    const upper = type.toUpperCase();
    const isRel = type !== upper;

    switch (upper) {
      case 'M': {
        // 如果当前环非空，保存并开始新环
        if (currentRing.length > 0) {
          rings.push(currentRing);
          currentRing = [];
        }
        // M 可以有多组坐标，第一组是 moveTo，后续是隐式 lineTo
        for (let i = 0; i < values.length; i += 2) {
          const x = isRel ? cx + values[i]! : values[i]!;
          const y = isRel ? cy + values[i + 1]! : values[i + 1]!;
          if (i === 0) {
            sx = x!; sy = y!;
          }
          currentRing.push([x, y]);
          cx = x!; cy = y!;
        }
        break;
      }
      case 'L': {
        for (let i = 0; i < values.length; i += 2) {
          const x = isRel ? cx + values[i]! : values[i]!;
          const y = isRel ? cy + values[i + 1]! : values[i + 1]!;
          currentRing.push([x, y]);
          cx = x!; cy = y!;
        }
        break;
      }
      case 'H': {
        for (const v of values) {
          const x = isRel ? cx + v : v;
          currentRing.push([x, cy]);
          cx = x;
        }
        break;
      }
      case 'V': {
        for (const v of values) {
          const y = isRel ? cy + v : v;
          currentRing.push([cx, y]);
          cy = y;
        }
        break;
      }
      case 'A': {
        // A rx ry rotation large-arc sweep x y
        for (let i = 0; i + 6 < values.length; i += 7) {
          const rx = values[i], ry = values[i + 1], rot = values[i + 2];
          const fa = values[i + 3], fs = values[i + 4];
          const x = isRel ? cx + values[i + 5]! : values[i + 5];
          const y = isRel ? cy + values[i + 6]! : values[i + 6];
          const pts = arcToPoints(cx, cy, rx!, ry!, rot!, fa!, fs!, x!, y!);
          currentRing.push(...pts);
          cx = x!; cy = y!;
        }
        break;
      }
      case 'Q': {
        for (let i = 0; i + 3 < values.length; i += 4) {
          const qcx = isRel ? cx + values[i]! : values[i];
          const qcy = isRel ? cy + values[i + 1]! : values[i + 1];
          const x = isRel ? cx + values[i + 2]! : values[i + 2];
          const y = isRel ? cy + values[i + 3]! : values[i + 3];
          const pts = quadBezierToPoints(cx, cy, qcx!, qcy!, x!, y!);
          currentRing.push(...pts);
          cx = x!; cy = y!;
        }
        break;
      }
      case 'C': {
        for (let i = 0; i + 5 < values.length; i += 6) {
          const cx1 = isRel ? cx + values[i]! : values[i];
          const cy1 = isRel ? cy + values[i + 1]! : values[i + 1];
          const cx2 = isRel ? cx + values[i + 2]! : values[i + 2];
          const cy2 = isRel ? cy + values[i + 3]! : values[i + 3];
          const x = isRel ? cx + values[i + 4]! : values[i + 4];
          const y = isRel ? cy + values[i + 5]! : values[i + 5];
          const pts = cubicBezierToPoints(cx, cy, cx1!, cy1!, cx2!, cy2!, x!, y!);
          currentRing.push(...pts);
          cx = x!; cy = y!;
        }
        break;
      }
      case 'Z': {
        // 闭合路径 — 回到子路径起点
        if (currentRing.length > 0) {
          // 确保闭合
          const first = currentRing[0];
          const last = currentRing[currentRing.length - 1];
          if (Math.abs(first![0] - last![0]) > 0.01 || Math.abs(first![1] - last![1]) > 0.01) {
            currentRing.push([first![0], first![1]]);
          }
          rings.push(currentRing);
          currentRing = [];
        }
        cx = sx; cy = sy;
        break;
      }
    }
  }

  // 未闭合的剩余点
  if (currentRing.length > 1) {
    rings.push(currentRing);
  }

  return rings;
}

/* ============================================================
   5. 尺寸参数 → 真实包围盒
   ============================================================ */

/** 根据图形类型和尺寸参数，计算真实世界包围盒大小 (mm) */
export function dimensionsToSize(
  type: string,
  dims: Record<string, number>,
): { w: number; h: number } {
  switch (type) {
    // Width + Height
    case 'rectangle': case 'rectangle_p': case 'roundedRectangle':
    case 'freePolygon': case 'isoscelesTriangle':
    case 'ellipse': case 'ellipseHalf': case 'ellipseHalfVertical':
    case 'ellipseQuarter': case 'arch':
    case 'concave': case 'convex': case 'triangleTop':
      return { w: dims.width ?? 100, h: dims.height ?? 80 };

    case 'square':
      return { w: dims.width ?? 80, h: dims.width ?? 80 };

    // Side-length (isotropic)
    case 'diamond': case 'pentagon': case 'hexagon': case 'octagon':
    case 'regularPolygon': case 'equilateralTriangle':
      return { w: dims.sideLength ?? 50, h: dims.sideLength ?? 50 };

    // Triangle with sides
    case 'triangle': case 'triangle_t':
      return { w: dims.a ?? 100, h: dims.b ?? 100 };
    case 'rightTriangle': case 'rightTriangle_t':
      return { w: dims.a ?? 80, h: dims.b ?? 60 };

    // Radius (circle family)
    case 'circle':
      return { w: (dims.radius ?? 50) * 2, h: (dims.radius ?? 50) * 2 };
    case 'circleHalf':
      return { w: (dims.radius ?? 50) * 2, h: dims.radius ?? 50 };
    case 'circleQuarter': case 'circleSixth':
      return { w: dims.radius ?? 50, h: dims.radius ?? 50 };

    // Outer radius (ring family)
    case 'ring':
      return { w: (dims.outerRadius ?? 60) * 2, h: (dims.outerRadius ?? 60) * 2 };
    case 'ringHalf':
      return { w: (dims.outerRadius ?? 60) * 2, h: dims.outerRadius ?? 60 };
    case 'ringQuarter': case 'ringSixth':
      return { w: dims.outerRadius ?? 60, h: dims.outerRadius ?? 60 };

    // Trapezoid (horizontal)
    case 'trapezoid': case 'trapezoid1': case 'trapezoid3':
    case 'trapezoid5': case 'trapezoid7':
      return {
        w: Math.max(dims.topBase ?? 60, dims.bottomBase ?? 100),
        h: dims.height ?? 80,
      };
    // Trapezoid (vertical / rotated 90deg)
    case 'trapezoid2': case 'trapezoid4':
    case 'trapezoid6': case 'trapezoid8':
      return {
        w: dims.height ?? 80,
        h: Math.max(dims.topBase ?? 60, dims.bottomBase ?? 100),
      };

    // Notch shapes
    case 'notch1': case 'notch2': case 'notch3': case 'notch4':
      return { w: dims.outerWidth ?? 120, h: dims.outerHeight ?? 100 };

    // Hole shapes
    case 'hole_circle':
      return { w: (dims.radius ?? 10) * 2, h: (dims.radius ?? 10) * 2 };
    case 'hole_triangle':
      return { w: dims.a ?? 20, h: dims.b ?? 20 };
    case 'hole_rightTriangle':
      return { w: dims.a ?? 20, h: dims.b ?? 20 };
    case 'hole_cornerCutRect':
      return { w: dims.width ?? 20, h: dims.height ?? 15 };

    // Notch mode shapes
    case 'notch_arc': case 'notch_rect': case 'notch_triangle':
      return { w: dims.width ?? 20, h: dims.height ?? 5 };

    default:
      return { w: dims.width ?? 100, h: dims.height ?? 80 };
  }
}

/* ============================================================
   6. 坐标变换: viewBox → 世界坐标
   ============================================================ */

/**
 * 直接变换 rings 到世界坐标（用于 MakerJS 动态路径）
 * MakerJS 生成的路径已经是实际毫米尺寸，不需要 viewBox 缩放，
 * 但需要：居中 + 翻转 + 旋转 + 平移
 */
function transformRingsToWorldDirect(
  rings: Ring[],
  shape: CanvasShape,
): Ring[] {
  // 先计算 rings 的 AABB 以确定中心偏移
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const ring of rings) {
    for (const pt of ring) {
      if (pt[0] < minX) minX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] > maxY) maxY = pt[1];
    }
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  const { position, flipX, flipY, rotation } = shape;
  const rotRad = (rotation || 0) * Math.PI / 180;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);

  return rings.map(ring =>
    ring.map((pt): Pair => {
      // 1. 居中（以 AABB 中心为原点）
      let lx = pt[0] - cx;
      let ly = pt[1] - cy;

      // 2. 翻转
      if (flipX) lx = -lx;
      if (flipY) ly = -ly;

      // 3. 旋转
      const rx = cosR * lx - sinR * ly;
      const ry = sinR * lx + cosR * ly;

      // 4. 平移到世界坐标
      return [rx + position.x, ry + position.y];
    })
  );
}

/* ============================================================
   6. 多边形 → SVG Path
   ============================================================ */

/** 将 MultiPolygon 转为 SVG path d 字符串 */
function multiPolygonToSvgPath(mp: MultiPolygon): string {
  const parts: string[] = [];
  for (const polygon of mp) {
    for (const ring of polygon) {
      if (ring.length < 3) continue;
      const cmds: string[] = [];
      cmds.push(`M${ring[0]![0]!.toFixed(2)!},${ring[0]![1]!.toFixed(2)!}`);
      for (let i = 1; i < ring.length; i++) {
        cmds.push(`L${ring[i]![0]!.toFixed(2)!},${ring[i]![1]!.toFixed(2)!}`);
      }
      cmds.push('Z');
      parts.push(cmds.join(' '));
    }
  }
  return parts.join(' ');
}

/* ============================================================
   7. 公共 API: 计算合并后的 SVG 路径
   ============================================================ */

/**
 * 将静态 SVG 路径的 rings 从 viewBox 坐标缩放到真实毫米尺寸
 * 基于 rings 自身 AABB → dimensionsToSize 目标尺寸，确保与 MakerJS 动态路径坐标一致
 */
function scaleRingsToRealSize(rings: Ring[], shape: CanvasShape): Ring[] {
  // 计算 rings 的 AABB
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const ring of rings) {
    for (const pt of ring) {
      if (pt[0] < minX) minX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] > maxY) maxY = pt[1];
    }
  }
  const ringsW = maxX - minX;
  const ringsH = maxY - minY;
  if (ringsW < 1e-6 || ringsH < 1e-6) return rings;

  // 目标尺寸（真实毫米）
  const realSize = dimensionsToSize(shape.type, shape.dimensions);
  const scaleX = realSize.w / ringsW;
  const scaleY = realSize.h / ringsH;

  const ringsCx = (minX + maxX) / 2;
  const ringsCy = (minY + maxY) / 2;

  return rings.map(ring =>
    ring.map((pt): Pair => [
      (pt[0] - ringsCx) * scaleX + ringsCx,
      (pt[1] - ringsCy) * scaleY + ringsCy,
    ])
  );
}

/**
 * 统一获取形状在世界坐标中的 rings（所有需要世界坐标的地方都使用此函数）
 * 始终使用 transformRingsToWorldDirect，静态 SVG 路径先缩放到真实毫米尺寸
 */
function shapeToWorldRings(shape: CanvasShape): Ring[] {
  let svgPath = shape.svgPath;
  const dynamicPath = generateDynamicSvgPath(shape.type, shape.dimensions);
  if (dynamicPath) {
    svgPath = dynamicPath;
  }
  let rings = svgPathToRings(svgPath);
  if (!dynamicPath) {
    rings = scaleRingsToRealSize(rings, shape);
  }
  return transformRingsToWorldDirect(rings, shape);
}

/**
 * 将一个 CanvasShape 转为 polygon-clipping 所需的 MultiPolygon 格式
 * 始终使用 transformRingsToWorldDirect（AABB 居中 + flip/rotate/translate），
 * 确保所有形状使用相同的坐标管道，避免动态/静态路径混合时的坐标系不匹配问题
 */
function shapeToMultiPolygon(shape: CanvasShape): MultiPolygon {
  const worldRings = shapeToWorldRings(shape);

  // 确保每个 ring 至少有 3 个不同点
  const validRings = worldRings.filter(r => r.length >= 3);

  if (validRings.length === 0) return [];

  // 第一个 ring 是外环，后续是内孔
  const polygon: Polygon = validRings;
  return [polygon];
}

/**
 * 计算画布上所有形状的布尔合并路径
 * @returns 合并后的 SVG path d 字符串，如果无法合并则返回 null
 */
export function computeMergedSvgPath(shapes: CanvasShape[]): string | null {
  if (shapes.length === 0) return null;
  if (shapes.length === 1) {
    // 单个形状直接转换为世界坐标路径
    const mp = shapeToMultiPolygon(shapes[0]!);
    if (mp.length === 0) return null;
    return multiPolygonToSvgPath(mp);
  }

  try {
    // 第一个形状作为基础
    let result: MultiPolygon = shapeToMultiPolygon(shapes[0]!);
    if (result.length === 0) return null;

    // 依次合并/相减后续形状
    for (let i = 1; i < shapes.length; i++) {
      const shapeMp = shapeToMultiPolygon(shapes[i]!);
      if (shapeMp.length === 0) continue;

      if (shapes[i]!.composeOp === 'subtract') {
        result = polygonClipping.difference(result, shapeMp);
      } else {
        result = polygonClipping.union(result, shapeMp);
      }
    }

    if (result.length === 0) return null;
    return multiPolygonToSvgPath(result);
  } catch {
    // 布尔运算失败时返回 null
    return null;
  }
}

/**
 * 计算组合图形外轮廓的边长列表（与原系统 extractEdgeDimensions 对应）
 * 将合并后多边形的外轮廓连续共线线段合并为逻辑边，返回显著边长列表（降序）
 */
export function computeCompositeEdgeLengths(shapes: CanvasShape[]): number[] {
  if (shapes.length < 2) return [];
  try {
    let result: MultiPolygon = shapeToMultiPolygon(shapes[0]!);
    if (result.length === 0) return [];
    for (let i = 1; i < shapes.length; i++) {
      const shapeMp = shapeToMultiPolygon(shapes[i]!);
      if (shapeMp.length === 0) continue;
      if (shapes[i]!.composeOp === 'subtract') {
        result = polygonClipping.difference(result, shapeMp);
      } else {
        result = polygonClipping.union(result, shapeMp);
      }
    }

    const allEdges: number[] = [];
    for (const polygon of result) {
      const outerRing = polygon[0];
      if (!outerRing || outerRing.length < 3) continue;

      // 计算每个线段的长度和方向角
      const segments: { len: number; angle: number }[] = [];
      for (let i = 0; i < outerRing.length; i++) {
        const next = (i + 1) % outerRing.length;
        const dx = outerRing[next]![0]! - outerRing[i]![0]!;
        const dy = outerRing[next]![1]! - outerRing[i]![1]!;
        const len = Math.sqrt(dx * dx + dy * dy);
        if (len < 0.01) continue;
        segments.push({ len, angle: Math.atan2(dy, dx) });
      }
      if (segments.length === 0) continue;

      // 合并连续共线线段（角度容差 ~5°）
      const ANGLE_TOL = 0.087;
      const merged: number[] = [];
      let accLen = segments[0]!.len;
      let curAngle = segments[0]!.angle;

      for (let i = 1; i < segments.length; i++) {
        let diff = segments[i]!.angle - curAngle;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        if (Math.abs(diff) < ANGLE_TOL) {
          accLen += segments[i]!.len;
        } else {
          if (accLen >= 2) merged.push(Number(accLen.toFixed(1)));
          accLen = segments[i]!.len;
          curAngle = segments[i]!.angle;
        }
      }
      if (accLen >= 2) merged.push(Number(accLen.toFixed(1)));

      allEdges.push(...merged);
    }

    return allEdges.sort((a, b) => b - a);
  } catch {
    return [];
  }
}

/**
 * 计算合并后图形的包围盒（用于视图适配）
 */
export function computeMergedBBox(shapes: CanvasShape[]): { x: number; y: number; width: number; height: number } | null {
  if (shapes.length === 0) return null;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

  for (const shape of shapes) {
    const worldRings = shapeToWorldRings(shape);
    for (const ring of worldRings) {
      for (const pt of ring) {
        if (pt[0] < minX) minX = pt[0];
        if (pt[1] < minY) minY = pt[1];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[1] > maxY) maxY = pt[1];
      }
    }
  }

  if (!isFinite(minX)) return null;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/**
 * 计算单个形状在世界坐标中的轮廓 SVG path（用于选中高亮）
 */
export function shapeToWorldSvgPath(shape: CanvasShape): string | null {
  const mp = shapeToMultiPolygon(shape);
  if (mp.length === 0) return null;
  return multiPolygonToSvgPath(mp);
}

/* ============================================================
   7. Hole / Notch 辅助工具
   ============================================================ */

/* ---- 形状集合 AABB (最小外接矩形) ---- */

export interface ShapesAABB {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

/**
 * 计算一组形状的 AABB（最小外接矩形）
 * 基于实际 SVG 多边形顶点计算，确保与画布渲染一致
 */
export function computeShapesAABB(shapes: CanvasShape[]): ShapesAABB | null {
  if (shapes.length === 0) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const shape of shapes) {
    const worldRings = shapeToWorldRings(shape);
    for (const ring of worldRings) {
      for (const pt of ring) {
        if (pt[0] < minX) minX = pt[0];
        if (pt[1] < minY) minY = pt[1];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[1] > maxY) maxY = pt[1];
      }
    }
  }
  if (!isFinite(minX)) return null;
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

/**
 * 获取单个形状的实际渲染尺寸（基于 SVG 多边形顶点）
 * 与 dimensionsToSize 不同，此函数返回画布上实际可见的尺寸
 */
export function getShapeVisualSize(shape: CanvasShape): { w: number; h: number } {
  const aabb = computeShapesAABB([shape]);
  if (!aabb) return dimensionsToSize(shape.type, shape.dimensions);
  return { w: aabb.width, h: aabb.height };
}

/* ---- 多边形边界（与原系统 polygon boundary 对齐） ---- */

export type BoundarySegment = { x1: number; y1: number; x2: number; y2: number };

/**
 * 从基底形状提取合并后的多边形边界线段
 * 用于非矩形底图（三角形、多边形等）的孔位/缺口约束
 */
export function computeBaseBoundarySegments(shapes: CanvasShape[]): BoundarySegment[] | null {
  if (shapes.length === 0) return null;
  try {
    let result: MultiPolygon = shapeToMultiPolygon(shapes[0]!);
    if (result.length === 0) return null;
    for (let i = 1; i < shapes.length; i++) {
      const mp = shapeToMultiPolygon(shapes[i]!);
      if (mp.length === 0) continue;
      if (shapes[i]!.composeOp === 'subtract') {
        result = polygonClipping.difference(result, mp);
      } else {
        result = polygonClipping.union(result, mp);
      }
    }
    const segments: BoundarySegment[] = [];
    for (const polygon of result) {
      const outerRing = polygon[0];
      if (!outerRing || outerRing.length < 3) continue;
      for (let i = 0; i < outerRing.length; i++) {
        const next = (i + 1) % outerRing.length;
        segments.push({
          x1: outerRing[i]![0]!, y1: outerRing[i]![1]!,
          x2: outerRing[next]![0]!, y2: outerRing[next]![1]!,
        });
      }
    }
    return segments.length >= 3 ? segments : null;
  } catch {
    return null;
  }
}

/** 射线法判断点是否在多边形内部（与原系统 pfPointInPolygonSegs 一致） */
function pointInBoundary(px: number, py: number, segments: BoundarySegment[]): boolean {
  let crossings = 0;
  for (const { x1, y1, x2, y2 } of segments) {
    if ((y1 <= py && y2 > py) || (y2 <= py && y1 > py)) {
      const t = (py - y1) / (y2 - y1);
      if (px < x1 + t * (x2 - x1)) crossings++;
    }
  }
  return crossings % 2 === 1;
}

/** 点到线段的最近点和距离（与原系统 pfClosestPointOnSeg 一致） */
function closestPointOnSeg(px: number, py: number, seg: BoundarySegment): { x: number; y: number; dist: number } {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-10) {
    const dist = Math.sqrt((px - seg.x1) ** 2 + (py - seg.y1) ** 2);
    return { x: seg.x1, y: seg.y1, dist };
  }
  let t = ((px - seg.x1) * dx + (py - seg.y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = seg.x1 + t * dx;
  const cy = seg.y1 + t * dy;
  const dist = Math.sqrt((px - cx) ** 2 + (py - cy) ** 2);
  return { x: cx, y: cy, dist };
}

/** 检查孔位是否完全在多边形边界内（简化版：AABB 四角 + 中心点 + 边距检查） */
function isHoleInsideBoundaryPoly(
  pos: { x: number; y: number },
  hw: number, hh: number,
  segments: BoundarySegment[],
  margin: number,
): boolean {
  // 1. 中心必须在多边形内
  if (!pointInBoundary(pos.x, pos.y, segments)) return false;
  // 2. 对每条边，检查方向依赖的支撑距离（与原系统 pfHoleInsideBoundary 一致）
  for (const seg of segments) {
    const cp = closestPointOnSeg(pos.x, pos.y, seg);
    if (cp.dist < 1e-9) return false; // 中心在边线上
    const ux = (cp.x - pos.x) / cp.dist;
    const uy = (cp.y - pos.y) / cp.dist;
    // 方向依赖支撑距离：AABB 在方向 (ux,uy) 上的半宽
    const support = hw * Math.abs(ux) + hh * Math.abs(uy);
    if (cp.dist < support + margin - 1e-3) return false;
  }
  return true;
}

/** 沿单轴二分搜索有效位置（与原系统 pfBinarySearchAxis 一致） */
function binarySearchAxisPoly(
  hw: number, hh: number,
  segments: BoundarySegment[],
  margin: number,
  fromVal: number, desiredVal: number,
  axis: 'x' | 'y', otherAxisVal: number,
): number {
  if (Math.abs(desiredVal - fromVal) < 1e-6) return fromVal;
  let lo = 0, hi = 1;
  for (let i = 0; i < 25; i++) {
    const mid = (lo + hi) / 2;
    const testVal = fromVal + (desiredVal - fromVal) * mid;
    const pos = axis === 'x' ? { x: testVal, y: otherAxisVal } : { x: otherAxisVal, y: testVal };
    if (isHoleInsideBoundaryPoly(pos, hw, hh, segments, margin)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return fromVal + (desiredVal - fromVal) * lo;
}

/* ---- 临边验证：孔位必须在成片内部，缺口必须与边线相交 ---- */

const HOLE_MARGIN = 0.1; // mm，孔位与边界的最小间距

/**
 * 检查孔位是否完全在成片边界内部
 * 支持 AABB（矩形底图）和多边形边界（非矩形底图）
 */
export function isHoleInsideBase(hole: CanvasShape, baseAABB: ShapesAABB, boundarySegs?: BoundarySegment[] | null): boolean {
  const size = getShapeVisualSize(hole);
  const hw = size.w / 2, hh = size.h / 2;

  // 优先使用多边形边界
  if (boundarySegs && boundarySegs.length >= 3) {
    return isHoleInsideBoundaryPoly(hole.position, hw, hh, boundarySegs, HOLE_MARGIN);
  }

  // 退化到 AABB
  const left = hole.position.x - hw;
  const right = hole.position.x + hw;
  const top = hole.position.y - hh;
  const bottom = hole.position.y + hh;
  return (
    left >= baseAABB.minX + HOLE_MARGIN - 1e-3 &&
    right <= baseAABB.maxX - HOLE_MARGIN + 1e-3 &&
    top >= baseAABB.minY + HOLE_MARGIN - 1e-3 &&
    bottom <= baseAABB.maxY - HOLE_MARGIN + 1e-3
  );
}

/**
 * 检查缺口是否与成片边框**真正相交**（部分在内，部分在外）
 * 刚好贴着（完全在内部或仅共边）不算有效相交。
 * 使用 polygon-clipping 布尔运算精确判断，与原系统 pfNotchOnBoundary 语义一致。
 */
export function isNotchOnBoundary(notch: CanvasShape, baseAABB: ShapesAABB, boundarySegs?: BoundarySegment[] | null): boolean {
  try {
    // 获取缺口的世界坐标多边形
    const notchMp = shapeToMultiPolygon(notch);
    if (notchMp.length === 0) return false;

    // 重建底图多边形
    let baseMp: MultiPolygon;
    if (boundarySegs && boundarySegs.length >= 3) {
      const ring: Pair[] = boundarySegs.map(s => [s.x1, s.y1]);
      // 闭合环：最后一段的终点 = 第一段的起点
      const last = boundarySegs[boundarySegs.length - 1];
      ring.push([last!.x2, last!.y2]);
      baseMp = [[ring]];
    } else {
      baseMp = [[[
        [baseAABB.minX, baseAABB.minY],
        [baseAABB.maxX, baseAABB.minY],
        [baseAABB.maxX, baseAABB.maxY],
        [baseAABB.minX, baseAABB.maxY],
        [baseAABB.minX, baseAABB.minY],
      ]]];
    }

    // 交集：缺口必须有部分在底图内部（面积 > 0）
    const inter = polygonClipping.intersection(notchMp, baseMp);
    if (inter.length === 0) return false;

    // 差集：缺口必须有部分在底图外部（面积 > 0）
    const diff = polygonClipping.difference(notchMp, baseMp);
    if (diff.length === 0) return false;

    return true;
  } catch {
    return false;
  }
}

/* ---- 位置约束：拖放/拖动时自动限制位置 ---- */

/**
 * 约束孔位位置：确保孔位完全在成片内部
 * 支持 AABB（矩形底图）和多边形边界（非矩形底图）
 *
 * lastValidPos: 上一次有效位置（拖拽/位置输入时传入），用于轴分离钳制（策略1）。
 * 无 lastValidPos 时使用质心回退（策略2）。与原系统 pfClampHoleInsideBoundary 完全一致。
 */
export function clampHolePosition(
  pos: { x: number; y: number },
  shapeW: number, shapeH: number,
  aabb: ShapesAABB,
  boundarySegs?: BoundarySegment[] | null,
  lastValidPos?: { x: number; y: number } | null,
): { x: number; y: number } {
  const hw = shapeW / 2, hh = shapeH / 2;

  // 多边形边界
  if (boundarySegs && boundarySegs.length >= 3) {
    // 期望位置已经在边界内 → 直接返回
    if (isHoleInsideBoundaryPoly(pos, hw, hh, boundarySegs, HOLE_MARGIN)) {
      return pos;
    }

    // ---- 策略1：有上一次有效位置时，使用轴分离钳制 ----
    // 从 lastValidPos（已知有效）向 desired 方向二分搜索
    if (lastValidPos) {
      const fromX = lastValidPos.x;
      const fromY = lastValidPos.y;

      // 步骤1：先尝试 X 方向移动（Y 保持 lastValid.y 不变）
      let resultX: number;
      if (isHoleInsideBoundaryPoly({ x: pos.x, y: fromY }, hw, hh, boundarySegs, HOLE_MARGIN)) {
        resultX = pos.x;
      } else {
        resultX = binarySearchAxisPoly(hw, hh, boundarySegs, HOLE_MARGIN, fromX, pos.x, 'x', fromY);
      }

      // 步骤2：在已钳制的 X 基础上，尝试 Y 方向移动
      let resultY: number;
      if (isHoleInsideBoundaryPoly({ x: resultX, y: pos.y }, hw, hh, boundarySegs, HOLE_MARGIN)) {
        resultY = pos.y;
      } else {
        resultY = binarySearchAxisPoly(hw, hh, boundarySegs, HOLE_MARGIN, fromY, pos.y, 'y', resultX);
      }

      // 步骤3：再用已钳制的 Y 回头尝试 X（Y 变化后可能 X 方向有更多空间）
      if (Math.abs(resultX - pos.x) > 1e-3) {
        if (isHoleInsideBoundaryPoly({ x: pos.x, y: resultY }, hw, hh, boundarySegs, HOLE_MARGIN)) {
          resultX = pos.x;
        } else {
          const retryX = binarySearchAxisPoly(hw, hh, boundarySegs, HOLE_MARGIN, resultX, pos.x, 'x', resultY);
          if (Math.abs(retryX - pos.x) < Math.abs(resultX - pos.x)) resultX = retryX;
        }
      }

      return { x: resultX, y: resultY };
    }

    // ---- 策略2：无上一次有效位置时（初始放置等），向质心方向二分搜索 ----
    let cx = 0, cy = 0;
    for (const seg of boundarySegs) { cx += seg.x1; cy += seg.y1; }
    cx /= boundarySegs.length;
    cy /= boundarySegs.length;

    let clampedX = pos.x;
    if (!isHoleInsideBoundaryPoly({ x: pos.x, y: cy }, hw, hh, boundarySegs, HOLE_MARGIN)) {
      clampedX = binarySearchAxisPoly(hw, hh, boundarySegs, HOLE_MARGIN, pos.x, cx, 'x', cy);
    }
    let clampedY = pos.y;
    if (!isHoleInsideBoundaryPoly({ x: clampedX, y: pos.y }, hw, hh, boundarySegs, HOLE_MARGIN)) {
      clampedY = binarySearchAxisPoly(hw, hh, boundarySegs, HOLE_MARGIN, pos.y, cy, 'y', clampedX);
    }

    // 最终验证 + 质心回退（与原系统一致）
    if (isHoleInsideBoundaryPoly({ x: clampedX, y: clampedY }, hw, hh, boundarySegs, HOLE_MARGIN)) {
      return { x: clampedX, y: clampedY };
    }
    return { x: cx, y: cy };
  }

  // AABB 退化
  return {
    x: Math.max(aabb.minX + hw + HOLE_MARGIN, Math.min(aabb.maxX - hw - HOLE_MARGIN, pos.x)),
    y: Math.max(aabb.minY + hh + HOLE_MARGIN, Math.min(aabb.maxY - hh - HOLE_MARGIN, pos.y)),
  };
}

/**
 * 约束缺口位置：确保缺口与成片边线重合
 * 支持 AABB（矩形底图）和多边形边界（非矩形底图）
 */
export function clampNotchPosition(
  pos: { x: number; y: number },
  shapeW: number, shapeH: number,
  aabb: ShapesAABB,
  boundarySegs?: BoundarySegment[] | null,
): { x: number; y: number } {
  const hw = shapeW / 2, hh = shapeH / 2;

  // 多边形边界：找最近边线段，将缺口吸附到该边线上
  if (boundarySegs && boundarySegs.length >= 3) {
    // 找到距离缺口中心最近的边线段
    let bestSeg: BoundarySegment | null = null;
    let bestDist = Infinity;
    let bestCP = { x: 0, y: 0, dist: 0 };
    for (const seg of boundarySegs) {
      const cp = closestPointOnSeg(pos.x, pos.y, seg);
      if (cp.dist < bestDist) {
        bestDist = cp.dist;
        bestSeg = seg;
        bestCP = cp;
      }
    }
    if (!bestSeg) return pos;

    // 计算边线段的法向量（指向多边形内部）
    const dx = bestSeg.x2 - bestSeg.x1;
    const dy = bestSeg.y2 - bestSeg.y1;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len <= 1e-9) return pos;
    const nx = -dy / len, ny = dx / len;
    const eps = 1e-3;
    const inward = pointInBoundary(bestCP.x + nx * eps, bestCP.y + ny * eps, boundarySegs)
      ? { x: nx, y: ny } : { x: -nx, y: -ny };

    // 将缺口中心投影到边线上，然后沿法向偏移使缺口跨越边线
    // projX = bestCP.x, projY = bestCP.y (用于计算参考)
    // 缺口中心沿法向在 [完全在外, 完全在内] 范围滑动
    const supportDist = Math.max(hw, hh);
    // 沿边线的平行方向约束：投影到线段范围
    const t = len > 1e-9 ? Math.max(0, Math.min(1,
      ((pos.x - bestSeg.x1) * dx + (pos.y - bestSeg.y1) * dy) / (len * len)
    )) : 0.5;
    const parallelX = bestSeg.x1 + t * dx;
    const parallelY = bestSeg.y1 + t * dy;
    // 垂直方向：限制在 [-supportDist, +supportDist] 范围内（相对于边线）
    const perpDist = (pos.x - parallelX) * inward.x + (pos.y - parallelY) * inward.y;
    const clampedPerp = Math.max(-supportDist, Math.min(supportDist, perpDist));
    const x = parallelX + inward.x * clampedPerp;
    const y = parallelY + inward.y * clampedPerp;
    return { x, y };
  }

  // AABB 退化逻辑（矩形底图）
  let x = pos.x, y = pos.y;

  // 计算缺口中心到成片四条边线的距离
  const dL = Math.abs(x - aabb.minX);
  const dR = Math.abs(x - aabb.maxX);
  const dT = Math.abs(y - aabb.minY);
  const dB = Math.abs(y - aabb.maxY);
  const minD = Math.min(dL, dR, dT, dB);

  if (minD === dL) {
    // 贴左边线
    // 垂直方向：允许缺口在 [完全在外, 完全在内] 范围 (与原系统 support 距离等效)
    x = Math.max(aabb.minX - hw, Math.min(aabb.minX + hw, x));
    // 平行方向：中心 Y 约束在成片 Y 范围内 (与原系统 pfClosestPointOnSeg 一致)
    y = Math.max(aabb.minY, Math.min(aabb.maxY, y));
  } else if (minD === dR) {
    // 贴右边线
    x = Math.max(aabb.maxX - hw, Math.min(aabb.maxX + hw, x));
    y = Math.max(aabb.minY, Math.min(aabb.maxY, y));
  } else if (minD === dT) {
    // 贴上边线
    y = Math.max(aabb.minY - hh, Math.min(aabb.minY + hh, y));
    x = Math.max(aabb.minX, Math.min(aabb.maxX, x));
  } else {
    // 贴下边线
    y = Math.max(aabb.maxY - hh, Math.min(aabb.maxY + hh, y));
    x = Math.max(aabb.minX, Math.min(aabb.maxX, x));
  }

  return { x, y };
}

let baseIdCounter = 0;

/**
 * 从 SizeCardSnapshot 生成玻璃底图形状
 * - 若卡片是异形 (canvasShapes 存在)，返回深拷贝
 * - 否则根据 width × height 生成矩形 CanvasShape
 */
export function generateBaseShapeFromCard(card: SizeCardSnapshot): CanvasShape[] {
  if (card.canvasShapes && card.canvasShapes.length > 0) {
    return card.canvasShapes.map(s => ({
      ...s,
      id: `base_${++baseIdCounter}_${Date.now()}`,
      dimensions: { ...s.dimensions },
      position: { ...s.position },
    }));
  }

  const w = parseFloat(card.width) || 100;
  const h = parseFloat(card.height) || 100;
  return [{
    id: `base_${++baseIdCounter}_${Date.now()}`,
    type: 'rectangle',
    name: '矩形',
    svgPath: 'M5 5 H45 V35 H5 Z',
    svgViewBox: '0 0 50 40',
    position: { x: 0, y: 0 },
    dimensions: { width: w, height: h },
    composeOp: 'union' as const,
    rotation: 0,
    flipX: false,
    flipY: false,
  }];
}

/**
 * 计算使一组形状居中且适配视口的缩放和偏移
 * 基于实际 SVG 多边形顶点计算包围盒，与画布渲染一致
 */
export function fitViewToShapes(
  shapes: CanvasShape[],
  viewW: number,
  viewH: number,
  paddingRatio = 0.8,
): { scale: number; offset: { x: number; y: number } } {
  if (shapes.length === 0 || viewW <= 0 || viewH <= 0) {
    return { scale: 1, offset: { x: 0, y: 0 } };
  }

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const shape of shapes) {
    const worldRings = shapeToWorldRings(shape);
    for (const ring of worldRings) {
      for (const pt of ring) {
        if (pt[0] < minX) minX = pt[0];
        if (pt[1] < minY) minY = pt[1];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[1] > maxY) maxY = pt[1];
      }
    }
  }

  const bboxW = maxX - minX;
  const bboxH = maxY - minY;
  if (bboxW <= 0 || bboxH <= 0) {
    return { scale: 1, offset: { x: 0, y: 0 } };
  }

  const targetW = viewW * paddingRatio;
  const targetH = viewH * paddingRatio;
  const scale = Math.min(targetW / bboxW, targetH / bboxH);

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return {
    scale,
    offset: { x: -centerX, y: -centerY },
  };
}
