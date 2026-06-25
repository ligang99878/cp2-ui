import React from 'react';
import { designTokens } from '@pane/web-core';


// ============== 字段图标组件 ==============
export function FieldIcon({ type }: { type: string }) {
  const stroke = designTokens.textSecondary;
  const w = 1.2;
  if (type === 'qrcode') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="2" y="2" width="5" height="5" rx="0.5" stroke={stroke} strokeWidth={w} />
        <rect x="9" y="2" width="5" height="5" rx="0.5" stroke={stroke} strokeWidth={w} />
        <rect x="2" y="9" width="5" height="5" rx="0.5" stroke={stroke} strokeWidth={w} />
        <rect x="3.5" y="3.5" width="2" height="2" fill={stroke} />
        <rect x="10.5" y="3.5" width="2" height="2" fill={stroke} />
        <rect x="3.5" y="10.5" width="2" height="2" fill={stroke} />
        <rect x="9.5" y="9.5" width="1.5" height="1.5" fill={stroke} />
        <rect x="12" y="12" width="1.5" height="1.5" fill={stroke} />
      </svg>
    );
  }
  if (type === 'user') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="5.5" r="2.5" stroke={stroke} strokeWidth={w} />
        <path d="M3 13.5C3 11.29 4.79 9.5 7 9.5H9C11.21 9.5 13 11.29 13 13.5" stroke={stroke} strokeWidth={w} strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'ruler') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="1.5" y="5" width="13" height="6" rx="1" stroke={stroke} strokeWidth={w} />
        <path d="M4 5V8M6.5 5V7M9 5V8M11.5 5V7" stroke={stroke} strokeWidth={w} strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'number') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M6 2.5L5 13.5M11 2.5L10 13.5M2.5 6H13.5M2 10H13" stroke={stroke} strokeWidth={w} strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'tag') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M2 3C2 2.45 2.45 2 3 2H7.59C7.85 2 8.1 2.11 8.29 2.29L13.71 7.71C14.1 8.1 14.1 8.73 13.71 9.12L9.12 13.71C8.73 14.1 8.1 14.1 7.71 13.71L2.29 8.29C2.11 8.1 2 7.85 2 7.59V3Z" stroke={stroke} strokeWidth={w} />
        <circle cx="5" cy="5" r="1" fill={stroke} />
      </svg>
    );
  }
  if (type === 'route') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <circle cx="4" cy="4" r="1.5" stroke={stroke} strokeWidth={w} />
        <circle cx="12" cy="12" r="1.5" stroke={stroke} strokeWidth={w} />
        <path d="M4 5.5V8C4 9.1 4.9 10 6 10H10C11.1 10 12 10.45 12 10.5" stroke={stroke} strokeWidth={w} strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'weight') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M3 13H13L11.5 6H4.5L3 13Z" stroke={stroke} strokeWidth={w} strokeLinejoin="round" />
        <circle cx="8" cy="4.5" r="1.5" stroke={stroke} strokeWidth={w} />
      </svg>
    );
  }
  if (type === 'area') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="2.5" y="2.5" width="11" height="11" rx="1" stroke={stroke} strokeWidth={w} />
        <path d="M2.5 6.5H6.5V2.5" stroke={stroke} strokeWidth={w} />
        <path d="M6.5 6.5L2.5 2.5" stroke={stroke} strokeWidth={w} strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'layers') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M8 2L2 5.5L8 9L14 5.5L8 2Z" stroke={stroke} strokeWidth={w} strokeLinejoin="round" />
        <path d="M2 8L8 11.5L14 8" stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (type === 'compass') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="8" r="5.5" stroke={stroke} strokeWidth={w} />
        <path d="M6 10L7 7L10 6L9 9L6 10Z" fill={stroke} />
      </svg>
    );
  }
  if (type === 'box') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="2" y="4" width="12" height="10" rx="1" stroke={stroke} strokeWidth={w} />
        <path d="M2 7H14M6 4V7M10 4V7M5 2H11" stroke={stroke} strokeWidth={w} strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'clipboard') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="3" y="2.5" width="10" height="12" rx="1" stroke={stroke} strokeWidth={w} />
        <path d="M6 2.5V2C6 1.45 6.45 1 7 1H9C9.55 1 10 1.45 10 2V2.5" stroke={stroke} strokeWidth={w} />
        <path d="M5.5 7H10.5M5.5 9.5H10.5" stroke={stroke} strokeWidth={w} strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'notes') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="2" y="2" width="12" height="12" rx="1" stroke={stroke} strokeWidth={w} />
        <path d="M5 5H11M5 8H11M5 11H9" stroke={stroke} strokeWidth={w} strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'date') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="2" y="3" width="12" height="11" rx="1" stroke={stroke} strokeWidth={w} />
        <path d="M2 6H14" stroke={stroke} strokeWidth={w} />
        <path d="M5.5 1.5V4M10.5 1.5V4" stroke={stroke} strokeWidth={w} strokeLinecap="round" />
      </svg>
    );
  }
  // 默认 hash 图标
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M6 2.5L5 13.5M11 2.5L10 13.5M2.5 6H13.5M2 10H13" stroke={stroke} strokeWidth={w} strokeLinecap="round" />
    </svg>
  );
}

