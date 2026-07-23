"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * Shared entrance choreography.
 *
 * Everything on a page should enter with the *same* curve and roughly the same
 * distance — inconsistent motion is what makes a dashboard feel assembled from
 * parts. Use `<Stagger>` around a group and `<StaggerItem>` per child; reach
 * for `<Reveal>` only for one-off elements.
 *
 * All of it collapses to a plain fade when the OS asks for reduced motion.
 */

const EASE = [0.16, 1, 0.3, 1] as const;

const containerVariants: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.06, delayChildren: 0.04 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: EASE },
  },
};

const reducedItemVariants: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.2 } },
};

export function Stagger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof motion.div>) {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof motion.div>) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      variants={reduced ? reducedItemVariants : itemVariants}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

/** One-off entrance for an element that isn't part of a staggered group. */
export function Reveal({
  delay = 0,
  className,
  children,
}: {
  delay?: number;
  className?: string;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      // `once` — re-animating on every scroll-by is noise, not delight.
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: reduced ? 0.2 : 0.5, ease: EASE, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Row/cell that scales in slightly on press. Use for tappable list items. */
export function Pressable({
  className,
  children,
  ...props
}: React.ComponentProps<typeof motion.div>) {
  return (
    <motion.div
      whileTap={{ scale: 0.985 }}
      transition={{ duration: 0.15, ease: EASE }}
      className={cn("origin-center", className)}
      {...props}
    >
      {children}
    </motion.div>
  );
}
