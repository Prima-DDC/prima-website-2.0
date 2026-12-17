import type { ThemeKey } from "./themes";

/**
 * Where each ornament sits on the logo, as a share of the image box, so it
 * follows the logo to whatever height a surface renders it at. The santa hat
 * is drawn tip-left and sits on the shield's apex; the rest are round marks
 * that perch on the upper right corner.
 */
const PLACEMENT: Record<ThemeKey, string> = {
  christmas: "left-[13.3%] top-[12.6%] w-[36%]",
  new_year: "left-[56%] top-[-6%] w-[26%]",
  eid: "left-[56%] top-[-2%] w-[30%]",
  easter: "left-[56%] top-[-2%] w-[30%]",
  ghana: "left-[56%] top-[-2%] w-[30%]",
};

/**
 * The seasonal ornament worn by the logo. The drawing lives in
 * public/seasonal/<theme>.svg, which the tab icons are built from too, so
 * there is one drawing per theme rather than one per surface.
 */
export function LogoBadge({ theme }: { theme: ThemeKey }) {
  return (
    // A plain img on purpose: this is a fixed decorative overlay, and the
    // image optimizer does not serve SVG.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/seasonal/${theme}.svg`}
      alt=""
      aria-hidden
      className={`pointer-events-none absolute ${PLACEMENT[theme]}`}
    />
  );
}
