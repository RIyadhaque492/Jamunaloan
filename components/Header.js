"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Search", icon: "🔍" },
  { href: "/upload", label: "Upload & Check", icon: "⬆️" },
  { href: "/manage", label: "Categories & Zones", icon: "🏷️" },
];

const ACTIONS = [
  { href: "/?add=1", label: "Add member", icon: "➕", title: "Add a new member", plain: true },
  { href: "/api/template", label: "Template", icon: "📄", title: "Download a blank CSV with all column headers" },
  { href: "/api/export", label: "Export all", icon: "⬇️", title: "Download every member as CSV" },
];

export default function Header() {
  const path = usePathname();
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link href="/" className="brand">
          <span className="logo">MC</span>
          <span>
            <b>Member Checker</b>
            <small>Profile upload · validation · search</small>
          </span>
        </Link>

        <nav className="menu">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={path === l.href ? "active" : ""}>
              <span aria-hidden>{l.icon}</span> {l.label}
            </Link>
          ))}
        </nav>

        <div className="actions">
          {ACTIONS.map((a) => (
            <a key={a.href} href={a.href} title={a.title} className="chip" {...(a.plain ? {} : { download: true })}>
              <span aria-hidden>{a.icon}</span> {a.label}
            </a>
          ))}
        </div>
      </div>
    </header>
  );
}
