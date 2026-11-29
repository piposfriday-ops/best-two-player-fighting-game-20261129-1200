// Ember Clash — fighter: one combatant's body, state machine and move resolution.
// A fighter is idle, walking, jumping, attacking (punch or kick, with startup / active /
// recovery), blocking, stunned by a hit, or knocked out. Attacks resolve at the moment the
// active window opens: if the opponent is inside the move's reach and in front, the hit
// lands — full damage, or a blocked spark with pushback when the opponent is blocking.
import { ARENA, BLOCK_CHIP, GRAVITY, JUMP_VELOCITY, KICK, PUNCH, WALK_PUSH } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_PUNCH = 'punch';
export const STATE_KICK = 'kick';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_KO = 'ko';

/** An attack's reach box in front of the fighter, in arena coordinates. */
function attackBox(fighter, move) {
  const range = move === 'punch' ? fighter.def.punchRange : fighter.def.kickRange;
  const height = move === 'punch' ? 52 : 40;
  const y = fighter.y + fighter.def.height - (move === 'punch' ? 118 : 62);
  const x = fighter.facing === 1 ? fighter.x + fighter.def.width / 2 : fighter.x + fighter.def.width / 2 - range;
  return { x, y, width: range, height };
}

function bodiesOverlap(a, b) {
  return a.x < b.x + b.def.width && a.x + a.def.width > b.x;
}

export function createFighter(def, spawnX, facing) {
  return {
    def,
    x: spawnX,
    y: ARENA.groundY - def.height,
    vx: 0,
    vy: 0,
    facing,
    state: STATE_IDLE,
    stateTime: 0,
    attack: null,
    attackHasHit: false,
    health: 100,
    displayHealth: 100,
    ghostHealth: 100,
    ghostDelay: 0,
    wins: 0,
    walkCycle: 0,
    flash: 0,
    koFall: 0,
  };
}

export function resetFighter(fighter, spawnX, facing) {
  fighter.x = spawnX;
  fighter.y = ARENA.groundY - fighter.def.height;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.state = STATE_IDLE;
  fighter.stateTime = 0;
  fighter.attack = null;
  fighter.attackHasHit = false;
  fighter.health = 100;
  fighter.displayHealth = 100;
  fighter.ghostHealth = 100;
  fighter.ghostDelay = 0;
  fighter.flash = 0;
  fighter.koFall = 0;
}

/** Start an attack; returns false when the fighter cannot act right now. */
function startAttack(fighter, move) {
  if (fighter.state === STATE_KO || fighter.state === STATE_HIT) return false;
  if (fighter.state === STATE_PUNCH || fighter.state === STATE_KICK) return false;
  if (fighter.y < ARENA.groundY - fighter.def.height) return false;
  fighter.state = move === 'punch' ? STATE_PUNCH : STATE_KICK;
  fighter.stateTime = 0;
  fighter.attack = move;
  fighter.attackHasHit = false;
  fighter.vx = 0;
  return true;
}

function applyHit(attacker, defender, move) {
  const table = move === 'punch' ? PUNCH : KICK;
  const damage = move === 'punch' ? attacker.def.punchDamage : attacker.def.kickDamage;
  const box = attackBox(attacker, move);
  const target = {
    x: defender.x,
    y: defender.y,
    width: defender.def.width,
    height: defender.def.height,
  };
  const inReach = box.x < target.x + target.width && box.x + box.width > target.x
    && box.y < target.y + target.height && box.y + box.height > target.y;
  if (!inReach) return { hit: false };
  const blocked = defender.state === STATE_BLOCK && defender.facing === -attacker.facing;
  const sparkX = attacker.facing === 1 ? box.x + box.width : box.x;
  const sparkY = box.y + box.height / 2;
  if (blocked) {
    defender.vx = attacker.facing * table.pushback * 0.45;
    return { hit: true, blocked: true, damage: BLOCK_CHIP, sparkX, sparkY, hitstop: 0.04 };
  }
  defender.health = Math.max(0, defender.health - damage);
  defender.ghostDelay = 0.55;
  defender.state = STATE_HIT;
  defender.stateTime = 0;
  defender.attack = null;
  defender.flash = 0.14;
  defender.vx = attacker.facing * table.pushback;
  if (defender.health === 0) {
    defender.state = STATE_KO;
    defender.koFall = 0;
  }
  return { hit: true, blocked: false, damage, sparkX, sparkY, hitstop: table.hitstop };
}

/**
 * Advance one fighter one fixed step. `input` is this fighter's held/edge state, `other` the
 * opponent, `sound` the synth, `sparks` a push-only array the renderer drains. Returns an
 * event object when something worth a sound or shake happened.
 */
