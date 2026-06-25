/**
 * 流程设计器（ProcessDesigner）数据转换器
 *
 * 在「设计器树形模型」（DesignerFlow）与「后端扁平 modelJson」
 * 之间双向转换。设计器使用节点的 id 作为 nodeCode，避免再做映射。
 */

import {
  APPROVER_RULE_TYPES,
  COOPERATE_MODES,
  NODE_TYPES,
  SKIP_TYPES,
  type ApprovalConfig,
  type ApproverRule,
  type ApproverRuleType,
  type ConditionBranch,
  type CooperateMode,
  type DesignerApprovalNode,
  type DesignerConditionNode,
  type DesignerFlow,
  type DesignerNode,
  type ModelJson,
  type ModelJsonConditionBranch,
  type ModelJsonNode,
  type ModelJsonTransition,
} from './types';

// ============================================================================
// 工具函数
// ============================================================================

/** 生成唯一 ID（优先 crypto.randomUUID，降级到随机字符串） */
export function generateId(): string {
  if (
    typeof globalThis !== 'undefined' &&
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }
  // 降级：时间戳 + 随机字符串（仅用于设计器内部 id，无强随机要求）
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `id-${ts}-${rand}`;
}

/** 创建默认空流程：START → END */
export function createDefaultFlow(): DesignerFlow {
  return {
    nodes: [
      { type: NODE_TYPES.START, id: generateId() },
      { type: NODE_TYPES.END, id: generateId() },
    ],
  };
}

// ============================================================================
// 类型守卫与运行时安全转换
// ============================================================================

/** 安全转 CooperateMode，未知值降级为 SINGLE */
function toCooperateMode(value: unknown): CooperateMode {
  const all = Object.values(COOPERATE_MODES) as string[];
  if (typeof value === 'string' && all.includes(value)) {
    return value as CooperateMode;
  }
  return COOPERATE_MODES.SINGLE;
}

/** 安全转 ApproverRuleType，未知值降级为 FREE */
function toApproverRuleType(value: unknown): ApproverRuleType {
  const all = Object.values(APPROVER_RULE_TYPES) as string[];
  if (typeof value === 'string' && all.includes(value)) {
    return value as ApproverRuleType;
  }
  return APPROVER_RULE_TYPES.FREE;
}

// ============================================================================
// DesignerFlow → ModelJson（扁平化）
// ============================================================================

/** 扁平化过程中的累加器 */
interface FlattenAcc {
  nodes: ModelJsonNode[];
  transitions: ModelJsonTransition[];
  conditionBranches: ModelJsonConditionBranch[];
  /** 全局 END 节点编码（审批节点 REJECT 跳转目标） */
  endNodeCode: string;
}

/** 将 ApproverRule[] 转为 modelJson 形态 */
function approverRulesToJson(rules: ApproverRule[]): ModelJsonNode['approverRules'] {
  return rules.map((rule, idx) => ({
    ruleType: rule.ruleType,
    ruleValue: rule.ruleValue,
    sortOrder: idx,
  }));
}

/** 生成 APPROVAL 节点对应的 modelJson 节点 */
function approvalToJsonNode(node: DesignerApprovalNode): ModelJsonNode {
  const json: ModelJsonNode = {
    nodeCode: node.id,
    nodeName: node.name,
    nodeType: NODE_TYPES.APPROVAL,
    cooperateMode: node.config.cooperateMode,
    approverRules: approverRulesToJson(node.config.approverRules),
  };
  if (typeof node.config.timeoutHours === 'number') {
    json.timeoutHours = node.config.timeoutHours;
  }
  if (typeof node.config.voteThreshold === 'number') {
    json.voteThreshold = node.config.voteThreshold;
  }
  return json;
}

/** 生成 CONDITION 节点对应的 modelJson 节点 */
function conditionToJsonNode(node: DesignerConditionNode): ModelJsonNode {
  return {
    nodeCode: node.id,
    nodeName: '条件分支',
    nodeType: NODE_TYPES.CONDITION,
  };
}

/** 推入一条 PASS transition（sortOrder 由累加器长度决定） */
function pushPass(
  acc: FlattenAcc,
  fromCode: string,
  toCode: string,
  skipCondition?: unknown,
): void {
  const t: ModelJsonTransition = {
    fromNodeCode: fromCode,
    toNodeCode: toCode,
    skipType: SKIP_TYPES.PASS,
    sortOrder: acc.transitions.length,
  };
  if (skipCondition !== undefined) {
    t.skipCondition = skipCondition;
  }
  acc.transitions.push(t);
}

