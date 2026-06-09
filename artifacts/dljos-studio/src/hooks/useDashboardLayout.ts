import { useState, useCallback } from "react";
import type { Layout } from "react-grid-layout";

export type WidgetId =
  | "kpis"
  | "performance"
  | "top-content"
  | "realtime"
  | "engagement"
  | "traffic-sources"
  | "geography"
  | "device"
  | "shorts"
  | "find-shorts"
  | "external"
  | "schedule"
  | "top-traffic"
  | "top-countries"
  | "subscription";

export interface WidgetDef {
  id: WidgetId;
  label: string;
  description: string;
  defaultLayout: { x: number; y: number; w: number; h: number; minW: number; minH: number };
}

export const WIDGET_DEFS: WidgetDef[] = [
  { id: "kpis",          label: "KPI Overview",        description: "Views, Watch Time, Subscribers, Revenue", defaultLayout: { x: 0, y: 0,  w: 12, h: 5,  minW: 6, minH: 4 } },
  { id: "performance",   label: "Channel Performance", description: "Area chart with metric tabs",             defaultLayout: { x: 0, y: 5,  w: 9,  h: 10, minW: 4, minH: 7 } },
  { id: "top-content",   label: "Top Content",         description: "Top 8 videos table",                     defaultLayout: { x: 9, y: 5,  w: 3,  h: 17, minW: 2, minH: 8 } },
  { id: "realtime",      label: "Realtime",            description: "Live views today",                        defaultLayout: { x: 9, y: 22, w: 3,  h: 11, minW: 2, minH: 7 } },
  { id: "engagement",    label: "Engagement",          description: "How viewers engaged",                     defaultLayout: { x: 0, y: 15, w: 3,  h: 9,  minW: 2, minH: 7 } },
  { id: "traffic-sources", label: "Traffic Sources",   description: "Traffic source types",                   defaultLayout: { x: 3, y: 15, w: 3,  h: 9,  minW: 2, minH: 7 } },
  { id: "geography",     label: "Top Geographies",     description: "Views by country",                        defaultLayout: { x: 6, y: 15, w: 3,  h: 9,  minW: 2, minH: 7 } },
  { id: "device",        label: "Device Type",         description: "Watch time by device",                    defaultLayout: { x: 0, y: 24, w: 3,  h: 9,  minW: 2, minH: 7 } },
  { id: "shorts",        label: "Top Shorts",          description: "Top performing shorts",                   defaultLayout: { x: 3, y: 24, w: 3,  h: 9,  minW: 2, minH: 7 } },
  { id: "find-shorts",   label: "Find Shorts",         description: "How viewers find your shorts",            defaultLayout: { x: 6, y: 24, w: 3,  h: 9,  minW: 2, minH: 7 } },
  { id: "external",      label: "External Sites",      description: "External traffic sources",                defaultLayout: { x: 0, y: 33, w: 3,  h: 9,  minW: 2, minH: 7 } },
  { id: "schedule",      label: "Viewer Schedule",     description: "When viewers are online",                 defaultLayout: { x: 3, y: 33, w: 3,  h: 9,  minW: 2, minH: 7 } },
  { id: "top-traffic",   label: "Top Traffic Sidebar", description: "Traffic sources mini chart",              defaultLayout: { x: 9, y: 33, w: 3,  h: 9,  minW: 2, minH: 7 } },
  { id: "top-countries", label: "Top Countries",       description: "Countries sidebar",                       defaultLayout: { x: 9, y: 42, w: 3,  h: 9,  minW: 2, minH: 7 } },
  { id: "subscription",  label: "Subscription",        description: "Billing & subscription status",           defaultLayout: { x: 9, y: 51, w: 3,  h: 6,  minW: 2, minH: 4 } },
];

const STORAGE_KEY = "dljos_dashboard_layout_v1";

interface StoredLayout {
  layouts: Record<string, { x: number; y: number; w: number; h: number }>;
  visible: WidgetId[];
}

function defaultStoredLayout(): StoredLayout {
  return {
    layouts: Object.fromEntries(WIDGET_DEFS.map(w => [w.id, w.defaultLayout])),
    visible: WIDGET_DEFS.map(w => w.id),
  };
}

function loadLayout(): StoredLayout {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as StoredLayout;
  } catch {}
  return defaultStoredLayout();
}

function saveLayout(data: StoredLayout) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {}
}

export function useDashboardLayout() {
  const [stored, setStored] = useState<StoredLayout>(loadLayout);

  const updateLayouts = useCallback((layouts: Layout[]) => {
    setStored(prev => {
      const next: StoredLayout = {
        ...prev,
        layouts: {
          ...prev.layouts,
          ...Object.fromEntries(layouts.map(l => [l.i, { x: l.x, y: l.y, w: l.w, h: l.h }])),
        },
      };
      saveLayout(next);
      return next;
    });
  }, []);

  const removeWidget = useCallback((id: WidgetId) => {
    setStored(prev => {
      const next: StoredLayout = { ...prev, visible: prev.visible.filter(v => v !== id) };
      saveLayout(next);
      return next;
    });
  }, []);

  const addWidget = useCallback((id: WidgetId) => {
    setStored(prev => {
      if (prev.visible.includes(id)) return prev;
      const next: StoredLayout = { ...prev, visible: [...prev.visible, id] };
      saveLayout(next);
      return next;
    });
  }, []);

  const resetLayout = useCallback(() => {
    const def = defaultStoredLayout();
    saveLayout(def);
    setStored(def);
  }, []);

  const getItemLayout = useCallback((id: WidgetId): Layout => {
    const saved = stored.layouts[id];
    const def = WIDGET_DEFS.find(w => w.id === id)!;
    const pos = saved ?? def.defaultLayout;
    return { i: id, x: pos.x, y: pos.y, w: pos.w, h: pos.h, minW: def.defaultLayout.minW, minH: def.defaultLayout.minH };
  }, [stored]);

  return { visible: stored.visible, getItemLayout, updateLayouts, removeWidget, addWidget, resetLayout };
}
