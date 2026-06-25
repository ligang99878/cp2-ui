"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * @pane/iam-core 跨域契约出口
 *
 * 集中导出 IAM 域消费的对外契约 token 与接口；
 * apps/server/src/contracts/{iam,sms,billing,mdm-tenant-seeder}.provider.ts 已改为
 * re-export shim 直接转发本目录，确保 Symbol identity（标记同一性）跨包一致。
 */
__exportStar(require("./iam-integration.provider"), exports);
__exportStar(require("./sms.provider"), exports);
__exportStar(require("./billing.provider"), exports);
__exportStar(require("./mdm-tenant-seeder.provider"), exports);
//# sourceMappingURL=index.js.map