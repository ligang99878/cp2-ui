import { ToolOutlined } from '@ant-design/icons';
import { Tooltip } from 'antd';
import { useRouter } from '@/lib/next-compat';
import { useCallback } from 'react';

/**
 * UI 工坊入口按钮 — 渲染在顶栏右侧（headerExtra），
 * 点击后通过 router.push 切换到 /ui-workshop layout。
 */
export default function WorkshopEntryButton() {
  const router = useRouter();
  const handleClick = useCallback(() => {
    router.push('/ui-workshop');
  }, [router]);

  return (
    <Tooltip title="进入 UI 工坊">
      <button
        type="button"
        onClick={handleClick}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          padding: '4px 10px',
          border: '1px solid rgba(255,255,255,0.25)',
          borderRadius: 4,
          background: 'rgba(255,255,255,0.08)',
          color: 'rgba(255,255,255,0.85)',
          fontSize: 13,
          cursor: 'pointer',
          transition: 'all 0.2s',
          lineHeight: '20px',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'rgba(255,255,255,0.18)';
          e.currentTarget.style.borderColor = 'rgba(255,255,255,0.45)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'rgba(255,255,255,0.08)';
          e.currentTarget.style.borderColor = 'rgba(255,255,255,0.25)';
        }}
      >
        <ToolOutlined />
        <span>UI 工坊</span>
      </button>
    </Tooltip>
  );
}
