import { create } from 'zustand';

import { bomDomainApi } from '@/api/bom.api';
import type { BomStepView, BomLineView } from '@/components/bom/bom-types';

// ── Types ─────────────────────────────────────────────────────────

interface BomEditorState {
  /** Current BOM ID being edited */
  bomId: string | null;
  /** Local draft steps (mutable copy) */
  steps: BomStepView[];
  /** Last-saved snapshot for dirty comparison */
  savedSnapshot: BomStepView[];
  /** Currently focused step ID */
  activeStepId: string | null;
  /** Undo history (past states) */
  undoStack: BomStepView[][];
  /** Redo history (future states) */
  redoStack: BomStepView[][];
  /** Save in progress */
  saving: boolean;
  /** Last save error */
  saveError: string | null;
}

interface BomEditorActions {
  /** Load BOM data into editor (resets history) */
  load: (bomId: string, steps: BomStepView[]) => void;
  /** Reset editor state */
  reset: () => void;

  // ── Step mutations ─────────────────────────────────────────
  addStep: (step: BomStepView) => void;
  updateStep: (stepId: string, patch: Partial<BomStepView>) => void;
  deleteStep: (stepId: string) => void;
  moveStep: (stepId: string, direction: 'up' | 'down') => void;
  setActiveStep: (stepId: string | null) => void;

  // ── Line mutations ─────────────────────────────────────────
  addLine: (stepId: string, line: BomLineView) => void;
  updateLine: (stepId: string, lineId: string, patch: Partial<BomLineView>) => void;
  deleteLine: (stepId: string, lineId: string) => void;
  moveLine: (stepId: string, lineId: string, direction: 'up' | 'down') => void;

  // ── History ────────────────────────────────────────────────
  undo: () => void;
  redo: () => void;

  // ── Persistence ────────────────────────────────────────────
  save: () => Promise<void>;

  // ── Computed-like ──────────────────────────────────────────
  isDirty: () => boolean;
  canUndo: () => boolean;
  canRedo: () => boolean;
}

export type BomEditorStore = BomEditorState & BomEditorActions;

const MAX_UNDO_STACK = 50;

// ── Helper: deep clone steps (structuredClone) ────────────────────

function cloneSteps(steps: BomStepView[]): BomStepView[] {
  return structuredClone(steps);
}

// ── Store ─────────────────────────────────────────────────────────

