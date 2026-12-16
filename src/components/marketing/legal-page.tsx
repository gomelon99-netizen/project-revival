import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

import { SITE } from "@/lib/site";

export type Block =
  | { t: "p"; text: string }
  | { t: "list"; items: string[] }
  | { t: "sub"; title: string; text?: string }
  | { t: "table"; head: string[]; rows: string[][] }
  | { t: "note"; title?: string; text: string };

export interface LegalSection {
  id: string;
  title: string;
  blocks: Block[];
}

export interface LegalDoc {
  title: string;
  kicker: string;
  summary: string;
  updated: string;
  sections: LegalSection[];
}

/** Turns **bold** and `code` markers in plain strings into spans. */
function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={i} className="font-semibold text-foreground">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
              {part.slice(1, -1)}
            </code>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        if (b.t === "p") {
          return (
            <p key={i}>
              <Inline text={b.text} />
            </p>
          );
        }
        if (b.t === "list") {
          return (
            <ul key={i}>
              {b.items.map((item, j) => (
                <li key={j}>
                  <Inline text={item} />
                </li>
              ))}
            </ul>
          );
        }
        if (b.t === "sub") {
          return (
            <div key={i}>
              <h3>{b.title}</h3>
              {b.text && (
                <p>
                  <Inline text={b.text} />
                </p>
              )}
            </div>
          );
        }
        if (b.t === "table") {
          return (
            <div key={i} className="my-6 overflow-x-auto rounded-xl border border-border">
              <table className="w-full border-collapse text-[14px]">
                <thead>
                  <tr className="bg-muted/60 text-left">
                    {b.head.map((h) => (
                      <th
                        key={h}
                        className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((row, j) => (
                    <tr key={j} className="border-t border-border align-top">
                      {row.map((cell, k) => (
                        <td key={k} className="px-4 py-3 leading-relaxed">
                          <Inline text={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return (
          <aside
            key={i}
            className="my-7 border-l-2 border-primary bg-accent/45 px-5 py-4 text-[15px] leading-relaxed"
          >
            {b.title && <p className="mb-1 font-semibold text-foreground">{b.title}</p>}
            <p className="!text-foreground/80">
              <Inline text={b.text} />
            </p>
          </aside>
        );
      })}
    </>
  );
}

export function LegalPage({
  doc,
  other,
  children,
}: {
  doc: LegalDoc;
  other: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <div className="bg-background">
      <section className="border-b border-border">
        <div className="mx-auto w-full max-w-6xl px-5 pb-12 pt-14 sm:px-8 sm:pb-16 sm:pt-20">
          <p className="text-sm font-medium text-primary">{doc.kicker}</p>
          <h1 className="mt-4 max-w-3xl text-[2.1rem] font-medium leading-[1.1] tracking-[-0.03em] text-foreground sm:text-[2.75rem]">
            {doc.title}
          </h1>
          <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-muted-foreground">
            {doc.summary}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 text-[13px] text-muted-foreground">
            <span>
              Last updated <span className="font-medium text-foreground">{doc.updated}</span>
            </span>
            <span>{doc.sections.length} sections</span>
            <Link
              to={other.href}
              className="link-quiet inline-flex items-center gap-1 font-medium text-primary"
            >
              {other.label} <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[15rem_1fr] lg:gap-20 lg:py-20">
        <nav aria-label="Contents" className="lg:sticky lg:top-24 lg:self-start">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            On this page
          </p>
          <ol className="mt-5 hidden max-h-[calc(100dvh-12rem)] grid-cols-1 gap-2.5 overflow-y-auto pr-2 lg:grid">
            {doc.sections.map((s, i) => (
              <li key={s.id} className="flex gap-3 text-[13px] leading-snug">
                <span className="w-5 shrink-0 tabular-nums text-muted-foreground/60">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <a
                  href={`#${s.id}`}
                  className="link-quiet text-muted-foreground hover:text-foreground"
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
          <details className="mt-4 lg:hidden">
            <summary className="cursor-pointer text-sm font-medium text-primary">
              Show contents
            </summary>
            <ol className="mt-3 grid gap-2">
              {doc.sections.map((s, i) => (
                <li key={s.id} className="flex gap-3 text-[14px]">
                  <span className="w-5 tabular-nums text-muted-foreground/60">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <a href={`#${s.id}`} className="text-foreground">
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </details>
        </nav>

        <article className="legal-prose max-w-[46rem]">
          {children}
          {doc.sections.map((s, i) => (
            <section key={s.id} id={s.id}>
              <h2 className="flex items-baseline gap-4">
                <span className="font-sans text-[13px] tabular-nums tracking-normal text-muted-foreground">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {s.title}
              </h2>
              <Blocks blocks={s.blocks} />
            </section>
          ))}

          <div className="mt-16 rounded-2xl border border-border bg-secondary/60 p-7 sm:p-8">
            <p className="font-display text-xl font-medium text-foreground">
              Still have a question?
            </p>
            <p className="mt-2 text-[15px] text-muted-foreground">
              Write to us at{" "}
              <a
                href={`mailto:${SITE.legalEmail}`}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {SITE.legalEmail}
              </a>
              . We reply to every message from a real person, usually within two working days.
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}
