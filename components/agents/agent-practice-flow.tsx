"use client";

import {
  ArrowLeft,
  Bath,
  BedDouble,
  BadgeCheck,
  Building2,
  Camera,
  Check,
  ChevronRight,
  CircleCheck,
  Clock,
  House,
  ImagePlus,
  MessageSquare,
  Minus,
  Phone,
  Plus,
  RotateCcw,
  Ruler,
  Search,
  Star,
  TriangleAlert,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { useMemo, useRef, useState, type ReactNode } from "react";

import { ListingStats } from "@/components/agents/listing-stats";
import { BasicArt, FeaturedArt, SpotlightArt } from "@/components/pricing/tier-art";
import {
  AccountStep,
  BLUE,
  Chip,
  Field,
  Primary,
  Ring,
  Screen,
  ServiceAreaMap,
  SPRING,
  Stepper,
  TOWN_NAMES,
  ToggleRow,
  VerifyStep,
} from "@/components/pros/signup-flow";
import { CARD, INPUT, Monogram, Segmented, townName } from "@/components/pros/ui";
import { fairHousingFlags, listedBy, money } from "@/lib/agent-proto/rules";
import type { DailyStat } from "@/lib/agent-proto/store";
import type { Listing, PropertyType, StandardStatus } from "@/lib/agent-proto/types";
import { PROPERTY_TYPES } from "@/lib/agent-proto/types";
import { cities } from "@/lib/data/home-showcase";
import { cn } from "@/lib/utils";

/**
 * Practice sign-up for real estate agents, at /agents/signup. Modelled on how
 * Zillow, Realtor.com and Homes.com onboard agents: role, license lookup,
 * account, phone code, brokerage, areas and specialties, profile, first
 * listing, plan, review, then "license check" and a dashboard. Owners selling
 * their own home ("For sale by owner") get a shorter path: account, phone,
 * listing, plan, review, then an ownership check.
 *
 * Everything is pre-filled and nothing is saved or sent. The real agent panel
 * (Supabase-backed) is /agents/panel.
 */

const STEPS = [
  "role",
  "license",
  "account",
  "verify",
  "brokerage",
  "areas",
  "profile",
  "listing",
  "plan",
  "review",
] as const;
type Step = (typeof STEPS)[number];

/** Owners selling their own home skip the license, brokerage and agent-profile steps. */
const OWNER_STEPS: readonly Step[] = ["role", "account", "verify", "listing", "plan", "review"];
type Phase = Step | "done" | "dashboard";

type Role = "agent" | "team" | "broker" | "owner";
type AgentPlan = "free" | "listing" | "agent";

type Photo = { id: string; url: string };

type Answers = {
  role: Role;
  zip: string;
  name: string;
  license: string;
  email: string;
  phone: string;
  brokerage: string;
  officePhone: string;
  broker: string;
  brokerOk: boolean;
  towns: string[];
  specialties: string[];
  headshot: string | null;
  bio: string;
  years: number;
  languages: string[];
  designations: string[];
  // first listing
  skipListing: boolean;
  address: string;
  town: string;
  price: number;
  beds: number;
  baths: number;
  sqft: number;
  type: PropertyType;
  remarks: string;
  mls: string;
  photos: Photo[];
  sellerOk: boolean;
  plan: AgentPlan;
};

const SPECIALTIES = [
  "Buyers",
  "Sellers",
  "First-time buyers",
  "Relocation",
  "New construction",
  "Luxury",
  "Land & acreage",
  "Investors",
  "Military / VA",
  "Downsizing",
];
const LANGUAGES = ["English", "Spanish", "Vietnamese", "Korean", "Cherokee", "ASL"];
const DESIGNATIONS = ["ABR", "CRS", "GRI", "SRES", "MRP", "e-PRO", "Broker"];

function sampleAnswers(): Answers {
  return {
    role: "agent",
    zip: "74012",
    name: "Ashley Moreno",
    license: "178204",
    email: "ashley@redbudrealty.com",
    phone: "(918) 555-0148",
    brokerage: "Redbud Realty Group",
    officePhone: "(918) 555-0100",
    broker: "Dana Whitfield",
    brokerOk: true,
    towns: ["broken-arrow"],
    specialties: ["Buyers", "Sellers", "First-time buyers"],
    headshot: null,
    bio: "Broken Arrow native helping families buy and sell across the Tulsa metro for 9 years.",
    years: 9,
    languages: ["English", "Spanish"],
    designations: ["ABR"],
    skipListing: false,
    address: "1417 W Juniper St",
    town: "broken-arrow",
    price: 339_900,
    beds: 4,
    baths: 3,
    sqft: 2412,
    type: "Single family",
    remarks:
      "Bright open kitchen with quartz counters, a covered patio and a three-car garage. Walk to the park and trail.",
    mls: "",
    photos: [1, 2, 3, 4, 5, 6].map((n) => ({
      id: `h${n}`,
      url: `/broken-arrow/house-${n}.jpg`,
    })),
    sellerOk: true,
    plan: "listing",
  };
}

/** Owners get their own sample name and contact; agents get Ashley back. */
function withRole(s: Answers, role: Role): Answers {
  const base = sampleAnswers();
  if (role === "owner") {
    return {
      ...s,
      role,
      name: "Laura Jensen",
      email: "laura.jensen@example.com",
      phone: "(918) 555-0163",
      skipListing: false,
      plan: s.plan === "agent" ? "listing" : s.plan,
    };
  }
  const wasOwner = s.role === "owner";
  return {
    ...s,
    role,
    ...(wasOwner ? { name: base.name, email: base.email, phone: base.phone } : {}),
  };
}

/** Deterministic sample numbers for the practice dashboard. */
function sampleStats(key: string): DailyStat[] {
  let seed = 0;
  for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" });
  const now = Date.now();
  return Array.from({ length: 91 }, (_, i) => {
    const day = fmt.format(new Date(now - (90 - i) * 86_400_000));
    const weekend = [0, 6].includes(new Date(`${day}T12:00:00Z`).getUTCDay());
    const impressions = Math.round((60 + rand() * 70) * (weekend ? 1.4 : 1));
    const views = Math.round(impressions * (0.12 + rand() * 0.1));
    return {
      listingId: key,
      day,
      impressions,
      views,
      calls: rand() < 0.35 ? 1 + Math.floor(rand() * 2) : 0,
      texts: rand() < 0.3 ? 1 : 0,
      emails: rand() < 0.15 ? 1 : 0,
    };
  });
}

const PRACTICE_KEY = "practice-listing";

export function AgentPracticeFlow({ initialRole = "agent" }: { initialRole?: Role }) {
  const [phase, setPhase] = useState<Phase>("role");
  const [dir, setDir] = useState(1);
  const [a, setA] = useState<Answers>(() => withRole(sampleAnswers(), initialRole));
  const [approved, setApproved] = useState(false);
  const [status, setStatus] = useState<StandardStatus>("Active");
  const [stats, setStats] = useState<DailyStat[] | null>(null);

  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((s) => ({ ...s, [k]: v }));
  const setContact = (k: "email" | "phone", v: string) => set(k, v);

  const steps = a.role === "owner" ? OWNER_STEPS : STEPS;
  const index = steps.indexOf(phase as Step);
  const go = (to: Phase) => {
    const from = steps.indexOf(phase as Step);
    const n = steps.indexOf(to as Step);
    setDir(n === -1 || n > from ? 1 : -1);
    setPhase(to);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const next = () => go(index >= steps.length - 1 ? "done" : steps[index + 1]!);
  const back = () => index > 0 && go(steps[index - 1]!);
  const restart = () => {
    setA(withRole(sampleAnswers(), a.role));
    setApproved(false);
    setStatus("Active");
    setStats(null);
    setDir(-1);
    setPhase("role");
  };
  const approve = () => {
    setStats(sampleStats(PRACTICE_KEY));
    setApproved(true);
  };

  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <div className="hh-apple overflow-x-clip bg-[var(--ios-bg)] pb-24">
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
                  aria-valuemax={steps.length}
                  aria-valuenow={index + 1}
                >
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: BLUE }}
                    animate={{ width: `${((index + 1) / steps.length) * 100}%` }}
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
              {phase === "role" ? (
                <RoleStep
                  a={a}
                  set={set}
                  next={next}
                  pick={(role) => setA((s) => withRole(s, role))}
                />
              ) : phase === "license" ? (
                <LicenseStep a={a} set={set} next={next} />
              ) : phase === "account" ? (
                a.role === "owner" ? (
                  <AccountStep
                    a={{ ...a, name: "your listing" }}
                    set={setContact}
                    next={next}
                    eyebrow="Step 2"
                    kind="Your"
                  />
                ) : (
                  <AccountStep a={a} set={setContact} next={next} kind="Work" />
                )
              ) : phase === "verify" ? (
                <VerifyStep
                  a={a}
                  set={setContact}
                  next={next}
                  kind="Mobile"
                  eyebrow={a.role === "owner" ? "Step 3" : undefined}
                />
              ) : phase === "brokerage" ? (
                <BrokerageStep a={a} set={set} next={next} />
              ) : phase === "areas" ? (
                <AreasStep a={a} set={set} next={next} />
              ) : phase === "profile" ? (
                <ProfileStep a={a} set={set} next={next} />
              ) : phase === "listing" ? (
                <ListingStep a={a} set={set} next={next} />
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
                  approve={approve}
                  stats={stats}
                  status={status}
                  setStatus={setStatus}
                  go={go}
                  addListing={() => {
                    set("skipListing", false);
                    go("listing");
                  }}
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

type StepProps = {
  a: Answers;
  set: <K extends keyof Answers>(k: K, v: Answers[K]) => void;
  next: () => void;
};

const toggleIn = (list: string[], v: string) =>
  list.includes(v) ? list.filter((x) => x !== v) : [...list, v];

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="mb-2 px-1 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
      {children}
    </p>
  );
}

function Sep() {
  return (
    <span aria-hidden="true" className="absolute top-0 right-0 left-4 h-px bg-[var(--ios-sep)]" />
  );
}

const ROLES: { value: Role; title: string; line: string; Icon: typeof UserRound }[] = [
  { value: "agent", title: "Agent", line: "I list and sell homes", Icon: UserRound },
  { value: "team", title: "Team lead", line: "I run a team of agents", Icon: Users },
  { value: "broker", title: "Broker", line: "I manage a brokerage", Icon: Building2 },
  { value: "owner", title: "For sale by owner", line: "I’m selling my own home", Icon: House },
];

function RoleStep({ a, set, next, pick }: StepProps & { pick: (role: Role) => void }) {
  const owner = a.role === "owner";
  return (
    <Screen
      eyebrow={owner ? "For homeowners" : "For real estate agents"}
      title={owner ? "Sell your home yourself" : "Put your listings in front of your town"}
      sub={
        owner
          ? "List your home free, no agent needed. Buyers call and text you directly."
          : "Free to post. Buyers call and text you directly, and leads are never sold to other agents."
      }
      onNext={next}
      cta="Get started"
      note={
        owner
          ? "Takes about 2 minutes. No license needed."
          : "Takes about 4 minutes. You’ll need your Oklahoma license number."
      }
    >
      <div
        role="radiogroup"
        aria-label="Your role"
        className="grid gap-3 sm:grid-cols-2 md:grid-cols-4"
      >
        {ROLES.map(({ value, title, line, Icon }) => {
          const on = a.role === value;
          return (
            <motion.button
              key={value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => pick(value)}
              whileTap={{ scale: 0.96 }}
              className={cn(
                CARD,
                "relative flex items-center gap-3 p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0] sm:flex-col sm:items-start",
              )}
            >
              {on ? (
                <motion.span
                  layoutId="hh-role-ring"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[22px]"
                  style={{ boxShadow: `inset 0 0 0 2.5px ${BLUE}` }}
                />
              ) : null}
              <span
                className={cn(
                  "grid size-11 shrink-0 place-items-center rounded-full transition-colors",
                  on ? "text-white" : "bg-[#e8f0ff] text-[#0338c0]",
                )}
                style={on ? { background: BLUE } : undefined}
              >
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span>
                <span className="block text-[17px] font-bold text-[var(--ios-label)]">{title}</span>
                <span className="block text-[14px] text-[var(--ios-secondary)]">{line}</span>
              </span>
            </motion.button>
          );
        })}
      </div>
      <div className={cn(CARD, "overflow-hidden")}>
        <Field
          label={owner ? "ZIP code of the home you’re selling" : "ZIP code where you sell the most"}
          first
        >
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

function LicenseStep({ a, set, next }: StepProps) {
  const [q, setQ] = useState(a.name);
  const results = [
    {
      name: a.name,
      license: a.license,
      kind: "Sales Associate",
      active: true,
      brokerage: a.brokerage,
      expires: "Jun 30, 2027",
    },
    {
      name: `${a.name.split(" ")[0]} Moreno-Price`,
      license: "151877",
      kind: "Sales Associate",
      active: false,
      brokerage: "None on file",
      expires: "Expired",
    },
  ];
  return (
    <Screen
      eyebrow="Step 2"
      title="Find your Oklahoma license"
      sub="We match you with the Oklahoma Real Estate Commission’s public lookup, so buyers know you’re licensed."
      onNext={next}
      cta="This is me"
    >
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-[var(--ios-secondary)]"
        />
        <input
          aria-label="Your name or license number"
          className="h-[52px] w-full rounded-[14px] bg-white pr-4 pl-12 text-[17px] text-[var(--ios-label)] shadow-[0_0_0_1px_rgba(16,32,74,0.1)] outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <div className={cn(CARD, "overflow-hidden")}>
        {results.map((r, i) => {
          const on = r.active && a.license === r.license;
          return (
            <button
              key={r.license}
              type="button"
              disabled={!r.active}
              aria-pressed={on}
              onClick={() => set("license", r.license)}
              className="relative flex w-full items-center gap-3 px-4 py-3.5 text-left outline-none focus-visible:bg-black/5 disabled:cursor-not-allowed disabled:opacity-55"
            >
              {i > 0 ? <Sep /> : null}
              <Monogram name={r.name} size={42} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-[17px] font-semibold text-[var(--ios-label)]">
                    {r.name}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-bold",
                      r.active ? "bg-[#e6f6ea] text-[#1d6b31]" : "bg-[#f1f1f4] text-[#6c6c70]",
                    )}
                  >
                    {r.active ? "Active" : "Inactive"}
                  </span>
                </span>
                <span className="block text-[14px] text-[var(--ios-secondary)]">
                  {r.kind} · License #{r.license} · {r.brokerage}
                </span>
                <span className="block text-[13px] text-[var(--ios-tertiary)]">
                  Expires {r.expires}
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
      </div>
      <p className="px-1 text-[13px] text-[var(--ios-secondary)]">
        Only active licenses can post. The Home Hub team double-checks before your first listing
        goes up.
      </p>
    </Screen>
  );
}

function BrokerageStep({ a, set, next }: StepProps) {
  return (
    <Screen
      eyebrow="Step 5"
      title="Your brokerage"
      sub="Oklahoma requires your brokerage’s name on every listing you advertise. We add it for you."
      onNext={next}
    >
      <div className={cn(CARD, "overflow-hidden")}>
        <Field label="Brokerage name" first>
          <input
            className={INPUT}
            value={a.brokerage}
            onChange={(e) => set("brokerage", e.target.value)}
          />
        </Field>
        <Field label="Office phone">
          <input
            className={INPUT}
            type="tel"
            value={a.officePhone}
            onChange={(e) => set("officePhone", e.target.value)}
          />
        </Field>
        <Field label="Managing broker">
          <input
            className={INPUT}
            value={a.broker}
            onChange={(e) => set("broker", e.target.value)}
          />
        </Field>
        <div className="relative">
          <Sep />
          <ToggleRow
            first
            label="My broker is OK with me posting on Home Hub"
            hint="Your broker approves where your listings are advertised"
            on={a.brokerOk}
            onChange={(v) => set("brokerOk", v)}
          />
        </div>
      </div>
      <div className={cn(CARD, "px-4 py-3.5")}>
        <p className="text-[13px] font-semibold text-[var(--ios-secondary)]">
          How your listings will be labeled
        </p>
        <p className="mt-1 text-[16px] font-medium text-[var(--ios-label)]">
          {listedBy(a.name, a.brokerage || "Your brokerage")}
        </p>
      </div>
    </Screen>
  );
}

function AreasStep({ a, set, next }: StepProps) {
  const toggle = (t: string) => set("towns", toggleIn(a.towns, t));
  return (
    <Screen
      eyebrow="Step 6"
      title="Where do you sell?"
      sub="You’ll be listed as a local agent on each town’s page."
      onNext={next}
    >
      <div className={cn(CARD, "overflow-hidden")}>
        <div className="relative isolate aspect-[4/3] bg-[#e8f0ff] sm:aspect-[16/10]">
          <ServiceAreaMap towns={a.towns} names={TOWN_NAMES} miles={0} onToggle={toggle} />
          <span className="pointer-events-none absolute top-3 left-3 z-[500] rounded-full bg-white/90 px-3 py-1 text-[13px] font-semibold text-[var(--ios-label)] shadow backdrop-blur">
            {a.towns.length} {a.towns.length === 1 ? "town" : "towns"}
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
      <div>
        <SectionLabel>What you’re known for</SectionLabel>
        <div className="flex flex-wrap gap-2">
          {SPECIALTIES.map((s) => (
            <Chip
              key={s}
              on={a.specialties.includes(s)}
              onClick={() => set("specialties", toggleIn(a.specialties, s))}
            >
              {s}
            </Chip>
          ))}
        </div>
      </div>
    </Screen>
  );
}

function ProfileStep({ a, set, next }: StepProps) {
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<string | null>(null);
  const pick = (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const r = img.naturalWidth / img.naturalHeight;
      setNote(
        Math.abs(r - 1) > 0.05
          ? `This photo is ${img.naturalWidth} × ${img.naturalHeight}. We cropped it to a square, so make sure your face is centered.`
          : img.naturalWidth < 600
            ? `Small photo (${img.naturalWidth} × ${img.naturalHeight}). Use at least 600 × 600 so it stays sharp.`
            : null,
      );
      if (a.headshot?.startsWith("blob:")) URL.revokeObjectURL(a.headshot);
      set("headshot", url);
    };
    img.src = url;
  };
  return (
    <Screen
      eyebrow="Step 7"
      title="Your agent profile"
      sub="A friendly headshot and a short bio make buyers far more likely to reach out."
      onNext={next}
    >
      <div className={cn(CARD, "flex flex-col items-center gap-3 p-5 text-center")}>
        <div className="relative">
          <Monogram name={a.name} logoUrl={a.headshot} size={112} />
          <motion.button
            type="button"
            onClick={() => input.current?.click()}
            whileTap={{ scale: 0.9 }}
            aria-label="Choose a headshot"
            className="absolute right-0 bottom-0 grid size-9 place-items-center rounded-full text-white shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0] focus-visible:ring-offset-2"
            style={{ background: BLUE }}
          >
            <Camera aria-hidden="true" className="size-4" />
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
        <div>
          <p className="text-[14px] font-semibold text-[var(--ios-label)]">
            Headshot: square (1:1), at least 600 × 600 pixels
          </p>
          <p className="text-[13px] text-[var(--ios-secondary)]">
            Face centered, plain background, smiling. No logos or text.
          </p>
        </div>
        {note ? (
          <p className="flex items-start gap-1.5 rounded-[10px] bg-[#fbf1de] px-3 py-2 text-left text-[13px] font-medium text-[#8a5a00]">
            <TriangleAlert aria-hidden="true" className="mt-px size-4 shrink-0" /> {note}
          </p>
        ) : null}
      </div>
      <div className={cn(CARD, "overflow-hidden")}>
        <Field label="Short bio" first>
          <textarea
            className={cn(INPUT, "min-h-[84px] resize-y")}
            maxLength={280}
            value={a.bio}
            onChange={(e) => set("bio", e.target.value)}
          />
        </Field>
        <div className="relative flex items-center justify-between px-4 py-3.5">
          <Sep />
          <span className="text-[16px] font-medium text-[var(--ios-label)]">Years selling</span>
          <span className="flex items-center gap-3">
            <Stepper label="Fewer years" onClick={() => set("years", Math.max(0, a.years - 1))}>
              <Minus aria-hidden="true" className="size-4" />
            </Stepper>
            <span className="w-8 text-center text-[20px] font-bold tabular-nums">{a.years}</span>
            <Stepper label="More years" onClick={() => set("years", Math.min(60, a.years + 1))}>
              <Plus aria-hidden="true" className="size-4" />
            </Stepper>
          </span>
        </div>
      </div>
      <div>
        <SectionLabel>Languages</SectionLabel>
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((l) => (
            <Chip
              key={l}
              on={a.languages.includes(l)}
              onClick={() => set("languages", toggleIn(a.languages, l))}
            >
              {l}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <SectionLabel>Designations</SectionLabel>
        <div className="flex flex-wrap gap-2">
          {DESIGNATIONS.map((d) => (
            <Chip
              key={d}
              on={a.designations.includes(d)}
              onClick={() => set("designations", toggleIn(a.designations, d))}
            >
              {d}
            </Chip>
          ))}
        </div>
      </div>
    </Screen>
  );
}

function NumberField({
  label,
  value,
  onChange,
  prefix,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  prefix?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-semibold text-[var(--ios-secondary)]">
        {label}
      </span>
      <span className="relative block">
        {prefix ? (
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[16px] text-[var(--ios-secondary)]">
            {prefix}
          </span>
        ) : null}
        <input
          className={cn(INPUT, prefix && "pl-7", "tabular-nums")}
          inputMode="numeric"
          value={value ? value.toLocaleString("en-US") : ""}
          onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "")) || 0)}
        />
      </span>
    </label>
  );
}

function ListingStep({ a, set, next }: StepProps) {
  const input = useRef<HTMLInputElement>(null);
  const flags = fairHousingFlags(a.remarks);
  const add = (files: FileList | null) => {
    if (!files) return;
    const more = [...files].slice(0, 40 - a.photos.length).map((f, i) => ({
      id: `u${Date.now()}-${i}`,
      url: URL.createObjectURL(f),
    }));
    set("photos", [...a.photos, ...more]);
  };
  const makeCover = (id: string) => {
    const p = a.photos.find((x) => x.id === id);
    if (p) set("photos", [p, ...a.photos.filter((x) => x.id !== id)]);
  };
  const owner = a.role === "owner";
  return (
    <Screen
      eyebrow={owner ? "Step 4" : "Step 8"}
      title={owner ? "List your home" : "Post your first listing"}
      sub={
        owner
          ? "Photos, price and details. Buyers call and text you, not an agent."
          : "Add one now so your profile has something to show. You can skip this and add it later."
      }
      onNext={() => {
        set("skipListing", false);
        next();
      }}
      cta="Add this listing"
      note={
        owner ? undefined : (
          <button
            type="button"
            onClick={() => {
              set("skipListing", true);
              next();
            }}
            className="font-semibold outline-none focus-visible:underline"
            style={{ color: BLUE }}
          >
            Skip, I’ll add one later
          </button>
        )
      }
    >
      <div>
        <SectionLabel>Photos · {a.photos.length} of 40 · first one is the cover</SectionLabel>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          <AnimatePresence initial={false}>
            {a.photos.map((p, i) => (
              <motion.div
                key={p.id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className={cn(
                  "group relative overflow-hidden rounded-[14px] bg-white",
                  i === 0 ? "col-span-2 row-span-2" : "aspect-[4/3]",
                )}
              >
                <button
                  type="button"
                  onClick={() => makeCover(p.id)}
                  aria-label={i === 0 ? "Cover photo" : "Make this the cover photo"}
                  className="block size-full outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
                  <img src={p.url} alt="" className="size-full object-cover" />
                </button>
                {i === 0 ? (
                  <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2.5 py-0.5 text-[12px] font-semibold text-white backdrop-blur">
                    Cover
                  </span>
                ) : null}
                <button
                  type="button"
                  aria-label="Remove photo"
                  onClick={() =>
                    set(
                      "photos",
                      a.photos.filter((x) => x.id !== p.id),
                    )
                  }
                  className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-black/55 text-white backdrop-blur outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
          {a.photos.length < 40 ? (
            <motion.button
              type="button"
              layout
              onClick={() => input.current?.click()}
              whileTap={{ scale: 0.95 }}
              className="grid aspect-[4/3] place-items-center rounded-[14px] border-2 border-dashed border-[#0449f0]/35 bg-white text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
              style={{ color: BLUE }}
            >
              <span className="flex flex-col items-center gap-1">
                <ImagePlus aria-hidden="true" className="size-6" /> Add photos
              </span>
            </motion.button>
          ) : null}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
        <p className="mt-2 px-1 text-[13px] text-[var(--ios-secondary)]">
          Wide (landscape) photos look best. Tap a photo to make it the cover.
        </p>
      </div>

      <div className={cn(CARD, "overflow-hidden")}>
        <Field label="Street address" first>
          <input
            className={INPUT}
            value={a.address}
            onChange={(e) => set("address", e.target.value)}
          />
        </Field>
        <div className="relative grid grid-cols-2 gap-3 px-4 py-3">
          <Sep />
          <label className="block">
            <span className="mb-1 block text-[13px] font-semibold text-[var(--ios-secondary)]">
              Town
            </span>
            <select className={INPUT} value={a.town} onChange={(e) => set("town", e.target.value)}>
              {cities.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <NumberField label="Price" prefix="$" value={a.price} onChange={(v) => set("price", v)} />
        </div>
        <div className="relative grid grid-cols-3 gap-3 px-4 py-3">
          <Sep />
          <NumberField label="Beds" value={a.beds} onChange={(v) => set("beds", v)} />
          <NumberField label="Baths" value={a.baths} onChange={(v) => set("baths", v)} />
          <NumberField label="Sq ft" value={a.sqft} onChange={(v) => set("sqft", v)} />
        </div>
        <div className="relative px-4 py-3">
          <Sep />
          <span className="mb-2 block text-[13px] font-semibold text-[var(--ios-secondary)]">
            Home type
          </span>
          <div className="flex flex-wrap gap-2">
            {PROPERTY_TYPES.map((t) => (
              <Chip key={t} on={a.type === t} onClick={() => set("type", t)}>
                {t}
              </Chip>
            ))}
          </div>
        </div>
        <Field label="Describe the home">
          <textarea
            className={cn(INPUT, "min-h-[96px] resize-y")}
            maxLength={1000}
            value={a.remarks}
            onChange={(e) => set("remarks", e.target.value)}
          />
        </Field>
        <AnimatePresence initial={false}>
          {flags.length ? (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden px-4"
            >
              <div className="mb-3 rounded-[10px] bg-[#fbf1de] px-3 py-2 text-[13px] text-[#8a5a00]">
                <p className="flex items-center gap-1.5 font-semibold">
                  <TriangleAlert aria-hidden="true" className="size-4" /> Fair housing check
                </p>
                {flags.map((f) => (
                  <p key={f.phrase} className="mt-1">
                    “{f.phrase}”: {f.tip}
                  </p>
                ))}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
        {owner ? null : (
          <Field label="MLS number (if it’s on the MLS)">
            <input
              className={INPUT}
              placeholder="Optional"
              value={a.mls}
              onChange={(e) => set("mls", e.target.value)}
            />
          </Field>
        )}
        <div className="relative">
          <Sep />
          <ToggleRow
            first
            label={owner ? "I own this home" : "The seller agreed to advertise this home"}
            hint={
              owner
                ? "You’re on the deed, or have every owner’s written OK"
                : "You have the seller’s written OK and your broker’s approval"
            }
            on={a.sellerOk}
            onChange={(v) => set("sellerOk", v)}
          />
        </div>
      </div>
      <p className="px-1 text-[13px] text-[var(--ios-secondary)]">
        Try typing “perfect for young families” in the description to see the fair housing check.
      </p>
    </Screen>
  );
}

const PLAN_CARDS: {
  plan: AgentPlan;
  name: string;
  price: string;
  line: string;
  tint: string;
  Art: () => ReactNode;
}[] = [
  {
    plan: "free",
    name: "Free",
    price: "$0",
    line: "Post listings, your agent profile and listing stats",
    tint: "#007aff",
    Art: BasicArt,
  },
  {
    plan: "listing",
    name: "Featured Listing",
    price: "$19/listing/mo",
    line: "Your home shows first in the town’s For Sale section",
    tint: "#34c759",
    Art: FeaturedArt,
  },
  {
    plan: "agent",
    name: "Featured Agent",
    price: "$49/mo",
    line: "Top of the town’s agent list with a badge, every listing featured",
    tint: "#7d3cf0",
    Art: SpotlightArt,
  },
];

function PlanStep({ a, set, next }: StepProps) {
  const owner = a.role === "owner";
  const cards = owner
    ? PLAN_CARDS.filter((c) => c.plan !== "agent").map((c) =>
        c.plan === "free" ? { ...c, line: "Post your home with photos and listing stats" } : c,
      )
    : PLAN_CARDS;
  return (
    <Screen
      eyebrow={owner ? "Step 5" : "Step 9"}
      title="Pick your plan"
      sub={
        owner
          ? "Posting is always free. Feature your home when you want more eyes."
          : "Posting is always free. Feature a listing or yourself when you want more eyes."
      }
      onNext={next}
      note="Sample prices, not final. No card today. Cancel any time."
    >
      <div role="radiogroup" aria-label="Plan" className="space-y-3">
        {cards.map(({ plan, name, price, line, tint, Art }) => {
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
                  layoutId="hh-agent-plan-ring"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 rounded-[22px]"
                  style={{ boxShadow: `inset 0 0 0 2.5px ${tint}` }}
                />
              ) : null}
              <span className="w-[38%] shrink-0 sm:w-[34%]">
                <Art />
              </span>
              <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 p-4">
                <span className="flex items-center gap-2">
                  <span className="text-[18px] font-bold text-[var(--ios-label)]">{name}</span>
                  {plan === "listing" ? (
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

/* ------------------------------------------------------------------ */
/* previews                                                            */

function AgentCard({ a, verified }: { a: Answers; verified: boolean }) {
  return (
    <div className={cn(CARD, "p-5")}>
      <div className="flex items-center gap-4">
        <Monogram name={a.name} logoUrl={a.headshot} size={64} />
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[19px] font-bold text-[var(--ios-label)]">
            <span className="truncate">{a.name}</span>
            {verified ? (
              <BadgeCheck aria-label="License checked" className="size-5 shrink-0 text-[#0449f0]" />
            ) : null}
          </p>
          <p className="truncate text-[14px] text-[var(--ios-secondary)]">{a.brokerage}</p>
          <p className="text-[13px] text-[var(--ios-secondary)]">
            {a.years} years · {a.towns.map(townName).join(", ")}
          </p>
        </div>
      </div>
      {a.bio ? (
        <p className="mt-3 text-[14px] leading-relaxed text-[var(--ios-label)]">{a.bio}</p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {[...a.specialties, ...a.designations].slice(0, 6).map((s) => (
          <span
            key={s}
            className="rounded-full bg-[var(--ios-bg)] px-2.5 py-1 text-[12px] font-semibold text-[var(--ios-label)]"
          >
            {s}
          </span>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <span className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#34c759] text-[14px] font-semibold text-white">
          <Phone aria-hidden="true" className="size-4" /> Call
        </span>
        <span className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#e8f0ff] text-[14px] font-semibold text-[#0338c0]">
          <MessageSquare aria-hidden="true" className="size-4" /> Text
        </span>
      </div>
    </div>
  );
}

function ListingCard({ a, status = "Active" }: { a: Answers; status?: StandardStatus }) {
  const featured = a.plan !== "free";
  return (
    <div className={cn(CARD, "overflow-hidden")}>
      <div className="relative aspect-[4/3] bg-[var(--ios-bg)]">
        {a.photos[0] ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview
          <img src={a.photos[0].url} alt="" className="absolute inset-0 size-full object-cover" />
        ) : null}
        <span className="absolute top-3 left-3 flex gap-1.5">
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[12px] font-bold text-white",
              status === "Active"
                ? "bg-[#248a3d]"
                : status === "Pending"
                  ? "bg-[#c93400]"
                  : "bg-[#d70015]",
            )}
          >
            {status === "Closed" ? "Sold" : status === "Active" ? "For sale" : "Pending"}
          </span>
          {a.role === "owner" ? (
            <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[12px] font-bold text-[var(--ios-label)]">
              By owner
            </span>
          ) : null}
          {featured ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-[12px] font-bold text-[#0338c0]">
              <Star aria-hidden="true" className="size-3" /> Featured
            </span>
          ) : null}
        </span>
        <span className="absolute right-3 bottom-3 rounded-full bg-black/55 px-2.5 py-0.5 text-[12px] font-semibold text-white">
          {a.photos.length} photos
        </span>
      </div>
      <div className="p-4">
        <p className="text-[24px] font-bold tracking-[-0.02em] text-[var(--ios-label)]">
          {money(a.price)}
        </p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-[14px] text-[var(--ios-label)]">
          <span className="inline-flex items-center gap-1">
            <BedDouble aria-hidden="true" className="size-4 text-[var(--ios-secondary)]" />
            {a.beds} bd
          </span>
          <span className="inline-flex items-center gap-1">
            <Bath aria-hidden="true" className="size-4 text-[var(--ios-secondary)]" />
            {a.baths} ba
          </span>
          <span className="inline-flex items-center gap-1">
            <Ruler aria-hidden="true" className="size-4 text-[var(--ios-secondary)]" />
            {a.sqft.toLocaleString("en-US")} sq ft
          </span>
        </p>
        <p className="mt-1 text-[14px] text-[var(--ios-secondary)]">
          {a.address}, {townName(a.town)}, OK
        </p>
        <p className="mt-2 text-[12px] text-[var(--ios-tertiary)]">
          {a.role === "owner"
            ? `For sale by owner · ${a.name} · ${a.phone}`
            : listedBy(a.name, a.brokerage)}
        </p>
      </div>
    </div>
  );
}

function ReviewStep({ a, go, next }: { a: Answers; go: (p: Phase) => void; next: () => void }) {
  const owner = a.role === "owner";
  const plan = PLAN_CARDS.find((p) => p.plan === a.plan)!.name;
  const ownerRows: { label: string; value: string; step: Step }[] = [
    { label: "Contact", value: `${a.name} · ${a.phone}`, step: "account" },
    { label: "Home", value: `${a.address} · ${money(a.price)}`, step: "listing" },
    { label: "Photos", value: `${a.photos.length} photos`, step: "listing" },
    { label: "Plan", value: plan, step: "plan" },
  ];
  const agentRows: { label: string; value: string; step: Step }[] = [
    { label: "License", value: `#${a.license} · Active`, step: "license" },
    { label: "Brokerage", value: `${a.brokerage} · ${a.broker}`, step: "brokerage" },
    { label: "Towns", value: a.towns.map(townName).join(", ") || "None picked", step: "areas" },
    {
      label: "Profile",
      value: `${a.years} years · ${a.languages.join(", ")}`,
      step: "profile",
    },
    {
      label: "Listing",
      value: a.skipListing ? "Adding later" : `${a.address} · ${money(a.price)}`,
      step: "listing",
    },
    { label: "Plan", value: plan, step: "plan" },
  ];
  const rows = owner ? ownerRows : agentRows;
  return (
    <Screen
      eyebrow="Last step"
      title="Look it over"
      sub={
        owner
          ? "This is how buyers will see your home. Tap any line to change it."
          : "This is how buyers will see you. Tap any line to change it."
      }
      onNext={next}
      cta="Submit"
      note={
        owner
          ? "Home Hub confirms you own the home, usually within a day."
          : "Home Hub checks your license, usually within a day."
      }
    >
      {owner ? (
        <div className="mx-auto w-full max-w-sm">
          <ListingCard a={a} />
        </div>
      ) : (
        <div className={cn("grid gap-4", a.skipListing ? "" : "sm:grid-cols-2")}>
          <AgentCard a={a} verified={false} />
          {a.skipListing ? null : <ListingCard a={a} />}
        </div>
      )}
      <div className={cn(CARD, "overflow-hidden")}>
        {rows.map((r, i) => (
          <button
            key={r.label}
            type="button"
            onClick={() => go(r.step)}
            className="relative flex w-full items-center gap-3 px-4 py-3.5 text-left outline-none focus-visible:bg-black/5"
          >
            {i > 0 ? <Sep /> : null}
            <span className="w-24 shrink-0 text-[15px] font-semibold text-[var(--ios-label)]">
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
  const owner = a.role === "owner";
  const steps = [
    { label: owner ? "Listing sent" : "Profile sent", state: "done" },
    { label: "Phone verified", state: "done" },
    { label: owner ? "Ownership check" : "License check", state: "now" },
    {
      label: a.skipListing
        ? "Post your first listing"
        : `Listing live on the ${townName(a.town)} page`,
      state: "next",
    },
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
        Welcome aboard!
      </h1>
      <p className="mt-2 text-[17px] text-[var(--ios-secondary)]">
        {owner
          ? `We’re confirming you own ${a.address}. We’ll text you as soon as it’s live.`
          : `We’re checking license #${a.license} on the state lookup. We’ll text you as soon as you’re live.`}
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
            {i > 0 ? <Sep /> : null}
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
  approve,
  stats,
  status,
  setStatus,
  go,
  addListing,
}: {
  a: Answers;
  approved: boolean;
  approve: () => void;
  stats: DailyStat[] | null;
  status: StandardStatus;
  setStatus: (s: StandardStatus) => void;
  go: (p: Phase) => void;
  addListing: () => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  // Listings run 180 days (lib/agent-proto/types.ts LISTING_DAYS).
  const [sixMonthsOut] = useState(() =>
    new Date(Date.now() + 180 * 86_400_000).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    }),
  );
  const owner = a.role === "owner";
  const checks = useMemo(
    () =>
      a.role === "owner"
        ? [
            { label: "Phone verified", done: true },
            { label: "6 or more photos", done: a.photos.length >= 6 },
            { label: "Description", done: a.remarks.trim().length > 60 },
            { label: "Price and details", done: a.price > 0 && a.sqft > 0 },
            { label: "Ownership confirmed", done: a.sellerOk },
          ]
        : [
            { label: "License found", done: true },
            { label: "Phone verified", done: true },
            { label: "Headshot", done: Boolean(a.headshot) },
            { label: "Bio", done: a.bio.trim().length > 30 },
            { label: "3 or more specialties", done: a.specialties.length >= 3 },
            { label: "First listing", done: !a.skipListing },
            { label: "Designations", done: a.designations.length > 0 },
            { label: "Broker OK", done: a.brokerOk },
          ],
    [a],
  );
  const score = Math.round((checks.filter((c) => c.done).length / checks.length) * 100);

  const listing: Listing = useMemo(
    () => ({
      ListingKey: PRACTICE_KEY,
      agentId: "practice",
      ListingId: a.mls,
      UnparsedAddress: `${a.address}, ${townName(a.town)}, OK`,
      town: a.town,
      PostalCode: a.zip,
      ListPrice: a.price,
      BedroomsTotal: a.beds,
      BathroomsTotalInteger: a.baths,
      LivingArea: a.sqft,
      LotSizeAcres: null,
      YearBuilt: null,
      PropertyType: a.type,
      PublicRemarks: a.remarks,
      StandardStatus: status,
      StatusChangeTimestamp: "",
      VirtualTourURLUnbranded: "",
      videoUrl: "",
      openHouseDate: "",
      openHouseStart: "",
      openHouseEnd: "",
      photos: a.photos.map((p) => ({
        id: p.id,
        path: null,
        url: p.url,
        blob: null,
        width: 1200,
        height: 900,
      })),
      sellerConsentAt: "",
      review: "approved",
      ModificationTimestamp: "",
      confirmedAt: "",
      createdAt: "",
    }),
    [a, status],
  );

  return (
    <div className="space-y-6">
      <header className="flex items-start gap-4 px-1">
        <Monogram name={a.name} logoUrl={a.headshot} size={60} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] leading-[1.1] font-bold tracking-[-0.025em] text-[var(--ios-label)] sm:text-[34px]">
            {a.name}
          </h1>
          <p className="mt-0.5 text-[15px] text-[var(--ios-secondary)]">
            {owner
              ? `For sale by owner · ${townName(a.town)}`
              : `${a.brokerage} · License #${a.license}`}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold",
                approved ? "bg-[#e6f6ea] text-[#1d6b31]" : "bg-[#fff1e5] text-[#c93400]",
              )}
            >
              {approved ? (
                <BadgeCheck aria-hidden="true" className="size-3.5" />
              ) : (
                <Clock aria-hidden="true" className="size-3.5" />
              )}
              {owner
                ? approved
                  ? "Ownership confirmed"
                  : "Ownership check pending"
                : approved
                  ? "License checked"
                  : "License check pending"}
            </span>
            <span
              className="rounded-full px-2.5 py-1 text-[12px] font-bold text-white"
              style={{ background: PLAN_CARDS.find((p) => p.plan === a.plan)!.tint }}
            >
              {PLAN_CARDS.find((p) => p.plan === a.plan)!.name}
            </span>
          </div>
        </div>
      </header>

      {!approved ? (
        <div className={cn(CARD, "flex flex-wrap items-center gap-3 px-4 py-3.5")}>
          <p className="min-w-0 flex-1 text-[15px] text-[var(--ios-label)]">
            {owner
              ? "Home Hub is confirming you own the home. In practice mode you can skip ahead."
              : "Home Hub is checking your license. In practice mode you can skip ahead."}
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
          <section className={cn(CARD, "flex flex-wrap items-center gap-5 p-5")}>
            <Ring value={score} />
            <div className="min-w-0 flex-1">
              <p className="text-[19px] font-bold text-[var(--ios-label)]">
                {owner ? "Listing strength" : "Profile strength"}
              </p>
              <p className="text-[15px] text-[var(--ios-secondary)]">
                {score === 100
                  ? owner
                    ? "Your listing is complete."
                    : "Your profile is complete."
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
              onClick={() => go(owner ? "listing" : "profile")}
              whileTap={{ scale: 0.96 }}
              className="h-10 rounded-full px-5 text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
              style={{ background: "#e8f0ff", color: "#0338c0" }}
            >
              {owner ? "Edit listing" : "Edit profile"}
            </motion.button>
          </section>

          <section>
            <h2 className="mb-2 px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
              {owner ? "My home" : "My listings"}
            </h2>
            {a.skipListing ? (
              <button
                type="button"
                onClick={addListing}
                className={cn(
                  CARD,
                  "flex w-full items-center gap-3 p-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]",
                )}
              >
                <span
                  className="grid size-11 place-items-center rounded-full text-white"
                  style={{ background: BLUE }}
                >
                  <Plus aria-hidden="true" className="size-5" />
                </span>
                <span className="flex-1">
                  <span className="block text-[17px] font-semibold text-[var(--ios-label)]">
                    Post your first listing
                  </span>
                  <span className="block text-[14px] text-[var(--ios-secondary)]">
                    Photos, price and details. Free.
                  </span>
                </span>
                <ChevronRight aria-hidden="true" className="size-5 text-[var(--ios-tertiary)]" />
              </button>
            ) : (
              <div className={cn(CARD, "overflow-hidden")}>
                <div className="flex flex-wrap items-center gap-4 p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
                  <img
                    src={a.photos[0]?.url}
                    alt=""
                    className="size-20 shrink-0 rounded-[14px] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[20px] font-bold text-[var(--ios-label)]">
                      {money(a.price)}
                    </p>
                    <p className="truncate text-[14px] text-[var(--ios-secondary)]">
                      {a.address}, {townName(a.town)}
                    </p>
                    <p className="text-[13px] text-[var(--ios-secondary)]">
                      {approved
                        ? "Live on the town page"
                        : owner
                          ? "Goes live after your ownership check"
                          : "Goes live after your license check"}
                    </p>
                  </div>
                  <Segmented
                    id="practice-status"
                    label="Listing status"
                    value={status}
                    onChange={setStatus}
                    options={[
                      { value: "Active", label: "For sale" },
                      { value: "Pending", label: "Pending" },
                      { value: "Closed", label: "Sold" },
                    ]}
                  />
                </div>
                <div className="relative flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <Sep />
                  <span className="text-[14px] text-[var(--ios-secondary)]">
                    {confirmed
                      ? "Thanks! It stays up for another 14 days."
                      : "Listings hide after 14 days unless you confirm they’re still for sale."}
                  </span>
                  <motion.button
                    type="button"
                    onClick={() => setConfirmed(true)}
                    whileTap={{ scale: 0.96 }}
                    disabled={confirmed}
                    className="h-9 rounded-full px-4 text-[14px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0] disabled:opacity-60"
                    style={{ background: "#e8f0ff", color: "#0338c0" }}
                  >
                    {confirmed ? (
                      <span className="inline-flex items-center gap-1">
                        <Check aria-hidden="true" className="size-4" /> Confirmed
                      </span>
                    ) : (
                      "Still for sale"
                    )}
                  </motion.button>
                </div>
                <div className="relative px-4 py-3">
                  <Sep />
                  <p className="text-[14px] text-[var(--ios-secondary)]">
                    Up for 6 months, until{" "}
                    <span className="font-semibold text-[var(--ios-label)]">{sixMonthsOut}</span>.
                    We&rsquo;ll email you 2 weeks before it comes down, and one tap keeps it up
                    another 6 months.
                  </p>
                </div>
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-2 px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
              Listing stats {approved ? "· sample numbers" : ""}
            </h2>
            {approved && stats && !a.skipListing ? (
              <ListingStats listings={[listing]} preloaded={stats} surface={false} />
            ) : (
              <p
                className={cn(
                  CARD,
                  "px-4 py-8 text-center text-[15px] text-[var(--ios-secondary)]",
                )}
              >
                Views, saves and calls on your listings show up here once you’re live.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          {owner ? null : (
            <>
              <h2 className="px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
                Your agent card
              </h2>
              <AgentCard a={a} verified={approved} />
            </>
          )}
          {a.skipListing ? null : (
            <>
              <h2 className="px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
                Your listing card
              </h2>
              <ListingCard a={a} status={status} />
            </>
          )}
          <p className="px-4 text-[13px] text-[var(--ios-secondary)]">
            {owner ? (
              "This is practice mode. Nothing was saved or sent."
            ) : (
              <>
                This is practice mode. The real agent panel is at{" "}
                <Link href="/agents/panel" className="font-semibold" style={{ color: BLUE }}>
                  /agents/panel
                </Link>
                .
              </>
            )}
          </p>
        </aside>
      </div>
    </div>
  );
}
