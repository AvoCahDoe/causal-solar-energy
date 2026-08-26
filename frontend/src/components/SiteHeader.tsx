"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Props = {
  healthLabel?: string;
  modeLabel?: string;
};

export function SiteHeader({ healthLabel = "…", modeLabel = "Connecting…" }: Props) {
  const pathname = usePathname();
  const onDocs = pathname?.startsWith("/documentation");

  return (
    <header className="border-b border-border bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5">
        <div className="flex flex-wrap items-end gap-6">
          <div>
            <Link href="/" className="text-xl font-bold text-text hover:text-accent">
              CausalSolar
            </Link>
            <p className="text-sm text-muted">
              Does advanced weather info cause lower forecast error?
            </p>
          </div>
          <nav className="flex gap-1 text-sm">
            <Link
              href="/"
              className={`rounded-lg px-3 py-1.5 ${
                !onDocs ? "bg-accent-soft font-medium text-accent" : "text-muted hover:text-accent"
              }`}
            >
              Results
            </Link>
            <Link
              href="/documentation"
              className={`rounded-lg px-3 py-1.5 ${
                onDocs ? "bg-accent-soft font-medium text-accent" : "text-muted hover:text-accent"
              }`}
            >
              Documentation
            </Link>
          </nav>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-gray-100 px-3 py-1 text-gray-600">{healthLabel}</span>
          <span
            className={`rounded-full px-3 py-1 ${
              modeLabel === "Cloud demo"
                ? "bg-amber-100 text-amber-800"
                : modeLabel === "Bundled results"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-gray-100 text-gray-600"
            }`}
          >
            {modeLabel}
          </span>
        </div>
      </div>
    </header>
  );
}
