# 文件上传服务 - 其他系统接入指引

## 架构说明

文件服务采用**分层架构**：

| 层级 | 位置 | 职责 |
|------|------|------|
| **存储层** | `@pane/server-core` | 阿里云 OSS 上传/下载/删除/预签名 URL |
| **业务层** | 各系统自行实现 | 文件验证、元数据管理、权限控制 |

### 依赖关系

```
┌─────────────────────────────────────┐
│        各系统业务层 (FilesModule)     │
│  - Controller (路由/权限/验证)        │
│  - Service (元数据 CRUD/业务逻辑)     │
│  - DTO (请求/响应格式)               │
└──────────────┬──────────────────────┘
               │ 注入
┌──────────────▼──────────────────────┐
│     @pane/server-core 存储层         │
│  - FileStorageService (统一入口)      │
│  - OssStrategy (阿里云 OSS 实现)      │
└─────────────────────────────────────┘
```

## 快速接入（3 步）

### 步骤 1：配置环境变量

在系统的 `.env` 文件中添加：

```env
# 阿里云 OSS 配置
OSS_REGION=oss-cn-hangzhou
OSS_ACCESS_KEY_ID=your-access-key-id
OSS_ACCESS_KEY_SECRET=your-access-key-secret
OSS_ENDPOINT=oss-cn-hangzhou.aliyuncs.com
OSS_BUCKET=pane-oms-files
OSS_URL_BASE=https://pane-oms-files.oss-cn-hangzhou.aliyuncs.com
```

### 步骤 2：创建文件模块

参考 OMS 的实现，在你的系统中创建 `modules/files/` 目录：

```
src/modules/files/
├── files.module.ts
├── files.controller.ts
├── files.service.ts
└── dto/
    ├── upload-response.dto.ts
    └── query-files.dto.ts
```

**核心代码模板**：

#### files.module.ts
```typescript
import { Module } from '@nestjs/common';
import { FileStorageModule } from '@pane/server-core';
import { FilesController } from './files.controller';
import { FilesService } from './files.service';

@Module({
  imports: [FileStorageModule],  // 导入共享存储模块
  controllers: [FilesController],
  providers: [FilesService],
  exports: [FilesService],
})
export class FilesModule {}
```

#### files.service.ts
```typescript
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService, FileStorageService, TenantContextService } from '@pane/server-core';

// ⚠️ 根据系统需求自定义文件类型白名单
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'application/pdf',
]);

// ⚠️ 根据系统需求自定义文件大小限制
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly fileStorage: FileStorageService,  // 注入共享存储服务
    private readonly tenantContext: TenantContextService,
  ) {}

  async uploadFile(
    buffer: Buffer,
    fileName: string,
    mimeType: string,
    category?: string,
    uploadedBy?: string,
  ) {
    // 1. 验证文件类型
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new BadRequestException(`不支持的文件类型: ${mimeType}`);
    }

    // 2. 验证文件大小
    if (buffer.length > MAX_FILE_SIZE) {
      throw new BadRequestException(`文件大小超过限制 (${MAX_FILE_SIZE / 1024 / 1024}MB)`);
    }

    // 3. 获取租户 ID
    const tenantId = this.tenantContext.getCurrentTenantId();
    if (!tenantId) {
      throw new BadRequestException('无法获取租户信息');
    }

    // 4. 上传到 OSS（使用共享服务）
    const uploadResult = await this.fileStorage.upload(buffer, {
      tenantId,
      fileName,
      mimeType,
      category,
    });

    // 5. 保存元数据到数据库
    const fileRecord = await this.prisma.file.create({
      data: {
        tenant_id: tenantId,
        file_name: fileName,
        stored_name: uploadResult.key,
        file_size: buffer.length,
        mime_type: mimeType,
        category: category || null,
        url: uploadResult.url,
        uploaded_by: uploadedBy || null,
      },
    });

    return {
      id: fileRecord.id,
      fileName: fileRecord.file_name,
      fileSize: fileRecord.file_size,
      mimeType: fileRecord.mime_type,
      category: fileRecord.category || undefined,
      url: fileRecord.url,
      createdAt: fileRecord.created_at,
    };
  }

  // ... 其他方法参考 OMS 的 files.service.ts
}
```

#### files.controller.ts
```typescript
import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Query,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { Permissions, TenantId } from '@pane/server-core';
import { FilesService } from './files.service';

@ApiTags('Files')
@ApiBearerAuth()
@Controller('files')  // ⚠️ 根据系统路由前缀调整
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('upload')
  @ApiOperation({ summary: '上传文件' })
  @Permissions('pane-xxx:file:upload')  // ⚠️ 修改为系统的权限前缀
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        category: { type: 'string' },
      },
    },
  })
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Query('category') category?: string,
    @TenantId() tenantId?: string,
  ) {
    if (!file) {
      throw new BadRequestException('未找到上传文件');
    }

    return this.filesService.uploadFile(
      file.buffer,
      file.originalname,
      file.mimetype,
      category,
      tenantId,
    );
  }

  // ... 其他路由参考 OMS 的 files.controller.ts
}
```

### 步骤 3：注册模块

在系统的 `app.module.ts` 中导入：

```typescript
import { FilesModule } from './modules/files/files.module';

@Module({
  imports: [
    // ... 其他模块
    FilesModule,  // 添加文件模块
  ],
})
export class AppModule {}
```

## API 端点

实现后的 API 端点（以 FMS 为例）：

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| `POST` | `/fms/files/upload?category=xxx` | 上传文件 | `pane-fms:file:upload` |
| `GET` | `/fms/files/:id` | 获取文件元数据 | `pane-fms:file:read` |
| `GET` | `/fms/files/:id/download` | 获取预签名下载 URL | `pane-fms:file:read` |
| `GET` | `/fms/files?category=xxx` | 查询文件列表 | `pane-fms:file:read` |
| `DELETE` | `/fms/files/:id` | 删除文件 | `pane-fms:file:delete` |

## 直接调用存储服务（不通过 HTTP）

如果系统内部模块需要上传文件，可以直接注入 `FileStorageService`：

```typescript
import { FileStorageService } from '@pane/server-core';

@Injectable()
export class SomeBusinessService {
  constructor(private readonly fileStorage: FileStorageService) {}

  async uploadInvoice(buffer: Buffer, tenantId: string) {
    const result = await this.fileStorage.upload(buffer, {
      tenantId,
      fileName: 'invoice.pdf',
      mimeType: 'application/pdf',
      category: 'invoice',
    });

    return result;  // { key: '...', url: '...' }
  }
}
```

## 注意事项

1. **数据库模型**：确保 Prisma schema 中包含 `File` 模型（参考 OMS 的 `schema.prisma`）
2. **依赖安装**：系统需安装 `@types/multer`
3. **权限前缀**：根据系统修改权限前缀（如 `pane-fms:file:*`）
4. **路由前缀**：根据系统修改 Controller 路由前缀
5. **文件类型白名单**：根据系统需求自定义
6. **文件大小限制**：根据系统需求自定义

## 完整示例

参考 OMS 实现：
- `apps/server/src/modules/files/`
