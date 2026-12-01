// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x480 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Everything is drawn with canvas shapes and text —
// no images, no network. Text that holds a number is rebuilt only when the
// number changes, so a frame allocates nothing.

import { BEDS, CROPS, DAY_SECONDS, DAYS_PER_SEASON, ECONOMY, FIELD, FONT, GAME_NAME, GAME_TAGLINE, PALETTE, SEASONS, THEME_GRASS, THEME_SKY, TOOLS } from './config.js';
import { plotRect } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD_H = 54;
const PANEL_X = 908;
const PANEL_W = 356;
const BAR_Y = 402;
const BAR_H = 70;

/** Tool buttons in the right panel: label, key, and where the button sits. */
export const TOOL_BUTTONS = [
  { tool: TOOLS.HOE, label: 'Hoe', key: '1', hint: 'till soil' },
  { tool: TOOLS.SEED, label: 'Seeds', key: '2', hint: 'plant' },
  { tool: TOOLS.CAN, label: 'Watering can', key: '3', hint: 'water' },
  { tool: TOOLS.HARVEST, label: 'Harvest', key: '4', hint: 'pick ripe' },
];

export function toolRect(index) {
  const col = index % 2;
  const row = Math.floor(index / 2);
  return { x: PANEL_X + 8 + col * 174, y: 96 + row * 56, width: 166, height: 48 };
}

export function seedRect(index) {
  return { x: 28 + index * 112, y: BAR_Y + 8, width: 104, height: BAR_H - 16 };
}

export const SELL_RECT = { x: 712, y: BAR_Y + 8, width: 120, height: BAR_H - 16 };
export const DAY_RECT = { x: 844, y: BAR_Y + 8, width: 132, height: BAR_H - 16 };

function inRect(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
}

/** What a click at field coordinates hit: a plot, a tool, a seed, sell, day. */
export function hitAt(x, y) {
  for (let index = 0; index < TOOL_BUTTONS.length; index += 1) {
    if (inRect(toolRect(index), x, y)) return { kind: 'tool', index };
  }
  for (let index = 0; index < CROPS.length; index += 1) {
    if (inRect(seedRect(index), x, y)) return { kind: 'seed', index };
  }
  if (inRect(SELL_RECT, x, y)) return { kind: 'sell' };
  if (inRect(DAY_RECT, x, y)) return { kind: 'day' };
  return null;
}

