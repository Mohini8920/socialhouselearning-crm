export const ACTIVITY_TYPES = ["call", "meeting", "email", "note"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const ACTIVITY_GROUP_BYS = ["day", "week", "month"] as const;
export type ActivityGroupBy = (typeof ACTIVITY_GROUP_BYS)[number];

export type ActivityViewMode = "list" | "charts";

export const ACTIVITY_DATE_PRESETS = ["all", "7d", "30d", "90d", "custom"] as const;
export type ActivityDatePreset = (typeof ACTIVITY_DATE_PRESETS)[number];

export type ActivityOwnerOption = {
  id: string;
  full_name: string;
};

export type ActivityStatsSummary = {
  total: number;
  call: number;
  meeting: number;
  email: number;
  note: number;
};

export type ActivityStatsComparison = {
  currentTotal: number;
  currentCall: number;
  currentMeeting: number;
  currentEmail: number;
  currentNote: number;
  previousTotal: number;
  previousCall: number;
  previousMeeting: number;
  previousEmail: number;
  previousNote: number;
  windowDays: number;
  isBounded: boolean;
} | null;

export type ActivityTimelinePoint = {
  date: string;
  call: number;
  meeting: number;
  email: number;
  note: number;
  total: number;
};

export type ActivityTypeSlice = {
  type: ActivityType;
  count: number;
  percentage: number;
};

export type ActivityOwnerItem = {
  owner_id: string;
  owner_name: string;
  count: number;
  call: number;
  meeting: number;
  email: number;
  note: number;
};

export type ActivityWeekdayHourCell = {
  weekday: number; // 0 = Mon .. 6 = Sun
  hour: number; // 0 .. 23
  count: number;
};

export type ActivityStageItem = {
  stage: string;
  call: number;
  meeting: number;
  email: number;
  note: number;
  total: number;
};

export type ActivityStatsResponse = {
  summary: ActivityStatsSummary;
  comparison: ActivityStatsComparison;
  timeline: ActivityTimelinePoint[];
  byType: ActivityTypeSlice[];
  byOwner: ActivityOwnerItem[];
  byWeekdayHour: ActivityWeekdayHourCell[];
  byStage: ActivityStageItem[];
  meta: {
    from: string;
    to: string;
    types: ActivityType[];
    owner: string;
    groupBy: ActivityGroupBy;
    q: string;
  };
};

export type ActivityFilterState = {
  q: string;
  range: ActivityDatePreset;
  from: string;
  to: string;
  types: ActivityType[];
  owner: string;
  groupBy: ActivityGroupBy;
  view: ActivityViewMode;
};

// Color-blind-friendly Okabe-Ito-inspired palette anchored to SHL indigo (#4845d2)
export const ACTIVITY_TYPE_META: Record<
  ActivityType,
  {
    label: string;
    pluralLabel: string;
    color: string;
    tintBg: string;
    tintText: string;
    dashArray?: string;
    shortCode: string;
  }
> = {
  call: {
    label: "Call",
    pluralLabel: "Calls",
    color: "#4845d2",
    tintBg: "bg-[#f0efff]",
    tintText: "text-[#4845d2]",
    shortCode: "CAL",
  },
  meeting: {
    label: "Meeting",
    pluralLabel: "Meetings",
    color: "#0072b2",
    tintBg: "bg-[#edf5ff]",
    tintText: "text-[#0072b2]",
    dashArray: "5 3",
    shortCode: "MTG",
  },
  email: {
    label: "Email",
    pluralLabel: "Emails",
    color: "#009e73",
    tintBg: "bg-[#eaf7f0]",
    tintText: "text-[#007a59]",
    dashArray: "2 3",
    shortCode: "EML",
  },
  note: {
    label: "Note",
    pluralLabel: "Notes",
    color: "#d55e00",
    tintBg: "bg-[#fff5e7]",
    tintText: "text-[#b85000]",
    dashArray: "8 3 2 3",
    shortCode: "NOT",
  },
};

export function isValidIsoDate(value: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) &&
    new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value
  );
}

export function isActivityType(value: string): value is ActivityType {
  return (ACTIVITY_TYPES as readonly string[]).includes(value);
}

