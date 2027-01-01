"use client";
import { demoGet, demoSet } from "@/lib/demo-store";

/* Duplicate-group history/audit trail (Admin): every assign / bulk
   assign / remove / rename / merge-groups action appends an event.
   Grouping only — records stay published. Browser store in demo;
   live also inserts into duplicate_group_history (admin RLS). */
export type GroupHistoryEvent = {
  id: string; at: string;
  action: "assign" | "bulk_assign" | "remove" | "bulk_remove" | "rename" | "merge_groups";
  group: string; previousGroup: string; tenderIds: string[]; note: string;
};
export const GROUP_HISTORY_KEY = "tp-admin-dup-group-history";
export const loadGroupHistory = () => demoGet<GroupHistoryEvent[]>(GROUP_HISTORY_KEY, []);
export function recordGroupHistory(e: Omit<GroupHistoryEvent, "id" | "at">): GroupHistoryEvent[] {
  const ev: GroupHistoryEvent = { ...e, id: `grp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, at: new Date().toISOString() };
  const next = [ev, ...loadGroupHistory()].slice(0, 500);
  demoSet(GROUP_HISTORY_KEY, next); return next;
}
export const groupHistoryCsvRows = (rows: GroupHistoryEvent[]) => rows.map((r) => ({
  At: r.at, Action: r.action, Group: r.group, PreviousGroup: r.previousGroup,
  Tenders: r.tenderIds.join("; "), Count: r.tenderIds.length, Note: r.note,
}));
