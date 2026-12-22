"use client";

import { useEffect, useRef, useState } from "react";

type NetworkInformation = { saveData?: boolean; effectiveType?: string };

/**
 * The Broken Arrow hero video, behind the network home's hero.
 *
 * Same rules as the city page: the still is the poster and the fallback, and
 * the 3.5MB video only loads on a wide screen, over a decent connection, for
 * somebody who has not asked for less motion. It fades in once it can play,
 * and the cream scrim fades in with it so the still is never scrimmed twice.
 */
export function HeroVideo({ src, poster }: { src: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;

    const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const connection =
      (navigator as Navigator & { connection?: NetworkInformation }).connection ?? {};
    const thinPipe =
      connection.saveData === true || /^(slow-2g|2g|3g)$/.test(connection.effectiveType ?? "");
    if (lessMotion || thinPipe) return;

    const wide = window.matchMedia("(min-width: 900px)");
    const play = () => video.play()?.catch(() => {});

    const start = () => {
      if (video.getAttribute("src")) return;
      video.addEventListener(
        "canplay",
        () => {
          setReady(true);
          // A play() fired before the source loaded is rejected; ask again.
          play();
        },
        { once: true },
      );
      video.src = src;
      video.load();
      play();
    };

    if (wide.matches) start();

    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        start();
        play();
      } else {
        video.pause();
      }
    };
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, [src]);

  return (
    <>
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="none"
        poster={poster}
        aria-hidden="true"
        tabIndex={-1}
        className={`pointer-events-none absolute inset-0 z-0 h-full w-full object-cover object-[center_32%] transition-opacity duration-900 ${ready ? "opacity-100" : "opacity-0"}`}
      />
      <div
        aria-hidden="true"
        className={`hh-hero-scrim pointer-events-none absolute inset-0 z-[1] transition-opacity duration-900 ${ready ? "opacity-100" : "opacity-0"}`}
      />
    </>
  );
}
