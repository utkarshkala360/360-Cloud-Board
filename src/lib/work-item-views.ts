// Shared filter/sort/group-by config for any "many Work Items" surface
// (Work Items list today, Board view's filter-only subset). Deliberately a
// two-level structure — groups combined with AND, conditions within a group
// combined with OR — rather than an arbitrary recursive tree: covers the
// overwhelming majority of real filters ("(status is To Do OR In Progress)
// AND assignee is me") without the UI complexity a fully recursive builder
// would need. No server/DB imports here — used by both client components
// (the builder UI) and server page loaders (query building).

import { PRIORITIES, type Priority } from "@/lib/status-categories";

export const FILTERABLE_FIELDS = [
  "status",
  "priority",
  "assignee",
  "reporter",
  "labels",
  "customerId",
  "initiativeId",
  "teamInitiativeId",
  "dueDate",
] as const;
export type FilterField = (typeof FILTERABLE_FIELDS)[number];

export const MULTI_SELECT_FIELDS: FilterField[] = [
  "status",
  "priority",
  "assignee",
  "reporter",
  "labels",
  "customerId",
  "initiativeId",
  "teamInitiativeId",
];

export type MultiSelectOperator = "is_any_of" | "is_none_of";
export type DateOperator = "before" | "after" | "is_empty" | "is_not_empty";

export type FilterCondition =
  | { field: Exclude<FilterField, "dueDate">; operator: MultiSelectOperator; values: string[] }
  | { field: "dueDate"; operator: DateOperator; value?: string | null };

export type FilterGroup = { id: string; conditions: FilterCondition[] };
export type FilterConfig = { groups: FilterGroup[] };

export const SORTABLE_FIELDS = [
  "title",
  "key",
  "status",
  "priority",
  "assignee",
  "dueDate",
  "createdAt",
  "updatedAt",
] as const;
export type SortField = (typeof SORTABLE_FIELDS)[number];
export type SortKey = { field: SortField; direction: "asc" | "desc" };

export const GROUPABLE_FIELDS = [
  "status",
  "priority",
  "assignee",
  "customerId",
  "initiativeId",
  "teamInitiativeId",
] as const;
export type GroupByField = (typeof GROUPABLE_FIELDS)[number];

export type ViewConfig = {
  filters: FilterConfig;
  sort: SortKey[];
  groupBy: GroupByField | null;
};

export const EMPTY_VIEW_CONFIG: ViewConfig = {
  filters: { groups: [] },
  sort: [],
  groupBy: null,
};

export function isEmptyViewConfig(config: ViewConfig): boolean {
  return (
    config.filters.groups.every((g) => g.conditions.length === 0) &&
    config.sort.length === 0 &&
    !config.groupBy
  );
}

// Callers hand this straight to URLSearchParams.set()/read it from Next's
// searchParams — both already percent-encode/decode the query string, so
// encoding it again here would double-encode (still round-trips correctly,
// since decode happens twice too, but produces uglier/longer URLs for no
// reason).
export function encodeViewConfig(config: ViewConfig): string {
  return JSON.stringify(config);
}

export function decodeViewConfig(raw: string | undefined | null): ViewConfig {
  if (!raw) return EMPTY_VIEW_CONFIG;
  try {
    const parsed = JSON.parse(raw);
    return {
      filters: parsed.filters?.groups ? { groups: parsed.filters.groups } : { groups: [] },
      sort: Array.isArray(parsed.sort) ? parsed.sort : [],
      groupBy: parsed.groupBy ?? null,
    };
  } catch {
    return EMPTY_VIEW_CONFIG;
  }
}

/**
 * AND across groups, OR within a group. Mongo-shaped so page loaders can
 * spread the result straight into a `WorkItem.find()` query alongside
 * teamId/type. `unassignedValue` lets a multi-select field represent
 * "unassigned"/"none" with a sentinel string in the UI while translating to
 * a real `null` match here.
 */
export function buildFilterQuery(config: FilterConfig): Record<string, unknown> {
  const andClauses = config.groups
    .map((group) => {
      const orClauses = group.conditions
        .map((cond) => conditionToMongo(cond))
        .filter((c): c is Record<string, unknown> => c !== null);
      if (orClauses.length === 0) return null;
      return orClauses.length === 1 ? orClauses[0] : { $or: orClauses };
    })
    .filter((c): c is Record<string, unknown> => c !== null);

  if (andClauses.length === 0) return {};
  return andClauses.length === 1 ? andClauses[0] : { $and: andClauses };
}

