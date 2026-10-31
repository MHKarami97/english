export const EXIT_DURATION_MS = 150;
export const ENTER_DURATION_MS = 280;

const ENTER_DISTANCE_RATIO = 0.45;
const ENTER_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EXIT_EASING = 'cubic-bezier(0.4, 0, 1, 1)';

const translate = (x: number): string => `translate3d(${x}px, 0, 0)`;

/** Slides flashcards in and out with the Web Animations API; only transform and opacity change, so it stays on the compositor. */
export class CardSlideAnimator {
  private get enabled(): boolean {
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** Moves the card off the edge given by `sign` (1 is right, -1 is left) and keeps it hidden until `enter` or `cancel`. */
  async exit(element: HTMLElement, fromX: number, sign: 1 | -1): Promise<void> {
    if (!this.enabled || typeof element.animate !== 'function') return;
    const animation = element.animate(
      [
        { transform: translate(fromX), opacity: 1 },
        { transform: translate(sign * element.offsetWidth), opacity: 0 },
      ],
      { duration: EXIT_DURATION_MS, easing: EXIT_EASING, fill: 'forwards' },
    );
    await animation.finished.catch(() => undefined);
  }

  /** Brings the card in from the edge given by `sign` (1 is right, -1 is left). */
  enter(element: HTMLElement, sign: 1 | -1): void {
    this.cancel(element);
    if (!this.enabled || typeof element.animate !== 'function') return;
    element.animate(
      [
        { transform: translate(sign * element.offsetWidth * ENTER_DISTANCE_RATIO), opacity: 0 },
        { transform: translate(0), opacity: 1 },
      ],
      { duration: ENTER_DURATION_MS, easing: ENTER_EASING },
    );
  }

  cancel(element: HTMLElement): void {
    if (typeof element.getAnimations !== 'function') return;
    for (const animation of element.getAnimations()) animation.cancel();
  }
}
