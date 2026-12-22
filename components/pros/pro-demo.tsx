"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useState } from "react";

import { ListingStats } from "@/components/agents/listing-stats";
import {
  CardPreview,
  Group,
  Monogram,
  PlanCapsule,
  ReviewCapsule,
  Segmented,
  townName,
} from "@/components/pros/ui";
import type { DailyStat } from "@/lib/agent-proto/store";
import { PLAN_NAMES, type ProBusiness } from "@/lib/pros/types";
import { cn } from "@/lib/utils";

type Tab = "stats" | "card";
const SPRING = { type: "spring", bounce: 0, duration: 0.45 } as const;

/** Read-only business panels for made-up businesses: no sign-in, nothing saved. */
export function ProDemo({ items }: { items: { business: ProBusiness; stats: DailyStat[] }[] }) {
  const [slug, setSlug] = useState(items[0]?.business.slug ?? "");
  const [tab, setTab] = useState<Tab>("stats");
  const current = items.find((i) => i.business.slug === slug) ?? items[0];
  if (!current) return null;
  const b = current.business;

  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <div className="hh-apple space-y-6 rounded-[32px] bg-[var(--ios-bg)] p-4 sm:p-8">
        <p className="text-center text-[15px] text-[var(--ios-secondary)]">
          Sample businesses with made-up numbers. Sign-in is skipped here and nothing can be
          changed.
        </p>

        {/* people row, like a share sheet */}
        <div
          role="radiogroup"
          aria-label="Sample businesses"
          className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:justify-center"
        >
          {items.map(({ business: x, stats }) => {
            const on = x.slug === b.slug;
            const opens28 = stats.slice(-28).reduce((s, d) => s + d.views, 0);
            return (
              <motion.button
                key={x.slug}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setSlug(x.slug)}
                whileTap={{ scale: 0.94 }}
                className="flex w-[112px] shrink-0 snap-start flex-col items-center gap-1.5 rounded-2xl py-2 outline-none focus-visible:ring-2 focus-visible:ring-[#007aff]"
              >
                <span className="relative grid place-items-center p-[4px]">
                  {on ? (
                    <motion.span
                      layoutId="hh-pro-ring"
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full ring-[2.5px] ring-[#007aff]"
                    />
                  ) : null}
                  <Monogram name={x.name} size={60} />
                </span>
                <span className="text-center text-[13px] leading-tight font-semibold text-[var(--ios-label)]">
                  {x.name}
                </span>
                <span className="-mt-1 text-[12px] text-[var(--ios-secondary)] tabular-nums">
                  {opens28.toLocaleString("en-US")} opens
                </span>
              </motion.button>
            );
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={b.slug}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <header className="flex items-start gap-4 px-1">
              <Monogram name={b.name} size={56} />
              <div className="min-w-0 flex-1">
                <h2 className="text-[28px] leading-[1.1] font-bold tracking-[-0.025em] text-[var(--ios-label)] sm:text-[34px]">
                  {b.name}
                </h2>
                <p className="mt-0.5 text-[15px] text-[var(--ios-secondary)]">
                  {b.trade} · {b.towns.map(townName).join(", ")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <ReviewCapsule review={b.review} />
                  <PlanCapsule plan={b.plan} />
                </div>
              </div>
            </header>

            <Segmented
              id="pro-demo-tabs"
              label="Panel"
              value={tab}
              onChange={setTab}
              options={[
                { value: "stats", label: "Stats" },
                { value: "card", label: "Card & Profile" },
              ]}
            />

            {tab === "stats" ? (
              <ListingStats listings={[]} business preloaded={current.stats} surface={false} />
            ) : (
              <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
                <div>
                  <h3 className="mb-2 px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
                    On the Broken Arrow page
                  </h3>
                  <CardPreview
                    name={b.name}
                    trade={b.trade}
                    description={b.description}
                    phone={b.phone}
                    website={b.website}
                    adUrl={b.adUrl}
                    plan={b.plan}
                    licensed={Boolean(b.licenseNumber)}
                    insured={b.insured}
                  />
                </div>
                <Group title="Profile">
                  {[
                    ["Plan", PLAN_NAMES[b.plan]],
                    ["Phone", b.phone],
                    ["Services", b.services.join(", ")],
                    ["Towns", b.towns.map(townName).join(", ")],
                    ["License", b.licenseNumber || "Not needed for this trade"],
                    ["Insured", b.insured ? "Yes" : "No"],
                  ].map(([k, v], i) => (
                    <div key={k} className="relative flex gap-4 px-4 py-3">
                      {i > 0 ? (
                        <span
                          aria-hidden="true"
                          className="absolute top-0 right-0 left-4 h-px bg-[var(--ios-sep)]"
                        />
                      ) : null}
                      <span className="w-24 shrink-0 text-[15px] font-medium text-[var(--ios-label)]">
                        {k}
                      </span>
                      <span
                        className={cn("min-w-0 flex-1 text-[15px] text-[var(--ios-secondary)]")}
                      >
                        {v}
                      </span>
                    </div>
                  ))}
                </Group>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
