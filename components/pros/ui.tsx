"use client";

import { BadgeCheck, Clock, Globe, Phone, ShieldCheck, XCircle } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";

import { cities } from "@/lib/data/home-showcase";
import { PLAN_NAMES, PLAN_TINTS, type ProPlan, type ProReview } from "@/lib/pros/types";
import { cn } from "@/lib/utils";

/**
 * Apple-app building blocks for the business panel: inset grouped sections,
 * iOS rows, a segmented control with a sliding thumb, capsules, and the
 * preview of the card homeowners see on a town page.
 */

export const CARD =
  "rounded-[22px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.04)]";

export const townName = (slug: string) => cities.find((c) => c.slug === slug)?.name ?? slug;

export function Group({
  title,
  footer,
  children,
}: {
  title?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      {title ? (
        <h3 className="mb-2 px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
          {title}
        </h3>
      ) : null}
      <div className={cn(CARD, "overflow-hidden")}>{children}</div>
      {footer ? (
        <p className="mt-2 px-4 text-[13px] leading-snug text-[var(--ios-secondary)]">{footer}</p>
      ) : null}
    </section>
  );
}

/** One iOS row: label on the left, control on the right, hairline between rows. */
export function Row({
  label,
  htmlFor,
  first,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  first?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="relative px-4">
      {first ? null : (
        <span
          aria-hidden="true"
          className="absolute top-0 right-0 left-4 h-px bg-[var(--ios-sep)]"
        />
      )}
      <div className="flex min-h-[50px] flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:gap-4">
        <label
          htmlFor={htmlFor}
          className="shrink-0 text-[15px] font-medium text-[var(--ios-label)] sm:w-40"
        >
          {label}
        </label>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      {error ? <p className="pb-2 text-[13px] text-[#d70015]">{error}</p> : null}
    </div>
  );
}

export const INPUT =
  "w-full rounded-[10px] bg-[var(--ios-bg)] px-3 py-2 text-[16px] text-[var(--ios-label)] outline-none placeholder:text-[var(--ios-tertiary)] focus-visible:ring-2 focus-visible:ring-[#007aff]";

export function Segmented<T extends string>({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-[11px] bg-[rgba(118,118,128,0.12)] p-[3px]"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className="relative shrink-0 rounded-[9px] px-4 py-1.5 text-[14px] font-semibold whitespace-nowrap text-[var(--ios-label)] outline-none focus-visible:ring-2 focus-visible:ring-[#007aff]"
          >
            {on ? (
              <motion.span
                layoutId={`seg-${id}`}
                transition={{ type: "spring", bounce: 0, duration: 0.35 }}
                className="absolute inset-0 rounded-[9px] bg-white shadow-[0_3px_8px_rgba(0,0,0,0.12),0_3px_1px_rgba(0,0,0,0.04)]"
              />
            ) : null}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function PressButton({
  children,
  tint = "#007aff",
  kind = "filled",
  className,
  ...rest
}: {
  children: ReactNode;
  tint?: string;
  kind?: "filled" | "tinted" | "plain";
} & Omit<React.ComponentProps<typeof motion.button>, "children">) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      transition={{ type: "spring", bounce: 0, duration: 0.25 }}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[16px] font-semibold outline-none focus-visible:ring-4 focus-visible:ring-black/10 disabled:opacity-50",
        kind === "filled" && "text-white",
        className,
      )}
      style={
        kind === "filled"
          ? { background: tint }
          : kind === "tinted"
            ? { background: `${tint}1f`, color: tint }
            : { color: tint }
      }
      {...rest}
    >
      {children}
    </motion.button>
  );
}

export function ReviewCapsule({ review }: { review: ProReview }) {
  const look = {
    waiting: { icon: Clock, text: "Waiting for Review", color: "#c93400" },
    approved: { icon: BadgeCheck, text: "Live on Home Hub", color: "#248a3d" },
    removed: { icon: XCircle, text: "Not Shown", color: "#d70015" },
  }[review];
  const Icon = look.icon;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[13px] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
      style={{ color: look.color }}
    >
      <Icon aria-hidden="true" className="size-4" /> {look.text}
    </span>
  );
}

export function PlanCapsule({ plan }: { plan: ProPlan }) {
  return (
    <span
      className="inline-flex items-center rounded-full px-3 py-1 text-[13px] font-semibold text-white"
      style={{ background: PLAN_TINTS[plan] }}
    >
      {PLAN_NAMES[plan]}
    </span>
  );
}

/** Contacts-style initials badge, or the business logo when there is one. */
export function Monogram({
  name,
  logoUrl,
  size = 56,
}: {
  name: string;
  logoUrl?: string | null;
  size?: number;
}) {
  if (logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- Supabase storage URL
      <img
        src={logoUrl}
        alt=""
        width={size}
        height={size}
        className="shrink-0 rounded-full bg-white object-cover shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
        style={{ width: size, height: size }}
      />
    );
  }
  const initials = name
    .split(/\s+/)
    .filter((w) => /^[a-z0-9]/i.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#a7a7ad] to-[#86868c] font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initials || "?"}
    </span>
  );
}

/** What homeowners see on a town page: the ad, name, trade, buttons. */
export function CardPreview({
  name,
  trade,
  description,
  phone,
  website,
  adUrl,
  plan,
  licensed,
  insured,
}: {
  name: string;
  trade: string;
  description: string;
  phone: string;
  website: string;
  adUrl: string | null;
  plan: ProPlan;
  licensed: boolean;
  insured: boolean;
}) {
  const sponsored = plan !== "basic";
  return (
    <div className={cn(CARD, "overflow-hidden")}>
      {sponsored ? (
        <div className="relative aspect-video bg-[var(--ios-bg)]">
          {adUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview or storage URL
            <img src={adUrl} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-[14px] text-[var(--ios-secondary)]">
              Your ad photo goes here (16:9)
            </span>
          )}
          <span
            className="absolute top-2.5 right-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase"
            style={{ background: plan === "spotlight" ? "#7d3cf0" : "#248a3d" }}
          >
            {plan === "spotlight" ? "#1 Spotlight" : "Sponsored"}
          </span>
        </div>
      ) : null}
      <div className="p-4">
        <p className="text-[12px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
          {trade || "Your trade"}
        </p>
        <p className="mt-0.5 text-[19px] font-bold tracking-[-0.01em] text-[var(--ios-label)]">
          {name || "Your business name"}
        </p>
        {description ? (
          <p className="mt-1 text-[14px] leading-snug text-[var(--ios-secondary)]">{description}</p>
        ) : null}
        {licensed || insured ? (
          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] font-semibold text-[#248a3d]">
            {licensed ? (
              <span className="inline-flex items-center gap-1">
                <ShieldCheck aria-hidden="true" className="size-3.5" /> Licensed
              </span>
            ) : null}
            {insured ? (
              <span className="inline-flex items-center gap-1">
                <ShieldCheck aria-hidden="true" className="size-3.5" /> Insured
              </span>
            ) : null}
          </p>
        ) : null}
        <div className="mt-3 flex gap-2">
          <span className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#34c759] text-[14px] font-semibold text-white">
            <Phone aria-hidden="true" className="size-4" /> {phone || "Call"}
          </span>
          {website ? (
            <span className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#007aff1f] px-4 text-[14px] font-semibold text-[#007aff]">
              <Globe aria-hidden="true" className="size-4" /> Website
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