/** 推入一条 REJECT transition（审批节点驳回 → END） */
function pushReject(acc: FlattenAcc, fromCode: string): void {
  acc.transitions.push({
    fromNodeCode: fromCode,
    toNodeCode: acc.endNodeCode,
    skipType: SKIP_TYPES.REJECT,
    sortOrder: acc.transitions.length,
  });
}

/** 过滤掉序列中的 START/END，得到「中间有效节点」列表 */
function filterMiddle(seq: DesignerNode[]): Array<DesignerApprovalNode | DesignerConditionNode> {
  const result: Array<DesignerApprovalNode | DesignerConditionNode> = [];
  for (const n of seq) {
    if (n.type === NODE_TYPES.APPROVAL || n.type === NODE_TYPES.CONDITION) {
      result.push(n);
    }
  }
  return result;
}

/**
 * 扁平化一段线性节点序列。
 *
 * 语义：把序列中的每个有效节点 push 到 acc.nodes，并补齐：
 *   - prev → 序列首节点 的 PASS transition；
 *   - 序列内部节点之间的 PASS transition；
 *   - 序列末节点 → tailTarget 的 PASS transition；
 *   - APPROVAL 节点的 REJECT → END。
 *
 * 对 CONDITION 节点：递归扁平化每条分支，分支末端连到 mergeCode（= 当前序列
 * 中 CONDITION 之后的下一个节点 id，或 tailTarget）。CONDITION 自身的入口
 * transition 由调用方负责（即 prev → CONDITION），各分支末端到 mergeCode
 * 的 PASS 由分支内部递归补齐；mergeCode 节点本身的入口由「分支末端」承担，
 * 因此主循环遇到 CONDITION 后**跳过**对其后继节点的入口 transition push。
 */
function flatten(
  sequence: Array<DesignerApprovalNode | DesignerConditionNode>,
  acc: FlattenAcc,
  prevCode: string,
  tailTarget: string,
): void {
  if (sequence.length === 0) {
    pushPass(acc, prevCode, tailTarget);
    return;
  }

  for (let i = 0; i < sequence.length; i += 1) {
    const node = sequence[i];
    const isLast = i === sequence.length - 1;
    /** 当前节点的下游目标：序列中下一个节点 id，或 tailTarget */
    const downstream: string = isLast ? tailTarget : sequence[i + 1]!.id;
    /** 上一节点是否是 CONDITION：若是，则其分支已经把当前节点作为汇聚点连过来 */
    const prevIsCondition = i > 0 && sequence[i - 1]!.type === NODE_TYPES.CONDITION;
    /** 当前节点是否是「序列首节点」：若是，prev → 当前 由 prevCode 提供 */
    const isFirst = i === 0;

    if (node!.type === NODE_TYPES.APPROVAL) {
      acc.nodes.push(approvalToJsonNode(node!));
      // 入口 PASS：仅当上游不是 CONDITION（CONDITION 的分支已把入口推过来）
      if (isFirst) {
        pushPass(acc, prevCode, node!.id);
      } else if (!prevIsCondition) {
        // 上一节点是 APPROVAL：上一节点 → 当前
        pushPass(acc, sequence[i - 1]!.id, node!.id);
      }
      // REJECT → END
      pushReject(acc, node!.id);
      // 末尾：补 PASS → tailTarget
      if (isLast) {
        pushPass(acc, node!.id, tailTarget);
      }
      continue;
    }

    // CONDITION
    acc.nodes.push(conditionToJsonNode(node!));
    if (isFirst) {
      pushPass(acc, prevCode, node!.id);
    } else if (!prevIsCondition) {
      pushPass(acc, sequence[i - 1]!.id, node!.id);
    }

    /** CONDITION 的汇聚点 */
    const mergeCode: string = downstream;

    for (let bi = 0; bi < node!.branches.length; bi += 1) {
      const branch = node!.branches[bi];
      const branchValid = filterMiddle(branch!.children);

      if (branchValid.length === 0) {
        // 空分支：CONDITION → mergeCode（带分支条件）
        pushPass(acc, node!.id, mergeCode, branch!.expression);
        acc.conditionBranches.push({
          nodeCode: node!.id,
          expression: branch!.expression,
          toNodeCode: mergeCode,
          isDefault: branch!.isDefault,
          sortOrder: bi,
        });
        continue;
      }

      // CONDITION → 分支首节点（带分支条件）
      const entry = branchValid[0]!.id;
      pushPass(acc, node!.id, entry, branch!.expression);
      // 分支内部递归：以 node.id（CONDITION 自身）作为 prev——但入口 transition
      // 我们已经手动 push 过，因此调用 flatten 时需要避免重复 push prev → entry。
      // 实现方式：让 flatten 把分支当作一个新序列，prev=node.id；但其首节点的
      // 入口判断要识别「上一节点是 CONDITION」。由于这里的 prev 不在 sequence 内，
      // flatten 内部按 isFirst 分支会调用 pushPass(prevCode, entry)，重复！
      // 因此采用「跳过首节点入口」的策略：手动处理首节点，再以首节点为 prev 递归 rest。
      pushApprovalOrConditionBody(branchValid[0]!, acc);
      const rest = branchValid.slice(1);
      if (rest.length === 0) {
        // 分支只有一个节点：把它连到 mergeCode
        connectToMerge(branchValid[0]!, mergeCode, acc);
      } else {
        flatten(rest, acc, branchValid[0]!.id, mergeCode);
      }

      acc.conditionBranches.push({
        nodeCode: node!.id,
        expression: branch!.expression,
        toNodeCode: entry,
        isDefault: branch!.isDefault,
        sortOrder: bi,
      });
    }

    // 注意：mergeCode 节点的入口 transition 已由各分支补齐，主循环遇到
    // 下一个节点时通过 prevIsCondition 标记跳过补 push。
  }
}

