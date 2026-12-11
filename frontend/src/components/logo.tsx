import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5 font-semibold tracking-tight text-white", className)}>
      <span className="relative grid size-8 place-items-center rounded-xl bg-accent shadow-[0_0_24px_-4px_rgba(124,92,255,0.9)]">
        <svg viewBox="0 0 24 24" className="size-4.5" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round">
          <path d="M7 3h7l4 4v8" />
          <path d="M7 3v14a2 2 0 0 0 2 2h4" />
          <circle cx="17.5" cy="17.5" r="3" />
          <path d="m20 20 1.8 1.8" />
        </svg>
      </span>
      <span className="text-[17px]">
        Docu<span className="text-gradient">Lens</span>
      </span>
    </Link>
  );
}
