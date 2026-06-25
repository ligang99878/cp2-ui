import { Tag } from '@pane/web-core';
// Image → img (Vite);
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';

import orderProgressIcon from '../order-progress.png';

import styles from './OrderStatusFlow.module.css';
import type { OrderData } from './order-detail-constants';

import { buildSteps } from '@/utils/order-steps';
import type { StepItem, StepEntry } from '@/utils/order-steps';
import { designTokens } from '@pane/web-core';



// 完成图标 SVG 组件
const CompletedIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="14" viewBox="0 0 15 14" fill="none">
    <rect x="0.25" width="14" height="14" rx="7" fill="designTokens.blue60" />
    <path d="M6.375 8.38971L10.1667 4.375L10.75 4.99265L6.375 9.625L3.75 6.84561L4.33334 6.22796L6.375 8.38971Z" fill="white" />
  </svg>
);

// 生产步骤背景组件
const ProductionBackground = ({ steps, order, containerRef }: { steps: StepEntry[]; order: OrderData; containerRef: React.RefObject<HTMLDivElement | null> }) => {
  const [backgroundStyle, setBackgroundStyle] = useState<React.CSSProperties>({ display: 'none' });

  useEffect(() => {
    const updateBackgroundPosition = () => {
      const container = containerRef.current;
      if (!container) return;

      const readyProductionEl = container.querySelector('[data-step-key="ready_production"]');
      const productionCompleteEl = container.querySelector('[data-step-key="production_complete"]');
      const timelineSection = container.closest('.order-process-timeline-section') || container;

      if (readyProductionEl && productionCompleteEl && timelineSection) {
        const timelineRect = timelineSection.getBoundingClientRect();
        const readyRect = readyProductionEl.getBoundingClientRect();
        const completeRect = productionCompleteEl.getBoundingClientRect();

        const leftOffset = readyRect.left - timelineRect.left + readyRect.width / 2;
        const rightOffset = completeRect.left - timelineRect.left + completeRect.width;
        const width = rightOffset - leftOffset;

        setBackgroundStyle({ left: `${leftOffset}px`, width: `${width}px`, display: 'block' });
      } else {
        setBackgroundStyle({ display: 'none' });
      }
    };

    const timer = setTimeout(updateBackgroundPosition, 100);
    window.addEventListener('resize', updateBackgroundPosition);

    const container = containerRef.current;
    let resizeObserver: ResizeObserver | undefined;
    if (container) {
      resizeObserver = new ResizeObserver(updateBackgroundPosition);
      resizeObserver.observe(container);
    }

    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateBackgroundPosition);
      resizeObserver?.disconnect();
    };
  }, [steps, containerRef]);

  const productionProgress = useMemo(() => {
    const flat = steps.filter((s): s is StepItem => !Array.isArray(s));
    const completedCount = flat.filter(s => s.status === 'completed').length;
    return flat.length > 0 ? Math.round((completedCount / flat.length) * 100) : 0;
  }, [steps]);

  const patchCount = order?.patchInProgressCount || order?.replenishCount || 0;

  return (
    <div className="production-steps-background" style={backgroundStyle}>
      <div className="production-steps-background-content">
        <div className="production-steps-background-content-item">
          <img src={typeof orderProgressIcon === 'string' ? orderProgressIcon : orderProgressIcon.src} width={20} height={20} alt="生产进度" />
          <span>生产中({productionProgress}%)</span>
        </div>
        {patchCount > 0 && (
          <Tag color="designTokens.textPlaceholder" className={styles.rounded3}>补+{patchCount}</Tag>
        )}
      </div>
    </div>
  );
};

