import React, { useEffect, useRef, useState } from 'react';
import {
  CountryTradition,
  DetectedInput,
  GestureType,
  InputHardwareMode,
  LanguageCode,
  PlayMode,
  PlayerProfile,
  PlayerResult,
  ThemeMode,
  TraditionItem,
} from '../../types';
import { TURN_EATING_THEMES } from './traditionConfigs';
import { UI_STRINGS } from '../../utils/i18n';
import {
  playChime,
  playFireworkBoom,
  playHitFail,
  playPerfectParry,
  playScoreDing,
} from '../../services/soundService';
import Button from '../../components/Button';
import { Trophy, Sparkles, Timer, Hand } from 'lucide-react';

type CutStage = 'GRAB_TOOL' | 'CUT_1' | 'CUT_2' | 'PICK_ITEM' | 'GRAB_SLICE' | 'FEED_MOUTH' | 'REVEAL';

interface RealCutEatingTraditionProps {
  country: CountryTradition;
  tradition: TraditionItem;
  players: PlayerProfile[];
  playMode: PlayMode;
  hardwareMode: InputHardwareMode;
  allowPointerKeyboard: boolean;
  arBgEnabled: boolean;
  theme: ThemeMode;
  lang: LanguageCode;
  isPaused: boolean;
  detectedInputRef: React.MutableRefObject<DetectedInput | null>;
  videoElement: HTMLVideoElement | null;
  onComplete: (results?: PlayerResult[], blessingText?: string) => void;
}

interface CutWedge {
  startAngle: number; // radians [0, 2PI)
  sweep: number; // positive radians
  eatenByPlayerId: number;
  eatenByName: string;
  hasTreasure: boolean;
}

interface PlatterItem {
  id: number;
  rx: number; // normalized offset [-1..1] around platter
  ry: number;
  eatenByPlayerId: number | null;
  eatenByName: string | null;
  hasTreasure: boolean;
  hasPrank: boolean;
}

interface TurnRecord {
  playerId: number;
  playerName: string;
  timeSec: number;
  speedPoints: number;
  foundTreasure: boolean;
  gotPrank: boolean;
  sliceDegrees?: number;
}

interface Crumb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
}

const TURN_EATING_RU: Record<
  string,
  { platterTitle: string; pieceName: string; treasureName: string; prankName?: string }
> = {
  greece_vasilopita: {
    platterTitle: 'Новогодний пирог Василопита',
    pieceName: 'Кусочек',
    treasureName: 'Счастливая монетка Флури',
  },
  china_jiaozi_coin: {
    platterTitle: 'Пароварка с пельменями Цзяоцзы',
    pieceName: 'Пельмень',
    treasureName: 'Золотая монетка удачи',
  },
  us_hoppin_john: {
    platterTitle: 'Горшочек удачи Хоппин-Джон',
    pieceName: 'Порция',
    treasureName: 'Счастливый пенни',
  },
  uzbekistan_sumalak_stir: {
    platterTitle: 'Казан праздничного Сумаляка',
    pieceName: 'Пиала',
    treasureName: 'Счастливый орешек',
  },
  germany_berliner_prank: {
    platterTitle: 'Поднос с берлинскими пончиками',
    pieceName: 'Пончик',
    treasureName: 'Золотой поросёнок удачи',
    prankName: 'Сюрприз с горчицей!',
  },
};

const TWO_PI = Math.PI * 2;
const normAngle = (a: number) => ((a % TWO_PI) + TWO_PI) % TWO_PI;

function angleInWedge(angle: number, start: number, sweep: number): boolean {
  const rel = normAngle(angle - start);
  return rel >= 0 && rel <= sweep;
}

function shortAngleDiff(a: number, b: number): number {
  let d = normAngle(b - a);
  if (d > Math.PI) d -= TWO_PI;
  return d;
}

function mapCamPt(
  nx: number,
  ny: number,
  w: number,
  h: number,
  arBgEnabled: boolean,
  video: HTMLVideoElement | null
) {
  if (arBgEnabled && video && video.videoWidth > 0 && video.videoHeight > 0) {
    const scale = Math.max(w / video.videoWidth, h / video.videoHeight);
    const drawW = video.videoWidth * scale;
    const drawH = video.videoHeight * scale;
    return {
      x: (w - drawW) / 2 + (1 - nx) * drawW,
      y: (h - drawH) / 2 + ny * drawH,
    };
  }
  return { x: (1 - nx) * w, y: ny * h };
}

// =========================================================================
// ILLUSTRATED 2D CAKE, KNIFE, DISHES & LIVE 1:1 ANIMATED MOUTH RENDERERS
// =========================================================================
function drawChefKnife(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale = 1,
  glow = false
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  if (glow) {
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 22;
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;
  }

  // Walnut wooden handle
  const handleGrad = ctx.createLinearGradient(-72, -10, -72, 10);
  handleGrad.addColorStop(0, '#92400e');
  handleGrad.addColorStop(0.5, '#78350f');
  handleGrad.addColorStop(1, '#451a03');
  ctx.fillStyle = handleGrad;
  ctx.beginPath();
  ctx.roundRect(-78, -9, 68, 18, 8);
  ctx.fill();

  // Brass rivets on handle
  ctx.fillStyle = '#fbbf24';
  for (const rx of [-62, -44, -26]) {
    ctx.beginPath();
    ctx.arc(rx, 0, 2.8, 0, TWO_PI);
    ctx.fill();
  }

  // Gold bolster
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-12, -11, 10, 22);

  // Gleaming curved steel blade
  const bladeGrad = ctx.createLinearGradient(0, -14, 0, 14);
  bladeGrad.addColorStop(0, '#f8fafc');
  bladeGrad.addColorStop(0.55, '#cbd5e1');
  bladeGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = bladeGrad;
  ctx.beginPath();
  ctx.moveTo(-2, -13);
  ctx.lineTo(96, -7);
  ctx.quadraticCurveTo(116, -2, 104, 11);
  ctx.lineTo(-2, 12);
  ctx.closePath();
  ctx.fill();

  // Crisp bright cutting edge highlight
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.lineTo(98, 9);
  ctx.stroke();

  ctx.restore();
}

