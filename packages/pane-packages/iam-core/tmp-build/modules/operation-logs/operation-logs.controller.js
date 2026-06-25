"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OperationLogsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const operation_logs_service_1 = require("./operation-logs.service");
const operation_log_query_dto_1 = require("./dto/operation-log-query.dto");
const server_core_1 = require("@pane/server-core");
const shared_1 = require("../../shared");
let OperationLogsController = class OperationLogsController {
    service;
    constructor(service) {
        this.service = service;
    }
    findAll(query) {
        return this.service.findAll(query);
    }
    findOne(id) {
        return this.service.findOne(id);
    }
};
exports.OperationLogsController = OperationLogsController;
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: '查询操作日志列表', description: '分页查询操作日志，支持按操作类型、模块、目标类型等筛选' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '成功返回操作日志列表' }),
    (0, server_core_1.Permissions)(shared_1.PERMISSIONS.OPERATION_LOG_READ),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [operation_log_query_dto_1.OperationLogQueryDto]),
    __metadata("design:returntype", void 0)
], OperationLogsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: '查询操作日志详情', description: '根据 ID 查询单条操作日志' }),
    (0, swagger_1.ApiParam)({ name: 'id', description: '操作日志 ID' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: '成功返回操作日志详情' }),
    (0, server_core_1.Permissions)(shared_1.PERMISSIONS.OPERATION_LOG_READ),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], OperationLogsController.prototype, "findOne", null);
exports.OperationLogsController = OperationLogsController = __decorate([
    (0, swagger_1.ApiTags)('Operation Logs'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, server_core_1.SkipTenantGuard)(),
    (0, common_1.Controller)('operation-logs'),
    __metadata("design:paramtypes", [operation_logs_service_1.OperationLogsService])
], OperationLogsController);
//# sourceMappingURL=operation-logs.controller.js.map