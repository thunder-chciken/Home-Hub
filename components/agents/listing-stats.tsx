"use client";

import { Eye, LayoutGrid, MessageSquare, Percent } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Notice } from "@/components/agents/shared";
import { listingStats, type DailyStat } from "@/lib/agent-proto/store";
import type { Listing } from "@/lib/agent-proto/types";
import { cn } from "@/lib/utils";

/**
 * "Search Console for your listings": how often each listing was shown on a
 * town page, opened, and contacted. Counts come from agent_listing_daily
 * (one row per listing per day, no visitor data) and only accrue while a
 * listing is approved.
 */

type Metric = "impressions" | "views" | "rate" | "contacts";

const RANGES = [7, 28, 90] as const;
type Range = (typeof RANGES)[number];

const METRICS: {
  key: Metric;
  label: string;
  hint: string;
  icon: typeof Eye;
}[] = [
  {
    key: "impressions",
    label: "Seen on town page",
    hint: "Times your listing card scrolled into view on a town page",
    icon: LayoutGrid,
  },
  { key: "views", label: "Listing views", hint: "Times someone opened the listing", icon: Eye },
  {
    key: "rate",
    label: "View rate",
    hint: "Listing views ÷ times seen on a town page",
    icon: Percent,
  },
  {
    key: "contacts",
    label: "Contacts",
    hint: "Taps on Call, Text or Email",
    icon: MessageSquare,
  },
];

type Totals = {
  impressions: number;
  views: number;
  calls: number;
  texts: number;
  emails: number;
};

const ZERO: Totals = { impressions: 0, views: 0, calls: 0, texts: 0, emails: 0 };

