import { NextRequest, NextResponse } from "next/server";
import { getCrmContext } from "@/lib/crm/context";
import {
  isGroupBy,
  isValidIsoDate,
  parseTypesParam,
  sanitizeOwnerParam,
  type ActivityGroupBy,
  type ActivityStatsResponse,
} from "@/lib/crm/activity-analytics";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const rawFrom = params.get("from")?.trim() ?? "";
  const rawTo = params.get("to")?.trim() ?? "";
  const rawGroupBy = params.get("groupBy")?.trim() ?? "day";
  const rawOwner = params.get("owner")?.trim() ?? "";
  const rawTypes = params.getAll("type");
  const rawSearch = (params.get("q") ?? "")
    .trim()
    .slice(0, 120)
    .replace(/[,%_*()]/g, "");

  if ((rawFrom && !isValidIsoDate(rawFrom)) || (rawTo && !isValidIsoDate(rawTo))) {
    return NextResponse.json(
      { error: "Enter valid YYYY-MM-DD dates for from and to." },
      { status: 400 },
    );
  }
  if (rawFrom && rawTo && rawFrom > rawTo) {
    return NextResponse.json(
      { error: "The start date must be on or before the end date." },
      { status: 400 },
    );
  }

  const groupBy: ActivityGroupBy = isGroupBy(rawGroupBy) ? rawGroupBy : "day";
  const types = parseTypesParam(rawTypes);
  const owner = sanitizeOwnerParam(rawOwner);
  if (rawOwner && !owner) {
    return NextResponse.json(
      { error: "Invalid owner filter." },
      { status: 400 },
    );
  }

  const context = await getCrmContext();
  if (!context.ok) {
    return NextResponse.json(
      { error: context.error },
      {
        status:
          context.code === "unauthenticated"
            ? 401
            : context.code === "forbidden"
              ? 403
              : 503,
      },
    );
  }

  let toExclusive: string | null = null;
  if (rawTo) {
    const end = new Date(`${rawTo}T00:00:00.000Z`);
    end.setUTCDate(end.getUTCDate() + 1);
    toExclusive = end.toISOString();
  }

  const { data, error } = await context.supabase.rpc("crm_activity_stats", {
    p_from: rawFrom ? `${rawFrom}T00:00:00.000Z` : null,
    p_to: toExclusive,
    p_types: types.length > 0 ? types : null,
    p_owner: owner || null,
    p_group_by: groupBy,
    p_search: rawSearch || null,
  });

  if (error || !data || typeof data !== "object") {
    console.error("Failed to aggregate activity stats:", error?.message);
    return NextResponse.json(
      { error: "Could not load activity analytics." },
      { status: 500 },
    );
  }

  const payload = data as Omit<ActivityStatsResponse, "meta">;
  const response: ActivityStatsResponse = {
    summary: payload.summary ?? {
      total: 0,
      call: 0,
      meeting: 0,
      email: 0,
      note: 0,
    },
    comparison: payload.comparison ?? null,
    timeline: payload.timeline ?? [],
    byType: payload.byType ?? [],
    byOwner: payload.byOwner ?? [],
    byWeekdayHour: payload.byWeekdayHour ?? [],
    byStage: payload.byStage ?? [],
    meta: {
      from: rawFrom,
      to: rawTo,
      types,
      owner,
      groupBy,
      q: rawSearch,
    },
  };

  return NextResponse.json(response, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
