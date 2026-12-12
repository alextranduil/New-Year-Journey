import { DetectedInput, GestureType } from '../types';
import {
  playChime,
  playShieldBlock,
  playPerfectParry,
  playScoreDing,
  playFreezeAlert,
  playHitFail,
  playFireworkBoom,
} from '../services/soundService';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

const spawnBurst = (
  state: any,
  x: number,
  y: number,
  color: string,
  count = 14
) => {
  if (!state.particles) state.particles = [];
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const sp = 2 + Math.random() * 6;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 1.0,
      color,
      size: 3 + Math.random() * 4,
    });
  }
};

const drawParticles = (ctx: CanvasRenderingContext2D, state: any) => {
  if (!state.particles) return;
  state.particles.forEach((p: Particle) => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.12;
    p.life -= 0.035;
    if (p.life > 0) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });
  state.particles = state.particles.filter((p: Particle) => p.life > 0);
};

const drawBanner = (
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  title: string,
  subtitle: string,
  accent = '#38bdf8'
) => {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px Cinzel, serif';
  ctx.fillStyle = accent;
  ctx.fillText(title, canvas.width / 2, 108);
  ctx.font = '14px monospace';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(subtitle, canvas.width / 2, 132);
  ctx.restore();
};

const getPointerXY = (canvas: HTMLCanvasElement, input: DetectedInput | null) => {
  if (input?.landmarks && input.landmarks.length > 0 && input.landmarks[0]?.[8]) {
    return {
      x: (1 - input.landmarks[0][8].x) * canvas.width,
      y: input.landmarks[0][8].y * canvas.height,
      hasCam: true,
    };
  }
  const ex = input?.effectiveX ?? input?.headX ?? 0;
  const ey = input?.effectiveY ?? 0.5;
  return {
    x: ((ex + 1) / 2) * canvas.width,
    y: (1 - ey) * canvas.height,
    hasCam: Boolean(input?.faceLandmarks),
  };
};