function add(a: Totals, b: Totals): Totals {
  return {
    impressions: a.impressions + b.impressions,
    views: a.views + b.views,
    calls: a.calls + b.calls,
    texts: a.texts + b.texts,
    emails: a.emails + b.emails,
  };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const contacts = (t: Totals) => t.calls + t.texts + t.emails;
const rate = (t: Totals) => (t.impressions > 0 ? t.views / t.impressions : null);

function value(t: Totals, m: Metric): number | null {
  if (m === "rate") return rate(t);
  if (m === "contacts") return contacts(t);
  return t[m];
}

function fmt(v: number | null, m: Metric): string {
  if (v === null) return "—";
  if (m === "rate") return `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`;
  return v.toLocaleString("en-US");
}

/** Today in Home Hub's time zone, as YYYY-MM-DD (matches the database's day). */
function todayChicago(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function dayList(range: Range): string[] {
  const [y = 1970, m = 1, d = 1] = todayChicago().split("-").map(Number);
  const end = Date.UTC(y, m - 1, d);
  return Array.from({ length: range }, (_, i) =>
    new Date(end - (range - 1 - i) * 86_400_000).toISOString().slice(0, 10),
  );
}

const shortDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

const longDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

export function ListingStats({
  listings,
  preloaded,
}: {
  listings: Listing[];
  /** Rows already loaded (the demo page); skips the database read. */
  preloaded?: DailyStat[];
}) {
  const [range, setRange] = useState<Range>(28);
  const [only, setOnly] = useState<string>("all");
  const [metric, setMetric] = useState<Metric>("views");
  const [rows, setRows] = useState<DailyStat[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const days = useMemo(() => dayList(range), [range]);
  const ids = useMemo(() => listings.map((l) => l.ListingKey), [listings]);

  useEffect(() => {
    if (preloaded) return;
    let live = true;
    listingStats(ids, days[0] ?? todayChicago())
      .then((r) => {
        if (!live) return;
        setRows(r);
        setError(null);
      })
      .catch((err: unknown) => {
        if (live) setError(err instanceof Error ? err.message : "Could not load your stats.");
      });
    return () => {
      live = false;
    };
  }, [ids, days, preloaded]);

  const loaded = useMemo(
    () => (preloaded ? preloaded.filter((r) => r.day >= (days[0] ?? "")) : rows),
    [preloaded, rows, days],
  );

  const picked = useMemo(
    () => (loaded ?? []).filter((r) => only === "all" || r.listingId === only),
    [loaded, only],
  );

  const byDay = useMemo(() => {
    const map = new Map<string, Totals>(days.map((d) => [d, ZERO]));
    for (const r of picked) {
      const cur = map.get(r.day);
      if (cur) map.set(r.day, add(cur, r));
    }
    return days.map((d) => ({ day: d, t: map.get(d) ?? ZERO }));
  }, [picked, days]);

  const total = useMemo(() => byDay.reduce((acc, d) => add(acc, d.t), ZERO), [byDay]);

  const byListing = useMemo(() => {
    const map = new Map<string, Totals>();
    for (const r of loaded ?? []) map.set(r.listingId, add(map.get(r.listingId) ?? ZERO, r));
    return listings.map((l) => ({ listing: l, t: map.get(l.ListingKey) ?? ZERO }));
  }, [loaded, listings]);

  if (listings.length === 0) {
    return (
      <Notice tone="info">
        Your stats start once you post a listing and Home Hub approves it.
      </Notice>
    );
  }

  const current = METRICS.find((m) => m.key === metric)!;

  return (
    <div className="space-y-6">
      {/* filters: one row above the chart */}
      <div className="flex flex-wrap items-center gap-3">
        <div
          role="group"
          aria-label="Date range"
          className="border-line flex rounded-full border p-1"
        >
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              aria-pressed={range === r}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm font-bold",
                range === r ? "bg-accent text-accent-ink" : "text-ink-muted hover:text-ink-strong",
              )}
            >
              Last {r} days
            </button>
          ))}
        </div>
        <label className="text-ink-muted flex items-center gap-2 text-sm font-bold">
          Listing
          <select
            value={only}
            onChange={(e) => setOnly(e.target.value)}
            className="border-line bg-surface text-ink-strong rounded-full border px-3 py-2 text-sm"
          >
            <option value="all">All listings ({listings.length})</option>
            {listings.map((l) => (
              <option key={l.ListingKey} value={l.ListingKey}>
                {l.UnparsedAddress}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error ? <Notice tone="warning">{error}</Notice> : null}

      {/* metric tiles double as the chart's metric picker */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {METRICS.map((m) => {
          const on = metric === m.key;
          const Icon = m.icon;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => setMetric(m.key)}
              aria-pressed={on}
              title={m.hint}
              className={cn(
                "rounded-card border p-4 text-left transition-colors",
                on
                  ? "border-accent bg-accent-soft ring-accent ring-1"
                  : "border-line bg-surface hover:border-line-strong",
              )}
            >
              <span className="text-ink-muted flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
                <Icon aria-hidden="true" className="size-3.5" />
                {m.label}
              </span>
              <span className="text-ink-strong font-display mt-1 block text-3xl font-bold tabular-nums">
                {loaded ? fmt(value(total, m.key), m.key) : "…"}
              </span>
              {m.key === "contacts" ? (
                <span className="text-ink-muted mt-0.5 block text-xs">
                  {plural(total.calls, "call")} · {plural(total.texts, "text")} ·{" "}
                  {plural(total.emails, "email")}
                </span>
              ) : (
                <span className="text-ink-muted mt-0.5 block text-xs">{m.hint}</span>
              )}
            </button>
          );
        })}
      </div>

      <section className="border-line bg-surface rounded-card shadow-card border p-5">
        <h3 className="text-ink-strong font-display font-bold">
          {current.label}, last {range} days
          {only !== "all"
            ? ` · ${listings.find((l) => l.ListingKey === only)?.UnparsedAddress ?? ""}`
            : ""}
        </h3>
        <LineChart
          points={byDay.map((d) => ({ day: d.day, v: value(d.t, metric) }))}
          metric={metric}
        />
        <details className="mt-3">
          <summary className="text-accent-text cursor-pointer text-sm font-bold">
            Show as a table
          </summary>
          <div className="mt-3 max-h-72 overflow-auto">
            <table className="w-full text-sm">
              <thead className="text-ink-muted text-left text-xs uppercase">
                <tr>
                  <th className="py-2 pr-4 font-bold">Day</th>
                  <th className="py-2 pr-4 text-right font-bold">Seen</th>
                  <th className="py-2 pr-4 text-right font-bold">Views</th>
                  <th className="py-2 pr-4 text-right font-bold">View rate</th>
                  <th className="py-2 text-right font-bold">Contacts</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {[...byDay].reverse().map((d) => (
                  <tr key={d.day} className="border-line border-t">
                    <td className="py-1.5 pr-4">{longDay(d.day)}</td>
                    <td className="py-1.5 pr-4 text-right">
                      {d.t.impressions.toLocaleString("en-US")}
                    </td>
                    <td className="py-1.5 pr-4 text-right">{d.t.views.toLocaleString("en-US")}</td>
                    <td className="py-1.5 pr-4 text-right">{fmt(rate(d.t), "rate")}</td>
                    <td className="py-1.5 text-right">{contacts(d.t).toLocaleString("en-US")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className="border-line bg-surface rounded-card shadow-card overflow-x-auto border p-5">
        <h3 className="text-ink-strong font-display mb-3 font-bold">
          By listing, last {range} days
        </h3>
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-ink-muted text-left text-xs uppercase">
            <tr>
              <th className="py-2 pr-4 font-bold">Listing</th>
              <th className="py-2 pr-4 text-right font-bold">Seen on town page</th>
              <th className="py-2 pr-4 text-right font-bold">Views</th>
              <th className="py-2 pr-4 text-right font-bold">View rate</th>
              <th className="py-2 pr-4 text-right font-bold">Calls</th>
              <th className="py-2 pr-4 text-right font-bold">Texts</th>
              <th className="py-2 text-right font-bold">Emails</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {byListing.map(({ listing: l, t }) => (
              <tr key={l.ListingKey} className="border-line border-t">
                <td className="py-2 pr-4">
                  <span className="text-ink-strong font-bold">{l.UnparsedAddress}</span>
                  {l.review !== "approved" ? (
                    <span className="text-ink-muted block text-xs">
                      Not live yet: counting starts when it&rsquo;s approved
                    </span>
                  ) : null}
                </td>
                <td className="py-2 pr-4 text-right">{t.impressions.toLocaleString("en-US")}</td>
                <td className="py-2 pr-4 text-right">{t.views.toLocaleString("en-US")}</td>
                <td className="py-2 pr-4 text-right">{fmt(rate(t), "rate")}</td>
                <td className="py-2 pr-4 text-right">{t.calls.toLocaleString("en-US")}</td>
                <td className="py-2 pr-4 text-right">{t.texts.toLocaleString("en-US")}</td>
                <td className="py-2 text-right">{t.emails.toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="text-ink-muted text-sm">
        Counts update within a minute. Opening your own listing while signed in doesn&rsquo;t count,
        and Home Hub never records who a visitor is.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* One-series line chart with a crosshair tooltip.                     */

function niceMax(max: number, metric: Metric): number {
  if (metric === "rate") return max <= 0 ? 0.1 : Math.min(1, Math.ceil(max * 10) / 10);
  // Four gridline steps, each a whole step (1–10 × 10ⁿ), so labels stay whole numbers.
  const raw = Math.max(1, max / 4);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 3, 4, 5, 6, 8, 10].map((m) => m * mag).find((v) => v >= raw) ?? 10 * mag;
  return step * 4;
}

function LineChart({
  points,
  metric,
}: {
  points: { day: string; v: number | null }[];
  metric: Metric;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setWidth(Math.max(280, e.contentRect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = 240;
  const pad = { top: 16, right: 16, bottom: 28, left: 44 };
  const iw = width - pad.left - pad.right;
  const ih = H - pad.top - pad.bottom;
  const max = niceMax(Math.max(0, ...points.map((p) => p.v ?? 0)), metric);
  const x = (i: number) =>
    pad.left + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v: number) => pad.top + ih - (v / max) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);

  // Days with no rate (nothing seen) break the line instead of drawing zero.
  const segments: string[] = [];
  let cur = "";
  points.forEach((p, i) => {
    if (p.v === null) {
      if (cur) segments.push(cur);
      cur = "";
      return;
    }
    cur += `${cur ? "L" : "M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`;
  });
  if (cur) segments.push(cur);

  const area =
    metric !== "rate" && points.length > 1
      ? `M${x(0)},${y(0)}` +
        points.map((p, i) => `L${x(i).toFixed(1)},${y(p.v ?? 0).toFixed(1)}`).join("") +
        `L${x(points.length - 1)},${y(0)}Z`
      : null;

  const labelEvery = Math.ceil(points.length / Math.max(2, Math.floor(iw / 80)));
  const empty = points.every((p) => !p.v);

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - box.left) / box.width;
    setHover(Math.round(rel * (points.length - 1)));
  };

  const h = hover !== null ? points[hover] : null;

  return (
    <div ref={wrap} className="relative mt-4">
      <svg
        width={width}
        height={H}
        role="img"
        aria-label={`Line chart of ${metric} per day`}
        className="block max-w-full overflow-visible"
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--color-line)"
              strokeWidth={1}
            />
            <text
              x={pad.left - 8}
              y={y(t)}
              dy="0.32em"
              textAnchor="end"
              className="fill-ink-muted text-[11px] tabular-nums"
            >
              {fmt(t, metric)}
            </text>
          </g>
        ))}
        {points.map((p, i) =>
          (i % labelEvery === 0 && points.length - 1 - i >= labelEvery / 2) ||
          i === points.length - 1 ? (
            <text
              key={p.day}
              x={x(i)}
              y={H - 8}
              textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}
              className="fill-ink-muted text-[11px]"
            >
              {shortDay(p.day)}
            </text>
          ) : null,
        )}
        {area ? <path d={area} fill="var(--color-accent-soft)" opacity={0.7} /> : null}
        {segments.map((d) => (
          <path
            key={d}
            d={d}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {h && hover !== null ? (
          <g pointerEvents="none">
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={pad.top}
              y2={pad.top + ih}
              stroke="var(--color-ink-muted)"
              strokeWidth={1}
            />
            {h.v !== null ? (
              <circle
                cx={x(hover)}
                cy={y(h.v)}
                r={5}
                fill="var(--color-accent)"
                stroke="var(--color-surface)"
                strokeWidth={2}
              />
            ) : null}
          </g>
        ) : null}
        <rect
          x={pad.left}
          y={pad.top}
          width={iw}
          height={ih}
          fill="transparent"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      {h && hover !== null ? (
        <div
          className="border-line bg-surface shadow-card pointer-events-none absolute top-2 rounded-lg border px-3 py-2 text-sm whitespace-nowrap"
          style={{
            left: Math.min(Math.max(x(hover) - 70, 0), width - 150),
          }}
        >
          <span className="text-ink-muted block text-xs">{longDay(h.day)}</span>
          <span className="text-ink-strong font-bold tabular-nums">{fmt(h.v, metric)}</span>
        </div>
      ) : null}
      {empty ? (
        <p className="text-ink-muted pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm">
          Nothing yet in this range. Numbers appear as people find your listings.
        </p>
      ) : null}
    </div>
  );
}
