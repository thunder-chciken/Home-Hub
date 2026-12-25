"use client";

import { Check } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import type { ComponentType } from "react";

import { BasicArt, FeaturedArt, SpotlightArt } from "@/components/pricing/tier-art";
import type { Plan } from "@/lib/types";
import { cn } from "@/lib/utils";

import styles from "./pricing.module.css";

/**
 * The three plan cards, Apple-style: white 28px cards with a looping
 * illustration on top, one tint per tier, the popular card wrapped in a
 * slowly turning gradient ring. Cards rise in on a critically damped spring
 * and lift on hover.
 */

type Look = {
  tint: string; // icon chips + button
  ink: string; // tint as readable text on white
  badge?: string;
  cta: string;
  Art: ComponentType;
};

const LOOKS: Record<string, Look> = {
  free: { tint: "#0449f0", ink: "#0062cc", cta: "Start Free", Art: BasicArt },
  featured: {
    tint: "#34c759",
    ink: "#1f7a3d",
    badge: "Most Popular",
    cta: "Get Featured",
    Art: FeaturedArt,
  },
  spotlight: {
    tint: "#7d3cf0",
    ink: "#6a2fd6",
    badge: "Best Placement",
    cta: "Get Spotlight",
    Art: SpotlightArt,
  },
};

const SPRING = { type: "spring", bounce: 0, duration: 0.6 } as const;

export function PricingTiers({ plans, joinHref }: { plans: readonly Plan[]; joinHref: string }) {
  return (
    <MotionConfig reducedMotion="user">
      <ul className="grid items-stretch gap-6 lg:grid-cols-3">
        {plans.map((plan, i) => {
          const look = LOOKS[plan.slug] ?? LOOKS.free!;
          const popular = plan.slug === "featured";
          const best = plan.slug === "spotlight";
          const card = (
            <div className="flex h-full flex-col overflow-hidden rounded-[26px] bg-white">
              <div className="relative">
                <look.Art />
                {look.badge ? (
                  <span
                    className={cn(
                      "absolute top-3 right-3 rounded-full px-3 py-1 text-[12px] font-semibold shadow-[0_2px_8px_rgba(0,0,0,0.12)]",
                      best ? "bg-[#ffcc33] text-[#3d2600]" : "bg-white text-[var(--ios-label)]",
                    )}
                  >
                    {look.badge}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-1 flex-col p-6 sm:p-7">
                <h3 className="text-[22px] font-bold tracking-[-0.02em] text-[var(--ios-label)]">
                  {plan.name}
                </h3>
                <p className="mt-1 text-[15px] leading-snug text-[var(--ios-secondary)]">
                  {plan.summary}
                </p>

                <p className="mt-5 flex items-baseline gap-1.5">
                  <span className="text-[48px] leading-none font-bold tracking-[-0.04em] text-[var(--ios-label)] tabular-nums">
                    {plan.priceCents === 0 ? "Free" : `$${Math.round(plan.priceCents / 100)}`}
                  </span>
                  {plan.priceCents > 0 ? (
                    <span className="text-[17px] font-medium text-[var(--ios-secondary)]">
                      /month
                    </span>
                  ) : null}
                </p>
                <p className="mt-1 min-h-[20px] text-[13px] text-[var(--ios-secondary)]">
                  {plan.priceQualifier ?? "No card needed"}
                </p>

                <motion.a
                  href={`${joinHref}?plan=${plan.slug}`}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.25 }}
                  className={cn(
                    "relative mt-5 grid h-12 place-items-center overflow-hidden rounded-full text-[17px] font-semibold text-white outline-none focus-visible:ring-4 focus-visible:ring-black/15",
                    best && styles.shimmer,
                  )}
                  style={{ background: look.tint }}
                >
                  <span className="relative">{look.cta}</span>
                </motion.a>

                <ul className="mt-6 space-y-3">
                  {plan.features
                    .filter((f) => f.included)
                    .map((f) => (
                      <li key={f.label} className="flex items-start gap-3">
                        <span
                          className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white"
                          style={{ background: look.tint }}
                        >
                          <Check aria-hidden="true" className="size-3" strokeWidth={3.5} />
                        </span>
                        <span className="text-[15px] leading-snug text-[var(--ios-label)]">
                          {f.label}
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            </div>
          );

          return (
            <motion.li
              key={plan.slug}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ ...SPRING, delay: i * 0.08 }}
              whileHover={{ y: -6 }}
              className={cn(
                "rounded-[28px]",
                popular
                  ? cn(styles.ring, "p-[2px] shadow-[0_20px_50px_-12px_rgba(31,122,61,0.35)]")
                  : "p-[2px] shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-12px_rgba(0,0,0,0.12)]",
                best && "shadow-[0_20px_50px_-12px_rgba(90,38,176,0.35)]",
              )}
            >
              {card}
            </motion.li>
          );
        })}
      </ul>
    </MotionConfig>
  );
}
