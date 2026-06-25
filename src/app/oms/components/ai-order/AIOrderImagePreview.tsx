import {
  ZoomInOutlined, ZoomOutOutlined, UndoOutlined,
  RotateLeftOutlined, RotateRightOutlined,
  FullscreenOutlined, FullscreenExitOutlined,
  LeftOutlined, RightOutlined,
} from '@ant-design/icons';
import { Tooltip } from 'antd';
import React, { useState, useRef, useCallback, useEffect } from 'react';

import styles from './AIOrderImagePreview.module.css';
import { designTokens } from '@pane/web-core';


interface AIOrderImagePreviewProps {
  imageUrl: string;
  fileName: string;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  width?: string;
}

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 8;
const ZOOM_STEP = 0.2;
const WHEEL_STEP = 0.1;

/* ---- Floating circle button style (matches original system) ---- */
const floatBtnStyle: React.CSSProperties = {
  width: 28, height: 28, borderRadius: '50%', border: '1px solid designTokens.borderDefault',
  backgroundColor: designTokens.background, display: 'flex', alignItems: 'center', justifyContent: 'center',
  cursor: 'pointer', color: designTokens.textSecondary, fontSize: designTokens.fontSizeHeading02,
  boxShadow: designTokens.shadowCard,
};

 
export default function AIOrderImagePreview({
  imageUrl, fileName, collapsed, onToggleCollapse, width,
}: AIOrderImagePreviewProps) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const [isDragging, setIsDragging] = useState(false);
  const lastMouse = useRef({ x: 0, y: 0 });

  /* ---- Reset ---- */
  const handleReset = useCallback(() => {
    setZoom(1);
    setRotation(0);
    setPanX(0);
    setPanY(0);
  }, []);

  /* ---- Zoom helpers ---- */
  const handleZoomIn = useCallback(() => {
    setZoom(z => Math.min(z + ZOOM_STEP, ZOOM_MAX));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom(z => Math.max(z - ZOOM_STEP, ZOOM_MIN));
  }, []);

  /* ---- Wheel zoom ---- */
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    setZoom(z => {
      const delta = e.deltaY > 0 ? -WHEEL_STEP : WHEEL_STEP;
      return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z + delta));
    });
  }, []);

  /* ---- Mouse pan ---- */
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    dragging.current = true;
    setIsDragging(true);
    lastMouse.current = { x: e.clientX, y: e.clientY };
    e.preventDefault();
  }, []);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return;
      const dx = e.clientX - lastMouse.current.x;
      const dy = e.clientY - lastMouse.current.y;
      lastMouse.current = { x: e.clientX, y: e.clientY };
      setPanX(x => x + dx);
      setPanY(y => y + dy);
    };
    const onUp = () => { dragging.current = false; setIsDragging(false); };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  /* ---- Fullscreen overlay ---- */
  const renderFullscreenOverlay = () => {
    if (!fullscreen) return null;
    return (
      <div
        className={styles.fullscreenOverlay}
        onClick={() => setFullscreen(false)}
      >
        {/* Dynamic user-uploaded image preview */}
        <img
          unoptimized
          src={imageUrl}
          alt={fileName}
          width={1920}
          height={1080}
          style={{
            maxWidth: '100%', maxHeight: '100%', objectFit: 'contain',
            width: 'auto', height: 'auto',
            transform: `rotate(${rotation}deg)`,
            transition: 'transform 0.3s ease',
          }}
          onClick={e => e.stopPropagation()}
        />
        <div
          className={styles.fullscreenCloseBtn}
          onClick={() => setFullscreen(false)}
        >
          <Tooltip title="退出全屏">
            <div className={styles.fullscreenExitIcon} style={{ ...floatBtnStyle }}>
              <FullscreenExitOutlined />
            </div>
          </Tooltip>
        </div>
      </div>
    );
  };

  /* ---- Collapsed mini sidebar ---- */
  if (collapsed) {
    return (
      <div
        className={styles.collapsedSidebar}
        onClick={onToggleCollapse}
      >
        <RightOutlined className={styles.collapsedIcon} />
        <span className={styles.collapsedLabel}>
          文件预览
        </span>
      </div>
    );
  }

  return (
    <>
      <div style={{
        width: width ?? 420, minWidth: width ? undefined : 420, display: 'flex', flexDirection: 'column',
        backgroundColor: 'var(--background)', flexShrink: 0, position: 'relative', overflow: 'hidden',
      }}>
        {/* Image preview area */}
        <div
          ref={containerRef}
          style={{
            flex: 1, overflow: 'hidden', position: 'relative',
            backgroundColor: 'var(--layer-01)', cursor: isDragging ? 'grabbing' : 'grab',
            minHeight: 0, padding: '4px 10px 10px 10px',
            display: 'flex', flexDirection: 'column',
          }}
        >
          {/* Collapse toggle (top-right, matching original system) */}
          {onToggleCollapse && (
            <div className={styles.collapseHeader}>
              <Tooltip title="收起">
                <LeftOutlined
                  className={styles.padded}
                  onClick={onToggleCollapse}
                />
              </Tooltip>
            </div>
          )}

          <div
            className={styles.styled}
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
          >
            <div className={styles.flexCenter}>
              {/* Dynamic user-uploaded image with zoom/pan */}
              <img
                unoptimized
                src={imageUrl}
                alt={fileName}
                width={1920}
                height={1080}
                draggable={false}
                style={{
                  maxWidth: '100%', maxHeight: '100%', objectFit: 'contain',
                  width: 'auto', height: 'auto',
                  transform: `translate(${panX}px, ${panY}px) scale(${zoom}) rotate(${rotation}deg)`,
                  transition: isDragging ? 'none' : 'transform 0.15s ease-out',
                  userSelect: 'none',
                }}
              />
            </div>

            {/* Floating toolbar (bottom-right) */}
            <div className={styles.flexCol}>
              <Tooltip title="放大" placement="left">
                <div style={floatBtnStyle} onClick={handleZoomIn}><ZoomInOutlined /></div>
              </Tooltip>
              <Tooltip title="缩小" placement="left">
                <div style={floatBtnStyle} onClick={handleZoomOut}><ZoomOutOutlined /></div>
              </Tooltip>
              <Tooltip title="重置" placement="left">
                <div style={floatBtnStyle} onClick={handleReset}><UndoOutlined /></div>
              </Tooltip>
              <Tooltip title="向左旋转" placement="left">
                <div style={floatBtnStyle} onClick={() => setRotation(r => r - 90)}><RotateLeftOutlined /></div>
              </Tooltip>
              <Tooltip title="向右旋转" placement="left">
                <div style={floatBtnStyle} onClick={() => setRotation(r => r + 90)}><RotateRightOutlined /></div>
              </Tooltip>
              <Tooltip title="全屏预览" placement="left">
                <div style={floatBtnStyle} onClick={() => setFullscreen(true)}><FullscreenOutlined /></div>
              </Tooltip>
            </div>
          </div>
        </div>
      {renderFullscreenOverlay()}
      </div>
    </>
  );
}
