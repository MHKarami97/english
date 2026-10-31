import type { Word } from '../entities';
import { shuffle, type RandomSource } from '../random';
import { defaultHeadwordMasker, type DefinitionMasker } from './headwordMask';
import type { MatchingQuestion } from './questions';

export const MATCHING_PAIRS_PER_ROUND = 6;

export function buildMatchingRound(
  roundId: string,
  words: readonly Word[],
  variant: MatchingQuestion['variant'],
  random: RandomSource,
  masker: DefinitionMasker = defaultHeadwordMasker,
): MatchingQuestion {
  const ids = words.map((word) => word.id);
  return {
    id: roundId,
    type: 'matching',
    variant,
    pairs: words.map((word) => ({ wordId: word.id, label: word.word, definition: masker.mask(word.definition, word.word) })),
    leftOrder: shuffle(ids, random),
    rightOrder: shuffle(ids, random),
  };
}