/**
 * 仅 push 节点本身（APPROVAL push 节点 + REJECT；CONDITION 仅 push 节点）。
 * 不 push 入口 transition；调用方需自行处理入口。
 */
function pushApprovalOrConditionBody(
  node: DesignerApprovalNode | DesignerConditionNode,
  acc: FlattenAcc,
): void {
  if (node.type === NODE_TYPES.APPROVAL) {
    acc.nodes.push(approvalToJsonNode(node));
    pushReject(acc, node.id);
    return;
  }
  acc.nodes.push(conditionToJsonNode(node));
}

/** 把单节点（作为分支末端）连到 mergeCode */
function connectToMerge(
  node: DesignerApprovalNode | DesignerConditionNode,
  mergeCode: string,
  acc: FlattenAcc,
): void {
  if (node.type === NODE_TYPES.APPROVAL) {
    pushPass(acc, node.id, mergeCode);
  }
  // CONDITION 作为分支末端：理论上其分支应自行连到 mergeCode；
  // 一期不支持「CONDITION 作为分支唯一节点」深度嵌套场景，这里不补 transition。
}

/** 主入口：DesignerFlow → ModelJson */
export function designerFlowToModelJson(flow: DesignerFlow): ModelJson {
  const startNode = flow.nodes.find((n) => n.type === NODE_TYPES.START);
  const endNode = flow.nodes.find((n) => n.type === NODE_TYPES.END);

  // 容错：若缺 START/END，重建一份默认空流程
  if (!startNode || !endNode) {
    return designerFlowToModelJson(createDefaultFlow());
  }

  const acc: FlattenAcc = {
    nodes: [],
    transitions: [],
    conditionBranches: [],
    endNodeCode: endNode.id,
  };

  acc.nodes.push({
    nodeCode: startNode.id,
    nodeName: '开始',
    nodeType: NODE_TYPES.START,
  });

  const middle = filterMiddle(flow.nodes);
  flatten(middle, acc, startNode.id, endNode.id);

  acc.nodes.push({
    nodeCode: endNode.id,
    nodeName: '结束',
    nodeType: NODE_TYPES.END,
  });

  return {
    nodes: acc.nodes,
    transitions: acc.transitions,
    conditionBranches: acc.conditionBranches,
  };
}

// ============================================================================
// ModelJson → DesignerFlow（重建树形）
// ============================================================================

/** 从 modelJson 节点重建 ApprovalConfig */
function jsonNodeToApprovalConfig(node: ModelJsonNode): ApprovalConfig {
  const rules: ApproverRule[] = (node.approverRules ?? [])
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((r) => ({
      id: generateId(),
      ruleType: toApproverRuleType(r.ruleType),
      ruleValue: typeof r.ruleValue === 'string' ? r.ruleValue : '',
    }));

  const config: ApprovalConfig = {
    cooperateMode: toCooperateMode(node.cooperateMode),
    approverRules: rules,
  };
  if (typeof node.timeoutHours === 'number') {
    config.timeoutHours = node.timeoutHours;
  }
  if (typeof node.voteThreshold === 'number') {
    config.voteThreshold = node.voteThreshold;
  }
  return config;
}

/**
 * 估算多个分支起点的最近公共汇聚点。
 *
 * 算法：从每个分支起点沿 PASS 主路径（取第一条 PASS transition）步进，
 * 收集访问序列；返回「第一条路径」中最早出现在所有路径里的节点 code，
 * 若无则返回 stopCode。
 */
