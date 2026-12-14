/**
 * The two creases a letter keeps after it has been folded in thirds to fit an
 * envelope — the "fold crease" the reading view was specced to have
 * (2026-09-14 composer spec, decision 6) and never got.
 *
 * Each crease is a pair of hairlines: the valley in `paper-edge` and, one
 * pixel under it, the lit ridge in `paper-app`. No new colour, no image.
 *
 * Pass through PaperTexture's `ornament` slot (alongside a FoldedCorner, as a
 * fragment, if both apply) so the lines run edge to edge of the paper and paint
 * under the words. Reading surfaces only: the modal and the public letter.
 * Motion-free, so the public route stays light.
 */
export function Creases() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <Crease position="top-1/3" />
      <Crease position="top-2/3" />
    </div>
  )
}

function Crease({ position }: { position: 'top-1/3' | 'top-2/3' }) {
  return (
    <div className={`absolute inset-x-0 ${position}`}>
      <div className="h-px bg-paper-edge" />
      <div className="h-px bg-paper-app/80" />
    </div>
  )
}
