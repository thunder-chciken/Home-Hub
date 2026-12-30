"use client";

import {
  ArrowLeft,
  BadgeCheck,
  Beer,
  Camera,
  Check,
  ChevronRight,
  CircleCheck,
  Clock,
  Coffee,
  Globe,
  ImagePlus,
  MapPin,
  Navigation,
  Phone,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Utensils,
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
  HoursEditor,
  PhotoPicker,
  Primary,
  Ring,
  Screen,
  ServiceAreaMap,
  SPRING,
  TOWN_NAMES,
  ToggleRow,
  VerifyStep,
  weekSummary,
  type Week,
} from "@/components/pros/signup-flow";
import { CARD, INPUT, Monogram, Segmented, townName } from "@/components/pros/ui";
import type { DailyStat } from "@/lib/agent-proto/store";
import { cities } from "@/lib/data/home-showcase";
import { demoBusinesses } from "@/lib/pros/demo-data";
import { cn } from "@/lib/utils";

/**
 * Practice sign-up for the "Eat & Shop" section (restaurants, coffee, bars,
 * shops), at /places/signup. Modelled on Google Business Profile and Yelp for
 * Business: category, find or claim, account, phone code, location, hours,
 * photos, details, plan, review, then a check screen and a dashboard.
 *
 * Everything is pre-filled and nothing is saved or sent.
 */

const STEPS = [
  "kind",
  "find",
  "account",
  "verify",
  "location",
  "hours",
  "photos",
  "details",
  "plan",
  "review",
] as const;
type Step = (typeof STEPS)[number];
type Phase = Step | "done" | "dashboard";

type Cat = "food" | "coffee" | "bars" | "shops";
type PlacePlan = "free" | "featured" | "spotlight";
type Price = "$" | "$$" | "$$$" | "$$$$";

type CatInfo = {
  key: Cat;
  label: string;
  line: string;
  Icon: typeof Utensils;
  tint: string;
  ink: string;
  types: string[];
  features: string[];
  photoIdeas: string[];
};

const CATS: CatInfo[] = [
  {
    key: "food",
    label: "Restaurant",
    line: "Sit-down, fast casual, food truck",
    Icon: Utensils,
    tint: "#fff1e0",
    ink: "#a34f00",
    types: [
      "Mexican",
      "American",
      "Barbecue",
      "Pizza",
      "Asian",
      "Seafood",
      "Breakfast",
      "Food truck",
    ],
    features: [
      "Dine-in",
      "Takeout",
      "Delivery",
      "Patio",
      "Kid-friendly",
      "Reservations",
      "Catering",
      "Wheelchair access",
    ],
    photoIdeas: ["Your best dish", "Inside", "Outside / sign"],
  },
  {
    key: "coffee",
    label: "Coffee & bakery",
    line: "Coffee shop, bakery, donuts",
    Icon: Coffee,
    tint: "#f4ece3",
    ink: "#7a5230",
    types: ["Coffee", "Bakery", "Donuts", "Tea", "Smoothies", "Roasted in house"],
    features: [
      "Wi-Fi",
      "Outlets",
      "Drive-thru",
      "Patio",
      "Pet-friendly",
      "Takeout",
      "Wheelchair access",
    ],
    photoIdeas: ["Your counter", "A latte or pastry", "Seating"],
  },
  {
    key: "bars",
    label: "Bar & brewery",
    line: "Taproom, brewery, cocktail bar",
    Icon: Beer,
    tint: "#fff7d6",
    ink: "#8a6200",
    types: ["Brewery", "Taproom", "Cocktails", "Wine bar", "Sports bar", "Live music"],
    features: ["21+", "Patio", "Trivia night", "Food truck", "Live music", "TVs", "Pet-friendly"],
    photoIdeas: ["The taps or bar", "Inside", "Patio"],
  },
  {
    key: "shops",
    label: "Shop",
    line: "Boutique, gifts, books, hardware",
    Icon: ShoppingBag,
    tint: "#efe8ff",
    ink: "#5b2fc2",
    types: ["Gifts", "Home goods", "Books", "Clothing", "Hardware", "Antiques", "Local makers"],
    features: [
      "Gift wrap",
      "Curbside pickup",
      "Local makers",
      "Online store",
      "Wheelchair access",
      "Parking lot",
    ],
    photoIdeas: ["Storefront", "Inside the shop", "Best sellers"],
  },
];
const catInfo = (c: Cat) => CATS.find((x) => x.key === c)!;

