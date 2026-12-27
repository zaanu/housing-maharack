import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-slate-100 p-6 text-center">
      <h1 className="text-xl font-bold text-slate-900">This page does not exist</h1>
      <div className="flex flex-wrap justify-center gap-3 text-sm font-semibold">
        <Link href="/" className="rounded-xl bg-slate-900 px-4 py-2.5 text-white hover:bg-slate-700">
          Explore Maharack Heights
        </Link>
        <Link
          href="/vastu-heights"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-slate-800 hover:bg-slate-50"
        >
          Explore Vastu Heights
        </Link>
      </div>
    </main>
  );
}