export function stepFighter(fighter, other, input, dt, sound, sparks) {
  const events = { hit: null, whiff: false, jumped: false };
  fighter.stateTime += dt;
  if (fighter.flash > 0) fighter.flash -= dt;

  // Delayed ghost drain on the health bar: the pale bar waits, then slides down to the real value.
  if (fighter.ghostDelay > 0) fighter.ghostDelay -= dt;
  else if (fighter.ghostHealth > fighter.health) fighter.ghostHealth = Math.max(fighter.health, fighter.ghostHealth - 55 * dt);
  fighter.displayHealth += (fighter.health - fighter.displayHealth) * Math.min(1, dt * 18);

  // Face the opponent whenever free to turn.
  if (fighter.state !== STATE_KO && fighter.state !== STATE_HIT) {
    fighter.facing = other.x + other.def.width / 2 >= fighter.x + fighter.def.width / 2 ? 1 : -1;
  }

  const onGround = fighter.y >= ARENA.groundY - fighter.def.height;
  const table = fighter.attack === 'punch' ? PUNCH : fighter.attack === 'kick' ? KICK : null;

  if (fighter.state === STATE_KO) {
    fighter.koFall = Math.min(1, fighter.koFall + dt * 2.2);
    fighter.vx *= 0.86;
    fighter.x += fighter.vx * dt;
    return events;
  }

  if (fighter.state === STATE_HIT) {
    if (fighter.stateTime >= 0.32) {
      fighter.state = STATE_IDLE;
      fighter.stateTime = 0;
    }
    fighter.x += fighter.vx * dt;
    fighter.vx *= 0.8;
    fighter.x = Math.max(ARENA.leftWall, Math.min(ARENA.rightWall - fighter.def.width, fighter.x));
    return events;
  }

  if (fighter.state === STATE_PUNCH || fighter.state === STATE_KICK) {
    const total = table.startup + table.active + table.recovery;
    if (!fighter.attackHasHit && fighter.stateTime >= table.startup && fighter.stateTime < table.startup + table.active) {
      fighter.attackHasHit = true;
      const result = applyHit(fighter, other, fighter.attack);
      if (result.hit) {
        events.hit = result;
        sparks.push({ x: result.sparkX, y: result.sparkY, kind: result.blocked ? 'block' : fighter.attack, life: 0.28, max: 0.28 });
        if (result.blocked) sound.block();
        else if (fighter.attack === 'punch') sound.punch();
        else sound.kick();
      } else {
        events.whiff = true;
        sound.whiff();
      }
    }
    if (fighter.stateTime >= total) {
      fighter.state = STATE_IDLE;
      fighter.stateTime = 0;
      fighter.attack = null;
    }
    return events;
  }

  // Free to act: walk, jump, block, or start an attack.
  let moving = false;
  if (input.left && !input.right) {
    fighter.vx = -fighter.def.walkSpeed;
    moving = true;
  } else if (input.right && !input.left) {
    fighter.vx = fighter.def.walkSpeed;
    moving = true;
  } else {
    fighter.vx = 0;
  }
  if (input.jump && onGround) {
    fighter.vy = -JUMP_VELOCITY;
    fighter.state = STATE_JUMP;
    fighter.stateTime = 0;
    events.jumped = true;
    sound.jump();
  } else if (input.block && onGround) {
    fighter.state = STATE_BLOCK;
    fighter.stateTime = 0;
    fighter.vx = 0;
  } else if (input.punch) {
    startAttack(fighter, 'punch');
  } else if (input.kick) {
    startAttack(fighter, 'kick');
  } else if (onGround) {
    fighter.state = moving ? STATE_WALK : STATE_IDLE;
  }

  if (!onGround || fighter.vy !== 0) {
    fighter.vy += GRAVITY * dt;
    fighter.y += fighter.vy * dt;
    if (fighter.y >= ARENA.groundY - fighter.def.height) {
      fighter.y = ARENA.groundY - fighter.def.height;
      fighter.vy = 0;
      if (fighter.state === STATE_JUMP) {
        fighter.state = STATE_IDLE;
        fighter.stateTime = 0;
      }
    }
  }

  fighter.x += fighter.vx * dt;
  if (fighter.state === STATE_WALK) fighter.walkCycle += dt * 11;
  // Bodies never pass through each other: push apart, the lighter one further.
  if (bodiesOverlap(fighter, other) && onGround && other.y >= ARENA.groundY - other.def.height) {
    const overlap = fighter.def.width + other.def.width - Math.abs((fighter.x + fighter.def.width / 2) - (other.x + other.def.width / 2));
    const dir = fighter.x + fighter.def.width / 2 < other.x + other.def.width / 2 ? -1 : 1;
    fighter.x += dir * (overlap / 2 + WALK_PUSH * dt * 0.2);
  }
  fighter.x = Math.max(ARENA.leftWall, Math.min(ARENA.rightWall - fighter.def.width, fighter.x));
  return events;
}
