"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

type NetworkInformation = { saveData?: boolean; effectiveType?: string };

/**
 * The neighborhood street under the search bar: a 20-second loop with its
 * first frame as the still. The still is what loads first and what stays for
 * anybody on a thin connection or who has asked for less motion. The video
 * fades in once it can play and pauses while it is off screen.
 */
export function HeroVideo({
  src,
  smallSrc,
  poster,
  alt,
}: {
  src?: string;
  /** Lighter file for phones. */
  smallSrc?: string;
  poster: string;
  alt: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || !src) return;

    const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const connection =
      (navigator as Navigator & { connection?: NetworkInformation }).connection ?? {};
    const thinPipe =
      connection.saveData === true || /^(slow-2g|2g|3g)$/.test(connection.effectiveType ?? "");
    if (lessMotion || thinPipe) return;

    const onReady = () => setReady(true);
    video.addEventListener("playing", onReady, { once: true });
    video.src = smallSrc && window.matchMedia("(max-width: 767px)").matches ? smallSrc : src;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) video.play()?.catch(() => {});
      else video.pause();
    });
    observer.observe(video);
    return () => {
      observer.disconnect();
      video.removeEventListener("playing", onReady);
    };
  }, [src, smallSrc]);

  return (
    <>
      <Image src={poster} alt={alt} fill priority sizes="100vw" className="object-cover" />
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="none"
        aria-hidden="true"
        tabIndex={-1}
        className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}
      />
    </>
  );
}
