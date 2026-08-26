"use client";

import { useEffect, useId, useRef, useState } from "react";

type Props = {
  chart: string;
  caption?: string;
  className?: string;
};

/** Renders a Mermaid diagram (DAG, flowcharts, etc.). */
export function MermaidDiagram({ chart, caption, className = "" }: Props) {
  const id = useId().replace(/:/g, "");
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function render() {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "neutral",
          securityLevel: "strict",
          fontFamily: "var(--font-inter), system-ui, sans-serif",
          flowchart: { curve: "basis", padding: 16 },
        });
        const { svg } = await mermaid.render(`mmd-${id}`, chart.trim());
        if (!cancelled && ref.current) {
          ref.current.innerHTML = svg;
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Mermaid render failed");
        }
      }
    }

    void render();
    return () => {
      cancelled = true;
    };
  }, [chart, id]);

  return (
    <figure className={`my-6 ${className}`}>
      <div
        ref={ref}
        className="flex justify-center overflow-x-auto rounded-xl border border-border bg-white px-4 py-6 [&_svg]:max-w-full"
      />
      {error && <p className="mt-2 text-center text-sm text-red-600">{error}</p>}
      {caption && (
        <figcaption className="mt-2 text-center text-sm text-muted">{caption}</figcaption>
      )}
    </figure>
  );
}
