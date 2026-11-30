import { afterEach, describe, expect, it, vi } from 'vitest';
import { BookDataAdapter } from '@/data/adapters/BookDataAdapter';
import { DictionaryService } from '@/data/dictionary/DictionaryService';
import { HttpStoryRepository } from '@/data/stories/HttpStoryRepository';

describe('BookDataAdapter with Persian translations', () => {
  it('maps raw fa field to translationFa on adapted words', () => {
    const adapter = new BookDataAdapter();
    const { words } = adapter.adapt(
      { id: 'idioms', title: 'Idioms', path: 'data/packs/idioms', source: 'local' },
      {
        flashcard: [
          {
            en: 'Travel & Airport',
            wordlist: [
              { en: 'break a leg', pron: 'idiom', desc: 'Good luck!', fa: 'موفق باشی' },
            ],
          },
        ],
      },
    );

    expect(words).toHaveLength(1);
    expect(words[0]?.translationFa).toBe('موفق باشی');
  });
});

describe('DictionaryService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('supports stemmed English lookup and Persian search', async () => {
    const sample = [
      { w: 'abandon', fa: ['رها کردن', 'ترک کردن'], ipa: '/əˈbændən/', pos: 'verb' },
      { w: 'journey', fa: ['سفر', 'مسافرت'], ipa: '/ˈdʒɜrni/', pos: 'noun' },
    ];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(sample), { status: 200 })));

    const dict = new DictionaryService('/primary', null);
    expect((await dict.lookup('Abandoned!'))?.w).toBe('abandon');
    expect((await dict.lookup('journeys'))?.fa).toContain('سفر');
    expect((await dict.search('سفر')).map((entry) => entry.w)).toEqual(['journey']);
  });
});

describe('HttpStoryRepository', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads and caches story index and individual story details', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 'fox-and-wolf', title: 'Fox And Wolf' }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'fox-and-wolf', title: 'Fox And Wolf', sections: [], questions: [], glossary: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const repo = new HttpStoryRepository('/primary', null);
    const list = await repo.list();
    const detail = await repo.get('fox-and-wolf');
    await repo.get('fox-and-wolf');

    expect(list).toHaveLength(1);
    expect(detail.title).toBe('Fox And Wolf');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
