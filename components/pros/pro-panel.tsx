"use client";

import { Check, ExternalLink } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";

import { ListingStats } from "@/components/agents/listing-stats";
import { ProForm } from "@/components/pros/pro-form";
import {
  CARD,
  Group,
  Monogram,
  PlanCapsule,
  PressButton,
  ReviewCapsule,
  Segmented,
  townName,
} from "@/components/pros/ui";
import {
  businessStats,
  getMyBusiness,
  listAllBusinesses,
  setBusinessReview,
  setPlan,
} from "@/lib/pros/store";
import {
  PLAN_NAMES,
  PLAN_TINTS,
  type ProBusiness,
  type ProPlan,
  type ProReview,
} from "@/lib/pros/types";
import { cn } from "@/lib/utils";

type Tab = "stats" | "profile" | "plan" | "team";

const SPRING = { type: "spring", bounce: 0, duration: 0.45 } as const;

const message = (err: unknown) =>
  err instanceof Error ? err.message : "Something went wrong. Try again.";

/**
 * The business panel: sign-up for a new business, then Stats, Profile and
 * Plan tabs. Admins also get the Home Hub team tab to approve businesses.
 */
export function ProPanel({ isAdmin, initialPlan }: { isAdmin: boolean; initialPlan: ProPlan }) {
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [biz, setBiz] = useState<ProBusiness | null>(null);
  const [tab, setTab] = useState<Tab>("stats");
  const [flash, setFlash] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setBiz(await getMyBusiness());
      setLoadError(null);
    } catch (err) {
      setLoadError(message(err));
    }
    setReady(true);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from Supabase in the browser
    void reload();
  }, [reload]);

  const say = (msg: string) => {
    setFlash(msg);
    window.setTimeout(() => setFlash(null), 4000);
  };

  const bizId = biz?.id;
  const loadStats = useCallback(
    (from: string) => (bizId ? businessStats(bizId, from) : Promise.resolve([])),
    [bizId],
  );

  const shell = (children: React.ReactNode) => (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <div className="hh-apple space-y-6 rounded-[32px] bg-[var(--ios-bg)] p-4 sm:p-8">
        <AnimatePresence>
          {flash ? (
            <motion.p
              role="status"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-[15px] font-semibold text-[#248a3d] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
            >
              <Check aria-hidden="true" className="size-5" /> {flash}
            </motion.p>
          ) : null}
        </AnimatePresence>
        {children}
      </div>
    </MotionConfig>
  );

  if (!ready)
    return shell(
      <p className="py-16 text-center text-[15px] text-[var(--ios-secondary)]">
        Loading your panel…
      </p>,
    );
  if (loadError) return shell(<p className="text-[15px] text-[#d70015]">{loadError}</p>);

  if (!biz) {
    return shell(
      <>
        {isAdmin ? <TeamReview say={say} /> : null}
        <header className="px-1">
          <h2 className="text-[28px] leading-tight font-bold tracking-[-0.025em] text-[var(--ios-label)] sm:text-[34px]">
            List your business
          </h2>
          <p className="mt-1 text-[17px] text-[var(--ios-secondary)]">
            Get found by homeowners in your town. They call you directly.
          </p>
        </header>
        <ProForm
          initialPlan={initialPlan}
          onSaved={(b) => {
            setBiz(b);
            setTab("stats");
            say("Sent! Home Hub will review your business.");
          }}
        />
      </>,
    );
  }

  const tabs: { value: Tab; label: string }[] = [
    { value: "stats", label: "Stats" },
    { value: "profile", label: "Profile" },
    { value: "plan", label: "Plan" },
    ...(isAdmin ? [{ value: "team" as const, label: "Home Hub Team" }] : []),
  ];

  return shell(
    <>
      <header className="flex items-start gap-4 px-1">
        <Monogram name={biz.name} logoUrl={biz.logoUrl} size={60} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[28px] leading-[1.1] font-bold tracking-[-0.025em] text-[var(--ios-label)] sm:text-[34px]">
            {biz.name}
          </h2>
          <p className="mt-0.5 text-[15px] text-[var(--ios-secondary)]">
            {biz.trade} · {biz.towns.map(townName).join(", ")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <ReviewCapsule review={biz.review} />
            <PlanCapsule plan={biz.plan} />
          </div>
        </div>
      </header>

      {biz.review === "waiting" ? (
        <p className={cn(CARD, "px-4 py-3 text-[15px] leading-snug text-[var(--ios-label)]")}>
          Thanks for signing up. Home Hub checks every business, usually within a day. Once
          approved, you show on the Broken Arrow page and your stats start counting.
        </p>
      ) : null}

      <Segmented id="pro-tabs" label="Panel" value={tab} onChange={setTab} options={tabs} />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ type: "spring", bounce: 0, duration: 0.3 }}
        >
          {tab === "stats" ? (
            <ListingStats listings={[]} business load={loadStats} surface={false} />
          ) : tab === "profile" ? (
            <ProForm
              existing={biz}
              onSaved={(b) => {
                setBiz(b);
                say("Saved.");
              }}
            />
          ) : tab === "plan" ? (
            <PlanTab
              current={biz.plan}
              onChange={async (p) => {
                await setPlan(p);
                setBiz({ ...biz, plan: p });
                say(`You’re on ${PLAN_NAMES[p]} now.`);
              }}
            />
          ) : (
            <TeamReview say={say} />
          )}
        </motion.div>
      </AnimatePresence>
    </>,
  );
}

