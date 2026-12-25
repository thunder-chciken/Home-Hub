"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  Eye,
  LayoutGrid,
  MessageCircle,
  Percent,
  SquareArrowOutUpRight,
} from "lucide-react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
} from "motion/react";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";

import { PhotoImage } from "@/components/agents/shared";
import { listingStats, type DailyStat } from "@/lib/agent-proto/store";
import type { Listing } from "@/lib/agent-proto/types";
import { cn } from "@/lib/utils";

/**
 * "Search Console for your listings", styled like an Apple app: how often
 * each listing was shown on a town page, opened, and contacted. Counts come
 * from agent_listing_daily (one row per listing per day, no visitor data)
 * and only accrue while a listing is approved.
 *
 * Motion follows Apple's defaults: critically damped springs (no overshoot),
 * press feedback on pointer-down, numbers that roll to their new value, and
 * everything falls back to plain cross-fades under prefers-reduced-motion.
 */

type Metric = "impressions" | "views" | "rate" | "contacts";

const RANGES = [
  { days: 7, label: "7 Days" },
  { days: 28, label: "28 Days" },
  { days: 90, label: "90 Days" },
] as const;
type Range = (typeof RANGES)[number]["days"];

/** Apple system tints. Color marks identity (icon chip, line); text stays in label grays. */
const METRICS: {
  key: Metric;
  label: string;
  hint: string;
  icon: typeof Eye;
  tint: string;
}[] = [
  {
    key: "impressions",
    label: "Seen on Town Page",
    hint: "Times your listing card scrolled into view",
    icon: LayoutGrid,
    tint: "#0449f0",
  },
  {
    key: "views",
    label: "Listing Views",
    hint: "Times someone opened the listing",
    icon: Eye,
    tint: "#34c759",
  },
  {
    key: "rate",
    label: "View Rate",
    hint: "Views ÷ times seen on a town page",
    icon: Percent,
    tint: "#ff9500",
  },
  {
    key: "contacts",
    label: "Contacts",
    hint: "Taps on Call, Text or Email",
    icon: MessageCircle,
    tint: "#af52de",
  },
];

/** Same four tiles for a home service business (advertiser_events). */
const BIZ_METRICS: typeof METRICS = [
  { ...METRICS[0]!, hint: "Times your card scrolled into view on a town page" },
  { ...METRICS[1]!, label: "Profile Opens", hint: "Times someone opened your profile" },
  { ...METRICS[2]!, label: "Open Rate", hint: "Profile opens ÷ times seen on a town page" },
  { ...METRICS[3]!, hint: "Taps on Call, Text or Website" },
];

const SPRING = { type: "spring", bounce: 0, duration: 0.45 } as const;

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
  return Math.round(v).toLocaleString("en-US");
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

