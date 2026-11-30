import {
  CONTENT_CDN_DATA_BASE,
  CONTENT_FALLBACK_DATA_BASE,
  fetchWithDataFallback,
} from '@/config/contentSource';
import type { StoryDetail, StorySummary } from '@/domain/stories/models';

export class HttpStoryRepository {
  private indexPromise: Promise<readonly StorySummary[]> | null = null;
  private readonly cache = new Map<string, Promise<StoryDetail>>();

  constructor(
    private readonly primaryBase: string = CONTENT_CDN_DATA_BASE,
    private readonly fallbackBase: string | null = CONTENT_FALLBACK_DATA_BASE,
  ) {}

  list(): Promise<readonly StorySummary[]> {
    if (!this.indexPromise) {
      this.indexPromise = this.fetchJson<readonly StorySummary[]>('stories/index.json').catch((error) => {
        this.indexPromise = null;
        throw error;
      });
    }
    return this.indexPromise;
  }

  get(storyId: string): Promise<StoryDetail> {
    let pending = this.cache.get(storyId);
    if (!pending) {
      pending = this.fetchJson<StoryDetail>(`stories/${storyId}.json`).catch((error) => {
        this.cache.delete(storyId);
        throw error;
      });
      this.cache.set(storyId, pending);
    }
    return pending;
  }

  private async fetchJson<T>(relativePath: string): Promise<T> {
    const response = await fetchWithDataFallback(relativePath, this.primaryBase, this.fallbackBase);
    return (await response.json()) as T;
  }
}
