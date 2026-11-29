// Ember Clash — render: everything the eye sees, drawn on one canvas in vector shapes.
// The dusk arena (gradient sky, low sun, mountain silhouettes, stone floor, flickering
// torches, drifting embers), the two fighters in distinct silhouettes and colours with a
// pose per state, the HUD (health bars with delayed ghost drain, round pips, timer), the
// banners, the menu and the winner screen. No images, no fonts beyond the system stack.
import { ARENA } from './config.js';
import { SCREEN_FIGHT, SCREEN_INTRO, SCREEN_MATCH_END, SCREEN_MENU, SCREEN_ROUND_END } from './world.js';

const LOGICAL_W = 960;
const LOGICAL_H = 540;

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawArena(ctx, world) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA.groundY);
  sky.addColorStop(0, '#1b1035');
  sky.addColorStop(0.45, '#57204a');
  sky.addColorStop(0.75, '#b5502e');
  sky.addColorStop(1, '#e07b2f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA.width, ARENA.groundY + 2);
  // Low sun, half-sunk behind the mountains.
  const sun = ctx.createRadialGradient(690, 330, 8, 690, 330, 120);
  sun.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  sun.addColorStop(0.35, 'rgba(255, 150, 70, 0.55)');
  sun.addColorStop(1, 'rgba(255, 150, 70, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(560, 200, 260, 260);
  ctx.fillStyle = '#ffd682';
  ctx.beginPath();
  ctx.arc(690, 332, 34, 0, Math.PI * 2);
  ctx.fill();
  // Mountain silhouettes, two ridges.
  ctx.fillStyle = '#3a1c40';
  ctx.beginPath();
  ctx.moveTo(0, ARENA.groundY);
  ctx.lineTo(0, 350);
  ctx.lineTo(120, 280);
  ctx.lineTo(230, 350);
  ctx.lineTo(330, 300);
  ctx.lineTo(470, 368);
  ctx.lineTo(ARENA.width, 330);
  ctx.lineTo(ARENA.width, ARENA.groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#241028';
  ctx.beginPath();
  ctx.moveTo(0, ARENA.groundY);
  ctx.lineTo(0, 400);
  ctx.lineTo(160, 340);
  ctx.lineTo(300, 405);
  ctx.lineTo(520, 355);
  ctx.lineTo(700, 410);
  ctx.lineTo(850, 360);
  ctx.lineTo(ARENA.width, 400);
  ctx.lineTo(ARENA.width, ARENA.groundY);
  ctx.closePath();
  ctx.fill();
  // Stone floor.
  const floor = ctx.createLinearGradient(0, ARENA.groundY, 0, ARENA.height);
  floor.addColorStop(0, '#4a3428');
  floor.addColorStop(0.12, '#3a2a20');
  floor.addColorStop(1, '#241a14');
  ctx.fillStyle = floor;
  ctx.fillRect(0, ARENA.groundY, ARENA.width, ARENA.height - ARENA.groundY);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i += 1) {
    const y = ARENA.groundY + 12 + i * 11;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA.width, y);
    ctx.stroke();
  }
  // Torches: posts, bowls, flickering flames and their warm pools of light.
  for (const flame of world.flames) {
    const flicker = 1 + Math.sin(flame.phase) * 0.18 + Math.sin(flame.phase * 2.7) * 0.08;
    const glow = ctx.createRadialGradient(flame.x, flame.y, 4, flame.x, flame.y, 90);
    glow.addColorStop(0, 'rgba(255, 170, 60, 0.28)');
    glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(flame.x - 90, flame.y - 90, 180, 180);
    ctx.fillStyle = '#2a1a12';
    ctx.fillRect(flame.x - 3, flame.y + 8, 6, ARENA.groundY - flame.y - 6);
    ctx.fillStyle = '#6b4423';
    ctx.beginPath();
    ctx.arc(flame.x, flame.y + 10, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.moveTo(flame.x, flame.y - flame.size * 1.7 * flicker);
    ctx.quadraticCurveTo(flame.x + flame.size * 0.9, flame.y - flame.size * 0.4, flame.x + flame.size * 0.35, flame.y + 6);
    ctx.quadraticCurveTo(flame.x, flame.y + 2, flame.x - flame.size * 0.35, flame.y + 6);
    ctx.quadraticCurveTo(flame.x - flame.size * 0.9, flame.y - flame.size * 0.4, flame.x, flame.y - flame.size * 1.7 * flicker);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(flame.x, flame.y - flame.size * 0.9 * flicker);
    ctx.quadraticCurveTo(flame.x + flame.size * 0.4, flame.y, flame.x, flame.y + 5);
    ctx.quadraticCurveTo(flame.x - flame.size * 0.4, flame.y, flame.x, flame.y - flame.size * 0.9 * flicker);
    ctx.fill();
  }
  // Drifting embers.
  for (const ember of world.embers) {
    ctx.fillStyle = ember.warm ? 'rgba(255, 170, 80, 0.8)' : 'rgba(165, 236, 255, 0.7)';
    ctx.beginPath();
    ctx.arc(ember.x, ember.y, ember.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** One fighter, drawn in local space with its feet at (0, 0), facing +x. */
function drawFighter(ctx, fighter) {
  const def = fighter.def;
  const h = def.height;
  const w = def.width;
  const bulky = def.name === 'KAEL';
  const bob = fighter.state === 'idle' ? Math.sin(fighter.stateTime * 3) * 2 : 0;
  const lean = fighter.state === 'hit' ? -0.22 : fighter.state === 'walk' ? 0.06 : 0;
  const fall = fighter.state === 'ko' ? fighter.koFall : 0;

  ctx.save();
  ctx.translate(fighter.x + w / 2, fighter.y + h);
  if (fall > 0) {
    // Topple backwards onto the floor as koFall runs 0 → 1.
    ctx.rotate(-fighter.facing * fall * (Math.PI / 2) * 0.94);
    ctx.translate(0, -fall * 6);
  } else {
    ctx.rotate(lean * fighter.facing);
  }
  ctx.scale(fighter.facing, 1);
  ctx.translate(0, -bob);
  const legSwing = fighter.state === 'walk' ? Math.sin(fighter.walkCycle) * 14 : 0;
  const airTuck = fighter.state === 'jump' ? 1 : 0;
  const punchExt = fighter.state === 'punch'
    ? Math.min(1, Math.max(0, (fighter.stateTime - 0.09) / 0.05)) * (fighter.stateTime < 0.16 ? 1 : 0.4)
    : 0;
  const kickExt = fighter.state === 'kick'
    ? Math.min(1, Math.max(0, (fighter.stateTime - 0.17) / 0.06)) * (fighter.stateTime < 0.26 ? 1 : 0.3)
    : 0;
  const blocking = fighter.state === 'block';
  const hitFlash = fighter.flash > 0;

  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, w * 0.62, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs.
  ctx.strokeStyle = def.dark;
  ctx.lineCap = 'round';
  ctx.lineWidth = bulky ? 13 : 9;
  const hipY = -h * 0.52;
  const footY = -2;
  ctx.beginPath();
  ctx.moveTo(-6, hipY);
  ctx.lineTo(-8 + legSwing - airTuck * 10, footY - airTuck * 16);
  ctx.moveTo(6, hipY);
  ctx.lineTo(10 - legSwing - airTuck * 6, footY - airTuck * 22);
  ctx.stroke();
  // Extended kick leg.
  if (kickExt > 0) {
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = bulky ? 14 : 10;
    ctx.beginPath();
    ctx.moveTo(6, hipY);
    ctx.lineTo(6 + 62 * kickExt, hipY + 26 - 30 * kickExt);
    ctx.stroke();
    ctx.fillStyle = def.main;
    ctx.beginPath();
    ctx.arc(6 + 62 * kickExt, hipY + 26 - 30 * kickExt, bulky ? 10 : 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Torso: bulky plate for Kael, slim tunic for Mira.
  ctx.fillStyle = def.armor;
  if (bulky) {
    roundRect(ctx, -w * 0.42, -h * 0.86, w * 0.84, h * 0.38, 10);
    ctx.fill();
    ctx.fillStyle = def.main;
    roundRect(ctx, -w * 0.42, -h * 0.86, w * 0.84, h * 0.12, 8);
    ctx.fill();
    // Pauldrons.
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.arc(-w * 0.34, -h * 0.8, 13, 0, Math.PI * 2);
    ctx.arc(w * 0.34, -h * 0.8, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.glow;
    ctx.beginPath();
    ctx.arc(-w * 0.34, -h * 0.8, 5, 0, Math.PI * 2);
    ctx.arc(w * 0.34, -h * 0.8, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    roundRect(ctx, -w * 0.32, -h * 0.88, w * 0.64, h * 0.4, 9);
    ctx.fill();
    ctx.fillStyle = def.main;
    roundRect(ctx, -w * 0.32, -h * 0.88, w * 0.64, h * 0.1, 7);
    ctx.fill();
    // Frost sash.
    ctx.strokeStyle = def.glow;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-w * 0.32, -h * 0.62);
    ctx.lineTo(w * 0.32, -h * 0.72);
    ctx.stroke();
  }
  // Arms.
  ctx.strokeStyle = def.main;
  ctx.lineWidth = bulky ? 12 : 8;
  const shoulderY = -h * 0.78;
  if (blocking) {
    // Both forearms up in front, guarding the face.
    ctx.beginPath();
    ctx.moveTo(-4, shoulderY);
    ctx.lineTo(20, shoulderY - 26);
    ctx.moveTo(4, shoulderY);
    ctx.lineTo(24, shoulderY - 6);
    ctx.stroke();
    ctx.strokeStyle = def.glow;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(26, shoulderY - 14, 26, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
  } else {
    // Rear arm hangs, front arm punches or guards.
    ctx.beginPath();
    ctx.moveTo(-8, shoulderY);
    ctx.lineTo(-16, shoulderY + 34);
    ctx.stroke();
    const reach = punchExt * 58;
    ctx.beginPath();
    ctx.moveTo(6, shoulderY);
    ctx.lineTo(14 + reach, shoulderY + (punchExt > 0 ? -14 : 26));
    ctx.stroke();
    ctx.fillStyle = def.glow;
    ctx.beginPath();
    ctx.arc(14 + reach, shoulderY + (punchExt > 0 ? -14 : 26), bulky ? 9 : 7, 0, Math.PI * 2);
    ctx.fill();
    if (punchExt > 0.6) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.arc(16 + reach, shoulderY - 14, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Head: horned helm for Kael, pale hair and hood for Mira.
  const headY = -h * 0.94;
  if (bulky) {
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.arc(2, headY, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.main;
    ctx.beginPath();
    ctx.moveTo(-12, headY - 8);
    ctx.lineTo(-26, headY - 26);
    ctx.lineTo(-8, headY - 16);
    ctx.closePath();
    ctx.moveTo(16, headY - 8);
    ctx.lineTo(30, headY - 26);
    ctx.lineTo(12, headY - 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.glow;
    ctx.fillRect(6, headY - 4, 12, 3);
  } else {
    ctx.fillStyle = '#e8f6ff';
    ctx.beginPath();
    ctx.arc(2, headY, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.arc(0, headY - 4, 15, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.glow;
    ctx.beginPath();
    ctx.moveTo(-12, headY - 12);
    ctx.quadraticCurveTo(2, headY - 30, 16, headY - 12);
    ctx.quadraticCurveTo(2, headY - 18, -12, headY - 12);
    ctx.fill();
    ctx.fillStyle = '#101018';
    ctx.fillRect(8, headY - 3, 6, 2);
  }
  // Ember glow for Kael, frost glint for Mira.
  if (bulky) {
    ctx.fillStyle = 'rgba(255, 150, 50, 0.5)';
    ctx.beginPath();
    ctx.arc(0, -h * 0.6, 4 + Math.sin(fighter.stateTime * 6) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(165, 236, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(14, -h * 0.7, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hit flash: a bright edge around the body, never a white-out — the fighter stays readable.
  if (hitFlash) {
    ctx.globalAlpha = Math.min(0.8, fighter.flash * 5);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    roundRect(ctx, -w * 0.5, -h, w, h, 12);
    ctx.stroke();
    ctx.globalAlpha = Math.min(0.18, fighter.flash * 1.2);
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, -w * 0.5, -h, w, h, 12);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawSparks(ctx, world) {
  for (const spark of world.sparks) {
    const t = spark.life / spark.max;
    const count = spark.kind === 'block' ? 7 : 12;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + spark.life * 6;
      const dist = (1 - t) * (spark.kind === 'block' ? 22 : 38);
      const x = spark.x + Math.cos(angle) * dist;
      const y = spark.y + Math.sin(angle) * dist * 0.7;
      ctx.fillStyle = spark.kind === 'block'
        ? `rgba(190, 225, 255, ${t})`
        : `rgba(255, ${Math.floor(180 + 60 * t)}, 60, ${t})`;
      ctx.beginPath();
      ctx.arc(x, y, spark.kind === 'block' ? 3 : 4.5 * t + 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(255, 255, 220, ${t * 0.9})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(spark.x - 18 * t, spark.y);
    ctx.lineTo(spark.x + 18 * t, spark.y);
    ctx.moveTo(spark.x, spark.y - 18 * t);
    ctx.lineTo(spark.x, spark.y + 18 * t);
    ctx.stroke();
  }
}

function drawHealthBar(ctx, fighter, x, y, width, alignRight) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(ctx, x - 3, y - 3, width + 6, 26, 6);
  ctx.fill();
  // Ghost bar: the pale trail that drains a moment after the damage lands.
  const ghostW = Math.max(0, (fighter.ghostHealth / 100) * width);
  const shownW = Math.max(0, (fighter.displayHealth / 100) * width);
  ctx.fillStyle = '#e8e0c8';
  if (alignRight) ctx.fillRect(x + width - ghostW, y, ghostW, 20);
  else ctx.fillRect(x, y, ghostW, 20);
  // Live bar: green to amber to red as health falls.
  const ratio = fighter.displayHealth / 100;
  const barColor = ratio > 0.5 ? '#7ed957' : ratio > 0.25 ? '#ffb02e' : '#ff3b30';
  ctx.fillStyle = barColor;
  if (alignRight) ctx.fillRect(x + width - shownW, y, shownW, 20);
  else ctx.fillRect(x, y, shownW, 20);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, 20);
  // Name and pips.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.fillText(fighter.def.name, alignRight ? x + width : x, y - 8);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.textAlign = alignRight ? 'left' : 'right';
  ctx.fillText(fighter.def.title, alignRight ? x - 8 : x + width + 8, y - 8);
  const pipY = y + 32;
  for (let i = 0; i < 2; i += 1) {
    ctx.beginPath();
    ctx.arc((alignRight ? x + width - 10 - i * 22 : x + 10 + i * 22), pipY, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < fighter.wins ? '#ffd27a' : 'rgba(255, 255, 255, 0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawHud(ctx, world) {
  drawHealthBar(ctx, world.p1, 28, 26, 380, false);
  drawHealthBar(ctx, world.p2, ARENA.width - 28 - 380, 26, 380, true);
  // Timer in the middle.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.arc(ARENA.width / 2, 38, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.ceil(world.timer)), ARENA.width / 2, 39);
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.fillText(`ROUND ${world.round}`, ARENA.width / 2, 76);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.fillText(world.mode === 'cpu' ? 'VS CPU — P1: A/D move · W jump · S block · F punch · G kick' : '2 PLAYERS — P1: A/D/W/S/F/G · P2: arrows / . punch', ARENA.width / 2, ARENA.height - 12);
}

function bannerText(ctx, text, sub, y) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
  ctx.strokeText(text, ARENA.width / 2, y);
  const gradient = ctx.createLinearGradient(0, y - 50, 0, y + 10);
  gradient.addColorStop(0, '#ffe9a8');
  gradient.addColorStop(0.5, '#ffb347');
  gradient.addColorStop(1, '#e8491d');
  ctx.fillStyle = gradient;
  ctx.fillText(text, ARENA.width / 2, y);
  if (sub) {
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.strokeText(sub, ARENA.width / 2, y + 40);
    ctx.fillText(sub, ARENA.width / 2, y + 40);
  }
}

function drawMenu(ctx, world) {
  ctx.fillStyle = 'rgba(10, 6, 20, 0.55)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.strokeText('EMBER CLASH', ARENA.width / 2, 150);
  const gradient = ctx.createLinearGradient(0, 90, 0, 160);
  gradient.addColorStop(0, '#ffe9a8');
  gradient.addColorStop(0.5, '#ff8a3d');
  gradient.addColorStop(1, '#e8491d');
  ctx.fillStyle = gradient;
  ctx.fillText('EMBER CLASH', ARENA.width / 2, 150);
  ctx.font = '21px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Kael the Ember Knight  vs  Mira the Frost Blade', ARENA.width / 2, 188);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText('Best of 3 rounds · 60 seconds a round · First to two rounds wins', ARENA.width / 2, 214);
  // Mode buttons.
  const buttons = [
    { label: '1 — TWO PLAYERS', sub: 'One keyboard, two fighters', x: 200, mode: 'two' },
    { label: '2 — VS CPU', sub: 'Mira is driven by the machine', x: 520, mode: 'cpu' },
  ];
  for (const button of buttons) {
    ctx.fillStyle = 'rgba(20, 12, 30, 0.85)';
    roundRect(ctx, button.x, 252, 240, 78, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(button.label, button.x + 120, 284);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(button.sub, button.x + 120, 308);
  }
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.fillText('P1 — A/D move · W jump · S block · F punch · G kick', ARENA.width / 2, 368);
  ctx.fillText('P2 — ←/→ move · ↑ jump · ↓ block · . punch · / kick', ARENA.width / 2, 392);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Click a mode or press 1 or 2 · M mutes the sound', ARENA.width / 2, 424);
}

function drawMatchEnd(ctx, world) {
  ctx.fillStyle = 'rgba(10, 6, 20, 0.6)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  bannerText(ctx, world.banner, world.bannerSub, 210);
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${world.p1.def.name} ${world.p1.wins} — ${world.p2.wins} ${world.p2.def.name}`, ARENA.width / 2, 280);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText('R — Rematch      Esc — Menu', ARENA.width / 2, 322);
}

export function createRenderer(canvas) {
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');

  function draw(world, screen) {
    ctx.setTransform(1280 / LOGICAL_W, 0, 0, 720 / LOGICAL_H, 0, 0);
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
    // Screen shake: a deterministic wobble while the shake timer runs.
    if (world.shake > 0) {
      const t = world.screenTime * 47;
      ctx.translate(Math.sin(t) * world.shake * 0.6, Math.cos(t * 1.3) * world.shake * 0.5);
    }
    drawArena(ctx, world);
    // Fighters stand behind the menu too, so the title screen shows the match-up.
    drawFighter(ctx, world.p1);
    drawFighter(ctx, world.p2);
    drawSparks(ctx, world);
    if (screen === SCREEN_MENU) {
      drawMenu(ctx, world);
      return;
    }
    drawHud(ctx, world);
    if (screen === SCREEN_INTRO) {
      bannerText(ctx, world.banner, world.bannerSub, 250);
      ctx.textAlign = 'center';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fillText('P1: A/D/W/S/F/G    ·    P2: arrows / . /', ARENA.width / 2, 300);
    } else if (screen === SCREEN_ROUND_END) {
      bannerText(ctx, world.banner, world.bannerSub, 250);
    } else if (screen === SCREEN_MATCH_END) {
      drawMatchEnd(ctx, world);
    } else if (screen === SCREEN_FIGHT && world.banner === 'FIGHT!' && world.screenTime < 0.6) {
      bannerText(ctx, 'FIGHT!', '', 250);
    }
  }

  return { draw };
}