const PLAN_ROWS: { plan: ProPlan; price: string; bullets: string[] }[] = [
  {
    plan: "basic",
    price: "Free",
    bullets: ["Listed in your town’s directory", "Name, trade, phone and website"],
  },
  {
    plan: "featured",
    price: "$199 / month",
    bullets: ["Featured card with your ad photo", "Profile page and stats dashboard"],
  },
  {
    plan: "spotlight",
    price: "$349 / month",
    bullets: ["The #1 spot for your trade in town", "Video ad and home page placement"],
  },
];

function PlanTab({
  current,
  onChange,
}: {
  current: ProPlan;
  onChange: (p: ProPlan) => Promise<void>;
}) {
  const [busy, setBusy] = useState<ProPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <Group
      title="Your Plan"
      footer={
        <>
          No card today. Home Hub confirms the price with you in writing before any charge, and you
          can switch or cancel any time.{" "}
          <a href="/advertise" className="text-[#0449f0] hover:underline">
            Compare plans
          </a>
        </>
      }
    >
      {PLAN_ROWS.map((r, i) => {
        const on = r.plan === current;
        return (
          <div key={r.plan} className="relative flex items-center gap-4 px-4 py-4">
            {i > 0 ? (
              <span
                aria-hidden="true"
                className="absolute top-0 right-0 left-4 h-px bg-[var(--ios-sep)]"
              />
            ) : null}
            <span
              className="size-3 shrink-0 rounded-full"
              style={{ background: PLAN_TINTS[r.plan] }}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[17px] font-semibold text-[var(--ios-label)]">
                {PLAN_NAMES[r.plan]}{" "}
                <span className="font-normal text-[var(--ios-secondary)]">· {r.price}</span>
              </p>
              <p className="text-[14px] text-[var(--ios-secondary)]">{r.bullets.join(" · ")}</p>
            </div>
            {on ? (
              <span className="inline-flex items-center gap-1 text-[15px] font-semibold text-[#248a3d]">
                <Check aria-hidden="true" className="size-4" strokeWidth={3} /> Current
              </span>
            ) : (
              <PressButton
                kind="tinted"
                tint={PLAN_TINTS[r.plan]}
                disabled={busy !== null}
                className="h-9 px-4 text-[14px]"
                onClick={async () => {
                  setBusy(r.plan);
                  setError(null);
                  try {
                    await onChange(r.plan);
                  } catch (err) {
                    setError(message(err));
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                {busy === r.plan ? "Switching…" : "Switch"}
              </PressButton>
            )}
          </div>
        );
      })}
      {error ? <p className="px-4 pb-3 text-[14px] text-[#d70015]">{error}</p> : null}
    </Group>
  );
}

/** Admin only: every business, waiting ones first, with Approve / Remove. */
function TeamReview({ say }: { say: (m: string) => void }) {
  const [list, setList] = useState<ProBusiness[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setList(await listAllBusinesses());
    } catch (err) {
      setError(message(err));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from Supabase in the browser
    void load();
  }, [load]);

  async function review(b: ProBusiness, r: ProReview) {
    try {
      await setBusinessReview(b.id, r);
      say(r === "approved" ? `${b.name} is live.` : `${b.name} is hidden.`);
      await load();
    } catch (err) {
      setError(message(err));
    }
  }

  const order: Record<ProReview, number> = { waiting: 0, approved: 1, removed: 2 };
  const sorted = [...(list ?? [])].sort((a, b) => order[a.review] - order[b.review]);
  const waiting = sorted.filter((b) => b.review === "waiting").length;

  return (
    <Group
      title={`Home Hub Team · ${waiting} waiting`}
      footer="Check the phone number and license (if the trade needs one) before approving. Approved businesses show on their town pages right away."
    >
      {error ? <p className="px-4 py-3 text-[14px] text-[#d70015]">{error}</p> : null}
      {list === null ? (
        <p className="px-4 py-4 text-[15px] text-[var(--ios-secondary)]">Loading…</p>
      ) : sorted.length === 0 ? (
        <p className="px-4 py-4 text-[15px] text-[var(--ios-secondary)]">No businesses yet.</p>
      ) : (
        sorted.map((b, i) => (
          <div key={b.id} className="relative flex flex-wrap items-center gap-3 px-4 py-3">
            {i > 0 ? (
              <span
                aria-hidden="true"
                className="absolute top-0 right-0 left-4 h-px bg-[var(--ios-sep)]"
              />
            ) : null}
            <Monogram name={b.name} logoUrl={b.logoUrl} size={44} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[17px] font-semibold text-[var(--ios-label)]">{b.name}</p>
              <p className="truncate text-[13px] text-[var(--ios-secondary)]">
                {b.trade} · {PLAN_NAMES[b.plan]} · {b.phone}
                {b.licenseNumber ? ` · Lic. ${b.licenseNumber}` : ""}
                {b.insured ? " · Insured" : ""}
              </p>
            </div>
            {b.website ? (
              <a
                href={b.website}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${b.name}'s website`}
                className="grid size-9 place-items-center rounded-full text-[#0449f0] hover:bg-black/5"
              >
                <ExternalLink aria-hidden="true" className="size-4" />
              </a>
            ) : null}
            <ReviewCapsule review={b.review} />
            <div className="flex gap-2">
              {b.review !== "approved" ? (
                <PressButton
                  tint="#34c759"
                  className="h-9 px-4 text-[14px]"
                  onClick={() => review(b, "approved")}
                >
                  Approve
                </PressButton>
              ) : null}
              {b.review !== "removed" ? (
                <PressButton
                  kind="tinted"
                  tint="#ff3b30"
                  className="h-9 px-4 text-[14px]"
                  onClick={() => review(b, "removed")}
                >
                  Remove
                </PressButton>
              ) : null}
            </div>
          </div>
        ))
      )}
    </Group>
  );
}
