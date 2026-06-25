import { OperationLogsService } from './operation-logs.service';
import { OperationLogQueryDto } from './dto/operation-log-query.dto';
export declare class OperationLogsController {
    private readonly service;
    constructor(service: OperationLogsService);
    findAll(query: OperationLogQueryDto): Promise<import("@pane/server-core").PaginatedResponse<unknown>>;
    findOne(id: string): Promise<unknown>;
}
//# sourceMappingURL=operation-logs.controller.d.ts.map