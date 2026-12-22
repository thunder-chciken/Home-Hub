"use client";

import { BadgeCheck, ExternalLink } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ListingStats } from "@/components/agents/listing-stats";
import { Avatar, Notice, PhotoImage } from "@/components/agents/shared";
import { Badge } from "@/components/ui/badge";
import { money } from "@/lib/agent-proto/rules";
import {
  toAgent,
  toListing,
  type AgentRow,
  type DailyStat,
  type ListingRow,
} from "@/lib/agent-proto/store";
import type { Agent, Listing } from "@/lib/agent-proto/types";
import { cn } from "@/lib/utils";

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
      .catch(() => setError(true));
  }, []);

  const totals = useMemo(() => {
    const map = new Map<string, { views: number; contacts: number }>();
    if (!data) return map;
    const since = data.since28;
    const owner = new Map(data.listings.map((l) => [l.ListingKey, l.agentId]));
    for (const s of data.stats) {
      if (s.day < since) continue;
      const a = owner.get(s.listingId);
      if (!a) continue;
      const cur = map.get(a) ?? { views: 0, contacts: 0 };
      cur.views += s.views;
      cur.contacts += s.calls + s.texts + s.emails;
      map.set(a, cur);
    }
    return map;
  }, [data]);

  if (error) return <Notice tone="warning">Couldn&rsquo;t load the sample agents.</Notice>;
  if (!data) return <p className="text-ink-muted py-16 text-center">Loading the sample agents…</p>;
  if (data.agents.length === 0) return <Notice>No sample agents yet.</Notice>;

  const agent = data.agents.find((a) => a.id === picked) ?? data.agents[0]!;
  const mine = data.listings.filter((l) => l.agentId === agent.id);
  const mineIds = new Set(mine.map((l) => l.ListingKey));
  const myStats = data.stats.filter((s) => mineIds.has(s.listingId));

  return (
    <div className="space-y-8">
      <Notice>
        Sample accounts with made-up numbers, so you can see what an agent sees. Sign-in is skipped
        here and nothing can be changed.
      </Notice>

      {/* pick an agent */}
      <div
        role="group"
        aria-label="Sample agents"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
        {data.agents.map((a) => {
          const t = totals.get(a.id) ?? { views: 0, contacts: 0 };
          const on = a.id === agent.id;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => setPicked(a.id)}
              aria-pressed={on}
              className={cn(
                "rounded-card flex flex-col items-start gap-3 border p-4 text-left transition-colors",
                on
                  ? "border-accent bg-accent-soft ring-accent ring-1"
                  : "border-line bg-surface hover:border-line-strong",
              )}
            >
              <Avatar url={a.headshotUrl} name={a.fullName} className="size-11" />
              <span>
                <span className="text-ink-strong block font-bold">{a.fullName}</span>
                <span className="text-ink-muted block text-xs">{a.brokerage}</span>
              </span>
              <span className="text-ink-muted text-xs tabular-nums">
                {t.views.toLocaleString("en-US")} views · {t.contacts} contacts
                <span className="block">last 28 days</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* the agent's panel header, as they'd see it */}
      <div className="border-line bg-surface rounded-card shadow-card flex flex-wrap items-center gap-4 border p-4">
        <Avatar url={agent.headshotUrl} name={agent.fullName} className="size-14 text-lg" />
        <div className="min-w-0 flex-1">
          <p className="text-ink-strong font-display text-lg font-bold">{agent.fullName}</p>
          <p className="text-ink-muted text-sm">
            {agent.brokerage} · OK license {agent.licenseNumber}
          </p>
        </div>
        <Badge tone="success">
          <BadgeCheck aria-hidden="true" className="size-3.5" /> License checked
        </Badge>
      </div>

      <ListingStats key={agent.id} listings={mine} preloaded={myStats} />

      <section>
        <h3 className="text-ink-strong font-display mb-3 font-bold">
          {agent.fullName.split(" ")[0]}&rsquo;s listings
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {mine.map((l) => (
            <a
              key={l.ListingKey}
              href={`/agents/listing?id=${l.ListingKey}`}
              className="border-line bg-surface rounded-card shadow-card hover:border-line-strong flex gap-4 overflow-hidden border"
            >
              {l.photos[0] ? (
                <PhotoImage
                  photo={l.photos[0]}
                  alt={l.UnparsedAddress}
                  className="h-28 w-36 shrink-0 object-cover"
                />
              ) : null}
              <span className="flex min-w-0 flex-col justify-center py-3 pr-4">
                <span className="text-ink-strong font-display text-lg font-bold">
                  {money(l.ListPrice)}
                </span>
                <span className="text-ink-strong truncate text-sm font-bold">
                  {l.UnparsedAddress}
                </span>
                <span className="text-ink-muted text-xs">
                  {l.BedroomsTotal} beds · {l.BathroomsTotalInteger} baths ·{" "}
                  {l.LivingArea.toLocaleString("en-US")} sqft · {l.StandardStatus}
                </span>
                <span className="text-accent-text mt-1 inline-flex items-center gap-1 text-xs font-bold">
                  Open listing <ExternalLink aria-hidden="true" className="size-3" />
                </span>
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
