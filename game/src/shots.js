// Ember Clash — screenshot scenes behind ?shot=start|fight|ko. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a scripted input track,
// so the frame is what a short game really looks like and the same seed always gives the
// same frame. No sound is made while staging: the shot runner passes a silent sound stub.
import { SCREEN_MENU, SCREEN_ROUND_END, startMatch, stepWorld } from './world.js';

const STEP = 1 / 60;
/** Frames of the round intro (1.1 s) before the fighters can move. */
const INTRO_FRAMES = 66;

const silentSound = {
  bell() {}, ko() {}, roundWin() {}, punch() {}, kick() {}, block() {}, jump() {}, whiff() {}, click() {},
};

function emptyInput() {
  return { left: false, right: false, jump: false, block: false, punch: false, kick: false };
}

/** The input for one frame: every track patch whose [from, to) window covers it, merged. */
function trackInput(track, frame) {
  const input = emptyInput();
  for (const [from, to, patch] of track) if (frame >= from && frame < to) Object.assign(input, patch);
  return input;
}

/** Step the world `frames` times with the two scripted input tracks. */
function play(world, frames, p1Track, p2Track) {
  for (let frame = 0; frame < frames; frame += 1) {
    stepWorld(world, [trackInput(p1Track, frame), trackInput(p2Track, frame)], STEP, silentSound);
  }
}

/** Walk toward the opponent from `startFrame` for `frames` frames, then hold still. */
function approachTrack(startFrame, frames, towardRight) {
  return [[startFrame, startFrame + frames, towardRight ? { right: true } : { left: true }]];
}

/**
 * Set `world` to the named scene (start, fight or ko; any other name is start) and return the
 * screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'fight') {
    startMatch(world, 'two', silentSound);
    // Close the distance, trade blows, and end a beat after the last punch lands so a
    // spark is still in the air and both health bars show the exchange.
    // Attack windows span several frames: hitstop shifts the timeline by a few frames, so a
    // one-frame edge could fall while the fighter is still in hit stun and be lost.
    const p1 = [
      ...approachTrack(INTRO_FRAMES, 30, true),
      [INTRO_FRAMES + 34, INTRO_FRAMES + 40, { punch: true }],
      [INTRO_FRAMES + 92, INTRO_FRAMES + 100, { kick: true }],
      ...approachTrack(INTRO_FRAMES + 150, 10, true),
      [INTRO_FRAMES + 158, INTRO_FRAMES + 180, { punch: true }],
    ];
    const p2 = [
      ...approachTrack(INTRO_FRAMES, 30, false),
      ...approachTrack(INTRO_FRAMES + 59, 7, false),
      [INTRO_FRAMES + 66, INTRO_FRAMES + 72, { punch: true }],
      ...approachTrack(INTRO_FRAMES + 132, 8, false),
      [INTRO_FRAMES + 140, INTRO_FRAMES + 150, { kick: true }],
    ];
    play(world, INTRO_FRAMES + 190, p1, p2);
    return { screen: world.screen };
  }
  if (name === 'ko') {
    startMatch(world, 'two', silentSound);
    // Mira starts the round nearly beaten, so one clean kick ends it: the frame shows the
    // K.O. banner, Mira flat on the floor and Kael standing over the round he won. The clock
    // starts a couple of seconds in, so the banner reads as a round that was fought, not one
    // that just opened.
    world.timer = 57.5;
    world.p2.health = 9;
    world.p2.displayHealth = 9;
    world.p2.ghostHealth = 9;
    const p1 = [
      ...approachTrack(INTRO_FRAMES, 26, true),
      [INTRO_FRAMES + 30, INTRO_FRAMES + 31, { kick: true }],
    ];
    const p2 = [...approachTrack(INTRO_FRAMES, 26, false)];
    play(world, INTRO_FRAMES + 31, p1, p2);
    // The kick's active window opens ~10 frames after it starts; keep stepping until the
    // knockout lands, then hold the banner while Mira finishes falling.
    let guard = 0;
    while (world.screen !== SCREEN_ROUND_END && guard < 120) {
      stepWorld(world, [emptyInput(), emptyInput()], STEP, silentSound);
      guard += 1;
    }
    for (let i = 0; i < 50; i += 1) stepWorld(world, [emptyInput(), emptyInput()], STEP, silentSound);
    return { screen: world.screen };
  }
  // start: the title screen over the arena, both fighters standing in their corners.
  world.screen = SCREEN_MENU;
  world.screenTime = 0;
  for (let i = 0; i < 30; i += 1) stepWorld(world, [emptyInput(), emptyInput()], STEP, silentSound);
  world.screen = SCREEN_MENU;
  return { screen: SCREEN_MENU };
}
