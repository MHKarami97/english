import type { StoryDetail, StorySummary } from '@/domain/stories/models';

export class HttpStoryRepository {
  private indexPromise: Promise<readonly StorySummary[]> | null = null;
  private readonly cache = new Map<string, Promise<StoryDetail>>();

  constructor(private readonly baseUrl: string = typeof import.meta !== 'undefined' ? (import.meta.env?.BASE_URL ?? '/') : '/') {}

  list(): Promise<readonly StorySummary[]> {
    if (!this.indexPromise) {
      this.indexPromise = this.fetchJson<readonly StorySummary[]>(`${this.baseUrl}data/stories/index.json`).catch((error) => {
        this.indexPromise = null;
        throw error;
      });
    }
    return this.indexPromise;
  }

  get(storyId: string): Promise<StoryDetail> {
    let pending = this.cache.get(storyId);
    if (!pending) {
      pending = this.fetchJson<StoryDetail>(`${this.baseUrl}data/stories/${encodeURIComponent(storyId)}.json`).catch((error) => {
        this.cache.delete(storyId);
        throw error;
      });
      this.cache.set(storyId, pending);
    }
    return pending;
  }

  private async fetchJson<T>(url: string): Promise<T> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Failed to fetch ${url} (HTTP ${response.status})`);
    return (await response.json()) as T;
  }
}
