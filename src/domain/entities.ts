export type Knowledge = 'unknown' | 'known' | 'new';
export type PackCategory = 'books' | 'idioms' | 'vocabulary' | 'collocations' | 'sentences';
export type ContentSourceKind = 'cdn' | 'local';

export interface BookRef {
  readonly id: string;
  readonly title: string;
  readonly titleFa?: string;
  readonly description?: string;
  readonly descriptionFa?: string;
  readonly category?: PackCategory;
  readonly source?: ContentSourceKind;
  readonly path: string;
}

export interface Book extends BookRef {
  readonly importedAt: number;
  readonly version: string;
}

export interface Unit {
  readonly id: string;
  readonly bookId: string;
  readonly order: number;
  readonly title: string;
  readonly image: string;
}

export interface ExampleSegment {
  readonly text: string;
  readonly highlight: boolean;
}

export interface Word {
  readonly id: string;
  readonly bookId: string;
  readonly unitId: string;
  readonly order: number;
  readonly word: string;
  readonly ipa: string;
  readonly pos: string;
  /** Lower-case parts of speech split out of `pos`; indexed so distractors can be found by POS. */
  readonly posTags: readonly string[];
  readonly definition: string;
  readonly exampleSegments: readonly ExampleSegment[];
  readonly translationFa: string;
  readonly image: string;
  readonly sound: string;
}

export interface UserWordState {
  readonly wordId: string;
  readonly bookId: string;
  readonly isFavorite: boolean;
  readonly knowledge: Knowledge;
  readonly updatedAt: number;
}

export interface Setting {
  readonly key: string;
  readonly value: unknown;
}

export interface Pronunciation {
  readonly ipa: string;
  readonly pos: string;
}