const OrderProcessTimeline = ({ status, order }: { status: string; order: OrderData }) => {
  const steps = useMemo(() => buildSteps(status), [status]);
  const sectionRef = useRef<HTMLDivElement>(null);

  if (status === 'VOIDED') {
    return <div className="order-process-voided-notice">该订单已作废</div>;
  }

  return (
    <div className="order-process-main">
      <TransformWrapper
        initialScale={1}
        minScale={1}
        maxScale={1}
        initialPositionX={0}
        initialPositionY={0}
        limitToBounds={true}
        doubleClick={{ disabled: true }}
        wheel={{ step: 0.2 }}
        panning={{ velocityDisabled: true }}
      >
        <TransformComponent
          wrapperStyle={{ width: '100%', height: '100%' }}
        >
          <div className="order-process-timeline-section" ref={sectionRef}>
            <ProductionBackground steps={steps} order={order} containerRef={sectionRef} />
            {steps.map((step, index) => (
              <React.Fragment key={index}>
                {Array.isArray(step) ? (
                  <div
                    className="order-process-timeline-list"
                    data-step-key={`branch-${index}`}
                    style={{ paddingBottom: step.length % 2 === 0 ? 0 : 60 }}
                  >
                    {step.map((item, i) => (
                      <div
                        key={item.key}
                        className={`order-process-timeline-list-item ${
                          item.status === 'completed' || item.status === 'active' ? 'active' : ''
                        }`}
                        style={{ marginBottom: i === Math.floor(step.length / 2) ? 16 : 0.5 }}
                      >
                        <div className={`order-process-timeline-list-item-content ${
                          i <= Math.floor(step.length / 2) ? 'top' : 'bottom'
                        }`}>
                          <div className="order-process-timeline-list-item-connector">
                            <div className={`order-process-timeline-connector-line ${
                              item.status === 'completed' || item.status === 'active' ? 'completed' : ''
                            }`} />
                            {item.status === 'completed' ? <CompletedIcon /> : (
                              <div className={`order-process-timeline-icon ${item.status === 'active' ? 'active' : ''}`}>
                                <div className="circle" />
                              </div>
                            )}
                            <div className={`order-process-timeline-connector-line ${
                              item.status === 'completed' || item.status === 'active' ? 'completed' : ''
                            }`} />
                          </div>
                          <div className="order-process-timeline-details">
                            <div className="order-process-timeline-label">
                              {item.label}
                              {item.progress && <span>({item.progress})</span>}
                            </div>
                            {(item.patchCount ?? 0) > 0 && (
                              <Tag color="designTokens.textPlaceholder" className={styles.rounded}>补+{item.patchCount}</Tag>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    className={`order-process-timeline-item ${step.status === 'active' ? 'active' : ''}`}
                    data-step-key={step.key}
                  >
                    <div className="order-process-timeline-connector">
                      {((index !== 0 && !Array.isArray(steps[index - 1])) || index === 0) && (
                        <div className={`order-process-timeline-connector-line ${
                          index === 0 ? 'transparent' : step.status === 'completed' ? 'completed' : ''
                        }`} />
                      )}
                      {step.status === 'completed' ? <CompletedIcon /> : (
                        <div className={`order-process-timeline-icon ${step.status === 'active' ? 'active' : ''}`}>
                          <div className="circle" />
                        </div>
                      )}
                      {((index !== steps.length - 1 && !Array.isArray(steps[index + 1])) || index === steps.length - 1) && (
                        <div className={`order-process-timeline-connector-line ${
                          index === steps.length - 1 ? 'transparent' : step.status === 'completed' ? 'completed' : ''
                        }`} />
                      )}
                    </div>
                    <div className="order-process-timeline-details">
                      <div className="order-process-timeline-label">
                        {step.label}
                        {step.progress && <span>({step.progress})</span>}
                      </div>
                      {(step.patchCount ?? 0) > 0 && (
                        <Tag color="designTokens.textPlaceholder" className={styles.rounded}>补+{step.patchCount}</Tag>
                      )}
                    </div>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        </TransformComponent>
      </TransformWrapper>
    </div>
  );
};

export const OrderProgressSection = ({ order }: { order: OrderData }) => {
  return (
    <div className={`${styles.mb16} order-process`}>
      <div className="order-process-bg" />
      <OrderProcessTimeline status={order.status} order={order} />
    </div>
  );
};
