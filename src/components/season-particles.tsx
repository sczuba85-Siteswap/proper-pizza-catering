import type { ActiveSeason } from "@/lib/seasons";

const GLYPH: Record<ActiveSeason["particle"], string> = { snow: "❄", spark: "✦", heart: "♥", leaf: "✿", star: "✧" };
const COLOR: Record<ActiveSeason["particle"], string> = { snow: "#ffffff", spark: "#e8c36a", heart: "#e0527f", leaf: "#d9661b", star: "#e8c36a" };

// Deterministic "random" so server and browser render the same flakes
const FLAKES = Array.from({ length: 28 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return { left: r(1) * 100, size: 9 + r(2) * 14, duration: 9 + r(3) * 12, delay: -r(4) * 20, drift: (r(5) - 0.5) * 80, opacity: 0.45 + r(6) * 0.5 };
});

/** Gentle falling seasonal decoration. Purely decorative; hidden for people who prefer reduced motion. */
export function SeasonParticles({ season }: { season: ActiveSeason }) {
  const glyph = GLYPH[season.particle], color = COLOR[season.particle];
  return (
    <div aria-hidden className="season-particles pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {FLAKES.map((f, i) => (
        <span key={i} className="season-flake" style={{
          left: `${f.left}%`, fontSize: f.size, color, opacity: f.opacity,
          animationDuration: `${f.duration}s`, animationDelay: `${f.delay}s`,
          ["--drift" as string]: `${f.drift}px`,
          textShadow: season.particle === "snow" ? "0 0 3px rgba(38,34,31,.35)" : undefined,
        }}>{glyph}</span>
      ))}
    </div>
  );
}
