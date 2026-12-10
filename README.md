# Trust Me

**a definitely fair platformer.**

A tiny, mobile-first troll platformer template. Ten short levels, deliberately suspicious platforms, and a final message that is mostly an apology for the rest of the game.

Everything is generated in code: the art is Canvas 2D, the music and sound effects are synthesized with the Web Audio API, and the fonts are bundled locally. There are no external assets, no analytics, and no required backend.

Use it as a starting point, strip it down, build it up, or turn it into something completely different. The game does not assume what it is for.

---

## Quick start

```bash
npm install
npm run dev
```

Open the local URL on your phone (same Wi-Fi) or in a desktop browser. The game is designed for a portrait phone, but it works on desktop too.

Production build:

```bash
npm run build
npm run preview
```

The finished site is in `dist/`.

---

## Features

- **10 levels**, each with its own palette and gimmick.
- **One star per level**, saved in `localStorage`.
- **Death quips** after every mistake.
- **Mercy system**: after 12 deaths on a level, pause and a skip button appears. The ending is always reachable.
- **A fake victory** on level 9, followed by a real second phase.
- **A final message** on level 10.
- **Optional reply form** that posts to a Cloudflare Pages Function.
- **PWA support** with offline caching.
- **Touch controls** on mobile and full keyboard support on desktop.

---

## Make it yours

Most of the writing lives in two files:

```text
src/content.ts          Names, final message, star messages, death quips
src/game/levels.ts      Level names, hints, intros, signs, and toast lines
```

### `src/content.ts`

| What | Where |
| --- | --- |
| Player display name | `CONFIG.playerName` |
| Signature on the final message | `CONFIG.signature` |
| Game title | `CONFIG.title` |
| Subtitle | `CONFIG.subtitle` |
| Final message | `CONFIG.finalMessage` |
| Ten star messages | `CONFIG.starMessages` |
| Death quips | `CONFIG.deathQuips` |
| Mercy toast and labels | `CONFIG.mercyToast`, `CONFIG.mercyLabel`, `CONFIG.mercyMessage` |
| Fake-win taunt | `CONFIG.fakeWinTaunt` |
| Final button labels | `CONFIG.finalButtonLabel`, `CONFIG.finalButtonReply` |
| Optional reply endpoint | `CONFIG.replyEndpoint` |
| Reply context label | `CONFIG.replyContext` |
| Reply sent message | `CONFIG.replySentMessage` |

The final message supports these placeholders:

- `{name}` — replaced with `playerName`
- `{signature}` — replaced with `signature`
- `{deaths}` — replaced with the run's death count
- `{stars}` — replaced with the run's star count

Star messages and death quips also support `{name}`, `{deaths}`, and `{stars}`.

### `src/game/levels.ts`

Level names, hints, intros, star fallback text, sign labels, and toast messages are defined next to each level. Layouts, hazards, and physics are separate from the text, so you can rewrite the writing without touching the level design.

If you add or remove levels, update `LEVEL_COUNT` in `src/game/storage.ts` and add matching entries to `levels.ts` and `CONFIG.starMessages`.

### Other text

- `index.html` — menu copy, how-to-play text, button labels, and the reply form.
- `public/manifest.webmanifest` — PWA name and description.
- `public/icon.svg` — app icon. Regenerate the PNG icons after editing:

```bash
npm run icons
```

### Look and feel

- Global colors, fonts, and UI spacing live in `src/styles.css` under `:root`.
- Each level has its own `palette` in `src/game/levels.ts`.
- Fonts are bundled through `@fontsource` imports in `src/main.ts`.
- The in-game art is drawn in `src/game/render.ts`; particles are in `src/game/particles.ts`.
- The manifest colors and app name live in `public/manifest.webmanifest` and `index.html`.

---

## How the game works

- **10 levels**, each a small self-contained trap.
- **One star per level**, saved in `localStorage`.
- **Death quips** after every mistake.
- **Mercy** after 12 deaths on a level: pause the game and a skip button appears.
- **Level 9** has a fake victory, then a real second phase.
- **Level 10** ends with a cutscene and the final message.
- Clicking the final button plays a small celebration and can reveal the reply form.
- Progress, best deaths, mute state, and mercy use are saved locally.
- The **Read the final note** button appears on the menu after finishing the game.

Keyboard: arrow keys / WASD to move, Space / Up / W to jump, `Esc` to pause, `R` to restart, `M` to mute.

Touch: on-screen buttons appear on touch devices.

---

## Deploy

The project is a static Vite site. Any static host works.

### GitHub Pages

A workflow is included at `.github/workflows/deploy.yml`.