function computeMergeCode(
  branchEntries: string[],
  passOut: Map<string, ModelJsonTransition[]>,
  stopCode: string,
): string {
  if (branchEntries.length === 0) return stopCode;
  if (branchEntries.length === 1) return stopCode;

  const paths: string[][] = branchEntries.map((entry) => {
    const visited: string[] = [];
    let cur: string = entry;
    let safety = 0;
    while (cur && cur !== stopCode && safety < 200) {
      safety += 1;
      if (visited.includes(cur)) break;
      visited.push(cur);
      const outs = passOut.get(cur);
      if (!outs || outs.length === 0) break;
      cur = outs[0]!.toNodeCode;
    }
    visited.push(stopCode);
    return visited;
  });

  const [first, ...rest] = paths;
  for (const code of first!) {
    if (rest.every((p) => p.includes(code))) {
      return code;
    }
  }
  return stopCode;
}

/** 主入口：ModelJson → DesignerFlow */
export function modelJsonToDesignerFlow(json: ModelJson): DesignerFlow {
  if (!json || !Array.isArray(json.nodes) || !Array.isArray(json.transitions)) {
    return createDefaultFlow();
  }

  const nodeMap = new Map<string, ModelJsonNode>();
  for (const n of json.nodes) {
    if (n && typeof n.nodeCode === 'string') {
      nodeMap.set(n.nodeCode, n);
    }
  }

  const startJson = json.nodes.find((n) => n.nodeType === NODE_TYPES.START);
  const endJson = json.nodes.find((n) => n.nodeType === NODE_TYPES.END);
  if (!startJson || !endJson) return createDefaultFlow();

  // 索引：按 from 分组的 PASS transitions
  const passOut = new Map<string, ModelJsonTransition[]>();
  for (const t of json.transitions) {
    if (t.skipType !== SKIP_TYPES.PASS) continue;
    const arr = passOut.get(t.fromNodeCode) ?? [];
    arr.push(t);
    passOut.set(t.fromNodeCode, arr);
  }

  // 索引：CONDITION 分支
  const branchMap = new Map<string, ModelJsonConditionBranch[]>();
  for (const b of json.conditionBranches ?? []) {
    const key = b.nodeCode ?? b.nodeId;
    if (typeof key !== 'string') continue;
    const arr = branchMap.get(key) ?? [];
    arr.push(b);
    branchMap.set(key, arr);
  }

  /**
   * 从 fromCode 的下一个 PASS 目标开始步进，沿主路径收集线性节点，
   * 直到遇到 stopCode 或 END。遇到 CONDITION 时还原其分支并跳到汇聚点。
   */
  function walk(fromCode: string, stopCode: string, visited: Set<string>): DesignerNode[] {
    const result: DesignerNode[] = [];
    let cur = fromCode;
    let safety = 0;
    while (cur !== stopCode && safety < 1000) {
      safety += 1;
      if (visited.has(cur)) break;
      visited.add(cur);

      const outs = passOut.get(cur) ?? [];
      if (outs.length === 0) break;
      const nextCode = outs[0]!.toNodeCode;
      if (nextCode === stopCode) break;

      const nextNode = nodeMap.get(nextCode);
      if (!nextNode) break;
      if (nextNode.nodeType === NODE_TYPES.END) break;

      if (nextNode.nodeType === NODE_TYPES.APPROVAL) {
        result.push({
          type: NODE_TYPES.APPROVAL,
          id: nextNode.nodeCode,
          name: nextNode.nodeName,
          config: jsonNodeToApprovalConfig(nextNode),
        });
        cur = nextCode;
        continue;
      }

      if (nextNode.nodeType === NODE_TYPES.CONDITION) {
        // 优先使用 conditionBranches 元数据；否则回退到该节点的 PASS transitions
        const meta = branchMap.get(nextNode.nodeCode);
        const fallback: ModelJsonConditionBranch[] =
          meta && meta.length > 0
            ? meta
            : (passOut.get(nextNode.nodeCode) ?? []).map((t, idx, arr) => ({
                nodeCode: nextNode.nodeCode,
                expression: t.skipCondition,
                toNodeCode: t.toNodeCode,
                isDefault: idx === arr.length - 1,
                sortOrder: idx,
              }));

        const branchEntries = fallback.map((b) => b.toNodeCode);
        const mergeCode = computeMergeCode(branchEntries, passOut, stopCode);

        const branches: ConditionBranch[] = fallback
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((b) => buildBranch(b, mergeCode, nodeMap, branchMap, passOut, visited));

        result.push({
          type: NODE_TYPES.CONDITION,
          id: nextNode.nodeCode,
          branches,
        });

        cur = mergeCode;
        if (cur === stopCode) break;
        continue;
      }

      // CC/GATEWAY 等一期不支持，跳过
      cur = nextCode;
    }
    return result;
  }

  try {
    const middle = walk(startJson.nodeCode, endJson.nodeCode, new Set<string>());
    return {
      nodes: [
        { type: NODE_TYPES.START, id: startJson.nodeCode },
        ...middle,
        { type: NODE_TYPES.END, id: endJson.nodeCode },
      ],
    };
  } catch {
    return createDefaultFlow();
  }
}

