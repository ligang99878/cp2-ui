'use client';

import { useMemo } from 'react';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useTabStore } from '../../stores/tab.store';
import type { MenuItem, MenuEntry } from '../../context/SiteConfigContext';

interface BreadcrumbSegment {
  label: string;
  onClick?: () => void;
}

/**
 * BreadcrumbBar — derives breadcrumb path from menuGroups + active tab.
 * Rendered in the top-bar when singlePageMode is enabled.
 */
export default function BreadcrumbBar() {
  const { menuGroups } = useSiteConfig();
  const activeTabKey = useTabStore((s) => s.activeTabKey);
  const activeTab = useTabStore((s) => s.tabs.find((t) => t.key === s.activeTabKey));
  const openTab = useTabStore((s) => s.openTab);

  /**
   * Find a MenuItem in a group's items, tracking the nearest sub-group header.
   * Returns { item, subGroupLabel } if found, or null.
   */
  const findItemInGroup = useMemo(() => {
    return (items: MenuEntry[], targetKey: string, matchFn: (itemKey: string) => boolean = (k) => k === targetKey) => {
      let currentSubGroup: string | undefined;
      for (const entry of items) {
        if ('type' in entry && entry.type === 'group') {
          currentSubGroup = entry.label;
          continue;
        }
        const item = entry as MenuItem;
        if (matchFn(item.tab.key)) {
          return { item, subGroupLabel: currentSubGroup };
        }
      }
      return null;
    };
  }, []);

  const segments: BreadcrumbSegment[] = useMemo(() => {
    if (!activeTabKey || !activeTab) return [];

    // Strip :id suffix for matching (e.g. "ItemDetailPage:abc123" → "ItemDetailPage")
    const baseKey = activeTabKey.split(':')[0]!;

    // Search menuGroups for matching group or item
    for (const group of menuGroups) {
      // Case 1: Direct group tab match
      if (group.tab && group.tab.key === baseKey) {
        return [{ label: group.label }];
      }

      // Case 2: Match in group items (with sub-group tracking)
      const match = findItemInGroup(group.items, baseKey);
      if (match) {
        const result: BreadcrumbSegment[] = [{ label: group.label }];
        if (match.subGroupLabel) {
          result.push({ label: match.subGroupLabel });
        }
        result.push({ label: match.item.label });
        return result;
      }
    }

    // Case 3: Detail page — try matching by removing "Detail" suffix
    // e.g. "ItemDetailPage" → parent might be "ItemsPage" in some group
    const detailMatch = baseKey.match(/^(.+)Detail/);
    if (detailMatch) {
      const parentPrefix = detailMatch[1]!;
      for (const group of menuGroups) {
        if (group.tab && group.tab.key.startsWith(parentPrefix)) {
          return [
            { label: group.label },
            { label: activeTab.label },
          ];
        }
        const match = findItemInGroup(
          group.items,
          parentPrefix,
          (key) => key.startsWith(parentPrefix),
        );
        if (match) {
          const result: BreadcrumbSegment[] = [{ label: group.label }];
          if (match.subGroupLabel) {
            result.push({ label: match.subGroupLabel });
          }
          result.push({ label: match.item.label, onClick: () => openTab(match.item.tab) });
          result.push({ label: activeTab.label });
          return result;
        }
      }
    }

    // Fallback: just show the tab label
    return [{ label: activeTab.label }];
  }, [activeTabKey, activeTab, menuGroups, openTab, findItemInGroup]);

  if (segments.length === 0) return null;

  return (
    <nav className="breadcrumb-bar" aria-label="Breadcrumb">
      {segments.map((seg, idx) => {
        const isLast = idx === segments.length - 1;
        return (
          <span key={idx} className="breadcrumb-bar__segment">
            {idx > 0 && <span className="breadcrumb-bar__separator">/</span>}
            {isLast || !seg.onClick ? (
              <span
                className={`breadcrumb-bar__text ${isLast ? 'breadcrumb-bar__text--current' : ''}`}
              >
                {seg.label}
              </span>
            ) : (
              <span
                className="breadcrumb-bar__link"
                onClick={seg.onClick}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') seg.onClick?.();
                }}
              >
                {seg.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
