/**
 * makerAdapter.ts — MakerJS 形状生成适配器（从原系统 pane-flow 移植）
 *
 * 核心职责: 将 shape type + dimensions 转换为 MakerJS IModel，
 * 再导出为 SVG path data 字符串或 DXF 文件内容。
 *
 * 关键设计：MakerJS 仅用于生成 SVG 路径和 CAD 导出，布尔运算仍由 polygon-clipping 执行。
 */

import makerjs from 'makerjs';

import { SHAPE_TYPES } from './shapeConstants';
import type { CanvasShape } from './types';

// ============================================================
// Helper functions
// ============================================================

interface GeneratorResult {
  model: makerjs.IModel | null;
  points: unknown[];
  isValid?: boolean;
}

const rotateResult = (result: GeneratorResult, angle: number): GeneratorResult => {
  if (result.model) {
    makerjs.model.rotate(result.model, angle);
  }
  return result;
};

// ---- Ring Sector (环形扇形) ----
const createRingSector = (outerRadius: number, innerRadius: number, startAngle: number, endAngle: number): makerjs.IModel => {
  const p1 = makerjs.point.fromPolar(makerjs.angle.toRadians(startAngle), innerRadius);
  const p2 = makerjs.point.fromPolar(makerjs.angle.toRadians(startAngle), outerRadius);
  const p3 = makerjs.point.fromPolar(makerjs.angle.toRadians(endAngle), outerRadius);
  const p4 = makerjs.point.fromPolar(makerjs.angle.toRadians(endAngle), innerRadius);
  return {
    paths: {
      line1: new makerjs.paths.Line(p1, p2),
      arc1: new makerjs.paths.Arc([0, 0], outerRadius, startAngle, endAngle),
      line2: new makerjs.paths.Line(p3, p4),
      arc2: new makerjs.paths.Arc([0, 0], innerRadius, startAngle, endAngle),
    },
  };
};

// ---- Circle Sector (圆形扇形) ----
const createCircleSector = (radius: number, startAngle: number, endAngle: number): makerjs.IModel => {
  if (Math.abs(endAngle - startAngle) >= 360) {
    return { paths: { circle: new makerjs.paths.Circle(radius) } };
  }
  const p1: makerjs.IPoint = [0, 0];
  const p2 = makerjs.point.fromPolar(makerjs.angle.toRadians(startAngle), radius);
  const p3 = makerjs.point.fromPolar(makerjs.angle.toRadians(endAngle), radius);
  return {
    paths: {
      line1: new makerjs.paths.Line(p1, p2),
      arc: new makerjs.paths.Arc([0, 0], radius, startAngle, endAngle),
      line2: new makerjs.paths.Line(p3, p1),
    },
  };
};

// ---- Ellipse Sector (椭圆扇形, 用多边形逼近) ----
const createEllipseSector = (rx: number, ry: number, startAngle: number, endAngle: number): makerjs.IModel => {
  const isFull = Math.abs(endAngle - startAngle) >= 360;
  const points: makerjs.IPoint[] = [];
  const steps = 72;
  const startRad = (startAngle * Math.PI) / 180;
  const endRad = (endAngle * Math.PI) / 180;
  const totalAngle = endRad - startRad;

  for (let i = 0; i <= steps; i++) {
    if (isFull && i === steps) break;
    const t = i / steps;
    const theta = startRad + totalAngle * t;
    points.push([rx * Math.cos(theta), ry * Math.sin(theta)]);
  }
  if (!isFull) {
    points.unshift([0, 0]);
  }
  return new makerjs.models.ConnectTheDots(true, points);
};

// ---- Trapezoid Left (左倾梯形) ----
const createTrapezoidLeft = (dimensions: Record<string, number>): GeneratorResult => {
  const { topBase = 60, bottomBase = 100, height = 80 } = dimensions;
  const maxBase = Math.max(topBase, bottomBase);
  const pts: makerjs.IPoint[] = [
    [maxBase - bottomBase, 0], [maxBase, 0], [maxBase, height], [maxBase - topBase, height],
  ];
  return { model: new makerjs.models.ConnectTheDots(true, pts), points: [] };
};

