"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { FileText, LogOut, MessagesSquare, Settings } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { useAuth } from "@/components/providers";
import { DocumentsProvider } from "@/components/app/documents-store";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/app/documents", label: "Documents", icon: FileText },
  { href: "/app/chat", label: "Chat", icon: MessagesSquare },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export default function AppLayout({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="grid min-h-[100svh] place-items-center">
        <div className="size-8 animate-spin rounded-full border-2 border-white/10 border-t-violet" />
      </div>
    );
  }

  return (
    <DocumentsProvider>
      <div className="flex h-[100svh] overflow-hidden">
        {/* Desktop sidebar */}
        <aside className="hidden w-60 shrink-0 flex-col border-r border-white/5 bg-ink-900/60 p-4 md:flex">
          <Logo href="/app/documents" className="px-2 py-1" />
          <nav className="mt-8 space-y-1">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = path.startsWith(href);
              return (
                <Link key={href} href={href} className={cn("relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition", active ? "text-white" : "text-zinc-400 hover:bg-white/[0.04] hover:text-white")}>
                  {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl bg-white/[0.07] ring-1 ring-white/10" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                  <Icon className={cn("relative size-4", active && "text-violet-300")} />
                  <span className="relative">{label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto rounded-2xl border border-white/5 bg-white/[0.02] p-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-full bg-accent text-xs font-semibold uppercase text-white">{user.email[0]}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-zinc-300">{user.email}</span>
            </div>
            <button
              onClick={async () => {
                await logout();
                router.replace("/");
              }}
              className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-zinc-500 transition hover:bg-white/5 hover:text-white"
            >
              <LogOut className="size-3.5" /> Log out
            </button>
          </div>
        </aside>

        <main className="relative min-w-0 flex-1 overflow-hidden pb-16 md:pb-0">{children}</main>

        {/* Mobile bottom bar */}
        <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-white/10 bg-ink-900/90 backdrop-blur-xl md:hidden">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={cn("flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px]", path.startsWith(href) ? "text-white" : "text-zinc-500")}>
              <Icon className={cn("size-5", path.startsWith(href) && "text-violet-300")} />
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </DocumentsProvider>
  );
}
