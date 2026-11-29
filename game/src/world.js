// Ember Clash — world: the match itself. It owns the two fighters, the round clock, the
// screen flow (menu → round intro → fight → round end → match end), the CPU opponent, and
// the juice: hitstop freezes, screen shake, hit sparks and torch embers. One fixed step at
// a time, so a scripted replay of inputs always gives the same frame.
import { ARENA, KAEL, MATCH, MIRA, STEP } from './config.js';
import { createFighter, resetFighter, STATE_BLOCK, STATE_HIT, STATE_KO, stepFighter } from './fighter.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_INTRO = 'intro';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_ROUND_END = 'roundEnd';
export const SCREEN_MATCH_END = 'matchEnd';

export const MODE_TWO = 'two';
export const MODE_CPU = 'cpu';

export function createWorld(random) {
  const world = {
    random,
    screen: SCREEN_MENU,
    mode: MODE_TWO,
    round: 1,
    timer: MATCH.roundSeconds,
    screenTime: 0,
    hitstop: 0,
    shake: 0,
    shakeTime: 0,
    banner: '',
    bannerSub: '',
    winner: null,
    roundWinner: null,
    timeoutDraw: false,
    p1: createFighter(KAEL, 300, 1),
    p2: createFighter(MIRA, 594, -1),
    sparks: [],
    embers: [],
    flames: [],
    emberClock: 0,
    flameClock: 0,
  };
  seedFlames(world);
  return world;
}

/** Torch flames and drifting embers are ambient, seeded once so a fresh world looks alive. */
function seedFlames(world) {
  for (let i = 0; i < 5; i += 1) {
    world.flames.push({ x: 90 + i * 195, y: ARENA.groundY - 96, phase: world.random() * Math.PI * 2, size: 13 + world.random() * 5 });
  }
  for (let i = 0; i < 26; i += 1) {
    world.embers.push({
      x: world.random() * ARENA.width,
      y: ARENA.groundY - world.random() * 260,
      vy: 12 + world.random() * 26,
      sway: world.random() * Math.PI * 2,
      size: 1.5 + world.random() * 2.5,
      warm: world.random() > 0.35,
    });
  }
}

function startRound(world, sound) {
  resetFighter(world.p1, 300, 1);
  resetFighter(world.p2, 594, -1);
  world.timer = MATCH.roundSeconds;
  world.screen = SCREEN_INTRO;
  world.screenTime = 0;
  world.hitstop = 0;
  world.shake = 0;
  world.sparks = [];
  world.roundWinner = null;
  world.timeoutDraw = false;
  world.banner = `ROUND ${world.round}`;
  world.bannerSub = 'First to two rounds takes the match';
  sound.bell();
}

export function startMatch(world, mode, sound) {
  world.mode = mode;
  world.round = 1;
  world.p1.wins = 0;
  world.p2.wins = 0;
  world.winner = null;
  startRound(world, sound);
}

function endRound(world, winner, sound, draw) {
  world.roundWinner = winner;
  world.timeoutDraw = draw;
  if (winner) winner.wins += 1;
  world.screen = SCREEN_ROUND_END;
  world.screenTime = 0;
  if (draw) {
    world.banner = 'DRAW';
    world.bannerSub = 'Even health — the round is fought again';
  } else if (winner === world.p1) {
    world.banner = 'KAEL TAKES THE ROUND';
    world.bannerSub = 'The ember knight burns on';
  } else {
    world.banner = 'MIRA TAKES THE ROUND';
    world.bannerSub = 'The frost blade cuts deep';
  }
  sound.roundWin();
}

function endMatch(world, sound) {
  world.winner = world.p1.wins >= MATCH.roundsToWin ? world.p1 : world.p2;
  world.screen = SCREEN_MATCH_END;
  world.screenTime = 0;
  world.banner = `${world.winner.def.name} WINS`;
  world.bannerSub = world.winner === world.p1 ? 'The ember knight claims the dusk' : 'The frost blade claims the dusk';
  sound.ko();
}

function nextAfterRound(world, sound) {
  if (world.p1.wins >= MATCH.roundsToWin || world.p2.wins >= MATCH.roundsToWin) {
    endMatch(world, sound);
  } else {
    world.round += 1;
    startRound(world, sound);
  }
}

/** The CPU: closes distance, strikes in range, blocks a wind-up it sees, hops in sometimes. */
function cpuInput(world, dt) {
  const cpu = world.p2;
  const foe = world.p1;
  const input = { left: false, right: false, jump: false, block: false, punch: false, kick: false };
  if (cpu.state === STATE_KO || cpu.state === STATE_HIT) return input;
  const gap = (foe.x + foe.def.width / 2) - (cpu.x + cpu.def.width / 2);
  const distance = Math.abs(gap);
  const dir = gap > 0 ? 1 : -1;
  const foeWinding = (foe.state === 'punch' || foe.state === 'kick') && foe.stateTime < 0.16;
  // A wind-up up close: sometimes raise a guard, sometimes hop over the blow.
  if (foeWinding && distance < 150) {
    if (world.random() < 0.55) {
      input.block = true;
      return input;
    }
    if (world.random() < 0.25) {
      input.jump = true;
      return input;
    }
  }
  // Too far: walk in, hopping in now and then to close fast.
  if (distance > 118) {
    if (dir === 1) input.right = true;
    else input.left = true;
    if (world.random() < 0.012) input.jump = true;
    return input;
  }
  // In range: strike, favouring the longer kick when the gap is wide.
  const strike = world.random();
  if (distance > 88 && strike < 0.09) input.kick = true;
  else if (strike < 0.11) input.punch = true;
  else if (strike < 0.16) input.kick = true;
  else if (strike < 0.2) input.block = true;
  else if (strike < 0.23 && distance > 60) {
    if (dir === 1) input.right = true;
    else input.left = true;
  }
  return input;
}

