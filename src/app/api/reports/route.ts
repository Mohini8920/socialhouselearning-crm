import { NextRequest, NextResponse } from "next/server";
import { crmModules, resolveModulePath } from "@/lib/crm/modules";
import { createClient } from "@/lib/supabase/server";

const exportLimit = 10000;

function isValidDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) &&
    new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
}

function csvCell(value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }
  let text =
    typeof value === "object" ? JSON.stringify(value) : String(value);
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replaceAll('"', '""')}"`;
}

function getRowValue(row: object, key: string): unknown {
  return Reflect.get(row, key);
}

export async function GET(request: NextRequest) {
  const modulePath = request.nextUrl.searchParams.get("type") ?? "";
  const moduleKey = resolveModulePath(modulePath);
  if (!moduleKey) {
    return NextResponse.json({ error: "Select a valid CRM report." }, { status: 400 });
  }

  const from = request.nextUrl.searchParams.get("from") ?? "";
  const to = request.nextUrl.searchParams.get("to") ?? "";
  if ((from && !isValidDate(from)) || (to && !isValidDate(to))) {
    return NextResponse.json({ error: "Enter valid report dates." }, { status: 400 });
  }
  if (from && to && from > to) {
    return NextResponse.json(
      { error: "The start date must be on or before the end date." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 },
    );
  }
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Sign in to export CRM records." }, { status: 401 });
  }
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("organization_id")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || !profile?.organization_id) {
    return NextResponse.json(
      { error: "Your account is not assigned to a CRM organization." },
      { status: 403 },
    );
  }

  const definition = crmModules[moduleKey];
  const columns = [
    { key: "id", label: "ID" },
    ...definition.fields.map(({ key, label }) => ({ key, label })),
    { key: "created_at", label: "Created at" },
  ];
  let query = supabase
    .from(moduleKey)
    .select(
      columns.map(({ key }) => key).join(","),
      { count: "exact" },
    )
    .order("created_at", { ascending: false });
  if (from) {
    query = query.gte("created_at", `${from}T00:00:00.000Z`);
  }
  if (to) {
    const exclusiveEnd = new Date(`${to}T00:00:00.000Z`);
    exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
    query = query.lt("created_at", exclusiveEnd.toISOString());
  }
  const { data, error, count } = await query.range(0, exportLimit - 1);

  if (error) {
    console.error(`Could not export CRM ${moduleKey}:`, error.message);
    return NextResponse.json(
      { error: "CRM records could not be exported." },
      { status: 500 },
    );
  }
  if ((count ?? 0) > exportLimit) {
    return NextResponse.json(
      {
        error: `This export contains more than ${exportLimit.toLocaleString()} records. Narrow the date range before exporting.`,
      },
      { status: 413 },
    );
  }

  const csv = [
    columns.map(({ label }) => csvCell(label)).join(","),
    ...(data ?? []).map((row) =>
      columns.map(({ key }) => csvCell(getRowValue(row, key))).join(","),
    ),
  ].join("\r\n");
  const filename = `shl-crm-${moduleKey}-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;

  return new NextResponse(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
