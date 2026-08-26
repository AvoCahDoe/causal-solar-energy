import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-medium text-text">CausalSolar</p>
          <p className="mt-0.5">
            Causal ML for weather information & solar forecasting — Farid Elboubkraoui
          </p>
        </div>
        <div className="flex flex-wrap gap-4">
          <Link href="/" className="hover:text-accent">
            Results
          </Link>
          <Link href="/documentation" className="hover:text-accent">
            Documentation
          </Link>
          <a
            href="https://github.com/AvoCahDoe/causal-solar-energy"
            target="_blank"
            rel="noreferrer"
            className="hover:text-accent"
          >
            GitHub
          </a>
          <a href="mailto:farid.elboubkraoui@w-ays.de" className="hover:text-accent">
            Contact
          </a>
        </div>
      </div>
    </footer>
  );
}
