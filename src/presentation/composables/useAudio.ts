import { shallowRef } from 'vue';
import { container } from '@/container';
import type { AudioState } from '@/infrastructure/audio/AudioPlayer';

const state = shallowRef<AudioState>(container.audio.getState());
container.audio.subscribe((next) => {
  state.value = next;
});

export function useAudio() {
  const play = (url: string | null): Promise<boolean> => (url ? container.audio.play(url) : Promise.resolve(false));
  const speak = (text: string): boolean => container.audio.speak(text);
  const playWord = (url: string | null, text: string): Promise<boolean> => container.audio.playOrSpeak(url, text);
  const canSpeak = (): boolean => container.audio.canSpeak();
  return { state, play, speak, playWord, canSpeak, stop: () => container.audio.stop() };
}
