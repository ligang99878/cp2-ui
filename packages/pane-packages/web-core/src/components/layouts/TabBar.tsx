'use client';

import { useCallback, useRef, useState, useEffect } from 'react';
import { Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { useTabStore, type TabItem } from '../../stores/tab.store';
import { CloseOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';

export default function TabBar() {
  const tabs = useTabStore((s) => s.tabs);
  const activeTabKey = useTabStore((s) => s.activeTabKey);
  const setActiveTab = useTabStore((s) => s.setActiveTab);
  const closeTab = useTabStore((s) => s.closeTab);
  const closeOtherTabs = useTabStore((s) => s.closeOtherTabs);
  const closeLeftTabs = useTabStore((s) => s.closeLeftTabs);
  const closeRightTabs = useTabStore((s) => s.closeRightTabs);
  const closeAllTabs = useTabStore((s) => s.closeAllTabs);

  const innerRef = useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(false);

  const updateArrowVisibility = useCallback(() => {
    const el = innerRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setShowLeftArrow(scrollLeft > 0);
    setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 1);
  }, []);

  useEffect(() => {
    updateArrowVisibility();
  }, [tabs, updateArrowVisibility]);

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(updateArrowVisibility);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateArrowVisibility]);

  const handleScroll = useCallback(() => {
    updateArrowVisibility();
  }, [updateArrowVisibility]);

  const scrollBy = useCallback((direction: 'left' | 'right') => {
    const el = innerRef.current;
    if (!el) return;
    const distance = el.clientWidth * 0.6;
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  }, []);

  const getMenuItems = useCallback(
    (tab: TabItem, index: number): MenuProps['items'] => {
      const hasClosableLeft = tabs.slice(0, index).some((t) => t.closable !== false);
      const hasClosableRight = tabs.slice(index + 1).some((t) => t.closable !== false);
      const hasClosableOthers = tabs.some((t) => t.key !== tab.key && t.closable !== false);
      const hasAnyClosable = tabs.some((t) => t.closable !== false);

      return [
        {
          key: 'close',
          label: '关闭当前',
          disabled: tab.closable === false,
          onClick: () => closeTab(tab.key),
        },
        { type: 'divider' as const },
        {
          key: 'closeLeft',
          label: '关闭左侧',
          disabled: !hasClosableLeft,
          onClick: () => closeLeftTabs(tab.key),
        },
        {
          key: 'closeRight',
          label: '关闭右侧',
          disabled: !hasClosableRight,
          onClick: () => closeRightTabs(tab.key),
        },
        { type: 'divider' as const },
        {
          key: 'closeOthers',
          label: '关闭其他',
          disabled: !hasClosableOthers,
          onClick: () => closeOtherTabs(tab.key),
        },
        {
          key: 'closeAll',
          label: '关闭所有',
          disabled: !hasAnyClosable,
          onClick: () => closeAllTabs(),
        },
      ];
    },
    [tabs, closeTab, closeLeftTabs, closeRightTabs, closeOtherTabs, closeAllTabs],
  );

  if (tabs.length === 0) return null;

  const hasOverflow = showLeftArrow || showRightArrow;

  return (
    <div className="tab-bar" role="tablist" aria-label="已打开的标签页">
      {hasOverflow && (
        <button
          className={`tab-bar__arrow tab-bar__arrow--left ${!showLeftArrow ? 'tab-bar__arrow--hidden' : ''}`}
          onClick={() => scrollBy('left')}
          disabled={!showLeftArrow}
          aria-label="向左滚动"
        >
          <LeftOutlined style={{ fontSize: 10 }} />
        </button>
      )}
      <div className="tab-bar__inner" ref={innerRef} onScroll={handleScroll}>
        {tabs.map((tab, index) => {
          const isActive = tab.key === activeTabKey;
          return (
            <Dropdown
              key={tab.key}
              menu={{ items: getMenuItems(tab, index) }}
              trigger={['contextMenu']}
            >
              <div
                className={`tab-bar__item ${isActive ? 'tab-bar__item--active' : ''}`}
                onClick={() => setActiveTab(tab.key)}
                role="tab"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
              >
                <span className="tab-bar__item-label">{tab.label}</span>
                {tab.closable !== false && (
                  <span
                    className={`tab-bar__item-close ${isActive ? 'tab-bar__item-close--active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(tab.key);
                    }}
                    role="button"
                    aria-label={`关闭${tab.label}`}
                  >
                    <CloseOutlined style={{ fontSize: 10 }} />
                  </span>
                )}
              </div>
            </Dropdown>
          );
        })}
      </div>
      {hasOverflow && (
        <button
          className={`tab-bar__arrow tab-bar__arrow--right ${!showRightArrow ? 'tab-bar__arrow--hidden' : ''}`}
          onClick={() => scrollBy('right')}
          disabled={!showRightArrow}
          aria-label="向右滚动"
        >
          <RightOutlined style={{ fontSize: 10 }} />
        </button>
      )}
    </div>
  );
}