// ---- Trapezoid Right (右倾梯形) ----
const createTrapezoidRight = (dimensions: Record<string, number>): GeneratorResult => {
  const { topBase = 60, bottomBase = 100, height = 80 } = dimensions;
  const pts: makerjs.IPoint[] = [[0, 0], [bottomBase, 0], [topBase, height], [0, height]];
  return { model: new makerjs.models.ConnectTheDots(true, pts), points: [] };
};

// ---- L-Shape ----
const createLShape = (dimensions: Record<string, number>): GeneratorResult => {
  const { outerWidth = 120, outerHeight = 100, innerWidth = 60, innerHeight = 50 } = dimensions;
  const pts: makerjs.IPoint[] = [
    [0, 0], [outerWidth, 0], [outerWidth, innerHeight],
    [innerWidth, innerHeight], [innerWidth, outerHeight], [0, outerHeight],
  ];
  return { model: new makerjs.models.ConnectTheDots(true, pts), points: [] };
};

// ---- Concave (凹形) ----
const createConcave = (dimensions: Record<string, number>): GeneratorResult => {
  const { width = 100, height = 80, notchWidth = 40, notchDepth = 30 } = dimensions;
  const w = +width, h = +height, nw = +notchWidth, nd = +notchDepth;
  const sideW = (w - nw) / 2;
  const pts: makerjs.IPoint[] = [
    [0, h], [0, 0], [w, 0], [w, h], [w - sideW, h], [w - sideW, h - nd], [sideW, h - nd], [sideW, h],
  ];
  return { model: new makerjs.models.ConnectTheDots(true, pts), points: [] };
};

// ---- Convex (凸形) ----
const createConvex = (dimensions: Record<string, number>): GeneratorResult => {
  const { width = 100, height = 100, topWidth = 40, bottomHeight = 60 } = dimensions;
  const w = +width, h = +height, tw = +topWidth, bh = +bottomHeight;
  const pts: makerjs.IPoint[] = [
    [0, 0], [w, 0], [w, bh], [w / 2 + tw / 2, bh], [w / 2 + tw / 2, h],
    [w / 2 - tw / 2, h], [w / 2 - tw / 2, bh], [0, bh],
  ];
  return { model: new makerjs.models.ConnectTheDots(true, pts), points: [] };
};

// ---- TriangleTop (三角顶) ----
const createTriangleTop = (dimensions: Record<string, number>): GeneratorResult => {
  const { width = 100, height = 100, roofHeight = 40 } = dimensions;
  const w = +width, h = +height, rh = +roofHeight;
  const wallH = h - rh;
  const pts: makerjs.IPoint[] = [[0, 0], [w, 0], [w, wallH], [w / 2, h], [0, wallH]];
  return { model: new makerjs.models.ConnectTheDots(true, pts), points: [] };
};

// ============================================================
// Shape Generators map
// ============================================================

type Dims = Record<string, number>;
type GenFn = (d: Dims) => GeneratorResult;

