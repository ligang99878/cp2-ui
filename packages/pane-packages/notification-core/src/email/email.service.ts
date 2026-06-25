import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { render } from '@react-email/components';
import { Resend } from 'resend';
import { QueueService } from '../queue/queue.service';
import { QUEUE_NAMES } from '../queue/queue.constants';
import type { EmailJobData } from '../queue/dto/base-job.dto';
import { emailJobDataSchema } from '../queue/dto/base-job.dto';
import {
  DEFAULT_EMAIL_FROM,
  ENV_EMAIL_FROM,
  ENV_RESEND_API_KEY,
} from './email.constants';
import { TEMPLATE_REGISTRY } from './templates';
import type { TemplateName, TemplatePropsMap } from './templates';

/**
 * 业务侧调用 EmailService.sendTemplate() 的入参。
 *
 * 关键设计：
 * - tenantId 必填 —— 多租户隔离的硬约束（与 BaseJobData 一致）
 * - idempotencyKey 可选 —— 缺省时由 EmailService 生成 UUID（无幂等约束）
 * - userId 可选 —— 操作人审计
 */
export interface SendTemplateOptions<T extends TemplateName> {
  /** 多租户隔离标识 —— 必填 */
  tenantId: string;
  /** 收件人邮箱（单个，多收件人请多次调用以获得独立 Job ID） */
  to: string;
  /** 模板名（password-reset / account-verification / approval-reminder） */
  template: T;
  /** 模板 Props —— 编译期类型与 template 严格对齐 */
  data: TemplatePropsMap[T];
  /** 幂等键（可选）—— 业务侧需保证「同一业务事件」用同一 Key */
  idempotencyKey?: string;
  /** 操作人 ID（可选，审计用） */
  userId?: string;
  /** 自定义主题（可选）—— 覆盖模板默认主题 */
  subjectOverride?: string;
}

/**
 * 邮件渲染结果（仅在 dispatch 阶段使用）。
 */
export interface RenderedEmail {
  to: string;
  subject: string;
  /** 完整 HTML —— 已经过 react-email 内联样式处理 */
  html: string;
  /** 纯文本回退（部分客户端禁用 HTML 时显示） */
  text: string;
}

/**
 * EmailService —— 邮件平台模块对外门面。
 *
 * 业务侧调用顺序：
 *   sendTemplate(options) → 渲染模板 → addJob(EMAIL_QUEUE) → 返回 jobId
 *
 * 真正的发送由 EmailProcessor 异步消费 Job 时调用 dispatch() 完成；
 * 失败重试 / DLQ 由 BullMQ + BaseJobProcessor 统一保障。
 *
 * 开发环境降级：
 *   未配置 RESEND_API_KEY 时，dispatch() 不调外部 API，
 *   仅以 WARN 级别日志输出完整邮件 HTML 及收件人，便于本地调试。
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  /** Resend SDK 实例 —— 未配置 API Key 时为 null（降级模式） */
  private readonly resendClient: Resend | null;

  /** 默认发件人地址 */
  private readonly defaultFrom: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly queueService: QueueService,
  ) {
    const apiKey = this.configService.get<string>(ENV_RESEND_API_KEY);
    this.defaultFrom =
      this.configService.get<string>(ENV_EMAIL_FROM) ?? DEFAULT_EMAIL_FROM;

    if (apiKey && apiKey.trim().length > 0) {
      this.resendClient = new Resend(apiKey);
      this.logger.log('EmailService 已启用 Resend Provider', {
        from: this.defaultFrom,
      });
    } else {
      this.resendClient = null;
      this.logger.warn(
        'RESEND_API_KEY 未配置 → 进入开发降级模式（邮件不真实发送，仅打印到日志）',
        { envKey: ENV_RESEND_API_KEY },
      );
    }
  }

  /**
   * 发送模板邮件 —— 业务侧主入口。
   *
   * 流程：
   *   1. 渲染模板 → 得到 HTML + 主题
   *   2. 提交 Job 到 email-queue（含幂等键校验）
   *   3. 返回 Job ID（幂等重复时返回 null）
   *
   * @returns BullMQ Job ID，幂等重复时为 null
   */
  async sendTemplate<T extends TemplateName>(
    options: SendTemplateOptions<T>,
  ): Promise<string | null> {
    const rendered = await this.renderTemplate(options);

    const jobData: EmailJobData = {
      tenantId: options.tenantId,
      idempotencyKey:
        options.idempotencyKey ?? `email:${options.template}:${randomUUID()}`,
      ...(options.userId !== undefined ? { userId: options.userId } : {}),
      createdAt: new Date().toISOString(),
      to: rendered.to,
      subject: rendered.subject,
      body: rendered.html,
    };

    return this.queueService.addJob(
      QUEUE_NAMES.EMAIL,
      `send-${options.template}`,
      jobData,
      emailJobDataSchema,
    );
  }

  /**
   * 渲染模板 —— 内部方法，在 sendTemplate 中被调用。
   *
   * 暴露为 public 以便单元测试 / 预览页可直接复用。
   */
  async renderTemplate<T extends TemplateName>(
    options: Pick<
      SendTemplateOptions<T>,
      'template' | 'data' | 'to' | 'subjectOverride'
    >,
  ): Promise<RenderedEmail> {
    const entry = TEMPLATE_REGISTRY[options.template];
    if (!entry) {
      throw new Error(`未注册的邮件模板: ${String(options.template)}`);
    }

    const element = entry.render(options.data);
    const [html, text] = await Promise.all([
      render(element),
      render(element, { plainText: true }),
    ]);

    return {
      to: options.to,
      subject:
        options.subjectOverride ?? entry.subject(options.data),
      html,
      text,
    };
  }

  /**
   * 真实发送 —— 由 EmailProcessor 在消费 Job 时调用。
   *
   * 开发降级：未配置 API Key 时仅打印日志、视为「成功」。
   */
  async dispatch(payload: {
    tenantId: string;
    to: string;
    subject: string;
    html: string;
    text?: string;
  }): Promise<void> {
    const { tenantId, to, subject, html, text } = payload;

    if (!this.resendClient) {
      // ── 开发降级：完整打印邮件内容到日志 ──
      this.logger.warn('[DEV-EMAIL] 降级模式：邮件未真实发送，仅打印到日志', {
        tenantId,
        to,
        from: this.defaultFrom,
        subject,
        html,
      });
      return;
    }

    const result = await this.resendClient.emails.send({
      from: this.defaultFrom,
      to,
      subject,
      html,
      ...(text ? { text } : {}),
    });

    if (result.error) {
      throw new Error(
        `Resend API 发送失败: ${result.error.name} - ${result.error.message}`,
      );
    }

    this.logger.log('邮件已发送', {
      tenantId,
      to,
      subject,
      resendId: result.data?.id ?? 'unknown',
    });
  }

  /** 是否处于降级模式（未配置 API Key）—— 测试/健康检查可读 */
  get isDegraded(): boolean {
    return this.resendClient === null;
  }
}
