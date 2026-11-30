import { ref } from 'vue';
import { defineStore } from 'pinia';
import { container } from '@/container';
import { SettingKey } from '@/application/settingKeys';
import { setLocale, type Locale } from '@/presentation/i18n';

export type ThemeChoice = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = 'lexi-theme';
const THEME_COLORS = { light: '#f6f1e7', dark: '#16130f' } as const;

function readTheme(): ThemeChoice {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

function syncThemeMeta(dark: boolean): void {
  const color = dark ? THEME_COLORS.dark : THEME_COLORS.light;
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    document.head.appendChild(meta);
  }
  meta.removeAttribute('media');
  meta.setAttribute('content', color);

  const iosStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (iosStatus) iosStatus.setAttribute('content', dark ? 'black-translucent' : 'default');
}

export function applyTheme(choice: ThemeChoice): void {
  const dark = choice === 'dark' || (choice === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  syncThemeMeta(dark);
}

export const useSettingsStore = defineStore('settings', () => {
  const theme = ref<ThemeChoice>(readTheme());
  const autoPlayOnFlip = ref(false);
  const uiLanguage = ref<Locale>('fa');

  async function init(): Promise<void> {
    applyTheme(theme.value);
    autoPlayOnFlip.value = await container.settings.get(SettingKey.autoPlayOnFlip, false);
    const storedLocale = await container.settings.get<string | null>(SettingKey.uiLanguage, null);
    if (storedLocale === 'fa' || storedLocale === 'en') {
      uiLanguage.value = storedLocale;
      await setLocale(storedLocale);
    }
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (theme.value === 'system') applyTheme('system');
    });
  }

  function setTheme(choice: ThemeChoice): void {
    theme.value = choice;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, choice);
    } catch {
      // Private mode can block storage; the theme still applies for this session.
    }
    applyTheme(choice);
  }

  async function setAutoPlay(enabled: boolean): Promise<void> {
    autoPlayOnFlip.value = enabled;
    await container.settings.set(SettingKey.autoPlayOnFlip, enabled);
  }

  async function setLanguage(locale: Locale): Promise<void> {
    uiLanguage.value = locale;
    await setLocale(locale);
    await container.settings.set(SettingKey.uiLanguage, locale);
  }

  return { theme, autoPlayOnFlip, uiLanguage, init, setTheme, setAutoPlay, setLanguage };
});
