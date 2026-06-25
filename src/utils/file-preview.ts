// ── 附件预览工具函数 ──────────────────────────────────────────────

// ── 类型定义 ──────────────────────────────────────────────────────

/** 附件信息（与数据库 attachments JSON 结构对齐） */
export interface AttachmentInfo {
  name: string;
  url: string;
  size?: number;
}

/** 文件分类枚举 */
export type FileCategory = 'image' | 'pdf' | 'office' | 'unknown';

/** 附件分类结果 */
export type AttachmentClassification =
  | { type: 'all-images'; items: AttachmentInfo[] }
  | { type: 'single'; item: AttachmentInfo }
  | { type: 'mixed'; items: AttachmentInfo[] };

// ── 扩展名集合 ──────────────────────────────────────────────────

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg', 'tiff', 'tif']);
const PDF_EXTS = new Set(['pdf']);
const OFFICE_EXTS = new Set(['doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx']);

// ── 工具函数 ──────────────────────────────────────────────────────

/** 提取文件名的扩展名（小写） */
function getExt(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() ?? '';
}

/** 基于文件名扩展名判断分类 */
export function getFileCategory(filename: string): FileCategory {
  const ext = getExt(filename);
  if (IMAGE_EXTS.has(ext)) return 'image';
  if (PDF_EXTS.has(ext)) return 'pdf';
  if (OFFICE_EXTS.has(ext)) return 'office';
  return 'unknown';
}

/** 是否是图片文件 */
export function isImageFile(filename: string): boolean {
  return getFileCategory(filename) === 'image';
}

/** 是否可在新标签页预览（图片 + PDF） */
export function isPreviewable(filename: string): boolean {
  const cat = getFileCategory(filename);
  return cat === 'image' || cat === 'pdf';
}

/**
 * 从 cellRenderer 的 value 解析附件数组
 * 兼容 JSON string / array，过滤无效条目
 */
export function parseAttachments(value: unknown): AttachmentInfo[] {
  if (!value) return [];
  let arr: unknown[];
  if (Array.isArray(value)) {
    arr = value;
  } else if (typeof value === 'string') {
    try { arr = JSON.parse(value); } catch { return []; }
  } else {
    return [];
  }
  if (!Array.isArray(arr)) return [];
  return arr.filter((item): item is AttachmentInfo => {
    if (typeof item !== 'object' || item === null) return false;
    const r: Record<string, unknown> = Object.assign(item);
    return typeof r.name === 'string' && r.name !== '' && typeof r.url === 'string' && r.url !== '';
  });
}

/** 分析附件数组，返回分类结果 */
export function classifyAttachments(items: AttachmentInfo[]): AttachmentClassification {
  if (items.length === 1) {
    const first = items[0];
    if (first) return { type: 'single', item: first };
  }
  if (items.every((i) => isImageFile(i.name))) {
    return { type: 'all-images', items };
  }
  return { type: 'mixed', items };
}

/** 触发浏览器下载 */
export function triggerDownload(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
