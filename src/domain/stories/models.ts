export type StoryLevel = 'beginner' | 'intermediate' | 'advanced';

export interface StorySummary {
  readonly id: string;
  readonly title: string;
  readonly origin: string;
  readonly level: StoryLevel;
  readonly wordCount: number;
  readonly readingMinutes: number;
  readonly sectionCount: number;
  readonly questionCount: number;
  readonly excerpt: string;
  readonly path: string;
}

export interface StorySection {
  readonly index: number;
  readonly text: string;
  readonly paragraphs: readonly string[];
}

export interface StoryQuestion {
  readonly id: number;
  readonly sectionIndex: number;
  readonly attribute: string;
  readonly question: string;
  readonly answers: readonly string[];
}

export interface StoryGlossaryItem {
  readonly word: string;
  readonly ipa: string;
  readonly pos: string;
  readonly def: string;
  readonly fa: string;
}

export interface StoryDetail {
  readonly id: string;
  readonly title: string;
  readonly origin: string;
  readonly level: StoryLevel;
  readonly wordCount: number;
  readonly readingMinutes: number;
  readonly sections: readonly StorySection[];
  readonly questions: readonly StoryQuestion[];
  readonly glossary: readonly StoryGlossaryItem[];
}

export interface DictionaryEntry {
  readonly w: string;
  readonly fa: readonly string[];
  readonly ipa?: string;
  readonly pos?: string;
  readonly def?: string;
  readonly ex?: string;
  readonly syn?: readonly string[];
  readonly col?: readonly string[];
}
