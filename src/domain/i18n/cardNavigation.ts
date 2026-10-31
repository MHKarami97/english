import type { TextDirection } from './locale';

export type Side = 'left' | 'right';
export type CardStep = 'next' | 'previous';

const OPPOSITE: Record<Side, Side> = { left: 'right', right: 'left' };

/** The "next" button sits on the right in LTR and on the left in RTL; the arrow key pointing at it moves forward. */
export function stepForArrowKey(key: Side, direction: TextDirection): CardStep {
  const nextSide: Side = direction === 'rtl' ? 'left' : 'right';
  return key === nextSide ? 'next' : 'previous';
}

/** Dragging the card toward one edge slides the next card in from the opposite edge. */
export function stepForSwipe(dragged: Side, direction: TextDirection): CardStep {
  return stepForArrowKey(OPPOSITE[dragged], direction);
}
/** Physical edge the incoming card slides in from: 1 is the right edge, -1 is the left edge. */
export function slideSign(step: CardStep, direction: TextDirection): 1 | -1 {
  const nextEntersFromRight = direction === 'ltr';
  return (step === 'next') === nextEntersFromRight ? 1 : -1;
}
