/**
 * ✏️  MAKE IT YOURS
 * ------------------------------------------------------------------
 * Everything the player reads lives here, plus the level text in
 * src/game/levels.ts.
 *
 * Placeholders:
 *   {name}       - the player's display name
 *   {signature}  - the name at the bottom of the final message
 *   {deaths}     - the run's death count
 *   {stars}      - the run's star count
 *
 * After editing, run: npm run build
 */

export const CONFIG = {
  /** Used in the final message and a few lines of dialogue. */
  playerName: 'Player',
  /** Signed at the bottom of the final message. */
  signature: 'the developer',

  title: 'TRUST ME',
  subtitle: 'a definitely fair platformer',

  /**
   * Optional reply endpoint. Leave empty to hide the reply form.
   * Example: '/api/reply' when deploying the included Pages Function.
   */
  replyEndpoint: '',
  /** Label attached to replies when the endpoint is enabled. */
  replyContext: 'Game reply',
  /** Shown after a reply is delivered. */
  replySentMessage: 'Received. Noted. Probably ignored.',

  /** The last screen. {name}, {deaths}, and {stars} are filled in automatically. */
  finalMessage: `Okay, {name}.

You actually finished. I was prepared to wait forever, mostly because I had nothing else to do.

You collected {stars} stars and died {deaths} times. I would like to say that was part of the plan. It was not.

Every trap in this game was placed on purpose. Every shortcut was a lie. Every platform that disappeared did exactly what it was told.

You kept going anyway. That is either determination or a serious problem. I respect both.

Anyway. You win. There is no prize.

— {signature}`,

  /** One per level. {deaths} and {stars} are replaced automatically. */
  starMessages: [
    'You made it past the first trap. The bar was on the floor.',
    'That was the easy part. I want to be clear about that.',
    'Every platform here is a lie. You are welcome.',
    'You are still here? Impressive. Also concerning.',
    'I could stop. I will not.',
    'That noise was not a checkpoint. It never was.',
    'You have died {deaths} times. Just thought you should know.',
    'At this point, quitting would be reasonable.',
    'One more level. I promise absolutely nothing.',
    'You made it. I am as shocked as you are.',
  ],

  /** Shown after each death. */
  deathQuips: [
    'That was unfair. I know. I built it.',
    'The level: 1. You: 0.',
    'Try again, {name}.',
    'I warned you. (I did not.)',
    'My fault. Kind of.',
    'You are doing great. (Lie.)',
    'This is not a skill issue. It is a design choice.',
    'Oops. Anyway.',
    'The floor is a suggestion.',
    'That one was personal.',
    'I believe in you. Unfortunately.',
    'Skill issue. (I made the level.)',
    'Do not throw your phone. It is expensive.',
    'You look great when you are furious.',
    'One more try. For no reason.',
    'The spike says hi.',
    'I would apologize, but I am having fun.',
    'The floor lied. Again.',
    'Almost. Not really.',
    'The universe is testing you. I rigged the test.',
    'You fell. I planned that.',
    'I put that there. On purpose.',
    'Breathe. Then press jump.',
  ],

  /** After 12 deaths on one level, this toast appears. */
  mercyToast: 'You can skip this level. I will not tell anyone. Probably.',
  mercyLabel: 'Fine, skip it.',
  mercyMessage: 'Skipped. I would say I am disappointed, but I made the level.',
  fakeWinContinue: 'Continue',
  fakeWinTaunt: 'Not yet. :)',

  /** The button on the final screen. */
  finalButtonLabel: 'I have complaints',
  /** Shown on that button after it is clicked. */
  finalButtonReply: 'Complaint filed.',
} as const;

export function personalize(text: string): string {
  return text
    .replaceAll('{name}', CONFIG.playerName)
    .replaceAll('{signature}', CONFIG.signature);
}

export function fillStats(text: string, deaths: number, stars: number): string {
  return personalize(text).replaceAll('{deaths}', String(deaths)).replaceAll('{stars}', String(stars));
}
