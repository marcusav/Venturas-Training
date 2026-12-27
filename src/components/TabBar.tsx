"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Hoje", icon: "home" },
  { href: "/plano", label: "Plano", icon: "plan" },
  { href: "/corridas", label: "Corridas", icon: "runs" },
  { href: "/ajustes", label: "Ajustes", icon: "settings" },
];

export function TabBar() {
  const path = usePathname() ?? "/";
  if (path.startsWith("/login")) return null;
  const active = (href: string) =>
    href === "/"
      ? path === "/"
      : path.startsWith(href) ||
        (href === "/plano" && path.startsWith("/treino")) ||
        (href === "/ajustes" && path.startsWith("/config"));
  return (
    <nav className="tabbar" aria-label="Navegação">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className={active(t.href) ? "on" : ""} aria-current={active(t.href) ? "page" : undefined}>
          <Icon name={t.icon} size={22} />
          <span>{t.label}</span>
        </Link>
      ))}
    </nav>
  );
}
