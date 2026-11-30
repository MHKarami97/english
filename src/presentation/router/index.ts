import { createRouter, createWebHistory } from 'vue-router';
import { APP_DESCRIPTION, APP_NAME } from '@/config/app';

const SITE_URL = 'https://english.mhkarami97.ir';

declare module 'vue-router' {
  interface RouteMeta {
    title?: string;
    description?: string;
    immersive?: boolean;
  }
}

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    { path: '/', name: 'home', component: () => import('../views/HomePage.vue'), meta: { title: 'Home', description: APP_DESCRIPTION } },
    { path: '/today', name: 'today', component: () => import('../views/TodayView.vue'), meta: { title: 'Today', description: 'Daily spaced-repetition review queue powered by SuperMemo SM-2.' } },
    { path: '/review', name: 'review', component: () => import('../views/ReviewView.vue'), meta: { title: 'Review', immersive: true } },
    { path: '/practice', name: 'practice', component: () => import('../views/PracticeView.vue'), meta: { title: 'Practice', description: 'Interactive English vocabulary quizzes, dictation, matching game, and placement test.' } },
    { path: '/practice/quiz', name: 'quiz', component: () => import('../views/QuizView.vue'), meta: { title: 'Practice', immersive: true } },
    { path: '/practice/matching', name: 'matching', component: () => import('../views/MatchingView.vue'), meta: { title: 'Matching game', immersive: true } },
    { path: '/practice/placement', name: 'placement', component: () => import('../views/PlacementView.vue'), meta: { title: 'Placement test', immersive: true } },
    { path: '/practice/mistakes', name: 'mistakes', component: () => import('../views/MistakesView.vue'), meta: { title: 'Mistakes', description: 'Review and master words you previously missed in quizzes.' } },
    { path: '/library', name: 'library', component: () => import('../views/LibraryView.vue'), meta: { title: 'Library', description: 'Browse 4000 Essential English Words, Oxford 3000, idioms, collocations, and favorites.' } },
    { path: '/library/:bookId', name: 'units', component: () => import('../views/UnitListView.vue'), meta: { title: 'Units' } },
    { path: '/unit/:unitId', name: 'unit', component: () => import('../views/UnitDetailView.vue'), meta: { title: 'Unit' } },
    { path: '/study/unit/:unitId', name: 'study-unit', component: () => import('../views/StudyView.vue'), meta: { title: 'Study', immersive: true } },
    { path: '/study/favorites', name: 'study-favorites', component: () => import('../views/StudyView.vue'), meta: { title: 'Study favorites', immersive: true } },
    { path: '/search', name: 'search', component: () => import('../views/SearchView.vue'), meta: { title: 'Search', description: 'Instant offline search across English words, definitions, and Persian translations.' } },
    { path: '/stories', name: 'stories', component: () => import('../views/StoriesView.vue'), meta: { title: 'Stories', description: 'Graded English short stories with audio narration, word lookup, and Q&A.' } },
    { path: '/stories/:storyId', name: 'story-reader', component: () => import('../views/StoryReaderView.vue'), meta: { title: 'Story', immersive: true } },
    { path: '/dictionary', name: 'dictionary', component: () => import('../views/DictionaryView.vue'), meta: { title: 'Dictionary', description: 'Offline English-to-Persian dictionary with IPA phonetics and audio pronunciation.' } },
    { path: '/favorites', name: 'favorites', redirect: { name: 'library', query: { tab: 'favorites' } } },
    { path: '/settings', name: 'settings', component: () => import('../views/SettingsPage.vue'), meta: { title: 'Settings', description: 'Configure daily review limits, offline media downloads, backups, and appearance.' } },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('../views/NotFoundView.vue'), meta: { title: 'Page not found' } },
  ],
});

function setMeta(selector: string, attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

router.afterEach((to) => {
  if (typeof document === 'undefined') return;
  const pageTitle = to.meta.title ? `${to.meta.title} - ${APP_NAME}` : APP_NAME;
  const description = to.meta.description || APP_DESCRIPTION;
  const canonicalUrl = `${SITE_URL}${to.path === '/' ? '/' : to.path}`;

  document.title = pageTitle;
  setMeta('meta[name="description"]', 'name', 'description', description);
  setMeta('meta[property="og:title"]', 'property', 'og:title', pageTitle);
  setMeta('meta[property="og:description"]', 'property', 'og:description', description);
  setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', pageTitle);
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);

  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', canonicalUrl);
});