const generators: Record<string, GenFn> = {
  // ---- Basic shapes ----
  [SHAPE_TYPES.RECTANGLE]: (d) => {
    const { width = 100, height = 80 } = d;
    return { model: new makerjs.models.Rectangle(width, height), points: [] };
  },
  [SHAPE_TYPES.SQUARE]: (d) => {
    const { width = 100 } = d;
    return { model: new makerjs.models.Rectangle(width, width), points: [] };
  },
  [SHAPE_TYPES.ROUNDED_RECTANGLE]: (d) => {
    const { width = 100, height = 80, radius = 10 } = d;
    const model = (makerjs.models as Record<string, unknown>).RoundRectangle
      ? new ((makerjs.models as Record<string, unknown>).RoundRectangle as new (w: number, h: number, r: number) => makerjs.IModel)(width, height, radius)
      : new makerjs.models.Rectangle(width, height);
    return { model, points: [] };
  },

  // ---- Polygons ----
  [SHAPE_TYPES.REGULAR_POLYGON]: (d) => {
    const { sides = 5, sideLength = 50, angle = 0 } = d;
    const n = Math.max(3, Math.floor(+sides));
    const s = Math.max(0, +sideLength);
    const rot = (+angle || 0);
    const r = s / (2 * Math.sin(Math.PI / n));
    const totalRotation = 90 + rot;
    return { model: new makerjs.models.Polygon(n, r, totalRotation), points: [] };
  },
  [SHAPE_TYPES.PENTAGON]: (d) => generators[SHAPE_TYPES.REGULAR_POLYGON]!({ ...d, sides: 5 }),
  [SHAPE_TYPES.HEXAGON]: (d) => generators[SHAPE_TYPES.REGULAR_POLYGON]!({ ...d, sides: 6 }),
  [SHAPE_TYPES.OCTAGON]: (d) => generators[SHAPE_TYPES.REGULAR_POLYGON]!({ ...d, sides: 8 }),
  [SHAPE_TYPES.FREE_POLYGON]: (d) => {
    const pts = (d as Record<string, unknown>).points;
    if (Array.isArray(pts) && pts.length >= 3) {
      const arr: makerjs.IPoint[] = pts.map((p: Record<string, unknown>) => [+(p.x || 0), +(p.y || 0)]);
      return { model: new makerjs.models.ConnectTheDots(true, arr), points: [] };
    }
    return { model: new makerjs.models.ConnectTheDots(true, [[0, 50], [50, 0], [100, 50], [50, 100]]), points: [] };
  },

  // ---- Triangles ----
  [SHAPE_TYPES.TRIANGLE]: (d) => {
    const { a = 100, b = 100, c = 100 } = d;
    if (a + b <= c || a + c <= b || b + c <= a) {
      const s = Math.max(a, b, c);
      const h = s * 0.866;
      return { model: new makerjs.models.ConnectTheDots(true, [[0, 0], [s, 0], [s / 2, h]]), points: [], isValid: false };
    }
    const cosA = (b * b + c * c - a * a) / (2 * b * c);
    const ang = Math.acos(Math.max(-1, Math.min(1, cosA)));
    const x3 = b * Math.cos(ang), y3 = b * Math.sin(ang);
    return { model: new makerjs.models.ConnectTheDots(true, [[0, 0], [c, 0], [x3, y3]]), points: [] };
  },
  [SHAPE_TYPES.RIGHT_TRIANGLE]: (d) => {
    const { a = 80, b = 60 } = d;
    return { model: new makerjs.models.ConnectTheDots(true, [[0, 0], [a, 0], [0, b]]), points: [] };
  },
  [SHAPE_TYPES.ISOSCELES_TRIANGLE]: (d) => {
    const { width = 100, height = 80 } = d;
    return { model: new makerjs.models.ConnectTheDots(true, [[0, 0], [width, 0], [width / 2, height]]), points: [] };
  },
  [SHAPE_TYPES.EQUILATERAL_TRIANGLE]: (d) => {
    const { sideLength = 100 } = d;
    const h = sideLength * Math.sqrt(3) / 2;
    return { model: new makerjs.models.ConnectTheDots(true, [[0, 0], [sideLength, 0], [sideLength / 2, h]]), points: [] };
  },

  // ---- Circles / Arcs ----
  [SHAPE_TYPES.CIRCLE]: (d) => {
    const radius = +(d.radius || d.r || 50);
    return { model: createCircleSector(radius, 0, 360), points: [] };
  },
  [SHAPE_TYPES.CIRCLE_HALF]: (d) => {
    const radius = +(d.radius || d.r || 50);
    return { model: createCircleSector(radius, 0, 180), points: [] };
  },
  [SHAPE_TYPES.CIRCLE_QUARTER]: (d) => {
    const radius = +(d.radius || d.r || 50);
    return { model: createCircleSector(radius, 0, 90), points: [] };
  },
  [SHAPE_TYPES.CIRCLE_SIXTH]: (d) => {
    const radius = +(d.radius || d.r || 50);
    return { model: createCircleSector(radius, 0, 60), points: [] };
  },

  // ---- Ellipses ----
  [SHAPE_TYPES.ELLIPSE]: (d) => {
    const { width = 120, height = 80 } = d;
    return { model: createEllipseSector(width / 2, height / 2, 0, 360), points: [] };
  },
  [SHAPE_TYPES.ELLIPSE_HALF]: (d) => {
    const { width = 120, height = 80 } = d;
    return { model: createEllipseSector(width / 2, height / 2, 0, 180), points: [] };
  },
  [SHAPE_TYPES.ELLIPSE_HALF_VERTICAL]: (d) => {
    const { width = 120, height = 80 } = d;
    return { model: createEllipseSector(width / 2, height / 2, -90, 90), points: [] };
  },
  [SHAPE_TYPES.ELLIPSE_QUARTER]: (d) => {
    const { width = 120, height = 80 } = d;
    return { model: createEllipseSector(width / 2, height / 2, 0, 90), points: [] };
  },

  // ---- Arch ----
  [SHAPE_TYPES.ARCH]: (d) => {
    const { width = 100, height = 100, archHeight = 30 } = d;
    const w = Math.max(0, +width), h = Math.max(0, +height);
    const s = Math.max(0, +archHeight);
    if (s <= 0.1) return generators[SHAPE_TYPES.RECTANGLE]!(d);
    const halfW = w / 2;
    const R = (s * s + halfW * halfW) / (2 * s);
    const cx = w / 2, cy = h - R;
    const hStraight = h - s;
    const startAngle = (Math.atan2(R - s, halfW) * 180) / Math.PI;
    const endAngle = (Math.atan2(R - s, -halfW) * 180) / Math.PI;
    const model: makerjs.IModel = {
      paths: {
        bottom: new makerjs.paths.Line([0, 0], [w, 0]),
        right: new makerjs.paths.Line([w, 0], [w, hStraight]),
        topArc: new makerjs.paths.Arc([cx, cy], R, startAngle, endAngle),
        left: new makerjs.paths.Line([0, hStraight], [0, 0]),
      },
    };
    return { model, points: [] };
  },

  // ---- Rings ----
  [SHAPE_TYPES.RING]: (d) => {
    const outerRadius = +(d.outerRadius || 60), innerRadius = +(d.innerRadius || 40);
    return { model: new makerjs.models.Ring(outerRadius, innerRadius), points: [] };
  },
  [SHAPE_TYPES.RING_HALF]: (d) => {
    const outerRadius = +(d.outerRadius || 60), innerRadius = +(d.innerRadius || 40);
    return { model: createRingSector(outerRadius, innerRadius, 0, 180), points: [] };
  },
  [SHAPE_TYPES.RING_QUARTER]: (d) => {
    const outerRadius = +(d.outerRadius || 60), innerRadius = +(d.innerRadius || 40);
    return { model: createRingSector(outerRadius, innerRadius, 0, 90), points: [] };
  },
  [SHAPE_TYPES.RING_SIXTH]: (d) => {
    const outerRadius = +(d.outerRadius || 60), innerRadius = +(d.innerRadius || 40);
    return { model: createRingSector(outerRadius, innerRadius, 0, 60), points: [] };
  },

  // ---- Trapezoids ----
  [SHAPE_TYPES.TRAPEZOID]: (d) => {
    const { topBase = 60, bottomBase = 100, height = 80 } = d;
    const diff = (bottomBase - topBase) / 2;
    const pts: makerjs.IPoint[] = [[0, 0], [bottomBase, 0], [bottomBase - diff, height], [diff, height]];
    return { model: new makerjs.models.ConnectTheDots(true, pts), points: [] };
  },
  [SHAPE_TYPES.RIGHT_TRAPEZOID]: (d) => {
    const { topBase = 60, bottomBase = 100, height = 80 } = d;
    const pts: makerjs.IPoint[] = [[0, 0], [+bottomBase, 0], [+topBase, +height], [0, +height]];
    return { model: new makerjs.models.ConnectTheDots(true, pts), points: [] };
  },
  [SHAPE_TYPES.TRAPEZOID_1]: (d) => createTrapezoidLeft(d),
  [SHAPE_TYPES.TRAPEZOID_2]: (d) => rotateResult(createTrapezoidLeft(d), 90),
  [SHAPE_TYPES.TRAPEZOID_3]: (d) => rotateResult(createTrapezoidLeft(d), 180),
  [SHAPE_TYPES.TRAPEZOID_4]: (d) => rotateResult(createTrapezoidLeft(d), 270),
  [SHAPE_TYPES.TRAPEZOID_5]: (d) => createTrapezoidRight(d),
  [SHAPE_TYPES.TRAPEZOID_6]: (d) => rotateResult(createTrapezoidRight(d), 90),
  [SHAPE_TYPES.TRAPEZOID_7]: (d) => rotateResult(createTrapezoidRight(d), 180),
  [SHAPE_TYPES.TRAPEZOID_8]: (d) => rotateResult(createTrapezoidRight(d), 270),

  // ---- Diamond / Parallelogram ----
  [SHAPE_TYPES.DIAMOND]: (d) => {
    const { sideLength = 80, angle = 60 } = d;
    const angleRad = (+angle * Math.PI) / 180;
    const wD = 2 * +sideLength * Math.cos(angleRad / 2);
    const hD = 2 * +sideLength * Math.sin(angleRad / 2);
    const pts: makerjs.IPoint[] = [[wD / 2, hD], [wD, hD / 2], [wD / 2, 0], [0, hD / 2]];
    return { model: new makerjs.models.ConnectTheDots(true, pts), points: [] };
  },
  [SHAPE_TYPES.PARALLELOGRAM]: (d) => {
    const { baseLength = 100, height = 60, angle = 60 } = d;
    const angleRad = (+angle * Math.PI) / 180;
    const skew = +height / Math.tan(angleRad);
    const pts: makerjs.IPoint[] = [[0, 0], [+baseLength, 0], [+baseLength + skew, +height], [skew, +height]];
    return { model: new makerjs.models.ConnectTheDots(true, pts), points: [] };
  },

  // ---- Corner-cut rect ----
  [SHAPE_TYPES.CORNER_CUT_RECT]: (d) => {
    const { leftEdge = 80, bottomEdge = 100, rightEdge = 60, topEdge = 60 } = d;
    const isLeftShort = leftEdge < rightEdge;
    const isRightShort = rightEdge < leftEdge;
    const isTopShort = topEdge < bottomEdge;
    const isBottomShort = bottomEdge < topEdge;
    const w = Math.max(topEdge, bottomEdge);
    const h = Math.max(leftEdge, rightEdge);
    let pointsArr: makerjs.IPoint[];
    if (isLeftShort && isTopShort) {
      pointsArr = [[0, leftEdge], [0, 0], [w, 0], [w, h], [topEdge, h]];
    } else if (isRightShort && isTopShort) {
      pointsArr = [[0, 0], [w, 0], [w, rightEdge], [topEdge, h], [0, h]];
    } else if (isRightShort && isBottomShort) {
      pointsArr = [[0, 0], [bottomEdge, 0], [w, rightEdge], [w, h], [0, h]];
    } else if (isLeftShort && isBottomShort) {
      pointsArr = [[w - bottomEdge, 0], [w, 0], [w, h], [0, h], [0, h - leftEdge]];
    } else {
      pointsArr = [[0, 0], [w, 0], [w, h], [0, h]];
    }
    return { model: new makerjs.models.ConnectTheDots(true, pointsArr), points: [] };
  },

  // ---- L-shapes / Notch variants ----
  [SHAPE_TYPES.L_SHAPE]: (d) => createLShape(d),
  [SHAPE_TYPES.NOTCH_1]: (d) => createLShape(d),
  [SHAPE_TYPES.NOTCH_2]: (d) => rotateResult(createLShape(d), 90),
  [SHAPE_TYPES.NOTCH_3]: (d) => rotateResult(createLShape(d), 180),
  [SHAPE_TYPES.NOTCH_4]: (d) => rotateResult(createLShape(d), 270),

  // ---- Other shapes ----
  [SHAPE_TYPES.CONCAVE]: (d) => createConcave(d),
  [SHAPE_TYPES.CONVEX]: (d) => createConvex(d),
  [SHAPE_TYPES.TRIANGLE_TOP]: (d) => createTriangleTop(d),

  // ---- Custom / Compound ----
  [SHAPE_TYPES.CUSTOM]: (d) => {
    const dr = d as Record<string, unknown>;
    const model = dr.model ? makerjs.cloneObject(dr.model as makerjs.IModel) : null;
    return { model, points: [] };
  },
  [SHAPE_TYPES.COMPOUND]: (d) => {
    const dr = d as Record<string, unknown>;
    const model = dr.model ? makerjs.cloneObject(dr.model as makerjs.IModel) : null;
    return { model, points: [] };
  },
};

