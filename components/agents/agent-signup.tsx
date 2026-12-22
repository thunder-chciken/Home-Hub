"use client";

import { useState } from "react";

import { Avatar, Notice, Section, TextArea } from "@/components/agents/shared";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { saveAgent, toWebp, type AgentInput } from "@/lib/agent-proto/store";
import type { Agent } from "@/lib/agent-proto/types";

const SAMPLE: AgentInput = {
  fullName: "Jordan Avery",
  email: "jordan@example.com",
  phone: "(918) 555-0142",
  licenseNumber: "OK-000000",
  brokerage: "Sample Realty Group",
  bio: "Broken Arrow agent for 9 years. I live off Kenosha and know every neighbourhood from Battle Creek to Forest Ridge.",
};

/**
 * Agent sign-up (Council item I-01): name, contact, Oklahoma license number
 * and brokerage. The license is checked once by the Home Hub team on the OREC
 * public lookup before the agent's first listing goes live.
 * Also edits an existing profile.
 */
export function AgentSignup({
  existing,
  onSaved,
}: {
  existing?: Agent | null;
  onSaved: (agent: Agent) => void;
}) {
  const [form, setForm] = useState({
    fullName: existing?.fullName ?? "",
    email: existing?.email ?? "",
    phone: existing?.phone ?? "",
    licenseNumber: existing?.licenseNumber ?? "",
    brokerage: existing?.brokerage ?? "",
    bio: existing?.bio ?? "",
  });
  // A newly picked photo, not uploaded until the form is saved.
  const [headshot, setHeadshot] = useState<Blob | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function pickHeadshot(file: File | undefined) {
    if (!file) return;
    const { blob } = await toWebp(file, 600, 0.85);
    setHeadshot(blob);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: Record<string, string[]> = {};
    if (!form.fullName.trim()) next.fullName = ["Add your name"];
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = ["Add a working email"];
    if (form.phone.replace(/\D/g, "").length < 10) next.phone = ["Add a 10-digit phone number"];
    if (!form.licenseNumber.trim()) next.licenseNumber = ["Add your Oklahoma license number"];
    if (!form.brokerage.trim())
      next.brokerage = ["Oklahoma requires your brokerage on every listing"];
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    setProblem(null);
    try {
      // The database clears the license check if the license or brokerage changed.
      const agent = await saveAgent(form, headshot ?? undefined);
      setHeadshot(null);
      onSaved(agent);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Could not save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {!existing ? (
        <Notice>
          Posting is free. Every call, text and email goes straight to you. We never sell or share
          your leads.{" "}
          <button
            type="button"
            className="text-accent-text font-bold underline"
            onClick={() => setForm({ ...SAMPLE })}
          >
            Fill in a sample agent
          </button>
        </Notice>
      ) : null}

      <Section title="About you" hint="This is what buyers see next to your listings.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            id="fullName"
            label="Full name"
            value={form.fullName}
            onChange={set("fullName")}
            errors={errors.fullName}
            autoComplete="name"
          />
          <Field
            id="brokerage"
            label="Brokerage"
            hint="As registered with OREC"
            value={form.brokerage}
            onChange={set("brokerage")}
            errors={errors.brokerage}
          />
          <Field
            id="phone"
            label="Phone (calls and texts)"
            type="tel"
            value={form.phone}
            onChange={set("phone")}
            errors={errors.phone}
            autoComplete="tel"
          />
          <Field
            id="email"
            label="Email"
            type="email"
            value={form.email}
            onChange={set("email")}
            errors={errors.email}
            autoComplete="email"
          />
          <Field
            id="licenseNumber"
            label="Oklahoma license number"
            hint="We check it once on the state lookup"
            value={form.licenseNumber}
            onChange={set("licenseNumber")}
            errors={errors.licenseNumber}
          />
          <div>
            <span className="text-ink-strong block text-sm font-medium">Headshot</span>
            <div className="mt-1.5 flex items-center gap-4">
              <Avatar
                blob={headshot}
                url={existing?.headshotUrl}
                name={form.fullName || "?"}
                className="size-16 text-lg"
              />
              <label className="text-accent-text cursor-pointer text-sm font-bold underline">
                {headshot || existing?.headshotUrl ? "Change photo" : "Add a photo"}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => pickHeadshot(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>
        </div>
        <TextArea
          id="bio"
          label="Short bio"
          hint="One or two lines. Optional."
          className="mt-5"
          value={form.bio}
          onChange={set("bio")}
          maxLength={400}
        />
      </Section>

      {problem ? (
        <div role="alert">
          <Notice tone="warning">{problem}</Notice>
        </div>
      ) : null}

      <Button type="submit" size="lg" disabled={saving}>
        {saving ? "Saving…" : existing ? "Save profile" : "Create my agent account"}
      </Button>
    </form>
  );
}
