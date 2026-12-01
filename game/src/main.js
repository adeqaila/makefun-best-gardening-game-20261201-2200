// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// four screens: title, play, paused and season-end.
//
// ?seed=N fixes the weather and the garden. ?shot=start|play|harvest|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, SEASONS, STEP, TOOLS } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY, EVENT_DENIED, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT, EVENT_SEASON, EVENT_WATER, plotAt } from './world.js';
import { ACTION_CONFIRM, ACTION_DAY, ACTION_PAUSE, ACTION_SEED_NEXT, ACTION_SELL, ACTION_TOOL_CAN, ACTION_TOOL_HARVEST, ACTION_TOOL_HOE, ACTION_TOOL_SEED, createInput } from './input.js';
import { createRenderer, hitAt, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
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

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, null, null, 12);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const soundOn = true;
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let hover = null;
  let mouse = null;

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * (canvas.width / rect.width);
    const py = (event.clientY - rect.top) * (canvas.height / rect.height);
    mouse = renderer.toField(px, py);
    hover = plotAt(mouse.x, mouse.y);
  });
  canvas.addEventListener('pointerleave', () => {
    mouse = null;
    hover = null;
  });

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. Day 1 of spring. Till a bed with the hoe, then plant seeds.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`The season ends. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen !== SCREEN_PLAY) return;
    const state = world.state;
    if (actions & ACTION_TOOL_HOE) state.tool = TOOLS.HOE;
    if (actions & ACTION_TOOL_SEED) state.tool = TOOLS.SEED;
    if (actions & ACTION_TOOL_CAN) state.tool = TOOLS.CAN;
    if (actions & ACTION_TOOL_HARVEST) state.tool = TOOLS.HARVEST;
    if (actions & ACTION_SEED_NEXT) {
      state.seedSel = (state.seedSel + 1) % 6;
      state.tool = TOOLS.SEED;
    }
    if (actions & ACTION_SELL) {
      if (world.sellAll() > 0) sound.coin();
    }
    if (actions & ACTION_DAY) {
      const events = world.endDay();
      sound.day();
      if (events & EVENT_OVER) endGame();
      else announce(`Day ${world.state.day} of ${SEASONS[world.state.season]}.`);
    }
  }

  function handleClicks() {
    const clicks = input.takeClicks();
    if (screen !== SCREEN_PLAY) return;
    for (const click of clicks) handleClick(click);
  }

  function handleClick(click) {
    const field = renderer.toField(click.x, click.y);
    const hit = hitAt(field.x, field.y);
    const state = world.state;
    if (hit !== null) {
      if (hit.kind === 'tool') {
        state.tool = [TOOLS.HOE, TOOLS.SEED, TOOLS.CAN, TOOLS.HARVEST][hit.index];
        sound.plant();
      } else if (hit.kind === 'seed') {
        if (state.seedSel === hit.index && state.tool === TOOLS.SEED) {
          if (world.buySeed(hit.index)) sound.coin();
        } else {
          state.seedSel = hit.index;
          state.tool = TOOLS.SEED;
          sound.plant();
        }
      } else if (hit.kind === 'sell') {
        if (world.sellAll() > 0) sound.coin();
      } else if (hit.kind === 'day') {
        const events = world.endDay();
        sound.day();
        if (events & EVENT_OVER) endGame();
        else announce(`Day ${world.state.day} of ${SEASONS[world.state.season]}.`);
      }
      return;
    }
    const plot = plotAt(field.x, field.y);
    if (plot === null) return;
    const events = world.apply(plot.row, plot.col);
    if (events & EVENT_PLANT) sound.plant();
    else if (events & EVENT_WATER) sound.water();
    else if (events & EVENT_HARVEST) sound.harvest();
    else if (events & EVENT_DENIED) sound.denied();
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const events = world.step(STEP);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_DAY) {
      sound.day();
      announce(`Day ${world.state.day} of ${SEASONS[world.state.season]}.`);
    } else if (events & EVENT_SEASON) {
      announce(`${SEASONS[world.state.season]} has come to the garden.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClicks();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, hover, mouse, now / 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunny Acres. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