// 为 OMS types.ts 中额外的 key 添加别名映射
const KEY_ALIASES: Record<string, string> = {
  rectangle_p: SHAPE_TYPES.RECTANGLE,
  triangle_t: SHAPE_TYPES.TRIANGLE,
  rightTriangle_t: SHAPE_TYPES.RIGHT_TRIANGLE,
};

// ============================================================
// Public API
// ============================================================

/**
 * 生成 MakerJS 模型
 */
export function generateShapeMakerModel(
  type: string,
  dimensions: Record<string, number>,
): makerjs.IModel | null {
  const resolved = KEY_ALIASES[type] || type;

  // 检查旋转后缀 (e.g., RECTANGLE_90)
  let baseType = resolved;
  let fixedRotation = 0;
  const parts = resolved.split('_');
  const last = parts[parts.length - 1];
  if (parts.length > 1 && !isNaN(+last!)) {
    const angle = +last!;
    if ([90, 180, 270].includes(angle)) {
      fixedRotation = angle;
      baseType = parts.slice(0, -1).join('_');
    } else if (angle === 0) {
      baseType = parts.slice(0, -1).join('_');
    }
  }

  const gen = generators[baseType] || generators[resolved] || generators[SHAPE_TYPES.RECTANGLE];
  const result = gen!(dimensions);
  if (!result.model) return null;

  if (fixedRotation) {
    makerjs.model.rotate(result.model, fixedRotation);
  }
  return result.model;
}