/** 重建单条 ConditionBranch，从 entry 步进到 mergeCode */
function buildBranch(
  meta: ModelJsonConditionBranch,
  mergeCode: string,
  nodeMap: Map<string, ModelJsonNode>,
  branchMap: Map<string, ModelJsonConditionBranch[]>,
  passOut: Map<string, ModelJsonTransition[]>,
  outerVisited: Set<string>,
): ConditionBranch {
  const children: DesignerNode[] = [];
  const entry = meta.toNodeCode;
  const localVisited = new Set<string>(outerVisited);

  if (entry !== mergeCode) {
    const head = nodeMap.get(entry);
    if (head) {
      if (head.nodeType === NODE_TYPES.APPROVAL) {
        children.push({
          type: NODE_TYPES.APPROVAL,
          id: head.nodeCode,
          name: head.nodeName,
          config: jsonNodeToApprovalConfig(head),
        });
        localVisited.add(head.nodeCode);
        children.push(...walkBranchTail(head.nodeCode, mergeCode, nodeMap, branchMap, passOut, localVisited));
      } else if (head.nodeType === NODE_TYPES.CONDITION) {
        // 嵌套 CONDITION：仅还原分支壳层，子节点深度展开能力一期不实现
        const innerMeta = branchMap.get(head.nodeCode) ?? [];
        const innerBranches: ConditionBranch[] = innerMeta
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((ib) => ({
            id: generateId(),
            name: ib.isDefault ? '默认分支' : '条件分支',
            isDefault: ib.isDefault,
            expression: ib.expression,
            children: [],
          }));
        children.push({
          type: NODE_TYPES.CONDITION,
          id: head.nodeCode,
          branches: innerBranches,
        });
        localVisited.add(head.nodeCode);
      }
    }
  }

  return {
    id: generateId(),
    name: meta.isDefault ? '默认分支' : '条件分支',
    isDefault: meta.isDefault,
    expression: meta.expression,
    children,
  };
}

/** 沿 PASS 主路径继续步进收集分支后续节点（不重新展开 CONDITION 嵌套） */
function walkBranchTail(
  fromCode: string,
  stopCode: string,
  nodeMap: Map<string, ModelJsonNode>,
  _branchMap: Map<string, ModelJsonConditionBranch[]>,
  passOut: Map<string, ModelJsonTransition[]>,
  visited: Set<string>,
): DesignerNode[] {
  const result: DesignerNode[] = [];
  let cur = fromCode;
  let safety = 0;
  while (cur !== stopCode && safety < 500) {
    safety += 1;
    const outs = passOut.get(cur) ?? [];
    if (outs.length === 0) break;
    const nextCode = outs[0]!.toNodeCode;
    if (nextCode === stopCode) break;
    if (visited.has(nextCode)) break;
    visited.add(nextCode);
    const nextNode = nodeMap.get(nextCode);
    if (!nextNode) break;
    if (nextNode.nodeType === NODE_TYPES.END) break;
    if (nextNode.nodeType === NODE_TYPES.APPROVAL) {
      result.push({
        type: NODE_TYPES.APPROVAL,
        id: nextNode.nodeCode,
        name: nextNode.nodeName,
        config: jsonNodeToApprovalConfig(nextNode),
      });
      cur = nextCode;
      continue;
    }
    // 一期：分支内嵌套 CONDITION 仅 push 节点壳，不深度展开
    if (nextNode.nodeType === NODE_TYPES.CONDITION) {
      const innerMeta = _branchMap.get(nextNode.nodeCode) ?? [];
      result.push({
        type: NODE_TYPES.CONDITION,
        id: nextNode.nodeCode,
        branches: innerMeta
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((ib) => ({
            id: generateId(),
            name: ib.isDefault ? '默认分支' : '条件分支',
            isDefault: ib.isDefault,
            expression: ib.expression,
            children: [],
          })),
      });
      // 嵌套场景一期不深度展开，跳出避免无限循环
      break;
    }
    cur = nextCode;
  }
  return result;
}
