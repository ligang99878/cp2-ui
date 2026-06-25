"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OperationLogsModule = void 0;
const common_1 = require("@nestjs/common");
const operation_logs_controller_1 = require("./operation-logs.controller");
const operation_logs_service_1 = require("./operation-logs.service");
let OperationLogsModule = class OperationLogsModule {
};
exports.OperationLogsModule = OperationLogsModule;
exports.OperationLogsModule = OperationLogsModule = __decorate([
    (0, common_1.Module)({
        controllers: [operation_logs_controller_1.OperationLogsController],
        providers: [operation_logs_service_1.OperationLogsService],
        exports: [operation_logs_service_1.OperationLogsService],
    })
], OperationLogsModule);
//# sourceMappingURL=operation-logs.module.js.map