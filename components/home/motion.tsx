"use client";

import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { useRef } from "react";

const spring = { type: "spring", stiffness: 170, damping: 22 } as const;

/** Rises and settles the first time it scrolls into view. */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 44,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  return (
    <motion.div
      data-reveal
      className={className}
      initial={{ opacity: 0, y, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: "0px 0px -60px 0px" }}
      transition={{ ...spring, delay }}
    >
      {children}
    </motion.div>
  );
}

/** A headline whose words swing up one after another. */
export function WordRise({ text, className }: { text: string; className?: string }) {
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <motion.span
        aria-hidden="true"
        initial="down"
        whileInView="up"
        viewport={{ once: true, margin: "0px 0px -40px 0px" }}
        transition={{ staggerChildren: 0.07 }}
      >
        {text.split(" ").map((word, i) => (
          <span key={i} className="-mb-[0.18em] inline-block overflow-hidden pb-[0.18em]">
            <motion.span
              data-reveal
              className="inline-block origin-bottom-left"
              variants={{ down: { y: "110%", rotate: 6 }, up: { y: 0, rotate: 0 } }}
              transition={spring}
            >
              {word}
            </motion.span>
            &nbsp;
          </span>
        ))}
      </motion.span>
    </span>
  );
}

/** Leans toward the pointer like a card in the hand, then springs back. */
export function Tilt({
  children,
  className,
  max = 9,
}: {
  children: React.ReactNode;
  className?: string;
  max?: number;
}) {
  const calm = useReducedMotion();
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rotateY = useSpring(
    useTransform(px, (v) => v * max),
    { stiffness: 220, damping: 18 },
  );
  const rotateX = useSpring(
    useTransform(py, (v) => -v * max),
    { stiffness: 220, damping: 18 },
  );

  return (
    <motion.div
      className={className}
      style={{ rotateX, rotateY, transformPerspective: 900 }}
      onPointerMove={(event) => {
        if (calm || event.pointerType !== "mouse") return;
        const box = event.currentTarget.getBoundingClientRect();
        px.set(((event.clientX - box.left) / box.width) * 2 - 1);
        py.set(((event.clientY - box.top) / box.height) * 2 - 1);
      }}
      onPointerLeave={() => {
        px.set(0);
        py.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

/** Drifts its content against the scroll, so a picture has depth in its frame. */
export function Parallax({
  children,
  className,
  amount = 5,
  zoom = 1.12,
}: {
  children: React.ReactNode;
  className?: string;
  /** Travel, as a percentage of the element's height. */
  amount?: number;
  zoom?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const calm = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [`-${amount}%`, `${amount}%`]);

  return (
    <div ref={ref} className={className}>
      <motion.div className="absolute inset-0" style={calm ? undefined : { y, scale: zoom }}>
        {children}
      </motion.div>
    </div>
  );
}

const entrances = {
  /** Grows out of the ground. */
  grow: { from: { scaleY: 0, scaleX: 0.7, opacity: 0 }, origin: "50% 100%" },
  /** Falls in and lands. */
  drop: { from: { y: -190, rotate: -10, opacity: 0 }, origin: "50% 100%" },
  /** Rolls in from the left. */
  roll: { from: { x: -190, rotate: -9, opacity: 0 }, origin: "50% 100%" },
} as const;

export type Entrance = keyof typeof entrances;

/** The illustrated object on a category tile, with an entrance of its own. */
export function TileArt({
  children,
  entrance,
  delay,
  className,
}: {
  children: React.ReactNode;
  entrance: Entrance;
  delay: number;
  className?: string;
}) {
  const { from, origin } = entrances[entrance];
  return (
    <motion.div
      data-reveal
      className={className}
      style={{ transformOrigin: origin }}
      initial={from}
      whileInView={{ x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1, opacity: 1 }}
      viewport={{ once: true, margin: "0px 0px -80px 0px" }}
      transition={{
        type: "spring",
        stiffness: 210,
        damping: entrance === "drop" ? 13 : 16,
        delay,
        opacity: { duration: 0.2, delay },
      }}
    >
      {children}
    </motion.div>
  );
}

/** The handyman pops up from behind the blue band. */
export function PopUp({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      data-reveal
      className={className}
      initial={{ y: "85%", rotate: 8 }}
      whileInView={{ y: 0, rotate: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ type: "spring", stiffness: 150, damping: 12, delay: 0.25 }}
    >
      {children}
    </motion.div>
  );
}