/** `count` days ending `endOffset` days before today. */
function dayList(count: number, endOffset = 0): string[] {
  const [y = 1970, m = 1, d = 1] = todayChicago().split("-").map(Number);
  const end = Date.UTC(y, m - 1, d) - endOffset * 86_400_000;
  return Array.from({ length: count }, (_, i) =>
    new Date(end - (count - 1 - i) * 86_400_000).toISOString().slice(0, 10),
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

function sum(rows: DailyStat[], from: string, to: string, only: string): Totals {
  let t = ZERO;
  for (const r of rows) {
    if (r.day < from || r.day > to) continue;
    if (only !== "all" && r.listingId !== only) continue;
    t = add(t, r);
  }
  return t;
}

/* ------------------------------------------------------------------ */

export function ListingStats({
  listings,
  preloaded,
  surface = true,
  business = false,
  load,
}: {
  listings: Listing[];
  /** A home service business instead of listings: no listing picker or list. */
  business?: boolean;
  /** Loads the rows instead of agent_listing_daily. Must be a stable function. */
  load?: (fromDay: string) => Promise<DailyStat[]>;
  /** Rows already loaded (the demo page); skips the database read. */
  preloaded?: DailyStat[];
  /** Draw the gray app background. Off when the parent already provides it. */
  surface?: boolean;
}) {
  const [range, setRange] = useState<Range>(28);
  const [only, setOnly] = useState<string>("all");
  const [metric, setMetric] = useState<Metric>("views");
  const [rows, setRows] = useState<DailyStat[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const days = useMemo(() => dayList(range), [range]);
  // The period before, for the "vs. previous" comparison.
  const prevDays = useMemo(() => dayList(range, range), [range]);
  const ids = useMemo(() => listings.map((l) => l.ListingKey), [listings]);

  useEffect(() => {
    if (preloaded) return;
    let live = true;
    const from = dayList(180)[0] ?? todayChicago();
    (load ? load(from) : listingStats(ids, from))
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
  }, [ids, preloaded, load]);

  const all = preloaded ?? rows;
  const first = days[0] ?? "";
  const last = days[days.length - 1] ?? "";

  const byDay = useMemo(() => {
    const map = new Map<string, Totals>(days.map((d) => [d, ZERO]));
    for (const r of all ?? []) {
      if (only !== "all" && r.listingId !== only) continue;
      const cur = map.get(r.day);
      if (cur) map.set(r.day, add(cur, r));
    }
    return days.map((d) => ({ day: d, t: map.get(d) ?? ZERO }));
  }, [all, only, days]);

  const total = useMemo(() => byDay.reduce((acc, d) => add(acc, d.t), ZERO), [byDay]);

  const previous = useMemo(() => {
    if (!all) return null;
    const from = prevDays[0] ?? "";
    // No comparison when the earlier period predates every listing's data.
    const earliest = all.reduce((min, r) => (r.day < min ? r.day : min), "9999");
    if (earliest > from) return null;
    return sum(all, from, prevDays[prevDays.length - 1] ?? "", only);
  }, [all, prevDays, only]);

  const byListing = useMemo(
    () =>
      listings.map((l) => ({
        listing: l,
        t: sum(all ?? [], first, last, l.ListingKey),
      })),
    [all, listings, first, last],
  );

  const wrap = (children: ReactNode) => (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <div
        ref={top}
        className={cn("hh-apple", surface && "rounded-[28px] bg-[var(--ios-bg)] p-4 sm:p-7")}
      >
        {children}
      </div>
    </MotionConfig>
  );

  if (!business && listings.length === 0) {
    return wrap(
      <p className="py-10 text-center text-[15px] text-[var(--ios-secondary)]">
        Your stats start once you post a listing and Home Hub approves it.
      </p>,
    );
  }

  const metrics = business ? BIZ_METRICS : METRICS;
  const current = metrics.find((m) => m.key === metric)!;
  const onlyListing = listings.find((l) => l.ListingKey === only);

  return wrap(
    <div className="space-y-5">
      {/* toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Date range"
          value={range}
          onChange={setRange}
          options={RANGES.map((r) => ({ value: r.days, label: r.label }))}
        />
        {business ? null : (
          <label className="relative">
            <span className="sr-only">Listing</span>
            <select
              value={only}
              onChange={(e) => setOnly(e.target.value)}
              className="h-9 cursor-pointer appearance-none rounded-full bg-white pr-9 pl-4 text-[14px] font-medium text-[var(--ios-label)] shadow-[0_1px_2px_rgba(0,0,0,0.06),0_0_0_0.5px_rgba(0,0,0,0.08)] outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
            >
              <option value="all">All Listings ({listings.length})</option>
              {listings.map((l) => (
                <option key={l.ListingKey} value={l.ListingKey}>
                  {l.UnparsedAddress}
                </option>
              ))}
            </select>
            <ChevronRight
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 rotate-90 text-[var(--ios-secondary)]"
            />
          </label>
        )}
      </div>

      {error ? (
        <p className="rounded-2xl bg-white p-4 text-[15px] text-[#c4271d]">{error}</p>
      ) : null}

      {/* metric tiles double as the chart's metric picker */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map((m) => {
          const on = metric === m.key;
          const Icon = m.icon;
          const now = value(total, m.key);
          const before = previous ? value(previous, m.key) : null;
          return (
            <motion.button
              key={m.key}
              type="button"
              onClick={() => setMetric(m.key)}
              aria-pressed={on}
              title={m.hint}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", bounce: 0, duration: 0.25 }}
              className="relative rounded-[22px] bg-white p-4 text-left shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.04)] outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
            >
              {on ? (
                <motion.span
                  layoutId="hh-metric-ring"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[22px]"
                  style={{ boxShadow: `inset 0 0 0 2px ${m.tint}` }}
                />
              ) : null}
              <span className="flex items-center gap-2">
                <span
                  className="grid size-7 place-items-center rounded-full text-white"
                  style={{ background: m.tint }}
                >
                  <Icon aria-hidden="true" className="size-4" strokeWidth={2.4} />
                </span>
                <span className="text-[13px] font-semibold text-[var(--ios-secondary)]">
                  {m.label}
                </span>
              </span>
              <span className="mt-3 block text-[34px] leading-none font-bold tracking-[-0.03em] text-[var(--ios-label)] tabular-nums">
                {all ? <RollingNumber value={now} metric={m.key} /> : "–"}
              </span>
              <span className="mt-2 block min-h-[18px] text-[12px] text-[var(--ios-secondary)]">
                {m.key === "contacts" ? (
                  `${plural(total.calls, "call")} · ${plural(total.texts, "text")} · ${business ? plural(total.emails, "website tap") : plural(total.emails, "email")}`
                ) : (
                  <Delta now={now} before={before} range={range} hint={m.hint} />
                )}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* chart */}
      <section className="rounded-[22px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.04)] sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
              {metric === "rate" ? "Average" : "Total"}
            </p>
            <p className="text-[28px] leading-tight font-bold tracking-[-0.02em] text-[var(--ios-label)] tabular-nums">
              <RollingNumber value={value(total, metric)} metric={metric} />
              <span className="ml-2 text-[17px] font-semibold tracking-normal text-[var(--ios-secondary)]">
                {current.label.toLowerCase()}
              </span>
            </p>
            <p className="text-[15px] text-[var(--ios-secondary)]">
              {shortDay(first)} – {shortDay(last)}
              {onlyListing ? ` · ${onlyListing.UnparsedAddress}` : ""}
            </p>
          </div>
        </div>
        <LineChart
          key={`${metric}-${range}-${only}`}
          points={byDay.map((d) => ({ day: d.day, v: value(d.t, metric) }))}
          metric={metric}
          tint={current.tint}
        />
        <ShowAllData byDay={byDay} business={business} />
      </section>

      {business ? (
        <p className="px-4 text-[13px] text-[var(--ios-secondary)]">
          Counts update within a minute and start once Home Hub approves your business. Home Hub
          never records who a visitor is.
        </p>
      ) : (
        <section>
          <h3 className="mb-2 px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
            By Listing · Last {range} Days
          </h3>
          <ul className="overflow-hidden rounded-[22px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.04)]">
            {byListing.map(({ listing: l, t }, i) => {
              const on = only === l.ListingKey;
              return (
                <li key={l.ListingKey} className="relative">
                  {i > 0 ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 right-0 left-[88px] h-px bg-[var(--ios-sep)]"
                    />
                  ) : null}
                  <div className="flex items-center">
                    <motion.button
                      type="button"
                      onClick={() => {
                        setOnly(on ? "all" : l.ListingKey);
                        top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      aria-pressed={on}
                      whileTap={{ backgroundColor: "rgba(0,0,0,0.05)" }}
                      className="flex min-w-0 flex-1 items-center gap-3 py-3 pr-2 pl-4 text-left outline-none focus-visible:bg-black/5"
                    >
                      {l.photos[0] ? (
                        <PhotoImage
                          photo={l.photos[0]}
                          alt=""
                          className="size-14 shrink-0 rounded-xl object-cover"
                        />
                      ) : (
                        <span className="size-14 shrink-0 rounded-xl bg-[var(--ios-bg)]" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[17px] font-semibold text-[var(--ios-label)]">
                          {l.UnparsedAddress}
                        </span>
                        <span className="block truncate text-[14px] text-[var(--ios-secondary)] tabular-nums">
                          {l.review !== "approved"
                            ? "Not live yet — counting starts when it’s approved"
                            : `${t.impressions.toLocaleString("en-US")} seen · ${t.views.toLocaleString("en-US")} views · ${fmt(rate(t), "rate")}`}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="block text-[17px] font-semibold text-[var(--ios-label)] tabular-nums">
                          {contacts(t)}
                        </span>
                        <span className="block text-[12px] text-[var(--ios-secondary)]">
                          contacts
                        </span>
                      </span>
                      {on ? (
                        <span className="ml-1 rounded-full bg-[#0449f0] px-2 py-0.5 text-[11px] font-semibold text-white">
                          Showing
                        </span>
                      ) : null}
                    </motion.button>
                    <a
                      href={`/agents/listing?id=${l.ListingKey}`}
                      aria-label={`Open ${l.UnparsedAddress}`}
                      className="grid size-12 shrink-0 place-items-center text-[#0449f0] outline-none focus-visible:bg-black/5"
                    >
                      <SquareArrowOutUpRight aria-hidden="true" className="size-[18px]" />
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 px-4 text-[13px] text-[var(--ios-secondary)]">
            Tap a listing to chart it on its own. Counts update within a minute. Opening your own
            listing while signed in doesn’t count, and Home Hub never records who a visitor is.
          </p>
        </section>
      )}
    </div>,
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */

/** iOS segmented control: the white thumb slides between options on a spring. */
function Segmented<T extends number>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="relative flex h-9 rounded-[10px] bg-[rgba(118,118,128,0.12)] p-[2px]"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className="relative min-w-[84px] rounded-[8px] px-3 text-[14px] font-semibold text-[var(--ios-label)] outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
          >
            {on ? (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-[8px] bg-white shadow-[0_3px_8px_rgba(0,0,0,0.12),0_3px_1px_rgba(0,0,0,0.04)]"
                transition={{ type: "spring", bounce: 0, duration: 0.35 }}
              />
            ) : null}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** A number that rolls to its new value (critically damped), like Apple's stats apps. */
function RollingNumber({ value: v, metric }: { value: number | null; metric: Metric }) {
  const reduce = useReducedMotion();
  // Starts at zero so the figures count up when the dashboard opens.
  const spring = useSpring(0, { bounce: 0, duration: 0.8 });
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (reduce) spring.jump(v ?? 0);
    else spring.set(v ?? 0);
  }, [v, reduce, spring]);

  useMotionValueEvent(spring, "change", (n) => setShown(n));

  if (v === null) return <>—</>;
  return <>{fmt(shown, metric)}</>;
}

function Delta({
  now,
  before,
  range,
  hint,
}: {
  now: number | null;
  before: number | null;
  range: number;
  hint: string;
}) {
  if (now === null || before === null || before === 0) {
    return <span>{hint}</span>;
  }
  const change = (now - before) / before;
  const up = change >= 0;
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-1">
      <Arrow
        aria-hidden="true"
        className="size-3.5"
        strokeWidth={2.6}
        style={{ color: up ? "#248a3d" : "#c4271d" }}
      />
      <span>
        {up ? "Up" : "Down"} {Math.abs(change * 100).toFixed(0)}% vs. previous {range} days
      </span>
    </span>
  );
}

function ShowAllData({
  byDay,
  business = false,
}: {
  byDay: { day: string; t: Totals }[];
  business?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2 border-t border-[var(--ios-sep)]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between py-3 text-[17px] text-[var(--ios-label)] outline-none focus-visible:bg-black/5"
      >
        Show All Data
        <motion.span animate={{ rotate: open ? 90 : 0 }}>
          <ChevronRight aria-hidden="true" className="size-5 text-[var(--ios-tertiary)]" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="max-h-80 overflow-auto">
              <table className="w-full text-[15px] tabular-nums">
                <thead className="sticky top-0 bg-white text-left text-[12px] text-[var(--ios-secondary)] uppercase">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">Day</th>
                    <th className="py-2 pr-4 text-right font-semibold">Seen</th>
                    <th className="py-2 pr-4 text-right font-semibold">
                      {business ? "Opens" : "Views"}
                    </th>
                    <th className="py-2 pr-4 text-right font-semibold">Rate</th>
                    <th className="py-2 text-right font-semibold">Contacts</th>
                  </tr>
                </thead>
                <tbody>
                  {[...byDay].reverse().map((d) => (
                    <tr key={d.day} className="border-t border-[var(--ios-sep)]">
                      <td className="py-2 pr-4 text-[var(--ios-label)]">{longDay(d.day)}</td>
                      <td className="py-2 pr-4 text-right">
                        {d.t.impressions.toLocaleString("en-US")}
                      </td>
                      <td className="py-2 pr-4 text-right">{d.t.views.toLocaleString("en-US")}</td>
                      <td className="py-2 pr-4 text-right">{fmt(rate(d.t), "rate")}</td>
                      <td className="py-2 text-right">{contacts(d.t)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Line chart: smooth monotone curve, gradient fill, draws itself in,  */
/* crosshair + floating value pill that glides on a spring.            */

function niceMax(max: number, metric: Metric): number {
  if (metric === "rate") return max <= 0 ? 0.1 : Math.min(1, Math.ceil(max * 10) / 10);
  // Four gridline steps, each a whole step (1–10 × 10ⁿ), so labels stay whole numbers.
  const raw = Math.max(1, max / 4);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 3, 4, 5, 6, 8, 10].map((m) => m * mag).find((v) => v >= raw) ?? 10 * mag;
  return step * 4;
}

/** Monotone cubic (Fritsch–Carlson): smooth like Apple's charts, never overshoots the data. */
function smoothPath(pts: { x: number; y: number }[]): string {
  const n = pts.length;
  const [p0] = pts;
  if (!p0) return "";
  if (n === 1) return `M${p0.x},${p0.y}`;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    dx.push(b.x - a.x);
    slope.push((b.y - a.y) / (b.x - a.x));
  }
  const tan: number[] = [slope[0]!];
  for (let i = 1; i < n - 1; i++) {
    const s0 = slope[i - 1]!;
    const s1 = slope[i]!;
    tan.push(
      s0 * s1 <= 0
        ? 0
        : (3 * (dx[i - 1]! + dx[i]!)) /
            ((2 * dx[i]! + dx[i - 1]!) / s0 + (dx[i]! + 2 * dx[i - 1]!) / s1),
    );
  }
  tan.push(slope[n - 2]!);
  let d = `M${p0.x.toFixed(1)},${p0.y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const h = dx[i]! / 3;
    d += `C${(a.x + h).toFixed(1)},${(a.y + h * tan[i]!).toFixed(1)} ${(b.x - h).toFixed(1)},${(b.y - h * tan[i + 1]!).toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
  }
  return d;
}

function LineChart({
  points,
  metric,
  tint,
}: {
  points: { day: string; v: number | null }[];
  metric: Metric;
  tint: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const gradId = useId().replace(/:/g, "");
  const [width, setWidth] = useState(720);
  const [hover, setHover] = useState<number | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setWidth(Math.max(280, e.contentRect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = 250;
  const pad = { top: 44, right: 40, bottom: 28, left: 4 };
  const iw = width - pad.left - pad.right;
  const ih = H - pad.top - pad.bottom;
  const max = niceMax(Math.max(0, ...points.map((p) => p.v ?? 0)), metric);
  const x = (i: number) =>
    pad.left + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v: number) => pad.top + ih - (v / max) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);

  // Days with no rate (nothing seen) break the line instead of drawing zero.
  const runs: { x: number; y: number }[][] = [];
  let run: { x: number; y: number }[] = [];
  points.forEach((p, i) => {
    if (p.v === null) {
      if (run.length) runs.push(run);
      run = [];
      return;
    }
    run.push({ x: x(i), y: y(p.v) });
  });
  if (run.length) runs.push(run);

  const lines = runs.map(smoothPath);
  const areas = runs
    .filter((r) => r.length > 1)
    .map((r) => `${smoothPath(r)}L${r[r.length - 1]!.x},${y(0)}L${r[0]!.x},${y(0)}Z`);

  const labelEvery = Math.ceil(points.length / Math.max(2, Math.floor(iw / 80)));
  const empty = points.every((p) => !p.v);

  // The pill glides to the hovered day instead of jumping.
  const pillX = useSpring(0, { bounce: 0, duration: 0.25 });
  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const rel = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    const i = Math.round(rel * (points.length - 1));
    if (hover === null) pillX.jump(x(i));
    else pillX.set(x(i));
    setHover(i);
  };
  const [pillLeft, setPillLeft] = useState(0);
  useMotionValueEvent(pillX, "change", (v) => setPillLeft(v));

  const h = hover !== null ? points[hover] : null;
  const draw = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 } }
    : { initial: { pathLength: 0, opacity: 0 }, animate: { pathLength: 1, opacity: 1 } };

  return (
    <div ref={wrap} className="relative mt-2 select-none">
      <svg
        width={width}
        height={H}
        role="img"
        aria-label={`Line chart of ${metric} per day`}
        className="block max-w-full overflow-visible"
      >
        <defs>
          <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={tint} stopOpacity={0.28} />
            <stop offset="100%" stopColor={tint} stopOpacity={0} />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={y(t)}
              y2={y(t)}
              stroke="rgba(60,60,67,0.12)"
              strokeWidth={1}
            />
            <text
              x={width - pad.right + 8}
              y={y(t)}
              dy="0.32em"
              className="fill-[var(--ios-secondary)] text-[11px] tabular-nums"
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
              y={H - 6}
              textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}
              className="fill-[var(--ios-secondary)] text-[11px]"
            >
              {shortDay(p.day)}
            </text>
          ) : null,
        )}
        {metric !== "rate"
          ? areas.map((d) => (
              <motion.path
                key={d}
                d={d}
                fill={`url(#${gradId})`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, delay: reduce ? 0 : 0.25 }}
              />
            ))
          : null}
        {lines.map((d) => (
          <motion.path
            key={d}
            d={d}
            fill="none"
            stroke={tint}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            {...draw}
            transition={{ type: "spring", bounce: 0, duration: 0.9 }}
          />
        ))}
        {h && hover !== null ? (
          <g pointerEvents="none">
            <line
              x1={pillLeft}
              x2={pillLeft}
              y1={pad.top - 6}
              y2={pad.top + ih}
              stroke="rgba(60,60,67,0.3)"
              strokeWidth={1}
            />
            {h.v !== null ? (
              <circle cx={pillLeft} cy={y(h.v)} r={6} fill={tint} stroke="#fff" strokeWidth={2.5} />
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
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      <AnimatePresence>
        {h && hover !== null ? (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            transition={{ type: "spring", bounce: 0, duration: 0.2 }}
            className="pointer-events-none absolute top-0 rounded-[12px] bg-[rgba(242,242,247,0.85)] px-3 py-1.5 text-center whitespace-nowrap shadow-[0_2px_10px_rgba(0,0,0,0.08)] backdrop-blur-xl"
            style={{ left: Math.min(Math.max(pillLeft - 60, 0), width - 120), minWidth: 120 }}
          >
            <span className="block text-[17px] leading-tight font-bold text-[var(--ios-label)] tabular-nums">
              {fmt(h.v, metric)}
            </span>
            <span className="block text-[12px] text-[var(--ios-secondary)]">{longDay(h.day)}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {empty ? (
        <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[15px] text-[var(--ios-secondary)]">
          No data yet. Numbers appear as people find your listings.
        </p>
      ) : null}
    </div>
  );
}
