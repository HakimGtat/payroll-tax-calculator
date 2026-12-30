/**
 * Geometry for the engraved line work seen on cheques and share certificates.
 * Each function returns SVG path data, so the drawing scales without blurring.
 */

const round = (n: number) => Math.round(n * 10) / 10;

/** Many copies of one wave, each shifted a little, woven into a band. */
export function waveBand(
  width: number,
  middle: number,
  height: number,
  options: { lines: number; wavelength: number; swell: number; spread: number },
): string {
  let path = '';
  for (let line = 0; line < options.lines; line++) {
    const shift = (line / options.lines) * options.spread;
    for (let x = 0; x <= width + 6; x += 6) {
      const swell = 0.58 + 0.42 * Math.cos((2 * Math.PI * x) / options.swell);
      const y = middle + (height / 2) * swell * Math.sin((2 * Math.PI * x) / options.wavelength + shift);
      path += `${x === 0 ? 'M' : 'L'}${x} ${round(y)}`;
    }
  }
  return path;
}

/** A flower of rotated petals with an open centre. */
export function rosette(cx: number, cy: number, radius: number, petals: number, lines: number): string {
  const steps = petals * 24;
  let path = '';
  for (let line = 0; line < lines; line++) {
    const turn = (line / lines) * 2 * Math.PI;
    for (let step = 0; step <= steps; step++) {
      const angle = (step / steps) * 2 * Math.PI;
      const r = radius * (0.76 + 0.24 * Math.sin(petals * angle + turn));
      path += `${step === 0 ? 'M' : 'L'}${round(cx + r * Math.cos(angle))} ${round(cy + r * Math.sin(angle))}`;
    }
    path += 'Z';
  }
  return path;
}

/** A rectangle whose left and right sides are torn along a row of punched holes. */
export function perforated(width: number, height: number): string {
  const r = Math.min(4, width / 5);
  const pitch = 13;
  const holes = Math.floor((height - pitch) / pitch);
  const first = (height - (holes - 1) * pitch) / 2;
  let right = '';
  let left = '';
  for (let i = 0; i < holes; i++) {
    const down = first + i * pitch;
    const up = height - down;
    right += `V${round(down - r)}a${r} ${r} 0 0 0 0 ${2 * r}`;
    left += `V${round(up + r)}a${r} ${r} 0 0 0 0 ${-2 * r}`;
  }
  return `M0 0H${round(width)}${right}V${height}H0${left}Z`;
}
