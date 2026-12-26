import React, { useEffect, useRef } from 'react';
import {
  CountryTradition,
  DetectedInput,
  GestureType,
  InputHardwareMode,
  LanguageCode,
  PlayMode,
  TraditionItem,
} from '../../types';
import { CANVAS_TRADITION_THEMES, CanvasTraditionTheme } from './traditionConfigs';
import { UI_STRINGS } from '../../utils/i18n';
import {
  playChime,
  playFireworkBoom,
  playFreezeAlert,
  playHitFail,
  playPerfectParry,
  playScoreDing,
} from '../../services/soundService';

const PIP_EXPANDED_KEY = 'nyj_pip_expanded_v1';

interface CanvasTraditionEngineProps {
  country: CountryTradition;
  tradition: TraditionItem;
  playMode: PlayMode;
  hardwareMode: InputHardwareMode;
  arBgEnabled: boolean;
  lang: LanguageCode;
  isPaused: boolean;
  detectedInputRef: React.MutableRefObject<DetectedInput | null>;
  videoElement: HTMLVideoElement | null;
  onScore: (points: number) => void;
  onProgress: (done: number, goal: number) => void;
  onGoalComplete: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

// MediaPipe Pose connections for full-body skeleton scan overlay
const POSE_EDGES: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28],
];

