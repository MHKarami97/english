import { mount } from '@vue/test-utils';
import { createPinia, defineStore, setActivePinia } from 'pinia';
import { ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/presentation/stores/pwa', () => ({
  usePwaStore: defineStore('pwa', () => ({
    needRefresh: ref(true),
    offlineReady: ref(false),
    applyUpdate: vi.fn(),
    dismiss: vi.fn(),
  })),
}));

import MediaImage from '@/presentation/components/MediaImage.vue';
import TypingQuestionView from '@/presentation/components/TypingQuestionView.vue';
import UpdateToast from '@/presentation/components/UpdateToast.vue';
import { applyTheme } from '@/presentation/stores/settings';
import { createTestI18n } from '../helpers/i18n';

describe('Component bugfix regressions', () => {
  it('MediaImage resets failed state when src changes', async () => {
    const wrapper = mount(MediaImage, {
      props: { src: 'https://example.com/1.jpg', width: 4, height: 3 },
      global: { plugins: [createTestI18n()] },
    });

    await wrapper.get('img').trigger('error');
    expect(wrapper.find('img').exists()).toBe(false);

    await wrapper.setProps({ src: 'https://example.com/2.jpg' });
    expect(wrapper.find('img').exists()).toBe(true);
    expect(wrapper.get('img').attributes('src')).toBe('https://example.com/2.jpg');
  });

  it('TypingQuestionView interpolates letter count in dictation hint', () => {
    const wrapper = mount(TypingQuestionView, {
      props: {
        question: {
          id: 'q1',
          type: 'dictation',
          wordId: 'b:1:1',
          audioWordId: 'b:1:1',
          answerLabel: 'apple',
        },
        showHints: true,
        locked: false,
      },
      global: { plugins: [createTestI18n()] },
    });

    expect(wrapper.text()).toContain('5 letters');
    expect(wrapper.text()).not.toContain('{n}');
  });

  it('UpdateToast renders descriptive message alongside action buttons', () => {
    const pinia = createPinia();
    setActivePinia(pinia);

    const wrapper = mount(UpdateToast, {
      global: { plugins: [pinia, createTestI18n()] },
    });

    expect(wrapper.text()).toContain('A new version is ready.');
    expect(wrapper.text()).toContain('Update');
    expect(wrapper.text()).toContain('Later');
  });

  it('applyTheme updates meta theme-color for dark and light modes', () => {
    applyTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#16130f');

    applyTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#f6f1e7');
  });
});
