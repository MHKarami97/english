import { describe, expect, it } from 'vitest';
import { McqDefinitionToWordStrategy, McqWordToDefinitionStrategy } from '@/domain/quiz/strategies';
import { BLANK } from '@/domain/quiz/headwordMask';
import type { DistractorSelector } from '@/domain/quiz/distractors';
import { createSeededRandom } from '@/domain/random';
import { makeWord } from '../helpers/builders';

const breathe = makeWord(1, 1, { word: 'breathe', definition: 'to breathe is to take air into your lungs' });
const swim = makeWord(1, 2, { word: 'swim', definition: 'to swim is to move through water' });

const selector: DistractorSelector = { select: async () => [swim] } as unknown as DistractorSelector;
const context = { selector, random: createSeededRandom(1), optionCount: 2 };

describe('quiz questions never show the tested word', () => {
  it('masks the prompt of a definition-to-word question', async () => {
    const question = await new McqDefinitionToWordStrategy().build(breathe, context);
    expect(question.prompt).toBe(`to ${BLANK} is to take air into your lungs`);
    expect(question.answerLabel).toBe('breathe');
  });

  it('masks every option of a word-to-definition question with its own headword', async () => {
    const question = await new McqWordToDefinitionStrategy().build(breathe, context);
    const texts = question.options.map((option) => option.text);
    expect(texts).toContain(`to ${BLANK} is to take air into your lungs`);
    expect(texts).toContain(`to ${BLANK} is to move through water`);
    expect(question.answerLabel).toBe(breathe.definition);
  });
});