const UNASSIGNED = "__unassigned__";

function conditionToMongo(cond: FilterCondition): Record<string, unknown> | null {
  if (cond.field === "dueDate") {
    if (cond.operator === "is_empty") return { dueDate: null };
    if (cond.operator === "is_not_empty") return { dueDate: { $ne: null } };
    if (!cond.value) return null;
    const d = new Date(cond.value);
    if (Number.isNaN(d.getTime())) return null;
    return { dueDate: cond.operator === "before" ? { $lt: d } : { $gt: d } };
  }

  if (cond.values.length === 0) return null;

  if (cond.field === "labels") {
    return { labels: { [cond.operator === "is_none_of" ? "$nin" : "$in"]: cond.values } };
  }

  const resolved = cond.values.map((v) => (v === UNASSIGNED ? null : v));
  return { [cond.field]: { [cond.operator === "is_none_of" ? "$nin" : "$in"]: resolved } };
}

export { UNASSIGNED as UNASSIGNED_VALUE };

const PRIORITY_RANK: Record<Priority, number> = Object.fromEntries(
  PRIORITIES.map((p, i) => [p, i])
) as Record<Priority, number>;

export type SortableWorkItem = {
  title: string;
  key: string;
  status: string;
  priority: string;
  assignee: string | null;
  dueDate: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

/**
 * Applied in JS after the Mongo fetch, not via `.sort()` in the query —
 * `status`/`priority` need semantic order (a Team's own workflow category
 * rank, the fixed Org-level priority scale), not alphabetical/ObjectId
 * order, which only a JS comparator with the right context can express.
 */
export function applySort<T extends SortableWorkItem>(
  items: T[],
  sort: SortKey[],
  ctx: { statusRank: Record<string, number>; memberNames: Record<string, string> }
): T[] {
  if (sort.length === 0) return items;

  function compareOne(a: T, b: T, key: SortKey): number {
    let result = 0;
    switch (key.field) {
      case "title":
        result = a.title.localeCompare(b.title);
        break;
      case "key":
        result = a.key.localeCompare(b.key, undefined, { numeric: true });
        break;
      case "status":
        result = (ctx.statusRank[a.status] ?? 0) - (ctx.statusRank[b.status] ?? 0);
        break;
      case "priority":
        result =
          (PRIORITY_RANK[a.priority as Priority] ?? 0) -
          (PRIORITY_RANK[b.priority as Priority] ?? 0);
        break;
      case "assignee":
        result = (ctx.memberNames[a.assignee ?? ""] ?? "").localeCompare(
          ctx.memberNames[b.assignee ?? ""] ?? ""
        );
        break;
      case "dueDate": {
        const at = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
        const bt = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
        result = at - bt;
        break;
      }
      case "createdAt":
        result = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        break;
      case "updatedAt":
        result = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
        break;
    }
    return key.direction === "desc" ? -result : result;
  }

  return [...items].sort((a, b) => {
    for (const key of sort) {
      const r = compareOne(a, b, key);
      if (r !== 0) return r;
    }
    return 0;
  });
}

export type GroupedItems<T> = { key: string; label: string; items: T[] }[];

/** Values are IDs (assignee/customerId/...) or plain keys (status/priority) — the
 * caller resolves display labels since that needs context this lib doesn't have. */
export function applyGroupBy<T extends Record<string, unknown>>(
  items: T[],
  groupBy: GroupByField | null,
  labelFor: (field: GroupByField, value: string | null) => string
): GroupedItems<T> {
  if (!groupBy) return items.length ? [{ key: "__all__", label: "", items }] : [];

  const map = new Map<string, T[]>();
  for (const item of items) {
    const raw = item[groupBy] as string | null | undefined;
    const key = raw ? String(raw) : UNASSIGNED;
    const bucket = map.get(key);
    if (bucket) bucket.push(item);
    else map.set(key, [item]);
  }

  return [...map.entries()].map(([key, groupItems]) => ({
    key,
    label: labelFor(groupBy, key === UNASSIGNED ? null : key),
    items: groupItems,
  }));
}
