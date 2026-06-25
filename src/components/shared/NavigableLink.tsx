import { useTabStore, designTokens } from '@pane/web-core';
import React, { useCallback } from 'react';

import styles from './NavigableLink.module.css';

interface NavigableLinkProps {
  /** Display text (the readable FK name) */
  children: React.ReactNode;
  /** Tab key for openTab — e.g. 'item-categories' or 'item:detail:abc123' */
  tabKey: string;
  /** Tab label shown in the tab bar */
  tabLabel: string;
  /** componentKey in tabRegistry — e.g. 'ItemsPage' */
  componentKey: string;
  /** Optional params passed to the tab component */
  params?: Record<string, string>;
  /** Whether to stop event propagation (useful inside AG Grid rows) */
  stopPropagation?: boolean;
}

/**
 * Renders a clickable link that navigates to another tab.
 * Standard pattern for FK relationship visibility (AGENTS.md §5 关系可见化).
 *
 * Visual: Apple Blue color, underline on hover, pointer cursor.
 */
const NavigableLink: React.FC<NavigableLinkProps> = ({
  children,
  tabKey,
  tabLabel,
  componentKey,
  params,
  stopPropagation = false,
}) => {
  const openTab = useTabStore((s) => s.openTab);

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      if (stopPropagation) e.stopPropagation();
      openTab({ key: tabKey, label: tabLabel, componentKey, params });
    },
    [openTab, tabKey, tabLabel, componentKey, params, stopPropagation],
  );

  return (
    <span
      className={styles.link}
      style={{ '--navigable-link-color': designTokens.interactive } as React.CSSProperties}
      onClick={handleClick}
    >
      {children}
    </span>
  );
};

export default NavigableLink;
