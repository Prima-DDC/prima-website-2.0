/**
 * Builds public/icon-<theme>.png: the shield mark wearing each holiday
 * ornament from public/seasonal/<theme>.svg, so the tab icon matches the
 * dressing on the site. Run it again if the mark or an ornament changes:
 *
 *   node scripts/build-seasonal-icons.mjs
 */
import sharp from "sharp";
import fs from "node:fs/promises";

const SIZE = 256;
const SOURCE = "public/icon.png";

/**
 * Per theme: how wide the ornament is as a share of the canvas, which point
 * of the ornament is being placed (a share of its own box), and where that
 * point lands on the canvas (a share of the canvas). The santa hat is placed
 * by the middle of its brim so it sits on the shield's apex; the round marks
 * are placed by their centre on the shield's upper right.
 */
const PLACEMENT = {
  christmas: { width: 0.72, anchor: { x: 87 / 146, y: 66 / 88 }, at: { x: 0.5, y: 0.26 } },
  new_year: { width: 0.3, anchor: { x: 0.5, y: 0.5 }, at: { x: 0.74, y: 0.3 } },
  eid: { width: 0.34, anchor: { x: 0.5, y: 0.5 }, at: { x: 0.74, y: 0.3 } },
  easter: { width: 0.34, anchor: { x: 0.5, y: 0.5 }, at: { x: 0.74, y: 0.3 } },
  ghana: { width: 0.34, anchor: { x: 0.5, y: 0.5 }, at: { x: 0.74, y: 0.3 } },
};

const mark = sharp(SOURCE);
const { width: mw, height: mh } = await mark.metadata();

// The shield sits in the lower middle, leaving the top for the ornament.
const shieldW = Math.round(SIZE * 0.62);
const shieldH = Math.round((mh / mw) * shieldW);
const shieldLeft = Math.round((SIZE - shieldW) / 2);
const shieldTop = SIZE - shieldH - 8;
const shield = await sharp(SOURCE).resize(shieldW, shieldH).png().toBuffer();

/** Keeps a composite inside the canvas, which sharp requires. */
const clamp = (value, span) => Math.max(0, Math.min(Math.round(value), SIZE - span));

for (const [theme, place] of Object.entries(PLACEMENT)) {
  const file = `public/seasonal/${theme}.svg`;
  const svg = await fs.readFile(file);
  const { width: bw, height: bh } = await sharp(svg).metadata();

  const width = Math.round(SIZE * place.width);
  const height = Math.round((bh / bw) * width);
  const badge = await sharp(svg).resize(width, height).png().toBuffer();

  const out = `public/icon-${theme}.png`;
  await sharp({
    create: {
      width: SIZE,
      height: SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      { input: shield, left: shieldLeft, top: shieldTop },
      {
        input: badge,
        left: clamp(SIZE * place.at.x - width * place.anchor.x, width),
        top: clamp(SIZE * place.at.y - height * place.anchor.y, height),
      },
    ])
    .png()
    .toFile(out);

  const { size } = await fs.stat(out);
  console.log(`wrote ${out} (${SIZE}x${SIZE}, ${Math.round(size / 1024)} KB)`);
}
