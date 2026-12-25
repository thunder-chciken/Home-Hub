"use client";

import { MapPin } from "lucide-react";
import { useState } from "react";

import styles from "@/components/home/home.module.css";
import type { State } from "@/lib/data/home-showcase";

const sections = [
  { value: "homes", label: "Homes for sale" },
  { value: "services", label: "Home services" },
  { value: "around", label: "Eat & shop" },
  { value: "directory", label: "Business directory" },
] as const;

/**
 * The hero search: one white pill with a town, a section and a blue button.
 * Only live cities can be picked; the rest are listed, marked "soon" and
 * disabled, so nobody is sent to a page that does not exist yet.
 */
export function CitySearch({ states }: { states: readonly State[] }) {
  const cities = states.flatMap((state) => state.metros.flatMap((metro) => metro.cities ?? []));
  const firstLive = cities.find((city) => city.status === "live");
  const [city, setCity] = useState(firstLive?.slug ?? "");
  const [section, setSection] = useState<string>("services");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = cities.find((c) => c.slug === city);
    // Town pages are static HTML outside the Next router, so leave the app.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- not a Next.js page
    if (target?.href) window.location.assign(`${target.href}#${section}`);
  }

  return (
    <form onSubmit={submit} className={styles.search} aria-label="Find a city">
      <MapPin aria-hidden="true" className={styles.pin} />
      <label htmlFor="hh-city" className="sr-only">
        City
      </label>
      <select id="hh-city" value={city} onChange={(e) => setCity(e.target.value)}>
        {states.flatMap((state) =>
          state.metros.map((metro) => (
            <optgroup key={`${state.slug}-${metro.name}`} label={`${state.name} · ${metro.name}`}>
              {metro.cities
                ? metro.cities.map((c) => (
                    <option key={c.slug} value={c.slug} disabled={c.status !== "live"}>
                      {c.name}, {c.state}
                      {c.status !== "live" ? " (soon)" : ""}
                    </option>
                  ))
                : metro.towns?.map((town) => (
                    <option key={town} value="" disabled>
                      {town} (soon)
                    </option>
                  ))}
            </optgroup>
          )),
        )}
      </select>
      <span aria-hidden="true" className={styles.divider} />
      <label htmlFor="hh-section" className="sr-only">
        Looking for
      </label>
      <select id="hh-section" value={section} onChange={(e) => setSection(e.target.value)}>
        {sections.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      <button type="submit" className={styles.go}>
        Explore
      </button>
    </form>
  );
}
