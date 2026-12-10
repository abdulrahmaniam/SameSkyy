import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import '@fontsource/lora/400.css';
import '@fontsource/lora/400-italic.css';
import '@fontsource/lora/600.css';
import '@fontsource/press-start-2p/400.css';
import './styles.css';

import { startApp } from './ui';

const game = startApp();

// Handy when you want to peek at progress from the browser console.
(window as unknown as { trollGame?: unknown }).trollGame = game;

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Offline support is a bonus. The game works without it.
    });
  });
}
