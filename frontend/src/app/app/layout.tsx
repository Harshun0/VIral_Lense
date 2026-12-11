"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { Loading } from "@/components/ui";
import { Clock } from "@/components/effects";
import { useAuth } from "@/components/providers";
import { DocumentsProvider } from "@/components/app/documents-store";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/app/documents", label: "Documents", n: "01" },
  { href: "/app/chat", label: "Chat", n: "02" },
  { href: "/app/settings", label: "Settings", n: "03" },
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
        <Loading />
      </div>
    );
  }

  return (
    <DocumentsProvider>
      <div className="flex h-[100svh] overflow-hidden">
        <aside className="hidden w-56 shrink-0 flex-col border-r-[1.5px] border-ink md:flex">
          <div className="border-b-[1.5px] border-ink p-4">
            <Logo href="/app/documents" />
          </div>
          <nav className="flex flex-col">
            {NAV.map(({ href, label, n }) => {
              const active = path.startsWith(href);
              return (
                <Link key={href} href={href} className={cn("label flex items-center justify-between border-b border-ink px-4 py-3 transition-colors", active ? "bg-ink text-paper" : "hover:bg-paper-2")}>
                  <span>{label}</span>
                  <span className="opacity-70">{"//"} {n}</span>
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto border-t-[1.5px] border-ink p-4">
            <Clock className="label !text-[11px] opacity-70" />
            <p className="mt-2 truncate text-xs">{user.email}</p>
            <button
              onClick={async () => {
                await logout();
                router.replace("/");
              }}
              className="label mt-3 !text-[11px] underline underline-offset-4 hover:no-underline"
            >
              Log out →
            </button>
          </div>
        </aside>

        <main className="relative min-w-0 flex-1 overflow-hidden pb-12 md:pb-0">{children}</main>

        <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t-[1.5px] border-ink bg-paper md:hidden">
          {NAV.map(({ href, label }) => (
            <Link key={href} href={href} className={cn("label flex-1 py-3 text-center !text-[11px]", path.startsWith(href) && "bg-ink text-paper")}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </DocumentsProvider>
  );
}