type Sample = {
  name: string;
  lookalike: string;
  street: string;
  phone: string;
  web: string;
  kind: string[];
  blurb: string;
  price: Price;
  features: string[];
  deal: string;
  hours: Week;
};

function week(spec: (i: number) => [boolean, number, number]): Week {
  return Array.from({ length: 7 }, (_, i) => {
    const [on, open, close] = spec(i);
    return { on, open, close, allDay: false };
  });
}

const SAMPLES: Record<Cat, Sample> = {
  food: {
    name: "Rose District Taqueria",
    lookalike: "Rose Taqueria Express",
    street: "210 S Main St",
    phone: "(918) 555-0203",
    web: "rosedistricttaqueria.com",
    kind: ["Mexican"],
    blurb: "Street tacos, three salsas on the table and a line out the door at lunch.",
    price: "$",
    features: ["Dine-in", "Takeout", "Patio", "Kid-friendly"],
    deal: "Taco Tuesday: 3 tacos for $6",
    hours: week(() => [true, 660, 1260]),
  },
  coffee: {
    name: "Water Tower Coffee Co.",
    lookalike: "Water Tower Cafe",
    street: "124 N Main St",
    phone: "(918) 555-0207",
    web: "watertowercoffee.com",
    kind: ["Coffee", "Roasted in house"],
    blurb: "Single-origin pour-overs, big windows and enough outlets to work a morning.",
    price: "$",
    features: ["Wi-Fi", "Outlets", "Patio", "Pet-friendly"],
    deal: "Free drip coffee with any pastry before 8 AM",
    hours: week(() => [true, 390, 900]),
  },
  bars: {
    name: "Broken Spoke Brewing",
    lookalike: "Broken Spoke Bar & Grill",
    street: "616 W Washington St",
    phone: "(918) 555-0210",
    web: "brokenspokebrewing.com",
    kind: ["Brewery", "Taproom"],
    blurb: "Eight of their own on tap, a food truck most evenings and trivia on Wednesdays.",
    price: "$$",
    features: ["21+", "Patio", "Trivia night", "Food truck"],
    deal: "$2 off pints during Wednesday trivia",
    hours: week((i) => [i !== 0, 900, 1440]),
  },
  shops: {
    name: "Cross Timbers Books",
    lookalike: "Cross Timbers Gifts",
    street: "740 E Dallas St",
    phone: "(918) 555-0214",
    web: "crosstimbersbooks.com",
    kind: ["Books"],
    blurb: "Two floors, a reading chair nobody minds you using and a shop cat called Dewey.",
    price: "$",
    features: ["Gift wrap", "Local makers", "Wheelchair access"],
    deal: "10% off for Broken Arrow library card holders",
    hours: week((i) => [i !== 6, 600, 1080]),
  },
};

type Answers = {
  cat: Cat;
  zip: string;
  name: string;
  claimed: boolean;
  email: string;
  phone: string;
  street: string;
  town: string;
  visit: boolean;
  hours: Week;
  holiday: boolean;
  price: Price;
  photo: string;
  logo: string | null;
  extras: (string | null)[];
  kind: string[];
  blurb: string;
  features: string[];
  web: string;
  menu: boolean;
  dealOn: boolean;
  deal: string;
  plan: PlacePlan;
};

function answersFor(cat: Cat, plan: PlacePlan = "free"): Answers {
  const s = SAMPLES[cat];
  const slug = s.web.split(".")[0];
  return {
    cat,
    zip: "74012",
    name: s.name,
    claimed: true,
    email: `hello@${slug}.com`,
    phone: s.phone,
    street: s.street,
    town: "broken-arrow",
    visit: true,
    hours: s.hours,
    holiday: false,
    price: s.price,
    photo: `/broken-arrow/place-${cat}.jpg`,
    logo: null,
    extras: [null, null, null],
    kind: s.kind,
    blurb: s.blurb,
    features: s.features,
    web: s.web,
    menu: cat !== "shops",
    dealOn: true,
    deal: s.deal,
    plan,
  };
}

const PLAN_CARDS: {
  plan: PlacePlan;
  name: string;
  price: string;
  line: string;
  tint: string;
  Art: () => ReactNode;
}[] = [
  {
    plan: "free",
    name: "Free listing",
    price: "$0",
    line: "Your card in Around Town, the town map and the directory",
    tint: "#007aff",
    Art: BasicArt,
  },
  {
    plan: "featured",
    name: "Featured",
    price: "$29/mo",
    line: "A Sponsored card near the top of Eat & Shop, with your photo and deal",
    tint: "#34c759",
    Art: FeaturedArt,
  },
  {
    plan: "spotlight",
    name: "Spotlight",
    price: "$59/mo",
    line: "The first Sponsored card in your category, plus a spot on the home page",
    tint: "#7d3cf0",
    Art: SpotlightArt,
  },
];

