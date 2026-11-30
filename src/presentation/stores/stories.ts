import { ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import { container } from '@/container';
import { SettingKey } from '@/application/settingKeys';
import type { StoryDetail, StorySummary } from '@/domain/stories/models';

export const useStoriesStore = defineStore('stories', () => {
  const stories = shallowRef<readonly StorySummary[]>([]);
  const readIds = ref<ReadonlySet<string>>(new Set());
  const current = shallowRef<StoryDetail | null>(null);
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const readerStatus = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');

  async function loadList(): Promise<void> {
    status.value = stories.value.length > 0 ? 'ready' : 'loading';
    try {
      const [list, saved] = await Promise.all([
        container.stories.list(),
        container.settings.get<string[]>(SettingKey.readStories, []),
      ]);
      stories.value = list;
      readIds.value = new Set(Array.isArray(saved) ? saved : []);
      status.value = 'ready';
    } catch {
      status.value = 'error';
    }
  }

  async function openStory(storyId: string): Promise<void> {
    readerStatus.value = 'loading';
    current.value = null;
    try {
      const [detail, saved] = await Promise.all([
        container.stories.get(storyId),
        container.settings.get<string[]>(SettingKey.readStories, []),
      ]);
      current.value = detail;
      readIds.value = new Set(Array.isArray(saved) ? saved : []);
      readerStatus.value = 'ready';
    } catch {
      readerStatus.value = 'error';
    }
  }

  async function toggleRead(storyId: string): Promise<void> {
    const next = new Set(readIds.value);
    if (next.has(storyId)) next.delete(storyId);
    else next.add(storyId);
    readIds.value = next;
    await container.settings.set(SettingKey.readStories, [...next]);
  }

  return { stories, readIds, current, status, readerStatus, loadList, openStory, toggleRead };
});
