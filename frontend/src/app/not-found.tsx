import Link from "next/link";

export default function NotFound() {
  return (
    <div className="relative grid min-h-[100svh] place-items-center overflow-hidden px-4 text-center">
      <div className="dot-pattern absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
      <div className="relative">
        <p className="text-gradient text-8xl font-semibold tracking-tighter animate-float">404</p>
        <h1 className="mt-4 text-xl font-semibold text-white">This page isn&apos;t in any document</h1>
        <p className="mt-1 text-sm text-zinc-500">We looked everywhere. No sources found.</p>
        <Link href="/" className="mt-6 inline-block rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-white">Back home</Link>
      </div>
    </div>
  );
}
