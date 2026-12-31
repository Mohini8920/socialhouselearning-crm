"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/auth/actions";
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
  Settings2,
  UsersRound,
  Workflow,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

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

const allNavItems = navigation.flatMap((group) => group.items);

function isRouteActive(pathname: string, href: string) {
  return href === "/dashboard"
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

type AppSidebarProps = {
  organizationName: string;
  userEmail: string;
};

export function AppSidebar({
  organizationName,
  userEmail,
}: AppSidebarProps) {
  const pathname = usePathname();
  const gatewayOrigin = process.env.NEXT_PUBLIC_APP_ORIGIN?.replace(/\/+$/, "");
  const gatewayEnabled =
    process.env.NEXT_PUBLIC_BASE_PATH === "/crm" && Boolean(gatewayOrigin);

  const activeItem =
    allNavItems.find((item) => isRouteActive(pathname, item.href)) ?? null;
  const activeHref = activeItem?.href ?? null;

  const asideRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const navPillRef = useRef<HTMLDivElement>(null);
  const edgeIndicatorRef = useRef<HTMLDivElement>(null);
  const hasPlacedRef = useRef(false);
  const frameRef = useRef<number | null>(null);
  const lastMetricsRef = useRef<{
    navTop: number;
    navHeight: number;
    edgeCenterY: number;
  } | null>(null);
  const [pillReady, setPillReady] = useState(false);

  const updateIndicators = useRef<(immediate: boolean) => void>(() => {});

  useLayoutEffect(() => {
    updateIndicators.current = (immediate: boolean) => {
      const aside = asideRef.current;
      const nav = navRef.current;
      const navPill = navPillRef.current;
      const edgeIndicator = edgeIndicatorRef.current;
      if (!aside || !nav || !navPill || !edgeIndicator) {
        return;
      }

      const activeEl = activeHref ? itemRefs.current[activeHref] : null;
      if (!activeEl) {
        lastMetricsRef.current = null;
        navPill.style.opacity = "0";
        edgeIndicator.style.opacity = "0";
        return;
      }

      const asideRect = aside.getBoundingClientRect();
      const navRect = nav.getBoundingClientRect();
      const activeRect = activeEl.getBoundingClientRect();

      const navTop = activeRect.top - navRect.top;
      const navHeight = activeRect.height;
      const edgeCenterY =
        activeRect.top - asideRect.top + activeRect.height / 2;

      const prev = lastMetricsRef.current;
      const unchanged =
        prev !== null &&
        Math.abs(prev.navTop - navTop) < 0.5 &&
        Math.abs(prev.navHeight - navHeight) < 0.5 &&
        Math.abs(prev.edgeCenterY - edgeCenterY) < 0.5;

      // Ignore resize notifications (e.g. main content changing sidebar height)
      // when target coordinates have not moved so in-flight glides never snap.
      if (immediate && hasPlacedRef.current && unchanged) {
        return;
      }

      lastMetricsRef.current = { navTop, navHeight, edgeCenterY };

      const shouldSnap = immediate || !hasPlacedRef.current;
      if (shouldSnap) {
        navPill.style.transition = "none";
        edgeIndicator.style.transition = "none";
      } else {
        navPill.style.transition = "";
        edgeIndicator.style.transition = "";
      }

      navPill.style.height = `${navHeight}px`;
      navPill.style.transform = `translate3d(0, ${navTop}px, 0)`;
      navPill.style.opacity = "1";

      edgeIndicator.style.transform = `translate3d(50%, ${edgeCenterY}px, 0)`;
      edgeIndicator.style.opacity = "1";

      if (shouldSnap) {
        if (frameRef.current !== null) {
          cancelAnimationFrame(frameRef.current);
        }
        const isFirstPlacement = !hasPlacedRef.current;
        hasPlacedRef.current = true;
        frameRef.current = requestAnimationFrame(() => {
          if (navPillRef.current) {
            navPillRef.current.style.transition = "";
          }
          if (edgeIndicatorRef.current) {
            edgeIndicatorRef.current.style.transition = "";
          }
          if (isFirstPlacement) {
            setPillReady(true);
          }
          frameRef.current = null;
        });
      }
    };

    updateIndicators.current(!hasPlacedRef.current);
  }, [activeHref]);

  useEffect(() => {
    const aside = asideRef.current;
    const nav = navRef.current;
    if (!aside || !nav) {
      return;
    }

    const handleResize = () => updateIndicators.current(true);
    window.addEventListener("resize", handleResize);

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => updateIndicators.current(true))
        : null;

    observer?.observe(aside);
    observer?.observe(nav);

    return () => {
      window.removeEventListener("resize", handleResize);
      observer?.disconnect();
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, []);

  return (
    <aside
      className="relative flex min-h-screen w-[252px] shrink-0 flex-col border-r border-[#e8eaf0] bg-white px-4 py-5 max-lg:w-[220px] max-md:min-h-0 max-md:w-full max-md:border-r-0 max-md:border-b max-md:px-5"
      ref={asideRef}
    >
      {/* Shared floating active indicator gliding along the sidebar border */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[-0.5px] top-0 z-20 hidden size-[30px] items-center justify-center rounded-full bg-[var(--brand)] text-white opacity-0 shadow-[0_0_0_1px_rgba(72,69,210,0.24),0_2px_10px_rgba(72,69,210,0.28)] ring-[2.5px] ring-[var(--card-bg)] transition-[transform,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none dark:shadow-[0_0_0_1px_rgba(110,107,240,0.38),0_2px_12px_rgba(110,107,240,0.32)] md:flex"
        ref={edgeIndicatorRef}
        style={{ marginTop: "-15px" }}
      >
        {allNavItems.map(({ href, icon: Icon }) => {
          const isCurrent = href === activeHref;
          return (
            <span
              className={`absolute inset-0 flex items-center justify-center transition-[opacity,transform,scale,rotate] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:scale-100 motion-reduce:rotate-0 motion-reduce:transition-none ${
                isCurrent
                  ? "scale-100 rotate-0 opacity-100"
                  : "scale-75 -rotate-6 opacity-0"
              }`}
              key={href}
            >
              <Icon size={14} strokeWidth={2} />
            </span>
          );
        })}
      </div>

      <Link aria-label="SHL CRM dashboard" className="flex items-center gap-3 px-2" href="/dashboard">
        <span className="flex size-10 items-center justify-center rounded-xl bg-[#4845d2] text-sm font-bold tracking-tight text-white">
          SH
        </span>
        <span className="min-w-0">
          <span className="block text-base font-bold tracking-[-0.02em] text-[#252833]">
            SHL Management
          </span>
          <span className="mt-0.5 block truncate text-xs text-[#858a97]">
            CRM / Social House Learning
          </span>
        </span>
      </Link>

      <div className="mt-5">
        <ThemeToggle fullWidth />
      </div>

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

      <div className="mt-5 rounded-xl border border-[#ececf5] bg-[#fafaff] px-3 py-2.5">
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

      <nav
        aria-label="Main navigation"
        className="relative mt-7 flex-1 space-y-6"
        ref={navRef}
      >
        {/* Shared sliding active highlight preserving the exact SHL active background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 right-0 top-0 z-0 rounded-lg bg-[#f0efff] opacity-0 transition-[transform,height,opacity] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          ref={navPillRef}
        />

        {navigation.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9a9eaa]">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map(({ label, href, icon: Icon }) => {
                const active = href === activeHref;

                return (
                  <li key={href}>
                    <Link
                      aria-current={active ? "page" : undefined}
                      className={`group relative z-10 flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-[color,background-color,scale] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] motion-reduce:transition-none motion-reduce:active:scale-100 ${
                        active
                          ? `${pillReady ? "" : "bg-[#f0efff] "}font-semibold text-[#4845d2]`
                          : "font-medium text-[#626775] hover:bg-[#f7f8fa] hover:text-[#282c36]"
                      }`}
                      href={href}
                      ref={(el) => {
                        itemRefs.current[href] = el;
                      }}
                    >
                      <span
                        className={`inline-flex size-[17px] shrink-0 items-center justify-center transform-gpu transition-transform duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                          active
                            ? "scale-[1.04] motion-reduce:scale-100"
                            : "group-hover:translate-x-[1.5px] group-hover:scale-[1.08] motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:scale-100"
                        }`}
                      >
                        <Icon size={17} strokeWidth={active ? 2 : 1.8} />
                      </span>
                      <span
                        className={`inline-block transform-gpu transition-transform duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                          active
                            ? ""
                            : "group-hover:translate-x-[1px] motion-reduce:group-hover:translate-x-0"
                        }`}
                      >
                        {label}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#eceef2] pt-4">
        <p className="truncate px-3 text-[11px] text-[#777d8a]" title={userEmail}>
          {userEmail}
        </p>
        {/* Sign out is a server action so the Supabase session cookie is cleared server-side. */}
        <form action={signOut} className="mt-2">
          <button
            className="h-9 w-full rounded-lg px-3 text-left text-xs font-medium text-[#626775] transition hover:bg-[#f7f8fa] hover:text-[#282c36]"
            type="submit"
          >
            Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}
