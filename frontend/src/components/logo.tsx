import Link from "next/link";
import { cn } from "@/lib/utils";
import { Asterisk } from "./effects";

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2 text-ink", className)} aria-label="DocuLens home">
      <span className="grid size-7 place-items-center bg-ink text-paper">
        <Asterisk className="size-4 transition-transform duration-500 group-hover:rotate-90" />
      </span>
      <span className="display text-[19px] leading-none">DocuLens</span>
    </Link>
  );
}
