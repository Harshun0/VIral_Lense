import Link from "next/link";
import { Asterisk } from "@/components/effects";

export default function NotFound() {
  return (
    <div className="flex min-h-[100svh] flex-col justify-between p-5 sm:p-10">
      <p className="label">[Error 404]</p>
      <div>
        <Asterisk spin className="size-16" />
        <h1 className="display mt-6 text-[28vw] leading-[0.8] sm:text-[20vw]">404</h1>
        <p className="label mt-4">This page isn&apos;t in any document. No sources found.</p>
      </div>
      <Link href="/" className="label underline underline-offset-4 hover:no-underline">← Back home</Link>
    </div>
  );
}
