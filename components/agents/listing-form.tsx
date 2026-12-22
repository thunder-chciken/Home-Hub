"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useState } from "react";

import { PhotoManager } from "@/components/agents/photo-manager";
import { Notice, Section, Select, TextArea } from "@/components/agents/shared";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { embedUrl, fairHousingFlags } from "@/lib/agent-proto/rules";
import { newKey, saveListing } from "@/lib/agent-proto/store";
import {
  PROPERTY_TYPES,
  type Listing,
  type ListingPhoto,
  type PropertyType,
  type StandardStatus,
} from "@/lib/agent-proto/types";
import { cities } from "@/lib/data/home-showcase";

const STATUS_OPTIONS: readonly { value: StandardStatus; label: string }[] = [
  { value: "Active", label: "Active" },
  { value: "Pending", label: "Pending" },
  { value: "Closed", label: "Sold" },
];

const TOWN_OPTIONS = cities.map((c) => ({
  value: c.slug,
  label: c.status === "live" ? c.name : `${c.name} (page coming soon)`,
}));

type Draft = {
  UnparsedAddress: string;
  town: string;
  PostalCode: string;
  ListPrice: string;
  BedroomsTotal: string;
  BathroomsTotalInteger: string;
  LivingArea: string;
  LotSizeAcres: string;
  YearBuilt: string;
  PropertyType: PropertyType;
  PublicRemarks: string;
  StandardStatus: StandardStatus;
  ListingId: string;
  videoUrl: string;
  VirtualTourURLUnbranded: string;
  openHouseDate: string;
  openHouseStart: string;
  openHouseEnd: string;
};

function toDraft(l?: Listing | null): Draft {
  const s = (n: number | null | undefined) => (n == null ? "" : String(n));
  return {
    UnparsedAddress: l?.UnparsedAddress ?? "",
    town: l?.town ?? "broken-arrow",
    PostalCode: l?.PostalCode ?? "",
    ListPrice: s(l?.ListPrice),
    BedroomsTotal: s(l?.BedroomsTotal),
    BathroomsTotalInteger: s(l?.BathroomsTotalInteger),
    LivingArea: s(l?.LivingArea),
    LotSizeAcres: s(l?.LotSizeAcres),
    YearBuilt: s(l?.YearBuilt),
    PropertyType: l?.PropertyType ?? "Single family",
    PublicRemarks: l?.PublicRemarks ?? "",
    StandardStatus: l?.StandardStatus ?? "Active",
    ListingId: l?.ListingId ?? "",
    videoUrl: l?.videoUrl ?? "",
    VirtualTourURLUnbranded: l?.VirtualTourURLUnbranded ?? "",
    openHouseDate: l?.openHouseDate ?? "",
    openHouseStart: l?.openHouseStart ?? "",
    openHouseEnd: l?.openHouseEnd ?? "",
  };
}

const num = (v: string) => Number(v.replace(/[^\d.]/g, ""));

/**
 * One-page listing form (Council items I-03, I-04, I-06, I-07, I-11, I-12).
 * New listings wait for the Home Hub team before they show on a town page.
 */