const CanvasTraditionEngine: React.FC<CanvasTraditionEngineProps> = ({
  tradition,
  playMode,
  hardwareMode,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  videoElement,
  onScore,
  onProgress,
  onGoalComplete,
}) => {
  const t = UI_STRINGS[lang];
  const isRu = lang === 'ru';
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<any>({});
  const pipExpandedRef = useRef<boolean>(localStorage.getItem(PIP_EXPANDED_KEY) === '1');
  const pipRectRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const completedSentRef = useRef<boolean>(false);

  const cfg: CanvasTraditionTheme =
    CANVAS_TRADITION_THEMES[tradition.id] || CANVAS_TRADITION_THEMES.spain_twelve_grapes;

  const isScoredMode = playMode !== 'collaborative';

  useEffect(() => {
    completedSentRef.current = false;
    stateRef.current = {
      frame: 0,
      doneCount: 0,
      goal: cfg.targetGoal,
      particles: [] as Particle[],
      items: [] as any[],
      // Spain 12 grapes clock state
      clockPhase: 'WARNING', // WARNING (4 chimes) -> CHIMES (12 strokes) -> DONE
      warningCount: 0,
      chimeIndex: 0,
      chimeTimer: 0,
      grapeEatenThisChime: false,
      wasMouthOpen: false,
      feedbackText: '',
      feedbackColor: '#fde047',
      feedbackTimer: 0,
      // Jump & Pose auto-height baseline
      baselineHipY: null as number | null,
      baselineShoulderY: null as number | null,
      jumpCooldown: 0,
      waveX: 1.15,
      countdownVal: 3.0,
      poseIndex: 0,
      poseHold: 0,
      // Bali Freeze state
      baliPhase: 'DANCE',
      baliTimer: 0,
      baliEnergy: 0,
      prevBodyPos: null as { x: number; y: number } | null,
      // Rhythm gong state
      ringProgress: 0,
      ringHitThisBeat: false,
      // Slot / crescent state
      slots: [] as { x: number; y: number; emoji: string; label: string; lit: boolean }[],
      playerX: 0.5,
      hitCooldown: 0,
      esp32FallbackCooldown: 0,
      relicPulseCooldown: 0,
      shieldFrames: 0,
    };
    onProgress(0, cfg.targetGoal);
  }, [tradition.id]);

  // Keyboard Space fail-safe action
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        stateRef.current.manualTrigger = true;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const spawnBurst = (x: number, y: number, color: string, count = 14) => {
    const list: Particle[] = stateRef.current.particles;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const sp = 2 + Math.random() * 6;
      list.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 1,
        color,
        size: 3 + Math.random() * 4,
      });
    }
  };

  const awardAction = (pts: number, msg: string, color = '#4ade80', x?: number, y?: number) => {
    const st = stateRef.current;
    st.doneCount += 1;
    st.feedbackText = msg;
    st.feedbackColor = color;
    st.feedbackTimer = 45;
    if (x !== undefined && y !== undefined) spawnBurst(x, y, color, 16);
    if (isScoredMode) onScore(pts);
    onProgress(st.doneCount, st.goal);

    if (st.doneCount >= st.goal && !completedSentRef.current) {
      completedSentRef.current = true;
      playFireworkBoom();
      setTimeout(() => onGoalComplete(), 650);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const getCoverTransform = (w: number, h: number, video: HTMLVideoElement | null) => {
      if (arBgEnabled && video && video.videoWidth > 0 && video.videoHeight > 0) {
        const scale = Math.max(w / video.videoWidth, h / video.videoHeight);
        const drawW = video.videoWidth * scale;
        const drawH = video.videoHeight * scale;
        const offsetX = (w - drawW) / 2;
        const offsetY = (h - drawH) / 2;
        return { drawW, drawH, offsetX, offsetY, hasLiveCam: true };
      }
      return { drawW: w, drawH: h, offsetX: 0, offsetY: 0, hasLiveCam: false };
    };

    const mapCamPt = (
      nx: number,
      ny: number,
      tr: { drawW: number; drawH: number; offsetX: number; offsetY: number }
    ) => ({
      x: tr.offsetX + (1 - nx) * tr.drawW,
      y: tr.offsetY + ny * tr.drawH,
    });

    const getHandsScreen = (
      tr: { drawW: number; drawH: number; offsetX: number; offsetY: number },
      input: DetectedInput | null
    ) => {
      const pts: { x: number; y: number; gesture: GestureType }[] = [];
      if (input?.landmarks && input.landmarks.length > 0) {
        input.landmarks.forEach((hand: any[], idx: number) => {
          const tip = hand[8] || hand[9] || hand[0];
          if (tip) {
            const pt = mapCamPt(tip.x, tip.y, tr);
            pts.push({
              x: pt.x,
              y: pt.y,
              gesture: input.gestures?.[idx] || GestureType.NONE,
            });
          }
        });
      }
      // Also include pose wrists if hand landmarks aren't visible at room distance!
      if (pts.length === 0 && input?.poses && input.poses.length > 0) {
        input.poses.forEach((pose: any[]) => {
          for (const wristIdx of [15, 16]) {
            const p = pose[wristIdx];
            if (p && (p.visibility ?? 1) > 0.45) {
              const pt = mapCamPt(p.x, p.y, tr);
              pts.push({ x: pt.x, y: pt.y, gesture: GestureType.OPEN_PALM });
            }
          }
        });
      }
      return pts;
    };

    const getActionTrigger = (input: DetectedInput | null, hands: { gesture: GestureType }[]) => {
      const st = stateRef.current;
      let fired = false;
      if (st.manualTrigger) {
        st.manualTrigger = false;
        fired = true;
      }
      if (hardwareMode === 'camera_esp32' && input?.relic?.bootTap) {
        fired = true;
      }
      // Camera-only gesture triggers (also always work as backup!)
      const hasFist = hands.some((h) => h.gesture === GestureType.CLOSED_FIST || h.gesture === GestureType.OK_SIGN);
      if (hasFist && st.esp32FallbackCooldown <= 0) {
        st.esp32FallbackCooldown = 18;
        fired = true;
      }
      if (st.esp32FallbackCooldown > 0) st.esp32FallbackCooldown--;
      return fired;
    };

    const checkPoseMatch = (pose: any[], check: string): number => {
      if (!pose || pose.length < 25) return 0;
      const ls = pose[11], rs = pose[12], lw = pose[15], rw = pose[16], lh = pose[23], rh = pose[24], nose = pose[0];
      if (!ls || !rs || !lw || !rw || !lh || !rh) return 0;
      const shoulderY = (ls.y + rs.y) / 2;
      const hipY = (lh.y + rh.y) / 2;
      const torsoH = Math.max(0.08, Math.abs(hipY - shoulderY));
      const shoulderW = Math.max(0.06, Math.abs(ls.x - rs.x));

      if (check === 'arms_up') {
        const lUp = lw.y < shoulderY - torsoH * 0.2;
        const rUp = rw.y < shoulderY - torsoH * 0.2;
        return (lUp ? 0.5 : 0) + (rUp ? 0.5 : 0);
      }
      if (check === 'wide_t') {
        const span = Math.abs(lw.x - rw.x);
        const level = Math.abs(lw.y - shoulderY) < torsoH * 0.65 && Math.abs(rw.y - shoulderY) < torsoH * 0.65;
        return span > shoulderW * 2.1 && level ? 1 : span > shoulderW * 1.6 ? 0.55 : 0.15;
      }
      if (check === 'left_up') {
        return lw.y < shoulderY - torsoH * 0.15 || rw.y < shoulderY - torsoH * 0.15 ? 1 : 0.2;
      }
      if (check === 'right_up') {
        return rw.y < shoulderY - torsoH * 0.15 || lw.y < shoulderY - torsoH * 0.15 ? 1 : 0.2;
      }
      if (check === 'squat') {
        const kneeY = ((pose[25]?.y ?? hipY + torsoH) + (pose[26]?.y ?? hipY + torsoH)) / 2;
        const hipToKnee = Math.abs(kneeY - hipY);
        return hipToKnee < torsoH * 0.65 ? 1 : 0.25;
      }
      if (check === 'bow') {
        return nose && nose.y > shoulderY - torsoH * 0.15 ? 1 : 0.2;
      }
      return 0;
    };

    const drawPipCamera = (
      ctx2d: CanvasRenderingContext2D,
      w: number,
      h: number,
      video: HTMLVideoElement | null,
      input: DetectedInput | null
    ) => {
      if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
        pipRectRef.current = null;
        return;
      }
      const srcW = video.videoWidth;
      const srcH = video.videoHeight;
      const expanded = pipExpandedRef.current;

      const pad = 8;
      const rightMarginW = Math.max(120, Math.floor(w * 0.15) - pad * 2);
      const maxW = expanded ? Math.min(520, Math.round(w * 0.36)) : rightMarginW;
      const maxH = expanded ? Math.min(380, Math.round(h * 0.44)) : Math.min(260, Math.round(h * 0.36));

      const scale = Math.min(maxW / srcW, maxH / srcH);
      const camW = Math.max(1, Math.round(srcW * scale));
      const camH = Math.max(1, Math.round(srcH * scale));

      const x = w - camW - pad;
      const y = pad + 66;
      pipRectRef.current = { x, y, w: camW, h: camH };

      ctx2d.save();
      ctx2d.beginPath();
      ctx2d.rect(x, y, camW, camH);
      ctx2d.clip();

      // Mirrored live video
      ctx2d.save();
      ctx2d.translate(x + camW, y);
      ctx2d.scale(-1, 1);
      ctx2d.drawImage(video, 0, 0, srcW, srcH, 0, 0, camW, camH);
      ctx2d.restore();

      // Animated Cyber/Magic Scanner Laser Line across camera feed
      const scanY = y + ((performance.now() * 0.09) % camH);
      const laserGrad = ctx2d.createLinearGradient(x, scanY - 8, x, scanY + 8);
      laserGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      laserGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.75)');
      laserGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx2d.fillStyle = laserGrad;
      ctx2d.fillRect(x, scanY - 8, camW, 16);

      // Draw Full-Body Skeleton Overlay on PIP feed (up to 2 bodies!)
      if (input?.poses && input.poses.length > 0) {
        const colors = ['#22d3ee', '#fbbf24'];
        input.poses.forEach((pose: any[], pIdx: number) => {
          ctx2d.strokeStyle = colors[pIdx % colors.length];
          ctx2d.lineWidth = 2;
          for (const [a, b] of POSE_EDGES) {
            const pa = pose[a];
            const pb = pose[b];
            if (pa && pb && (pa.visibility ?? 1) > 0.35 && (pb.visibility ?? 1) > 0.35) {
              ctx2d.beginPath();
              ctx2d.moveTo(x + (1 - pa.x) * camW, y + pa.y * camH);
              ctx2d.lineTo(x + (1 - pb.x) * camW, y + pb.y * camH);
              ctx2d.stroke();
            }
          }
        });
      }

      // Draw Tracked Hands (up to 4 hands)
      if (input?.landmarks && input.landmarks.length > 0) {
        input.landmarks.forEach((hand: any[], hIdx: number) => {
          const tip = hand[8] || hand[0];
          if (tip) {
            ctx2d.fillStyle = hIdx < 2 ? '#34d399' : '#f472b6';
            ctx2d.beginPath();
            ctx2d.arc(x + (1 - tip.x) * camW, y + tip.y * camH, 4, 0, Math.PI * 2);
            ctx2d.fill();
          }
        });
      }

      // Draw Mouth Indicator dot
      if (input?.faceLandmarks?.[13]) {
        const lip = input.faceLandmarks[13];
        ctx2d.fillStyle = input.mouthOpen ? '#4ade80' : '#f59e0b';
        ctx2d.beginPath();
        ctx2d.arc(x + (1 - lip.x) * camW, y + lip.y * camH, input.mouthOpen ? 5 : 3, 0, Math.PI * 2);
        ctx2d.fill();
      }

      ctx2d.restore();

      // Border + compact resolution badge
      ctx2d.save();
      ctx2d.strokeStyle = '#f59e0b';
      ctx2d.lineWidth = 2;
      ctx2d.strokeRect(x, y, camW, camH);
      const badgeText = `${srcW}×${srcH}`;
      ctx2d.font = '10px monospace';
      const badgeW = Math.min(camW - 6, ctx2d.measureText(badgeText).width + 8);
      ctx2d.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx2d.fillRect(x + camW - badgeW - 3, y + camH - 18, badgeW, 15);
      ctx2d.fillStyle = '#fde68a';
      ctx2d.textAlign = 'left';
      ctx2d.textBaseline = 'middle';
      ctx2d.fillText(badgeText, x + camW - badgeW + 1, y + camH - 10, badgeW - 6);
      ctx2d.restore();
    };

    const render = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const w = canvas.width;
      const h = canvas.height;
      const camTr = getCoverTransform(w, h, videoElement);
      const padX = camTr.hasLiveCam ? w * 0.06 : w * 0.15;
      const playW = w - padX * 2;
      const st = stateRef.current;

      if (isPaused) {
        rafId = requestAnimationFrame(render);
        return;
      }

      st.frame++;

      const input = detectedInputRef.current;

      // Full-Screen Mirrored AR Camera Background (pixel-perfect aspect-ratio cover!)
      if (camTr.hasLiveCam && videoElement) {
        ctx.save();
        ctx.translate(camTr.offsetX + camTr.drawW, camTr.offsetY);
        ctx.scale(-1, 1);
        ctx.drawImage(videoElement, 0, 0, camTr.drawW, camTr.drawH);
        ctx.restore();

        // Very light themed wash + top/bottom-only dark scrim so player's face & body stay 100% clear!
        ctx.save();
        ctx.globalAlpha = 0.12;
        const themeWash = ctx.createLinearGradient(0, 0, 0, h);
        themeWash.addColorStop(0, cfg.bgTop);
        themeWash.addColorStop(1, cfg.bgBottom);
        ctx.fillStyle = themeWash;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();

        const scrim = ctx.createLinearGradient(0, 0, 0, h);
        scrim.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
        scrim.addColorStop(0.18, 'rgba(2, 6, 23, 0)');
        scrim.addColorStop(0.82, 'rgba(2, 6, 23, 0)');
        scrim.addColorStop(1, 'rgba(2, 6, 23, 0.72)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, w, h);

        // Subtle live AR laser sweep
        const scanY = (performance.now() * 0.11) % h;
        const laser = ctx.createLinearGradient(0, scanY - 10, 0, scanY + 10);
        laser.addColorStop(0, 'rgba(56, 189, 248, 0)');
        laser.addColorStop(0.5, 'rgba(56, 189, 248, 0.22)');
        laser.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = laser;
        ctx.fillRect(0, scanY - 10, w, 20);

        // AR Full-Body Skeleton Overlay locked 1:1 onto player's real body
        if (input?.poses && input.poses.length > 0) {
          const pose = input.poses[0];
          ctx.save();
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
          ctx.lineWidth = 3;
          for (const [a, b] of POSE_EDGES) {
            const pa = pose[a];
            const pb = pose[b];
            if (pa && pb && (pa.visibility ?? 1) > 0.35 && (pb.visibility ?? 1) > 0.35) {
              const p1 = mapCamPt(pa.x, pa.y, camTr);
              const p2 = mapCamPt(pb.x, pb.y, camTr);
              ctx.beginPath();
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        // AR Mouth Tracking Ring right over player's real mouth
        if (input?.faceLandmarks?.[13]) {
          const lip = mapCamPt(input.faceLandmarks[13].x, input.faceLandmarks[13].y, camTr);
          ctx.save();
          ctx.strokeStyle = input.mouthOpen ? '#4ade80' : 'rgba(251, 191, 36, 0.7)';
          ctx.lineWidth = input.mouthOpen ? 4 : 2;
          ctx.beginPath();
          ctx.arc(lip.x, lip.y, input.mouthOpen ? 26 : 16, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else {
        // Classic Gradient Background
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, cfg.bgTop);
        bg.addColorStop(1, cfg.bgBottom);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Play Zone Subtle Frame
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        ctx.strokeRect(padX, 82, playW, h - 135);
      }

      const hands = getHandsScreen(camTr, input);
      const mouthOpen = Boolean(input?.mouthOpen);
      const mouthChewFinished = !mouthOpen && st.wasMouthOpen;
      st.wasMouthOpen = mouthOpen;

      // Top Tradition Chant Banner
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 22px Cinzel, serif';
      ctx.fillStyle = cfg.accent;
      ctx.fillText(`${tradition.icon} ${tradition.title}`, w / 2, 110);
      ctx.font = '13px monospace';
      ctx.fillStyle = '#e2e8f0';
      const subtitleSource = isRu
        ? hardwareMode === 'camera_esp32'
          ? tradition.esp32Description || tradition.description
          : tradition.description
        : hardwareMode === 'camera_esp32'
        ? cfg.esp32Hint
        : cfg.cameraOnlyHint;
      const subtitleText =
        subtitleSource.length > 100
          ? `${subtitleSource.slice(0, 97)}...`
          : subtitleSource;
      ctx.fillText(subtitleText, w / 2, 134);
      ctx.restore();

      const mode = cfg.specialMode;

      // ==========================================================
      // 1. SPAIN: 12 LUCKY GRAPES (PUERTA DEL SOL CLOCK)
      // ==========================================================
      if (mode === 'spain_12_grapes') {
        st.chimeTimer++;
        // Dock clock to upper-right in AR mode so player's face stays 100% unobstructed in center!
        const cx = camTr.hasLiveCam ? w - 120 : w / 2;
        const cy = camTr.hasLiveCam ? 235 : h * 0.44;
        const clockR = camTr.hasLiveCam ? 64 : Math.min(115, h * 0.16);
        const promptY = camTr.hasLiveCam ? h - 160 : cy + clockR + 50;

        // Draw Puerta del Sol Clock Face
        ctx.save();
        ctx.fillStyle = '#fef3c7';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = camTr.hasLiveCam ? 5 : 8;
        ctx.beginPath();
        ctx.arc(cx, cy, clockR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Clock Hands approaching 12:00
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = camTr.hasLiveCam ? 3.5 : 5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy - clockR * 0.65);
        ctx.stroke();
        ctx.restore();

        const triggerEat =
          mouthChewFinished ||
          (hardwareMode === 'camera_esp32' && Boolean(input?.relic?.bootTap)) ||
          Boolean(st.manualTrigger);
        if (st.manualTrigger) st.manualTrigger = false;

        if (st.clockPhase === 'WARNING') {
          const chimeInterval = 42;
          if (st.chimeTimer % chimeInterval === 0) {
            st.warningCount++;
            playChime(1);
            if (st.warningCount >= 4) {
              st.clockPhase = 'CHIMES';
              st.chimeTimer = 0;
              st.chimeIndex = 1;
              st.grapeEatenThisChime = false;
              playPerfectParry();
            }
          }
          ctx.fillStyle = '#fbbf24';
          ctx.font = 'bold 28px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${t.waitWarningChime} (${st.warningCount}/4)`, w / 2, promptY);

          if (triggerEat && isScoredMode) {
            playHitFail();
            st.feedbackText = isRu ? 'Ой! Фальстарт на предупредительном бое!' : 'Oops! False start on warning chime!';
            st.feedbackColor = '#f87171';
            st.feedbackTimer = 40;
          }
        } else if (st.clockPhase === 'CHIMES') {
          // Collaborative waits gently for you to chew each grape; Competitive paces every ~1.6s!
          const strokeFrames = playMode === 'collaborative' ? 99999 : 95;
          ctx.fillStyle = '#4ade80';
          ctx.font = 'bold 34px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            `🔔 ${Math.min(12, st.doneCount + 1)}/12 · ${t.bellStrokeEat} ${mouthOpen ? '😮' : '😋'}`,
            w / 2,
            promptY
          );

          const espBootTap = hardwareMode === 'camera_esp32' && Boolean(input?.relic?.bootTap);
          if (triggerEat) {
            playScoreDing();
            awardAction(
              espBootTap ? 25 : 15,
              espBootTap
                ? isRu
                  ? `⚡ Виноградина #${st.doneCount + 1} (ESP32 +25!)`
                  : `⚡ Grape #${st.doneCount + 1} (ESP32 +25!)`
                : isRu
                ? `🍇 Виноградина #${st.doneCount + 1} съедена!`
                : `🍇 Grape #${st.doneCount + 1} Eaten!`,
              espBootTap ? '#fde047' : '#c084fc',
              w / 2,
              h - 110
            );
            st.chimeTimer = 0;
          } else if (st.chimeTimer > strokeFrames) {
            st.chimeTimer = 0;
            playChime(2);
          }
        }

        // Draw 12 Grapes Row at Bottom
        const startX = w / 2 - 11 * 24;
        for (let i = 0; i < 12; i++) {
          const gx = startX + i * 48;
          const gy = h - 105;
          ctx.font = i < st.doneCount ? '24px Arial' : '38px Arial';
          ctx.textAlign = 'center';
          ctx.globalAlpha = i < st.doneCount ? 0.3 : 1;
          ctx.fillText(i < st.doneCount ? '✨' : '🍇', gx, gy);
        }
        ctx.globalAlpha = 1;
      }

      // ==========================================================
      // 2. ITALY LENTILS / ESTONIA 7 LUCKY BITES (+ ANCESTOR PLATE)
      // ==========================================================
      else if (mode === 'italy_lentils' || mode === 'estonia_stop_ancestor') {
        const lipPt =
          camTr.hasLiveCam && input?.faceLandmarks?.[13]
            ? mapCamPt(input.faceLandmarks[13].x, input.faceLandmarks[13].y, camTr)
            : null;
        const playerX = lipPt ? lipPt.x : padX + (0.5 + (input?.headX ?? 0) * 0.45) * playW;
        const playerY = lipPt ? lipPt.y : h - 135;

        if (mode === 'estonia_stop_ancestor') {
          const ancestorPhase = st.doneCount >= st.goal;
          const triggerBite =
            mouthChewFinished ||
            (hardwareMode === 'camera_esp32' && Boolean(input?.relic?.bootTap)) ||
            Boolean(st.manualTrigger);
          if (st.manualTrigger) st.manualTrigger = false;

          ctx.textAlign = 'center';
          ctx.font = camTr.hasLiveCam ? '68px Arial' : '90px Arial';
          ctx.fillText(
            ancestorPhase ? '🕯️🍽️' : cfg.goodItems[st.doneCount % cfg.goodItems.length].emoji,
            camTr.hasLiveCam ? w - 115 : w / 2,
            camTr.hasLiveCam ? 235 : h * 0.46
          );
          ctx.font = 'bold 28px sans-serif';
          ctx.fillStyle = ancestorPhase ? '#fbbf24' : '#38bdf8';
          ctx.fillText(
            ancestorPhase
              ? t.stopAncestorPlate
              : `${t.luckyBitePrompt} (${st.doneCount}/${st.goal}) ${mouthOpen ? '😮' : '😋'}`,
            w / 2,
            camTr.hasLiveCam ? h - 100 : h * 0.65
          );
          if (triggerBite && !ancestorPhase) {
            playScoreDing();
            awardAction(
              15,
              `🍽️ #${st.doneCount + 1}!`,
              '#38bdf8',
              camTr.hasLiveCam ? w - 115 : w / 2,
              camTr.hasLiveCam ? 235 : h * 0.46
            );
          }
        } else {
          // Italy: Falling golden coin-lentils caught with Open Mouth!
          if (st.frame % 32 === 0 && st.items.length < 7) {
            const pick = cfg.goodItems[Math.floor(Math.random() * cfg.goodItems.length)];
            st.items.push({
              x: padX + 60 + Math.random() * (playW - 120),
              y: 150,
              vy: 2.6 + Math.random() * 2,
              emoji: pick.emoji,
              active: true,
            });
          }
          const eatActive =
            mouthOpen ||
            (hardwareMode === 'camera_esp32' && Boolean(input?.relic?.boot)) ||
            Boolean(st.manualTrigger);
          if (st.manualTrigger) st.manualTrigger = false;

          if (!lipPt) {
            ctx.font = '64px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(eatActive ? '😮' : '😐', playerX, playerY);
          } else {
            // Subtle AR catch halo right around your real open mouth!
            ctx.save();
            ctx.strokeStyle = eatActive ? '#4ade80' : 'rgba(251, 191, 36, 0.75)';
            ctx.lineWidth = eatActive ? 5 : 2.5;
            ctx.beginPath();
            ctx.arc(playerX, playerY, eatActive ? 42 : 24, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          for (const it of st.items) {
            if (!it.active) continue;
            it.y += it.vy;
            ctx.font = '44px Arial';
            ctx.fillText(it.emoji, it.x, it.y);
            if (eatActive && Math.hypot(it.x - playerX, it.y - playerY) < 75) {
              it.active = false;
              playScoreDing();
              awardAction(12, '🍲 Yum! +Wealth', '#fbbf24', it.x, it.y);
            }
            if (it.y > h - 50) it.active = false;
          }
          st.items = st.items.filter((i: any) => i.active);
        }
      }

      // ==========================================================
      // 3. FULL-BODY JUMP (DENMARK MIDNIGHT / BRAZIL 7 WAVES / IRAN BONFIRES)
      // ==========================================================
      else if (mode === 'denmark_midnight_jump' || mode === 'waves_or_bonfires') {
        const pose = input?.poses?.[0];
        let jumped = false;

        // Auto-calibrate standing hip/shoulder height (adapts automatically to kids & adults!)
        if (pose && pose[11] && pose[12] && pose[23] && pose[24]) {
          const shY = (pose[11].y + pose[12].y) / 2;
          const hipY = (pose[23].y + pose[24].y) / 2;
          const torso = Math.max(0.08, Math.abs(hipY - shY));
          if (st.baselineShoulderY === null) {
            st.baselineShoulderY = shY;
          } else {
            // Gently track standing baseline when not jumping
            if (shY >= st.baselineShoulderY - torso * 0.1) {
              st.baselineShoulderY = st.baselineShoulderY * 0.96 + shY * 0.04;
            }
            // Jump detected if shoulders rise by >22% of torso OR both wrists shoot way above head!
            const wristsHigh =
              pose[15] && pose[16] && pose[15].y < shY - torso * 0.45 && pose[16].y < shY - torso * 0.45;
            if (shY < st.baselineShoulderY - torso * 0.22 || wristsHigh) {
              jumped = true;
            }
          }
        }
        // Camera-only hand backup: raising hands into top 32% of screen also triggers leap!
        if (hands.some((hd) => hd.y < h * 0.34)) jumped = true;
        if (hardwareMode === 'camera_esp32' && input?.relic?.bootTap) jumped = true;
        if (st.manualTrigger) {
          st.manualTrigger = false;
          jumped = true;
        }
        if (st.jumpCooldown > 0) st.jumpCooldown--;

        const floorY = h - 125;
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(padX, floorY);
        ctx.lineTo(w - padX, floorY);
        ctx.stroke();

        // Draw Player Avatar jumping
        const avatarY = jumped ? floorY - 120 : floorY - 35;
        ctx.font = '72px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(jumped ? '🙌' : '🧍', w / 2, avatarY);

        if (mode === 'denmark_midnight_jump') {
          st.countdownVal -= 1 / 60;
          const label = st.countdownVal > 0.3 ? `${Math.ceil(st.countdownVal)}` : 'JUMP! 00:00!';
          ctx.font = 'bold 74px Cinzel, serif';
          ctx.fillStyle = st.countdownVal <= 0.4 ? '#4ade80' : '#fbbf24';
          ctx.fillText(label, w / 2, h * 0.38);

          if (st.countdownVal <= 0.45 && jumped && st.jumpCooldown <= 0) {
            st.jumpCooldown = 35;
            st.countdownVal = 2.6;
            const espBoost = hardwareMode === 'camera_esp32' && Boolean(input?.relic?.bootTap || input?.relic?.boot);
            playPerfectParry();
            awardAction(
              espBoost ? 30 : 25,
              espBoost
                ? isRu
                  ? '⚡ ESP32 СУПЕР-ПРЫЖОК (+30)!'
                  : '⚡ ESP32 BOOST LEAP (+30)!'
                : isRu
                ? '🎉 ПРЫЖОК В ЯНВАРЬ!'
                : '🎉 LEAPED INTO JANUARY!',
              espBoost ? '#fde047' : '#4ade80',
              w / 2,
              avatarY
            );
          } else if (st.countdownVal < -1.2) {
            st.countdownVal = 2.6;
          }
        } else {
          // Approaching wave or bonfire
          const speed = playMode === 'collaborative' ? 0.0085 : 0.0125;
          st.waveX -= speed;
          const objX = padX + st.waveX * playW;
          const icon = cfg.goodItems[0]?.emoji || '🌊';
          ctx.font = '82px Arial';
          ctx.fillText(icon, objX, floorY - 18);

          const inJumpZone = Math.abs(objX - w / 2) < 95;
          if (inJumpZone && jumped && st.jumpCooldown <= 0) {
            st.jumpCooldown = 30;
            st.waveX = 1.05;
            const espBoost = hardwareMode === 'camera_esp32' && Boolean(input?.relic?.bootTap || input?.relic?.boot);
            playPerfectParry();
            awardAction(
              espBoost ? 30 : 20,
              espBoost
                ? isRu
                  ? `${icon} ESP32 ЗАРЯД (+30)!`
                  : `${icon} ESP32 SURGE (+30)!`
                : isRu
                ? `${icon} Желание #${st.doneCount + 1}!`
                : `${icon} Wish #${st.doneCount + 1} Cleared!`,
              espBoost ? '#fde047' : cfg.accent,
              w / 2,
              avatarY
            );
          } else if (st.waveX < -0.08) {
            st.waveX = 1.05;
          }
        }
      }

      // ==========================================================
      // 4. FULL-BODY POSE RELAY (AUTO-HEIGHT SCALED FOR KIDS & ADULTS)
      // ==========================================================
      else if (mode === 'pose_relay') {
        const poseList = cfg.poses || [{ name: 'Raise Both Hands High!', emoji: '⭐', check: 'arms_up' }];
        const target = poseList[st.poseIndex % poseList.length];
        const pose = input?.poses?.[0];
        let match = pose ? checkPoseMatch(pose, target.check) : 0;

        // Hand-only accessibility fallback if full body isn't fully visible
        if (match < 0.5 && hands.length > 0) {
          if (target.check === 'arms_up' && hands.some((hd) => hd.y < h * 0.38)) match = 0.9;
          if (target.check === 'wide_t' && hands.length >= 2 && Math.abs(hands[0].x - hands[1].x) > playW * 0.35) match = 0.9;
          if ((target.check === 'left_up' || target.check === 'right_up') && hands.some((hd) => hd.y < h * 0.45)) match = 0.85;
        }
        if (st.manualTrigger) {
          st.manualTrigger = false;
          st.poseHold = 1;
        }

        if (match >= 0.75) {
          st.poseHold = Math.min(1, st.poseHold + 0.028);
        } else {
          st.poseHold = Math.max(0, st.poseHold - 0.015);
        }

        // Draw glowing Pose Card & Scan Progress Ring (docked right in AR mode so player's body stays 100% clear!)
        const cx = camTr.hasLiveCam ? w - 165 : w / 2;
        const cy = camTr.hasLiveCam ? h * 0.44 : h * 0.48;
        const ringR = camTr.hasLiveCam ? 78 : 115;

        ctx.save();
        if (camTr.hasLiveCam) {
          ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(cx - 135, cy - ringR - 26, 270, ringR * 2 + 110, 24);
          ctx.fill();
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = camTr.hasLiveCam ? 9 : 12;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = st.poseHold > 0.75 ? '#4ade80' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * st.poseHold);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = camTr.hasLiveCam ? '60px Arial' : '84px Arial';
        ctx.fillText(target.emoji, cx, cy + 20);

        ctx.font = camTr.hasLiveCam ? 'bold 18px sans-serif' : 'bold 30px sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(target.name, cx, cy + ringR + (camTr.hasLiveCam ? 34 : 50));

        ctx.font = camTr.hasLiveCam ? '12px monospace' : '15px monospace';
        ctx.fillStyle = match >= 0.75 ? '#4ade80' : '#fde047';
        ctx.fillText(
          match >= 0.75
            ? `${t.holdPoseScanning} ${Math.round(st.poseHold * 100)}%`
            : pose
            ? t.bodyDetectedMatch
            : t.stepBackPose,
          camTr.hasLiveCam ? w / 2 : cx,
          camTr.hasLiveCam ? h - 85 : cy + ringR + 82
        );
        ctx.restore();

        const espSnap = hardwareMode === 'camera_esp32' && Boolean(input?.relic?.bootTap) && st.poseHold > 0.4;
        if (st.poseHold >= 1 || espSnap) {
          st.poseHold = 0;
          st.poseIndex++;
          playPerfectParry();
          awardAction(
            espSnap ? 35 : 20,
            espSnap
              ? isRu
                ? '📸 ESP32 СИНХРО-СНИМОК (+35)!'
                : '📸 ESP32 SYNC SNAP (+35)!'
              : `✨ ${target.name}`,
            espSnap ? '#fde047' : '#4ade80',
            cx,
            cy
          );
        }
      }

      // ==========================================================
      // 5. FULL-BODY DODGE RUN (COLOMBIA SUITCASE / NETHERLANDS PLUNGE)
      // ==========================================================
      else if (mode === 'dodge_run') {
        // Track body center X mapped 1:1 onto AR camera frame!
        const pose = input?.poses?.[0];
        let targetX = st.playerX;
        if (pose?.[11] && pose?.[12]) {
          targetX = mapCamPt((pose[11].x + pose[12].x) / 2, 0.5, camTr).x / w;
        } else if (input?.faceLandmarks?.[1]) {
          targetX = mapCamPt(input.faceLandmarks[1].x, 0.5, camTr).x / w;
        } else if (hands[0]) {
          targetX = hands[0].x / w;
        }
        st.playerX += (Math.max(0.08, Math.min(0.92, targetX)) - st.playerX) * 0.22;
        const px = st.playerX * w;
        const py = h - 125;

        // ESP32 Golden Shield (1.5s active, 3s cooldown) turns hazards into +20 bonus points!
        if (st.shieldFrames > 0) st.shieldFrames--;
        if (st.relicPulseCooldown > 0) st.relicPulseCooldown--;
        if (hardwareMode === 'camera_esp32' && input?.relic?.bootTap && st.relicPulseCooldown <= 0) {
          st.shieldFrames = 90;
          st.relicPulseCooldown = 180;
          playChime(4);
        }

        if (st.frame % 30 === 0 && st.items.length < 8) {
          const isHaz = cfg.hazardItems && Math.random() < 0.28;
          const pool = isHaz ? cfg.hazardItems! : cfg.goodItems;
          const pick = pool[Math.floor(Math.random() * pool.length)];
          st.items.push({
            x: padX + 55 + Math.random() * (playW - 110),
            y: 150,
            vy: 3.4 + Math.random() * 2.4,
            emoji: pick.emoji,
            isHaz,
            active: true,
          });
        }

        if (st.shieldFrames > 0) {
          ctx.save();
          ctx.strokeStyle = '#fde047';
          ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(px, py - 18, 56, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        if (hardwareMode === 'camera_esp32') {
          ctx.save();
          ctx.font = 'bold 12px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = st.shieldFrames > 0 ? '#fde047' : st.relicPulseCooldown <= 0 ? '#4ade80' : '#94a3b8';
          ctx.fillText(
            st.shieldFrames > 0
              ? isRu
                ? '🛡️ ЩИТ ESP32 АКТИВЕН!'
                : '🛡️ ESP32 SHIELD ACTIVE!'
              : st.relicPulseCooldown <= 0
              ? isRu
                ? '📡 ESP32 BOOT: Щит готов!'
                : '📡 ESP32 BOOT: Shield READY!'
              : isRu
              ? '📡 Щит заряжается...'
              : '📡 Shield recharging...',
            w / 2,
            160
          );
          ctx.restore();
        }

        ctx.font = '68px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(tradition.icon, px, py);

        for (const it of st.items) {
          if (!it.active) continue;
          it.y += it.vy;
          ctx.font = '44px Arial';
          ctx.fillText(it.emoji, it.x, it.y);
          if (Math.hypot(it.x - px, it.y - py) < 62) {
            it.active = false;
            if (it.isHaz) {
              if (st.shieldFrames > 0) {
                playPerfectParry();
                awardAction(
                  20,
                  isRu ? '🛡️ ЩИТ ESP32 (+20)!' : '🛡️ ESP32 SHIELD SMASH (+20)!',
                  '#fde047',
                  it.x,
                  it.y
                );
              } else {
                playHitFail();
                st.feedbackText = isRu ? 'Ой! Помеха!' : 'Oops! Dodged too late!';
                st.feedbackColor = '#f87171';
                st.feedbackTimer = 35;
              }
            } else {
              playScoreDing();
              awardAction(15, `${it.emoji} +15!`, '#4ade80', it.x, it.y);
            }
          }
          if (it.y > h - 40) it.active = false;
        }
        st.items = st.items.filter((i: any) => i.active);
      }

      // ==========================================================
      // 6. BALI NYEPI: OGOH-OGOH DANCE -> TOTAL STILLNESS
      // ==========================================================
      else if (mode === 'bali_freeze') {
        st.baliTimer++;
        const cycleLen = st.baliPhase === 'DANCE' ? 260 : 180;
        if (st.baliTimer > cycleLen) {
          st.baliTimer = 0;
          st.baliPhase = st.baliPhase === 'DANCE' ? 'STILL' : 'DANCE';
          playFreezeAlert();
        }

        const pose = input?.poses?.[0];
        const refPt = pose?.[0]
          ? { x: pose[0].x, y: pose[0].y }
          : hands[0]
          ? { x: hands[0].x / w, y: hands[0].y / h }
          : null;
        let motion = 0;
        if (refPt && st.prevBodyPos) {
          motion = Math.hypot(refPt.x - st.prevBodyPos.x, refPt.y - st.prevBodyPos.y);
        }
        st.prevBodyPos = refPt;

        const isDance = st.baliPhase === 'DANCE';
        ctx.textAlign = 'center';
        ctx.font = camTr.hasLiveCam ? '68px Arial' : '92px Arial';
        ctx.fillText(
          isDance ? '👹🥁' : '🤫🌺',
          camTr.hasLiveCam ? w - 120 : w / 2,
          camTr.hasLiveCam ? 235 : h * 0.44
        );
        ctx.font = 'bold 34px Cinzel, serif';
        ctx.fillStyle = isDance ? '#fb923c' : '#38bdf8';
        ctx.fillText(
          isDance ? t.danceOgoh : t.freezeNyepi,
          w / 2,
          camTr.hasLiveCam ? h - 98 : h * 0.62
        );

        if (isDance) {
          const espDrumTap = hardwareMode === 'camera_esp32' && Boolean(input?.relic?.bootTap);
          if (espDrumTap) {
            st.baliEnergy += 3.5;
            playChime(3);
            awardAction(6, isRu ? '🥁 БОЙ ESP32 (+6)!' : '🥁 ESP32 DRUM BOOST (+6)!', '#fde047', w / 2, h * 0.44);
          } else if (motion > 0.014 || st.manualTrigger) {
            st.manualTrigger = false;
            st.baliEnergy += 1.4;
            if (st.frame % 14 === 0) awardAction(4, isRu ? '🔥 Изгоняем негатив!' : '🔥 Banishing Negativity!', '#fb923c', w / 2, h * 0.44);
          }
        } else {
          const espMistake = hardwareMode === 'camera_esp32' && Boolean(input?.relic?.bootTap);
          if ((motion > 0.032 || espMistake) && isScoredMode) {
            playHitFail();
            st.feedbackText = isRu ? 'Тсс! Полная тишина!' : 'Shhh! Stay completely still!';
            st.feedbackColor = '#f87171';
            st.feedbackTimer = 30;
          } else if (st.frame % 18 === 0) {
            awardAction(5, isRu ? '🌺 Мирная тишина!' : '🌺 Peaceful Stillness!', '#38bdf8');
          }
        }
      }

      // ==========================================================
      // 7. SOLO TWO-HAND COLLECT & MULTI-SLOT BUILDERS (+ ESP32 RELIC PULSE)
      // ==========================================================
      else if (mode === 'four_hand_collect' || mode === 'four_hand_slots') {
        if (st.relicPulseCooldown > 0) st.relicPulseCooldown--;

        /* Team Co-op 2-zone divider (kept for later Team Co-op re-enable)
        if (playMode === 'team_coop') {
          ctx.save();
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.moveTo(w / 2, 150);
          ctx.lineTo(w / 2, h - 70);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = '11px monospace';
          ctx.fillStyle = 'rgba(148,163,184,0.8)';
          ctx.textAlign = 'center';
          ctx.fillText(t.leftHandsZone, padX + playW * 0.25, 160);
          ctx.fillText(t.rightHandsZone, padX + playW * 0.75, 160);
          ctx.restore();
        }
        */

        if (hardwareMode === 'camera_esp32') {
          ctx.save();
          ctx.font = 'bold 12px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = st.relicPulseCooldown <= 0 ? '#fde047' : '#94a3b8';
          ctx.fillText(
            st.relicPulseCooldown <= 0
              ? isRu
                ? '📡 ESP32 BOOT: Импульс готов (+25)!'
                : '📡 ESP32 BOOT: Relic Pulse READY (+25)!'
              : isRu
              ? '📡 Импульс перезаряжается...'
              : '📡 Relic Pulse recharging...',
            w / 2,
            160
          );
          ctx.restore();
        }

        const espPulseFired =
          hardwareMode === 'camera_esp32' &&
          Boolean(input?.relic?.bootTap) &&
          st.relicPulseCooldown <= 0;

        if (mode === 'four_hand_slots') {
          if (st.slots.length === 0) {
            const count = cfg.goodItems.length;
            st.slots = cfg.goodItems.map((it, idx) => {
              const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
              const rx = Math.min(playW * 0.34, 290);
              const ry = Math.min(h * 0.26, 175);
              return {
                x: w / 2 + Math.cos(angle) * rx,
                y: h * 0.53 + Math.sin(angle) * ry,
                emoji: it.emoji,
                label: it.label || '',
                lit: false,
              };
            });
          }

          for (const sl of st.slots) {
            ctx.save();
            ctx.fillStyle = sl.lit ? 'rgba(16, 185, 129, 0.3)' : 'rgba(255, 255, 255, 0.08)';
            ctx.strokeStyle = sl.lit ? '#34d399' : cfg.accent;
            ctx.lineWidth = sl.lit ? 4 : 2;
            ctx.beginPath();
            ctx.arc(sl.x, sl.y, 42, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.font = '38px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(sl.emoji, sl.x, sl.y - 2);
            ctx.font = '11px sans-serif';
            ctx.fillStyle = '#e2e8f0';
            ctx.fillText(sl.label, sl.x, sl.y + 54);
            ctx.restore();

            if (!sl.lit && hands.some((hd) => Math.hypot(hd.x - sl.x, hd.y - sl.y) < 58)) {
              sl.lit = true;
              playChime(Math.min(5, st.doneCount + 1));
              awardAction(20, `${sl.emoji} ${sl.label}!`, '#4ade80', sl.x, sl.y);
            }
          }
          if (espPulseFired || st.manualTrigger) {
            st.manualTrigger = false;
            const nextUnlit = st.slots.find((s: any) => !s.lit);
            if (nextUnlit) {
              nextUnlit.lit = true;
              if (espPulseFired) st.relicPulseCooldown = 150;
              playPerfectParry();
              awardAction(
                espPulseFired ? 25 : 20,
                espPulseFired ? `⚡ ${nextUnlit.emoji} ESP32 (+25)!` : `${nextUnlit.emoji} ${nextUnlit.label}!`,
                espPulseFired ? '#fde047' : '#4ade80',
                nextUnlit.x,
                nextUnlit.y
              );
            }
          }
        } else {
          // Solo Two-Hand Collect floating tradition items
          if (st.frame % 26 === 0 && st.items.length < 7) {
            const isHaz = cfg.hazardItems && Math.random() < 0.24;
            const pool = isHaz ? cfg.hazardItems! : cfg.goodItems;
            const pick = pool[Math.floor(Math.random() * pool.length)];
            st.items.push({
              x: padX + 60 + Math.random() * (playW - 120),
              y: 185 + Math.random() * (h - 300),
              vx: (Math.random() - 0.5) * 1.8,
              vy: (Math.random() - 0.5) * 1.4,
              emoji: pick.emoji,
              isHaz,
              active: true,
            });
          }

          for (const it of st.items) {
            if (!it.active) continue;
            it.x = Math.max(padX + 40, Math.min(w - padX - 40, it.x + it.vx));
            it.y = Math.max(180, Math.min(h - 90, it.y + it.vy));
            ctx.font = '48px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(it.emoji, it.x, it.y);

            if (hands.some((hd) => Math.hypot(hd.x - it.x, hd.y - it.y) < 58)) {
              it.active = false;
              if (it.isHaz) {
                playHitFail();
                st.feedbackText = isRu ? `Осторожно: ${it.emoji}!` : `Watch out for ${it.emoji}!`;
                st.feedbackColor = '#f87171';
                st.feedbackTimer = 35;
              } else {
                playScoreDing();
                awardAction(12, `${it.emoji} +12!`, '#4ade80', it.x, it.y);
              }
            }
          }
          if (espPulseFired || st.manualTrigger) {
            st.manualTrigger = false;
            const good = st.items.find((i: any) => i.active && !i.isHaz);
            if (good) {
              good.active = false;
              if (espPulseFired) st.relicPulseCooldown = 150;
              playFireworkBoom();
              awardAction(
                espPulseFired ? 25 : 12,
                espPulseFired
                  ? isRu
                    ? `⚡ ${good.emoji} ИМПУЛЬС ESP32 (+25)!`
                    : `⚡ ${good.emoji} ESP32 PULSE (+25)!`
                  : `${good.emoji} +12!`,
                espPulseFired ? '#fde047' : '#4ade80',
                good.x,
                good.y
              );
            }
          }
          st.items = st.items.filter((i: any) => i.active);
        }
      }

      // ==========================================================
      // 8. SOLO AIM+TRIGGER & RHYTHM GONG (CAMERA-ONLY + ESP32 UPGRADE)
      // ==========================================================
      else if (mode === 'esp32_aim_trigger' || mode === 'esp32_rhythm_gong') {
        const fired = getActionTrigger(input, hands);
        const espBootHit = hardwareMode === 'camera_esp32' && Boolean(input?.relic?.bootTap);

        if (mode === 'esp32_rhythm_gong') {
          const cx = w / 2;
          const cy = h * 0.52;
          const targetR = 76;
          st.ringProgress += playMode === 'collaborative' ? 0.011 : 0.016;
          if (st.ringProgress >= 1.2) {
            st.ringProgress = 0;
            st.ringHitThisBeat = false;
          }
          const curR = Math.max(20, 210 * (1 - st.ringProgress * 0.85));

          // Target Zen / Drum Ring
          ctx.strokeStyle = cfg.accent;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(cx, cy, targetR, 0, Math.PI * 2);
          ctx.stroke();

          // Closing Timing Ring
          ctx.strokeStyle = Math.abs(curR - targetR) < 28 ? '#4ade80' : '#38bdf8';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(cx, cy, curR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.font = '76px Arial';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(cfg.goodItems[0]?.emoji || '🔔', cx, cy);

          // Camera-only: raise hand high / mouth / fist; +ESP32: press BOOT on beat for +30 Precision Strike!
          const handHigh = hands.some((hd) => hd.y < h * 0.36);
          const rhythmHit =
            fired ||
            (hardwareMode === 'camera_only' && (handHigh || mouthChewFinished));

          if (rhythmHit && !st.ringHitThisBeat && Math.abs(curR - targetR) < 48) {
            st.ringHitThisBeat = true;
            playPerfectParry();
            awardAction(
              espBootHit ? 30 : 20,
              espBootHit
                ? isRu
                  ? '⚡ ТОЧНЫЙ УДАР ESP32 (+30)!'
                  : '⚡ ESP32 PRECISION STRIKE (+30)!'
                : isRu
                ? '✨ ТОЧНО В ТАКТ (+20)!'
                : '✨ PERFECT CHIME (+20)!',
              espBootHit ? '#fde047' : '#4ade80',
              cx,
              cy
            );
          }
        } else {
          // Solo Aim + Trigger (Camera-Only: Aim + Fist/Hover Dwell; +ESP32: Aim with 1 hand + instant BOOT blast for +28!)
          if (st.items.length < 3) {
            const pick = cfg.goodItems[Math.floor(Math.random() * cfg.goodItems.length)];
            st.items.push({
              x: padX + 80 + Math.random() * (playW - 160),
              y: 200 + Math.random() * (h - 320),
              emoji: pick.emoji,
              label: pick.label || '',
              dwell: 0,
              active: true,
            });
          }

          const aimPt = hands[0] || {
            x: padX + (0.5 + (input?.headX ?? 0) * 0.45) * playW,
            y: h * 0.52,
          };

          // Draw Aim Reticle
          ctx.strokeStyle = hardwareMode === 'camera_esp32' ? '#fde047' : '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(aimPt.x, aimPt.y, 32, 0, Math.PI * 2);
          ctx.stroke();

          for (const it of st.items) {
            if (!it.active) continue;
            const hovering = Math.hypot(aimPt.x - it.x, aimPt.y - it.y) < 68;
            if (hovering && hardwareMode === 'camera_only') {
              it.dwell += 0.04; // Smooth camera-only hover-lock!
            } else {
              it.dwell = Math.max(0, it.dwell - 0.02);
            }

            ctx.save();
            ctx.strokeStyle = hovering ? '#4ade80' : cfg.accent;
            ctx.lineWidth = hovering ? 4 : 2;
            ctx.beginPath();
            ctx.arc(it.x, it.y, 44, 0, Math.PI * 2);
            ctx.stroke();
            ctx.font = '46px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(it.emoji, it.x, it.y);
            ctx.restore();

            if (hovering && (fired || it.dwell >= 1)) {
              it.active = false;
              playFireworkBoom();
              awardAction(
                espBootHit ? 28 : 18,
                espBootHit
                  ? `⚡ ${it.emoji} ESP32 (+28)!`
                  : `${it.emoji} ${it.label || '+18!'}`,
                '#fde047',
                it.x,
                it.y
              );
            }
          }
          st.items = st.items.filter((i: any) => i.active);
        }
      }

      // ==========================================================
      // 9. CALM MINDFUL CRESCENT LANTERNS (ISLAMIC 1 MUHARRAM)
      // ==========================================================
      else if (mode === 'calm_crescent') {
        if (st.slots.length === 0) {
          const n = cfg.targetGoal;
          st.slots = Array.from({ length: n }, (_, i) => {
            const t = i / (n - 1);
            const angle = Math.PI * 0.72 + t * Math.PI * 0.96;
            const r = Math.min(playW * 0.28, h * 0.27);
            return {
              x: w / 2 + Math.cos(angle) * r,
              y: h * 0.54 + Math.sin(angle) * r,
              emoji: '🏮',
              label: `#${i + 1}`,
              lit: false,
            };
          });
        }

        // Draw serene crescent moon glow
        ctx.font = '82px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('🌙', w / 2, h * 0.52);

        for (const sl of st.slots) {
          ctx.save();
          ctx.fillStyle = sl.lit ? 'rgba(253, 224, 71, 0.35)' : 'rgba(255,255,255,0.08)';
          ctx.strokeStyle = sl.lit ? '#fde047' : 'rgba(253, 224, 71, 0.35)';
          ctx.lineWidth = sl.lit ? 3 : 1.5;
          ctx.beginPath();
          ctx.arc(sl.x, sl.y, 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = sl.lit ? '34px Arial' : '24px Arial';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(sl.lit ? '🏮' : '✨', sl.x, sl.y);
          ctx.restore();

          if (!sl.lit && hands.some((hd) => Math.hypot(hd.x - sl.x, hd.y - sl.y) < 55)) {
            sl.lit = true;
            playChime(Math.min(5, st.doneCount + 1));
            awardAction(15, '🏮 Lantern of Kindness Lit!', '#fde047', sl.x, sl.y);
          }
        }
        if (st.manualTrigger || (hardwareMode === 'camera_esp32' && input?.relic?.bootTap)) {
          const isEspSpark = hardwareMode === 'camera_esp32' && Boolean(input?.relic?.bootTap);
          st.manualTrigger = false;
          const next = st.slots.find((s: any) => !s.lit);
          if (next) {
            next.lit = true;
            playChime(3);
            awardAction(
              isEspSpark ? 22 : 15,
              isEspSpark
                ? isRu
                  ? '⚡ Фонарь ESP32 (+22)!'
                  : '⚡ ESP32 Lantern (+22)!'
                : isRu
                ? '🏮 Фонарь зажжён!'
                : '🏮 Lantern Lit!',
              '#fde047',
              next.x,
              next.y
            );
          }
        }
      }

      // Draw Live Hand Cursors (up to 4 hands!)
      hands.forEach((hd, idx) => {
        ctx.save();
        ctx.fillStyle = idx < 2 ? 'rgba(56, 189, 248, 0.85)' : 'rgba(251, 191, 36, 0.85)';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hd.x, hd.y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '15px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(hd.gesture === GestureType.CLOSED_FIST ? '✊' : '✋', hd.x, hd.y);
        ctx.restore();
      });

      // Draw Celebration Particles
      for (const p of st.particles as Particle[]) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.12;
        p.life -= 0.03;
        if (p.life > 0) {
          ctx.save();
          ctx.globalAlpha = p.life;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      st.particles = st.particles.filter((p: Particle) => p.life > 0);

      // Floating Feedback Toast
      if (st.feedbackTimer > 0) {
        st.feedbackTimer--;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillStyle = st.feedbackColor;
        ctx.fillText(st.feedbackText, w / 2, h - 42);
        ctx.restore();
      }

      // Draw corner PIP Camera only when Classic background mode is selected
      if (!arBgEnabled) {
        drawPipCamera(ctx, w, h, videoElement, input);
      } else {
        pipRectRef.current = null;
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [tradition.id, playMode, hardwareMode, arBgEnabled, lang, isPaused]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = pipRectRef.current;
    if (rect) {
      const bounds = e.currentTarget.getBoundingClientRect();
      const cx = e.clientX - bounds.left;
      const cy = e.clientY - bounds.top;
      if (cx >= rect.x && cx <= rect.x + rect.w && cy >= rect.y && cy <= rect.y + rect.h) {
        pipExpandedRef.current = !pipExpandedRef.current;
        localStorage.setItem(PIP_EXPANDED_KEY, pipExpandedRef.current ? '1' : '0');
        return;
      }
    }
    stateRef.current.manualTrigger = true;
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleCanvasClick}
      className="w-full h-full block cursor-pointer"
    />
  );
};

export default CanvasTraditionEngine;
