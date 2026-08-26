"use client";

import { useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

type Props = {
  tex: string;
  block?: boolean;
  className?: string;
};

/** Renders LaTeX via KaTeX. */
export function Math({ tex, block = false, className = "" }: Props) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode: block,
        throwOnError: false,
        strict: "ignore",
        output: "html",
      });
    } catch {
      return tex;
    }
  }, [tex, block]);

  if (block) {
    return (
      <div
        className={`my-4 overflow-x-auto py-2 text-center ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <span
      className={`inline-block align-middle ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function InlineMath({ tex }: { tex: string }) {
  return <Math tex={tex} />;
}

export function BlockMath({ tex }: { tex: string }) {
  return <Math tex={tex} block />;
}
