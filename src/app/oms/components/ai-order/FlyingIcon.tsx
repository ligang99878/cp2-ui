import { designTokens } from '@pane/web-core';

export interface FlyingAnimationTarget {
  endX: number;
  endY: number;
  /** 标签到达目标位置时调用（淡出开始前），用于同步恢复目标文字的 opacity */
  onArrived?: () => void;
}

// 总时间预算 800ms，拆分为飞行阶段和淡出阶段
const TOTAL_BUDGET_MS = 800;
const FADE_DURATION_MS = 200;
const FLY_BUDGET_MS = TOTAL_BUDGET_MS - FADE_DURATION_MS; // 600ms
const FLY_DURATION_MS = 300; // 每个标签的飞行时长

/**
 * 使用 Web Animations API 创建批量飞入动画（零 React 开销）
 * 全部动画过程控制在 0.8 秒内完成。
 * 分两阶段：
 *   Phase 1 — 飞行（300ms）：从起点沿抛物线飞到终点，到达时 opacity 为 1
 *   Phase 2 — 淡出（200ms）：在终点位置原地淡出，与目标文字淡入同步
 * @returns 所有动画（含淡出）最终完成的时间（ms），用于安排状态清理
 */
export function launchFlyingAnimations(
  processName: string,
  startX: number,
  startY: number,
  targets: FlyingAnimationTarget[],
): number {
  const n = targets.length;
  if (n === 0) return 0;

  // 注入样式（只注入一次）
  if (!document.getElementById('__flying-icon-style')) {
    const style = document.createElement('style');
    style.id = '__flying-icon-style';
    style.textContent = `
      .flying-icon-framer {
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .flying-icon-content {
        display: flex;
        align-items: center;
        transform: translate(-50%, -50%);
        background: linear-gradient(135deg, rgba(22, 93, 255, 0.15), rgba(22, 93, 255, 0.05));
        border: 1px solid rgba(22, 93, 255, 0.6);
        border-radius: 20px;
        padding: 4px 10px;
        font-size: 12px;
        color: designTokens.blue60;
        white-space: nowrap;
        box-shadow: 0 4px 12px rgba(22, 93, 255, 0.25), 0 2px 4px rgba(0, 0, 0, 0.1);
        backdrop-filter: blur(8px);
        transform-origin: center;
      }
      .flying-icon-text {
        font-weight: 500;
        max-width: 100px;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    `;
    document.head.appendChild(style);
  }

  // 动态计算错开延迟：确保 stagger*(n-1) + FLY_DURATION <= FLY_BUDGET
  const stagger = n > 1
    ? Math.min(40, Math.max(8, (FLY_BUDGET_MS - FLY_DURATION_MS) / (n - 1)))
    : 0;

  targets.forEach((target, idx) => {
    const dx = target.endX - startX;
    const dy = target.endY - startY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const arcHeight = Math.min(120, dist * 0.25);
    const delay = idx * stagger;

    // 命令式创建 DOM 元素（不经过 React）
    const el = document.createElement('div');
    el.className = 'flying-icon-framer';
    const content = document.createElement('div');
    content.className = 'flying-icon-content';
    const span = document.createElement('span');
    span.className = 'flying-icon-text';
    span.textContent = processName;
    content.appendChild(span);
    el.appendChild(content);
    el.style.cssText = 'position:fixed;z-index:9999;pointer-events:none;left:0;top:0;will-change:transform,opacity;';
    document.body.appendChild(el);

    // 抛物线 y 坐标采样
    const yAt = (t: number) => startY + dy * t - arcHeight * 4 * t * (1 - t);

    // Phase 1: 飞行阶段（300ms）
    const flyKeyframes: Keyframe[] = [
      { transform: `translate(${startX}px, ${startY}px) scale(0.6)`, opacity: 0, offset: 0 },
      { transform: `translate(${startX + dx * 0.15}px, ${yAt(0.15)}px) scale(1.0)`, opacity: 1, offset: 0.15 },
      { transform: `translate(${startX + dx * 0.5}px, ${yAt(0.5)}px) scale(1.1)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${target.endX}px, ${target.endY}px) scale(1.0)`, opacity: 1, offset: 1 },
    ];

    const flyAnim = el.animate(flyKeyframes, {
      duration: FLY_DURATION_MS,
      delay,
      easing: 'ease-in-out',
      fill: 'forwards',
    });

    flyAnim.onfinish = () => {
      // 到达目标位置，通知调用方恢复目标文字 opacity
      target.onArrived?.();

      // Phase 2: 淡出阶段（200ms）
      const fadeAnim = el.animate(
        [{ opacity: 1 }, { opacity: 0 }],
        { duration: FADE_DURATION_MS, fill: 'forwards' },
      );
      fadeAnim.onfinish = () => el.remove();
      fadeAnim.oncancel = () => el.remove();
    };

    flyAnim.oncancel = () => el.remove();
  });

  // 最后一个标签的总完成时间
  const lastDelay = (n - 1) * stagger;
  return lastDelay + FLY_DURATION_MS + FADE_DURATION_MS;
}