export function PlaceSignupFlow() {
  const [phase, setPhase] = useState<Phase>("kind");
  const [dir, setDir] = useState(1);
  const [a, setA] = useState<Answers>(() => answersFor("food"));
  const [approved, setApproved] = useState(false);
  const [stats, setStats] = useState<DailyStat[] | null>(null);

  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((s) => ({ ...s, [k]: v }));
  const setContact = (k: "email" | "phone", v: string) => set(k, v);

  const index = STEPS.indexOf(phase as Step);
  const go = (to: Phase) => {
    const from = STEPS.indexOf(phase as Step);
    const n = STEPS.indexOf(to as Step);
    setDir(n === -1 || n > from ? 1 : -1);
    setPhase(to);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const next = () => go(index >= STEPS.length - 1 ? "done" : STEPS[index + 1]!);
  const back = () => index > 0 && go(STEPS[index - 1]!);
  const restart = () => {
    setA(answersFor("food"));
    setApproved(false);
    setStats(null);
    setDir(-1);
    setPhase("kind");
  };
  const approve = () => {
    const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" });
    const now = Date.now();
    const days = Array.from({ length: 181 }, (_, i) =>
      fmt.format(new Date(now - (180 - i) * 86_400_000)),
    );
    setStats(demoBusinesses(days)[a.plan === "free" ? 4 : a.plan === "spotlight" ? 0 : 1]!.stats);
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
              {phase === "kind" ? (
                <KindStep a={a} setA={setA} set={set} next={next} />
              ) : phase === "find" ? (
                <FindStep a={a} set={set} next={next} />
              ) : phase === "account" ? (
                <AccountStep a={a} set={setContact} next={next} />
              ) : phase === "verify" ? (
                <VerifyStep a={a} set={setContact} next={next} />
              ) : phase === "location" ? (
                <LocationStep a={a} set={set} next={next} />
              ) : phase === "hours" ? (
                <HoursStep a={a} set={set} next={next} />
              ) : phase === "photos" ? (
                <PhotosStep a={a} set={set} next={next} />
              ) : phase === "details" ? (
                <DetailsStep a={a} set={set} next={next} />
              ) : phase === "plan" ? (
                <PlanStep a={a} set={set} next={next} />
              ) : phase === "review" ? (
                <ReviewStep a={a} go={go} next={next} />
              ) : phase === "done" ? (
                <DoneStep a={a} open={() => go("dashboard")} />
              ) : (
                <Dashboard
                  a={a}
                  set={set}
                  approved={approved}
                  approve={approve}
                  stats={stats}
                  go={go}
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

function Sep({ inset = 16 }: { inset?: number }) {
  return (
    <span
      aria-hidden="true"
      className="absolute top-0 right-0 h-px bg-[var(--ios-sep)]"
      style={{ left: inset }}
    />
  );
}

function RadioDot({ on }: { on: boolean }) {
  return (
    <span
      className={cn(
        "grid size-6 shrink-0 place-items-center rounded-full border-2",
        on ? "border-transparent text-white" : "border-[var(--ios-tertiary)]",
      )}
      style={on ? { background: BLUE } : undefined}
    >
      {on ? <Check aria-hidden="true" className="size-3.5" strokeWidth={3.5} /> : null}
    </span>
  );
}

function KindStep({ a, setA, set, next }: StepProps & { setA: (a: Answers) => void }) {
  return (
    <Screen
      eyebrow="For local restaurants & shops"
      title="Get found by your neighbors"
      sub="A free listing on your town’s page, so people deciding where to eat, drink or shop this weekend find you."
      onNext={next}
      cta="Get started"
      note="Free. Takes about 3 minutes."
    >
      <div role="radiogroup" aria-label="What kind of place" className="grid gap-3 sm:grid-cols-2">
        {CATS.map(({ key, label, line, Icon, tint, ink }) => {
          const on = a.cat === key;
          return (
            <motion.button
              key={key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setA(answersFor(key, a.plan))}
              whileTap={{ scale: 0.96 }}
              className={cn(
                CARD,
                "relative flex items-center gap-3 p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]",
              )}
            >
              {on ? (
                <motion.span
                  layoutId="hh-place-cat-ring"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[22px]"
                  style={{ boxShadow: `inset 0 0 0 2.5px ${BLUE}` }}
                />
              ) : null}
              <span
                className="grid size-12 shrink-0 place-items-center rounded-[14px]"
                style={{ background: tint, color: ink }}
              >
                <Icon aria-hidden="true" className="size-6" />
              </span>
              <span>
                <span className="block text-[17px] font-bold text-[var(--ios-label)]">{label}</span>
                <span className="block text-[14px] text-[var(--ios-secondary)]">{line}</span>
              </span>
            </motion.button>
          );
        })}
      </div>
      <div className={cn(CARD, "overflow-hidden")}>
        <Field label="Your ZIP code" first>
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

function FindStep({ a, set, next }: StepProps) {
  const s = SAMPLES[a.cat];
  const [q, setQ] = useState(a.name);
  const results = [
    {
      name: s.name,
      where: `${s.street}, Broken Arrow`,
      badge: "Already on your town page",
      claim: true,
    },
    { name: s.lookalike, where: "Tulsa, OK", badge: "On Google", claim: false },
  ];
  return (
    <Screen
      eyebrow="Step 2"
      title="Find your place"
      sub="If you’re already on your town’s page, claim it so you can update it. Otherwise we’ll start fresh."
      onNext={next}
      cta={a.claimed ? "Claim this listing" : "This is my place"}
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
                set("claimed", r.claim);
              }}
              className="relative flex w-full items-center gap-3 px-4 py-3.5 text-left outline-none focus-visible:bg-black/5"
            >
              {i > 0 ? <Sep inset={68} /> : null}
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#e8f0ff] text-[#0338c0]">
                <MapPin aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold text-[var(--ios-label)]">
                  {r.name}
                </span>
                <span className="block text-[14px] text-[var(--ios-secondary)]">{r.where}</span>
                <span
                  className={cn(
                    "mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold",
                    r.claim ? "bg-[#e6f6ea] text-[#1d6b31]" : "bg-[#f1f1f4] text-[#6c6c70]",
                  )}
                >
                  {r.badge}
                </span>
              </span>
              <RadioDot on={on} />
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            set("claimed", false);
            next();
          }}
          className="relative flex w-full items-center justify-between px-4 py-3.5 text-left text-[16px] font-semibold outline-none focus-visible:bg-black/5"
          style={{ color: BLUE }}
        >
          <Sep />
          My place isn’t listed. Add it.
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </div>
    </Screen>
  );
}

function LocationStep({ a, set, next }: StepProps) {
  return (
    <Screen
      eyebrow="Step 5"
      title="Where are you?"
      sub="This puts your pin on the town map and adds a Directions button to your card."
      onNext={next}
    >
      <div className={cn(CARD, "overflow-hidden")}>
        <div className="relative isolate aspect-[16/10] bg-[#e8f0ff]">
          <ServiceAreaMap
            towns={[a.town]}
            names={TOWN_NAMES}
            miles={0}
            onToggle={(t) => set("town", t)}
          />
        </div>
        <Field label="Street address" first>
          <input
            className={INPUT}
            value={a.street}
            onChange={(e) => set("street", e.target.value)}
          />
        </Field>
        <div className="relative px-4 py-3">
          <Sep />
          <span className="mb-2 block text-[13px] font-semibold text-[var(--ios-secondary)]">
            Town
          </span>
          <div className="flex flex-wrap gap-2">
            {cities.map((c) => (
              <Chip key={c.slug} on={a.town === c.slug} onClick={() => set("town", c.slug)}>
                {c.name}
              </Chip>
            ))}
          </div>
        </div>
        <div className="relative">
          <Sep />
          <ToggleRow
            first
            label="Customers visit us here"
            hint="Turn off if you’re a food truck or online only, and we’ll hide the street address"
            on={a.visit}
            onChange={(v) => set("visit", v)}
          />
        </div>
      </div>
    </Screen>
  );
}

const PRICES: Price[] = ["$", "$$", "$$$", "$$$$"];
const PRICE_HINT: Record<Price, string> = {
  $: "Under $10 a person",
  $$: "$10–25 a person",
  $$$: "$25–50 a person",
  $$$$: "Over $50 a person",
};

function HoursStep({ a, set, next }: StepProps) {
  return (
    <Screen
      eyebrow="Step 6"
      title="When are you open?"
      sub="“Open now” is the first thing people check. Tap each day you’re open and set its hours."
      onNext={next}
    >
      <HoursEditor week={a.hours} onChange={(w) => set("hours", w)} />
      <div className={cn(CARD, "overflow-hidden")}>
        <ToggleRow
          first
          label="Add holiday hours later"
          hint="We’ll remind you before Thanksgiving, Christmas and the 4th"
          on={a.holiday}
          onChange={(v) => set("holiday", v)}
        />
      </div>
      <div>
        <SectionLabel>Price range</SectionLabel>
        <div className={cn(CARD, "p-4")}>
          <Segmented
            id="place-price"
            label="Price range"
            value={a.price}
            onChange={(v) => set("price", v)}
            options={PRICES.map((p) => ({ value: p, label: p }))}
          />
          <p className="mt-2 text-center text-[13px] text-[var(--ios-secondary)]">
            {PRICE_HINT[a.price]}
          </p>
        </div>
      </div>
    </Screen>
  );
}

function PhotosStep({ a, set, next }: StepProps) {
  const info = catInfo(a.cat);
  const logoInput = useRef<HTMLInputElement>(null);
  const extraInput = useRef<HTMLInputElement>(null);
  const [slot, setSlot] = useState(0);
  return (
    <Screen
      eyebrow="Step 7"
      title="Show people what it’s like"
      sub="Places with real photos get far more taps. Your phone is plenty."
      onNext={next}
    >
      <PhotoPicker
        photo={a.photo}
        onChange={(u) => set("photo", u)}
        label="Cover photo"
        tip="The big picture on your card. Your best dish, your counter or your storefront, taken in daylight with your phone held sideways."
      />
      <div className={cn(CARD, "flex items-center gap-4 p-4")}>
        <Monogram name={a.name} logoUrl={a.logo} size={60} />
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-semibold text-[var(--ios-label)]">Logo</p>
          <p className="text-[13px] text-[var(--ios-secondary)]">
            Square, at least 400 × 400. We show your initials until you add one.
          </p>
        </div>
        <motion.button
          type="button"
          onClick={() => logoInput.current?.click()}
          whileTap={{ scale: 0.95 }}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#e8f0ff] px-4 text-[14px] font-semibold text-[#0338c0] outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
        >
          <Camera aria-hidden="true" className="size-4" /> Add
        </motion.button>
        <input
          ref={logoInput}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) set("logo", URL.createObjectURL(f));
            e.target.value = "";
          }}
        />
      </div>
      <div>
        <SectionLabel>A few more ideas</SectionLabel>
        <div className="grid grid-cols-3 gap-2">
          {info.photoIdeas.map((idea, i) => {
            const url = a.extras[i];
            return (
              <motion.button
                key={idea}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  setSlot(i);
                  extraInput.current?.click();
                }}
                className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-[14px] border-2 border-dashed border-[#0449f0]/30 bg-white text-center text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]"
                style={{ color: BLUE }}
              >
                {url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- local preview
                  <img src={url} alt="" className="absolute inset-0 size-full object-cover" />
                ) : (
                  <span className="flex flex-col items-center gap-1 px-2">
                    <ImagePlus aria-hidden="true" className="size-5" />
                    {idea}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
        <input
          ref={extraInput}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f)
              set(
                "extras",
                a.extras.map((u, i) => (i === slot ? URL.createObjectURL(f) : u)),
              );
            e.target.value = "";
          }}
        />
        <p className="mt-2 px-1 text-[13px] text-[var(--ios-secondary)]">
          Optional. You can add up to 20 photos from your dashboard.
        </p>
      </div>
    </Screen>
  );
}

function DetailsStep({ a, set, next }: StepProps) {
  const info = catInfo(a.cat);
  return (
    <Screen
      eyebrow="Step 8"
      title="What makes you worth the trip?"
      sub="Short and specific beats long. Write it the way you’d tell a neighbor."
      onNext={next}
    >
      <div>
        <SectionLabel>What you serve or sell</SectionLabel>
        <div className="flex flex-wrap gap-2">
          {info.types.map((t) => (
            <Chip key={t} on={a.kind.includes(t)} onClick={() => set("kind", toggleIn(a.kind, t))}>
              {t}
            </Chip>
          ))}
        </div>
      </div>
      <div className={cn(CARD, "overflow-hidden")}>
        <Field label="One line about your place" first>
          <textarea
            className={cn(INPUT, "min-h-[76px] resize-y")}
            maxLength={110}
            value={a.blurb}
            onChange={(e) => set("blurb", e.target.value)}
          />
        </Field>
        <p className="px-4 pb-3 text-right text-[12px] text-[var(--ios-tertiary)] tabular-nums">
          {a.blurb.length}/110
        </p>
        <Field label="Website">
          <input className={INPUT} value={a.web} onChange={(e) => set("web", e.target.value)} />
        </Field>
        {a.cat !== "shops" ? (
          <div className="relative">
            <Sep />
            <ToggleRow
              first
              label="Show a Menu button"
              hint="Links to the menu on your website"
              on={a.menu}
              onChange={(v) => set("menu", v)}
            />
          </div>
        ) : null}
      </div>
      <div>
        <SectionLabel>Good to know</SectionLabel>
        <div className="flex flex-wrap gap-2">
          {info.features.map((f) => (
            <Chip
              key={f}
              on={a.features.includes(f)}
              onClick={() => set("features", toggleIn(a.features, f))}
            >
              {f}
            </Chip>
          ))}
        </div>
      </div>
      <div className={cn(CARD, "overflow-hidden")}>
        <ToggleRow
          first
          label="Offer a neighbor deal"
          hint="Shows as a tag on your card. Change or end it any time."
          on={a.dealOn}
          onChange={(v) => set("dealOn", v)}
        />
        <AnimatePresence initial={false}>
          {a.dealOn ? (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <Field label="The deal">
                <input
                  className={INPUT}
                  maxLength={60}
                  value={a.deal}
                  onChange={(e) => set("deal", e.target.value)}
                />
              </Field>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </Screen>
  );
}

function PlanStep({ a, set, next }: StepProps) {
  return (
    <Screen
      eyebrow="Step 9"
      title="Pick your plan"
      sub="The free listing is free for good. Paid spots are always marked Sponsored, and nobody pays to get into the free Around Town list."
      onNext={next}
      note="Sample prices, not final. No card today. Cancel any time."
    >
      <div role="radiogroup" aria-label="Plan" className="space-y-3">
        {PLAN_CARDS.map(({ plan, name, price, line, tint, Art }) => {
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
                  layoutId="hh-place-plan-ring"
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
                  {plan === "free" ? (
                    <span className="rounded-full bg-[#e6f6ea] px-2 py-0.5 text-[11px] font-bold text-[#1d6b31]">
                      Most pick this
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
/* the card                                                            */

function openNow(w: Week): boolean {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Chicago" }));
  const d = w[(now.getDay() + 6) % 7];
  if (!d?.on) return false;
  if (d.allDay) return true;
  const m = now.getHours() * 60 + now.getMinutes();
  return m >= d.open && m < d.close;
}

function PlaceCard({ a, live = true }: { a: Answers; live?: boolean }) {
  const info = catInfo(a.cat);
  const open = useMemo(() => openNow(a.hours), [a.hours]);
  return (
    <article className={cn(CARD, "overflow-hidden")}>
      <div className="relative aspect-[16/9] bg-[var(--ios-bg)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
        <img src={a.photo} alt="" className="absolute inset-0 size-full object-cover" />
        <span className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span
            className="rounded-full px-2.5 py-0.5 text-[12px] font-bold"
            style={{ background: info.tint, color: info.ink }}
          >
            {info.label}
          </span>
          {a.plan !== "free" ? (
            <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[12px] font-bold text-[#0338c0]">
              Sponsored
            </span>
          ) : null}
        </span>
        {a.dealOn && a.deal ? (
          <span className="absolute right-3 bottom-3 left-3 flex">
            <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-[#ff3b30] px-2.5 py-0.5 text-[12px] font-bold text-white shadow">
              <Tag aria-hidden="true" className="size-3 shrink-0" />
              <span className="truncate">{a.deal}</span>
            </span>
          </span>
        ) : null}
      </div>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <Monogram name={a.name} logoUrl={a.logo} size={40} />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[18px] font-bold tracking-[-0.01em] text-[var(--ios-label)]">
              {a.name}
            </h3>
            <p className="text-[13px] text-[var(--ios-secondary)]">
              {a.kind.join(" · ") || info.label} · {a.price}
            </p>
          </div>
        </div>
        <p className="mt-2 text-[14px] leading-snug text-[var(--ios-label)]">{a.blurb}</p>
        {a.features.length ? (
          <p className="mt-2 text-[12px] text-[var(--ios-secondary)]">
            {a.features.slice(0, 4).join(" · ")}
          </p>
        ) : null}
        <p className="mt-2 flex items-center gap-1.5 text-[13px]">
          {live ? (
            <span className={cn("font-semibold", open ? "text-[#248a3d]" : "text-[#d70015]")}>
              {open ? "Open now" : "Closed now"}
            </span>
          ) : null}
          <span className="truncate text-[var(--ios-secondary)]">{weekSummary(a.hours)}</span>
        </p>
        {a.visit ? (
          <p className="mt-0.5 text-[13px] text-[var(--ios-secondary)]">
            {a.street}, {townName(a.town)}
          </p>
        ) : null}
        <div className={cn("mt-3 grid gap-2", a.menu ? "grid-cols-3" : "grid-cols-2")}>
          <span className="inline-flex h-9 items-center justify-center gap-1 rounded-full bg-[#34c759] text-[13px] font-semibold text-white">
            <Phone aria-hidden="true" className="size-3.5" /> Call
          </span>
          <span className="inline-flex h-9 items-center justify-center gap-1 rounded-full bg-[#e8f0ff] text-[13px] font-semibold text-[#0338c0]">
            {a.visit ? (
              <>
                <Navigation aria-hidden="true" className="size-3.5" /> Directions
              </>
            ) : (
              <>
                <Globe aria-hidden="true" className="size-3.5" /> Website
              </>
            )}
          </span>
          {a.menu ? (
            <span className="inline-flex h-9 items-center justify-center gap-1 rounded-full bg-[#e8f0ff] text-[13px] font-semibold text-[#0338c0]">
              <Utensils aria-hidden="true" className="size-3.5" /> Menu
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function ReviewStep({ a, go, next }: { a: Answers; go: (p: Phase) => void; next: () => void }) {
  const rows: { label: string; value: string; step: Step }[] = [
    {
      label: "Listing",
      value: a.claimed ? "Claimed from your town page" : "New listing",
      step: "find",
    },
    {
      label: "Address",
      value: a.visit ? `${a.street}, ${townName(a.town)}` : "Hidden",
      step: "location",
    },
    { label: "Hours", value: weekSummary(a.hours), step: "hours" },
    {
      label: "Photos",
      value: `Cover${a.logo ? ", logo" : ""}${a.extras.some(Boolean) ? ", more" : ""}`,
      step: "photos",
    },
    { label: "Deal", value: a.dealOn ? a.deal : "None", step: "details" },
    { label: "Plan", value: PLAN_CARDS.find((p) => p.plan === a.plan)!.name, step: "plan" },
  ];
  return (
    <Screen
      eyebrow="Last step"
      title="Look it over"
      sub="This is your card on the town page. Tap any line to change it."
      onNext={next}
      cta="Submit"
      note="We check every place, usually within a day."
    >
      <div className="mx-auto w-full max-w-md">
        <PlaceCard a={a} />
      </div>
      <div className={cn(CARD, "overflow-hidden")}>
        {rows.map((r, i) => (
          <button
            key={r.label}
            type="button"
            onClick={() => go(r.step)}
            className="relative flex w-full items-center gap-3 px-4 py-3.5 text-left outline-none focus-visible:bg-black/5"
          >
            {i > 0 ? <Sep /> : null}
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
    { label: a.claimed ? "Listing claimed" : "Listing sent", state: "done" },
    { label: "Phone verified", state: "done" },
    { label: "Quick check by our team", state: "now" },
    { label: `Live on the ${townName(a.town)} page and map`, state: "next" },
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
        You’re on the map!
      </h1>
      <p className="mt-2 text-[17px] text-[var(--ios-secondary)]">
        We’re giving {a.name} a quick look. We’ll text you when your card goes live.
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

function QuickAction({
  Icon,
  title,
  line,
  onClick,
}: {
  Icon: typeof Clock;
  title: string;
  line: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative flex w-full items-center gap-3 px-4 py-3.5 text-left outline-none focus-visible:bg-black/5"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#e8f0ff] text-[#0338c0]">
        <Icon aria-hidden="true" className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold text-[var(--ios-label)]">{title}</span>
        <span className="block truncate text-[13px] text-[var(--ios-secondary)]">{line}</span>
      </span>
      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-[var(--ios-tertiary)]" />
    </button>
  );
}

function Dashboard({
  a,
  set,
  approved,
  approve,
  stats,
  go,
}: {
  a: Answers;
  set: <K extends keyof Answers>(k: K, v: Answers[K]) => void;
  approved: boolean;
  approve: () => void;
  stats: DailyStat[] | null;
  go: (p: Phase) => void;
}) {
  const [closedToday, setClosedToday] = useState(false);
  const checks = [
    { label: "Phone verified", done: true },
    { label: "Hours set", done: a.hours.some((d) => d.on) },
    { label: "Cover photo", done: Boolean(a.photo) },
    { label: "Logo", done: Boolean(a.logo) },
    { label: "3 more photos", done: a.extras.every(Boolean) },
    { label: "Description", done: a.blurb.trim().length > 30 },
    { label: "Website", done: a.web.trim().length > 3 },
    { label: "A neighbor deal", done: a.dealOn && a.deal.trim().length > 3 },
  ];
  const score = Math.round((checks.filter((c) => c.done).length / checks.length) * 100);
  const plan = PLAN_CARDS.find((p) => p.plan === a.plan)!;

  return (
    <div className="space-y-6">
      <header className="flex items-start gap-4 px-1">
        <Monogram name={a.name} logoUrl={a.logo} size={60} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] leading-[1.1] font-bold tracking-[-0.025em] text-[var(--ios-label)] sm:text-[34px]">
            {a.name}
          </h1>
          <p className="mt-0.5 text-[15px] text-[var(--ios-secondary)]">
            {catInfo(a.cat).label} · {a.street}, {townName(a.town)}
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
              {approved ? "Live on the town page" : "Waiting for a quick check"}
            </span>
            <span
              className="rounded-full px-2.5 py-1 text-[12px] font-bold text-white"
              style={{ background: plan.tint }}
            >
              {plan.name}
            </span>
          </div>
        </div>
      </header>

      {!approved ? (
        <div className={cn(CARD, "flex flex-wrap items-center gap-3 px-4 py-3.5")}>
          <p className="min-w-0 flex-1 text-[15px] text-[var(--ios-label)]">
            We’re giving your listing a quick look. In practice mode you can skip ahead.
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

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <section className={cn(CARD, "overflow-hidden")}>
            <QuickAction
              Icon={Clock}
              title={closedToday ? "Closed today (tap to undo)" : "Closed today?"}
              line={
                closedToday
                  ? "Your card says “Closed today” until midnight"
                  : "One tap for a sick day, weather or a private event"
              }
              onClick={() => setClosedToday((v) => !v)}
            />
            <div className="relative">
              <Sep inset={64} />
              <QuickAction
                Icon={Tag}
                title={a.dealOn ? "Change your deal" : "Post a deal"}
                line={a.dealOn ? a.deal : "A tag on your card, like “Kids eat free Mondays”"}
                onClick={() => go("details")}
              />
            </div>
            <div className="relative">
              <Sep inset={64} />
              <QuickAction
                Icon={ImagePlus}
                title="Add photos"
                line="New dishes, seasonal displays, your team"
                onClick={() => go("photos")}
              />
            </div>
            <div className="relative">
              <Sep inset={64} />
              <QuickAction
                Icon={Clock}
                title="Edit hours"
                line={weekSummary(a.hours)}
                onClick={() => go("hours")}
              />
            </div>
          </section>

          <section className={cn(CARD, "flex flex-wrap items-center gap-5 p-5")}>
            <Ring value={score} />
            <div className="min-w-0 flex-1">
              <p className="text-[19px] font-bold text-[var(--ios-label)]">Listing strength</p>
              <p className="text-[15px] text-[var(--ios-secondary)]">
                {score === 100
                  ? "Your listing is complete."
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
          </section>

          <section>
            <h2 className="mb-2 px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
              How people find you {approved ? "· sample numbers" : ""}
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
                Views, calls, directions and website taps show up here once you’re live.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <h2 className="px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
            Your card
          </h2>
          <PlaceCard
            a={
              closedToday
                ? {
                    ...a,
                    hours: a.hours.map(() => ({ on: false, open: 0, close: 0, allDay: false })),
                  }
                : a
            }
          />
          {a.plan === "free" ? (
            <button
              type="button"
              onClick={() => {
                set("plan", "featured");
              }}
              className={cn(
                CARD,
                "flex w-full items-center gap-3 p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]",
              )}
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#e6f6ea] text-[#1d6b31]">
                <Sparkles aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold text-[var(--ios-label)]">
                  Get a Sponsored spot
                </span>
                <span className="block text-[13px] text-[var(--ios-secondary)]">
                  Near the top of Eat & Shop, with your photo and deal.
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="size-5 text-[var(--ios-tertiary)]" />
            </button>
          ) : null}
          <p className="px-4 text-[13px] text-[var(--ios-secondary)]">
            <Store aria-hidden="true" className="mr-1 inline size-4 align-[-3px]" />
            Practice mode. See the real Eat & Shop section on the{" "}
            <a href="/broken-arrow#around" className="font-semibold" style={{ color: BLUE }}>
              Broken Arrow page
            </a>
            .{" "}
            <Link href="/advertise" className="font-semibold" style={{ color: BLUE }}>
              Plans
            </Link>
          </p>
        </aside>
      </div>
    </div>
  );
}
