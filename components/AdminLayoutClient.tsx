"use client";

import { usePathname } from "next/navigation";
import AdminShell from "./AdminShell";
import DesignSystemProvider from "./DesignSystemProvider";

type AdminLayoutClientProps = {
  children: React.ReactNode;
};

function titleFromPath(pathname: string): string {
  if (pathname === "/admin/events") return "";
  if (pathname === "/admin/events/new") return "";
  if (pathname === "/admin/live") return "";
  if (pathname === "/admin/roots") return "";
  if (pathname === "/admin/composer") return "";
  if (pathname === "/admin/canvas") return "";
  if (pathname.startsWith("/admin/settings")) return "";
  if (pathname.startsWith("/admin/conductor/")) return "";
  if (pathname.startsWith("/admin/live-prompt-game")) return "";
  if (pathname.startsWith("/admin/composition")) return "";
  if (pathname.startsWith("/admin/songgarden/")) return "";
  if (pathname.startsWith("/admin/gardens")) return "";
  if (pathname.startsWith("/admin/fan-chant")) return "";
  if (pathname.startsWith("/admin/sales")) return "";
  if (pathname.startsWith("/admin/websites")) return "";
  if (pathname.startsWith("/admin/marketing")) return "";
  if (pathname.includes("/edit")) return "";
  if (/^\/admin\/events\/[^/]+$/.test(pathname)) return "";
  return "Admin";
}

export default function AdminLayoutClient({ children }: AdminLayoutClientProps) {
  const pathname = usePathname();
  const title = titleFromPath(pathname ?? "");
  return (
    <DesignSystemProvider>
      <AdminShell title={title}>{children}</AdminShell>
    </DesignSystemProvider>
  );
}