/**
 * 将 MakerJS 模型导出为 SVG path data 字符串
 */
export function makerModelToSvgPath(model: makerjs.IModel): string {
  try {
    const result = makerjs.exporter.toSVGPathData(model);
    return typeof result === 'string' ? result : '';
  } catch {
    return '';
  }
}

/**
 * 主接口: 根据形状类型和尺寸生成动态 SVG path data
 * @returns SVG path string, 或 null 如果生成失败
 */
export function generateDynamicSvgPath(
  type: string,
  dimensions: Record<string, number>,
): string | null {
  try {
    const model = generateShapeMakerModel(type, dimensions);
    if (!model) return null;
    const pathData = makerModelToSvgPath(model);
    return pathData || null;
  } catch {
    return null;
  }
}

/**
 * 获取带完整变换的 MakerJS 模型（位置/旋转/翻转）
 * 用于精确测量和高级操作
 */
export function getShapeMakerFlatModel(
  type: string,
  dimensions: Record<string, number>,
  transformations: {
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
    position?: { x: number; y: number };
  } = {},
): makerjs.IModel | null {
  let model = generateShapeMakerModel(type, dimensions);
  if (!model) return null;

  // 1. Rotation
  if (transformations.rotation) {
    makerjs.model.rotate(model, transformations.rotation);
  }

  // 2. Mirror (flip)
  if (transformations.flipX || transformations.flipY) {
    const mirrorX = !!transformations.flipY;
    const mirrorY = !!transformations.flipX;
    model = makerjs.model.mirror(model, mirrorX, mirrorY);
  }

  // 3. Position
  if (transformations.position) {
    const measure = makerjs.measure.modelExtents(model);
    const currentCenter = measure ? measure.center : [0, 0];
    const deltaX = transformations.position.x - currentCenter[0]!;
    const deltaY = -transformations.position.y - currentCenter[1]!; // SVG Y flip
    makerjs.model.move(model, [deltaX, deltaY]);
  }

  return model;
}

