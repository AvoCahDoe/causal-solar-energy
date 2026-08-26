"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Props = {
  badge?: string | null;
};

export function SiteHeader({ badge = null }: Props) {
  const pathname = usePathname();
  const onDocs = pathname?.startsWith("/documentation");

  return (
    <header className="border-b border-border bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5">
        <div className="flex flex-wrap items-end gap-6">
          <div>
            <Link href="/" className="text-xl font-bold tracking-tight text-text hover:text-accent">
              CausalSolar
            </Link>
            <p className="mt-0.5 text-sm text-muted">
              Causal effect of advanced weather on solar forecast error
            </p>
          </div>
          <nav className="flex gap-1 text-sm" aria-label="Primary">
            <Link
              href="/"
              className={`rounded-lg px-3 py-1.5 transition ${
                !onDocs ? "bg-accent-soft font-medium text-accent" : "text-muted hover:text-accent"
              }`}
            >
              Results
            </Link>
            <Link
              href="/documentation"
              className={`rounded-lg px-3 py-1.5 transition ${
                onDocs ? "bg-accent-soft font-medium text-accent" : "text-muted hover:text-accent"
              }`}
            >
              Documentation
            </Link>
          </nav>
        </div>
        {badge && (
          <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
            {badge}
          </span>
        )}
      </div>
    </header>
  );
}
