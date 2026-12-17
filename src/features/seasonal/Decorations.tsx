import type { CSSProperties } from "react";
import type { SeasonalTheme } from "./themes";

/**
 * Deterministic pseudo-random in [0, 1): the pieces must come out the same
 * on the server and in the browser, so Math.random is not an option.
 */
function rand(i: number, salt: number): number {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** Snow, confetti, petals or stars drifting down the whole page. */
export function FallingLayer({ theme }: { theme: SeasonalTheme }) {
  const { shape, colours, count } = theme.fall;

  return (
    <div
      aria-hidden
      className="seasonal-fall pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      {Array.from({ length: count }, (_, i) => {
        const size = 4 + rand(i, 2) * (shape === "snow" ? 5 : 7);
        return (
          <span
            key={i}
            className={`seasonal-piece seasonal-piece--${shape}`}
            style={
              {
                left: `${(rand(i, 1) * 100).toFixed(3)}%`,
                width: `${size.toFixed(2)}px`,
                height: `${(shape === "confetti" ? size * 0.55 : size).toFixed(2)}px`,
                background: colours[i % colours.length],
                opacity: (0.45 + rand(i, 6) * 0.45).toFixed(3),
                animationDuration: `${(10 + rand(i, 3) * 14).toFixed(2)}s`,
                // A negative delay starts the fall mid-flight, so the first
                // screen is never empty.
                animationDelay: `${(-rand(i, 4) * 24).toFixed(2)}s`,
                "--drift": `${Math.round((rand(i, 5) - 0.5) * 140)}px`,
                "--spin": `${Math.round(rand(i, 7) * 720 - 360)}deg`,
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

/**
 * A string of lights, stars, eggs, lanterns or flags hanging under the
 * header. Decorative only: outside the tab order and ignoring the pointer.
 */
export function Garland({ theme }: { theme: SeasonalTheme }) {
  const { shape, colours } = theme.garland;
  const count = shape === "flag" ? 24 : 31;

  return (
    <div className={`garland garland--${shape}`} aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const colour = colours[i % colours.length];
        // Every sixth light hangs lower, for a little variety. Flags all
        // hang level, the way bunting does.
        const low = shape !== "flag" && i % 6 === 3;
        return (
          <span
            key={i}
            className={`garland-piece${low ? " garland-piece--low" : ""}`}
            style={
              {
                background: colour,
                boxShadow: shape === "flag" ? "none" : `0 0 7px ${colour}`,
                animationDelay: `${((i * 137) % 2600) / 1000}s`,
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