// ============================================================
// NEW LOCATION 1: BELLTOWER OF 12 CHIMES (3-Lane Rhythm Rush)
// ============================================================
export const playMidnightBellsGame = (
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  input: DetectedInput | null,
  state: any,
  onScore: (pts: number) => void,
  pts: number
) => {
  const w = canvas.width;
  const h = canvas.height;

  // Starry clock-tower background
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (!state.initialized) {
    state.initialized = true;
    state.notes = [];
    state.spawnTimer = 0;
    state.combo = 0;
    state.fever = 0;
    state.prevT1 = false;
    state.prevT2 = false;
    state.feedback = '';
    state.feedbackTimer = 0;
    state.laneFlash = [0, 0, 0];
  }

  const laneX = [w * 0.32, w * 0.5, w * 0.68];
  const hitY = h * 0.78;
  const laneLabels = ['T1 / A', 'BOOT / Space', 'T2 / D'];
  const laneColors = ['#22d3ee', '#fbbf24', '#e879f9'];

  // Clock face silhouette at top
  ctx.save();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(w / 2, 160, 75, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = 'bold 26px monospace';
  ctx.fillStyle = 'rgba(251, 191, 36, 0.65)';
  ctx.textAlign = 'center';
  ctx.fillText('23:59', w / 2, 168);
  ctx.restore();

  // Draw 3 Lanes & Hit Rings
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(laneX[i], 150);
    ctx.lineTo(laneX[i], hitY + 45);
    ctx.stroke();

    if (state.laneFlash[i] > 0) state.laneFlash[i]--;

    ctx.save();
    ctx.strokeStyle = laneColors[i];
    ctx.lineWidth = state.laneFlash[i] > 0 ? 6 : 3;
    ctx.fillStyle = state.laneFlash[i] > 0 ? laneColors[i] : 'rgba(15, 23, 42, 0.8)';
    ctx.globalAlpha = state.laneFlash[i] > 0 ? 0.55 : 1;
    ctx.beginPath();
    ctx.arc(laneX[i], hitY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = laneColors[i];
    ctx.textAlign = 'center';
    ctx.fillText(laneLabels[i], laneX[i], hitY + 56);
  }

  // Spawn rhythmic bells
  state.spawnTimer++;
  if (state.spawnTimer >= 26) {
    state.spawnTimer = 0;
    const lane = Math.floor(Math.random() * 3);
    state.notes.push({
      lane,
      y: 140,
      speed: 5.2 + Math.min(3, state.combo * 0.1),
      active: true,
    });
  }

  // Detect Star Fever from Webcam hand movement
  if (input?.landmarks && input.landmarks.length > 0) {
    const hx = input.landmarks[0][8].x;
    if (state.lastHandX !== undefined && Math.abs(hx - state.lastHandX) > 0.03) {
      state.fever = Math.min(100, state.fever + 6);
    }
    state.lastHandX = hx;
  }
  state.fever = Math.max(0, state.fever - 0.18);
  const feverActive = state.fever > 65;

  // Read rising-edge triggers for all 3 lanes (ESP32 Relic + Keyboard A/Space/D)
  const relic = input?.relic;
  const t1Now = Boolean(relic?.touch1);
  const t2Now = Boolean(relic?.touch2);
  const triggers = [
    t1Now && !state.prevT1,
    Boolean(relic?.bootTap),
    t2Now && !state.prevT2,
  ];
  state.prevT1 = t1Now;
  state.prevT2 = t2Now;

  // Also allow webcam open-palm slap near a lane ring
  if (input?.landmarks && input.landmarks.length > 0 && input.gestures[0] === GestureType.OPEN_PALM) {
    const px = (1 - input.landmarks[0][8].x) * w;
    const py = input.landmarks[0][8].y * h;
    if (Math.abs(py - hitY) < 75) {
      for (let i = 0; i < 3; i++) {
        if (Math.abs(px - laneX[i]) < 60 && state.laneFlash[i] === 0) {
          triggers[i] = true;
        }
      }
    }
  }

  // Process lane hits
  for (let i = 0; i < 3; i++) {
    if (!triggers[i]) continue;
    state.laneFlash[i] = 10;

    let best: any = null;
    let bestDist = 999;
    state.notes.forEach((n: any) => {
      if (n.active && n.lane === i) {
        const d = Math.abs(n.y - hitY);
        if (d < bestDist) {
          bestDist = d;
          best = n;
        }
      }
    });

    if (best && bestDist < 72) {
      best.active = false;
      state.combo++;
      const isPerfect = bestDist < 32;
      const mult = (isPerfect ? 2 : 1) * (feverActive ? 2 : 1);
      onScore(pts * mult);
      playChime(i);
      spawnBurst(state, laneX[i], hitY, laneColors[i], isPerfect ? 18 : 10);
      state.feedback = isPerfect ? `✨ PERFECT! +${pts * mult}` : `🔔 GOOD! +${pts * mult}`;
      state.feedbackTimer = 28;
    } else {
      state.combo = 0;
      playHitFail();
      state.feedback = 'MISS';
      state.feedbackTimer = 18;
    }
  }

  // Update & draw falling notes
  state.notes.forEach((n: any) => {
    if (!n.active) return;
    n.y += n.speed;
    ctx.font = '38px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(n.lane === 1 ? '🔔' : n.lane === 0 ? '❄️' : '⭐', laneX[n.lane], n.y + 12);
    if (n.y > hitY + 75) {
      n.active = false;
      state.combo = 0;
    }
  });
  state.notes = state.notes.filter((n: any) => n.active);

  drawParticles(ctx, state);

  // HUD Overlay
  drawBanner(
    ctx,
    canvas,
    feverActive ? '🌟 STAR FEVER (2x POINTS!) 🌟' : '🔔 BELLTOWER OF 12 CHIMES',
    `Combo: ${state.combo}x  ·  Tap ESP32 Touch1 / BOOT / Touch2 (or A / Space / D)`,
    feverActive ? '#facc15' : '#38bdf8'
  );

  if (state.feedbackTimer > 0) {
    state.feedbackTimer--;
    ctx.font = 'bold 30px Cinzel, serif';
    ctx.fillStyle = state.feedback.includes('PERFECT') ? '#fde047' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(state.feedback, w / 2, hitY - 75);
  }
};

// ============================================================
// NEW LOCATION 2: KRAMPUS'S BLIZZARD BRIDGE (Shield & Parry)
// ============================================================
export const playShieldBridgeGame = (
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  input: DetectedInput | null,
  state: any,
  onScore: (pts: number) => void,
  pts: number
) => {
  const w = canvas.width;
  const h = canvas.height;

  // Icy canyon backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0c4a6e');
  grad.addColorStop(0.6, '#1e293b');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Bridge planks
  ctx.fillStyle = '#451a03';
  ctx.fillRect(w * 0.12, h - 75, w * 0.76, 75);
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 3;
  ctx.strokeRect(w * 0.12, h - 75, w * 0.76, 75);

  if (!state.initialized) {
    state.initialized = true;
    state.projectiles = [];
    state.parried = [];
    state.spawnTimer = 0;
    state.parryWindow = 0;
    state.streak = 0;
    state.bannerMsg = '';
    state.bannerTimer = 0;
    state.shieldX = w / 2;
  }

  // Imp spawners along top
  const impPositions = [w * 0.25, w * 0.5, w * 0.75];
  ctx.font = '48px Arial';
  ctx.textAlign = 'center';
  impPositions.forEach((ix) => ctx.fillText('😈', ix, 175));

  // Spawn snowballs & heavy icicles
  state.spawnTimer++;
  if (state.spawnTimer >= 36) {
    state.spawnTimer = 0;
    const fromX = impPositions[Math.floor(Math.random() * impPositions.length)];
    const targetX = w * 0.2 + Math.random() * (w * 0.6);
    const isHeavy = Math.random() < 0.35;
    state.projectiles.push({
      x: fromX,
      y: 185,
      vx: (targetX - fromX) / 68,
      vy: isHeavy ? 5.6 : 4.5,
      heavy: isHeavy,
      active: true,
    });
  }

  // Shield position follows webcam hand / head smoothly
  const ptr = getPointerXY(canvas, input);
  state.shieldX += (Math.max(w * 0.15, Math.min(w * 0.85, ptr.x)) - state.shieldX) * 0.35;
  const shieldY = h - 135;

  const relic = input?.relic;
  const heavyShield = Boolean(relic?.touch1 || relic?.boot || input?.gestures[0] === GestureType.CLOSED_FIST);
  if (relic?.bootTap || input?.gestures[0] === GestureType.OPEN_PALM) {
    state.parryWindow = 14; // ~230ms crisp parry window on BOOT tap!
  }
  if (state.parryWindow > 0) state.parryWindow--;

  const shieldRadius = heavyShield ? 85 : 58;
  const isParrying = state.parryWindow > 0;

  // Draw Frost Shield
  ctx.save();
  ctx.strokeStyle = isParrying ? '#facc15' : heavyShield ? '#38bdf8' : '#94a3b8';
  ctx.lineWidth = isParrying ? 7 : heavyShield ? 5 : 3;
  ctx.fillStyle = isParrying
    ? 'rgba(250, 204, 21, 0.32)'
    : heavyShield
    ? 'rgba(56, 189, 248, 0.28)'
    : 'rgba(148, 163, 184, 0.18)';
  ctx.beginPath();
  ctx.arc(state.shieldX, shieldY, shieldRadius, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.font = '34px Arial';
  ctx.fillText('🛡️', state.shieldX, shieldY - 10);
  ctx.restore();

  // Update incoming projectiles
  state.projectiles.forEach((p: any) => {
    if (!p.active) return;
    p.x += p.vx;
    p.y += p.vy;

    ctx.font = p.heavy ? '44px Arial' : '34px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(p.heavy ? '🧊' : '❄️', p.x, p.y);

    const dist = Math.hypot(p.x - state.shieldX, p.y - (shieldY - 15));
    if (dist < shieldRadius + 16 && p.y < shieldY + 25) {
      p.active = false;
      if (isParrying) {
        state.streak++;
        onScore(pts * 3);
        playPerfectParry();
        spawnBurst(state, p.x, p.y, '#facc15', 22);
        state.parried.push({ x: p.x, y: p.y, vy: -14, active: true });
        state.bannerMsg = `⚡ PERFECT PARRY! +${pts * 3}`;
        state.bannerTimer = 32;
      } else if (!p.heavy || heavyShield) {
        state.streak++;
        onScore(pts);
        playShieldBlock();
        spawnBurst(state, p.x, p.y, '#38bdf8', 12);
        state.bannerMsg = `🛡️ BLOCKED! +${pts}`;
        state.bannerTimer = 20;
      } else {
        state.streak = 0;
        playHitFail();
        spawnBurst(state, p.x, p.y, '#f87171', 14);
        state.bannerMsg = '💥 Heavy Icicle! Hold Touch1/BOOT to Fortify!';
        state.bannerTimer = 28;
      }
    } else if (p.y > h - 55) {
      p.active = false;
      state.streak = 0;
      playHitFail();
    }
  });
  state.projectiles = state.projectiles.filter((p: any) => p.active);

  // Reflected parry snowballs flying back up!
  state.parried.forEach((r: any) => {
    r.y += r.vy;
    ctx.font = '32px Arial';
    ctx.fillText('☄️', r.x, r.y);
    if (r.y < 150) {
      r.active = false;
      spawnBurst(state, r.x, 165, '#fb923c', 16);
    }
  });
  state.parried = state.parried.filter((r: any) => r.active);

  drawParticles(ctx, state);

  drawBanner(
    ctx,
    canvas,
    "🛡️ KRAMPUS'S BLIZZARD BRIDGE",
    `Streak: ${state.streak} · Move Shield w/ Hand · Hold T1/Shift for Heavy · Tap BOOT/Space to PARRY!`,
    '#38bdf8'
  );

  if (state.bannerTimer > 0) {
    state.bannerTimer--;
    ctx.font = 'bold 28px Cinzel, serif';
    ctx.fillStyle = state.bannerMsg.includes('PARRY') ? '#fde047' : '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(state.bannerMsg, w / 2, h * 0.45);
  }
};

// ============================================================
// NEW LOCATION 3: FROZEN MIRROR HALL (Ice Queen's Freeze Dance)
// ============================================================
export const playIceStatuesGame = (
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  input: DetectedInput | null,
  state: any,
  onScore: (pts: number) => void,
  pts: number
) => {
  const w = canvas.width;
  const h = canvas.height;

  if (!state.initialized) {
    state.initialized = true;
    state.mode = 'GREEN'; // GREEN -> WARN -> RED
    state.phaseTicks = 210; // ~3.5s
    state.charge = 0;
    state.freezeSurvivedTicks = 0;
    state.prevLM = null;
    state.visualMotion = 0;
    state.bannerMsg = '💃 DANCE & MOVE FAST!';
  }

  state.phaseTicks--;
  if (state.phaseTicks <= 0) {
    if (state.mode === 'GREEN') {
      state.mode = 'WARN';
      state.phaseTicks = 55; // ~0.9s warning!
      state.bannerMsg = '⚠️ ICE QUEEN TURNING...';
      playFreezeAlert();
    } else if (state.mode === 'WARN') {
      state.mode = 'RED';
      state.phaseTicks = 175; // ~2.9s freeze hold
      state.freezeSurvivedTicks = 0;
      state.bannerMsg = '🧊 FREEZE LIKE A STATUE!';
    } else {
      // Survived freeze -> big reward!
      if (state.freezeSurvivedTicks > 120) {
        onScore(pts * 3);
        playPerfectParry();
        spawnBurst(state, w / 2, h / 2, '#67e8f9', 26);
      }
      state.mode = 'GREEN';
      state.phaseTicks = 210;
      state.bannerMsg = '💃 GREEN LIGHT — DANCE!';
      playChime(2);
    }
  }

  // Background tint by phase
  const bg =
    state.mode === 'RED' ? '#450a0a' : state.mode === 'WARN' ? '#451a03' : '#064e3b';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Measure real movement energy from Webcam landmarks + ESP32 1D motion + BOOT mash
  let camDelta = 0;
  if (input?.landmarks && input.landmarks.length > 0 && input.landmarks[0]?.[8]) {
    const p = input.landmarks[0][8];
    if (state.prevLM) {
      camDelta = Math.hypot(p.x - state.prevLM.x, p.y - state.prevLM.y) * 14;
    }
    state.prevLM = { x: p.x, y: p.y };
  } else if (input?.faceLandmarks?.[1]) {
    const n = input.faceLandmarks[1];
    if (state.prevLM) {
      camDelta = Math.hypot(n.x - state.prevLM.x, n.y - state.prevLM.y) * 16;
    }
    state.prevLM = { x: n.x, y: n.y };
  }

  const wifi1D = input?.wifi?.connected && !input.wifi.rejectedObject ? input.wifi.movementScore : 0;
  const relicTap = input?.relic?.bootTap ? 0.9 : 0;
  const rawMove = Math.min(1, Math.max(camDelta, wifi1D, relicTap));
  state.visualMotion = 0.45 * rawMove + 0.55 * state.visualMotion;

  // Ice Queen visual
  ctx.textAlign = 'center';
  ctx.font = '96px Arial';
  ctx.fillText(state.mode === 'RED' ? '👁️👸👁️' : state.mode === 'WARN' ? '👀👸' : '🎶👸🎶', w / 2, h * 0.36);

  // Live Motion Meter Ring
  const meterR = 70 + state.visualMotion * 60;
  ctx.strokeStyle = state.mode === 'RED' ? '#f87171' : '#34d399';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.64, meterR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = 'bold 24px monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`MOTION: ${Math.round(state.visualMotion * 100)}%`, w / 2, h * 0.65);

  if (state.mode === 'GREEN') {
    if (state.visualMotion > 0.25) {
      state.charge += state.visualMotion * 4.2;
      if (state.charge >= 32) {
        state.charge = 0;
        onScore(pts);
        playScoreDing();
        spawnBurst(state, w / 2, h * 0.64, '#34d399', 12);
      }
    }
  } else if (state.mode === 'RED') {
    if (state.visualMotion > 0.34) {
      // Caught moving during RED LIGHT!
      state.freezeSurvivedTicks = Math.max(0, state.freezeSurvivedTicks - 25);
      if (state.phaseTicks % 18 === 0) {
        playHitFail();
        spawnBurst(state, w / 2, h * 0.64, '#ef4444', 10);
      }
      ctx.font = 'bold 34px Cinzel, serif';
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('❄️ CAUGHT MOVING! HOLD STILL! ❄️', w / 2, h * 0.85);
    } else {
      state.freezeSurvivedTicks++;
      ctx.font = 'bold 22px monospace';
      ctx.fillStyle = '#a7f3d0';
      ctx.fillText('✅ PERFECT STATUE...', w / 2, h * 0.85);
    }
  }

  drawParticles(ctx, state);
  drawBanner(
    ctx,
    canvas,
    state.bannerMsg,
    'Move / Tap BOOT on GREEN · Freeze 100% STILL on RED for +3x Statue Bonus!',
    state.mode === 'RED' ? '#f87171' : state.mode === 'WARN' ? '#fbbf24' : '#34d399'
  );
};

// ============================================================
// NEW LOCATION 4: HEARTH OF NORTHERN LIGHTS (2-Player Co-op Forge)
// ============================================================
export const playAuroraForgeGame = (
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  input: DetectedInput | null,
  state: any,
  onScore: (pts: number) => void,
  pts: number
) => {
  const w = canvas.width;
  const h = canvas.height;

  // Aurora night backdrop
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#042f2e');
  grad.addColorStop(0.5, '#1e1b4b');
  grad.addColorStop(1, '#31102f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (!state.initialized) {
    state.initialized = true;
    state.shards = [];
    state.spawnTimer = 0;
    state.heat = 50; // Sweet spot: 45..80
    state.heldShard = false;
    state.cauldronReady = 0;
    state.msg = '';
    state.msgTimer = 0;
  }

  // Player 2 (ESP32 Relic BOOT / Touch1) stokes Aurora Forge heat
  const relic = input?.relic;
  const stoking = Boolean(relic?.boot || relic?.touch1);
  state.heat = Math.max(0, Math.min(100, state.heat + (stoking ? 1.45 : -0.65)));
  const inSweetSpot = state.heat >= 45 && state.heat <= 82;

  // Draw Heat Meter (Right side)
  const barX = w - 75;
  const barY = h * 0.28;
  const barH = h * 0.45;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(barX, barY, 32, barH);
  // Green Sweet Spot zone
  ctx.fillStyle = 'rgba(16, 185, 129, 0.35)';
  ctx.fillRect(barX, barY + barH * 0.18, 32, barH * 0.37);
  // Current Heat Level
  const fillH = (state.heat / 100) * barH;
  ctx.fillStyle = inSweetSpot ? '#34d399' : state.heat > 82 ? '#ef4444' : '#38bdf8';
  ctx.fillRect(barX + 4, barY + barH - fillH, 24, fillH);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.strokeRect(barX, barY, 32, barH);
  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.fillText('HEAT', barX + 16, barY - 8);

  // Draw Magic Cauldron at bottom center
  const cx = w / 2;
  const cy = h - 125;
  ctx.save();
  ctx.fillStyle = inSweetSpot ? 'rgba(52, 211, 153, 0.35)' : 'rgba(56, 189, 248, 0.18)';
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '74px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(state.cauldronReady > 0 ? '✨🫕✨' : '🫕', cx, cy + 22);
  ctx.restore();

  // Spawn Starlight Shards for Player 1 (Webcam)
  state.spawnTimer++;
  if (state.spawnTimer >= 42) {
    state.spawnTimer = 0;
    state.shards.push({
      x: w * 0.18 + Math.random() * (w * 0.64),
      y: 130,
      vy: 2.6 + Math.random() * 1.5,
      active: true,
    });
  }

  // Player 1 Pointer (Webcam hand/head)
  const ptr = getPointerXY(canvas, input);
  ctx.font = '38px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(state.heldShard ? '🌟' : '🪄', ptr.x, ptr.y);

  state.shards.forEach((s: any) => {
    if (!s.active) return;
    s.y += s.vy;
    ctx.font = '34px Arial';
    ctx.fillText('💎', s.x, s.y);

    if (!state.heldShard && Math.hypot(ptr.x - s.x, ptr.y - s.y) < 58) {
      s.active = false;
      state.heldShard = true;
      playChime(0);
    }
    if (s.y > h) s.active = false;
  });
  state.shards = state.shards.filter((s: any) => s.active);

  // P1 drops shard into Cauldron
  if (state.heldShard && Math.hypot(ptr.x - cx, ptr.y - cy) < 95) {
    state.heldShard = false;
    state.cauldronReady = 90; // 1.5s window for P2 to tap BOOT & Forge!
    playScoreDing();
    spawnBurst(state, cx, cy, '#38bdf8', 14);
    state.msg = '🔥 P2: TAP ESP32 BOOT NOW TO FORGE!';
    state.msgTimer = 50;
  }

  if (state.cauldronReady > 0) {
    state.cauldronReady--;
    if (relic?.bootTap || relic?.touch2) {
      state.cauldronReady = 0;
      const bonus = inSweetSpot ? pts * 4 : pts * 2;
      onScore(bonus);
      playPerfectParry();
      spawnBurst(state, cx, cy - 20, '#facc15', 26);
      state.msg = inSweetSpot ? `🎁 MASTERWORK GIFT FORGED! +${bonus}` : `🎁 GIFT FORGED! +${bonus}`;
      state.msgTimer = 40;
    }
  }

  drawParticles(ctx, state);
  drawBanner(
    ctx,
    canvas,
    '🔥 HEARTH OF THE NORTHERN LIGHTS (CO-OP)',
    'P1 (Webcam): Catch 💎 & drop in 🫕  ·  P2 (ESP32): Hold T1/BOOT for Green Heat & Tap BOOT to Forge!',
    '#34d399'
  );

  if (state.msgTimer > 0) {
    state.msgTimer--;
    ctx.font = 'bold 26px Cinzel, serif';
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'center';
    ctx.fillText(state.msg, w / 2, h * 0.48);
  }
};

// ============================================================
// NEW LOCATION 5: BOSS FINALE — FROST DRAGON OF THE OLD YEAR
// ============================================================
export const playFrostDragonGame = (
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  input: DetectedInput | null,
  state: any,
  onScore: (pts: number) => void,
  pts: number
) => {
  const w = canvas.width;
  const h = canvas.height;

  // Dramatic midnight castle storm backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#020617');
  grad.addColorStop(0.55, '#1e1b4b');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (!state.initialized) {
    state.initialized = true;
    state.bossHp = 100;
    state.dragonX = w / 2;
    state.dragonDir = 3.2;
    state.icicles = [];
    state.spawnTimer = 0;
    state.charge = 0;
    state.defeatedTimer = 0;
    state.banner = '';
    state.bannerTimer = 0;
  }

  const phase = state.bossHp > 65 ? 1 : state.bossHp > 35 ? 2 : state.bossHp > 0 ? 3 : 4;

  // Boss HP Bar
  const hpW = Math.min(460, w * 0.6);
  const hpX = (w - hpW) / 2;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(hpX, 146, hpW, 18);
  ctx.fillStyle = phase === 1 ? '#38bdf8' : phase === 2 ? '#a855f7' : '#f43f5e';
  ctx.fillRect(hpX, 146, hpW * Math.max(0, state.bossHp / 100), 18);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.strokeRect(hpX, 146, hpW, 18);

  // Move Frost Dragon
  if (phase < 4) {
    state.dragonX += state.dragonDir * (phase === 3 ? 1.55 : 1);
    if (state.dragonX < w * 0.22 || state.dragonX > w * 0.78) state.dragonDir *= -1;
    ctx.font = '104px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('🐉', state.dragonX, 265);
    if (phase === 3) {
      ctx.font = '44px Arial';
      ctx.fillText('👑', state.dragonX, 192);
    }
  }

  const ptr = getPointerXY(canvas, input);
  const relic = input?.relic;

  // PHASE 1: Defend & Reflect Icicles
  if (phase === 1) {
    state.spawnTimer++;
    if (state.spawnTimer >= 34) {
      state.spawnTimer = 0;
      state.icicles.push({ x: state.dragonX, y: 270, vy: 5.5, active: true });
    }
    const shieldY = h - 130;
    ctx.strokeStyle = relic?.boot || relic?.touch1 ? '#facc15' : '#38bdf8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(ptr.x, shieldY, 64, Math.PI, 0);
    ctx.stroke();

    state.icicles.forEach((ic: any) => {
      if (!ic.active) return;
      ic.y += ic.vy;
      ctx.font = '38px Arial';
      ctx.fillText('🧊', ic.x, ic.y);
      if (Math.hypot(ic.x - ptr.x, ic.y - shieldY) < 75) {
        ic.active = false;
        const dmg = relic?.boot || relic?.bootTap ? 9 : 5;
        state.bossHp = Math.max(0, state.bossHp - dmg);
        onScore(pts);
        playShieldBlock();
        spawnBurst(state, ic.x, ic.y, '#38bdf8', 14);
      } else if (ic.y > h) {
        ic.active = false;
      }
    });
    state.icicles = state.icicles.filter((ic: any) => ic.active);
    drawBanner(ctx, canvas, '🐉 PHASE 1: REFLECT THE DRAGON ICE!', 'Block icicles with Hand · Hold/Tap ESP32 BOOT for 2x Reflect Damage!', '#38bdf8');
  }
  // PHASE 2: Charge the Crystal of Midnight
  else if (phase === 2) {
    if (relic?.bootTap || relic?.touch1 || relic?.touch2 || input?.motionEnergy > 0.35) {
      state.charge += relic?.bootTap ? 16 : 2.2;
    }
    const r = 35 + (state.charge / 100) * 65;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.65, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 26px monospace';
    ctx.fillStyle = '#fff';
    ctx.fillText(`⚡ CRYSTAL ${Math.min(100, Math.round(state.charge))}%`, w / 2, h * 0.66);

    if (state.charge >= 100) {
      state.charge = 0;
      state.bossHp = 34; // Shatter armor into Phase 3!
      onScore(pts * 4);
      playPerfectParry();
      spawnBurst(state, state.dragonX, 240, '#facc15', 30);
    }
    drawBanner(ctx, canvas, '⚡ PHASE 2: CHARGE THE CRYSTAL OF MIDNIGHT!', 'Mash ESP32 BOOT (Space) & Wave Hands to Crack the Dragon Armor!', '#facc15');
  }
  // PHASE 3: Shatter the Ice Crown!
  else if (phase === 3) {
    ctx.strokeStyle = relic?.boot ? '#ef4444' : '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ptr.x, ptr.y, 28, 0, Math.PI * 2);
    ctx.stroke();

    const crownDist = Math.hypot(ptr.x - state.dragonX, ptr.y - 205);
    if ((relic?.bootTap || input?.gestures[0] === GestureType.POINTING) && crownDist < 90) {
      const dmg = relic?.bootDouble ? 18 : 10;
      state.bossHp = Math.max(0, state.bossHp - dmg);
      onScore(pts * 2);
      playFireworkBoom();
      spawnBurst(state, state.dragonX, 205, '#fb7185', 22);
    }
    drawBanner(ctx, canvas, '👑 PHASE 3: SHATTER THE ICE CROWN!', 'Aim at the Crown 👑 with Hand & Smash ESP32 BOOT (Double-Tap = Super Strike!)', '#fb7185');
  }
  // PHASE 4: VICTORY FIREWORKS!
  else {
    state.defeatedTimer++;
    if (state.defeatedTimer % 18 === 0 || relic?.bootTap) {
      const fx = w * 0.18 + Math.random() * (w * 0.64);
      const fy = h * 0.22 + Math.random() * (h * 0.45);
      const cols = ['#facc15', '#38bdf8', '#f472b6', '#4ade80'];
      spawnBurst(state, fx, fy, cols[Math.floor(Math.random() * cols.length)], 26);
      playFireworkBoom();
      onScore(pts);
    }
    drawBanner(ctx, canvas, '🎆 FROST DRAGON DEFEATED! HAPPY NEW YEAR! 🎆', 'Tap ESP32 BOOT to launch bonus celebration fireworks!', '#fde047');
  }

  drawParticles(ctx, state);
};