export function isGroupBy(value: string): value is ActivityGroupBy {
  return (ACTIVITY_GROUP_BYS as readonly string[]).includes(value);
}

export function isDatePreset(value: string): value is ActivityDatePreset {
  return (ACTIVITY_DATE_PRESETS as readonly string[]).includes(value);
}

export function toUtcDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function resolvePresetDates(
  preset: ActivityDatePreset,
  customFrom = "",
  customTo = "",
  referenceDate = new Date(),
): { from: string; to: string } {
  if (preset === "all") {
    return { from: "", to: "" };
  }
  if (preset === "custom") {
    return {
      from: isValidIsoDate(customFrom) ? customFrom : "",
      to: isValidIsoDate(customTo) ? customTo : "",
    };
  }
  const days = preset === "7d" ? 7 : preset === "30d" ? 30 : 90;
  const end = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate(),
    ),
  );
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return {
    from: toUtcDateString(start),
    to: toUtcDateString(end),
  };
}

export function parseTypesParam(raw: string | string[] | undefined): ActivityType[] {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : [raw];
  const parsed = items
    .flatMap((entry) => entry.split(","))
    .map((entry) => entry.trim().toLowerCase())
    .filter(isActivityType);
  return Array.from(new Set(parsed));
}

export function sanitizeOwnerParam(raw: string | undefined): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (trimmed === "unassigned") return "unassigned";
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
    return trimmed;
  }
  return "";
}

export function parseActivityFilterState(raw: {
  q?: string;
  range?: string;
  from?: string;
  to?: string;
  type?: string | string[];
  owner?: string;
  groupBy?: string;
  view?: string;
}): ActivityFilterState {
  const q = (raw.q ?? "")
    .trim()
    .slice(0, 120)
    .replace(/[,%_*()]/g, "");
  const view: ActivityViewMode = raw.view === "charts" ? "charts" : "list";
  const groupBy: ActivityGroupBy =
    raw.groupBy && isGroupBy(raw.groupBy) ? raw.groupBy : "day";
  const types = parseTypesParam(raw.type);
  const owner = sanitizeOwnerParam(raw.owner);

  const rawRange = raw.range ?? "";
  const rawFrom = raw.from && isValidIsoDate(raw.from) ? raw.from : "";
  const rawTo = raw.to && isValidIsoDate(raw.to) ? raw.to : "";

  let range: ActivityDatePreset = isDatePreset(rawRange) ? rawRange : "all";
  if (!rawRange && (rawFrom || rawTo)) {
    range = "custom";
  }

  let { from, to } = resolvePresetDates(range, rawFrom, rawTo);
  if (from && to && from > to) {
    from = "";
    to = "";
  }

  return {
    q,
    range,
    from,
    to,
    types,
    owner,
    groupBy,
    view,
  };
}

export function buildActivityUrlParams(
  state: Partial<ActivityFilterState>,
  options: { includeView?: boolean; page?: number } = {},
): URLSearchParams {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.range && state.range !== "all") params.set("range", state.range);
  if (state.from) params.set("from", state.from);
  if (state.to) params.set("to", state.to);
  if (state.types && state.types.length > 0) {
    params.set("type", state.types.join(","));
  }
  if (state.owner) params.set("owner", state.owner);
  if (state.groupBy && state.groupBy !== "day") {
    params.set("groupBy", state.groupBy);
  }
  if (options.includeView !== false && state.view === "charts") {
    params.set("view", "charts");
  }
  if (options.page && options.page > 1) {
    params.set("page", String(options.page));
  }
  return params;
}

export function buildActivityStatsUrl(filters: {
  from: string;
  to: string;
  types: ActivityType[];
  owner: string;
  groupBy: ActivityGroupBy;
  q?: string;
}): string {
  const params = new URLSearchParams();
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.types.length > 0) params.set("type", filters.types.join(","));
  if (filters.owner) params.set("owner", filters.owner);
  params.set("groupBy", filters.groupBy);
  if (filters.q) params.set("q", filters.q);
  return `/api/activities/stats?${params.toString()}`;
}
