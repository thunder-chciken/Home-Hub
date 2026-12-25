"use client";

import { Check, ImagePlus, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { useId, useState } from "react";

import { CARD, CardPreview, Group, INPUT, PressButton, Row } from "@/components/pros/ui";
import { cities } from "@/lib/data/home-showcase";
import { saveBusiness } from "@/lib/pros/store";
import {
  PLAN_NAMES,
  PLAN_TINTS,
  TRADES,
  type ProBusiness,
  type ProInput,
  type ProPlan,
} from "@/lib/pros/types";
import { cn } from "@/lib/utils";

const PLAN_LINES: Record<ProPlan, { price: string; line: string }> = {
  basic: { price: "Free", line: "Listed in your town’s directory" },
  featured: { price: "$199/mo", line: "Featured card with your ad and stats" },
  spotlight: { price: "$349/mo", line: "The #1 spot for your trade in town" },
};

const SAMPLE: ProInput = {
  name: "Sooner State Plumbing",
  trade: "Plumbing",
  phone: "(918) 555-0187",
  email: "office@example.com",
  website: "https://example.com",
  googleUrl: "",
  description: "Leaks, water heaters and repipes. Same-day service across Broken Arrow.",
  services: ["Leak repair", "Water heaters", "Drain cleaning", "Repipes"],
  towns: ["broken-arrow", "tulsa"],
  licenseNumber: "OK-PL-000000",
  insured: true,
  plan: "featured",
};

const blank = (plan: ProPlan, b?: ProBusiness | null): ProInput => ({
  name: b?.name ?? "",
  trade: b?.trade ?? "",
  phone: b?.phone ?? "",
  email: b?.email ?? "",
  website: b?.website ?? "",
  googleUrl: b?.googleUrl ?? "",
  description: b?.description ?? "",
  services: b?.services ?? [],
  towns: b?.towns ?? ["broken-arrow"],
  licenseNumber: b?.licenseNumber ?? "",
  insured: b?.insured ?? false,
  plan: b?.plan ?? plan,
});

/**
 * Sign-up and edit form for a home service business, laid out like an iOS
 * Settings screen with a live preview of the town-page card beside it.
 */
export function ProForm({
  existing,
  initialPlan = "basic",
  onSaved,
}: {
  existing?: ProBusiness | null;
  initialPlan?: ProPlan;
  onSaved: (b: ProBusiness) => void;
}) {
  const uid = useId();
  const [form, setForm] = useState<ProInput>(() => blank(initialPlan, existing));
  const [servicesText, setServicesText] = useState(form.services.join(", "));
  const [ad, setAd] = useState<Blob | null>(null);
  const [logo, setLogo] = useState<Blob | null>(null);
  const [adPreview, setAdPreview] = useState<string | null>(existing?.adUrl ?? null);
  const [logoPreview, setLogoPreview] = useState<string | null>(existing?.logoUrl ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set =
    <K extends keyof ProInput>(key: K) =>
    (v: ProInput[K]) =>
      setForm((f) => ({ ...f, [key]: v }));

  function pick(kind: "ad" | "logo", file: Blob | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (kind === "ad") {
      setAd(file);
      setAdPreview(url);
    } else {
      setLogo(file);
      setLogoPreview(url);
    }
  }

  async function fillSample() {
    setForm(SAMPLE);
    setServicesText(SAMPLE.services.join(", "));
    setErrors({});
    try {
      const blob = await fetch("/broken-arrow/ad-plumbing.jpg").then((r) => r.blob());
      pick("ad", blob);
    } catch {
      /* the sample works without a picture */
    }
  }

  function toggleTown(slug: string) {
    setForm((f) => ({
      ...f,
      towns: f.towns.includes(slug) ? f.towns.filter((t) => t !== slug) : [...f.towns, slug],
    }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const services = servicesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Add your business name";
    if (!form.trade) next.trade = "Pick your trade";
    if (form.phone.replace(/\D/g, "").length < 10) next.phone = "Add a 10-digit phone number";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = "Add a working email";
    if (form.website && !/^https?:\/\/\S+\.\S+/.test(form.website))
      next.website = "Start it with https://";
    if (form.towns.length === 0) next.towns = "Pick at least one town";
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setProblem("A few things need fixing. They’re marked in red.");
      return;
    }
    setProblem(null);
    setSaving(true);
    try {
      const saved = await saveBusiness({ ...form, services }, { ad, logo });
      onSaved(saved);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Could not save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const sponsored = form.plan !== "basic";

  return (
    <form onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-7">
        {existing ? null : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[15px] text-[var(--ios-secondary)]">
              Takes about two minutes. Home Hub checks every business before it goes live.
            </p>
            <PressButton
              type="button"
              kind="tinted"
              onClick={fillSample}
              className="h-9 text-[14px]"
            >
              <Sparkles aria-hidden="true" className="size-4" /> Fill in a sample business
            </PressButton>
          </div>
        )}

        {/* plan */}
        <section>
          <h3 className="mb-2 px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
            Your Plan
          </h3>
          <div role="radiogroup" aria-label="Plan" className="grid gap-3 sm:grid-cols-3">
            {(Object.keys(PLAN_LINES) as ProPlan[]).map((p) => {
              const on = form.plan === p;
              return (
                <motion.button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set("plan")(p)}
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.25 }}
                  className={cn(
                    CARD,
                    "relative p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]",
                  )}
                >
                  {on ? (
                    <motion.span
                      layoutId={`${uid}-plan`}
                      aria-hidden="true"
                      transition={{ type: "spring", bounce: 0, duration: 0.4 }}
                      className="pointer-events-none absolute inset-0 rounded-[22px]"
                      style={{ boxShadow: `inset 0 0 0 2.5px ${PLAN_TINTS[p]}` }}
                    />
                  ) : null}
                  <span className="flex items-center justify-between">
                    <span className="text-[17px] font-bold text-[var(--ios-label)]">
                      {PLAN_NAMES[p]}
                    </span>
                    <span
                      className={cn(
                        "grid size-6 place-items-center rounded-full border-2 transition-colors",
                        on ? "border-transparent text-white" : "border-[var(--ios-tertiary)]",
                      )}
                      style={on ? { background: PLAN_TINTS[p] } : undefined}
                    >
                      {on ? (
                        <Check aria-hidden="true" className="size-3.5" strokeWidth={3.5} />
                      ) : null}
                    </span>
                  </span>
                  <span className="mt-1 block text-[22px] font-bold tracking-[-0.02em] text-[var(--ios-label)]">
                    {PLAN_LINES[p].price}
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-[var(--ios-secondary)]">
                    {PLAN_LINES[p].line}
                  </span>
                </motion.button>
              );
            })}
          </div>
          <p className="mt-2 px-4 text-[13px] text-[var(--ios-secondary)]">
            No card today. Home Hub confirms the price with you in writing before any charge.{" "}
            <a href="/advertise" className="text-[#0449f0] hover:underline">
              Compare plans
            </a>
          </p>
        </section>

        <Group title="Business">
          <Row label="Business name" htmlFor={`${uid}-name`} first error={errors.name}>
            <input
              id={`${uid}-name`}
              className={INPUT}
              value={form.name}
              onChange={(e) => set("name")(e.target.value)}
              autoComplete="organization"
            />
          </Row>
          <Row label="Trade" htmlFor={`${uid}-trade`} error={errors.trade}>
            <select
              id={`${uid}-trade`}
              className={INPUT}
              value={form.trade}
              onChange={(e) => set("trade")(e.target.value)}
            >
              <option value="">Choose…</option>
              {TRADES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Row>
          <Row label="Phone" htmlFor={`${uid}-phone`} error={errors.phone}>
            <input
              id={`${uid}-phone`}
              className={INPUT}
              type="tel"
              value={form.phone}
              onChange={(e) => set("phone")(e.target.value)}
              autoComplete="tel"
              placeholder="(918) 555-0100"
            />
          </Row>
          <Row label="Email" htmlFor={`${uid}-email`} error={errors.email}>
            <input
              id={`${uid}-email`}
              className={INPUT}
              type="email"
              value={form.email}
              onChange={(e) => set("email")(e.target.value)}
              autoComplete="email"
            />
          </Row>
          <Row label="Website" htmlFor={`${uid}-web`} error={errors.website}>
            <input
              id={`${uid}-web`}
              className={INPUT}
              type="url"
              value={form.website}
              onChange={(e) => set("website")(e.target.value)}
              placeholder="https://"
            />
          </Row>
        </Group>

        <Group
          title="Towns You Serve"
          footer={
            errors.towns ? (
              <span className="text-[#d70015]">{errors.towns}</span>
            ) : (
              "Broken Arrow is live now. The other towns open soon, and you’ll be in them from day one."
            )
          }
        >
          <div className="flex flex-wrap gap-2 p-4">
            {cities.map((c) => {
              const on = form.towns.includes(c.slug);
              return (
                <motion.button
                  key={c.slug}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleTown(c.slug)}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.25 }}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0]",
                    on ? "bg-[#0449f0] text-white" : "bg-[var(--ios-bg)] text-[var(--ios-label)]",
                  )}
                >
                  {on ? <Check aria-hidden="true" className="size-4" strokeWidth={3} /> : null}
                  {c.name}
                  {c.status === "live" ? null : (
                    <span
                      className={cn(
                        "text-[12px] font-medium",
                        on ? "text-white/75" : "text-[var(--ios-secondary)]",
                      )}
                    >
                      soon
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        </Group>

        <Group title="About Your Business">
          <Row label="Short description" htmlFor={`${uid}-desc`} first>
            <textarea
              id={`${uid}-desc`}
              className={cn(INPUT, "min-h-[76px] resize-y")}
              maxLength={160}
              value={form.description}
              onChange={(e) => set("description")(e.target.value)}
              placeholder="One line homeowners see on your card"
            />
          </Row>
          <Row label="Services" htmlFor={`${uid}-svc`}>
            <input
              id={`${uid}-svc`}
              className={INPUT}
              value={servicesText}
              onChange={(e) => setServicesText(e.target.value)}
              placeholder="Separate with commas"
            />
          </Row>
          <Row label="License number" htmlFor={`${uid}-lic`}>
            <input
              id={`${uid}-lic`}
              className={INPUT}
              value={form.licenseNumber}
              onChange={(e) => set("licenseNumber")(e.target.value)}
              placeholder="If your trade needs one"
            />
          </Row>
          <Row label="Insured">
            <Switch label="Insured" on={form.insured} onChange={set("insured")} />
          </Row>
          <Row label="Google reviews link" htmlFor={`${uid}-g`}>
            <input
              id={`${uid}-g`}
              className={INPUT}
              type="url"
              value={form.googleUrl}
              onChange={(e) => set("googleUrl")(e.target.value)}
              placeholder="Optional"
            />
          </Row>
        </Group>

        <Group
          title="Pictures"
          footer={
            sponsored
              ? "Your ad photo fills the top of your Featured card. A wide 16:9 picture works best."
              : "Basic listings show your name and logo. Ad photos are for Featured and Spotlight."
          }
        >
          <div className="grid gap-3 p-4 sm:grid-cols-[1fr_auto]">
            <PictureButton
              label={adPreview ? "Change ad photo" : "Add ad photo"}
              preview={adPreview}
              wide
              onPick={(f) => pick("ad", f)}
            />
            <PictureButton
              label={logoPreview ? "Change logo" : "Add logo"}
              preview={logoPreview}
              onPick={(f) => pick("logo", f)}
            />
          </div>
        </Group>

        {problem ? (
          <p role="alert" className="rounded-2xl bg-white px-4 py-3 text-[15px] text-[#d70015]">
            {problem}
          </p>
        ) : null}

        <PressButton type="submit" disabled={saving} className="h-12 w-full text-[17px]">
          {saving ? "Saving…" : existing ? "Save Changes" : "Send for Review"}
        </PressButton>
      </div>

      {/* live preview */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <h3 className="mb-2 px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
          Preview
        </h3>
        <CardPreview
          name={form.name}
          trade={form.trade}
          description={form.description}
          phone={form.phone}
          website={form.website}
          adUrl={adPreview}
          plan={form.plan}
          licensed={Boolean(form.licenseNumber.trim())}
          insured={form.insured}
        />
        <p className="mt-2 px-4 text-[13px] text-[var(--ios-secondary)]">
          How homeowners see you on the Broken Arrow page.
        </p>
      </aside>
    </form>
  );
}

/** iOS switch: the knob glides on a spring. */
export function Switch({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn(
        "flex h-[31px] w-[51px] items-center rounded-full p-[2px] transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0] focus-visible:ring-offset-2",
        on ? "justify-end bg-[#34c759]" : "justify-start bg-[rgba(120,120,128,0.16)]",
      )}
    >
      <motion.span
        layout
        transition={{ type: "spring", bounce: 0.15, duration: 0.3 }}
        className="size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15),0_3px_1px_rgba(0,0,0,0.06)]"
      />
    </button>
  );
}

function PictureButton({
  label,
  preview,
  wide,
  onPick,
}: {
  label: string;
  preview: string | null;
  wide?: boolean;
  onPick: (f: File | undefined) => void;
}) {
  return (
    <label
      className={cn(
        "relative flex cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[16px] bg-[var(--ios-bg)] text-[14px] font-semibold text-[#0449f0] focus-within:ring-2 focus-within:ring-[#0449f0]",
        wide ? "aspect-video" : "aspect-square w-full sm:w-36",
      )}
    >
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element -- local blob preview
        <img src={preview} alt="" className="absolute inset-0 size-full object-cover" />
      ) : null}
      <span
        className={cn(
          "relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5",
          preview && "bg-white/90 shadow",
        )}
      >
        <ImagePlus aria-hidden="true" className="size-4" /> {label}
      </span>
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => onPick(e.target.files?.[0])}
      />
    </label>
  );
}
