/**
 * 导出优化结果的 React Hook
 *
 * 支持 CSV / Excel / XML / OPT 四种格式，
 * 支持导出当前材料和导出全部材料。
 */
import { App } from 'antd';
import { useState, useCallback, useMemo } from 'react';

import { generateCsv } from './csv-generator';
import { downloadTextFile, downloadBlob, downloadZip } from './download';
import { generateExcel } from './excel-generator';
import { generateOpt } from './opt-generator';
import type { ExportFormat, MaterialSummary, OptimizationResultData } from './types';
import { generateXml } from './xml-generator';

function safeName(materialName: string): string {
  return materialName.replace(/[\\/:*?"<>|]/g, '_');
}

export function useExportOptimization(resultData: OptimizationResultData | null) {
  const { message } = App.useApp();
  const [isExporting, setIsExporting] = useState(false);

  const materials = useMemo<MaterialSummary[]>(
    () => resultData?.materials ?? [],
    [resultData],
  );

  /** 导出当前材料 */
  const exportCurrentMaterial = useCallback(
    async (format: ExportFormat, materialIndex: number) => {
      const mat = materials[materialIndex];
      if (!mat) {
        message.warning('没有可导出的材料数据');
        return;
      }

      try {
        const name = safeName(mat.materialName);

        switch (format) {
          case 'csv': {
            const csv = generateCsv([mat]);
            downloadTextFile(csv, `${name}.csv`, 'text/csv', true);
            break;
          }
          case 'excel': {
            const buf = await generateExcel([mat]);
            const blob = new Blob([buf], {
              type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
            downloadBlob(blob, `${name}.xlsx`);
            break;
          }
          case 'xml': {
            const xml = generateXml(mat);
            downloadTextFile(xml, `${name}.xml`, 'application/xml');
            break;
          }
          case 'opt': {
            const opt = generateOpt(mat);
            downloadTextFile(opt, `${name}.opt`, 'text/plain');
            break;
          }
        }

        message.success(`已导出 ${mat.materialName} (${format.toUpperCase()})`);
      } catch (err) {
        console.error('导出失败:', err);
        message.error('导出失败，请查看控制台日志');
      }
    },
    [materials, message],
  );

  /** 导出全部材料 */
  const exportAllMaterials = useCallback(
    async (format: ExportFormat) => {
      if (!materials.length) {
        message.warning('没有可导出的材料数据');
        return;
      }

      setIsExporting(true);
      try {
        switch (format) {
          case 'csv': {
            const csv = generateCsv(materials);
            downloadTextFile(csv, '优化结果_全部.csv', 'text/csv', true);
            break;
          }
          case 'excel': {
            const buf = await generateExcel(materials);
            const blob = new Blob([buf], {
              type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
            downloadBlob(blob, '优化结果_全部.xlsx');
            break;
          }
          case 'xml': {
            const files = materials.map((mat) => ({
              name: `${safeName(mat.materialName)}.xml`,
              data: generateXml(mat),
            }));
            if (files.length === 1) {
              downloadTextFile(files[0]!.data, files[0]!.name, 'application/xml');
            } else {
              await downloadZip(files, '优化结果_XML.zip');
            }
            break;
          }
          case 'opt': {
            const files = materials.map((mat) => ({
              name: `${safeName(mat.materialName)}.opt`,
              data: generateOpt(mat),
            }));
            if (files.length === 1) {
              downloadTextFile(files[0]!.data, files[0]!.name, 'text/plain');
            } else {
              await downloadZip(files, '优化结果_OPT.zip');
            }
            break;
          }
        }

        message.success(`已导出全部材料 (${format.toUpperCase()})`);
      } catch (err) {
        console.error('导出失败:', err);
        message.error('导出失败，请查看控制台日志');
      } finally {
        setIsExporting(false);
      }
    },
    [materials, message],
  );

  return { exportCurrentMaterial, exportAllMaterials, isExporting };
}
