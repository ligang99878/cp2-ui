/**
 * 标准分页配置预设
 *
 * 直接传入 antd Table 的 pagination prop 即可。
 */
import type { TablePaginationConfig } from 'antd';

/** 默认分页配置：每页 20 条，显示总数和每页条数切换 */
export const DEFAULT_PAGINATION: TablePaginationConfig = {
  pageSize: 20,
  showSizeChanger: true,
  showTotal: (total) => `共 ${total} 条`,
  pageSizeOptions: ['10', '20', '50', '100'],
};

/** 紧凑分页配置：每页 10 条，适用于弹窗/侧栏等空间有限场景 */
export const COMPACT_PAGINATION: TablePaginationConfig = {
  pageSize: 10,
  size: 'small',
  showSizeChanger: false,
  showTotal: (total) => `共 ${total} 条`,
};
