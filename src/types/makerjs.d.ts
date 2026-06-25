/**
 * makerjs.d.ts — makerjs 模块扩展类型声明。
 *
 * makerjs 官方类型定义未导出 `RoundRectangle` 模型构造函数（项目实际使用，
 * 见 apps/admin/src/app/oms/components/ai-order/makerAdapter.ts），
 * 此文件通过 module augmentation 补齐声明，避免业务代码使用 `as any`。
 *
 * 仅声明项目实际使用的 API；如需新增其他 makerjs 模型扩展，请在此追加。
 */

import 'makerjs';

declare module 'makerjs' {
  namespace models {
    /**
     * 圆角矩形模型构造函数（makerjs 官方实现，但未在 .d.ts 中导出）。
     * @param width  宽度
     * @param height 高度
     * @param radius 圆角半径
     */
    class RoundRectangle implements IModel {
      paths?: IPathMap;
      models?: IModelMap;
      origin?: IPoint;
      constructor(width: number, height: number, radius: number);
    }
  }
}
