"use client";

import {
  ArrowLeft,
  Bug,
  Check,
  ChevronRight,
  CircleCheck,
  Clock,
  DoorClosed,
  Droplets,
  Fan,
  Fence,
  FileCheck2,
  Hammer,
  House,
  ImageUp,
  Mail,
  MapPin,
  Minus,
  Paintbrush,
  Plus,
  RectangleHorizontal,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trees,
  TriangleAlert,
  Wrench,
  Zap,
} from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { ListingStats } from "@/components/agents/listing-stats";
import { BasicArt, FeaturedArt, SpotlightArt } from "@/components/pricing/tier-art";
import { Switch } from "@/components/pros/pro-form";
import {
  CARD,
  CardPreview,
  INPUT,
  Monogram,
  PlanCapsule,
  ReviewCapsule,
  Segmented,
  townName,
} from "@/components/pros/ui";
import type { DailyStat } from "@/lib/agent-proto/store";
import { cities } from "@/lib/data/home-showcase";
import { demoBusinesses } from "@/lib/pros/demo-data";
import { TRADE_SAMPLES, type TradeSample } from "@/lib/pros/signup-samples";
import { PLAN_NAMES, PLAN_TINTS, type ProPlan } from "@/lib/pros/types";
import { cn } from "@/lib/utils";

