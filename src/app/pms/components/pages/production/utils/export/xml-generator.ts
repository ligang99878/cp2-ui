/**
 * 车间 XML 导出 — 5 段式格式
 * 从旧系统 export_formats.py 移植
 */
import { buildCutPaths } from './guillotine';
import type { MaterialSummary, LayoutPiece } from './types';
import { parseSheetSize, parseThickness, deriveTaskCate } from './types';

function fmt2(v: number): string {
  return v.toFixed(2);
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function now(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function genTaskId(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `T${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}`;
}

/** 生成车间 5 段式 XML */
export function generateXml(material: MaterialSummary): string {
  const thickness = parseThickness(material.materialName);
  const taskId = genTaskId();
  const taskCate = deriveTaskCate(material.materialName, thickness);
  const taskDate = now();

  // ── 预计算 ID 映射 ──
  // SlabID: 按 (width, height) 分组
  const slabIdMap = new Map<string, string>();
  let slabCounter = 0;
  // PaneID: 按 (width, height) 分组
  const paneIdMap = new Map<string, { paneId: string; qty: number; w: number; h: number }>();
  let paneCounter = 0;
  // CodeID: 全局序号
  let codeCounter = 1000000000;

  // 遍历所有原片和切品，构建 ID 映射
  interface PieceRecord {
    codeId: string;
    paneId: string;
    slabIx: number;
    slabKey: string;
    piece: LayoutPiece;
  }

  const allRecords: PieceRecord[] = [];

  for (let si = 0; si < material.layouts.length; si++) {
    const layout = material.layouts[si];
    const { width: sw, height: sh } = parseSheetSize(layout!.sheetSize);
    const slabKey = `${sw}_${sh}`;
    if (!slabIdMap.has(slabKey)) {
      slabCounter++;
      slabIdMap.set(slabKey, `S${String(slabCounter).padStart(4, '0')}`);
    }

    for (const piece of layout!.pieces) {
      const paneKey = `${piece.width}_${piece.height}`;
      if (!paneIdMap.has(paneKey)) {
        paneCounter++;
        paneIdMap.set(paneKey, { paneId: `P${String(paneCounter).padStart(4, '0')}`, qty: 0, w: piece.width, h: piece.height });
      }
      paneIdMap.get(paneKey)!.qty++;

      codeCounter++;
      allRecords.push({
        codeId: String(codeCounter),
        paneId: paneIdMap.get(paneKey)!.paneId,
        slabIx: si + 1,
        slabKey,
        piece,
      });
    }
  }

  // ── 构建 XML ──
  const lines: string[] = [];
  lines.push('<?xml version="1.0" standalone="yes"?>');
  lines.push('<TaskData>');

  // 1. ProduceTasks
  lines.push('  <ProduceTasks>');
  lines.push(`    <TaskID>${esc(taskId)}</TaskID>`);
  lines.push(`    <TaskDate>${esc(taskDate)}</TaskDate>`);
  lines.push(`    <TaskCate>${esc(taskCate)}</TaskCate>`);
  lines.push(`    <TaskThck>${fmt2(thickness)}</TaskThck>`);
  lines.push(`    <TaskMatr>${esc(material.materialName)}</TaskMatr>`);
  lines.push(`    <TaskPlan></TaskPlan>`);
  lines.push(`    <PdctID></PdctID>`);
  lines.push('  </ProduceTasks>');

  // 2. ProduceExecs
  for (const rec of allRecords) {
    // layout info available at material.layouts[rec.slabIx - 1]
    lines.push('  <ProduceExecs>');
    lines.push(`    <ExecID>${rec.slabIx}-${rec.piece.label}</ExecID>`);
    lines.push(`    <CodeID>${rec.codeId}</CodeID>`);
    lines.push(`    <SlabID>${esc(slabIdMap.get(rec.slabKey)!)}</SlabID>`);
    lines.push(`    <SlabIX>${rec.slabIx}</SlabIX>`);
    lines.push(`    <PaneID>${rec.paneId}</PaneID>`);
    lines.push(`    <SpecThk>${fmt2(thickness)}</SpecThk>`);
    lines.push(`    <SpecWth>${fmt2(rec.piece.width)}</SpecWth>`);
    lines.push(`    <SpecHgt>${fmt2(rec.piece.height)}</SpecHgt>`);
    lines.push(`    <SpecPox>${fmt2(rec.piece.x)}</SpecPox>`);
    lines.push(`    <SpecPoy>${fmt2(rec.piece.y)}</SpecPoy>`);
    lines.push(`    <SpecRot>false</SpecRot>`);
    lines.push(`    <OrdrID></OrdrID>`);
    lines.push(`    <UnitID></UnitID>`);
    lines.push(`    <LayrID>1</LayrID>`);
    lines.push(`    <PaneKey>${esc(rec.piece.label)}</PaneKey>`);
    lines.push('  </ProduceExecs>');
  }

  // 3. OptimeSlabs
  for (let si = 0; si < material.layouts.length; si++) {
    const layout = material.layouts[si];
    const { width: sw, height: sh } = parseSheetSize(layout!.sheetSize);
    const slabKey = `${sw}_${sh}`;
    lines.push('  <OptimeSlabs>');
    lines.push(`    <SlabID>${esc(slabIdMap.get(slabKey)!)}</SlabID>`);
    lines.push(`    <SlabIX>${si + 1}</SlabIX>`);
    lines.push(`    <SlabThk>${fmt2(thickness)}</SlabThk>`);
    lines.push(`    <SlabWth>${fmt2(sw)}</SlabWth>`);
    lines.push(`    <SlabHgt>${fmt2(sh)}</SlabHgt>`);
    lines.push(`    <SlabTLT>0.00</SlabTLT>`);
    lines.push(`    <SlabTRT>0.00</SlabTRT>`);
    lines.push(`    <SlabTBT>0.00</SlabTBT>`);
    lines.push(`    <SlabTTP>0.00</SlabTTP>`);
    lines.push(`    <IsRest>false</IsRest>`);
    lines.push('  </OptimeSlabs>');
  }

  // 4. OptimePanes
  for (const [, info] of paneIdMap) {
    lines.push('  <OptimePanes>');
    lines.push(`    <PaneID>${info.paneId}</PaneID>`);
    lines.push(`    <PaneQty>${info.qty}</PaneQty>`);
    lines.push(`    <PaneWth>${fmt2(info.w)}</PaneWth>`);
    lines.push(`    <PaneHgt>${fmt2(info.h)}</PaneHgt>`);
    lines.push(`    <PaneEdg>0.00</PaneEdg>`);
    lines.push(`    <PaneXlt>0.00</PaneXlt>`);
    lines.push(`    <PaneXrt>0.00</PaneXrt>`);
    lines.push(`    <PaneXbt>0.00</PaneXbt>`);
    lines.push(`    <PaneXtp>0.00</PaneXtp>`);
    lines.push('  </OptimePanes>');
  }

  // 5. OptimePaths
  for (let si = 0; si < material.layouts.length; si++) {
    const layout = material.layouts[si];
    const { width: sw, height: sh } = parseSheetSize(layout!.sheetSize);
    const paths = buildCutPaths(layout!.pieces, 0, 0, sw, sh);
    for (let pi = 0; pi < paths.length; pi++) {
      const p = paths[pi];
      lines.push('  <OptimePaths>');
      lines.push(`    <PathIX>${pi + 1}</PathIX>`);
      lines.push(`    <SlabIX>${si + 1}</SlabIX>`);
      lines.push(`    <PathSX>${fmt2(p!.sx)}</PathSX>`);
      lines.push(`    <PathSY>${fmt2(p!.sy)}</PathSY>`);
      lines.push(`    <PathEX>${fmt2(p!.ex)}</PathEX>`);
      lines.push(`    <PathEY>${fmt2(p!.ey)}</PathEY>`);
      lines.push(`    <IsTrim>false</IsTrim>`);
      lines.push('  </OptimePaths>');
    }
  }

  lines.push('</TaskData>');
  return lines.join('\n');
}