function drawToolIcon2D(
  ctx: CanvasRenderingContext2D,
  style: string,
  x: number,
  y: number,
  angle: number,
  glow = false
) {
  if (style === 'round_cake') {
    drawChefKnife(ctx, x, y, angle, 1.05, glow);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (glow) {
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 20;
  }
  if (style === 'steamer') {
    // Red & Gold Chopsticks
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-70, -10);
    ctx.lineTo(80, -3);
    ctx.moveTo(-70, 10);
    ctx.lineTo(80, 5);
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-70, -10);
    ctx.lineTo(-42, -9);
    ctx.moveTo(-70, 10);
    ctx.lineTo(-42, 9);
    ctx.stroke();
  } else {
    // Wooden Ladle / Tongs
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-72, 0);
    ctx.lineTo(42, 0);
    ctx.stroke();
    const cupGrad = ctx.createRadialGradient(60, -4, 4, 62, 0, 24);
    cupGrad.addColorStop(0, '#d97706');
    cupGrad.addColorStop(1, '#78350f');
    ctx.fillStyle = cupGrad;
    ctx.beginPath();
    ctx.arc(62, 0, 24, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawVasilopitaCakeWedge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  R: number,
  startAngle: number,
  sweep: number,
  bitesRatio = 0 // 0 = whole slice, 0.8 = almost eaten!
) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, R, startAngle, startAngle + sweep);
  ctx.closePath();
  ctx.clip();

  // If partially bitten during FEED_MOUTH, clip out chomp scallops from the tip inward!
  if (bitesRatio > 0) {
    const midA = startAngle + sweep / 2;
    const eatenDist = R * Math.min(0.86, bitesRatio * 0.92);
    ctx.beginPath();
    ctx.rect(cx - R - 20, cy - R - 20, R * 2 + 40, R * 2 + 40);
    // Keep only the outer uneaten portion cleanly by translating clip
    const cutX = cx + Math.cos(midA) * eatenDist;
    const cutY = cy + Math.sin(midA) * eatenDist;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, startAngle, startAngle + sweep);
    ctx.lineTo(cutX, cutY);
    ctx.closePath();
    ctx.clip();
  }

  // Golden baked orange sponge fill
  const cakeGrad = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
  cakeGrad.addColorStop(0, '#fcd34d');
  cakeGrad.addColorStop(0.68, '#f59e0b');
  cakeGrad.addColorStop(0.9, '#b45309');
  cakeGrad.addColorStop(1, '#78350f');
  ctx.fillStyle = cakeGrad;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, R, startAngle, startAngle + sweep);
  ctx.closePath();
  ctx.fill();

  // Powdered sugar snow glaze over center
  const sugarGrad = ctx.createRadialGradient(cx, cy, R * 0.05, cx, cy, R * 0.82);
  sugarGrad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  sugarGrad.addColorStop(0.65, 'rgba(255, 251, 235, 0.35)');
  sugarGrad.addColorStop(1, 'rgba(255, 251, 235, 0)');
  ctx.fillStyle = sugarGrad;
  ctx.fill();

  // Toasted almonds arranged around the rim
  const almondCount = Math.max(1, Math.round((sweep / TWO_PI) * 16));
  for (let i = 0; i < almondCount; i++) {
    const a = startAngle + ((i + 0.5) / almondCount) * sweep;
    const ax = cx + Math.cos(a) * R * 0.74;
    const ay = cy + Math.sin(a) * R * 0.74;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(a);
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.075, R * 0.04, 0, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Crust border arc
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 2, startAngle, startAngle + sweep);
  ctx.stroke();

  if (bitesRatio > 0) {
    ctx.restore();
  }
  ctx.restore();
}

function drawLive2DMouth(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  widthPx: number,
  roll: number,
  openNorm: number,
  inZone: boolean,
  mouthOpen: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(roll);

  const halfW = Math.max(38, Math.min(110, widthPx * 0.62));
  const openH = Math.max(4, openNorm * halfW * 0.78);

  // Target halo ring around real mouth
  ctx.strokeStyle = inZone ? (mouthOpen ? '#4ade80' : '#fbbf24') : '#38bdf8';
  ctx.lineWidth = inZone ? 4.5 : 3;
  ctx.setLineDash(inZone ? [] : [8, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, halfW * 1.42, 0, TWO_PI);
  ctx.stroke();
  ctx.setLineDash([]);

  // Dark inner mouth cavity
  ctx.fillStyle = '#2b0710';
  ctx.beginPath();
  ctx.ellipse(0, 0, halfW * 0.88, openH, 0, 0, TWO_PI);
  ctx.fill();

  // Cute pink tongue when wide open
  if (openNorm > 0.2) {
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(0, openH * 0.55, halfW * 0.5, openH * 0.42, 0, 0, TWO_PI);
    ctx.fill();
  }

  // Gleaming white upper & lower teeth rows
  if (openNorm > 0.1) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-halfW * 0.62, -openH * 0.92, halfW * 1.24, Math.min(14, openH * 0.45), 4);
    ctx.fill();

    ctx.beginPath();
    ctx.roundRect(-halfW * 0.54, openH * 0.52, halfW * 1.08, Math.min(12, openH * 0.4), 4);
    ctx.fill();
  }

  // Sculpted Upper Lip (Cupid's Bow)
  ctx.strokeStyle = inZone ? '#fb7185' : '#e11d48';
  ctx.lineWidth = Math.max(7, halfW * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-halfW, 0);
  ctx.quadraticCurveTo(-halfW * 0.45, -openH - halfW * 0.22, 0, -openH - halfW * 0.08);
  ctx.quadraticCurveTo(halfW * 0.45, -openH - halfW * 0.22, halfW, 0);
  ctx.stroke();

  // Sculpted Lower Lip
  ctx.beginPath();
  ctx.moveTo(-halfW * 0.95, 2);
  ctx.quadraticCurveTo(0, openH + halfW * 0.28, halfW * 0.95, 2);
  ctx.stroke();

  ctx.restore();
}

