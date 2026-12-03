"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BellRingingIcon,
  ChartLineUpIcon,
  ChatsCircleIcon,
  CookieIcon,
  FileTextIcon,
  GearSixIcon,
  LightbulbIcon,
  ListChecksIcon,
  ListIcon,
  QrCodeIcon,
  SignOutIcon,
  StorefrontIcon,
  UsersThreeIcon,
  UserGearIcon,
  XIcon,
} from "@phosphor-icons/react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { ROLE_LABEL, type StaffRole } from "@/lib/types";
import { signOut } from "@/app/admin/actions";
import { ThemeToggle } from "./theme-toggle";

type NavItem = { href: string; label: string; Icon: typeof ChartLineUpIcon; roles?: StaffRole[]; badge?: "alerts" };
const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", Icon: ChartLineUpIcon },
      { href: "/admin/insights", label: "Insights", Icon: LightbulbIcon },
    ],
  },
  {
    title: "Feedback",
    items: [
      { href: "/admin/reviews", label: "Reviews", Icon: ChatsCircleIcon },
      { href: "/admin/alerts", label: "Alerts", Icon: BellRingingIcon, badge: "alerts" },
      { href: "/admin/customers", label: "Customers", Icon: UsersThreeIcon },
      { href: "/admin/reports", label: "Reports", Icon: FileTextIcon },
    ],
  },
  {
    title: "Setup",
    items: [
      { href: "/admin/outlets", label: "Outlets", Icon: StorefrontIcon },
      { href: "/admin/qr", label: "QR codes", Icon: QrCodeIcon },
      { href: "/admin/questions", label: "Questions", Icon: ListChecksIcon, roles: ["super_admin"] },
      { href: "/admin/products", label: "Products", Icon: CookieIcon, roles: ["super_admin", "manager"] },
      { href: "/admin/team", label: "Team", Icon: UserGearIcon, roles: ["super_admin"] },
      { href: "/admin/settings", label: "Settings", Icon: GearSixIcon },
    ],
  },
];

export function Sidebar({
  name,
  role,
  openAlerts,
}: {
  name: string;
  role: StaffRole;
  openAlerts: number;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  const nav = (
    <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 pb-3" aria-label="Main">
      {NAV.map((group) => {
        const items = group.items.filter((n) => !n.roles || n.roles.includes(role));
        if (!items.length) return null;
        return (
          <div key={group.title} className="flex flex-col gap-0.5">
            <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted/80">{group.title}</p>
            {items.map(({ href, label, Icon, badge }) => {
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex h-8.5 items-center gap-2.5 rounded-md px-2.5 text-[13.5px] font-medium transition-colors",
                    active ? "bg-surface-2 text-ink" : "text-muted hover:bg-surface hover:text-ink",
                  )}
                >
                  <Icon size={17} weight={active ? "bold" : "regular"} aria-hidden />
                  <span className="flex-1">{label}</span>
                  {badge === "alerts" && openAlerts > 0 && (
                    <span
                      className="rounded-full bg-bad-soft px-2 py-0.5 font-mono text-[11.5px] font-semibold text-bad tabular"
                      title={`${openAlerts} alerts nobody has picked up`}
                    >
                      {openAlerts}
                      <span className="sr-only"> alerts waiting</span>
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="border-t border-line p-3">
      <div className="flex items-center gap-2 rounded-lg px-1.5 py-1.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-[12px] font-semibold text-ink-2">
          {name
            .split(" ")
            .map((p) => p[0])
            .slice(0, 2)
            .join("")}
        </span>
        <Link href="/admin/account" onClick={() => setOpen(false)} className="min-w-0 flex-1 rounded-md hover:text-brand" title="Account settings">
          <p className="truncate text-[13.5px] font-semibold text-ink">{name}</p>
          <p className="truncate text-[12px] text-muted">{ROLE_LABEL[role]}</p>
        </Link>
        <form action={signOut}>
          <button
            type="submit"
            aria-label="Sign out"
            title="Sign out"
            className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink"
          >
            <SignOutIcon size={18} />
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-canvas/90 px-4 backdrop-blur lg:hidden">
        <Logo />
        <div className="flex items-center gap-1">
          <ThemeToggle className="size-10" />
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
            className="grid size-10 place-items-center rounded-lg text-ink hover:bg-surface-2"
          >
            <ListIcon size={22} />
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-[rgb(15_27_51/0.35)]"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-canvas shadow-[var(--shadow-lift)]">
            <div className="flex h-14 items-center justify-between px-4">
              <Logo />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="grid size-9 place-items-center rounded-lg hover:bg-surface-2"
              >
                <XIcon size={18} />
              </button>
            </div>
            {nav}
            {footer}
          </aside>
        </div>
      )}

      {/* Desktop rail */}
      <aside className="sticky top-0 hidden h-[100dvh] w-60 shrink-0 flex-col border-r border-line bg-canvas lg:flex">
        <div className="flex h-16 items-center justify-between pl-5 pr-3">
          <Logo />
          <ThemeToggle />
        </div>
        {nav}
        {footer}
      </aside>
    </>
  );
}
