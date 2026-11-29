// Ember Clash — tuning constants: the arena, the two fighters and every move's numbers.
// One place holds the balance, so a tweak here is a tweak everywhere.
export const STEP = 1 / 60;
export const ARENA = {
  width: 960,
  height: 540,
  groundY: 462,
  leftWall: 36,
  rightWall: 924,
};
export const MATCH = {
  roundsToWin: 2,
  roundSeconds: 60,
  introSeconds: 1.1,
  roundEndSeconds: 1.6,
  koSeconds: 2.4,
};

export const PUNCH = {
  startup: 0.09,
  active: 0.07,
  recovery: 0.16,
  pushback: 150,
  hitstop: 0.06,
};
export const KICK = {
  startup: 0.17,
  active: 0.09,
  recovery: 0.26,
  pushback: 260,
  hitstop: 0.09,
};
export const BLOCK_CHIP = 0;
export const JUMP_VELOCITY = 760;
export const GRAVITY = 2300;
export const WALK_PUSH = 60;

/** Kael the Ember Knight: bulky, slower, harder hits. Faces right at spawn. */
export const KAEL = {
  name: 'KAEL',
  title: 'the Ember Knight',
  width: 66,
  height: 158,
  walkSpeed: 255,
  punchDamage: 7,
  punchRange: 82,
  kickDamage: 11,
  kickRange: 108,
  main: '#e8491d',
  dark: '#8f1d0b',
  glow: '#ffb347',
  trim: '#ffd27a',
  armor: '#5c2a1a',
};
/** Mira the Frost Blade: slim, faster, lighter hits. Faces left at spawn. */
export const MIRA = {
  name: 'MIRA',
  title: 'the Frost Blade',
  width: 54,
  height: 148,
  walkSpeed: 325,
  punchDamage: 6,
  punchRange: 74,
  kickDamage: 9,
  kickRange: 98,
  main: '#2fb7e8',
  dark: '#0d4d7a',
  glow: '#a5ecff',
  trim: '#d8f6ff',
  armor: '#1c3a55',
};