export const useBomEditorStore = create<BomEditorStore>((set, get) => ({
  // ── Initial state ──────────────────────────────────────────────
  bomId: null,
  steps: [],
  savedSnapshot: [],
  activeStepId: null,
  undoStack: [],
  redoStack: [],
  saving: false,
  saveError: null,

  // ── Load / Reset ───────────────────────────────────────────────
  load: (bomId, steps) => {
    const cloned = cloneSteps(steps);
    set({
      bomId,
      steps: cloned,
      savedSnapshot: cloneSteps(steps),
      activeStepId: cloned[0]?.id ?? null,
      undoStack: [],
      redoStack: [],
      saving: false,
      saveError: null,
    });
  },

  reset: () => set({
    bomId: null,
    steps: [],
    savedSnapshot: [],
    activeStepId: null,
    undoStack: [],
    redoStack: [],
    saving: false,
    saveError: null,
  }),

  // ── Step mutations ─────────────────────────────────────────────
  addStep: (step) => {
    const { steps } = get();
    pushHistory(set, get);
    set({ steps: [...steps, step] });
  },

  updateStep: (stepId, patch) => {
    const { steps } = get();
    pushHistory(set, get);
    set({
      steps: steps.map((s) =>
        s.id === stepId ? { ...s, ...patch, lines: patch.lines ?? s.lines } : s,
      ),
    });
  },

  deleteStep: (stepId) => {
    const { steps, activeStepId } = get();
    pushHistory(set, get);
    const newSteps = steps.filter((s) => s.id !== stepId);
    set({
      steps: newSteps,
      activeStepId: activeStepId === stepId ? (newSteps[0]?.id ?? null) : activeStepId,
    });
  },

  moveStep: (stepId, direction) => {
    const { steps } = get();
    const idx = steps.findIndex((s) => s.id === stepId);
    if (idx < 0) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= steps.length) return;
    pushHistory(set, get);
    const newSteps = [...steps];
    [newSteps[idx], newSteps[targetIdx]] = [newSteps[targetIdx]!, newSteps[idx]!];
    // Update stepNo to reflect new order
    set({
      steps: newSteps.map((s, i) => ({ ...s, stepNo: i + 1 })),
    });
  },

  setActiveStep: (stepId) => set({ activeStepId: stepId }),

  // ── Line mutations ─────────────────────────────────────────────
  addLine: (stepId, line) => {
    const { steps } = get();
    pushHistory(set, get);
    set({
      steps: steps.map((s) =>
        s.id === stepId ? { ...s, lines: [...s.lines, line] } : s,
      ),
    });
  },

  updateLine: (stepId, lineId, patch) => {
    const { steps } = get();
    pushHistory(set, get);
    set({
      steps: steps.map((s) =>
        s.id === stepId
          ? {
              ...s,
              lines: s.lines.map((l) =>
                l.id === lineId ? { ...l, ...patch } : l,
              ),
            }
          : s,
      ),
    });
  },

  deleteLine: (stepId, lineId) => {
    const { steps } = get();
    pushHistory(set, get);
    set({
      steps: steps.map((s) =>
        s.id === stepId
          ? { ...s, lines: s.lines.filter((l) => l.id !== lineId) }
          : s,
      ),
    });
  },

  moveLine: (stepId, lineId, direction) => {
    const { steps } = get();
    const step = steps.find((s) => s.id === stepId);
    if (!step) return;
    const idx = step.lines.findIndex((l) => l.id === lineId);
    if (idx < 0) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= step.lines.length) return;
    pushHistory(set, get);
    const newLines = [...step.lines];
    [newLines[idx], newLines[targetIdx]] = [newLines[targetIdx]!, newLines[idx]!];
    set({
      steps: steps.map((s) =>
        s.id === stepId
          ? { ...s, lines: newLines.map((l, i) => ({ ...l, lineNo: i + 1 })) }
          : s,
      ),
    });
  },

  // ── Undo / Redo ────────────────────────────────────────────────
  undo: () => {
    const { undoStack, steps, redoStack } = get();
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    set({
      steps: prev,
      undoStack: undoStack.slice(0, -1),
      redoStack: [...redoStack, cloneSteps(steps)],
    });
  },

  redo: () => {
    const { redoStack, steps, undoStack } = get();
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    set({
      steps: next,
      redoStack: redoStack.slice(0, -1),
      undoStack: [...undoStack, cloneSteps(steps)],
    });
  },

  // ── Save ───────────────────────────────────────────────────────
  save: async () => {
    const { bomId, steps } = get();
    if (!bomId) return;
    set({ saving: true, saveError: null });
    try {
      // 清洗前端临时 ID（tmp: 前缀），让后端执行 create 而非 update
      // 后端 BulkUpsertStepInput 要求 sequence 字段，前端内部用 stepNo，此处做映射
      const payload = steps.map((step) => ({
        ...step,
        id: step.id?.startsWith('tmp:') ? undefined : step.id,
        sequence: step.stepNo,
        lines: step.lines.map((line) => ({
          ...line,
          id: line.id?.startsWith('tmp:') ? undefined : line.id,
        })),
      }));
      const res = await bomDomainApi.upsertSteps(bomId, payload);
      const returnedSteps = (res.data as { data: Array<Record<string, unknown>> }).data ?? [];
      // 用后端返回的真实 ID 替换前端临时 ID（按顺序匹配）
      const updatedSteps = steps.map((step, sIdx) => {
        const rs = returnedSteps[sIdx];
        if (!rs) return step;
        const rLines = (rs.lines ?? []) as Array<Record<string, unknown>>;
        return {
          ...step,
          id: (rs.id as string) ?? step.id,
          lines: step.lines.map((line, lIdx) => {
            const rl = rLines[lIdx];
            if (!rl) return line;
            return { ...line, id: (rl.id as string) ?? line.id };
          }),
        };
      });
      set({
        saving: false,
        steps: updatedSteps,
        savedSnapshot: cloneSteps(updatedSteps),
        undoStack: [],
        redoStack: [],
      });
    } catch (err: unknown) {
      const e = err as Record<string, unknown>;
      const resp = (e.response as Record<string, unknown>)?.data;
      let msg = '保存失败';
      if (resp && typeof resp === 'object') {
        const m = (resp as Record<string, unknown>).message;
        if (typeof m === 'string' && m) msg = m;
        else {
          const em = (resp as Record<string, unknown>).error;
          if (typeof em === 'string' && em) msg = em;
        }
      } else if (typeof e.message === 'string' && e.message) {
        msg = e.message;
      }
      set({ saving: false, saveError: msg });
      throw err;
    }
  },

  // ── Computed-like helpers ───────────────────────────────────────
  isDirty: () => {
    const { steps, savedSnapshot } = get();
    return JSON.stringify(steps) !== JSON.stringify(savedSnapshot);
  },

  canUndo: () => get().undoStack.length > 0,
  canRedo: () => get().redoStack.length > 0,
}));

// ── Internal: push current state onto undo stack ──────────────────

function pushHistory(
  set: (partial: Partial<BomEditorState>) => void,
  get: () => BomEditorState,
) {
  const { steps, undoStack } = get();
  const newStack = [...undoStack, cloneSteps(steps)];
  if (newStack.length > MAX_UNDO_STACK) {
    newStack.shift();
  }
  set({ undoStack: newStack, redoStack: [] });
}