/**
 * 从模型中提取边长尺寸
 */
export function extractEdgeDimensions(model: makerjs.IModel): Record<string, number> {
  const dimensions: Record<string, number> = {};
  if (!model) return dimensions;
  const measure = makerjs.measure.modelExtents(model);
  if (measure) {
    dimensions.width = +(measure!.high[0]! - measure!.low[0]!).toFixed(2);
    dimensions.height = +(measure!.high[1]! - measure!.low[1]!).toFixed(2);
  }
  return dimensions;
}

/**
 * 对自定义形状应用等比缩放
 */
export function applyCustomShapeScaling(model: makerjs.IModel, dimensions: Record<string, number>): void {
  if (!model) return;
  const currentDims = extractEdgeDimensions(model);
  let maxDeviation = 0;
  let targetScale = 1;

  for (const key of ['width', 'height']) {
    if (dimensions[key] !== undefined && currentDims[key] !== undefined && currentDims[key] > 0) {
      const s = dimensions[key] / currentDims[key];
      const dev = Math.abs(s - 1);
      if (dev > maxDeviation && dev > 0.001) {
        maxDeviation = dev;
        targetScale = s;
      }
    }
  }

  if (Math.abs(targetScale - 1) > 0.001) {
    makerjs.model.scale(model, targetScale);
  }
}

