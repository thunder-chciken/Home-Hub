"use client";

import { BadgeCheck } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";

import { ListingStats } from "@/components/agents/listing-stats";
import {
  toAgent,
  toListing,
  type AgentRow,
  type DailyStat,
  type ListingRow,
} from "@/lib/agent-proto/store";
import type { Agent, Listing } from "@/lib/agent-proto/types";

type StatRow = {
  listing_id: string;
  day: string;
  impressions: number;
  views: number;
  calls: number;
  texts: number;
  emails: number;
};

type Data = { agents: Agent[]; listings: Listing[]; stats: DailyStat[]; since28: string };

const SPRING = { type: "spring", bounce: 0, duration: 0.45 } as const;

/** YYYY-MM-DD in Home Hub's time zone, `n` days before today (matches the stats rows). */
function chicagoDaysAgo(n: number): string {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return new Date(Date.parse(`${today}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** Contacts-style monogram: soft gray gradient, white initials. */
function Monogram({ name, size }: { name: string; size: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-full font-semibold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        background: "linear-gradient(180deg, #a8adb8 0%, #858a96 100%)",
      }}
    >
      {initials(name)}
    </span>
  );
}

/**
 * Click-through sample of the agent stats dashboard, no sign-in. Read-only:
 * the data comes from /api/agent-demo, which only serves the fictional
 * @demo.homehub.test agents.
 */
export function AgentDemo() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    let tries = 0;
    const load = () =>
      fetch("/api/agent-demo", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((j: { agents: AgentRow[]; listings: ListingRow[]; stats: StatRow[] }) => {
          const agents = j.agents.map(toAgent);
          setData({
            since28: chicagoDaysAgo(27),
            agents,
            listings: j.listings.map(toListing),
            stats: j.stats.map((r) => ({
              listingId: r.listing_id,
              day: r.day,
              impressions: r.impressions,
              views: r.views,
              calls: r.calls,
              texts: r.texts,
              emails: r.emails,
            })),
          });
          setPicked((p) => p ?? agents[0]?.id ?? null);
        })
        .catch(() => {
          if (++tries < 3) window.setTimeout(load, 800 * tries);
          else setError(true);
        });
    void load();
  }, []);

  const totals = useMemo(() => {
    const map = new Map<string, number>();
    if (!data) return map;
    const owner = new Map(data.listings.map((l) => [l.ListingKey, l.agentId]));
    for (const s of data.stats) {
      if (s.day < data.since28) continue;
      const a = owner.get(s.listingId);
      if (a) map.set(a, (map.get(a) ?? 0) + s.views);
    }
    return map;
  }, [data]);

  const shell = (children: React.ReactNode) => (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <div className="hh-apple rounded-[32px] bg-[var(--ios-bg)] p-4 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.04)] sm:p-8">
        {children}
      </div>
    </MotionConfig>
  );

  if (error) return shell(<p className="py-16 text-center">Couldn’t load the sample agents.</p>);
  if (!data)
    return shell(
      <p className="py-16 text-center text-[15px] text-[var(--ios-secondary)]">Loading…</p>,
    );
  if (data.agents.length === 0) return shell(<p className="py-16 text-center">No samples yet.</p>);

  const agent = data.agents.find((a) => a.id === picked) ?? data.agents[0]!;
  const mine = data.listings.filter((l) => l.agentId === agent.id);
  const mineIds = new Set(mine.map((l) => l.ListingKey));
  const myStats = data.stats.filter((s) => mineIds.has(s.listingId));

  return shell(
    <div className="space-y-7">
      <p className="mx-auto max-w-xl text-center text-[13px] text-[var(--ios-secondary)]">
        Sample accounts with made-up numbers. Sign-in is skipped here and nothing can be changed.
      </p>

      {/* people row, like the iOS share sheet */}
      <div
        role="radiogroup"
        aria-label="Sample agents"
        className="-mx-2 flex snap-x gap-2 overflow-x-auto px-2 pb-1 sm:justify-center"
      >
        {data.agents.map((a) => {
          const on = a.id === agent.id;
          return (
            <motion.button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPicked(a.id)}
              whileTap={{ scale: 0.94 }}
              transition={{ type: "spring", bounce: 0, duration: 0.25 }}
              className="flex w-[104px] shrink-0 snap-start flex-col items-center gap-2 rounded-2xl px-1 py-2 outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
            >
              <span className="relative grid place-items-center p-[4px]">
                {on ? (
                  <motion.span
                    layoutId="hh-agent-ring"
                    className="absolute inset-0 rounded-full"
                    style={{ boxShadow: "inset 0 0 0 2.5px #0449f0" }}
                  />
                ) : null}
                <Monogram name={a.fullName} size={60} />
              </span>
              <span className="text-center text-[13px] leading-tight font-semibold text-[var(--ios-label)]">
                {a.fullName}
              </span>
              <span className="-mt-1 text-[12px] text-[var(--ios-secondary)] tabular-nums">
                {(totals.get(a.id) ?? 0).toLocaleString("en-US")} views
              </span>
            </motion.button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={agent.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ type: "spring", bounce: 0, duration: 0.35 }}
          className="space-y-6"
        >
          {/* large title, like an iOS app */}
          <header className="flex items-start gap-4 px-1">
            <Monogram name={agent.fullName} size={56} />
            <div className="min-w-0 flex-1">
              <h2 className="text-[28px] leading-[1.1] font-bold tracking-[-0.025em] text-[var(--ios-label)] sm:text-[34px]">
                {agent.fullName}
              </h2>
              <p className="mt-0.5 text-[15px] text-[var(--ios-secondary)]">
                {agent.brokerage} · OK license {agent.licenseNumber}
              </p>
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[13px] font-semibold text-[#248a3d] shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
                <BadgeCheck aria-hidden="true" className="size-4" /> License Checked
              </span>
            </div>
          </header>

          <ListingStats listings={mine} preloaded={myStats} surface={false} />
        </motion.div>
      </AnimatePresence>
    </div>,
  );
}
