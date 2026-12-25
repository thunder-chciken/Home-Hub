import { useId } from "react";

import styles from "./tier-art.module.css";

/**
 * Looping header art for the plan cards (CSS keyframes, transform/opacity
 * only, stops under prefers-reduced-motion). Purely decorative: aria-hidden.
 */

const VIEW = "0 0 320 168";

/** Basic: get found. A pin drops onto a little street map, ripples spread. */
export function BasicArt() {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox={VIEW} className={styles.art} aria-hidden="true">
      <defs>
        <linearGradient id={`b-bg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eaf3ff" />
          <stop offset="1" stopColor="#cfe2ff" />
        </linearGradient>
      </defs>
      <rect width="320" height="168" fill={`url(#b-bg-${id})`} />
      {/* blocks + streets */}
      <g fill="#ffffff" opacity="0.75">
        <rect x="18" y="16" width="70" height="40" rx="8" />
        <rect x="100" y="16" width="90" height="40" rx="8" />
        <rect x="202" y="16" width="100" height="40" rx="8" />
        <rect x="18" y="68" width="110" height="38" rx="8" />
        <rect x="190" y="68" width="112" height="38" rx="8" />
        <rect x="18" y="118" width="60" height="36" rx="8" />
        <rect x="90" y="118" width="120" height="36" rx="8" />
        <rect x="222" y="118" width="80" height="36" rx="8" />
      </g>
      <path d="M0 62 H320 M0 112 H320 M94 0 V168 M196 0 V168" stroke="#b9d3fb" strokeWidth="3" />
      <path d="M140 0 C150 50 170 90 160 168" stroke="#9cc2fa" strokeWidth="5" fill="none" />
      {/* ripples + shadow at the pin's base */}
      <ellipse
        className={styles.ripple}
        cx="160"
        cy="104"
        rx="34"
        ry="12"
        fill="none"
        stroke="#0449f0"
        strokeWidth="2"
      />
      <ellipse
        className={styles.ripple2}
        cx="160"
        cy="104"
        rx="34"
        ry="12"
        fill="none"
        stroke="#0449f0"
        strokeWidth="2"
      />
      <ellipse
        className={styles.pinShadow}
        cx="160"
        cy="104"
        rx="11"
        ry="4"
        fill="#0a2a5c"
        opacity="0.35"
      />
      {/* pin */}
      <g className={styles.pin}>
        <path
          d="M160 104 C160 104 140 80 140 66 A20 20 0 1 1 180 66 C180 80 160 104 160 104 Z"
          fill="#0449f0"
        />
        <circle cx="160" cy="65" r="7.5" fill="#fff" />
      </g>
      {/* tag */}
      <g className={styles.tag}>
        <rect x="190" y="50" width="104" height="30" rx="15" fill="#fff" />
        <circle cx="206" cy="65" r="6" fill="#34c759" />
        <rect x="218" y="59" width="64" height="5" rx="2.5" fill="#1c1c1e" opacity="0.8" />
        <rect x="218" y="68" width="42" height="4" rx="2" fill="#8e8e93" opacity="0.7" />
      </g>
    </svg>
  );
}

/** Featured: your card rises to the top of the list and the phone rings. */
export function FeaturedArt() {
  const id = useId().replace(/:/g, "");
  const row = (y: number, extra?: string) => (
    <g transform={`translate(0 ${y})`} className={extra}>
      <rect x="40" y="0" width="200" height="32" rx="10" fill="#fff" opacity="0.92" />
      <circle cx="58" cy="16" r="8" fill="#d1d1d6" />
      <rect x="74" y="9" width="90" height="6" rx="3" fill="#c7c7cc" />
      <rect x="74" y="19" width="60" height="5" rx="2.5" fill="#e5e5ea" />
    </g>
  );
  return (
    <svg viewBox={VIEW} className={styles.art} aria-hidden="true">
      <defs>
        <linearGradient id={`f-bg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e3f8e9" />
          <stop offset="1" stopColor="#bfeccd" />
        </linearGradient>
        <filter id={`f-sh-${id}`} x="-20%" y="-40%" width="140%" height="180%">
          <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#1f7a3d" floodOpacity="0.28" />
        </filter>
      </defs>
      <rect width="320" height="168" fill={`url(#f-bg-${id})`} />
      {/* the other businesses slide down a row */}
      <g className={styles.others}>
        {row(64)}
        {row(104)}
        {row(144)}
      </g>
      {/* yours rises to the top */}
      <g className={styles.yours} transform="translate(0 0)">
        <g transform="translate(0 22)">
          <rect
            className={styles.glow}
            x="34"
            y="-6"
            width="212"
            height="44"
            rx="14"
            fill="#34c759"
            opacity="0.25"
          />
          <rect
            x="40"
            y="0"
            width="200"
            height="32"
            rx="10"
            fill="#fff"
            filter={`url(#f-sh-${id})`}
          />
          <circle cx="58" cy="16" r="8" fill="#34c759" />
          <path
            d="M54.5 16 l2.5 2.5 5-5"
            stroke="#fff"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
          <rect x="74" y="9" width="84" height="6" rx="3" fill="#1c1c1e" opacity="0.85" />
          <rect x="74" y="19" width="56" height="5" rx="2.5" fill="#8e8e93" />
          <rect x="176" y="9" width="54" height="14" rx="7" fill="#34c759" opacity="0.15" />
          <rect x="183" y="14" width="40" height="4" rx="2" fill="#1f7a3d" />
        </g>
      </g>
      {/* phone + waves */}
      <g transform="translate(262 74)">
        <path
          className={styles.wave}
          d="M22 -10 a16 16 0 0 1 0 32"
          stroke="#1f7a3d"
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
        <path
          className={styles.wave2}
          d="M30 -18 a26 26 0 0 1 0 48"
          stroke="#1f7a3d"
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
        <g className={styles.phone}>
          <circle cx="6" cy="6" r="18" fill="#34c759" />
          <path
            d="M-1 -1.5 c0.8-1.4 2.2-1.6 3.2-0.6 l2 2 c0.9 0.9 0.8 2.2-0.2 3 l-1 0.9 c0.9 1.9 2.4 3.4 4.3 4.3 l0.9-1 c0.8-1 2.1-1.1 3-0.2 l2 2 c1 1 0.8 2.4-0.6 3.2 c-6.4 2.6-16.1-7.1-13.6-13.6 z"
            fill="#fff"
          />
        </g>
      </g>
    </svg>
  );
}

/** Spotlight: a stage light sweeps in and lands on the gold #1 badge. */
export function SpotlightArt() {
  const id = useId().replace(/:/g, "");
  const sparkle = (x: number, y: number, s: number, delay: string) => (
    <path
      className={styles.sparkle}
      style={{ animationDelay: delay }}
      d={`M${x} ${y - s} L${x + s * 0.28} ${y - s * 0.28} L${x + s} ${y} L${x + s * 0.28} ${y + s * 0.28} L${x} ${y + s} L${x - s * 0.28} ${y + s * 0.28} L${x - s} ${y} L${x - s * 0.28} ${y - s * 0.28} Z`}
      fill="#ffe08a"
    />
  );
  return (
    <svg viewBox={VIEW} className={styles.art} aria-hidden="true">
      <defs>
        <linearGradient id={`s-bg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#24124f" />
          <stop offset="1" stopColor="#5a26b0" />
        </linearGradient>
        <linearGradient id={`s-beam-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff6d6" stopOpacity="0.85" />
          <stop offset="1" stopColor="#ffd860" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`s-gold-${id}`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff0b3" />
          <stop offset="0.55" stopColor="#ffcc33" />
          <stop offset="1" stopColor="#d99a00" />
        </radialGradient>
      </defs>
      <rect width="320" height="168" fill={`url(#s-bg-${id})`} />
      {/* faint rising bars */}
      <g fill="#ffffff" opacity="0.12">
        {[22, 50, 78, 238, 266, 294].map((x, i) => (
          <rect
            key={x}
            className={styles.bar}
            style={{ animationDelay: `${i * 0.08}s` }}
            x={x - 9}
            y={168 - (40 + ((i * 17) % 50))}
            width="18"
            height={40 + ((i * 17) % 50)}
            rx="4"
          />
        ))}
      </g>
      {/* rotating light rays behind the badge */}
      <g className={styles.rays} opacity="0.13">
        {Array.from({ length: 16 }, (_, i) => (
          <rect
            key={i}
            x="158"
            y="38"
            width="4"
            height="52"
            rx="2"
            fill="#ffe08a"
            transform={`rotate(${i * 22.5} 160 90)`}
          />
        ))}
      </g>
      {/* the beam, hinged at the top-left lamp */}
      <g transform="translate(18 0)">
        <polygon className={styles.beam} points="0,0 200,66 96,150" fill={`url(#s-beam-${id})`} />
      </g>
      <circle cx="18" cy="0" r="10" fill="#ffe9a8" />
      {/* #1 badge */}
      <g className={styles.badge}>
        <circle cx="160" cy="90" r="34" fill={`url(#s-gold-${id})`} />
        <circle
          cx="160"
          cy="90"
          r="27"
          fill="none"
          stroke="#fff3c4"
          strokeWidth="2"
          opacity="0.8"
        />
        <text
          x="160"
          y="101"
          textAnchor="middle"
          fontSize="30"
          fontWeight="800"
          fill="#5a3a00"
          fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
        >
          #1
        </text>
      </g>
      {sparkle(112, 52, 8, "0s")}
      {sparkle(212, 58, 6, "0.3s")}
      {sparkle(204, 128, 7, "0.55s")}
      {sparkle(120, 124, 5, "0.8s")}
    </svg>
  );
}
