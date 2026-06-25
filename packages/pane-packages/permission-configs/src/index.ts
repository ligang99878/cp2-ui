import type { SystemPermissionConfig } from '@pane/shared';
import { billingSystemConfig } from './billing.system-config';
import { financeSystemConfig } from './finance.system-config';
import { iamSystemConfig } from './iam.system-config';
import { mdmSystemConfig } from './mdm.system-config';
import { oaSystemConfig } from './oa.system-config';
import { orderSystemConfig } from './order.system-config';
import { procurementSystemConfig } from './procurement.system-config';
import { prodSystemConfig } from './prod.system-config';
import { releasesSystemConfig } from './releases.system-config';
import { wmsSystemConfig } from './wms.system-config';

export { billingSystemConfig } from './billing.system-config';
export { financeSystemConfig } from './finance.system-config';
export { iamSystemConfig } from './iam.system-config';
export { mdmSystemConfig } from './mdm.system-config';
export { oaSystemConfig } from './oa.system-config';
export { orderSystemConfig } from './order.system-config';
export { procurementSystemConfig } from './procurement.system-config';
export { prodSystemConfig } from './prod.system-config';
export { releasesSystemConfig } from './releases.system-config';
export { wmsSystemConfig } from './wms.system-config';

/**
 * All system permission configs.
 * IAM uses this to resolve API resources from menu permissions.
 * Add new system configs here when new sub-systems are created.
 */
export const allSystemConfigs: SystemPermissionConfig[] = [
  billingSystemConfig,
  financeSystemConfig,
  iamSystemConfig,
  mdmSystemConfig,
  oaSystemConfig,
  orderSystemConfig,
  procurementSystemConfig,
  prodSystemConfig,
  releasesSystemConfig,
  wmsSystemConfig,
];
