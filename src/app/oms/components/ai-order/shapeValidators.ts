/**
 * shapeValidators.ts — 形状参数验证器（从原系统 pane-flow 移植）
 */

/** 检查三边是否能构成有效三角形 */
export const isValidTriangle = (a: number, b: number, c: number): boolean => {
  return a > 0 && b > 0 && c > 0 && a + b > c && a + c > b && b + c > a;
};

/** 检查直角三角形参数是否有效 */
export const isValidRightTriangle = (a: number, b: number): boolean => {
  return a > 0 && b > 0;
};

/** 检查圆形参数是否有效 */
export const isValidCircle = (radius: number): boolean => {
  return radius > 0;
};

/** 检查缺角矩形参数是否有效（恰好有2个短边） */
export const isValidCornerCutRect = (
  leftEdge: number, rightEdge: number, topEdge: number, bottomEdge: number,
): boolean => {
  if (leftEdge <= 0 || rightEdge <= 0 || topEdge <= 0 || bottomEdge <= 0) return false;
  const isLeftShort = leftEdge < rightEdge;
  const isRightShort = rightEdge < leftEdge;
  const isTopShort = topEdge < bottomEdge;
  const isBottomShort = bottomEdge < topEdge;
  const shortEdges = [isLeftShort, isRightShort, isTopShort, isBottomShort].filter(Boolean).length;
  return shortEdges === 2;
};

/** 检查 L 型图形有效性 */
export const isValidLShape = (
  outerWidth: number, outerHeight: number, innerWidth: number, innerHeight: number,
): boolean => {
  return outerWidth > 0 && outerHeight > 0 && innerWidth > 0 && innerHeight > 0 &&
    innerWidth < outerWidth && innerHeight < outerHeight;
};

/** 检查菱形参数是否有效（角度 0~90） */
export const isValidDiamond = (sideLength: number, angle: number): boolean => {
  return sideLength > 0 && angle > 0 && angle < 90;
};

/** 检查平行四边形参数是否有效 */
export const isValidParallelogram = (baseLength: number, height: number, angle: number): boolean => {
  return baseLength > 0 && height > 0 && angle > 0 && angle < 90;
};

/** 检查梯形参数是否有效（上下底不等） */
export const isValidTrapezoid = (topBase: number, bottomBase: number, height: number): boolean => {
  return topBase > 0 && bottomBase > 0 && height > 0 && topBase !== bottomBase;
};

/** 检查环形参数是否有效（外径 > 内径） */
export const isValidRing = (outerRadius: number, innerRadius: number): boolean => {
  return outerRadius > 0 && innerRadius > 0 && outerRadius > innerRadius;
};
