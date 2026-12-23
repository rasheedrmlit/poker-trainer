// Rendered artwork; see art/README.md for how it is made.
import tables from '../assets/art/tables.json';

const files = import.meta.glob('../assets/art/*.webp', { eager: true, query: '?url', import: 'default' });
export const art = name => files[`../assets/art/${name}.webp`];

/** The table image closest in shape to a rail `width` x `height` on screen. */
export function tableArt(width, height, theme) {
  const want = Math.log(width / height);
  const shapeOf = ([, m]) => Math.log((m.rx * m.aspect) / m.ry);
  const [shape, m] = Object.entries(tables).reduce((best, entry) =>
    (Math.abs(shapeOf(entry) - want) < Math.abs(shapeOf(best) - want) ? entry : best));
  // Line the rail's centre line in the picture up with the seats around the box.
  const w = width / (2 * m.rx);
  const h = height / (2 * m.ry);
  return {
    src: art(`table-${shape}-${theme}`),
    style: { width: w, height: h, left: -(m.x - m.rx) * w, top: -(m.y - m.ry) * h }
  };
}
