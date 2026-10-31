import { describe, expect, it } from 'vitest';
import { BLANK, HeadwordMasker } from '@/domain/quiz/headwordMask';

describe('HeadwordMasker', () => {
  const masker = new HeadwordMasker();

  it('blanks the headword in its own definition', () => {
    expect(masker.mask('to breathe is to take air into your lungs', 'breathe')).toBe(`to ${BLANK} is to take air into your lungs`);
  });

  it.each(['breathes', 'breathed', 'breathing', 'Breathe'])('blanks the form "%s"', (form) => {
    expect(masker.mask(`they ${form} slowly`, 'breathe')).toBe(`they ${BLANK} slowly`);
  });

  it('handles words ending in y', () => {
    expect(masker.mask('a happy person shows happiness', 'happy')).toBe(`a ${BLANK} person shows ${BLANK}`);
  });

  it('handles phrases and their inflections', () => {
    expect(masker.mask('he gives up easily', 'give up')).toBe(`he ${BLANK} easily`);
  });

  it('does not touch longer unrelated words', () => {
    expect(masker.mask('unbreathable air', 'breathe')).toBe('unbreathable air');
  });

  it('returns the text unchanged for an empty headword', () => {
    expect(masker.mask('some text', '  ')).toBe('some text');
  });
});
