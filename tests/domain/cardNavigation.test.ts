import { describe, expect, it } from 'vitest';
import { slideSign, stepForArrowKey, stepForSwipe } from '@/domain/i18n/cardNavigation';

describe('stepForArrowKey', () => {
  it('moves forward with ArrowRight in LTR', () => {
    expect(stepForArrowKey('right', 'ltr')).toBe('next');
    expect(stepForArrowKey('left', 'ltr')).toBe('previous');
  });

  it('moves forward with ArrowLeft in RTL', () => {
    expect(stepForArrowKey('left', 'rtl')).toBe('next');
    expect(stepForArrowKey('right', 'rtl')).toBe('previous');
  });
});

describe('stepForSwipe', () => {
  it('moves forward when the card is dragged left in LTR', () => {
    expect(stepForSwipe('left', 'ltr')).toBe('next');
    expect(stepForSwipe('right', 'ltr')).toBe('previous');
  });

  it('moves forward when the card is dragged right in RTL', () => {
    expect(stepForSwipe('right', 'rtl')).toBe('next');
    expect(stepForSwipe('left', 'rtl')).toBe('previous');
  });
});
describe('slideSign', () => {
  it('slides the next card in from the right in LTR and from the left in RTL', () => {
    expect(slideSign('next', 'ltr')).toBe(1);
    expect(slideSign('previous', 'ltr')).toBe(-1);
    expect(slideSign('next', 'rtl')).toBe(-1);
    expect(slideSign('previous', 'rtl')).toBe(1);
  });
});
