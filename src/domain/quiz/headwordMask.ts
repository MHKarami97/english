export const BLANK = '_____';

/** Hides the word being tested inside the text that describes it. */
export interface DefinitionMasker {
  mask(text: string, headword: string): string;
}

const MIN_STEMMED_LENGTH = 4;
const SUFFIXES = 'e|es|ed|d|ing|s|er|ers|ly|ion|ions|ment|ments|al';
const Y_ENDINGS = 'y|ies|ied|ying|ily|iness';
const WORD_CHAR = String.raw`\p{L}\p{N}`;

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function tokenPattern(token: string): string {
  if (token.length < MIN_STEMMED_LENGTH) return `${escapeRegExp(token)}(?:s|es|ed|ing)?`;
  if (token.endsWith('y')) return `${escapeRegExp(token.slice(0, -1))}(?:${Y_ENDINGS})`;
  const stem = token.endsWith('e') ? token.slice(0, -1) : token;
  return `${escapeRegExp(stem)}(?:${SUFFIXES})?`;
}

/**
 * Replaces the headword and its regular inflections (breathe, breathes, breathed, breathing) with a blank.
 * Irregular forms such as "ran" for "run" are not detected.
 */
export class HeadwordMasker implements DefinitionMasker {
  private readonly patterns = new Map<string, RegExp | null>();

  mask(text: string, headword: string): string {
    const pattern = this.patternFor(headword);
    return pattern ? text.replace(pattern, BLANK) : text;
  }

  private patternFor(headword: string): RegExp | null {
    const key = headword.trim().toLowerCase();
    if (!this.patterns.has(key)) this.patterns.set(key, this.compile(key));
    return this.patterns.get(key) ?? null;
  }

  private compile(key: string): RegExp | null {
    const tokens = key.split(new RegExp(`[^${WORD_CHAR}'-]+`, 'u')).filter((token) => token.length > 0);
    if (tokens.length === 0) return null;
    const body = tokens.map(tokenPattern).join(`[^${WORD_CHAR}]+`);
    return new RegExp(`(?<![${WORD_CHAR}])${body}(?![${WORD_CHAR}])`, 'giu');
  }
}

export const defaultHeadwordMasker: DefinitionMasker = new HeadwordMasker();