const RealCutEatingTradition: React.FC<RealCutEatingTraditionProps> = ({
  country,
  tradition,
  players,
  playMode,
  allowPointerKeyboard,
  arBgEnabled,
  theme,
  lang,
  isPaused,
  detectedInputRef,
  videoElement,
  onComplete,
}) => {
  const isLight = theme === 'light';
  const isRu = lang === 'ru';
  const t = UI_STRINGS[lang];
  const baseCfg = TURN_EATING_THEMES[tradition.id] || TURN_EATING_THEMES.greece_vasilopita;
  const ruMeta = isRu ? TURN_EATING_RU[tradition.id] : undefined;
  const cfg = ruMeta
    ? {
        ...baseCfg,
        platterTitle: ruMeta.platterTitle,
        pieceName: ruMeta.pieceName,
        treasureName: ruMeta.treasureName,
        prankName: ruMeta.prankName ?? baseCfg.prankName,
      }
    : baseCfg;

  const isCake = cfg.platterStyle === 'round_cake';
  const isScoredMode = playMode !== 'collaborative';
  const activePlayers =
    players.length > 0
      ? players
      : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  // Secret coin angle hidden inside the cake before anyone cuts!
  const coinAngleRef = useRef<number>(Math.random() * TWO_PI);

  // For non-cake platters (China dumplings, Germany doughnuts, USA/Uzbekistan bowls)
  const totalPlatterItems = Math.max(6, Math.min(8, activePlayers.length));
  const [platterItems, setPlatterItems] = useState<PlatterItem[]>(() => {
    const tIdx = Math.floor(Math.random() * totalPlatterItems);
    let pIdx = -1;
    if (cfg.prankName) {
      do {
        pIdx = Math.floor(Math.random() * totalPlatterItems);
      } while (pIdx === tIdx);
    }
    return Array.from({ length: totalPlatterItems }, (_, i) => {
      const a = (i / totalPlatterItems) * TWO_PI - Math.PI / 2;
      return {
        id: i,
        rx: Math.cos(a) * 0.56,
        ry: Math.sin(a) * 0.56,
        eatenByPlayerId: null,
        eatenByName: null,
        hasTreasure: i === tIdx,
        hasPrank: i === pIdx,
      };
    });
  });

  const [cutWedges, setCutWedges] = useState<CutWedge[]>([]);
  const [turnPlayerIdx, setTurnPlayerIdx] = useState(0);
  const [stage, setStage] = useState<CutStage>('GRAB_TOOL');
  const [bitesDone, setBitesDone] = useState(0);
  const [turnElapsedMs, setTurnElapsedMs] = useState(0);
  const [records, setRecords] = useState<TurnRecord[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [treasureFinderName, setTreasureFinderName] = useState<string>(activePlayers[0].name);
  const [sliceInMouthZone, setSliceInMouthZone] = useState(false);
  const [mouthOpenNow, setMouthOpenNow] = useState(false);
  const [handVisible, setHandVisible] = useState(false);
  const [liveCutHint, setLiveCutHint] = useState<string>('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<CutStage>(stage);
  const pausedRef = useRef(isPaused);
  const allowPointerKeyboardRef = useRef(allowPointerKeyboard);
  const cutWedgesRef = useRef(cutWedges);
  const platterItemsRef = useRef(platterItems);
  const bitesRef = useRef(bitesDone);
  const turnIdxRef = useRef(turnPlayerIdx);
  const recordsRef = useRef(records);
  const turnStartRef = useRef(performance.now());
  const lastBiteAtRef = useRef(0);
  const wasMouthOpenRef = useRef(false);

  // Active custom cake cut state!
  const cut1AngleRef = useRef<number | null>(null);
  const currentWedgeRef = useRef<{ startAngle: number; sweep: number } | null>(null);
  const pickedItemIdxRef = useRef<number>(0);
  const crumbsRef = useRef<Crumb[]>([]);
  const mouseRef = useRef({ x: 0, y: 0, active: false, down: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { pausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPointerKeyboardRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);
  useEffect(() => { cutWedgesRef.current = cutWedges; }, [cutWedges]);
  useEffect(() => { platterItemsRef.current = platterItems; }, [platterItems]);
  useEffect(() => { bitesRef.current = bitesDone; }, [bitesDone]);
  useEffect(() => { turnIdxRef.current = turnPlayerIdx; }, [turnPlayerIdx]);
  useEffect(() => { recordsRef.current = records; }, [records]);

  const currentPlayer = activePlayers[turnPlayerIdx % activePlayers.length];

  const spawnCrumbs = (x: number, y: number, color: string, count = 14) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TWO_PI;
      const sp = 1.8 + Math.random() * 5.2;
      crumbsRef.current.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 1.5,
        r: 2.5 + Math.random() * 4.5,
        color,
        life: 1,
      });
    }
  };

  const finishEatingTurn = () => {
    const player = activePlayers[turnIdxRef.current % activePlayers.length];
    const elapsedSec = Math.max(0.5, (performance.now() - turnStartRef.current) / 1000);
    const speedPoints = Math.max(30, Math.round(150 - elapsedSec * 5.5));

    let foundTreasure = false;
    let gotPrank = false;
    let sliceDegrees: number | undefined;

    if (isCake && currentWedgeRef.current) {
      const w = currentWedgeRef.current;
      foundTreasure = angleInWedge(coinAngleRef.current, w.startAngle, w.sweep);
      sliceDegrees = Math.round((w.sweep * 180) / Math.PI);
      const nextWedges: CutWedge[] = [
        ...cutWedgesRef.current,
        {
          startAngle: w.startAngle,
          sweep: w.sweep,
          eatenByPlayerId: player.id,
          eatenByName: player.name,
          hasTreasure: foundTreasure,
        },
      ];
      setCutWedges(nextWedges);
      cutWedgesRef.current = nextWedges;
    } else {
      const idx = pickedItemIdxRef.current;
      const item = platterItemsRef.current[idx];
      foundTreasure = Boolean(item?.hasTreasure);
      gotPrank = Boolean(item?.hasPrank);
      const nextItems = platterItemsRef.current.map((it) =>
        it.id === idx ? { ...it, eatenByPlayerId: player.id, eatenByName: player.name } : it
      );
      setPlatterItems(nextItems);
      platterItemsRef.current = nextItems;
    }

    const rec: TurnRecord = {
      playerId: player.id,
      playerName: player.name,
      timeSec: Number(elapsedSec.toFixed(1)),
      speedPoints,
      foundTreasure,
      gotPrank,
      sliceDegrees,
    };
    const nextRecords = [...recordsRef.current, rec];
    setRecords(nextRecords);
    recordsRef.current = nextRecords;

    if (gotPrank && cfg.prankName) {
      playHitFail();
      setToastMsg(
        isRu
          ? `${cfg.prankEmoji} Ой! ${player.name} попался ${cfg.prankName}`
          : `${cfg.prankEmoji} Oh no! ${player.name} bit into the ${cfg.prankName}`
      );
    } else {
      playScoreDing();
      setToastMsg(
        isRu
          ? `⚡ ${player.name} съел(а) за ${rec.timeSec}с! (+${speedPoints} очк.)`
          : `⚡ ${player.name} finished in ${rec.timeSec}s! (+${speedPoints} speed pts)`
      );
    }
    setTimeout(() => setToastMsg(null), 2500);

    if (foundTreasure) {
      setTreasureFinderName(player.name);
      if (!isScoredMode) {
        playFireworkBoom();
        setStage('REVEAL');
        return;
      }
    }

    const allDone = isScoredMode && nextRecords.length >= activePlayers.length;
    const totalCutSweep = cutWedgesRef.current.reduce((s, w) => s + w.sweep, 0);
    const cakeAlmostEmpty = isCake && totalCutSweep > TWO_PI * 0.85;
    const platterEmpty = !isCake && platterItemsRef.current.every((i) => i.eatenByPlayerId !== null);

    if (allDone || cakeAlmostEmpty || platterEmpty) {
      // Guarantee someone wins the hidden coin at the end of Competitive round if nobody hit the random angle
      if (!nextRecords.some((r) => r.foundTreasure) && nextRecords.length > 0) {
        const lucky = nextRecords[Math.floor(Math.random() * nextRecords.length)];
        lucky.foundTreasure = true;
        setRecords([...nextRecords]);
        recordsRef.current = [...nextRecords];
        setTreasureFinderName(lucky.playerName);
        if (isCake && cutWedgesRef.current.length > 0) {
          const wIdx = nextRecords.indexOf(lucky);
          const targetW = cutWedgesRef.current[wIdx] || cutWedgesRef.current[0];
          targetW.hasTreasure = true;
          coinAngleRef.current = normAngle(targetW.startAngle + targetW.sweep / 2);
        }
      }
      playFireworkBoom();
      setStage('REVEAL');
      return;
    }

    // Rotate to next player's turn!
    setTurnPlayerIdx((p) => (p + 1) % activePlayers.length);
    setBitesDone(0);
    bitesRef.current = 0;
    cut1AngleRef.current = null;
    currentWedgeRef.current = null;
    wasMouthOpenRef.current = false;
    setTurnElapsedMs(0);
    setStage('GRAB_TOOL');
  };

  const triggerOneBite = (mx?: number, my?: number) => {
    if (stageRef.current !== 'FEED_MOUTH' || pausedRef.current) return;
    const now = performance.now();
    if (now - lastBiteAtRef.current < 260) return;
    lastBiteAtRef.current = now;

    const next = bitesRef.current + 1;
    bitesRef.current = next;
    setBitesDone(next);
    playChime(Math.min(5, next));
    if (mx !== undefined && my !== undefined) {
      spawnCrumbs(mx, my, isCake ? '#fbbf24' : '#fef3c7', 16);
    }
    if (next >= cfg.bitesPerPiece) {
      finishEatingTurn();
    }
  };

  // Spacebar accessibility shortcut (ONLY active when Mouse/Touchpad/Keyboard is toggled ON in Settings)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!allowPointerKeyboardRef.current || pausedRef.current || e.code !== 'Space') return;
      e.preventDefault();
      if (stageRef.current === 'GRAB_TOOL') {
        playChime(3);
        turnStartRef.current = performance.now();
        setStage(isCake ? 'CUT_1' : 'PICK_ITEM');
      } else if (stageRef.current === 'CUT_1') {
        // Pick an uncut angle
        let a = 0;
        for (let k = 0; k < 24; k++) {
          const cand = (k / 24) * TWO_PI;
          if (!cutWedgesRef.current.some((w) => angleInWedge(cand, w.startAngle, w.sweep))) {
            a = cand;
            break;
          }
        }
        cut1AngleRef.current = a;
        playChime(4);
        setStage('CUT_2');
      } else if (stageRef.current === 'CUT_2' && cut1AngleRef.current !== null) {
        currentWedgeRef.current = { startAngle: cut1AngleRef.current, sweep: Math.PI / 4 };
        playPerfectParry();
        setStage('GRAB_SLICE');
      } else if (stageRef.current === 'PICK_ITEM') {
        const avail = platterItemsRef.current.find((i) => i.eatenByPlayerId === null);
        if (avail) {
          pickedItemIdxRef.current = avail.id;
          playPerfectParry();
          setStage('FEED_MOUTH');
        }
      } else if (stageRef.current === 'GRAB_SLICE') {
        playChime(4);
        setStage('FEED_MOUTH');
      } else if (stageRef.current === 'FEED_MOUTH') {
        triggerOneBite(window.innerWidth / 2, window.innerHeight * 0.4);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isCake]);

  // Main 60 FPS High-Craft 2D Canvas Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let smoothHx = window.innerWidth * 0.72;
    let smoothHy = window.innerHeight * 0.55;
    let prevHx = smoothHx;
    let prevHy = smoothHy;
    let hasHand = false;

    // Live stroke tracking for REAL exact knife cutting on the cake!
    let strokeActive = false;
    let strokeMinR = 9999;
    let strokeMaxR = 0;
    let strokeAngleSumX = 0;
    let strokeAngleSumY = 0;
    let strokeTrail: { x: number; y: number }[] = [];

    let toolDwell = 0;
    let sliceDwell = 0;
    let pickDwell = 0;
    let hoveredPickId = -1;

    // Live Mouth smoothing
    let smoothMx = window.innerWidth * 0.5;
    let smoothMy = window.innerHeight * 0.4;
    let smoothMw = 90;
    let smoothMroll = 0;
    let smoothMopen = 0;
    let wasInMouthZone = false;
    let inZoneGrace = 0;

    let lastTime = performance.now();

    const onPointerMove = (e: PointerEvent) => {
      if (!allowPointerKeyboardRef.current) return;
      const r = canvas.getBoundingClientRect();
      mouseRef.current.x = e.clientX - r.left;
      mouseRef.current.y = e.clientY - r.top;
      mouseRef.current.active = true;
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!allowPointerKeyboardRef.current) return;
      onPointerMove(e);
      mouseRef.current.down = true;
    };
    const onPointerUp = () => {
      if (!allowPointerKeyboardRef.current) return;
      mouseRef.current.down = false;
    };
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const tSec = now * 0.001;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      if (pausedRef.current) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const inp = detectedInputRef.current;
      const curStage = stageRef.current;

      if (isScoredMode && curStage !== 'GRAB_TOOL' && curStage !== 'REVEAL') {
        setTurnElapsedMs(now - turnStartRef.current);
      }

      // 1. Track Hand (Webcam HandLandmarker -> Pose Wrist -> Mouse Fallback)
      let rawHx: number | null = null;
      let rawHy: number | null = null;
      let isPinch = false;

      if (inp?.landmarks && inp.landmarks.length > 0) {
        const hand = inp.landmarks[0];
        const pt = hand[9] || hand[8] || hand[0];
        if (pt) {
          const sp = mapCamPt(pt.x, pt.y, w, h, arBgEnabled, videoElement);
          rawHx = sp.x;
          rawHy = sp.y;
          const g = inp.gestures?.[0];
          isPinch = g === GestureType.CLOSED_FIST || g === GestureType.OK_SIGN;
        }
      } else if (inp?.poses?.[0]) {
        const lw = inp.poses[0][15];
        const rw = inp.poses[0][16];
        const best = (rw?.visibility ?? 0) > (lw?.visibility ?? 0) ? rw : lw;
        if (best && (best.visibility ?? 0) > 0.45) {
          const sp = mapCamPt(best.x, best.y, w, h, arBgEnabled, videoElement);
          rawHx = sp.x;
          rawHy = sp.y;
        }
      } else if (allowPointerKeyboardRef.current && mouseRef.current.active) {
        rawHx = mouseRef.current.x;
        rawHy = mouseRef.current.y;
        isPinch = mouseRef.current.down;
      }

      if (rawHx !== null && rawHy !== null) {
        prevHx = smoothHx;
        prevHy = smoothHy;
        if (!hasHand) {
          smoothHx = rawHx;
          smoothHy = rawHy;
          hasHand = true;
        } else {
          smoothHx += (rawHx - smoothHx) * 0.38;
          smoothHy += (rawHy - smoothHy) * 0.38;
        }
        setHandVisible(true);
      } else {
        setHandVisible(false);
      }

      // 2. Track Real Mouth for FEED_MOUTH
      const isMouthOpen = Boolean(inp?.mouthOpen);
      setMouthOpenNow(isMouthOpen);

      let targetMx = w * 0.5;
      let targetMy = h * 0.42;
      let targetMw = 100;
      let targetMroll = 0;

      if (inp?.faceLandmarks?.[13] && inp?.faceLandmarks?.[14]) {
        const fl = inp.faceLandmarks;
        const pT = mapCamPt(fl[13].x, fl[13].y, w, h, arBgEnabled, videoElement);
        const pB = mapCamPt(fl[14].x, fl[14].y, w, h, arBgEnabled, videoElement);
        targetMx = (pT.x + pB.x) * 0.5;
        targetMy = (pT.y + pB.y) * 0.5;
        if (fl[61] && fl[291]) {
          const pL = mapCamPt(fl[61].x, fl[61].y, w, h, arBgEnabled, videoElement);
          const pR = mapCamPt(fl[291].x, fl[291].y, w, h, arBgEnabled, videoElement);
          targetMw = Math.max(60, Math.min(200, Math.hypot(pR.x - pL.x, pR.y - pL.y) * 1.15));
          const dx = pR.x >= pL.x ? pR.x - pL.x : pL.x - pR.x;
          const dy = pR.x >= pL.x ? pR.y - pL.y : pL.y - pR.y;
          targetMroll = Math.atan2(dy, dx);
        }
      }
      smoothMx += (targetMx - smoothMx) * 0.4;
      smoothMy += (targetMy - smoothMy) * 0.4;
      smoothMw += (targetMw - smoothMw) * 0.3;
      smoothMroll += (targetMroll - smoothMroll) * 0.3;
      const rawOpen = Math.max(0, Math.min(1.25, ((inp?.mouthRatio ?? 0) - 0.03) * 2.6));
      smoothMopen += (rawOpen - smoothMopen) * 0.45;

      // =========================================================================
      // PHASE A: CENTERED 2D REAL-CUT CAKE / PLATTER TABLETOP
      // =========================================================================
      if (curStage !== 'FEED_MOUTH') {
        // Warm tabletop dim so the centered 2D cake pops crisply (camera subtly visible behind or warm dark wood)
        ctx.fillStyle = arBgEnabled ? 'rgba(9, 13, 28, 0.72)' : 'rgba(15, 23, 42, 0.92)';
        ctx.fillRect(0, 0, w, h);

        const cx = w * 0.48;
        const cy = h * 0.54;
        const cakeR = Math.min(w * 0.27, h * 0.31, 225);
        const plateR = cakeR * 1.18;
        const toolHomeX = Math.min(w - 115, cx + plateR + 95);
        const toolHomeY = cy + 15;

        // Ceramic Festive Platter with Soft Drop Shadow
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 30;
        ctx.shadowOffsetY = 12;
        const plateGrad = ctx.createRadialGradient(cx - plateR * 0.2, cy - plateR * 0.2, 20, cx, cy, plateR);
        plateGrad.addColorStop(0, '#ffffff');
        plateGrad.addColorStop(0.84, '#e2e8f0');
        plateGrad.addColorStop(1, '#cbd5e1');
        ctx.fillStyle = plateGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, plateR, 0, TWO_PI);
        ctx.fill();
        ctx.restore();

        // Gold ornamental platter rim
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, plateR * 0.94, 0, TWO_PI);
        ctx.stroke();

        if (isCake) {
          // 1. Draw the FULL uncut cake, then carve out empty white gaps for every already-eaten wedge!
          drawVasilopitaCakeWedge(ctx, cx, cy, cakeR, 0, TWO_PI, 0);

          // Erase already-eaten wedges (showing empty ceramic plate + scattered crumbs!)
          for (const ew of cutWedgesRef.current) {
            ctx.save();
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, cakeR + 3, ew.startAngle, ew.startAngle + ew.sweep);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(148,163,184,0.45)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Label who ate that wedge!
            const midA = ew.startAngle + ew.sweep / 2;
            ctx.fillStyle = '#475569';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(
              ew.eatenByName,
              cx + Math.cos(midA) * cakeR * 0.56,
              cy + Math.sin(midA) * cakeR * 0.56
            );
            ctx.restore();
          }

          // Festive "2027" powdered-sugar icing centerpiece
          ctx.save();
          ctx.fillStyle = 'rgba(120, 53, 15, 0.85)';
          ctx.font = `bold ${Math.round(cakeR * 0.2)}px Georgia, serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('2027', cx, cy);
          ctx.restore();

          // On REVEAL, show gleaming Golden Flouri Coin right inside the winning wedge!
          if (curStage === 'REVEAL') {
            const coinX = cx + Math.cos(coinAngleRef.current) * cakeR * 0.55;
            const coinY = cy + Math.sin(coinAngleRef.current) * cakeR * 0.55;
            ctx.save();
            ctx.shadowColor = '#facc15';
            ctx.shadowBlur = 24;
            ctx.fillStyle = '#facc15';
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(coinX, coinY, 24 + Math.sin(tSec * 6) * 3, 0, TWO_PI);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#78350f';
            ctx.font = 'bold 20px serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('★', coinX, coinY + 1);
            ctx.restore();
          }

          // Draw Cut #1 permanent dark sliced seam if already made!
          if (cut1AngleRef.current !== null && (curStage === 'CUT_2' || curStage === 'GRAB_SLICE')) {
            const a1 = cut1AngleRef.current;
            ctx.save();
            ctx.strokeStyle = '#451a03';
            ctx.lineWidth = 6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(a1) * cakeR, cy + Math.sin(a1) * cakeR);
            ctx.stroke();
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }

          // ======================================================
          // REAL INTERACTIVE KNIFE CUTTING LOGIC (CUT_1 & CUT_2)
          // ======================================================
          if (curStage === 'CUT_1' || curStage === 'CUT_2') {
            const dx = smoothHx - cx;
            const dy = smoothHy - cy;
            const distFromCenter = Math.hypot(dx, dy);
            const curAngle = normAngle(Math.atan2(dy, dx));
            const speed = Math.hypot(smoothHx - prevHx, smoothHy - prevHy);
            const inAlreadyEaten = cutWedgesRef.current.some((ew) =>
              angleInWedge(curAngle, ew.startAngle, ew.sweep)
            );

            // Live wedge preview during CUT_2 so player sees the EXACT slice they're about to cut!
            if (curStage === 'CUT_2' && cut1AngleRef.current !== null && distFromCenter < cakeR * 1.25) {
              const diff = shortAngleDiff(cut1AngleRef.current, curAngle);
              const absDiff = Math.abs(diff);
              if (absDiff >= 0.35 && absDiff <= 2.1) {
                const sA = diff >= 0 ? cut1AngleRef.current : curAngle;
                const sw = absDiff;
                ctx.save();
                ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 3;
                ctx.setLineDash([8, 6]);
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.arc(cx, cy, cakeR, sA, sA + sw);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.restore();

                const deg = Math.round((sw * 180) / Math.PI);
                setLiveCutHint(
                  isRu
                    ? `Кусочек ~${deg}° — проведите ножом от центра к краю!`
                    : `~${deg}° slice — slice cleanly from center to crust!`
                );
              } else {
                setLiveCutHint(
                  isRu
                    ? 'Отведите нож чуть в сторону от 1-го разреза!'
                    : 'Move knife further from Cut #1 to size your slice!'
                );
              }
            }

            // Detect real blade slicing across the cake!
            if (hasHand && distFromCenter <= cakeR * 1.05 && !inAlreadyEaten) {
              if (!strokeActive && speed > 1.2) {
                strokeActive = true;
                strokeMinR = distFromCenter;
                strokeMaxR = distFromCenter;
                strokeAngleSumX = 0;
                strokeAngleSumY = 0;
                strokeTrail = [{ x: smoothHx, y: smoothHy }];
              }
              if (strokeActive) {
                strokeMinR = Math.min(strokeMinR, distFromCenter);
                strokeMaxR = Math.max(strokeMaxR, distFromCenter);
                if (distFromCenter > cakeR * 0.2) {
                  strokeAngleSumX += Math.cos(curAngle);
                  strokeAngleSumY += Math.sin(curAngle);
                }
                strokeTrail.push({ x: smoothHx, y: smoothHy });
                if (strokeTrail.length > 45) strokeTrail.shift();

                if (speed > 2.5 && Math.random() < 0.45) {
                  spawnCrumbs(smoothHx, smoothHy, '#fde68a', 2);
                }

                // Draw LIVE real cut slit right along the player's knife trail!
                if (strokeTrail.length > 1) {
                  ctx.save();
                  ctx.strokeStyle = '#451a03';
                  ctx.lineWidth = 7;
                  ctx.lineCap = 'round';
                  ctx.lineJoin = 'round';
                  ctx.beginPath();
                  ctx.moveTo(strokeTrail[0].x, strokeTrail[0].y);
                  for (let i = 1; i < strokeTrail.length; i++) {
                    ctx.lineTo(strokeTrail[i].x, strokeTrail[i].y);
                  }
                  ctx.stroke();

                  ctx.strokeStyle = '#38bdf8';
                  ctx.lineWidth = 2.5;
                  ctx.stroke();
                  ctx.restore();
                }

                // Did the player's cut span cleanly from inner cake out toward the crust?
                const span = strokeMaxR - strokeMinR;
                if (span >= cakeR * 0.56 && strokeMaxR >= cakeR * 0.72) {
                  const finalAngle = normAngle(Math.atan2(strokeAngleSumY, strokeAngleSumX));
                  strokeActive = false;
                  strokeTrail = [];

                  if (curStage === 'CUT_1') {
                    cut1AngleRef.current = finalAngle;
                    playChime(4);
                    spawnCrumbs(
                      cx + Math.cos(finalAngle) * cakeR * 0.6,
                      cy + Math.sin(finalAngle) * cakeR * 0.6,
                      '#fbbf24',
                      18
                    );
                    setStage('CUT_2');
                  } else if (curStage === 'CUT_2' && cut1AngleRef.current !== null) {
                    const diff = shortAngleDiff(cut1AngleRef.current, finalAngle);
                    const absDiff = Math.abs(diff);
                    if (absDiff >= 0.35 && absDiff <= 2.3) {
                      const sA = diff >= 0 ? cut1AngleRef.current : finalAngle;
                      currentWedgeRef.current = { startAngle: sA, sweep: absDiff };
                      playPerfectParry();
                      const midA = sA + absDiff / 2;
                      spawnCrumbs(
                        cx + Math.cos(midA) * cakeR * 0.65,
                        cy + Math.sin(midA) * cakeR * 0.65,
                        '#fde047',
                        26
                      );
                      setLiveCutHint('');
                      setStage('GRAB_SLICE');
                    } else {
                      playHitFail();
                    }
                  }
                }
              }
            } else {
              strokeActive = false;
              strokeTrail = [];
            }

            // Helpful animated pulsing center dot on CUT_1
            if (curStage === 'CUT_1') {
              ctx.save();
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
              ctx.lineWidth = 3;
              ctx.setLineDash([6, 6]);
              ctx.beginPath();
              ctx.arc(cx, cy, 24 + Math.sin(tSec * 5) * 4, 0, TWO_PI);
              ctx.stroke();
              ctx.restore();
            }
          }

          // ======================================================
          // GRAB_SLICE: Player's EXACT Custom-Cut Wedge Slides Out!
          // ======================================================
          if (curStage === 'GRAB_SLICE' && currentWedgeRef.current) {
            const cwWedge = currentWedgeRef.current;
            const midA = cwWedge.startAngle + cwWedge.sweep / 2;
            const slideDist = 36 + Math.sin(tSec * 5) * 6;
            const ox = cx + Math.cos(midA) * slideDist;
            const oy = cy + Math.sin(midA) * slideDist;

            // Show empty gap where the carved slice came from!
            ctx.save();
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, cakeR + 2, cwWedge.startAngle, cwWedge.startAngle + cwWedge.sweep);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            // Draw the separated carved wedge glowing & ready to grab!
            ctx.save();
            ctx.shadowColor = '#fde047';
            ctx.shadowBlur = 24;
            drawVasilopitaCakeWedge(ctx, ox, oy, cakeR, cwWedge.startAngle, cwWedge.sweep, 0);
            ctx.restore();

            const grabCenterX = ox + Math.cos(midA) * cakeR * 0.56;
            const grabCenterY = oy + Math.sin(midA) * cakeR * 0.56;

            ctx.save();
            ctx.strokeStyle = sliceDwell > 0.1 ? '#4ade80' : '#38bdf8';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(grabCenterX, grabCenterY, 38 + Math.sin(tSec * 6) * 4, 0, TWO_PI);
            ctx.stroke();
            ctx.restore();

            if (hasHand && Math.hypot(smoothHx - grabCenterX, smoothHy - grabCenterY) < 88) {
              sliceDwell += dt * (isPinch ? 3.5 : 2.1);
              if (sliceDwell >= 0.35) {
                sliceDwell = 0;
                playChime(4);
                wasMouthOpenRef.current = false;
                setStage('FEED_MOUTH');
              }
            } else {
              sliceDwell = Math.max(0, sliceDwell - dt * 1.5);
            }
          }
        } else {
          // Non-cake illustrated 2D dishes (China Jiǎozi, Germany Berliner, USA/Uzbekistan Bowls)
          const dishGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, cakeR);
          if (cfg.platterStyle === 'steamer') {
            dishGrad.addColorStop(0, '#e9c48c');
            dishGrad.addColorStop(1, '#b47b3c');
          } else if (cfg.platterStyle === 'pot' || cfg.platterStyle === 'cauldron') {
            dishGrad.addColorStop(0, tradition.id === 'uzbekistan_sumalak_stir' ? '#d97706' : '#65a30d');
            dishGrad.addColorStop(1, '#451a03');
          } else {
            dishGrad.addColorStop(0, '#f8fafc');
            dishGrad.addColorStop(1, '#cbd5e1');
          }
          ctx.fillStyle = dishGrad;
          ctx.beginPath();
          ctx.arc(cx, cy, cakeR, 0, TWO_PI);
          ctx.fill();

          let foundHover = -1;
          for (const it of platterItemsRef.current) {
            if (it.eatenByPlayerId !== null) continue;
            const ix = cx + it.rx * cakeR;
            const iy = cy + it.ry * cakeR;
            const hovering =
              curStage === 'PICK_ITEM' && hasHand && Math.hypot(smoothHx - ix, smoothHy - iy) < 58;
            if (hovering) foundHover = it.id;

            ctx.save();
            ctx.fillStyle = hovering ? 'rgba(74,222,128,0.28)' : 'rgba(15,23,42,0.25)';
            ctx.strokeStyle = hovering ? '#4ade80' : '#fbbf24';
            ctx.lineWidth = hovering ? 4 : 2;
            ctx.beginPath();
            ctx.arc(ix, iy, hovering ? 42 : 36, 0, TWO_PI);
            ctx.fill();
            ctx.stroke();
            ctx.font = '44px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(cfg.pieceEmoji, ix, iy);
            ctx.restore();
          }

          if (curStage === 'PICK_ITEM') {
            if (foundHover !== -1) {
              if (hoveredPickId !== foundHover) {
                hoveredPickId = foundHover;
                pickDwell = 0;
              }
              pickDwell += dt * (isPinch ? 3.5 : 2.1);
              if (pickDwell >= 0.35) {
                pickDwell = 0;
                pickedItemIdxRef.current = foundHover;
                playPerfectParry();
                wasMouthOpenRef.current = false;
                setStage('FEED_MOUTH');
              }
            } else {
              hoveredPickId = -1;
              pickDwell = 0;
            }
          }
        }

        // Draw Tool (Resting beside Platter on GRAB_TOOL, or attached directly to Player's Hand during CUT/PICK!)
        if (curStage === 'GRAB_TOOL') {
          ctx.save();
          ctx.strokeStyle = toolDwell > 0.05 ? '#4ade80' : '#fbbf24';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(toolHomeX, toolHomeY, 64 + Math.sin(tSec * 5.5) * 6, 0, TWO_PI);
          ctx.stroke();
          ctx.restore();

          drawToolIcon2D(ctx, cfg.platterStyle, toolHomeX, toolHomeY, -0.45 + Math.sin(tSec * 2.5) * 0.08, true);

          if (hasHand && Math.hypot(smoothHx - toolHomeX, smoothHy - toolHomeY) < 92) {
            toolDwell += dt * (isPinch ? 3.5 : 2.0);
            if (toolDwell >= 0.35) {
              toolDwell = 0;
              playChime(3);
              turnStartRef.current = performance.now();
              setTurnElapsedMs(0);
              setStage(isCake ? 'CUT_1' : 'PICK_ITEM');
            }
          } else {
            toolDwell = Math.max(0, toolDwell - dt * 1.5);
          }
        } else if (curStage === 'CUT_1' || curStage === 'CUT_2' || curStage === 'PICK_ITEM') {
          const vx = smoothHx - prevHx;
          const vy = smoothHy - prevHy;
          const tilt = -0.55 + Math.max(-0.6, Math.min(0.6, vy * 0.04 - vx * 0.02));
          drawToolIcon2D(ctx, cfg.platterStyle, smoothHx, smoothHy, tilt, false);
        }
      }

      // =========================================================================
      // PHASE B: FEED YOUR EXACT CUT PIECE TO LIVE 1:1 ANIMATED MOUTH ON YOUR FACE!
      // =========================================================================
      if (curStage === 'FEED_MOUTH') {
        const holdRadius = Math.max(130, Math.min(w, h) * 0.19);
        let inZone = false;
        if (rawHx !== null && rawHy !== null) {
          inZone = Math.hypot(rawHx - smoothMx, rawHy - smoothMy) < holdRadius;
          if (inZone) {
            wasInMouthZone = true;
            inZoneGrace = 0.4;
          } else {
            wasInMouthZone = false;
            inZoneGrace = 0;
          }
        } else if (wasInMouthZone && inZoneGrace > 0) {
          inZoneGrace -= dt;
          inZone = true;
        } else {
          wasInMouthZone = false;
        }
        setSliceInMouthZone(inZone);

        // Draw Live 1:1 Animated 2D Mouth locked directly onto your real face!
        drawLive2DMouth(ctx, smoothMx, smoothMy, smoothMw, smoothMroll, smoothMopen, inZone, isMouthOpen);

        // Draw YOUR EXACT CUSTOM-CUT SLICE (or Dish Piece) right on your hand!
        if (hasHand) {
          const biteRatio = bitesRef.current / cfg.bitesPerPiece;
          ctx.save();
          ctx.translate(smoothHx, smoothHy);
          if (isCake && currentWedgeRef.current) {
            const cwW = currentWedgeRef.current;
            const midA = cwW.startAngle + cwW.sweep / 2;
            ctx.rotate(-midA - Math.PI / 2);
            const sliceR = 128;
            drawVasilopitaCakeWedge(
              ctx,
              0,
              sliceR * 0.55,
              sliceR,
              cwW.startAngle,
              cwW.sweep,
              biteRatio
            );
          } else {
            const s = Math.max(0.4, 1 - biteRatio * 0.6);
            ctx.scale(s, s);
            ctx.font = '84px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(cfg.pieceEmoji, 0, 0);
          }
          ctx.restore();
        }

        // Bite Progress Bar cleanly below your live animated mouth
        const barW = 164;
        const barX = smoothMx - barW / 2;
        const barY = smoothMy + Math.max(66, smoothMw * 0.85);
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
        ctx.beginPath();
        ctx.roundRect(barX - 8, barY - 6, barW + 16, 36, 12);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, 10, 5);
        ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW * (bitesRef.current / cfg.bitesPerPiece), 10, 5);
        ctx.fill();
        ctx.fillStyle = inZone ? (isMouthOpen ? '#4ade80' : '#fde047') : '#38bdf8';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          `${bitesRef.current}/${cfg.bitesPerPiece} · ${
            inZone
              ? isMouthOpen
                ? isRu
                  ? 'ЗАКРОЙТЕ РОТ!'
                  : 'CLOSE MOUTH!'
                : isRu
                ? 'ОТКРОЙТЕ РОТ 😮'
                : 'OPEN WIDE 😮'
              : isRu
              ? 'ДЕРЖИТЕ У РТА!'
              : 'HOLD AT MOUTH!'
          }`,
          smoothMx,
          barY + 23
        );
        ctx.restore();

        if (inZone) {
          if (isMouthOpen && !wasMouthOpenRef.current) {
            wasMouthOpenRef.current = true;
          } else if (!isMouthOpen && wasMouthOpenRef.current) {
            wasMouthOpenRef.current = false;
            triggerOneBite(smoothMx, smoothMy);
          }
        } else {
          wasMouthOpenRef.current = false;
        }
      }

      // Draw Crisp Hand Cursor Ring
      if (hasHand && curStage !== 'REVEAL') {
        ctx.save();
        ctx.strokeStyle = isPinch ? '#4ade80' : '#38bdf8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(smoothHx, smoothHy, 20, 0, TWO_PI);
        ctx.stroke();
        ctx.fillStyle = 'rgba(56,189,248,0.22)';
        ctx.fill();
        ctx.restore();
      }

      // Update & Draw Flying Crumbs
      for (let i = crumbsRef.current.length - 1; i >= 0; i--) {
        const c = crumbsRef.current[i];
        c.x += c.vx;
        c.y += c.vy;
        c.vy += 0.22;
        c.life -= 0.028;
        if (c.life <= 0) {
          crumbsRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = c.life;
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
    };
  }, [tradition.id, arBgEnabled, isCake, videoElement]);

  const handleFinishReveal = () => {
    if (isScoredMode) {
      const results: PlayerResult[] = activePlayers.map((p) => {
        const pRecs = records.filter((r) => r.playerId === p.id);
        const score = pRecs.reduce(
          (sum, r) => sum + r.speedPoints + (r.foundTreasure ? cfg.treasureBonus : 0),
          0
        );
        return { id: p.id, name: p.name, score };
      });
      onComplete(results);
    } else {
      const blessing = tradition.blessingTemplate.replace('{player}', treasureFinderName);
      onComplete(undefined, blessing);
    }
  };

  const getStepInstruction = () => {
    if (stage === 'GRAB_TOOL') {
      return isCake
        ? isRu
          ? '1. Поднесите руку к Ножу справа, чтобы взять его!'
          : '1. Reach your hand onto the Cake Knife on the right to grab it!'
        : isRu
        ? '1. Возьмите прибор справа движением руки!'
        : '1. Reach your hand onto the tool on the right to grab it!';
    }
    if (stage === 'CUT_1') {
      return isRu
        ? '2. Сделайте 1-й разрез: проведите ножом через пирог от центра к краю в ЛЮБОМ месте!'
        : '2. Make Cut #1: Slice with the knife from the center to the edge ANYWHERE you want!';
    }
    if (stage === 'CUT_2') {
      return (
        liveCutHint ||
        (isRu
          ? '3. Сделайте 2-й разрез, чтобы вырезать кусочек нужного вам размера!'
          : '3. Make Cut #2 at any angle to carve your exact slice size!')
      );
    }
    if (stage === 'PICK_ITEM') {
      return isRu
        ? `2. Выберите любой ${cfg.pieceName.toLowerCase()} на блюде!`
        : `2. Pick any ${cfg.pieceName.toLowerCase()} from the dish!`;
    }
    if (stage === 'GRAB_SLICE') {
      return isRu
        ? '4. Возьмите свой вырезанный кусочек пирога рукой!'
        : '4. Grab your custom-cut slice of pie with your hand!';
    }
    if (stage === 'FEED_MOUTH') {
      return sliceInMouthZone
        ? mouthOpenNow
          ? isRu
            ? `😮 ЗАКРОЙТЕ РОТ, ЧТОБЫ ПРОЖЕВАТЬ! (${bitesDone}/${cfg.bitesPerPiece})`
            : `😮 CLOSE YOUR MOUTH TO CHEW! (${bitesDone}/${cfg.bitesPerPiece})`
          : isRu
          ? `ДЕРЖИТЕ У РТА · ОТКРОЙТЕ РОТ ШИРЕ! (${bitesDone}/${cfg.bitesPerPiece})`
          : `HOLD AT MOUTH · OPEN WIDE! (${bitesDone}/${cfg.bitesPerPiece})`
        : isRu
        ? '5. Поднесите и ДЕРЖИТЕ свой кусочек прямо у рта на вашем лице!'
        : '5. Bring & HOLD your cut slice right at the live mouth on your face!';
    }
    return '';
  };

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* Interactive 2D Real-Cut Cake & Live-Mouth Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full z-10 cursor-pointer" />

      {/* Top Step-by-Step Guide Bar */}
      {stage !== 'REVEAL' && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 w-[94%] max-w-2xl">
          <div className="flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-slate-950/88 border border-amber-400/65 backdrop-blur-md shadow-xl text-white">
            <span className="font-bold text-amber-300 text-xs md:text-sm">
              {currentPlayer.name}
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-xs md:text-sm font-semibold">{getStepInstruction()}</span>
            {isScoredMode && stage !== 'GRAB_TOOL' && (
              <span className="ml-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 font-mono text-xs flex items-center gap-1">
                <Timer size={12} />
                {(turnElapsedMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-[10px] font-mono">
            {(isCake
              ? (['GRAB_TOOL', 'CUT_1', 'CUT_2', 'GRAB_SLICE', 'FEED_MOUTH'] as CutStage[])
              : (['GRAB_TOOL', 'PICK_ITEM', 'FEED_MOUTH'] as CutStage[])
            ).map((st, idx) => (
              <span
                key={st}
                className={`px-2.5 py-0.5 rounded-full border ${
                  stage === st
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold'
                    : 'bg-slate-950/75 text-slate-300 border-slate-700'
                }`}
              >
                {idx + 1}.{' '}
                {st === 'GRAB_TOOL'
                  ? isCake
                    ? isRu
                      ? 'Нож'
                      : 'Knife'
                    : isRu
                    ? 'Прибор'
                    : 'Tool'
                  : st === 'CUT_1'
                  ? isRu
                    ? 'Разрез 1'
                    : 'Cut #1'
                  : st === 'CUT_2'
                  ? isRu
                    ? 'Разрез 2'
                    : 'Cut #2'
                  : st === 'PICK_ITEM'
                  ? isRu
                    ? 'Выбор'
                    : 'Pick'
                  : st === 'GRAB_SLICE'
                  ? isRu
                    ? 'Взять'
                    : 'Grab'
                  : isRu
                  ? 'Есть!'
                  : 'Eat!'}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Hand Status + Accessible Shortcut */}
      {stage !== 'REVEAL' && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5">
          <div className="px-3.5 py-1.5 rounded-full bg-slate-950/85 border border-slate-700 text-xs font-mono text-slate-300 flex items-center gap-1.5">
            <Hand size={13} className={handVisible ? 'text-emerald-400' : 'text-amber-400'} />
            <span>
              {handVisible
                ? isRu
                  ? 'Рука в кадре'
                  : 'Hand Tracked'
                : allowPointerKeyboard
                ? isRu
                  ? 'Поднимите руку (или мышь)'
                  : 'Raise Hand (or Mouse)'
                : isRu
                ? 'Поднимите руку перед камерой'
                : 'Raise Hand on Camera'}
            </span>
          </div>
          {allowPointerKeyboard && stage === 'FEED_MOUTH' && (
            <button
              type="button"
              onClick={() => triggerOneBite(window.innerWidth / 2, window.innerHeight * 0.4)}
              className="px-4 py-1.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg"
            >
              {t.chompBite} (Space)
            </button>
          )}
        </div>
      )}

      {/* Floating Toast */}
      {toastMsg && (
        <div className="fixed bottom-5 left-5 z-50 px-5 py-2.5 rounded-full bg-slate-950/92 border border-amber-400 text-amber-200 font-bold text-sm shadow-2xl animate-fade-in-up">
          {toastMsg}
        </div>
      )}

      {/* GRAND REVEAL OVERLAY */}
      {stage === 'REVEAL' && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-end pb-8 px-4 bg-slate-950/45 pointer-events-auto overflow-y-auto">
          <div className="max-w-xl w-full text-center space-y-4 animate-fade-in-up">
            <div className="text-6xl animate-bounce">{cfg.treasureEmoji}</div>
            <h2 className="text-4xl md:text-5xl font-christmas gold-text drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
              {treasureFinderName} {t.foundTreasurePrefix} {cfg.treasureName}!
            </h2>

            {isScoredMode ? (
              <div
                className={`rounded-3xl border p-5 shadow-2xl space-y-3 backdrop-blur-md ${
                  isLight
                    ? 'bg-white/95 border-amber-300 text-slate-900'
                    : 'bg-slate-950/88 border-amber-400/50 text-white'
                }`}
              >
                <div className="flex items-center justify-center gap-2 text-amber-400 font-bold text-xs uppercase tracking-wider">
                  <Trophy size={15} />
                  <span>{t.speedBonusResults}</span>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {records
                    .slice()
                    .sort(
                      (a, b) =>
                        b.speedPoints +
                        (b.foundTreasure ? cfg.treasureBonus : 0) -
                        (a.speedPoints + (a.foundTreasure ? cfg.treasureBonus : 0))
                    )
                    .map((rec, i) => {
                      const total = rec.speedPoints + (rec.foundTreasure ? cfg.treasureBonus : 0);
                      return (
                        <div
                          key={`${rec.playerId}-${i}`}
                          className={`flex items-center justify-between px-4 py-2.5 rounded-xl border ${
                            rec.foundTreasure
                              ? isLight
                                ? 'bg-amber-50 border-amber-400'
                                : 'bg-amber-500/20 border-amber-400'
                              : isLight
                              ? 'bg-slate-50 border-slate-200'
                              : 'bg-slate-900 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 text-left">
                            <span className="font-mono text-slate-400 font-bold">#{i + 1}</span>
                            <div>
                              <div className="font-bold text-sm">
                                {rec.playerName}{' '}
                                {rec.foundTreasure && (
                                  <span className="ml-1 text-[11px] px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-bold">
                                    {cfg.treasureEmoji} +{cfg.treasureBonus}{' '}
                                    {isRu ? 'БОНУС!' : 'COIN BONUS!'}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono">
                                {isRu
                                  ? `Время: ${rec.timeSec}с · Скорость: +${rec.speedPoints}${rec.sliceDegrees ? ` · Кусок: ${rec.sliceDegrees}°` : ''}`
                                  : `Time: ${rec.timeSec}s · Speed: +${rec.speedPoints} pts${rec.sliceDegrees ? ` · Slice: ${rec.sliceDegrees}°` : ''}`}
                              </div>
                            </div>
                          </div>
                          <div className="font-mono text-xl font-bold text-amber-500">
                            +{total}
                          </div>
                        </div>
                      );
                    })}
                </div>

                <Button onClick={handleFinishReveal} className="w-full text-lg py-3.5">
                  {t.saveScoresBtn}
                </Button>
              </div>
            ) : (
              <div
                className={`rounded-3xl border p-6 shadow-2xl space-y-4 backdrop-blur-md ${
                  isLight
                    ? 'bg-white/95 border-emerald-300 text-slate-900'
                    : 'bg-slate-950/88 border-emerald-400/50 text-white'
                }`}
              >
                <div className="inline-flex items-center gap-2 text-emerald-500 font-bold text-xs uppercase tracking-widest">
                  <Sparkles size={15} />
                  <span>
                    {country.name} · {t.newYearFortune}
                  </span>
                </div>
                <p className="text-lg md:text-xl leading-relaxed">
                  {tradition.blessingTemplate.replace('{player}', treasureFinderName)}
                </p>
                <Button onClick={handleFinishReveal} className="w-full text-lg py-3.5">
                  {t.finishTraditionBtn}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default RealCutEatingTradition;