/**
 * Advance the world one fixed step. `inputs` is [p1, p2] held/edge states; in CPU mode the
 * second is replaced by the AI. Returns 'ko' the step a knockout lands, else null.
 */
export function stepWorld(world, inputs, dt, sound) {
  world.screenTime += dt;

  // Ambient life: embers drift up, torch flames flicker.
  world.emberClock += dt;
  if (world.emberClock > 0.12) {
    world.emberClock = 0;
    world.embers.push({
      x: 60 + world.random() * (ARENA.width - 120),
      y: ARENA.groundY - 4,
      vy: 14 + world.random() * 30,
      sway: world.random() * Math.PI * 2,
      size: 1.5 + world.random() * 2.5,
      warm: world.random() > 0.3,
    });
  }
  for (const ember of world.embers) {
    ember.y -= ember.vy * dt;
    ember.sway += dt * 2;
    ember.x += Math.sin(ember.sway) * 8 * dt;
  }
  world.embers = world.embers.filter((ember) => ember.y > 40);
  world.flameClock += dt;
  for (const flame of world.flames) flame.phase += dt * 9;

  for (const spark of world.sparks) spark.life -= dt;
  world.sparks = world.sparks.filter((spark) => spark.life > 0);
  if (world.shakeTime > 0) {
    world.shakeTime -= dt;
    if (world.shakeTime <= 0) world.shake = 0;
  }

  if (world.screen === SCREEN_INTRO) {
    if (world.screenTime >= MATCH.introSeconds) {
      world.screen = SCREEN_FIGHT;
      world.screenTime = 0;
      world.banner = 'FIGHT!';
      world.bannerSub = '';
      sound.bell();
    }
    return null;
  }

  if (world.screen === SCREEN_ROUND_END) {
    // The loser keeps falling and the winner keeps breathing while the banner shows.
    const idle = { left: false, right: false, jump: false, block: false, punch: false, kick: false };
    stepFighter(world.p1, world.p2, idle, dt, sound, world.sparks);
    stepFighter(world.p2, world.p1, idle, dt, sound, world.sparks);
    const hold = world.banner === 'K.O.' ? MATCH.koSeconds : MATCH.roundEndSeconds;
    if (world.screenTime >= hold) nextAfterRound(world, sound);
    return null;
  }

  if (world.screen !== SCREEN_FIGHT) return null;

  // Hitstop freezes the fighters (not the particles) for a beat after a landed blow.
  if (world.hitstop > 0) {
    world.hitstop -= dt;
    return null;
  }

  const p2Input = world.mode === MODE_CPU ? cpuInput(world, dt) : inputs[1];
  const e1 = stepFighter(world.p1, world.p2, inputs[0], dt, sound, world.sparks);
  const e2 = stepFighter(world.p2, world.p1, p2Input, dt, sound, world.sparks);
  for (const event of [e1, e2]) {
    if (event.hit && !event.hit.blocked) {
      world.hitstop = event.hit.hitstop;
      world.shake = event.hit.damage >= 10 ? 7 : 4;
      world.shakeTime = 0.18;
    } else if (event.hit && event.hit.blocked) {
      world.shake = 2;
      world.shakeTime = 0.1;
    }
  }

  world.timer -= dt;
  if (world.timer <= 0) {
    world.timer = 0;
    if (world.p1.health === world.p2.health) endRound(world, null, sound, true);
    else endRound(world, world.p1.health > world.p2.health ? world.p1 : world.p2, sound, false);
    return 'timeout';
  }
  if (world.p1.health === 0 || world.p2.health === 0) {
    const winner = world.p1.health > 0 ? world.p1 : world.p2;
    world.screen = SCREEN_ROUND_END;
    world.screenTime = 0;
    world.banner = 'K.O.';
    world.bannerSub = `${winner.def.name} takes the round`;
    world.roundWinner = winner;
    winner.wins += 1;
    world.shake = 9;
    world.shakeTime = 0.3;
    sound.ko();
    return 'ko';
  }
  return null;
}

/** Reset the whole match to the menu (keeps the fighters' win counts at zero). */
export function toMenu(world) {
  world.screen = SCREEN_MENU;
  world.screenTime = 0;
  world.round = 1;
  world.p1.wins = 0;
  world.p2.wins = 0;
  world.winner = null;
  world.banner = '';
  world.bannerSub = '';
  resetFighter(world.p1, 300, 1);
  resetFighter(world.p2, 594, -1);
}

export { STEP };
