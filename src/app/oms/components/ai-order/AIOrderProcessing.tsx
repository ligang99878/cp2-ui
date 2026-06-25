import React, { useState, useEffect } from 'react';

import styles from './AIOrderProcessing.module.css';
import type { AiPhase } from './types';
import { designTokens } from '@pane/web-core';


interface AIOrderProcessingProps { onComplete: () => void; }

const PHASES: { key: AiPhase; label: string; duration: number }[] = [
  { key: 'uploading', label: '正在上传文件', duration: 800 },
  { key: 'parsing', label: 'AI正在解析文件', duration: 1000 },
  { key: 'thinking', label: 'AI正在识别产品规格', duration: 1200 },
  { key: 'content', label: 'AI录单中', duration: 1000 },
];

const KEYFRAMES = `
@keyframes aiArrowFloat { 0%, 100% { transform: translateY(0); opacity: 1; } 50% { transform: translateY(-6px); opacity: 0.6; } }
@keyframes aiScanDoc { 0%, 100% { transform: translateY(0); opacity: 0.5; } 50% { transform: translateY(38px); opacity: 0.8; } }
@keyframes aiSearchMove { 0% { transform: translate(-8px,-6px) scale(0.95); } 33% { transform: translate(6px,2px) scale(1.05); } 66% { transform: translate(-4px,6px) scale(1); } 100% { transform: translate(-8px,-6px) scale(0.95); } }
@keyframes aiPenWrite { 0%, 100% { transform: translate(0,0); } 50% { transform: translate(16px,0); } }
@keyframes aiLineGrow { 0% { stroke-dashoffset: 20; } 100% { stroke-dashoffset: 0; } }
@keyframes dotAppear { 0%, 20% { opacity: 0; } 40% { opacity: 1; } 60%, 100% { opacity: 0; } }
`;

const PhaseIcon = ({ phase }: { phase: AiPhase }) => {
  if (phase === 'uploading') return (
    <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
      <rect x="22" y="18" width="36" height="46" rx="4" stroke="designTokens.blue60" strokeWidth="2" fill="none" />
      <line x1="30" y1="34" x2="50" y2="34" stroke="designTokens.blue60" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
      <line x1="30" y1="42" x2="46" y2="42" stroke="designTokens.blue60" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
      <path className={styles.animArrowFloat} d="M40 8 L40 28 M32 16 L40 8 L48 16" stroke="designTokens.blue60" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  if (phase === 'parsing') return (
    <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
      <rect x="22" y="14" width="36" height="52" rx="4" stroke="designTokens.blue60" strokeWidth="2" fill="none" />
      <line x1="30" y1="28" x2="50" y2="28" stroke="designTokens.blue60" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
      <line x1="30" y1="36" x2="46" y2="36" stroke="designTokens.blue60" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
      <rect className={styles.animScanDoc} x="20" y="14" width="40" height="6" rx="2" fill="rgba(25,104,252,0.12)" />
    </svg>
  );
  if (phase === 'thinking') return (
    <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
      <rect x="22" y="14" width="36" height="52" rx="4" stroke="designTokens.blue60" strokeWidth="2" fill="none" opacity="0.4" />
      <g className={styles.animSearchMove}>
        <circle cx="42" cy="38" r="12" stroke="designTokens.blue60" strokeWidth="2.5" fill="rgba(25,104,252,0.06)" />
        <line x1="51" y1="47" x2="58" y2="54" stroke="designTokens.blue60" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  );
  return (
    <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
      <rect x="22" y="14" width="36" height="52" rx="4" stroke="designTokens.blue60" strokeWidth="2" fill="none" />
      <line x1="30" y1="28" x2="50" y2="28" stroke="designTokens.blue60" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      <line x1="30" y1="36" x2="46" y2="36" stroke="designTokens.blue60" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      <line x1="30" y1="44" x2="50" y2="44" stroke="designTokens.blue60" strokeWidth="2" strokeLinecap="round" strokeDasharray="20" className={styles.animLineGrow} />
      <g className={styles.animPenWrite}><path d="M30 44 L52 22 L56 26 L34 48 L28 50 Z" fill="designTokens.blue60" opacity="0.8" /></g>
    </svg>
  );
};

const AnimatedDots = () => (
  <span>{[0, 1, 2, 3, 4, 5].map(i => (<span key={i} style={{ animation: `dotAppear 1.8s ${i * 0.3}s infinite`, opacity: 0 }}>.</span>))}</span>
);

export default function AIOrderProcessing({ onComplete }: AIOrderProcessingProps) {
  const [phaseIndex, setPhaseIndex] = useState(0);

  useEffect(() => {
    if (phaseIndex >= PHASES.length) { onComplete(); return; }
    const t = setTimeout(() => setPhaseIndex(i => i + 1), PHASES[phaseIndex]!.duration);
    return () => clearTimeout(t);
  }, [phaseIndex, onComplete]);

  // 动画阶段走完后停留在最后一个阶段，保持左侧面板可见
  const current = PHASES[Math.min(phaseIndex, PHASES.length - 1)];

  return (
    <div className={styles.processingContainer}>
      <style>{KEYFRAMES}</style>
      <div className={styles.iconWrapper}><PhaseIcon phase={current!.key} /></div>
      <div className={styles.statusText}>{current!.label}<AnimatedDots /></div>
    </div>
  );
}
