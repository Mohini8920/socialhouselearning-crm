"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BellRing,
  BriefcaseBusiness,
  Building2,
  CheckSquare2,
  ChevronDown,
  ContactRound,
  LayoutDashboard,
  LogOut,
  Settings2,
  UsersRound,
  Workflow,
} from "lucide-react";
import { signOut } from "@/app/login/actions";

const navigation = [
  {
    label: "Workspace",
    items: [{ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    label: "CRM",
    items: [
      { label: "Leads", href: "/dashboard/leads", icon: UsersRound },
      { label: "Contacts", href: "/dashboard/contacts", icon: ContactRound },
      { label: "Companies", href: "/dashboard/companies", icon: Building2 },
      { label: "Deals", href: "/dashboard/deals", icon: Workflow },
    ],
  },
  {
    label: "Engagement",
    items: [
      { label: "Tasks", href: "/dashboard/tasks", icon: CheckSquare2 },
      { label: "Follow-ups", href: "/dashboard/follow-ups", icon: BellRing },
      { label: "Activities", href: "/dashboard/activities", icon: Activity },
    ],
  },
  {
    label: "Insights",
    items: [
      { label: "Reports", href: "/dashboard/reports", icon: BarChart3 },
      { label: "Settings", href: "/dashboard/settings", icon: Settings2 },
    ],
  },
];

type AppSidebarProps = {
  email: string;
  name: string | null;
  organizationName: string;
};

export function AppSidebar({
  email,
  name,
  organizationName,
}: AppSidebarProps) {
  const pathname = usePathname();
  const displayName = name || email.split("@")[0];
  const gatewayOrigin = process.env.NEXT_PUBLIC_APP_ORIGIN?.replace(/\/+$/, "");
  const gatewayEnabled =
    process.env.NEXT_PUBLIC_BASE_PATH === "/crm" && Boolean(gatewayOrigin);
  const initials = displayName
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <aside className="flex min-h-screen w-[252px] shrink-0 flex-col border-r border-[#e8eaf0] bg-white px-4 py-5 max-lg:w-[220px] max-md:min-h-0 max-md:w-full max-md:border-r-0 max-md:border-b max-md:px-5">
      <Link aria-label="SHL CRM dashboard" className="flex items-center gap-3 px-2" href="/dashboard">
        <span className="flex size-10 items-center justify-center rounded-xl bg-[#4845d2] text-sm font-bold tracking-tight text-white">
          SH
        </span>
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold tracking-tight text-[#252833]">
            SHL Management
          </span>
          <span className="mt-0.5 block truncate text-[11px] text-[#858a97]">
            CRM / Social House Learning
          </span>
        </span>
      </Link>

      {gatewayEnabled && (
        <div className="mt-5 rounded-xl border border-[#ececf5] p-2">
          <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9a9eaa]">Applications</p>
          <div className="grid grid-cols-2 gap-1">
            <Link aria-current="page" className="flex items-center justify-center gap-1.5 rounded-lg bg-[#f0efff] px-2 py-2 text-xs font-semibold text-[#4845d2]" href={`${gatewayOrigin}/crm/dashboard`}>
              <ContactRound size={14} /> CRM
            </Link>
            <Link className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium text-[#626775] transition hover:bg-[#f7f8fa]" href={`${gatewayOrigin}/hrm/dashboard`}>
              <BriefcaseBusiness size={14} /> HRM
            </Link>
          </div>
        </div>
      )}

      <div className="mt-8 rounded-xl border border-[#ececf5] bg-[#fafaff] px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eeedff] text-[#4845d2]">
              <Building2 size={16} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-semibold text-[#343744]">
                {organizationName}
              </span>
              <span className="mt-0.5 block text-[10px] text-[#898e9a]">
                Workspace
              </span>
            </span>
          </div>
          <ChevronDown size={15} className="shrink-0 text-[#9a9eaa]" />
        </div>
      </div>

      <nav aria-label="Main navigation" className="mt-7 flex-1 space-y-6">
        {navigation.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9a9eaa]">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map(({ label, href, icon: Icon }) => {
                const active =
                  href === "/dashboard"
                    ? pathname === href
                    : pathname === href || pathname.startsWith(`${href}/`);

                return (
                  <li key={href}>
                    <Link
                      aria-current={active ? "page" : undefined}
                      className={`flex h-9 items-center gap-3 rounded-lg px-3 text-[13px] transition ${
                        active
                          ? "bg-[#f0efff] font-semibold text-[#4845d2]"
                          : "text-[#626775] hover:bg-[#f7f8fa] hover:text-[#282c36]"
                      }`}
                      href={href}
                    >
                      <Icon size={17} strokeWidth={active ? 2 : 1.8} />
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#eceef2] pt-4">
        <div className="flex items-center gap-2.5 px-1">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#e8e7ff] text-xs font-semibold text-[#4845d2]">
            {initials || "U"}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-semibold text-[#343744]">
              {displayName}
            </span>
            <span className="mt-0.5 block truncate text-[10px] text-[#898e9a]">
              {email}
            </span>
          </span>
          <form action={signOut}>
            <button
              aria-label="Sign out"
              className="flex size-8 items-center justify-center rounded-lg text-[#858a97] transition hover:bg-[#f1f2f5] hover:text-[#343744]"
              title="Sign out"
              type="submit"
            >
              <LogOut size={16} />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
