/**
 * shapeConstants.ts — 形状类型常量（从原系统 pane-flow 移植）
 * 作为 OMS shape key 与 MakerJS 生成器之间的桥梁
 */

export const SHAPE_TYPES = {
  RECTANGLE: 'rectangle',
  ROUNDED_RECTANGLE: 'roundedRectangle',
  SQUARE: 'square',
  TRIANGLE: 'triangle',
  ISOSCELES_TRIANGLE: 'isoscelesTriangle',
  EQUILATERAL_TRIANGLE: 'equilateralTriangle',
  RIGHT_TRIANGLE: 'rightTriangle',
  CIRCLE: 'circle',
  CIRCLE_HALF: 'circleHalf',
  CIRCLE_QUARTER: 'circleQuarter',
  CIRCLE_SIXTH: 'circleSixth',
  CORNER_CUT_RECT: 'cornerCutRect',
  L_SHAPE: 'lShape',
  DIAMOND: 'diamond',
  PARALLELOGRAM: 'parallelogram',
  TRAPEZOID: 'trapezoid',
  RIGHT_TRAPEZOID: 'rightTrapezoid',
  REGULAR_POLYGON: 'regularPolygon',
  PENTAGON: 'pentagon',
  HEXAGON: 'hexagon',
  OCTAGON: 'octagon',
  FREE_POLYGON: 'freePolygon',
  ELLIPSE: 'ellipse',
  ELLIPSE_HALF: 'ellipseHalf',
  ELLIPSE_HALF_VERTICAL: 'ellipseHalfVertical',
  ELLIPSE_QUARTER: 'ellipseQuarter',
  ARCH: 'arch',
  RING: 'ring',
  RING_HALF: 'ringHalf',
  RING_QUARTER: 'ringQuarter',
  RING_SIXTH: 'ringSixth',

  // Custom / Compound
  CUSTOM: 'custom',
  COMPOUND: 'compound',

  // Other shapes
  CONCAVE: 'concave',
  CONVEX: 'convex',
  TRIANGLE_TOP: 'triangleTop',

  // Trapezoid variants (1-4 left slanted, 5-8 right slanted)
  TRAPEZOID_1: 'trapezoid1',
  TRAPEZOID_2: 'trapezoid2',
  TRAPEZOID_3: 'trapezoid3',
  TRAPEZOID_4: 'trapezoid4',
  TRAPEZOID_5: 'trapezoid5',
  TRAPEZOID_6: 'trapezoid6',
  TRAPEZOID_7: 'trapezoid7',
  TRAPEZOID_8: 'trapezoid8',

  // Notch / L-shape variants
  NOTCH_1: 'notch1',
  NOTCH_2: 'notch2',
  NOTCH_3: 'notch3',
  NOTCH_4: 'notch4',
} as const;

export type ShapeType = (typeof SHAPE_TYPES)[keyof typeof SHAPE_TYPES];

export const ROTATION_ANGLES = [0, 90, 180, 270] as const;
