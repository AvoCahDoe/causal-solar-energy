type Props = {
  title?: string;
  headline: string;
  bullets: string[];
  footer?: string;
};

/** Plain interpretive callout — not a card-heavy promo strip. */
export function Takeaway({ title = "What this means", headline, bullets, footer }: Props) {
  return (
    <aside className="border-l-4 border-accent bg-accent-soft/40 px-5 py-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-accent">{title}</p>
      <p className="mt-2 text-base font-medium text-text">{headline}</p>
      <ul className="mt-3 space-y-1.5 text-sm text-muted">
        {bullets.map((b) => (
          <li key={b} className="flex gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            <span>{b}</span>
          </li>
        ))}
      </ul>
      {footer && <p className="mt-3 text-sm font-medium text-text">{footer}</p>}
    </aside>
  );
}
