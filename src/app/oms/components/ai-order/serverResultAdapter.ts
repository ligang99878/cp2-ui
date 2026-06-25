/**
 * 服务端 AI 识别结果 → 前端 AIFileResult 适配器
 *
 * 将后端 AiRecognizeResult 转换为前端组件所需的 OrderProduct[] 和 AIFileResult 结构。
 */

import type {
  OrderProduct,
  OrderSpec,
  OrderProcess,
  AIFileResult,
  UploadedFileInfo,
} from './types';

/* ---- 后端结果类型（与 ai-types.ts 对应） ---- */

export interface ServerAiProduct {
  原始名称?: string;
  产品类型?: string;
  配置规格?: string;
  尺寸?: string;
  数量?: number;
  工艺?: string;
  分组名称?: string;
  品类?: string;
  形状?: string;
}

export interface ServerAiProductAlt {
  分组名称?: string;
  品类?: string;
  形状?: string;
  尺寸?: Array<{
    宽度?: string;
    高度?: string;
    数量?: number;
  }>;
}

export interface ServerParsedResult {
  order_data: {
    产品列表?: ServerAiProduct[];
    产品信息?: ServerAiProductAlt[];
    products?: ServerAiProduct[];
    source_file?: Record<string, unknown>;
    [key: string]: unknown;
  };
}

export interface ServerCompletePayload {
  type: 'complete';
  index: number;
  success: boolean;
  result: {
    success: boolean;
    filename: string;
    file_size: number;
    parsed_result: ServerParsedResult | null;
    preview_image_url: string | null;
    preview_html: string | null;
    message?: string;
    excel_headers?: string[];
    excel_headers_signature?: string;
    excel_row_data?: Record<string, Record<string, string>>;
  };
  uploadUrl?: string;
  fileName?: string;
  fileSize?: number;
  [key: string]: unknown;
}

/* ---- 尺寸解析 ---- */

function parseDimension(raw?: string): { width: number; height: number } {
  if (!raw) return { width: 0, height: 0 };
  const cleaned = raw.replace(/\s/g, '').replace(/mm$/i, '');
  // 匹配 "1200x800", "1200*800", "1200×800"
  const match = cleaned.match(/^(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/i);
  if (match) {
    return { width: parseFloat(match[1]!), height: parseFloat(match[2]!) };
  }
  return { width: 0, height: 0 };
}

/* ---- 工艺字符串解析 ---- */

function parseProcesses(raw?: string): OrderProcess[] {
  if (!raw || raw.trim() === '' || raw === '无' || raw === '-') return [];
  // 分割: "钢化、磨边" 或 "钢化,磨边" 或 "钢化/磨边"
  const names = raw.split(/[,，、/+]/).map((s) => s.trim()).filter(Boolean);
  return names.map((name, i) => ({
    id: `ai_proc_${i}_${Date.now()}`,
    name,
    unitPrice: 0,
  }));
}

/* ---- 形状推断 ---- */

function inferShape(raw?: string): string {
  if (!raw) return '矩形';
  if (/异形|圆|弧|三角|梯形/.test(raw)) return '异形';
  return '矩形';
}

/* ---- 核心转换: ServerAiProduct[] → OrderProduct[] ---- */

function convertProductList(products: ServerAiProduct[]): OrderProduct[] {
  // 按 产品类型/品类/分组名称 分组
  const groups = new Map<string, ServerAiProduct[]>();

  for (const p of products) {
    const key = p.产品类型 || p.品类 || p.分组名称 || p.配置规格 || p.原始名称 || '未分类';
    const list = groups.get(key) ?? [];
    list.push(p);
    groups.set(key, list);
  }

  const result: OrderProduct[] = [];
  let productIdx = 1;

  for (const [groupName, items] of groups) {
    const specs: OrderSpec[] = items.map((item, i) => {
      const { width, height } = parseDimension(item.尺寸);
      const quantity = item.数量 || 1;
      const area = width > 0 && height > 0 ? (width * height) / 1_000_000 : 0;

      return {
        id: `ai_s_${productIdx}_${i}_${Date.now()}`,
        shape: inferShape(item.形状),
        width,
        height,
        quantity,
        area,
        unitPrice: 0,
        totalPrice: 0,
        processes: parseProcesses(item.工艺),
        selected: true,
      };
    });

    const firstName = items[0];
    result.push({
      id: `ai_p_${productIdx}_${Date.now()}`,
      categoryName: firstName?.品类 || groupName,
      productName: firstName?.配置规格 || firstName?.原始名称 || groupName,
      specifications: specs,
      selected: true,
    });

    productIdx++;
  }

  return result;
}

/* ---- 转换: ServerAiProductAlt[] → OrderProduct[] ---- */

function convertProductInfoList(products: ServerAiProductAlt[]): OrderProduct[] {
  const result: OrderProduct[] = [];
  let productIdx = 1;

  for (const p of products) {
    const specs: OrderSpec[] = (p.尺寸 || []).map((dim, i) => {
      const width = parseFloat(dim.宽度 || '0') || 0;
      const height = parseFloat(dim.高度 || '0') || 0;
      const quantity = dim.数量 || 1;
      const area = width > 0 && height > 0 ? (width * height) / 1_000_000 : 0;

      return {
        id: `ai_s_${productIdx}_${i}_${Date.now()}`,
        shape: inferShape(p.形状),
        width,
        height,
        quantity,
        area,
        unitPrice: 0,
        totalPrice: 0,
        processes: [],
        selected: true,
      };
    });

    result.push({
      id: `ai_p_${productIdx}_${Date.now()}`,
      categoryName: p.品类 || p.分组名称 || '未分类',
      productName: p.分组名称 || p.品类 || '未命名',
      specifications: specs,
      selected: true,
    });

    productIdx++;
  }

  return result;
}

/* ---- 从 ParsedResult 提取 OrderProduct[] ---- */

export function extractOrderProducts(parsed: ServerParsedResult | null): OrderProduct[] {
  if (!parsed?.order_data) return [];

  const data = parsed.order_data;

  // 优先使用 产品列表
  if (data.产品列表 && data.产品列表.length > 0) {
    return convertProductList(data.产品列表);
  }

  // 其次使用 products
  if (data.products && data.products.length > 0) {
    return convertProductList(data.products);
  }

  // 最后使用 产品信息
  if (data.产品信息 && data.产品信息.length > 0) {
    return convertProductInfoList(data.产品信息);
  }

  return [];
}

/* ---- 组装 AIFileResult ---- */

/**
 * 将服务端 complete 消息转换为前端 AIFileResult
 */
export function buildFileResult(
  payload: ServerCompletePayload,
  fileInfo: UploadedFileInfo,
  fileIndex: number,
): AIFileResult {
  const { result } = payload;

  const orders = extractOrderProducts(result.parsed_result);

  // 为 Excel 模式的订单补充 excelRow
  if (result.excel_row_data && orders.length > 0) {
    let globalIdx = 0;
    for (const product of orders) {
      for (const spec of product.specifications) {
        spec.excelRow = result.excel_row_data[String(globalIdx)] ?? undefined;
        globalIdx++;
      }
    }
  }

  return {
    key: `file_${Date.now()}_${fileIndex}`,
    title: `订单${fileIndex + 1}`,
    fileInfo,
    orders,
    previewHtml: result.preview_html,
    excelHeaders: result.excel_headers,
    excelRowData: result.excel_row_data,
  };
}