const SEASON_GRASS = THEME_GRASS;
const SEASON_SKY = THEME_SKY;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const coinsLabel = cachedLabel('🪙 ');
  const dayLabel = cachedLabel('Day ');
  const scoreLabel = cachedLabel('Earned ');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function toField(px, py) {
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  function text(value, x, y, size, color, align = 'left', baseline = 'top') {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function plain(value, x, y, size, color, align = 'left', baseline = 'top') {
    if (!fonts.has(`p${size}`)) fonts.set(`p${size}`, `${size}px ${FONT}`);
    context.font = fonts.get(`p${size}`);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function rect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  }

  function roundRect(x, y, w, h, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x, y, w, h, r);
    context.fill();
  }

  function drawSky(state, time) {
    const sky = SEASON_SKY[state.season];
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, sky[0]);
    grad.addColorStop(1, sky[1]);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun (or pale winter sun) with a soft halo.
    const sunX = 1180 - (state.dayTime / DAY_SECONDS) * 60;
    const sunY = 44;
    circle(sunX, sunY, 30, 'rgba(255, 217, 77, 0.35)');
    circle(sunX, sunY, 20, PALETTE.sun);
    // Drifting clouds.
    for (let i = 0; i < 3; i += 1) {
      const cx = ((i * 430 + time * (6 + i * 3)) % 1400) - 60;
      const cy = 26 + i * 14;
      circle(cx, cy, 18, 'rgba(255,255,255,0.9)');
      circle(cx + 20, cy + 4, 14, 'rgba(255,255,255,0.9)');
      circle(cx - 20, cy + 5, 12, 'rgba(255,255,255,0.9)');
    }
    if (state.weather === 'rainy') {
      context.strokeStyle = 'rgba(70, 130, 180, 0.55)';
      context.lineWidth = 2;
      for (let i = 0; i < 40; i += 1) {
        const rx = (i * 37 + time * 260) % 1300;
        const ry = (i * 53 + time * 420) % 480;
        context.beginPath();
        context.moveTo(rx, ry);
        context.lineTo(rx - 6, ry + 14);
        context.stroke();
      }
    }
  }

  function drawGround(state) {
    rect(0, HUD_H, FIELD.width, FIELD.height - HUD_H, SEASON_GRASS[state.season]);
    // A wooden fence along the top of the beds.
    rect(20, 58, 884, 6, PALETTE.fence);
    for (let x = 28; x < 900; x += 48) rect(x, 50, 6, 16, '#6d4c41');
    // Flower border along the bottom of the grass.
    for (let x = 40; x < 900; x += 34) {
      circle(x, 398, 4, ['#e91e63', '#ffeb3b', '#ffffff', '#ff7043'][Math.floor(x / 34) % 4]);
      circle(x, 398, 2, '#fdd835');
    }
  }

  function drawCrop(plot, r, time) {
    const crop = CROPS[plot.crop];
    const cx = r.x + r.width / 2;
    const base = r.y + r.height - 8;
    if (plot.stage === 0) {
      // Seeds: three little dots in a row.
      for (let i = -1; i <= 1; i += 1) circle(cx + i * 12, base - 6, 3, '#5d4037');
      return;
    }
    if (plot.stage === 1) {
      // Sprout: two clear leaves — big enough to read at contact-sheet size.
      context.strokeStyle = crop.leaf;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(cx, base);
      context.lineTo(cx - 10, base - 18);
      context.moveTo(cx, base);
      context.lineTo(cx + 10, base - 18);
      context.stroke();
      circle(cx - 11, base - 19, 6, crop.leaf);
      circle(cx + 11, base - 19, 6, crop.leaf);
      circle(cx, base - 8, 4, crop.leaf);
      return;
    }
    if (crop.shape === 'tall') {
      // Sunflower: tall stem, big yellow head.
      context.strokeStyle = crop.leaf;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(cx, base);
      context.lineTo(cx, base - 44);
      context.stroke();
      circle(cx - 10, base - 22, 6, crop.leaf);
      circle(cx + 10, base - 30, 6, crop.leaf);
      if (plot.stage === 2) {
        circle(cx, base - 46, 9, '#8bc34a');
      } else {
        for (let p = 0; p < 8; p += 1) {
          const a = (p / 8) * Math.PI * 2;
          circle(cx + Math.cos(a) * 13, base - 48 + Math.sin(a) * 13, 5, crop.fruit);
        }
        circle(cx, base - 48, 9, crop.fruit2);
      }
      return;
    }
    if (crop.shape === 'big') {
      // Pumpkin: wide leaves, then a big ribbed fruit.
      circle(cx - 22, base - 10, 10, crop.leaf);
      circle(cx + 22, base - 10, 10, crop.leaf);
      circle(cx, base - 14, 11, crop.leaf);
      if (plot.stage === 3) {
        circle(cx, base - 16, 17, crop.fruit);
        context.strokeStyle = crop.fruit2;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(cx, base - 16, 11, -1.2, 1.2);
        context.stroke();
      }
      return;
    }
    if (crop.shape === 'root') {
      // Carrot: leafy tops, orange shoulders peeking out at maturity.
      for (let i = -1; i <= 1; i += 1) {
        context.strokeStyle = crop.leaf;
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(cx + i * 8, base - 4);
        context.lineTo(cx + i * 10, base - 22 - Math.abs(i) * -2);
        context.stroke();
      }
      if (plot.stage === 3) {
        circle(cx - 8, base - 4, 6, crop.fruit);
        circle(cx + 8, base - 4, 6, crop.fruit);
      }
      return;
    }
    // Bushy crops: tomato, lettuce, berry.
    const size = plot.stage === 2 ? 13 : 18;
    circle(cx - 14, base - 10, size * 0.7, crop.leaf);
    circle(cx + 14, base - 10, size * 0.7, crop.leaf);
    circle(cx, base - 16, size, crop.leaf);
    if (plot.stage === 3) {
      const n = crop.shape === 'leaf' ? 3 : 4;
      for (let i = 0; i < n; i += 1) {
        const fx = cx - 16 + i * 11;
        const fy = base - 12 - (i % 2) * 9;
        circle(fx, fy, crop.shape === 'leaf' ? 7 : 6, i % 2 === 0 ? crop.fruit : crop.fruit2);
      }
    }
  }

  function drawPlot(plot, row, col, state, hover, time) {
    const r = plotRect(row, col);
    const soil = !plot.tilled ? SEASON_GRASS[state.season] : plot.water > 0 ? PALETTE.soilWet : PALETTE.soilTilled;
    roundRect(r.x, r.y, r.width, r.height, 10, plot.tilled ? PALETTE.bedEdge : 'rgba(0,0,0,0.12)');
    roundRect(r.x + 3, r.y + 3, r.width - 6, r.height - 6, 8, soil);
    if (plot.tilled) {
      // Furrow lines.
      context.strokeStyle = 'rgba(0,0,0,0.25)';
      context.lineWidth = 2;
      for (let i = 1; i <= 2; i += 1) {
        const fy = r.y + (r.height / 3) * i;
        context.beginPath();
        context.moveTo(r.x + 10, fy);
        context.lineTo(r.x + r.width - 10, fy);
        context.stroke();
      }
    }
    if (plot.crop >= 0) drawCrop(plot, r, time);
    if (plot.water > 0 && plot.crop >= 0) {
      // Water sheen + droplets right after watering.
      context.fillStyle = 'rgba(41, 182, 246, 0.25)';
      context.fillRect(r.x + 5, r.y + r.height - 12, r.width - 10, 7);
      if (plot.sparkle > 0) {
        for (let i = 0; i < 3; i += 1) {
          circle(r.x + 30 + i * 38, r.y + 14 + Math.sin(time * 6 + i) * 3, 3, '#4fc3f7');
        }
      }
    }
    if (plot.ready) {
      // Golden glow + READY tag so ripe crops shout at a glance.
      const pulse = 0.5 + Math.sin(time * 4) * 0.2;
      context.strokeStyle = `rgba(249, 168, 37, ${pulse})`;
      context.lineWidth = 3;
      context.beginPath();
      context.roundRect(r.x + 2, r.y + 2, r.width - 4, r.height - 4, 8);
      context.stroke();
      roundRect(r.x + r.width / 2 - 30, r.y + 4, 60, 16, 8, '#f9a825');
      text('READY', r.x + r.width / 2, r.y + 12, 11, '#3e2723', 'center');
    }
    if (hover && hover.row === row && hover.col === col) {
      context.strokeStyle = 'rgba(255,255,255,0.9)';
      context.lineWidth = 3;
      context.beginPath();
      context.roundRect(r.x + 1, r.y + 1, r.width - 2, r.height - 2, 9);
      context.stroke();
    }
  }

  function drawHud(state, best) {
    roundRect(0, 0, FIELD.width, HUD_H, 0, 'rgba(255, 253, 231, 0.96)');
    rect(0, HUD_H - 2, FIELD.width, 2, '#d7ccc8');
    text(GAME_NAME, 16, 10, 26, PALETTE.text);
    plain(GAME_TAGLINE, 16, 36, 12, PALETTE.muted);
    // Day + season, centred.
    const seasonDay = ((state.day - 1) % DAYS_PER_SEASON) + 1;
    text(`${dayLabel(state.day)}  •  ${SEASONS[state.season]} ${seasonDay}/${DAYS_PER_SEASON}`, 640, 8, 20, PALETTE.text, 'center');
    const weatherIcon = state.weather === 'sunny' ? '☀ Sunny' : state.weather === 'rainy' ? '🌧 Rainy' : '☁ Cloudy';
    plain(`${weatherIcon}   •   Day ends in ${Math.max(0, Math.ceil(DAY_SECONDS - state.dayTime))}s  (N)`, 640, 32, 13, PALETTE.muted, 'center');
    // Coins, goal and best, right.
    text(coinsLabel(state.coins), 1264, 8, 22, '#b45309', 'right');
    plain(`${scoreLabel(state.earned)}  •  Goal ${ECONOMY.goalCoins}  •  Best ${best}`, 1264, 34, 12, PALETTE.muted, 'right');
  }

  function drawToolButton(index, state) {
    const button = TOOL_BUTTONS[index];
    const r = toolRect(index);
    const selected = state.tool === button.tool;
    roundRect(r.x, r.y, r.width, r.height, 10, selected ? '#c8e6c9' : '#ffffff');
    context.strokeStyle = selected ? '#2e7d32' : '#d7ccc8';
    context.lineWidth = selected ? 3 : 1.5;
    context.beginPath();
    context.roundRect(r.x, r.y, r.width, r.height, 10);
    context.stroke();
    const icon = button.tool === TOOLS.HOE ? '⛏' : button.tool === TOOLS.SEED ? '🌱' : button.tool === TOOLS.CAN ? '🚿' : '🧺';
    text(`${icon} ${button.label}`, r.x + 12, r.y + 8, 17, PALETTE.text);
    plain(`[${button.key}] ${button.hint}`, r.x + 12, r.y + 29, 11, PALETTE.muted);
    if (button.tool === TOOLS.SEED) {
      const crop = CROPS[state.seedSel];
      plain(`› ${crop.name}`, r.x + r.width - 12, r.y + 29, 11, PALETTE.accent, 'right');
    }
  }

  function drawGardener(state, time) {
    // The gardener stands in the right panel, watering can in hand.
    const gx = PANEL_X + PANEL_W / 2;
    const gy = 250;
    // Ground shadow.
    context.fillStyle = 'rgba(0,0,0,0.15)';
    context.beginPath();
    context.ellipse(gx, gy + 62, 52, 8, 0, 0, Math.PI * 2);
    context.fill();
    // Legs + overalls.
    rect(gx - 18, gy + 18, 14, 42, '#5d4037');
    rect(gx + 4, gy + 18, 14, 42, '#5d4037');
    roundRect(gx - 22, gy - 14, 44, 36, 8, PALETTE.shirt);
    rect(gx - 22, gy - 14, 44, 8, '#0d47a1');
    // Arms: the right arm holds the can out in front.
    context.strokeStyle = '#ffccbc';
    context.lineWidth = 9;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(gx - 20, gy - 8);
    context.lineTo(gx - 34, gy + 14);
    context.stroke();
    context.beginPath();
    context.moveTo(gx + 20, gy - 8);
    context.lineTo(gx + 44, gy + 6);
    context.stroke();
    // Head + straw hat.
    circle(gx, gy - 26, 15, '#ffccbc');
    circle(gx - 5, gy - 28, 2, '#3e2723');
    circle(gx + 5, gy - 28, 2, '#3e2723');
    context.strokeStyle = '#3e2723';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(gx, gy - 20, 5, 0.2, Math.PI - 0.2);
    context.stroke();
    context.fillStyle = '#fdd835';
    context.beginPath();
    context.ellipse(gx, gy - 38, 26, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(gx, gy - 40, 13, Math.PI, 0);
    context.fill();
    // The watering can, in hand, tilted when it is the active tool.
    const tilt = state.tool === TOOLS.CAN ? -0.35 + Math.sin(time * 3) * 0.05 : -0.08;
    context.save();
    context.translate(gx + 56, gy + 8);
    context.rotate(tilt);
    roundRect(-16, -12, 30, 22, 5, '#78909c');
    context.fillStyle = '#546e7a';
    context.beginPath();
    context.moveTo(14, -6);
    context.lineTo(26, -14);
    context.lineTo(26, -2);
    context.closePath();
    context.fill();
    context.strokeStyle = '#546e7a';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(-18, -2, 8, Math.PI * 0.5, Math.PI * 1.5);
    context.stroke();
    context.restore();
    if (state.tool === TOOLS.CAN) {
      // Falling droplets from the spout.
      for (let i = 0; i < 4; i += 1) {
        const dy = ((time * 90 + i * 16) % 48);
        circle(gx + 84, gy + 2 + dy, 2.5, '#29b6f6');
      }
    }
    plain('Mira the gardener', gx, gy + 74, 12, PALETTE.muted, 'center');
    plain(state.tool === TOOLS.CAN ? 'can in hand — click a crop to water it' : 'click a tool, then click a bed', gx, gy + 90, 11, PALETTE.muted, 'center');
  }

  function drawRightPanel(state, time) {
    roundRect(PANEL_X, 66, PANEL_W, 328, 12, PALETTE.panel);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.beginPath();
    context.roundRect(PANEL_X, 66, PANEL_W, 328, 12);
    context.stroke();
    text('Tools', PANEL_X + 12, 72, 16, PALETTE.text);
    for (let i = 0; i < TOOL_BUTTONS.length; i += 1) drawToolButton(i, state);
    drawGardener(state, time);
  }

  function drawBottomBar(state) {
    roundRect(0, BAR_Y, FIELD.width, BAR_H, 0, 'rgba(255, 248, 225, 0.97)');
    rect(0, BAR_Y, FIELD.width, 2, '#d7ccc8');
    // Seed inventory: pick a seed (click) or buy more (the + button).
    text('Seeds', 28, BAR_Y + 6, 13, PALETTE.muted);
    for (let i = 0; i < CROPS.length; i += 1) {
      const r = seedRect(i);
      const crop = CROPS[i];
      const selected = state.tool === TOOLS.SEED && state.seedSel === i;
      roundRect(r.x, r.y, r.width, r.height, 8, selected ? '#fff9c4' : '#ffffff');
      context.strokeStyle = selected ? '#f9a825' : '#e0d6c8';
      context.lineWidth = selected ? 2.5 : 1;
      context.beginPath();
      context.roundRect(r.x, r.y, r.width, r.height, 8);
      context.stroke();
      circle(r.x + 16, r.y + 15, 7, crop.fruit);
      text(crop.name, r.x + 28, r.y + 7, 13, PALETTE.text);
      plain(`have ${state.seeds[i]} · +1 for ${crop.seedCost}c`, r.x + 28, r.y + 25, 11, PALETTE.muted);
      plain(`sells ${crop.sell}c  •  ${crop.days}d`, r.x + 28, r.y + 40, 11, PALETTE.muted);
    }
    // Harvest basket + sell.
    text('Harvest basket', 712, BAR_Y + 6, 13, PALETTE.muted);
    const basketText = CROPS.map((c, i) => (state.basket[i] > 0 ? `${c.name.slice(0, 3)}×${state.basket[i]}` : null)).filter(Boolean).join('  ') || 'empty';
    roundRect(SELL_RECT.x, SELL_RECT.y, SELL_RECT.width, SELL_RECT.height, 8, '#e8f5e9');
    context.strokeStyle = '#81c784';
    context.lineWidth = 1.5;
    context.beginPath();
    context.roundRect(SELL_RECT.x, SELL_RECT.y, SELL_RECT.width, SELL_RECT.height, 8);
    context.stroke();
    text(`🧺 Sell [B]`, SELL_RECT.x + 10, SELL_RECT.y + 6, 14, '#2e7d32');
    plain(basketText, SELL_RECT.x + 10, SELL_RECT.y + 26, 11, PALETTE.muted);
    // End day.
    roundRect(DAY_RECT.x, DAY_RECT.y, DAY_RECT.width, DAY_RECT.height, 8, '#e3f2fd');
    context.strokeStyle = '#64b5f6';
    context.lineWidth = 1.5;
    context.beginPath();
    context.roundRect(DAY_RECT.x, DAY_RECT.y, DAY_RECT.width, DAY_RECT.height, 8);
    context.stroke();
    text('🌙 End day [N]', DAY_RECT.x + 10, DAY_RECT.y + 6, 14, '#1565c0');
    plain('crops grow overnight', DAY_RECT.x + 10, DAY_RECT.y + 26, 11, PALETTE.muted);
    // The season's calendar: 4 seasons x 7 days, today ringed in gold.
    text("Season calendar", 992, BAR_Y + 6, 13, PALETTE.muted);
    for (let s = 0; s < SEASONS.length; s += 1) {
      const y = BAR_Y + 26 + s * 11;
      plain(SEASONS[s].slice(0, 3), 992, y - 1, 10, s === state.season ? PALETTE.text : PALETTE.muted);
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const dayNum = s * DAYS_PER_SEASON + d + 1;
        const x = 1030 + d * 32;
        const done = dayNum < state.day;
        const today = dayNum === state.day;
        circle(x + 8, y + 5, today ? 6 : 5, done ? '#81c784' : today ? '#f9a825' : '#e0d6c8');
        if (today) {
          context.strokeStyle = '#b45309';
          context.lineWidth = 2;
          context.beginPath();
          context.arc(x + 8, y + 5, 8, 0, Math.PI * 2);
          context.stroke();
        }
      }
    }
  }

  function drawToast(state) {
    if (state.messageTime <= 0 || state.message === '') return;
    const w = Math.min(760, 40 + state.message.length * 8);
    roundRect(FIELD.width / 2 - w / 2, 58, w, 26, 13, 'rgba(62, 39, 35, 0.88)');
    text(state.message, FIELD.width / 2, 71, 14, '#fff8e1', 'center', 'middle');
  }

  function drawPanel(title, lines, prompt, best) {
    context.fillStyle = 'rgba(43, 33, 24, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const height = 150 + lines.length * 30;
    const x = (FIELD.width - 640) / 2;
    const y = (FIELD.height - height) / 2;
    roundRect(x, y, 640, height, 16, '#fff8e1');
    context.strokeStyle = '#d7ccc8';
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, 640, height, 16);
    context.stroke();
    text(title, FIELD.width / 2, y + 26, 40, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      plain(lines[index], FIELD.width / 2, y + 84 + index * 30, 17, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 44, 19, '#2e7d32', 'center');
    if (best > 0) plain(`Best score ${best}`, FIELD.width / 2, y + height - 20, 13, PALETTE.muted, 'center');
  }

  function grade(earned) {
    if (earned >= ECONOMY.goalCoins) return 'S — Master Gardener';
    if (earned >= 150) return 'A — Fine Gardener';
    if (earned >= 100) return 'B — Growing Gardener';
    if (earned >= 50) return 'C — Sprouting Gardener';
    return 'D — Keep digging';
  }

  function drawCursor(state, mouse) {
    if (!mouse) return;
    const icon = state.tool === TOOLS.HOE ? '⛏' : state.tool === TOOLS.SEED ? '🌱' : state.tool === TOOLS.CAN ? '🚿' : '🧺';
    circle(mouse.x, mouse.y - 18, 13, 'rgba(255,255,255,0.9)');
    text(icon, mouse.x, mouse.y - 30, 15, PALETTE.text, 'center');
  }

  /** Paint one frame: sky, beds, panel, bar, then the HUD or a panel. */
  function draw(state, screen, best, hover, mouse, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state, time);
    drawGround(state);
    for (let row = 0; row < BEDS.rows; row += 1) {
      for (let col = 0; col < BEDS.cols; col += 1) {
        drawPlot(state.plots[row * BEDS.cols + col], row, col, state, hover, time);
      }
    }
    drawRightPanel(state, time);
    drawBottomBar(state);
    drawHud(state, best);
    drawToast(state);
    if (screen === SCREEN_TITLE) {
      drawPanel(GAME_NAME, [GAME_TAGLINE, 'Till the beds, plant seeds, water daily, harvest ripe crops.', `Sell the harvest, buy more seeds, beat the ${ECONOMY.goalCoins}-coin goal in 28 days.`, 'Keys: 1 hoe · 2 seeds · 3 watering can · 4 harvest · N end day · B sell'], 'Press Space or click to start', best);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The garden waits for you.'], 'Press P to keep gardening', best);
    } else if (screen === SCREEN_OVER) {
      const won = state.earned >= ECONOMY.goalCoins;
      drawPanel(won ? 'A bountiful season!' : 'The season ends', [
        `Grade: ${grade(state.earned)}`,
        `Harvested ${state.harvested} crops  •  planted ${state.planted}  •  watered ${state.watered} times`,
        `Coins earned ${state.earned}  •  final coins ${state.coins}  •  score ${state.score}`,
      ], 'Press Space or click to plant a new season', best);
    } else {
      drawCursor(state, mouse);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