export const ServiceAreaMap = dynamic(() => import("@/components/pros/service-area-map"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-[#e8f0ff]" />,
});
export const TOWN_NAMES = Object.fromEntries(cities.map((c) => [c.slug, c.name]));

/**
 * Practice sign-up for a home service pro. Modelled on how Angi, Thumbtack,
 * Houzz and Yelp onboard businesses: trade + ZIP first, find/claim the
 * business, account, phone code, services, service area, profile, license
 * and insurance, plan, review, then "under review" and a dashboard.
 *
 * Everything is pre-filled and nothing is saved or sent: no account, no
 * database, no text message. It exists so the flow can be clicked through
 * and improved before it is wired to the real panel (/pros/panel).
 */

export const BLUE = "#0449f0";
export const SPRING = { type: "spring", bounce: 0, duration: 0.45 } as const;

const ICONS = {
  Droplets,
  Zap,
  Fan,
  House,
  Hammer,
  Paintbrush,
  Trees,
  Wrench,
  Bug,
  DoorClosed,
  Sparkles,
  Fence,
};

const STEPS = [
  "trade",
  "find",
  "account",
  "verify",
  "services",
  "area",
  "profile",
  "trust",
  "plan",
  "review",
] as const;
type Step = (typeof STEPS)[number];
type Phase = Step | "done" | "dashboard";

type Answers = {
  trade: string;
  zip: string;
  name: string;
  phone: string;
  email: string;
  website: string;
  services: string[];
  emergency: boolean;
  estimates: boolean;
  towns: string[];
  radius: "10" | "25" | "50";
  description: string;
  years: number;
  hours: Week;
  payments: string[];
  license: string;
  insured: boolean;
  coi: boolean;
  google: boolean;
  plan: ProPlan;
  photo: string;
};

export type DayHours = { on: boolean; open: number; close: number; allDay: boolean };
export type Week = DayHours[];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Every half hour; minutes after midnight. 1440 = midnight at the end of the day. */
const TIMES = Array.from({ length: 49 }, (_, i) => i * 30);
function clock(min: number): string {
  if (min === 0 || min === 1440) return min === 0 ? "12:00 AM" : "Midnight";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
const short = (min: number) => clock(min).replace(":00", "");

export function defaultWeek(): Week {
  return DAYS.map((_, i) => ({
    on: i < 5,
    open: i === 5 ? 540 : 480,
    close: i === 5 ? 840 : 1020,
    allDay: false,
  }));
}

/** "Mon–Fri 8 AM–5 PM · Sat 9 AM–2 PM", grouping days in a row with the same hours. */
export function weekSummary(w: Week): string {
  const label = (d: DayHours) =>
    !d.on ? "" : d.allDay ? "24 hours" : `${short(d.open)}–${short(d.close)}`;
  const parts: string[] = [];
  let i = 0;
  while (i < 7) {
    const l = label(w[i]!);
    let j = i;
    while (j + 1 < 7 && label(w[j + 1]!) === l) j++;
    if (l) parts.push(`${DAY_SHORT[i]}${j > i ? `–${DAY_SHORT[j]}` : ""} ${l}`);
    i = j + 1;
  }
  return parts.join(" · ") || "No hours set";
}
const PAYMENTS = ["Cash", "Card", "Check", "Financing", "Venmo / Zelle"];

function answersFor(t: TradeSample, plan: ProPlan = "featured"): Answers {
  const slug = t.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
  return {
    trade: t.trade,
    zip: "74012",
    name: t.name,
    phone: t.phone,
    email: `office@${slug}.com`,
    website: `https://${slug}.com`,
    services: t.services.slice(0, 4),
    emergency: true,
    estimates: true,
    towns: ["broken-arrow"],
    radius: "25",
    description: t.description,
    years: 12,
    hours: defaultWeek(),
    payments: ["Cash", "Card", "Check"],
    license: t.license,
    insured: true,
    coi: false,
    google: false,
    plan,
    photo: t.photo,
  };
}

const first = TRADE_SAMPLES[0]!;

export function SignupFlow() {
  const [phase, setPhase] = useState<Phase>("trade");
  const [dir, setDir] = useState(1);
  const [a, setA] = useState<Answers>(() => answersFor(first));
  const [approved, setApproved] = useState(false);
  const [stats, setStats] = useState<DailyStat[] | null>(null);

  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((s) => ({ ...s, [k]: v }));
  const sample = TRADE_SAMPLES.find((t) => t.trade === a.trade) ?? first;

  const index = STEPS.indexOf(phase as Step);
  const go = (to: Phase) => {
    const from = STEPS.indexOf(phase as Step);
    const next = STEPS.indexOf(to as Step);
    setDir(next === -1 || next > from ? 1 : -1);
    setPhase(to);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const next = () => go(index >= STEPS.length - 1 ? "done" : STEPS[index + 1]!);
  const back = () => index > 0 && go(STEPS[index - 1]!);
  const restart = () => {
    setA(answersFor(first));
    setApproved(false);
    setStats(null);
    setDir(-1);
    setPhase("trade");
  };

  const approve = () => {
    // Sample numbers for a business that has been live a few months.
    const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" });
    const now = Date.now();
    const days = Array.from({ length: 181 }, (_, i) =>
      fmt.format(new Date(now - (180 - i) * 86_400_000)),
    );
    setStats(demoBusinesses(days)[a.plan === "basic" ? 4 : a.plan === "spotlight" ? 0 : 1]!.stats);
    setApproved(true);
  };

  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <div className="hh-apple overflow-x-clip bg-[var(--ios-bg)] pb-24">
        {/* top bar */}
        <div className="sticky top-[72px] z-30 border-b border-[var(--ios-sep)] bg-[rgba(243,246,251,0.85)] backdrop-blur-xl">
          <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4">
            {index > 0 ? (
              <motion.button
                type="button"
                onClick={back}
                whileTap={{ scale: 0.92 }}
                className="-ml-2 inline-flex h-10 items-center gap-1 rounded-full px-2 text-[16px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
                style={{ color: BLUE }}
              >
                <ArrowLeft aria-hidden="true" className="size-5" /> Back
              </motion.button>
            ) : (
              <span className="w-16" />
            )}
            <div className="flex-1">
              {index >= 0 ? (
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-[rgba(16,32,74,0.1)]"
                  role="progressbar"
                  aria-label="Sign-up progress"
                  aria-valuemin={1}
                  aria-valuemax={STEPS.length}
                  aria-valuenow={index + 1}
                >
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: BLUE }}
                    animate={{ width: `${((index + 1) / STEPS.length) * 100}%` }}
                  />
                </div>
              ) : (
                <p className="text-center text-[15px] font-semibold text-[var(--ios-label)]">
                  {phase === "done" ? "All set" : "Your dashboard"}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={restart}
              className="inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-[14px] font-semibold text-[var(--ios-secondary)] outline-none hover:text-[var(--ios-label)] focus-visible:ring-2 focus-visible:ring-[#0449f0]"
            >
              <RotateCcw aria-hidden="true" className="size-4" /> Start over
            </button>
          </div>
          <p className="pb-2 text-center text-[12px] font-semibold text-[#8a5a00]">
            Practice mode · everything is filled in for you · nothing is saved or sent
          </p>
        </div>

        <div
          className={cn(
            "mx-auto px-4 pt-8 sm:pt-12",
            phase === "dashboard" ? "max-w-6xl" : "max-w-3xl",
          )}
        >
          <AnimatePresence mode="wait" custom={dir} initial={false}>
            <motion.div
              key={phase}
              custom={dir}
              variants={{
                enter: (d: number) => ({ opacity: 0, x: d * 48 }),
                center: { opacity: 1, x: 0 },
                exit: (d: number) => ({ opacity: 0, x: d * -48 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
            >
              {phase === "trade" ? (
                <TradeStep
                  a={a}
                  onPick={(t) => setA(answersFor(t, a.plan))}
                  set={set}
                  next={next}
                />
              ) : phase === "find" ? (
                <FindStep a={a} sample={sample} set={set} next={next} />
              ) : phase === "account" ? (
                <AccountStep a={a} set={set} next={next} />
              ) : phase === "verify" ? (
                <VerifyStep a={a} set={set} next={next} />
              ) : phase === "services" ? (
                <ServicesStep a={a} sample={sample} set={set} next={next} />
              ) : phase === "area" ? (
                <AreaStep a={a} set={set} next={next} />
              ) : phase === "profile" ? (
                <ProfileStep a={a} set={set} next={next} />
              ) : phase === "trust" ? (
                <TrustStep a={a} set={set} next={next} />
              ) : phase === "plan" ? (
                <PlanStep a={a} set={set} next={next} />
              ) : phase === "review" ? (
                <ReviewStep a={a} go={go} next={next} />
              ) : phase === "done" ? (
                <DoneStep a={a} open={() => go("dashboard")} />
              ) : (
                <Dashboard
                  a={a}
                  approved={approved}
                  stats={stats}
                  approve={approve}
                  edit={() => go("profile")}
                  upgrade={() => go("plan")}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}

/* ------------------------------------------------------------------ */
/* building blocks                                                     */

type StepProps = {
  a: Answers;
  set: <K extends keyof Answers>(k: K, v: Answers[K]) => void;
  next: () => void;
};

export function Screen({
  eyebrow,
  title,
  sub,
  children,
  cta = "Continue",
  onNext,
  note,
}: {
  eyebrow?: string;
  title: string;
  sub?: ReactNode;
  children: ReactNode;
  cta?: string;
  onNext?: () => void;
  note?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-xl">
      {eyebrow ? (
        <p className="text-[15px] font-semibold" style={{ color: BLUE }}>
          {eyebrow}
        </p>
      ) : null}
      <h1 className="mt-1 text-[32px] leading-[1.08] font-bold tracking-[-0.03em] text-[var(--ios-label)] sm:text-[40px]">
        {title}
      </h1>
      {sub ? (
        <p className="mt-3 text-[17px] leading-relaxed text-[var(--ios-secondary)]">{sub}</p>
      ) : null}
      <div className="mt-7 space-y-5">{children}</div>
      {onNext ? (
        <div className="sticky bottom-0 -mx-4 mt-8 bg-gradient-to-t from-[var(--ios-bg)] from-60% to-transparent px-4 pt-6 pb-4 sm:static sm:mx-0 sm:bg-none sm:p-0 sm:pt-8">
          <Primary onClick={onNext}>{cta}</Primary>
          {note ? (
            <p className="mt-3 text-center text-[13px] text-[var(--ios-secondary)]">{note}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function Primary({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      transition={{ type: "spring", bounce: 0, duration: 0.25 }}
      className="h-[54px] w-full rounded-[16px] text-[17px] font-semibold text-white shadow-[0_8px_20px_-8px_rgba(4,73,240,0.6)] outline-none focus-visible:ring-4 focus-visible:ring-[#0449f0]/30"
      style={{ background: BLUE }}
    >
      {children}
    </motion.button>
  );
}

export function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <motion.button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      whileTap={{ scale: 0.95 }}
      transition={{ type: "spring", bounce: 0, duration: 0.25 }}
      className={cn(
        "inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]",
        on
          ? "text-white"
          : "bg-white text-[var(--ios-label)] shadow-[0_0_0_1px_rgba(16,32,74,0.1)]",
      )}
      style={on ? { background: BLUE } : undefined}
    >
      {on ? <Check aria-hidden="true" className="size-4" strokeWidth={3} /> : null}
      {children}
    </motion.button>
  );
}

export function ToggleRow({
  label,
  hint,
  on,
  onChange,
  first,
}: {
  label: string;
  hint?: string;
  on: boolean;
  onChange: (v: boolean) => void;
  first?: boolean;
}) {
  return (
    <div className="relative flex items-center gap-4 px-4 py-3.5">
      {first ? null : (
        <span
          aria-hidden="true"
          className="absolute top-0 right-0 left-4 h-px bg-[var(--ios-sep)]"
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-medium text-[var(--ios-label)]">{label}</p>
        {hint ? <p className="text-[13px] text-[var(--ios-secondary)]">{hint}</p> : null}
      </div>
      <Switch label={label} on={on} onChange={onChange} />
    </div>
  );
}

export function Field({
  label,
  children,
  first,
}: {
  label: string;
  children: ReactNode;
  first?: boolean;
}) {
  return (
    <label className="relative block px-4 py-3">
      {first ? null : (
        <span
          aria-hidden="true"
          className="absolute top-0 right-0 left-4 h-px bg-[var(--ios-sep)]"
        />
      )}
      <span className="mb-1 block text-[13px] font-semibold text-[var(--ios-secondary)]">
        {label}
      </span>
      {children}
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* steps                                                               */

function TradeStep({ a, onPick, set, next }: StepProps & { onPick: (t: TradeSample) => void }) {
  return (
    <Screen
      eyebrow="For home service pros"
      title="What kind of work do you do?"
      sub="Homeowners in your town find you and call you directly. No lead fees, ever."
      onNext={next}
      cta="Get started"
      note="Free to join. Takes about 3 minutes."
    >
      <div role="radiogroup" aria-label="Trade" className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        {TRADE_SAMPLES.map((t) => {
          const on = a.trade === t.trade;
          const Icon = ICONS[t.icon];
          return (
            <motion.button
              key={t.trade}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onPick(t)}
              whileTap={{ scale: 0.95 }}
              className={cn(
                CARD,
                "relative flex aspect-[1/0.9] flex-col items-center justify-center gap-2 p-2 text-center outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]",
              )}
            >
              {on ? (
                <motion.span
                  layoutId="hh-trade-ring"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[22px]"
                  style={{ boxShadow: `inset 0 0 0 2.5px ${BLUE}` }}
                />
              ) : null}
              <span
                className={cn(
                  "grid size-11 place-items-center rounded-full transition-colors",
                  on ? "text-white" : "bg-[#e8f0ff] text-[#0338c0]",
                )}
                style={on ? { background: BLUE } : undefined}
              >
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="text-[13px] leading-tight font-semibold text-[var(--ios-label)]">
                {t.trade}
              </span>
            </motion.button>
          );
        })}
      </div>
      <div className={cn(CARD, "overflow-hidden")}>
        <Field label="Your business ZIP code" first>
          <input
            className={INPUT}
            inputMode="numeric"
            value={a.zip}
            onChange={(e) => set("zip", e.target.value.replace(/\D/g, "").slice(0, 5))}
          />
        </Field>
      </div>
    </Screen>
  );
}

function FindStep({ a, sample, set, next }: StepProps & { sample: TradeSample }) {
  const [q, setQ] = useState(a.name);
  const results = [
    { name: sample.name, where: "Broken Arrow, OK", phone: sample.phone },
    { name: sample.lookalike, where: "Tulsa, OK", phone: "(918) 555-0199" },
  ];
  return (
    <Screen
      eyebrow="Step 2"
      title="Let’s find your business"
      sub="We use your Google listing to fill in the basics, so you don’t have to type it all."
      onNext={next}
      cta="This is my business"
    >
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-[var(--ios-secondary)]"
        />
        <input
          aria-label="Business name"
          className="h-[52px] w-full rounded-[14px] bg-white pr-4 pl-12 text-[17px] text-[var(--ios-label)] shadow-[0_0_0_1px_rgba(16,32,74,0.1)] outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <div className={cn(CARD, "overflow-hidden")} role="radiogroup" aria-label="Matches">
        {results.map((r, i) => {
          const on = a.name === r.name;
          return (
            <button
              key={r.name}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                set("name", r.name);
                set("phone", r.phone);
              }}
              className="relative flex w-full items-center gap-3 px-4 py-3.5 text-left outline-none focus-visible:bg-black/5"
            >
              {i > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute top-0 right-0 left-[68px] h-px bg-[var(--ios-sep)]"
                />
              ) : null}
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#e8f0ff] text-[#0338c0]">
                <MapPin aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold text-[var(--ios-label)]">
                  {r.name}
                </span>
                <span className="block text-[14px] text-[var(--ios-secondary)]">
                  {r.where} · {r.phone} · On Google
                </span>
              </span>
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full border-2",
                  on ? "border-transparent text-white" : "border-[var(--ios-tertiary)]",
                )}
                style={on ? { background: BLUE } : undefined}
              >
                {on ? <Check aria-hidden="true" className="size-3.5" strokeWidth={3.5} /> : null}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={next}
          className="relative flex w-full items-center justify-between px-4 py-3.5 text-left text-[16px] font-semibold outline-none focus-visible:bg-black/5"
          style={{ color: BLUE }}
        >
          <span
            aria-hidden="true"
            className="absolute top-0 right-0 left-4 h-px bg-[var(--ios-sep)]"
          />
          My business isn’t listed. Add it.
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </div>
    </Screen>
  );
}

/** Contact details the account and phone steps need, from either sign-up. */
export type ContactProps = {
  a: { name: string; email: string; phone: string };
  set: (k: "email" | "phone", v: string) => void;
  next: () => void;
  eyebrow?: string;
  /** "Business" for pros, "Work" for agents. */
  kind?: string;
};

export function AccountStep({ a, set, next, eyebrow = "Step 3", kind = "Business" }: ContactProps) {
  return (
    <Screen
      eyebrow={eyebrow}
      title="Create your account"
      sub={`You’ll use this to manage ${a.name} on Home Hub.`}
      onNext={next}
      cta="Email me a sign-in link"
      note="No password to remember. Practice mode: no account is made."
    >
      <div className="space-y-3">
        <motion.button
          type="button"
          onClick={next}
          whileTap={{ scale: 0.97 }}
          className="flex h-[52px] w-full items-center justify-center gap-3 rounded-[16px] bg-white text-[17px] font-semibold text-[var(--ios-label)] shadow-[0_0_0_1px_rgba(16,32,74,0.12)] outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
        >
          <GoogleG /> Continue with Google
        </motion.button>
        <motion.button
          type="button"
          onClick={next}
          whileTap={{ scale: 0.97 }}
          className="flex h-[52px] w-full items-center justify-center gap-3 rounded-[16px] bg-black text-[17px] font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
        >
          <AppleLogo /> Continue with Apple
        </motion.button>
      </div>
      <div className="flex items-center gap-3 text-[13px] font-semibold text-[var(--ios-secondary)]">
        <span className="h-px flex-1 bg-[var(--ios-sep)]" /> or use email
        <span className="h-px flex-1 bg-[var(--ios-sep)]" />
      </div>
      <div className={cn(CARD, "overflow-hidden")}>
        <Field label={`${kind} email`} first>
          <span className="relative block">
            <Mail
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--ios-secondary)]"
            />
            <input
              className={cn(INPUT, "pl-9")}
              type="email"
              value={a.email}
              onChange={(e) => set("email", e.target.value)}
            />
          </span>
        </Field>
      </div>
    </Screen>
  );
}

export function VerifyStep({ a, set, next, eyebrow = "Step 4", kind = "Business" }: ContactProps) {
  const CODE = "482917";
  const [typed, setTyped] = useState("");
  useEffect(() => {
    // Practice mode "receives" the text and types the code in.
    const timers = CODE.split("").map((_, i) =>
      window.setTimeout(() => setTyped(CODE.slice(0, i + 1)), 900 + i * 160),
    );
    return () => timers.forEach(clearTimeout);
  }, []);
  const done = typed.length === CODE.length;
  return (
    <Screen
      eyebrow={eyebrow}
      title="Verify your phone"
      sub={
        <>
          We texted a 6-digit code to <strong className="text-[var(--ios-label)]">{a.phone}</strong>
          . This proves it’s really you, like Google and Yelp do.
        </>
      }
      onNext={next}
      cta={done ? "Continue" : "Waiting for the code…"}
    >
      <div className={cn(CARD, "overflow-hidden")}>
        <Field label={`${kind} phone`} first>
          <span className="relative block">
            <Smartphone
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--ios-secondary)]"
            />
            <input
              className={cn(INPUT, "pl-9")}
              type="tel"
              value={a.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
          </span>
        </Field>
      </div>
      <div className="flex justify-center gap-2" aria-label="Code" role="group">
        {CODE.split("").map((_, i) => {
          const ch = typed[i];
          return (
            <motion.span
              key={i}
              animate={ch ? { scale: [1.12, 1] } : { scale: 1 }}
              className={cn(
                "grid h-16 w-12 place-items-center rounded-[14px] bg-white text-[28px] font-bold text-[var(--ios-label)] tabular-nums",
                ch ? "shadow-[0_0_0_2px_#0449f0]" : "shadow-[0_0_0_1px_rgba(16,32,74,0.12)]",
              )}
            >
              {ch ?? ""}
            </motion.span>
          );
        })}
      </div>
      <AnimatePresence>
        {done ? (
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center justify-center gap-2 text-[16px] font-semibold text-[#248a3d]"
          >
            <CircleCheck aria-hidden="true" className="size-5" /> Phone verified
          </motion.p>
        ) : null}
      </AnimatePresence>
    </Screen>
  );
}

function ServicesStep({ a, sample, set, next }: StepProps & { sample: TradeSample }) {
  const toggle = (s: string) =>
    set(
      "services",
      a.services.includes(s) ? a.services.filter((x) => x !== s) : [...a.services, s],
    );
  return (
    <Screen
      eyebrow="Step 5"
      title="What jobs do you take?"
      sub="Pick everything you do. Homeowners see these on your profile."
      onNext={next}
    >
      <div className="flex flex-wrap gap-2">
        {sample.services.map((s) => (
          <Chip key={s} on={a.services.includes(s)} onClick={() => toggle(s)}>
            {s}
          </Chip>
        ))}
      </div>
      <div className={cn(CARD, "overflow-hidden")}>
        <ToggleRow
          first
          label="Takes emergency calls"
          hint="Shows an “Emergencies” badge on your card"
          on={a.emergency}
          onChange={(v) => set("emergency", v)}
        />
        <ToggleRow label="Free estimates" on={a.estimates} onChange={(v) => set("estimates", v)} />
      </div>
    </Screen>
  );
}

function AreaStep({ a, set, next }: StepProps) {
  const toggle = (t: string) =>
    set("towns", a.towns.includes(t) ? a.towns.filter((x) => x !== t) : [...a.towns, t]);
  return (
    <Screen
      eyebrow="Step 6"
      title="Where do you work?"
      sub="You’ll show up on the page for each town you pick."
      onNext={next}
    >
      <div className={cn(CARD, "overflow-hidden")}>
        <div className="relative isolate aspect-[4/3] bg-[#e8f0ff] sm:aspect-[16/10]">
          <ServiceAreaMap
            towns={a.towns}
            names={TOWN_NAMES}
            miles={Number(a.radius)}
            onToggle={toggle}
          />
          <span className="pointer-events-none absolute top-3 left-3 z-[500] rounded-full bg-white/90 px-3 py-1 text-[13px] font-semibold text-[var(--ios-label)] shadow backdrop-blur">
            {a.towns.length} {a.towns.length === 1 ? "town" : "towns"} · up to {a.radius} miles
          </span>
        </div>
        <div className="flex flex-wrap gap-2 p-4">
          {cities.map((c) => (
            <Chip key={c.slug} on={a.towns.includes(c.slug)} onClick={() => toggle(c.slug)}>
              {c.name}
              {c.status === "live" ? null : (
                <span className="text-[12px] font-medium opacity-70">soon</span>
              )}
            </Chip>
          ))}
        </div>
      </div>
      <div className={cn(CARD, "flex flex-wrap items-center justify-between gap-3 px-4 py-3.5")}>
        <span className="text-[16px] font-medium text-[var(--ios-label)]">
          How far will you drive?
        </span>
        <Segmented
          id="radius"
          label="Drive distance"
          value={a.radius}
          onChange={(v) => set("radius", v)}
          options={[
            { value: "10", label: "10 mi" },
            { value: "25", label: "25 mi" },
            { value: "50", label: "50 mi" },
          ]}
        />
      </div>
    </Screen>
  );
}

function ProfileStep({ a, set, next }: StepProps) {
  const togglePay = (p: string) =>
    set(
      "payments",
      a.payments.includes(p) ? a.payments.filter((x) => x !== p) : [...a.payments, p],
    );
  return (
    <Screen
      eyebrow="Step 7"
      title="Make your profile shine"
      sub="Pros with a photo and a clear description get far more calls."
      onNext={next}
    >
      <div className={cn(CARD, "overflow-hidden")}>
        <PhotoPicker photo={a.photo} onChange={(url) => set("photo", url)} />
        <Field label="One line about your business" first>
          <textarea
            className={cn(INPUT, "min-h-[72px] resize-y")}
            maxLength={160}
            value={a.description}
            onChange={(e) => set("description", e.target.value)}
          />
        </Field>
        <div className="relative flex items-center justify-between px-4 py-3.5">
          <span
            aria-hidden="true"
            className="absolute top-0 right-0 left-4 h-px bg-[var(--ios-sep)]"
          />
          <span className="text-[16px] font-medium text-[var(--ios-label)]">Years in business</span>
          <span className="flex items-center gap-3">
            <Stepper label="Fewer years" onClick={() => set("years", Math.max(0, a.years - 1))}>
              <Minus aria-hidden="true" className="size-4" />
            </Stepper>
            <span className="w-8 text-center text-[20px] font-bold tabular-nums">{a.years}</span>
            <Stepper label="More years" onClick={() => set("years", Math.min(99, a.years + 1))}>
              <Plus aria-hidden="true" className="size-4" />
            </Stepper>
          </span>
        </div>
      </div>
      <HoursEditor week={a.hours} onChange={(w) => set("hours", w)} />
      <div>
        <p className="mb-2 px-1 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
          Payment you take
        </p>
        <div className="flex flex-wrap gap-2">
          {PAYMENTS.map((p) => (
            <Chip key={p} on={a.payments.includes(p)} onClick={() => togglePay(p)}>
              {p}
            </Chip>
          ))}
        </div>
      </div>
    </Screen>
  );
}

const MIN_W = 1600;
const MIN_H = 900;

/** The 16:9 ad photo. Practice mode: the picture stays in this browser tab. */
export function PhotoPicker({
  photo,
  onChange,
  label = "Ad photo",
  tip = "This is the big picture on your card. Hold your phone sideways when you take it. A real photo of you or your crew at work gets the most calls.",
}: {
  photo: string;
  onChange: (url: string) => void;
  label?: string;
  tip?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);

  const pick = (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (Math.abs(w / h - 16 / 9) > 0.03) {
        setNote({
          tone: "warn",
          text: `This photo is ${w} × ${h}, not 16:9. We cropped it to fit, so check nothing important got cut off, or pick a wide photo.`,
        });
      } else if (w < MIN_W || h < MIN_H) {
        setNote({
          tone: "warn",
          text: `Right shape, but small (${w} × ${h}). It may look blurry. Use at least ${MIN_W} × ${MIN_H}.`,
        });
      } else {
        setNote({ tone: "ok", text: `Perfect: ${w} × ${h}, 16:9.` });
      }
      if (photo.startsWith("blob:")) URL.revokeObjectURL(photo);
      onChange(url);
    };
    img.src = url;
  };

  return (
    <div>
      <div className="relative aspect-video bg-[var(--ios-bg)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
        <img src={photo} alt={`Your ${label.toLowerCase()}`} className="absolute inset-0 size-full object-cover" />
        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-[12px] font-semibold text-white backdrop-blur">
          <RectangleHorizontal aria-hidden="true" className="size-3.5" /> 16:9 wide photo
        </span>
        <motion.button
          type="button"
          onClick={() => input.current?.click()}
          whileTap={{ scale: 0.95 }}
          className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-[14px] font-semibold shadow backdrop-blur outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
          style={{ color: BLUE }}
        >
          <ImageUp aria-hidden="true" className="size-4" /> Change photo
        </motion.button>
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      <div className="px-4 pt-3">
        <p className="text-[14px] font-semibold text-[var(--ios-label)]">
          {label}: 16:9 (wide), at least {MIN_W} × {MIN_H} pixels
        </p>
        <p className="text-[13px] text-[var(--ios-secondary)]">{tip}</p>
        <AnimatePresence initial={false}>
          {note ? (
            <motion.p
              key={note.text}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={cn(
                "mt-2 flex items-start gap-1.5 rounded-[10px] px-3 py-2 text-[13px] font-medium",
                note.tone === "ok" ? "bg-[#e6f6ea] text-[#1d6b31]" : "bg-[#fbf1de] text-[#8a5a00]",
              )}
            >
              {note.tone === "ok" ? (
                <CircleCheck aria-hidden="true" className="mt-px size-4 shrink-0" />
              ) : (
                <TriangleAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
              )}
              {note.text}
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Pick each day, then set opening and closing times for each day you work. */
export function HoursEditor({ week, onChange }: { week: Week; onChange: (w: Week) => void }) {
  const update = (i: number, patch: Partial<DayHours>) =>
    onChange(week.map((d, k) => (k === i ? { ...d, ...patch } : d)));
  const firstOn = week.findIndex((d) => d.on);
  const copyToAll = () => {
    const src = week[firstOn];
    if (!src) return;
    onChange(
      week.map((d) => (d.on ? { ...d, open: src.open, close: src.close, allDay: src.allDay } : d)),
    );
  };

  return (
    <div>
      <p className="mb-2 px-1 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
        Days and hours you work
      </p>
      <div className={cn(CARD, "overflow-hidden")}>
        <div className="flex justify-between gap-1.5 p-4" role="group" aria-label="Days you work">
          {DAYS.map((day, i) => {
            const on = week[i]!.on;
            return (
              <motion.button
                key={day}
                type="button"
                aria-pressed={on}
                aria-label={day}
                onClick={() => update(i, { on: !on })}
                whileTap={{ scale: 0.9 }}
                className={cn(
                  "grid aspect-square w-full max-w-12 place-items-center rounded-full text-[14px] font-bold outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0] focus-visible:ring-offset-2",
                  on ? "text-white" : "bg-[var(--ios-bg)] text-[var(--ios-secondary)]",
                )}
                style={on ? { background: BLUE } : undefined}
              >
                {DAY_SHORT[i]!.slice(0, 2)}
              </motion.button>
            );
          })}
        </div>
        <AnimatePresence initial={false}>
          {week.map((d, i) =>
            d.on ? (
              <motion.div
                key={DAYS[i]}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="relative flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                  <span
                    aria-hidden="true"
                    className="absolute top-0 right-0 left-4 h-px bg-[var(--ios-sep)]"
                  />
                  <span className="w-24 text-[16px] font-medium text-[var(--ios-label)]">
                    {DAYS[i]}
                  </span>
                  {d.allDay ? (
                    <span className="order-3 w-full text-[15px] font-semibold text-[var(--ios-label)] sm:order-none sm:w-auto sm:flex-1">
                      Open 24 hours
                    </span>
                  ) : (
                    <span className="order-3 flex w-full items-center gap-2 sm:order-none sm:w-auto sm:flex-1">
                      <TimeSelect
                        label={`${DAYS[i]} opens`}
                        value={d.open}
                        options={TIMES.slice(0, 48)}
                        onChange={(v) => update(i, { open: v })}
                      />
                      <span className="text-[var(--ios-secondary)]">to</span>
                      <TimeSelect
                        label={`${DAYS[i]} closes`}
                        value={d.close}
                        options={TIMES.slice(1)}
                        onChange={(v) => update(i, { close: v })}
                      />
                    </span>
                  )}
                  <span className="ml-auto flex items-center gap-2 text-[13px] font-semibold text-[var(--ios-secondary)] sm:ml-0">
                    24 hrs
                    <Switch
                      label={`${DAYS[i]} open 24 hours`}
                      on={d.allDay}
                      onChange={(v) => update(i, { allDay: v })}
                    />
                  </span>
                  {!d.allDay && d.close <= d.open ? (
                    <p className="order-4 w-full text-[13px] font-medium text-[#a63a2b]">
                      Closing time is before opening time.
                    </p>
                  ) : null}
                </div>
              </motion.div>
            ) : null,
          )}
        </AnimatePresence>
        {firstOn === -1 ? (
          <p className="border-t border-[var(--ios-sep)] px-4 py-3 text-[14px] text-[var(--ios-secondary)]">
            Tap the days you work.
          </p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ios-sep)] px-4 py-3">
            <span className="text-[13px] text-[var(--ios-secondary)]">{weekSummary(week)}</span>
            <button
              type="button"
              onClick={copyToAll}
              className="text-[14px] font-semibold outline-none focus-visible:underline"
              style={{ color: BLUE }}
            >
              Use {DAYS[firstOn]}’s hours for every day
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function TimeSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: number;
  options: number[];
  onChange: (v: number) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="h-9 min-w-0 flex-1 rounded-[10px] bg-[var(--ios-bg)] px-2.5 text-[15px] font-semibold text-[var(--ios-label)] tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0] sm:max-w-[9.5rem]"
    >
      {options.map((t) => (
        <option key={t} value={t}>
          {clock(t)}
        </option>
      ))}
    </select>
  );
}

export function Stepper({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      onClick={onClick}
      whileTap={{ scale: 0.88 }}
      className="grid size-9 place-items-center rounded-full bg-[var(--ios-bg)] text-[var(--ios-label)] outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
    >
      {children}
    </motion.button>
  );
}

function TrustStep({ a, set, next }: StepProps) {
  return (
    <Screen
      eyebrow="Step 8"
      title="Build trust"
      sub="Licensed, insured and reviewed pros get chosen first. We show these as badges on your card."
      onNext={next}
    >
      <div className={cn(CARD, "overflow-hidden")}>
        <Field label="License number (if your trade needs one)" first>
          <input
            className={INPUT}
            value={a.license}
            placeholder="Not needed for my trade"
            onChange={(e) => set("license", e.target.value)}
          />
        </Field>
        <ToggleRow
          label="Insured"
          hint="General liability"
          on={a.insured}
          onChange={(v) => set("insured", v)}
        />
        <ActionRow
          icon={<FileCheck2 aria-hidden="true" className="size-5" />}
          label="Insurance certificate"
          doneLabel="coi-2026.pdf uploaded"
          done={a.coi}
          action="Upload"
          onClick={() => set("coi", true)}
        />
        <ActionRow
          icon={<GoogleG />}
          label="Google reviews"
          doneLabel="Linked to your Google listing"
          done={a.google}
          action="Connect"
          onClick={() => set("google", true)}
        />
      </div>
      <p className="px-1 text-[13px] text-[var(--ios-secondary)]">
        Home Hub checks your license on the state’s public lookup before you go live.
      </p>
    </Screen>
  );
}

export function ActionRow({
  icon,
  label,
  doneLabel,
  done,
  action,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  doneLabel: string;
  done: boolean;
  action: string;
  onClick: () => void;
}) {
  return (
    <div className="relative flex items-center gap-3 px-4 py-3.5">
      <span aria-hidden="true" className="absolute top-0 right-0 left-4 h-px bg-[var(--ios-sep)]" />
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e8f0ff] text-[#0338c0]">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-medium text-[var(--ios-label)]">{label}</span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={String(done)}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className={cn(
              "block text-[13px]",
              done ? "text-[#248a3d]" : "text-[var(--ios-secondary)]",
            )}
          >
            {done ? doneLabel : "Optional, but it helps"}
          </motion.span>
        </AnimatePresence>
      </span>
      {done ? (
        <CircleCheck aria-hidden="true" className="size-6 text-[#34c759]" />
      ) : (
        <motion.button
          type="button"
          onClick={onClick}
          whileTap={{ scale: 0.94 }}
          className="h-9 rounded-full px-4 text-[14px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
          style={{ background: "#e8f0ff", color: "#0338c0" }}
        >
          {action}
        </motion.button>
      )}
    </div>
  );
}

const PLAN_CARDS: { plan: ProPlan; price: string; line: string; Art: () => ReactNode }[] = [
  { plan: "basic", price: "Free", line: "Listed in your town’s directory", Art: BasicArt },
  {
    plan: "featured",
    price: "$199/mo",
    line: "Featured card with your photo, profile page and stats",
    Art: FeaturedArt,
  },
  {
    plan: "spotlight",
    price: "$349/mo",
    line: "The #1 spot for your trade in town. Only one per town.",
    Art: SpotlightArt,
  },
];

function PlanStep({ a, set, next }: StepProps) {
  return (
    <Screen
      eyebrow="Step 9"
      title="Pick your plan"
      sub="Start free, or stand out where homeowners look first. One flat price, no lead fees."
      onNext={next}
      note="No card today. We confirm the price with you before any charge. Cancel any time."
    >
      <div role="radiogroup" aria-label="Plan" className="space-y-3">
        {PLAN_CARDS.map(({ plan, price, line, Art }) => {
          const on = a.plan === plan;
          return (
            <motion.button
              key={plan}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => set("plan", plan)}
              whileTap={{ scale: 0.98 }}
              className={cn(
                CARD,
                "relative flex w-full items-stretch overflow-hidden text-left outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]",
              )}
            >
              {on ? (
                <motion.span
                  layoutId="hh-plan-ring"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 rounded-[22px]"
                  style={{ boxShadow: `inset 0 0 0 2.5px ${PLAN_TINTS[plan]}` }}
                />
              ) : null}
              <span className="w-[38%] shrink-0 sm:w-[34%]">
                <Art />
              </span>
              <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 p-4">
                <span className="flex items-center gap-2">
                  <span className="text-[18px] font-bold text-[var(--ios-label)]">
                    {PLAN_NAMES[plan]}
                  </span>
                  {plan === "featured" ? (
                    <span className="rounded-full bg-[#e8f0ff] px-2 py-0.5 text-[11px] font-bold text-[#0338c0]">
                      Most popular
                    </span>
                  ) : null}
                </span>
                <span className="text-[20px] font-bold tracking-[-0.02em] text-[var(--ios-label)]">
                  {price}
                </span>
                <span className="text-[13px] leading-snug text-[var(--ios-secondary)]">{line}</span>
              </span>
            </motion.button>
          );
        })}
      </div>
    </Screen>
  );
}

function ReviewStep({ a, go, next }: { a: Answers; go: (p: Phase) => void; next: () => void }) {
  const rows: { label: string; value: string; step: Step }[] = [
    { label: "Business", value: `${a.name} · ${a.phone}`, step: "find" },
    { label: "Services", value: a.services.join(", ") || "None picked", step: "services" },
    {
      label: "Towns",
      value: `${a.towns.map(townName).join(", ")} · up to ${a.radius} mi`,
      step: "area",
    },
    {
      label: "Profile",
      value: `${a.years} years · ${weekSummary(a.hours)} · ${a.payments.join(", ")}`,
      step: "profile",
    },
    {
      label: "Trust",
      value: [
        a.license ? `License ${a.license}` : "No license needed",
        a.insured ? "Insured" : "Not insured",
      ].join(" · "),
      step: "trust",
    },
    { label: "Plan", value: PLAN_NAMES[a.plan], step: "plan" },
  ];
  return (
    <Screen
      eyebrow="Last step"
      title="Look it over"
      sub="This is how homeowners will see you. Tap any line to change it."
      onNext={next}
      cta="Submit for review"
      note="Home Hub checks every business, usually within a day."
    >
      <div className="mx-auto max-w-sm">
        <CardPreview
          name={a.name}
          trade={a.trade}
          description={a.description}
          phone={a.phone}
          website={a.website}
          adUrl={a.photo}
          plan={a.plan}
          licensed={Boolean(a.license)}
          insured={a.insured}
        />
      </div>
      <div className={cn(CARD, "overflow-hidden")}>
        {rows.map((r, i) => (
          <button
            key={r.label}
            type="button"
            onClick={() => go(r.step)}
            className="relative flex w-full items-center gap-3 px-4 py-3.5 text-left outline-none focus-visible:bg-black/5"
          >
            {i > 0 ? (
              <span
                aria-hidden="true"
                className="absolute top-0 right-0 left-4 h-px bg-[var(--ios-sep)]"
              />
            ) : null}
            <span className="w-20 shrink-0 text-[15px] font-semibold text-[var(--ios-label)]">
              {r.label}
            </span>
            <span className="min-w-0 flex-1 truncate text-[15px] text-[var(--ios-secondary)]">
              {r.value}
            </span>
            <ChevronRight
              aria-hidden="true"
              className="size-5 shrink-0 text-[var(--ios-tertiary)]"
            />
          </button>
        ))}
      </div>
    </Screen>
  );
}

function DoneStep({ a, open }: { a: Answers; open: () => void }) {
  const steps = [
    { label: "Business details sent", state: "done" },
    { label: "Phone verified", state: "done" },
    { label: "Home Hub review", state: "now" },
    { label: `Live on the ${townName(a.towns[0] ?? "broken-arrow")} page`, state: "next" },
  ] as const;
  return (
    <div className="mx-auto max-w-xl text-center">
      <svg viewBox="0 0 96 96" className="mx-auto size-24" aria-hidden="true">
        <motion.circle
          cx="48"
          cy="48"
          r="44"
          fill="none"
          stroke="#34c759"
          strokeWidth="6"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.path
          d="M30 50 l12 12 l24 -26"
          fill="none"
          stroke="#34c759"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: 0.5, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <h1 className="mt-5 text-[34px] leading-tight font-bold tracking-[-0.03em] text-[var(--ios-label)]">
        You’re in!
      </h1>
      <p className="mt-2 text-[17px] text-[var(--ios-secondary)]">
        Home Hub is checking {a.name}. We’ll text you the moment you’re live.
      </p>
      <ol className={cn(CARD, "mt-7 overflow-hidden text-left")}>
        {steps.map((s, i) => (
          <motion.li
            key={s.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 + i * 0.1 }}
            className="relative flex items-center gap-3 px-4 py-3.5"
          >
            {i > 0 ? (
              <span
                aria-hidden="true"
                className="absolute top-0 right-0 left-4 h-px bg-[var(--ios-sep)]"
              />
            ) : null}
            {s.state === "done" ? (
              <CircleCheck aria-hidden="true" className="size-6 text-[#34c759]" />
            ) : s.state === "now" ? (
              <Clock aria-hidden="true" className="size-6 text-[#c93400]" />
            ) : (
              <span className="size-6 rounded-full border-2 border-[var(--ios-tertiary)]" />
            )}
            <span
              className={cn(
                "text-[16px]",
                s.state === "next"
                  ? "text-[var(--ios-secondary)]"
                  : "font-medium text-[var(--ios-label)]",
              )}
            >
              {s.label}
            </span>
            {s.state === "now" ? (
              <span className="ml-auto text-[13px] font-semibold text-[#c93400]">
                Usually within a day
              </span>
            ) : null}
          </motion.li>
        ))}
      </ol>
      <div className="mt-8">
        <Primary onClick={open}>Open my dashboard</Primary>
      </div>
    </div>
  );
}

function Dashboard({
  a,
  approved,
  stats,
  approve,
  edit,
  upgrade,
}: {
  a: Answers;
  approved: boolean;
  stats: DailyStat[] | null;
  approve: () => void;
  edit: () => void;
  upgrade: () => void;
}) {
  const checks = useMemo(
    () => [
      { label: "Business details", done: true },
      { label: "Phone verified", done: true },
      { label: "Ad photo", done: Boolean(a.photo) },
      { label: "Description", done: a.description.trim().length > 20 },
      { label: "3 or more services", done: a.services.length >= 3 },
      { label: "Insurance certificate", done: a.coi },
      { label: "Google reviews linked", done: a.google },
      { label: "Logo", done: false },
    ],
    [a],
  );
  const score = Math.round((checks.filter((c) => c.done).length / checks.length) * 100);

  return (
    <div className="space-y-6">
      <header className="flex items-start gap-4 px-1">
        <Monogram name={a.name} size={60} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] leading-[1.1] font-bold tracking-[-0.025em] text-[var(--ios-label)] sm:text-[34px]">
            {a.name}
          </h1>
          <p className="mt-0.5 text-[15px] text-[var(--ios-secondary)]">
            {a.trade} · {a.towns.map(townName).join(", ")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <ReviewCapsule review={approved ? "approved" : "waiting"} />
            <PlanCapsule plan={a.plan} />
          </div>
        </div>
      </header>

      {!approved ? (
        <div className={cn(CARD, "flex flex-wrap items-center gap-3 px-4 py-3.5")}>
          <p className="min-w-0 flex-1 text-[15px] text-[var(--ios-label)]">
            Home Hub is reviewing your business. In practice mode you can skip ahead.
          </p>
          <motion.button
            type="button"
            onClick={approve}
            whileTap={{ scale: 0.96 }}
            className="h-10 rounded-full px-5 text-[15px] font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
            style={{ background: "#34c759" }}
          >
            Approve me (practice)
          </motion.button>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          {/* profile strength */}
          <section className={cn(CARD, "flex flex-wrap items-center gap-5 p-5")}>
            <Ring value={score} />
            <div className="min-w-0 flex-1">
              <p className="text-[19px] font-bold text-[var(--ios-label)]">Profile strength</p>
              <p className="text-[15px] text-[var(--ios-secondary)]">
                {score === 100
                  ? "Your profile is complete."
                  : `Finish ${checks.filter((c) => !c.done).length} more to stand out.`}
              </p>
              <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
                {checks.map((c) => (
                  <li key={c.label} className="flex items-center gap-2 text-[14px]">
                    {c.done ? (
                      <CircleCheck aria-hidden="true" className="size-4 text-[#34c759]" />
                    ) : (
                      <span className="size-4 rounded-full border-2 border-[var(--ios-tertiary)]" />
                    )}
                    <span
                      className={c.done ? "text-[var(--ios-label)]" : "text-[var(--ios-secondary)]"}
                    >
                      {c.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <motion.button
              type="button"
              onClick={edit}
              whileTap={{ scale: 0.96 }}
              className="h-10 rounded-full px-5 text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
              style={{ background: "#e8f0ff", color: "#0338c0" }}
            >
              Edit profile
            </motion.button>
          </section>

          {/* stats */}
          <section>
            <h2 className="mb-2 px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
              Your stats {approved ? "· sample numbers" : ""}
            </h2>
            {approved && stats ? (
              <ListingStats listings={[]} business preloaded={stats} surface={false} />
            ) : (
              <p
                className={cn(
                  CARD,
                  "px-4 py-8 text-center text-[15px] text-[var(--ios-secondary)]",
                )}
              >
                Your views, profile opens and calls show up here once you’re live.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <h2 className="px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
            Your card
          </h2>
          <CardPreview
            name={a.name}
            trade={a.trade}
            description={a.description}
            phone={a.phone}
            website={a.website}
            adUrl={a.photo}
            plan={a.plan}
            licensed={Boolean(a.license)}
            insured={a.insured}
          />
          {a.plan !== "spotlight" ? (
            <button
              type="button"
              onClick={upgrade}
              className={cn(
                CARD,
                "flex w-full items-center gap-3 p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]",
              )}
            >
              <ShieldCheck
                aria-hidden="true"
                className="size-6 shrink-0"
                style={{ color: PLAN_TINTS.spotlight }}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold text-[var(--ios-label)]">
                  Get the #1 spot
                </span>
                <span className="block text-[13px] text-[var(--ios-secondary)]">
                  Spotlight: only one {a.trade.toLowerCase()} pro per town
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="size-5 text-[var(--ios-tertiary)]" />
            </button>
          ) : null}
          <p className="px-4 text-[13px] text-[var(--ios-secondary)]">
            This is practice mode. The real panel is at{" "}
            <Link href="/pros/panel" className="font-semibold" style={{ color: BLUE }}>
              /pros/panel
            </Link>
            .
          </p>
        </aside>
      </div>
    </div>
  );
}

export function Ring({ value }: { value: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-24 shrink-0">
      <svg viewBox="0 0 80 80" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(16,32,74,0.1)" strokeWidth="8" />
        <motion.circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke={BLUE}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - value / 100) }}
          transition={{ type: "spring", bounce: 0, duration: 1 }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[22px] font-bold text-[var(--ios-label)] tabular-nums">
        {value}%
      </span>
    </div>
  );
}

export function GoogleG() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23 12.2c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5z"
      />
      <path
        fill="#34A853"
        d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1a6.9 6.9 0 0 1-6.5-4.8H1.7v3A11.5 11.5 0 0 0 12 23.5z"
      />
      <path fill="#FBBC05" d="M5.5 14.1a6.9 6.9 0 0 1 0-4.4v-3H1.7a11.5 11.5 0 0 0 0 10.4l3.8-3z" />
      <path
        fill="#EA4335"
        d="M12 5.4c1.7 0 3.3.6 4.5 1.8l3.3-3.3A11.5 11.5 0 0 0 1.7 6.7l3.8 3A6.9 6.9 0 0 1 12 5.4z"
      />
    </svg>
  );
}

export function AppleLogo() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
      <path d="M16.4 12.6c0-2.5 2-3.7 2.1-3.8-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.8-1.1-2.9-4.2zM13.9 5.2c.7-.8 1.2-2 1-3.2-1 .1-2.3.7-3 1.5-.7.7-1.2 1.9-1.1 3.1 1.2.1 2.3-.6 3.1-1.4z" />
    </svg>
  );
}
