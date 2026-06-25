'use client';

import React, { type ReactNode } from 'react';
import {
  DisconnectOutlined,
  CloudServerOutlined,
  FileExclamationOutlined,
  InboxOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { designTokens } from '../../styles/design-tokens';

// ── 预设变体类型（Variant Presets） ──

/** network（网络错误） | server（服务器错误） | validation（数据校验异常） | empty（空数据） | generic（通用错误） */
type ErrorVariant = 'network' | 'server' | 'validation' | 'empty' | 'generic';

/** 变体预设配置（Variant Preset Config） */
interface VariantPreset {
  /** 默认图标（Default Icon） */
  icon: ReactNode;
  /** 图标透明度（Icon Opacity） */
  opacity: number;
  /** 图标颜色（Icon Color） */
  color: string;
}

const VARIANT_PRESETS: Record<ErrorVariant, VariantPreset> = {
  // network（网络错误）：最柔和 — 网络问题不是用户的错
  network: {
    icon: <DisconnectOutlined />,
    opacity: 0.4,
    color: designTokens.textPlaceholder,
  },
  // server（服务器错误）：稍严肃 — 表明服务端有问题
  server: {
    icon: <CloudServerOutlined />,
    opacity: 0.5,
    color: designTokens.textHelper,
  },
  // validation（数据校验异常）：值得关注
  validation: {
    icon: <FileExclamationOutlined />,
    opacity: 0.6,
    color: designTokens.supportWarning,
  },
  // empty（空数据）：中性空状态
  empty: {
    icon: <InboxOutlined />,
    opacity: 0.4,
    color: designTokens.textPlaceholder,
  },
  // generic（通用错误）：兜底
  generic: {
    icon: <ExclamationCircleOutlined />,
    opacity: 0.5,
    color: designTokens.textHelper,
  },
};

// ── 组件 Props（Component Props） ──

export interface FriendlyErrorStateProps {
  /** 标题文案（Title Text） */
  title: string;
  /** 辅助说明（Description Text） */
  description?: string;
  /** 预设变体类型（Variant Preset Type） */
  variant?: ErrorVariant;
  /** 自定义图标，覆盖 variant 默认图标（Custom Icon） */
  icon?: ReactNode;
  /** 底部按钮区域（Action Buttons） */
  actions?: ReactNode;
  /** 是否使用 minHeight: 60vh 居中（Full Height Mode） */
  fullHeight?: boolean;
  /** 额外内容，渲染在操作按钮下方（Extra Content） */
  children?: ReactNode;
}

/**
 * 全站统一的友好错误/空状态展示组件（Unified Friendly Error State）
 *
 * 视觉规格对齐 DomainContractsPage 标杆：
 * 淡化图标 + 粗体标题 + 辅助说明 + 可选操作按钮。
 * 柔和提示，不使用 antd Result 的红色错误图标。
 */
export function FriendlyErrorState({
  title,
  description,
  variant = 'generic',
  icon,
  actions,
  fullHeight = true,
  children,
}: FriendlyErrorStateProps) {
  const preset = VARIANT_PRESETS[variant];
  const displayIcon = icon ?? preset.icon;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: designTokens.spacing05,
        ...(fullHeight ? { minHeight: '60vh' } : {}),
      }}
    >
      {/* 图标（Icon） */}
      <div
        style={{
          fontSize: designTokens.spacing10,
          opacity: preset.opacity,
          color: icon ? designTokens.textPlaceholder : preset.color,
        }}
      >
        {displayIcon}
      </div>

      {/* 标题（Title） */}
      <div
        style={{
          fontSize: designTokens.fontSizeHeading03,
          fontWeight: designTokens.fontWeightSemibold,
          color: designTokens.textPrimary,
        }}
      >
        {title}
      </div>

      {/* 辅助说明（Description） */}
      {description && (
        <div
          style={{
            fontSize: designTokens.fontSizeBody,
            color: designTokens.textHelper,
            textAlign: 'center',
            maxWidth: 420,
          }}
        >
          {description}
        </div>
      )}

      {/* 操作按钮（Actions） */}
      {actions && (
        <div
          style={{
            marginTop: designTokens.spacing03,
            display: 'flex',
            gap: designTokens.spacing03,
          }}
        >
          {actions}
        </div>
      )}

      {/* 额外内容（Extra Content） */}
      {children}
    </div>
  );
}

// ── 错误分类工具函数（Error Classification Utility） ──

/** 错误分类结果（Classified Error Result） */
interface ClassifiedError {
  /** 推断的变体类型（Inferred Variant） */
  variant: ErrorVariant;
  /** 推荐标题（Recommended Title） */
  title: string;
  /** 推荐描述（Recommended Description） */
  description: string;
}

/**
 * classifyError（错误分类工具函数）
 *
 * 从 Error（错误）对象自动推断 variant（变体） / title（标题） / description（描述）。
 * 消除各 Error Boundary（错误边界）中重复的 if-else 分类逻辑。
 */
export function classifyError(
  error: Error & { status?: number; isNetworkError?: boolean },
): ClassifiedError {
  // isNetworkError（是否网络错误） → network（网络错误）
  if (error.isNetworkError === true) {
    return {
      variant: 'network',
      title: '无法连接到服务器',
      description: '请检查网络连接或确认后端服务已启动后重试。',
    };
  }

  // ApiValidationError（API 数据校验错误） → validation（数据校验异常）
  if (error.name === 'ApiValidationError') {
    return {
      variant: 'validation',
      title: '数据格式异常',
      description: '服务器返回的数据格式不符合预期，请稍后重试或联系管理员。',
    };
  }

  // status >= 500（HTTP 状态码 >= 500） → server（服务器错误）
  if (error.status !== undefined && error.status >= 500) {
    return {
      variant: 'server',
      title: '服务器暂时不可用',
      description: '服务器出现问题，请稍后重试。',
    };
  }

  // 其他情况 → generic（通用错误）
  return {
    variant: 'generic',
    title: '页面加载失败',
    description: '当前页面遇到问题，请尝试重试。',
  };
}