/**
 * 测量形状的宽高
 */
export function measureShape(
  type: string,
  dimensions: Record<string, number>,
  rotation = 0,
): { width: number; height: number } {
  const model = generateShapeMakerModel(type, dimensions);
  if (!model) return { width: 0, height: 0 };
  if (rotation) makerjs.model.rotate(model, rotation);
  const measure = makerjs.measure.modelExtents(model);
  if (!measure) return { width: 0, height: 0 };
  return {
    width: measure!.high[0]! - measure!.low[0]!,
    height: measure!.high[1]! - measure!.low[1]!,
  };
}

// ============================================================
// CAD 导出（DXF / SVG 文件）
// ============================================================

/**
 * 将 CanvasShape 数组转换为合并的 MakerJS 模型
 * 每个 CanvasShape 通过 getShapeMakerFlatModel 重建带变换的模型
 */
export function canvasShapesToMakerModel(shapes: CanvasShape[]): makerjs.IModel {
  const models: Record<string, makerjs.IModel> = {};
  for (const shape of shapes) {
    const model = getShapeMakerFlatModel(shape.type, shape.dimensions, {
      rotation: shape.rotation,
      flipX: shape.flipX,
      flipY: shape.flipY,
      position: shape.position,
    });
    if (model) {
      models[shape.id] = model;
    }
  }
  return { models };
}

/**
 * 将 CanvasShape[] 导出为 DXF 字符串
 * 利用 MakerJS 内置 DXF 导出器，输出可被 AutoCAD / 加工设备直接消费的 DXF 内容
 */
export function canvasShapesToDXF(shapes: CanvasShape[]): string {
  if (shapes.length === 0) return '';
  const model = canvasShapesToMakerModel(shapes);
  return makerjs.exporter.toDXF(model);
}

/**
 * 将 CanvasShape[] 导出为完整 SVG 文件字符串
 */
export function canvasShapesToSVG(shapes: CanvasShape[]): string {
  if (shapes.length === 0) return '';
  const model = canvasShapesToMakerModel(shapes);
  return makerjs.exporter.toSVG(model);
}
