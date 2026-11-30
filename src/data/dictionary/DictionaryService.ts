import {
  CONTENT_CDN_DATA_BASE,
  CONTENT_FALLBACK_DATA_BASE,
  fetchWithDataFallback,
} from '@/config/contentSource';
import type { DictionaryEntry } from '@/domain/stories/models';

export interface OnlineWordDetail {
  readonly ipa?: string;
  readonly audioUrl?: string;
  readonly meanings: readonly { readonly pos: string; readonly definition: string; readonly example?: string }[];
}

function normalizeLookup(raw: string): string {
  return raw.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, '');
}

function stemCandidates(word: string): string[] {
  const candidates = [word];
  if (word.endsWith('ies') && word.length > 4) candidates.push(`${word.slice(0, -3)}y`);
  if (word.endsWith('es') && word.length > 3) candidates.push(word.slice(0, -2));
  if (word.endsWith('s') && word.length > 3) candidates.push(word.slice(0, -1));
  if (word.endsWith('ied') && word.length > 4) candidates.push(`${word.slice(0, -3)}y`);
  if (word.endsWith('ed') && word.length > 3) {
    candidates.push(word.slice(0, -2), word.slice(0, -1));
  }
  if (word.endsWith('ing') && word.length > 4) {
    candidates.push(word.slice(0, -3), `${word.slice(0, -3)}e`);
  }
  if (word.endsWith('ly') && word.length > 4) candidates.push(word.slice(0, -2));
  return candidates;
}

export class DictionaryService {
  private loadPromise: Promise<readonly DictionaryEntry[]> | null = null;
  private byWord = new Map<string, DictionaryEntry>();

  constructor(
    private readonly primaryBase: string = CONTENT_CDN_DATA_BASE,
    private readonly fallbackBase: string | null = CONTENT_FALLBACK_DATA_BASE,
  ) {}

  async ensureLoaded(): Promise<readonly DictionaryEntry[]> {
    if (!this.loadPromise) {
      this.loadPromise = fetchWithDataFallback('dictionary/en-fa.json', this.primaryBase, this.fallbackBase)
        .then(async (response) => {
          const entries = (await response.json()) as DictionaryEntry[];
          this.byWord = new Map(entries.map((entry) => [entry.w.toLowerCase(), entry]));
          return entries;
        })
        .catch((error) => {
          this.loadPromise = null;
          throw error;
        });
    }
    return this.loadPromise;
  }

  async lookup(rawWord: string): Promise<DictionaryEntry | null> {
    await this.ensureLoaded();
    const clean = normalizeLookup(rawWord);
    if (!clean) return null;
    for (const candidate of stemCandidates(clean)) {
      const hit = this.byWord.get(candidate);
      if (hit) return hit;
    }
    return null;
  }

  async search(rawQuery: string, limit = 40): Promise<readonly DictionaryEntry[]> {
    const entries = await this.ensureLoaded();
    const q = rawQuery.trim().toLowerCase();
    if (!q) return [];
    const exactOrPrefix: DictionaryEntry[] = [];
    const contains: DictionaryEntry[] = [];
    const isPersian = /[\u0600-\u06FF]/.test(q);

    for (const entry of entries) {
      if (isPersian) {
        if (entry.fa.some((meaning) => meaning.includes(q))) {
          contains.push(entry);
          if (contains.length >= limit) break;
        }
        continue;
      }
      const lower = entry.w.toLowerCase();
      if (lower.startsWith(q)) {
        exactOrPrefix.push(entry);
        if (exactOrPrefix.length >= limit) break;
      } else if (contains.length < limit && lower.includes(q)) {
        contains.push(entry);
      }
    }
    return [...exactOrPrefix, ...contains].slice(0, limit);
  }

  async fetchOnline(rawWord: string): Promise<OnlineWordDetail | null> {
    const clean = normalizeLookup(rawWord);
    if (!clean || !navigator.onLine) return null;
    try {
      const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`);
      if (!response.ok) return null;
      const body = (await response.json()) as Array<{
        phonetics?: Array<{ text?: string; audio?: string }>;
        meanings?: Array<{ partOfSpeech?: string; definitions?: Array<{ definition?: string; example?: string }> }>;
      }>;
      const first = body[0];
      if (!first) return null;
      const phonetic = first.phonetics?.find((p) => p.text || p.audio);
      const meanings = (first.meanings ?? []).flatMap((m) =>
        (m.definitions ?? []).slice(0, 2).map((d) => ({
          pos: m.partOfSpeech ?? '',
          definition: d.definition ?? '',
          example: d.example,
        })),
      );
      return {
        ipa: phonetic?.text,
        audioUrl: phonetic?.audio || undefined,
        meanings: meanings.slice(0, 4),
      };
    } catch {
      return null;
    }
  }
}
