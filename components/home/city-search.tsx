"use client";

import { MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import styles from "@/components/home/home.module.css";

const sections = [
  { value: "services", label: "Home services" },
  { value: "homes", label: "Homes for sale" },
  { value: "around", label: "Eat & shop" },
  { value: "sales", label: "Garage sales" },
  { value: "directory", label: "Business directory" },
] as const;

type Hit = { name: string; slug: string; status: "live" | "soon" | "none"; metro: string | null };

/**
 * The hero search: type a ZIP or a town, pick what you're looking for, go.
 *
 * Town names autocomplete from every Oklahoma town (GET /api/towns); a full
 * ZIP shows the towns it covers. Submitting goes to /find, which jumps
 * straight to a live town page or explains what's near you.
 */
export function CitySearch() {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState("");
  const [section, setSection] = useState<string>("services");
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const text = q.trim();
    const digits = text.replace(/\D/g, "");
    const isDigits = /^\d+$/.test(text);
    if ((isDigits && digits.length < 5) || (!isDigits && text.length < 2)) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/towns?q=${encodeURIComponent(text)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : { towns: [] }))
        .then((d: { towns: Hit[] }) => {
          setHits(d.towns);
          setActive(-1);
        })
        .catch(() => {});
    }, 140);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  function go(text: string) {
    const value = text.trim();
    if (!value) return;
    setOpen(false);
    router.push(`/find?q=${encodeURIComponent(value)}&section=${section}`);
  }

  // Short queries keep the last results in state but don't show them.
  const text = q.trim();
  const ready = /^\d+$/.test(text) ? text.length >= 5 : text.length >= 2;
  const showList = open && ready && hits.length > 0;

  return (
    <form
      ref={box}
      onSubmit={(e) => {
        e.preventDefault();
        const isZip = /^\d{5}/.test(q.trim());
        go(active >= 0 && hits[active] && !isZip ? hits[active].name : q);
      }}
      className={styles.search}
      aria-label="Find your town"
    >
      <MapPin aria-hidden="true" className={styles.pin} />
      <label htmlFor="hh-town" className="sr-only">
        ZIP code or town
      </label>
      <input
        id="hh-town"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder="ZIP code or town"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => (i + 1) % hits.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => (i <= 0 ? hits.length - 1 : i - 1));
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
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

      {showList ? (
        <ul id={listId} role="listbox" aria-label="Matching towns" className={styles.suggest}>
          {hits.map((hit, i) => (
            <li
              key={hit.slug}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? styles.suggestActive : undefined}
              onMouseDown={(e) => {
                e.preventDefault();
                setQ(hit.name);
                go(hit.name);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <MapPin aria-hidden="true" className={styles.suggestPin} />
              <span className={styles.suggestName}>
                {hit.name}
                <span className={styles.suggestMetro}>
                  {hit.metro
                    ? hit.metro === hit.name
                      ? `${hit.name} area`
                      : `${hit.metro} metro`
                    : "Oklahoma"}
                </span>
              </span>
              <span
                className={
                  hit.status === "live"
                    ? styles.tagLive
                    : hit.status === "soon"
                      ? styles.tagSoon
                      : styles.tagNone
                }
              >
                {hit.status === "live" ? "Live" : hit.status === "soon" ? "Soon" : "Not yet"}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}