1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Set **Source** to **GitHub Actions**.
4. Push to `main` (or `master`) and the workflow will build and deploy `dist/`.

The Vite config uses a relative base, so it works from a project subpath such as `https://username.github.io/repo-name/`.

### Cloudflare Pages

1. Connect the repository in the Cloudflare dashboard.
2. Build command: `npm run build`
3. Output directory: `dist`
4. The `functions/` directory is detected automatically.

Cloudflare Pages is also the easiest way to enable the optional reply form, because Pages Functions run there.

### Any static host

Build the project and upload `dist/`:

- Netlify Drop
- Vercel
- Cloudflare Pages
- GitHub Pages
- Any HTTPS static hosting

The PWA needs HTTPS (or `localhost`). Most static hosts provide HTTPS automatically.

---

## Optional reply form

The reply form is disabled by default. Leave `CONFIG.replyEndpoint` empty and the form stays hidden.

To enable it with Cloudflare Pages:

1. Deploy the project to Cloudflare Pages with the `functions/` directory included.
2. Set `CONFIG.replyEndpoint` to `'/api/reply'` in `src/content.ts`.
3. Add these environment variables/secrets in the Pages project:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DISCORD_WEBHOOK_URL` | Yes | Discord webhook that receives replies. |
| `ALLOWED_ORIGINS` | No | Comma-separated extra origins allowed to post replies. |

Same-origin requests are allowed automatically. The webhook URL is only used server-side and is never sent to the browser.

The function validates the payload, caps the message at 2000 characters, and forwards it to Discord. If you do not want any reply collection at all, delete `functions/api/reply.js` and leave `replyEndpoint` empty.

---

## Install it on Android (PWA)

1. Deploy the built site.
2. Open the deployed URL in Chrome on Android.
3. Tap the three-dot menu → **Add to Home screen** / **Install app**.
4. It opens full-screen like an app and works offline after the first load.

### Optional: wrap it as an APK

If you want a real `.apk` instead of an installed PWA, Capacitor is the simplest wrapper:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Trust Me" com.example.trustme --web-dir=dist
npm run build
npx cap add android
npx cap sync
npx cap open android
```

Then build the APK from Android Studio (**Build → Build Bundle(s) / APK(s) → Build APK(s)**). You will need Android Studio and the Android SDK installed.

---

## Project map

```text
index.html                  All screens and UI markup
src/content.ts              Names, final message, star messages, quips
src/game/levels.ts          The 10 level layouts and level text
src/styles.css              Mobile-first UI, final note, menu, touch controls
src/main.ts                 Entry point + service worker registration
src/ui.ts                   Screen wiring, HUD, final note, touch controls, reply form
src/game/game.ts            Game loop, states, deaths, mercy, cutscene
src/game/level.ts           Entity updates, collisions, triggers
src/game/player.ts          Platforming physics
src/game/render.ts          All Canvas drawing
src/game/audio.ts           Web Audio synth
src/game/particles.ts       Particle effects
src/game/storage.ts         localStorage progress
public/manifest.webmanifest PWA metadata
public/sw.js                Offline cache
public/icon.svg             Source icon
scripts/icons.mjs           Regenerates the PNG icons from public/icon.svg
functions/api/reply.js      Optional Cloudflare Pages reply function
.github/workflows/deploy.yml GitHub Pages deployment
```

---

## Reset progress

For testing, open the browser console:

```js
localStorage.removeItem('trust-me-progress-v1');
location.reload();
```

Or clear the site data in your browser settings.

---

## Privacy

- No analytics, tracking, ads, or external API calls at runtime.
- No external images, audio, or fonts at runtime.
- Progress is stored only in the player's browser.
- The reply form is optional and disabled by default.
- When enabled, replies are sent to the configured endpoint and forwarded to Discord. The webhook URL stays server-side.

---

## Troubleshooting

**No sound?** Mobile browsers require a tap before audio can start. Tap anywhere once.

**The final note button is missing?** It only appears after finishing level 10. Finish the game again to reach it.

**The PWA won't install?** It must be served over HTTPS (or `localhost`), and the manifest must be reachable. Some browsers hide the install prompt behind the three-dot menu.

**Changed the content but still see the old version?** Rebuild and hard-refresh. The service worker caches assets; bump `CACHE` in `public/sw.js` if you need to force a clean update for an existing install.

**A level feels impossible?** That is part of the bit. After 12 deaths, pause and use the mercy button. Or edit the level in `src/game/levels.ts`.

**The reply form does nothing?** Set `CONFIG.replyEndpoint` and deploy the included Pages Function, or leave the form disabled.

---

## License

MIT. See [LICENSE](./LICENSE).

Made with spite and too many spikes.