export function ListingForm({
  agentId,
  existing,
  onSaved,
  onCancel,
}: {
  agentId: string;
  existing?: Listing | null;
  onSaved: (listing: Listing) => void;
  onCancel: () => void;
}) {
  const [d, setD] = useState<Draft>(() => toDraft(existing));
  const [photos, setPhotos] = useState<ListingPhoto[]>(existing?.photos ?? []);
  const [consent, setConsent] = useState(Boolean(existing?.sellerConsentAt));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const set = (key: keyof Draft) => (e: { target: { value: string } }) => {
    setD((x) => ({ ...x, [key]: e.target.value }));
    // Clear a field's error as soon as the agent starts fixing it.
    if (errors[key]) setErrors((x) => omit(x, key));
  };
  const err = (k: string) => (errors[k] ? [errors[k]] : undefined);

  const flags = fairHousingFlags(d.PublicRemarks);
  const video = d.videoUrl ? embedUrl(d.videoUrl) : null;
  const tour = d.VirtualTourURLUnbranded ? embedUrl(d.VirtualTourURLUnbranded) : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const x: Record<string, string> = {};
    if (!d.UnparsedAddress.trim()) x.UnparsedAddress = "Add the street address";
    if (!(num(d.ListPrice) > 0)) x.ListPrice = "Add the asking price";
    if (d.PropertyType !== "Land") {
      if (!(num(d.BedroomsTotal) >= 0) || d.BedroomsTotal === "")
        x.BedroomsTotal = "How many bedrooms?";
      if (!(num(d.BathroomsTotalInteger) > 0)) x.BathroomsTotalInteger = "How many bathrooms?";
      if (!(num(d.LivingArea) > 0)) x.LivingArea = "Add the square feet";
    }
    if (!photos.length) x.photos = "Add at least one photo";
    if (d.videoUrl && !video) x.videoUrl = "Use a YouTube or Vimeo link";
    if (d.VirtualTourURLUnbranded && !tour)
      x.VirtualTourURLUnbranded = "Use a Matterport, YouTube or Vimeo link";
    if (!consent) x.consent = "Confirm you have the seller's and your broker's OK";
    setErrors(x);
    if (Object.keys(x).length) {
      document
        .getElementById(Object.keys(x)[0] === "photos" ? "photos" : Object.keys(x)[0]!)
        ?.focus();
      return;
    }

    setSaving(true);
    const now = new Date().toISOString();
    const statusChanged = existing?.StandardStatus !== d.StandardStatus;
    const listing: Listing = {
      ListingKey: existing?.ListingKey ?? newKey(),
      agentId: existing?.agentId ?? agentId,
      ListingId: d.ListingId.trim(),
      UnparsedAddress: d.UnparsedAddress.trim(),
      town: d.town,
      PostalCode: d.PostalCode.trim(),
      ListPrice: num(d.ListPrice),
      BedroomsTotal: num(d.BedroomsTotal) || 0,
      BathroomsTotalInteger: num(d.BathroomsTotalInteger) || 0,
      LivingArea: num(d.LivingArea) || 0,
      LotSizeAcres: d.LotSizeAcres ? num(d.LotSizeAcres) : null,
      YearBuilt: d.YearBuilt ? num(d.YearBuilt) : null,
      PropertyType: d.PropertyType,
      PublicRemarks: d.PublicRemarks.trim(),
      StandardStatus: d.StandardStatus,
      StatusChangeTimestamp: statusChanged ? now : (existing?.StatusChangeTimestamp ?? now),
      VirtualTourURLUnbranded: d.VirtualTourURLUnbranded.trim(),
      videoUrl: d.videoUrl.trim(),
      openHouseDate: d.openHouseDate,
      openHouseStart: d.openHouseStart,
      openHouseEnd: d.openHouseEnd,
      photos,
      sellerConsentAt: existing?.sellerConsentAt || now,
      review: existing?.review ?? "waiting",
      ModificationTimestamp: now,
      // Editing counts as confirming the home is still for sale.
      confirmedAt: now,
      createdAt: existing?.createdAt ?? now,
    };
    setProblem(null);
    try {
      await saveListing(listing);
      onSaved(listing);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Could not save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Section title="The home">
        <div className="grid gap-5 sm:grid-cols-6">
          <Field
            id="UnparsedAddress"
            label="Street address"
            className="sm:col-span-4"
            value={d.UnparsedAddress}
            onChange={set("UnparsedAddress")}
            errors={err("UnparsedAddress")}
            placeholder="2418 S Aspen Ave"
          />
          <Field
            id="PostalCode"
            label="ZIP"
            className="sm:col-span-2"
            inputMode="numeric"
            value={d.PostalCode}
            onChange={set("PostalCode")}
            maxLength={5}
          />
          <Select
            id="town"
            label="Town"
            className="sm:col-span-3"
            options={TOWN_OPTIONS}
            value={d.town}
            onChange={set("town")}
          />
          <Select
            id="PropertyType"
            label="Type"
            className="sm:col-span-3"
            options={PROPERTY_TYPES.map((t) => ({ value: t, label: t }))}
            value={d.PropertyType}
            onChange={set("PropertyType")}
          />
          <Field
            id="ListPrice"
            label="Price ($)"
            className="sm:col-span-2"
            inputMode="numeric"
            value={d.ListPrice}
            onChange={set("ListPrice")}
            errors={err("ListPrice")}
            placeholder="289,900"
          />
          <Field
            id="BedroomsTotal"
            label="Beds"
            className="sm:col-span-2"
            inputMode="numeric"
            value={d.BedroomsTotal}
            onChange={set("BedroomsTotal")}
            errors={err("BedroomsTotal")}
          />
          <Field
            id="BathroomsTotalInteger"
            label="Baths"
            className="sm:col-span-2"
            inputMode="decimal"
            value={d.BathroomsTotalInteger}
            onChange={set("BathroomsTotalInteger")}
            errors={err("BathroomsTotalInteger")}
          />
          <Field
            id="LivingArea"
            label="Square feet"
            className="sm:col-span-2"
            inputMode="numeric"
            value={d.LivingArea}
            onChange={set("LivingArea")}
            errors={err("LivingArea")}
          />
          <Field
            id="LotSizeAcres"
            label="Lot (acres)"
            className="sm:col-span-2"
            inputMode="decimal"
            value={d.LotSizeAcres}
            onChange={set("LotSizeAcres")}
            placeholder="0.25"
          />
          <Field
            id="YearBuilt"
            label="Year built"
            className="sm:col-span-2"
            inputMode="numeric"
            value={d.YearBuilt}
            onChange={set("YearBuilt")}
            maxLength={4}
          />
        </div>
      </Section>

      <Section title="Photos" hint="The first photo is the cover on the town page.">
        <div id="photos" tabIndex={-1}>
          <PhotoManager
            photos={photos}
            onChange={(next) => {
              setPhotos(next);
              if (next.length && errors.photos) setErrors((x) => omit(x, "photos"));
            }}
            error={errors.photos}
          />
        </div>
      </Section>

      <Section title="Description" hint="Describe the home, not who should live in it.">
        <TextArea
          id="PublicRemarks"
          label="What makes it special"
          value={d.PublicRemarks}
          onChange={set("PublicRemarks")}
          maxLength={2000}
          rows={6}
        />
        <p className="text-ink-muted mt-1 text-right text-xs">{d.PublicRemarks.length}/2000</p>
        {flags.length ? (
          <div className="mt-3 space-y-2" role="status">
            {flags.map((f) => (
              <Notice key={f.phrase} tone="warning">
                <CircleAlert
                  aria-hidden="true"
                  className="text-warning mr-1.5 inline size-4 align-[-3px]"
                />
                <strong>&ldquo;{f.phrase}&rdquo;</strong> may break fair-housing rules. {f.tip}
              </Notice>
            ))}
          </div>
        ) : null}
      </Section>

      <Section
        title="Video and 3D tour"
        hint="Paste a link. We play it from YouTube, Vimeo or Matterport, so there's nothing to upload."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Field
              id="videoUrl"
              label="Video link (optional)"
              type="url"
              value={d.videoUrl}
              onChange={set("videoUrl")}
              errors={err("videoUrl")}
              placeholder="https://youtu.be/…"
            />
            {video ? <LinkOk>Video found</LinkOk> : null}
          </div>
          <div>
            <Field
              id="VirtualTourURLUnbranded"
              label="3D tour link (optional)"
              type="url"
              value={d.VirtualTourURLUnbranded}
              onChange={set("VirtualTourURLUnbranded")}
              errors={err("VirtualTourURLUnbranded")}
              placeholder="https://my.matterport.com/show/?m=…"
            />
            {tour ? <LinkOk>Tour found</LinkOk> : null}
          </div>
        </div>
      </Section>

      <Section
        title="Open house"
        hint="Optional. Shows an “Open house” badge the week of, then disappears on its own."
      >
        <div className="grid gap-5 sm:grid-cols-3">
          <Field
            id="openHouseDate"
            label="Date"
            type="date"
            value={d.openHouseDate}
            onChange={set("openHouseDate")}
          />
          <Field
            id="openHouseStart"
            label="Starts"
            type="time"
            value={d.openHouseStart}
            onChange={set("openHouseStart")}
          />
          <Field
            id="openHouseEnd"
            label="Ends"
            type="time"
            value={d.openHouseEnd}
            onChange={set("openHouseEnd")}
          />
        </div>
      </Section>

      <Section title="Status and permission">
        <div className="grid gap-5 sm:grid-cols-2">
          <Select
            id="StandardStatus"
            label="Status"
            options={STATUS_OPTIONS}
            value={d.StandardStatus}
            onChange={set("StandardStatus")}
          />
          <Field
            id="ListingId"
            label="MLS number (optional)"
            value={d.ListingId}
            onChange={set("ListingId")}
            hint="If it's already in the MLS"
          />
        </div>
        <label className="mt-6 flex items-start gap-3">
          <input
            id="consent"
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="accent-accent mt-1 size-5 shrink-0"
          />
          <span className="text-ink text-sm leading-relaxed">
            I have the seller&rsquo;s written permission and my broker&rsquo;s approval to advertise
            this home, and I&rsquo;ll follow my MLS&rsquo;s rules for publicly marketed listings.
          </span>
        </label>
        {errors.consent ? <p className="text-danger mt-2 text-sm">{errors.consent}</p> : null}
      </Section>

      {problem ? (
        <div role="alert">
          <Notice tone="warning">{problem}</Notice>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={saving}>
          {saving
            ? photos.some((p) => p.blob)
              ? "Uploading photos…"
              : "Saving…"
            : existing
              ? "Save changes"
              : "Post listing"}
        </Button>
        <Button variant="secondary" size="lg" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      {!existing ? (
        <p className="text-ink-muted text-sm">
          New listings go to the Home Hub team for a quick check before they appear on the town
          page.
        </p>
      ) : null}
    </form>
  );
}

function LinkOk({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-green mt-1.5 flex items-center gap-1.5 text-sm font-medium">
      <CircleCheck aria-hidden="true" className="size-4" /> {children}
    </p>
  );
}

function omit(errors: Record<string, string>, key: string) {
  const next = { ...errors };
  delete next[key];
  return next;
}
