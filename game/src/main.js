// Ember Clash — boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: menu, round intro, fight, round end and match
// end. ?seed=N fixes the ambient pattern. ?shot=start|fight|ko (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot. window.__ember exposes the live state for automated play-tests.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createSound } from './audio.js';
import { createInput, ACTION_CONFIRM, ACTION_MENU, ACTION_MODE_CPU, ACTION_MODE_TWO, ACTION_RESTART } from './input.js';
import { createWorld, SCREEN_FIGHT, SCREEN_INTRO, SCREEN_MATCH_END, SCREEN_MENU, SCREEN_ROUND_END, startMatch, stepWorld, toMenu } from './world.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

// Live state for automated play-tests: screen, health, rounds, winner, banner.
window.__ember = {
  get screen() { return world.screen; },
  get mode() { return world.mode; },
  get round() { return world.round; },
  get timer() { return world.timer; },
  get p1hp() { return world.p1.health; },
  get p2hp() { return world.p2.health; },
  get p1wins() { return world.p1.wins; },
  get p2wins() { return world.p2.wins; },
  get banner() { return world.banner; },
  get winner() { return world.winner ? world.winner.def.name : null; },
  get p1state() { return world.p1.state; },
  get p2state() { return world.p2.state; },
  get p1x() { return world.p1.x; },
  get p2x() { return world.p2.x; },
};

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_MENU;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function start(mode) {
    sound.resume();
    sound.click();
    startMatch(world, mode, sound);
    screen = SCREEN_INTRO;
    announce(mode === 'cpu' ? 'Versus CPU. Kael versus Mira. Round 1.' : 'Two players. Kael versus Mira. Round 1.');
  }

  function handleMenuActions(actions, click) {
    if (actions & ACTION_MODE_TWO) start('two');
    else if (actions & ACTION_MODE_CPU) start('cpu');
    else if (click) {
      // The two mode buttons live at x 200–440 and 520–760, y 252–330 (logical units).
      if (click.y >= 252 && click.y <= 330) {
        if (click.x >= 200 && click.x <= 440) start('two');
        else if (click.x >= 520 && click.x <= 760) start('cpu');
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (screen === SCREEN_MENU) {
      handleMenuActions(actions, click);
      return;
    }
    if (actions & ACTION_MENU) {
      if (screen === SCREEN_MATCH_END || screen === SCREEN_FIGHT || screen === SCREEN_INTRO || screen === SCREEN_ROUND_END) {
        toMenu(world);
        screen = SCREEN_MENU;
        announce('Menu. Ember Clash.');
      }
      return;
    }
    if (actions & ACTION_RESTART && screen === SCREEN_MATCH_END) {
      start(world.mode);
      return;
    }
    if (actions & ACTION_CONFIRM && screen === SCREEN_MATCH_END) {
      start(world.mode);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    // Keep the loop's screen in step with the world's: the world drives intro → fight →
    // round end → match end on its own clock.
    screen = world.screen;
    if (screen === SCREEN_MENU) {
      while (accumulator >= STEP) {
        stepWorld(world, [{ left: false, right: false, jump: false, block: false, punch: false, kick: false }, { left: false, right: false, jump: false, block: false, punch: false, kick: false }], STEP, sound);
        accumulator -= STEP;
      }
    } else {
      while (accumulator >= STEP) {
        const before = world.screen;
        stepWorld(world, [input.player(0), input.player(1)], STEP, sound);
        accumulator -= STEP;
        screen = world.screen;
        if (screen === SCREEN_ROUND_END && before === SCREEN_FIGHT) {
          announce(world.banner === 'K.O.' ? `Knockout. ${world.roundWinner ? world.roundWinner.def.name : ''} takes the round.` : `${world.banner}.`);
        } else if (screen === SCREEN_MATCH_END && before !== SCREEN_MATCH_END) {
          announce(`${world.winner ? world.winner.def.name : 'Nobody'} wins the match. Press R for a rematch.`);
        } else if (screen === SCREEN_FIGHT && before === SCREEN_INTRO) {
          announce('Fight!');
        }
      }
    }
    renderer.draw(world, screen);
  }

  // Mute toggle, anywhere: M is read here, not by the input module, so it never leaks into play.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM') {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
  });

  // Leaving the tab pauses nothing (a fighting round is short), but the loop drops the stall.

  announce('Ember Clash. Press 1 for two players, 2 versus the CPU.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