// ============== 分类图标组件 ==============
export function CategoryIcon({ type, active }: { type: string; active: boolean }) {
  const color = active ? designTokens.brand60 : designTokens.textPlaceholder;
  const size = 22;
  if (type === 'semi_finished') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect x="4" y="2" width="16" height="20" rx="2" stroke={color} strokeWidth="1.5" />
        <path d="M8 7h8M8 11h8M8 15h5" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
        <rect x="16" y="2" width="6" height="8" rx="1" fill={active ? designTokens.brand10 : designTokens.layer01} stroke={color} strokeWidth="1" />
        <path d="M18 4.5v3M19.5 6h-3" stroke={color} strokeWidth="1" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'finished') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect x="4" y="2" width="16" height="20" rx="2" stroke={color} strokeWidth="1.5" />
        <path d="M8 7h8M8 11h8M8 15h5" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="18" cy="18" r="4.5" fill={active ? designTokens.brand10 : designTokens.layer01} stroke={color} strokeWidth="1" />
        <path d="M16 18l1.5 1.5L20 16.5" stroke={color} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  // process_card
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect x="5" y="4" width="14" height="18" rx="2" stroke={color} strokeWidth="1.5" />
      <rect x="8" y="1.5" width="8" height="4" rx="1" fill={active ? designTokens.brand10 : designTokens.layer01} stroke={color} strokeWidth="1.2" />
      <path d="M8 10h8M8 13.5h8M8 17h5" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

// ============== QR码 SVG 组件 ==============
export function QrCodeSvg({ size = 140, fgColor = designTokens.textPrimary, bgColor = designTokens.background }: { size?: number; fgColor?: string; bgColor?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      <rect width="100" height="100" fill={bgColor} />
      <rect x="4" y="4" width="28" height="28" stroke={fgColor} strokeWidth="3" fill="none" />
      <rect x="10" y="10" width="16" height="16" fill={fgColor} />
      <rect x="68" y="4" width="28" height="28" stroke={fgColor} strokeWidth="3" fill="none" />
      <rect x="74" y="10" width="16" height="16" fill={fgColor} />
      <rect x="4" y="68" width="28" height="28" stroke={fgColor} strokeWidth="3" fill="none" />
      <rect x="10" y="74" width="16" height="16" fill={fgColor} />
      <rect x="36" y="4" width="6" height="6" fill={fgColor} />
      <rect x="48" y="4" width="6" height="6" fill={fgColor} />
      <rect x="36" y="16" width="6" height="6" fill={fgColor} />
      <rect x="48" y="16" width="6" height="6" fill={fgColor} />
      <rect x="36" y="28" width="6" height="6" fill={fgColor} />
      <rect x="42" y="10" width="6" height="6" fill={fgColor} />
      <rect x="56" y="10" width="6" height="6" fill={fgColor} />
      <rect x="36" y="36" width="6" height="6" fill={fgColor} />
      <rect x="48" y="36" width="6" height="6" fill={fgColor} />
      <rect x="58" y="36" width="6" height="6" fill={fgColor} />
      <rect x="68" y="36" width="6" height="6" fill={fgColor} />
      <rect x="80" y="36" width="6" height="6" fill={fgColor} />
      <rect x="90" y="36" width="6" height="6" fill={fgColor} />
      <rect x="68" y="48" width="6" height="6" fill={fgColor} />
      <rect x="80" y="48" width="6" height="6" fill={fgColor} />
      <rect x="68" y="58" width="6" height="6" fill={fgColor} />
      <rect x="80" y="58" width="6" height="6" fill={fgColor} />
      <rect x="90" y="58" width="6" height="6" fill={fgColor} />
      <rect x="36" y="68" width="6" height="6" fill={fgColor} />
      <rect x="48" y="68" width="6" height="6" fill={fgColor} />
      <rect x="68" y="68" width="6" height="6" fill={fgColor} />
      <rect x="90" y="68" width="6" height="6" fill={fgColor} />
      <rect x="68" y="80" width="6" height="6" fill={fgColor} />
      <rect x="80" y="80" width="6" height="6" fill={fgColor} />
      <rect x="68" y="90" width="6" height="6" fill={fgColor} />
      <rect x="90" y="90" width="6" height="6" fill={fgColor} />
    </svg>
  );
}
