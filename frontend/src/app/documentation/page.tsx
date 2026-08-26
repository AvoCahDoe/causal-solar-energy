import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { DocsFigures } from "@/components/docs/DocsFigures";

export const metadata: Metadata = {
  title: "Documentation — CausalSolar",
  description:
    "Methods, causal design, KaTeX formulas, Mermaid DAG, and result figures for CausalSolar.",
};

const TOC = [
  { id: "question", label: "Research question" },
  { id: "design", label: "Causal design" },
  { id: "pipeline", label: "Pipeline" },
  { id: "estimators", label: "Estimators" },
  { id: "validation", label: "Validation" },
  { id: "findings", label: "Findings" },
  { id: "limits", label: "Limitations" },
  { id: "api", label: "API" },
] as const;

export default function DocumentationPage() {
  return (
    <div className="min-h-screen bg-bg">
      <SiteHeader healthLabel="Docs" modeLabel="Methods" />

      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 lg:grid-cols-[200px_1fr]">
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Contents</p>
          <nav className="mt-3 space-y-0.5 text-sm">
            {TOC.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="block rounded-md px-2 py-1.5 text-muted transition hover:bg-white hover:text-accent"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <Link href="/" className="mt-6 inline-block px-2 text-sm font-medium text-accent hover:underline">
            ← Live results
          </Link>
        </aside>

        <div className="min-w-0 max-w-3xl">
          <header className="mb-10 border-b border-border pb-8">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">Documentation</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-text">Methods & interpretation</h1>
            <p className="mt-3 max-w-2xl text-muted">
              Formal estimands (KaTeX), causal DAG and pipeline (Mermaid), and result figures from the
              bundled GPU run.
            </p>
          </header>

          <DocsFigures />
        </div>
      </div>
    </div>
  );
}
