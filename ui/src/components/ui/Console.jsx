// src/components/ui/Console.jsx
//
// The shared building blocks of a staff page: panels, figure tiles, banners,
// a numbered "needs attention" list, small status pills and the label that
// says where a figure came from. One look for every page, under every
// charter, in the console's own palette (styles/globals.css).
//
// Two rules these parts carry so pages don't have to remember them:
//   - state is always a word, never colour alone;
//   - a figure that is not known is shown as not known, never as zero.
import React, { useId } from 'react';
import Link from 'next/link';
import { AlertTriangle, ChevronRight, Info, OctagonAlert } from 'lucide-react';

/** A white card with an optional header row (title, meta and an action). */
export function Panel({ title, meta, action, children, className = '', bodyClassName = '', as: Tag = 'section', ...rest }) {
  return (
    <Tag className={`min-w-0 overflow-hidden rounded-xl border border-line bg-white shadow-[0_1px_2px_rgb(11_31_58/0.04)] ${className}`} {...rest}>
      {(title || meta || action) && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="text-base font-semibold text-ink">{title}</h2>}
            {meta && <div className="mt-0.5 text-sm text-ink-muted">{meta}</div>}
          </div>
          {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </Tag>
  );
}

const TILE_TONE = {
  default: 'text-ink',
  good: 'text-emerald-700',
  bad: 'text-rose-700',
  warn: 'text-amber-800',
  muted: 'text-ink-soft',
};

/** One headline figure: a label, the value, and a line saying what it covers. */
export function StatTile({ label, value, note, tone = 'default', size = 'lg' }) {
  return (
    <div className="min-w-0 rounded-xl border border-line bg-white px-4 py-3.5">
      <div className="text-xs font-medium text-ink-muted">{label}</div>
      <div className={`mt-1 font-semibold tabular-nums tracking-tight ${size === 'lg' ? 'text-2xl' : 'text-xl'} ${TILE_TONE[tone]}`}>{value}</div>
      {note && <div className="mt-1 text-xs text-ink-muted">{note}</div>}
    </div>
  );
}

const BANNER = {
  warn: { box: 'border-amber-200 bg-amber-50 text-amber-900', title: 'text-amber-900', Icon: AlertTriangle, icon: 'text-amber-600' },
  bad: { box: 'border-rose-200 bg-rose-50 text-rose-900', title: 'text-rose-900', Icon: OctagonAlert, icon: 'text-rose-600' },
  info: { box: 'border-[#d6e2ff] bg-[#f3f7ff] text-ink', title: 'text-ink', Icon: Info, icon: 'text-accent' },
};

/** A message that has to be seen: a warning, an error, or a standing limitation. */
export function Banner({ tone = 'warn', title, children, className = '', role }) {
  const s = BANNER[tone] ?? BANNER.warn;
  return (
    <div className={`rounded-xl border px-4 py-3.5 text-sm ${s.box} ${className}`} role={role ?? (tone === 'bad' ? 'alert' : undefined)}>
      <div className="flex items-start gap-2.5">
        <s.Icon size={16} className={`mt-0.5 shrink-0 ${s.icon}`} aria-hidden="true" />
        <div className="min-w-0">
          {title && <div className={`font-semibold ${s.title}`}>{title}</div>}
          {children && <div className={title ? 'mt-0.5' : ''}>{children}</div>}
        </div>
      </div>
    </div>
  );
}

const PILL = {
  warn: 'bg-amber-50 text-amber-800 ring-amber-200',
  bad: 'bg-rose-50 text-rose-800 ring-rose-200',
  good: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  info: 'bg-[#edf3ff] text-[#1749d6] ring-[#d6e2ff]',
  muted: 'bg-slate-100 text-slate-700 ring-slate-200',
};

/** A short status word in a rounded chip. */
export function Pill({ tone = 'muted', children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${PILL[tone] ?? PILL.muted} ${className}`}>
      {children}
    </span>
  );
}

/**
 * A numbered list of what needs a person: each item names the problem, says
 * what to do, and links to where it is handled when there is such a place.
 */
export function AttentionList({ items, emptyText = 'Nothing needs attention.' }) {
  if (!items.length) return <p className="px-5 py-4 text-sm text-ink-muted">{emptyText}</p>;
  return (
    <ol className="divide-y divide-line">
      {items.map((it, i) => (
        <li key={it.id ?? i} className="flex gap-3 px-5 py-3.5">
          <span className="mt-0.5 grid h-5.5 w-5.5 shrink-0 place-items-center rounded-full bg-amber-100 text-xs font-semibold text-amber-900" aria-hidden="true">{i + 1}</span>
          {/* On a phone the link drops under the text, so the text keeps the row's width. */}
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-ink">{it.title}</div>
              {it.body && <p className="mt-0.5 text-sm text-ink-muted">{it.body}</p>}
            </div>
            {it.onSelect ? (
              <button type="button" onClick={it.onSelect} className="inline-flex shrink-0 items-center gap-0.5 self-start text-sm font-medium text-accent hover:text-accent-deep sm:self-center">
                {it.linkLabel ?? 'Review'} <ChevronRight size={14} aria-hidden="true" />
              </button>
            ) : it.href ? (
              <Link href={it.href} className="inline-flex shrink-0 items-center gap-0.5 self-start text-sm font-medium text-accent hover:text-accent-deep sm:self-center">
                {it.linkLabel ?? 'Review'} <ChevronRight size={14} aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

const SOURCE = {
  core: { label: 'Core record', tone: 'info' },
  calculation: { label: 'Calculation', tone: 'muted' },
  manual: { label: 'Manual entry · this browser only', tone: 'warn' },
};

/** Where a figure came from: the core, a calculation, or a person's entry. */
export function SourceTag({ source }) {
  const s = SOURCE[source];
  if (!s) return null;
  return <Pill tone={s.tone}>{s.label}</Pill>;
}

/** A labelled value in a definition grid. An empty value says so in words. */
export function Field({ label, value, empty = 'Not on file', hint }) {
  const has = value !== null && value !== undefined && value !== '';
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-ink-muted">{label}</dt>
      <dd className={`mt-0.5 break-words text-sm ${has ? 'text-ink' : 'text-ink-soft'}`}>{has ? value : empty}</dd>
      {hint && <dd className="mt-0.5 text-xs text-ink-soft">{hint}</dd>}
    </div>
  );
}

/** A labelled value whose accessible name is its label. */
export function Fact({ label, hint, strong = false, children }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <dt id={id} className="text-xs font-medium text-ink-muted">{label}</dt>
      <dd aria-labelledby={id} className={`mt-0.5 break-words tabular-nums ${strong ? 'text-xl font-semibold' : 'text-sm'}`}>{children}</dd>
      {hint && <dd className="mt-0.5 text-xs text-ink-muted">{hint}</dd>}
    </div>
  );
}

/** The plain primary and secondary buttons and links. */
export const buttonClass = {
  primary: 'inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-accent-deep disabled:opacity-60',
  secondary: 'inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-3.5 py-2 text-sm font-medium text-ink shadow-sm transition-colors hover:bg-canvas disabled:opacity-60',
};

/** The common loading and error states for a page that reads from the core. */
export function LoadingPanel({ children }) {
  return (
    <div className="rounded-xl border border-line bg-white px-5 py-6 text-sm text-ink-muted" role="status">
      {children}
    </div>
  );
}
