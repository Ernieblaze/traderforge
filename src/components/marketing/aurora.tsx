/**
 * Animated ambient background.
 *
 * Three large, blurred color blobs that slowly drift and breathe (the CSS
 * `aurora` keyframe), plus a faint tech grid and a scatter of rising particles.
 * It's the difference between a page that sits there and one that feels alive.
 *
 * Entirely decorative and `aria-hidden`; pointer-events off so it never
 * intercepts clicks. All motion is CSS, so it stays a server component — and
 * the reduced-motion media query in globals.css freezes it for anyone who asks.
 */
export function Aurora({ variant = "hero" }: { variant?: "hero" | "soft" }) {
  const strong = variant === "hero";

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      {/* Drifting blobs. Mixed easing/speeds so they never sync up. */}
      <div
        className="animate-aurora absolute -left-24 -top-32 size-[38rem] rounded-full bg-gain/20 blur-[120px] will-change-transform"
        style={{ opacity: strong ? 1 : 0.6 }}
      />
      <div
        className="animate-aurora-slow absolute -right-20 -top-10 size-[32rem] rounded-full bg-gold/[0.14] blur-[120px] will-change-transform"
        style={{ opacity: strong ? 1 : 0.55 }}
      />
      <div
        className="animate-aurora absolute bottom-0 left-1/3 size-[30rem] rounded-full bg-info/10 blur-[130px] will-change-transform"
        style={{ animationDelay: "-8s", opacity: strong ? 0.9 : 0.5 }}
      />

      {/* Tech grid, faded toward the edges with a radial mask. */}
      <div
        className="absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage:
            "linear-gradient(var(--color-border-subtle) 1px, transparent 1px), linear-gradient(90deg, var(--color-border-subtle) 1px, transparent 1px)",
          backgroundSize: "clamp(38px, 5vw, 64px) clamp(38px, 5vw, 64px)",
          maskImage:
            "radial-gradient(ellipse 70% 60% at 50% 30%, black, transparent 75%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 70% 60% at 50% 30%, black, transparent 75%)",
        }}
      />

      {strong && <Particles />}
    </div>
  );
}

/**
 * Rising particles — the "flying" elements.
 *
 * Positions/sizes/delays are a fixed table (not random) so the server and
 * client render identically and there's no hydration mismatch. Each rises,
 * fades in, and fades out on a loop via the `rise` keyframe.
 */
function Particles() {
  const particles = [
    { left: "12%", size: 6, delay: "0s", dur: "11s", op: 0.5 },
    { left: "24%", size: 4, delay: "3s", dur: "9s", op: 0.4 },
    { left: "38%", size: 8, delay: "6s", dur: "13s", op: 0.35 },
    { left: "52%", size: 5, delay: "1.5s", dur: "10s", op: 0.5 },
    { left: "63%", size: 4, delay: "4.5s", dur: "12s", op: 0.4 },
    { left: "77%", size: 7, delay: "2s", dur: "11s", op: 0.4 },
    { left: "88%", size: 5, delay: "7s", dur: "9.5s", op: 0.45 },
    { left: "6%", size: 4, delay: "5s", dur: "12.5s", op: 0.35 },
  ];

  return (
    <>
      {particles.map((p, i) => (
        <span
          key={i}
          className="animate-rise absolute bottom-1/4 rounded-full bg-gain will-change-transform"
          style={
            {
              left: p.left,
              width: p.size,
              height: p.size,
              animationDelay: p.delay,
              animationDuration: p.dur,
              "--rise-opacity": p.op,
              filter: "blur(0.5px)",
            } as React.CSSProperties
          }
        />
      ))}
    </>
  );
}
