import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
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

type EatingStage = 'GRAB_TOOL' | 'CUT_OR_PICK' | 'GRAB_SLICE' | 'FEED_MOUTH' | 'REVEAL';

interface ThreeEatingTraditionProps {
  country: CountryTradition;
  tradition: TraditionItem;
  players: PlayerProfile[];
  playMode: PlayMode;
  hardwareMode: InputHardwareMode;
  arBgEnabled: boolean;
  theme: ThemeMode;
  lang: LanguageCode;
  isPaused: boolean;
  detectedInputRef: React.MutableRefObject<DetectedInput | null>;
  videoElement: HTMLVideoElement | null;
  onComplete: (results?: PlayerResult[], blessingText?: string) => void;
}

interface PieceSlot {
  index: number;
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
    pieceName: 'Ложка удачи',
    treasureName: 'Счастливый пенни',
  },
  uzbekistan_sumalak_stir: {
    platterTitle: 'Казан праздничного Сумаляка',
    pieceName: 'Порция',
    treasureName: 'Счастливый орешек',
  },
  germany_berliner_prank: {
    platterTitle: 'Поднос с берлинскими пончиками',
    pieceName: 'Пончик',
    treasureName: 'Золотой поросёнок удачи',
    prankName: 'Сюрприз с горчицей!',
  },
};

// Build a real 3D pie-wedge slice mesh (crust + golden orange sponge + powdered sugar frosting)
function createCakeWedgeMesh(
  startAngle: number,
  wedgeAngle: number,
  radius: number,
  height: number
): THREE.Group {
  const group = new THREE.Group();
  const gap = 0.03;
  const a0 = startAngle + gap;
  const a1 = startAngle + wedgeAngle - gap;

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  const segs = 12;
  for (let i = 0; i <= segs; i++) {
    const a = a0 + ((a1 - a0) * i) / segs;
    shape.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
  }
  shape.closePath();

  // Sponge body
  const extrudeGeom = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  extrudeGeom.rotateX(-Math.PI / 2);

  const cakeMat = new THREE.MeshStandardMaterial({
    color: 0xe6952e,
    roughness: 0.58,
    metalness: 0.05,
  });
  const cakeMesh = new THREE.Mesh(extrudeGeom, cakeMat);
  group.add(cakeMesh);

  // Powdered sugar top glaze
  const topGeom = new THREE.ShapeGeometry(shape);
  topGeom.rotateX(-Math.PI / 2);
  const icingMat = new THREE.MeshStandardMaterial({
    color: 0xfff8eb,
    roughness: 0.75,
    metalness: 0.0,
  });
  const topMesh = new THREE.Mesh(topGeom, icingMat);
  topMesh.position.y = height + 0.045;
  group.add(topMesh);

  // Toasted almond garnish on outer rim
  const midA = (a0 + a1) / 2;
  const almondGeom = new THREE.SphereGeometry(0.11, 10, 8);
  almondGeom.scale(1.5, 0.45, 0.85);
  const almondMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.4 });
  const almond = new THREE.Mesh(almondGeom, almondMat);
  almond.position.set(
    Math.cos(midA) * radius * 0.65,
    height + 0.08,
    -Math.sin(midA) * radius * 0.65
  );
  almond.rotation.y = midA;
  group.add(almond);

  return group;
}

// Build a gleaming 3D Cake Knife (metallic blade + riveted walnut handle)
function createKnifeMesh(): THREE.Group {
  const knife = new THREE.Group();

  // Handle
  const handleGeom = new THREE.CylinderGeometry(0.085, 0.1, 0.85, 12);
  handleGeom.rotateZ(Math.PI / 2);
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.55 });
  const handle = new THREE.Mesh(handleGeom, handleMat);
  handle.position.x = -0.45;
  knife.add(handle);

  // Gold bolster ring
  const bolsterGeom = new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12);
  bolsterGeom.rotateZ(Math.PI / 2);
  const bolsterMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.85,
    roughness: 0.2,
  });
  const bolster = new THREE.Mesh(bolsterGeom, bolsterMat);
  bolster.position.x = 0.02;
  knife.add(bolster);

  // Curved Steel Blade
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.09);
  bladeShape.lineTo(1.32, -0.05);
  bladeShape.quadraticCurveTo(1.52, 0.02, 1.38, 0.12);
  bladeShape.lineTo(0, 0.14);
  bladeShape.closePath();

  const bladeGeom = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 1,
  });
  bladeGeom.translate(0, 0, -0.015);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.14,
  });
  const blade = new THREE.Mesh(bladeGeom, bladeMat);
  blade.position.x = 0.06;
  knife.add(blade);

  return knife;
}

// Build 3D Chopsticks (China Jiǎozi)
function createChopsticksMesh(): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35, metalness: 0.1 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });

  for (const offset of [-0.09, 0.09]) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.052, 1.9, 10), mat);
    stick.rotation.z = Math.PI / 2 + offset * 0.45;
    stick.position.set(0.3, offset, 0);
    group.add(stick);

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.25, 10), goldMat);
    tip.rotation.z = Math.PI / 2 + offset * 0.45;
    tip.position.set(-0.55, offset * 1.4, 0);
    group.add(tip);
  }
  return group;
}

// Build 3D Wooden Spoon / Ladle (USA Hoppin' John & Uzbekistan Sumalak)
function createLadleMesh(): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.5 });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.55, 12), woodMat);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = -0.15;
  group.add(shaft);

  const cup = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
    woodMat
  );
  cup.position.set(0.75, 0.02, 0);
  group.add(cup);

  return group;
}

// Build 3D Dumpling (China)
function createDumplingMesh(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), mat);
  body.scale.set(1.25, 0.65, 0.85);
  g.add(body);
  const pleat = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 16, Math.PI), mat);
  pleat.rotation.x = Math.PI * 0.15;
  pleat.position.y = 0.09;
  g.add(pleat);
  return g;
}

// Build 3D Sugar-Dusted Berliner Doughnut (Germany)
function createBerlinerMesh(): THREE.Group {
  const g = new THREE.Group();
  const dough = new THREE.Mesh(
    new THREE.SphereGeometry(0.29, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 })
  );
  dough.scale.set(1.1, 0.68, 1.1);
  g.add(dough);

  const sugar = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 })
  );
  sugar.scale.set(1.08, 0.72, 1.08);
  sugar.position.y = 0.03;
  g.add(sugar);

  const jam = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25 })
  );
  jam.position.set(0.27, 0.01, 0);
  g.add(jam);
  return g;
}

// Build 3D Serving Bowl (USA / Uzbekistan)
function createBowlMesh(fillColor: number): THREE.Group {
  const g = new THREE.Group();
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.2, 0.24, 16),
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35, metalness: 0.1 })
  );
  g.add(bowl);
  const stew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.06, 16),
    new THREE.MeshStandardMaterial({ color: fillColor, roughness: 0.4 })
  );
  stew.position.y = 0.11;
  g.add(stew);
  return g;
}

// Build gleaming 3D Spinning Gold Coin for the Grand Reveal
function createGoldCoinMesh(): THREE.Group {
  const g = new THREE.Group();
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.9,
    roughness: 0.18,
    emissive: 0x713f12,
    emissiveIntensity: 0.25,
  });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.16, 32), coinMat);
  disc.rotation.x = Math.PI / 2;
  g.add(disc);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.09, 12, 32), coinMat);
  g.add(rim);

  const star = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      metalness: 0.95,
      roughness: 0.1,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
    })
  );
  star.scale.set(1, 1, 0.35);
  g.add(star);
  return g;
}

const ThreeEatingTradition: React.FC<ThreeEatingTraditionProps> = ({
  country,
  tradition,
  players,
  playMode,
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
  const isPot = cfg.platterStyle === 'pot' || cfg.platterStyle === 'cauldron';
  const isSteamer = cfg.platterStyle === 'steamer';
  const activePlayers =
    players.length > 0
      ? players
      : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const isScoredMode = playMode !== 'collaborative';
  // For round cake, give at least 6 visual wedges (or exact player count if >= 4, up to 12) so it looks like a real sliced pie!
  const totalPieces = isCake
    ? Math.max(6, Math.min(12, activePlayers.length >= 6 ? activePlayers.length : 8))
    : Math.max(6, Math.min(8, activePlayers.length));

  const [pieces, setPieces] = useState<PieceSlot[]>(() => {
    const treasureIdx = Math.floor(Math.random() * totalPieces);
    let prankIdx = -1;
    if (cfg.prankName && totalPieces >= 2) {
      do {
        prankIdx = Math.floor(Math.random() * totalPieces);
      } while (prankIdx === treasureIdx);
    }
    return Array.from({ length: totalPieces }, (_, i) => ({
      index: i,
      eatenByPlayerId: null,
      eatenByName: null,
      hasTreasure: i === treasureIdx,
      hasPrank: i === prankIdx,
    }));
  });

  const [turnPlayerIdx, setTurnPlayerIdx] = useState(0);
  const [stage, setStage] = useState<EatingStage>('GRAB_TOOL');
  const [activeSliceIdx, setActiveSliceIdx] = useState<number>(0);
  const [cutProgress, setCutProgress] = useState<number>(0);
  const [bitesDone, setBitesDone] = useState<number>(0);
  const [mouthOpenNow, setMouthOpenNow] = useState<boolean>(false);
  const [sliceInMouthZone, setSliceInMouthZone] = useState<boolean>(false);
  const [mouthBoxScreen, setMouthBoxScreen] = useState<{ x: number; y: number } | null>(null);
  const [handScreenPos, setHandScreenPos] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });
  const [turnElapsedMs, setTurnElapsedMs] = useState<number>(0);
  const [records, setRecords] = useState<TurnRecord[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [treasureFinderName, setTreasureFinderName] = useState<string>(activePlayers[0].name);

  const mountRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<EatingStage>(stage);
  const pausedRef = useRef(isPaused);
  const piecesRef = useRef(pieces);
  const activeSliceRef = useRef(activeSliceIdx);
  const bitesRef = useRef(bitesDone);
  const turnIdxRef = useRef(turnPlayerIdx);
  const recordsRef = useRef(records);
  const turnStartRef = useRef<number>(performance.now());
  const wasMouthOpenRef = useRef<boolean>(false);
  const lastBiteAtRef = useRef<number>(0);
  const cutProgRef = useRef<number>(0);
  const mouseFallbackRef = useRef<{ x: number; y: number; active: boolean; down: boolean }>({
    x: 0,
    y: 0,
    active: false,
    down: false,
  });
  const spawnCrumbsRef = useRef<((worldPos: THREE.Vector3, colorHex: number, count?: number) => void) | null>(null);
  const slicePosRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0, 0));

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { pausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { piecesRef.current = pieces; }, [pieces]);
  useEffect(() => { activeSliceRef.current = activeSliceIdx; }, [activeSliceIdx]);
  useEffect(() => { bitesRef.current = bitesDone; }, [bitesDone]);
  useEffect(() => { turnIdxRef.current = turnPlayerIdx; }, [turnPlayerIdx]);
  useEffect(() => { recordsRef.current = records; }, [records]);

  const currentPlayer = activePlayers[turnPlayerIdx % activePlayers.length];

  const getFirstAvailableIdx = (list: PieceSlot[]) =>
    list.find((p) => p.eatenByPlayerId === null)?.index ?? -1;

  const finishEatingCurrentPiece = () => {
    const idx = activeSliceRef.current;
    const player = activePlayers[turnIdxRef.current % activePlayers.length];
    const elapsedSec = Math.max(0.5, (performance.now() - turnStartRef.current) / 1000);
    const slot = piecesRef.current[idx];
    const speedPoints = Math.max(30, Math.round(145 - elapsedSec * 6));

    const updatedPieces = piecesRef.current.map((p) =>
      p.index === idx
        ? { ...p, eatenByPlayerId: player.id, eatenByName: player.name }
        : p
    );
    setPieces(updatedPieces);
    piecesRef.current = updatedPieces;

    const newRec: TurnRecord = {
      playerId: player.id,
      playerName: player.name,
      timeSec: Number(elapsedSec.toFixed(1)),
      speedPoints,
      foundTreasure: Boolean(slot?.hasTreasure),
      gotPrank: Boolean(slot?.hasPrank),
    };
    const nextRecords = [...recordsRef.current, newRec];
    setRecords(nextRecords);
    recordsRef.current = nextRecords;

    if (slot?.hasPrank && cfg.prankName) {
      playHitFail();
      setToastMsg(
        isRu
          ? `${cfg.prankEmoji} Ой! ${player.name} попался ${cfg.prankName}`
          : `${cfg.prankEmoji} Oh no! ${player.name} bit into the ${cfg.prankName}`
      );
      setTimeout(() => setToastMsg(null), 2600);
    } else {
      playScoreDing();
      setToastMsg(
        isRu
          ? `⚡ ${player.name} съел(а) за ${newRec.timeSec}с! (+${speedPoints} очк.)`
          : `⚡ ${player.name} finished in ${newRec.timeSec}s! (+${speedPoints} speed pts)`
      );
      setTimeout(() => setToastMsg(null), 2400);
    }

    if (slot?.hasTreasure) {
      setTreasureFinderName(player.name);
      if (!isScoredMode) {
        playFireworkBoom();
        setStage('REVEAL');
        return;
      }
    }

    const nextAvail = getFirstAvailableIdx(updatedPieces);
    const allPlayersHadTurn = isScoredMode && nextRecords.length >= activePlayers.length;

    if (allPlayersHadTurn || nextAvail === -1) {
      // Guarantee someone gets credited if playing fewer turns than total cake slices in competitive mode
      const actualFinder = nextRecords.find((r) => r.foundTreasure);
      if (!actualFinder && nextRecords.length > 0) {
        // Assign the hidden coin randomly to one of the players who ate a slice so the reveal is always exciting!
        const luckyPick = nextRecords[Math.floor(Math.random() * nextRecords.length)];
        luckyPick.foundTreasure = true;
        setRecords([...nextRecords]);
        recordsRef.current = [...nextRecords];
        setTreasureFinderName(luckyPick.playerName);
      }
      playFireworkBoom();
      setStage('REVEAL');
      return;
    }

    // Rotate to next player's solo turn!
    setTurnPlayerIdx((prev) => (prev + 1) % activePlayers.length);
    setActiveSliceIdx(nextAvail);
    activeSliceRef.current = nextAvail;
    setBitesDone(0);
    bitesRef.current = 0;
    setCutProgress(0);
    cutProgRef.current = 0;
    wasMouthOpenRef.current = false;
    turnStartRef.current = performance.now();
    setTurnElapsedMs(0);
    setStage('GRAB_TOOL');
  };

  const triggerOneBite = () => {
    if (stageRef.current !== 'FEED_MOUTH' || pausedRef.current) return;
    const now = performance.now();
    if (now - lastBiteAtRef.current < 260) return;
    lastBiteAtRef.current = now;

    const nextBites = bitesRef.current + 1;
    bitesRef.current = nextBites;
    setBitesDone(nextBites);
    playChime(Math.min(5, nextBites));
    spawnCrumbsRef.current?.(slicePosRef.current, isCake ? 0xf59e0b : 0xfef3c7, 16);

    if (nextBites >= cfg.bitesPerPiece) {
      finishEatingCurrentPiece();
    }
  };

  // Spacebar accessible helper for advancing/biting
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (pausedRef.current || e.code !== 'Space') return;
      e.preventDefault();
      if (stageRef.current === 'GRAB_TOOL') {
        playChime(2);
        turnStartRef.current = performance.now();
        setStage('CUT_OR_PICK');
      } else if (stageRef.current === 'CUT_OR_PICK') {
        playPerfectParry();
        setCutProgress(1);
        cutProgRef.current = 1;
        setStage(isCake ? 'GRAB_SLICE' : 'FEED_MOUTH');
      } else if (stageRef.current === 'GRAB_SLICE') {
        playChime(3);
        setStage('FEED_MOUTH');
      } else if (stageRef.current === 'FEED_MOUTH') {
        triggerOneBite();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isCake]);

  // Main 60 FPS Three.js Interactive 3D Engine
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.35, 8.2);
    camera.lookAt(0, -0.15, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Warm Festive Studio Lighting
    const ambLight = new THREE.AmbientLight(0xfff7ed, 0.9);
    scene.add(ambLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
    keyLight.position.set(3.5, 6, 5.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rimLight.position.set(-4, 2, -2);
    scene.add(rimLight);

    const goldLight = new THREE.PointLight(0xf59e0b, 1.2, 12);
    goldLight.position.set(0, -0.4, 3);
    scene.add(goldLight);

    // =====================================================
    // LOWER-HALF 3D TABLE GROUP (so player's face in UPPER HALF stays 100% clear!)
    // =====================================================
    const tableGroup = new THREE.Group();
    tableGroup.position.set(0, -1.65, 0);
    tableGroup.rotation.x = 0.56; // Tilted toward player so you look down at the dish!
    scene.add(tableGroup);

    // Ceramic Platter / Bamboo Steamer / Cast-Iron Pot Base
    const platterRadius = 1.95;
    if (isCake) {
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(platterRadius, platterRadius * 0.88, 0.16, 40),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.1 })
      );
      plate.position.y = -0.1;
      tableGroup.add(plate);

      const goldRim = new THREE.Mesh(
        new THREE.TorusGeometry(platterRadius * 0.96, 0.045, 10, 48),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.88, roughness: 0.2 })
      );
      goldRim.rotation.x = Math.PI / 2;
      goldRim.position.y = -0.02;
      tableGroup.add(goldRim);
    } else if (isSteamer) {
      const bambooMat = new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.72 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.8, 0.18, 36), bambooMat);
      base.position.y = -0.08;
      tableGroup.add(base);
      const wall = new THREE.Mesh(
        new THREE.TorusGeometry(1.82, 0.16, 12, 36),
        new THREE.MeshStandardMaterial({ color: 0xb47b3c, roughness: 0.75 })
      );
      wall.rotation.x = Math.PI / 2;
      wall.position.y = 0.16;
      tableGroup.add(wall);
    } else if (isPot) {
      const potMat = new THREE.MeshStandardMaterial({
        color: tradition.id === 'uzbekistan_sumalak_stir' ? 0x9a3412 : 0x1e293b,
        metalness: 0.55,
        roughness: 0.42,
      });
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.35, 0.65, 32), potMat);
      pot.position.y = -0.22;
      tableGroup.add(pot);
      const stewSurface = new THREE.Mesh(
        new THREE.CylinderGeometry(1.64, 1.64, 0.08, 32),
        new THREE.MeshStandardMaterial({
          color: tradition.id === 'uzbekistan_sumalak_stir' ? 0xb45309 : 0x65a30d,
          roughness: 0.35,
        })
      );
      stewSurface.position.y = 0.09;
      tableGroup.add(stewSurface);
    } else {
      // Bakery tray (Germany Berliner)
      const tray = new THREE.Mesh(
        new THREE.BoxGeometry(3.7, 0.14, 2.5),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.3 })
      );
      tray.position.y = -0.1;
      tableGroup.add(tray);
    }

    // Create Individual 3D Piece Meshes on the Platter
    const pieceMeshes: THREE.Group[] = [];
    const pieceHomePos: THREE.Vector3[] = [];
    const wedgeAngle = (Math.PI * 2) / totalPieces;

    for (let i = 0; i < totalPieces; i++) {
      let mesh: THREE.Group;
      const home = new THREE.Vector3(0, 0, 0);

      if (isCake) {
        mesh = createCakeWedgeMesh(i * wedgeAngle, wedgeAngle, 1.62, 0.52);
        home.set(0, 0.0, 0);
      } else {
        const angle = (i / totalPieces) * Math.PI * 2;
        const rad = 1.02;
        home.set(Math.cos(angle) * rad, 0.22, Math.sin(angle) * rad * 0.78);
        if (isSteamer) {
          mesh = createDumplingMesh();
        } else if (isPot) {
          mesh = createBowlMesh(
            tradition.id === 'uzbekistan_sumalak_stir' ? 0xd97706 : 0x84cc16
          );
        } else {
          mesh = createBerlinerMesh();
        }
        mesh.position.copy(home);
      }
      tableGroup.add(mesh);
      pieceMeshes.push(mesh);
      pieceHomePos.push(home);
    }

    // Glowing Animated Cut Guide Line (for Cake slicing!)
    const cutGuideGroup = new THREE.Group();
    const cutLineGeom = new THREE.BoxGeometry(1.75, 0.05, 0.09);
    const cutLineMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
    });
    const cutLineMesh = new THREE.Mesh(cutLineGeom, cutLineMat);
    cutLineMesh.position.set(0.85, 0.62, 0);
    cutGuideGroup.add(cutLineMesh);

    const cutRingGlow = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.05, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85 })
    );
    cutRingGlow.rotation.x = Math.PI / 2;
    cutRingGlow.position.set(0.85, 0.63, 0);
    cutGuideGroup.add(cutRingGlow);
    tableGroup.add(cutGuideGroup);

    // 3D Handheld Tool (Knife / Chopsticks / Ladle)
    const toolMesh = isCake
      ? createKnifeMesh()
      : isSteamer
      ? createChopsticksMesh()
      : isPot
      ? createLadleMesh()
      : createChopsticksMesh();
    const toolHomeWorld = new THREE.Vector3(2.85, -1.55, 0.5);
    toolMesh.position.copy(toolHomeWorld);
    toolMesh.rotation.set(0.25, -0.3, 0.35);
    scene.add(toolMesh);

    // Glowing Grab Ring around Tool on step 1
    const toolGrabRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.055, 12, 32),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.92 })
    );
    toolGrabRing.position.copy(toolHomeWorld);
    scene.add(toolGrabRing);

    // Detached Floating 3D Piece carried by Hand straight to your Mouth!
    const carriedPieceGroup = new THREE.Group();
    const carriedModel = isCake
      ? createCakeWedgeMesh(-0.35, 0.7, 1.35, 0.45)
      : isSteamer
      ? createDumplingMesh()
      : isPot
      ? createBowlMesh(tradition.id === 'uzbekistan_sumalak_stir' ? 0xd97706 : 0x84cc16)
      : createBerlinerMesh();
    if (!isCake) carriedModel.scale.setScalar(1.65);
    carriedModel.position.set(isCake ? -0.55 : 0, -0.15, 0);
    carriedPieceGroup.add(carriedModel);
    carriedPieceGroup.visible = false;
    scene.add(carriedPieceGroup);

    // 3D Hand Tracking Orb / Ring Cursor
    const handCursorGroup = new THREE.Group();
    const handRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.04, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 })
    );
    handCursorGroup.add(handRing);
    const handDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    handCursorGroup.add(handDot);
    handCursorGroup.visible = false;
    scene.add(handCursorGroup);

    // 3D Spinning Gold Coin for Grand Reveal
    const revealCoin = createGoldCoinMesh();
    revealCoin.position.set(0, 0.55, 1.2);
    revealCoin.visible = false;
    scene.add(revealCoin);

    // 3D Crumb & Sparkle Particle System
    interface CrumbParticle {
      mesh: THREE.Mesh;
      vel: THREE.Vector3;
      life: number;
    }
    const crumbs: CrumbParticle[] = [];
    const crumbGeom = new THREE.BoxGeometry(0.09, 0.09, 0.09);

    const spawnCrumbs = (worldPos: THREE.Vector3, colorHex: number, count = 14) => {
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(
          crumbGeom,
          new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4, metalness: 0.2 })
        );
        m.position.copy(worldPos);
        scene.add(m);
        crumbs.push({
          mesh: m,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 0.14,
            0.05 + Math.random() * 0.12,
            (Math.random() - 0.5) * 0.1
          ),
          life: 1.0,
        });
      }
    };
    spawnCrumbsRef.current = spawnCrumbs;

    // Helper: Map MediaPipe normalized (nx, ny) -> screen pixels matching exact object-cover video crop!
    const mapCamToScreen = (nx: number, ny: number, cw: number, ch: number) => {
      if (arBgEnabled && videoElement && videoElement.videoWidth > 0 && videoElement.videoHeight > 0) {
        const scale = Math.max(cw / videoElement.videoWidth, ch / videoElement.videoHeight);
        const drawW = videoElement.videoWidth * scale;
        const drawH = videoElement.videoHeight * scale;
        const offsetX = (cw - drawW) / 2;
        const offsetY = (ch - drawH) / 2;
        return {
          x: offsetX + (1 - nx) * drawW,
          y: offsetY + ny * drawH,
        };
      }
      return { x: (1 - nx) * cw, y: ny * ch };
    };

    // Helper: Unproject screen pixels (sx, sy) -> 3D point on z = 0.5 interactive plane
    const raycaster = new THREE.Raycaster();
    const zPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.5);
    const screenToWorld = (sx: number, sy: number, cw: number, ch: number) => {
      const ndc = new THREE.Vector2((sx / cw) * 2 - 1, -(sy / ch) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const out = new THREE.Vector3();
      raycaster.ray.intersectPlane(zPlane, out);
      return out;
    };

    // Smoothed hand state
    const smoothHand = new THREE.Vector3(0, 0, 0.5);
    const prevHand = new THREE.Vector3(0, 0, 0.5);
    let hasSmoothHand = false;
    let grabDwell = 0;
    let sliceGrabDwell = 0;
    let mouthHoldTimer = 0;

    // Resize listener
    const onResize = () => {
      if (!container) return;
      const rw = container.clientWidth || window.innerWidth;
      const rh = container.clientHeight || window.innerHeight;
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
    };
    window.addEventListener('resize', onResize);

    // Mouse / Touch fallback on canvas so you can ALSO play or assist with pointer!
    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouseFallbackRef.current.x = e.clientX - rect.left;
      mouseFallbackRef.current.y = e.clientY - rect.top;
      mouseFallbackRef.current.active = true;
    };
    const onPointerDown = (e: PointerEvent) => {
      onPointerMove(e);
      mouseFallbackRef.current.down = true;
    };
    const onPointerUp = () => {
      mouseFallbackRef.current.down = false;
    };
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const cw = container.clientWidth || window.innerWidth;
      const ch = container.clientHeight || window.innerHeight;

      if (pausedRef.current) {
        renderer.render(scene, camera);
        return;
      }

      const inp = detectedInputRef.current;
      const curStage = stageRef.current;

      // Update live timer once turn started (excluding REVEAL)
      if (isScoredMode && curStage !== 'REVEAL' && curStage !== 'GRAB_TOOL') {
        setTurnElapsedMs(performance.now() - turnStartRef.current);
      }

      // 1. Track Hand Position (Webcam HandLandmarker -> Pose Wrists -> Mouse Fallback)
      let rawSx: number | null = null;
      let rawSy: number | null = null;
      let isPinchOrFist = false;

      if (inp?.landmarks && inp.landmarks.length > 0) {
        const hand = inp.landmarks[0];
        const tip = hand[9] || hand[8] || hand[0];
        if (tip) {
          const p = mapCamToScreen(tip.x, tip.y, cw, ch);
          rawSx = p.x;
          rawSy = p.y;
          const g = inp.gestures?.[0];
          isPinchOrFist = g === GestureType.CLOSED_FIST || g === GestureType.OK_SIGN;
        }
      } else if (inp?.poses?.[0]) {
        const lw = inp.poses[0][15];
        const rw = inp.poses[0][16];
        const best = (rw?.visibility ?? 0) > (lw?.visibility ?? 0) ? rw : lw;
        if (best && (best.visibility ?? 0) > 0.45) {
          const p = mapCamToScreen(best.x, best.y, cw, ch);
          rawSx = p.x;
          rawSy = p.y;
        }
      } else if (mouseFallbackRef.current.active) {
        rawSx = mouseFallbackRef.current.x;
        rawSy = mouseFallbackRef.current.y;
        isPinchOrFist = mouseFallbackRef.current.down;
      }

      if (rawSx !== null && rawSy !== null) {
        const worldPt = screenToWorld(rawSx, rawSy, cw, ch);
        if (!hasSmoothHand) {
          smoothHand.copy(worldPt);
          prevHand.copy(worldPt);
          hasSmoothHand = true;
        } else {
          prevHand.copy(smoothHand);
          smoothHand.lerp(worldPt, 0.34);
        }
        handCursorGroup.visible = curStage !== 'REVEAL';
        handCursorGroup.position.copy(smoothHand);
        (handRing.material as THREE.MeshBasicMaterial).color.setHex(
          isPinchOrFist ? 0x4ade80 : 0x38bdf8
        );
        setHandScreenPos({ x: rawSx, y: rawSy, visible: true });
      } else {
        handCursorGroup.visible = false;
        setHandScreenPos((p) => (p.visible ? { ...p, visible: false } : p));
      }

      // 2. Track Real Mouth Position on Screen (FaceLandmarker Lip #13)
      const isMouthOpen = Boolean(inp?.mouthOpen);
      setMouthOpenNow(isMouthOpen);

      let mouthSx = cw * 0.5;
      let mouthSy = ch * 0.34;
      if (inp?.faceLandmarks?.[13]) {
        const mp = mapCamToScreen(inp.faceLandmarks[13].x, inp.faceLandmarks[13].y, cw, ch);
        mouthSx = mp.x;
        mouthSy = mp.y;
      }
      if (curStage === 'FEED_MOUTH') {
        setMouthBoxScreen({ x: mouthSx, y: mouthSy });
      } else {
        setMouthBoxScreen(null);
      }

      // 3. Update Platter Pieces Visibility (Hide eaten slices; pop out cut slice!)
      const activeIdx = activeSliceRef.current;
      piecesRef.current.forEach((slot, i) => {
        const m = pieceMeshes[i];
        if (!m) return;
        const isEaten = slot.eatenByPlayerId !== null;
        const isBeingCarried = i === activeIdx && curStage === 'FEED_MOUTH';
        m.visible = !isEaten && !isBeingCarried && curStage !== 'REVEAL';

        if (m.visible) {
          if (isCake) {
            // Slide carved slice outward & lift slightly once cut!
            const midA = (i + 0.5) * wedgeAngle;
            const slideDist = i === activeIdx && curStage === 'GRAB_SLICE' ? 0.65 : 0;
            const liftY =
              i === activeIdx && curStage === 'GRAB_SLICE'
                ? 0.22 + Math.sin(elapsed * 5) * 0.06
                : 0;
            m.position.lerp(
              new THREE.Vector3(Math.cos(midA) * slideDist, liftY, -Math.sin(midA) * slideDist),
              0.15
            );
          } else {
            const base = pieceHomePos[i];
            const bob =
              i === activeIdx && (curStage === 'CUT_OR_PICK' || curStage === 'GRAB_SLICE')
                ? Math.sin(elapsed * 5) * 0.08
                : 0;
            m.position.set(base.x, base.y + bob, base.z);
          }
        }
      });

      // Gentle breathing rotation on platter when picking/idle
      if (curStage === 'GRAB_TOOL') {
        tableGroup.rotation.y = Math.sin(elapsed * 0.6) * 0.12;
      }

      // =====================================================
      // STAGE MACHINE: 1. GRAB TOOL -> 2. CUT/PICK -> 3. GRAB SLICE -> 4. FEED MOUTH -> 5. REVEAL
      // =====================================================
      const pulse = 1 + 0.12 * Math.sin(elapsed * 5.5);

      if (curStage === 'GRAB_TOOL') {
        toolMesh.visible = true;
        toolMesh.position.lerp(
          new THREE.Vector3(toolHomeWorld.x, toolHomeWorld.y + Math.sin(elapsed * 3) * 0.12, toolHomeWorld.z),
          0.15
        );
        toolMesh.rotation.set(0.25, -0.25, 0.35 + Math.sin(elapsed * 2) * 0.08);
        toolGrabRing.visible = true;
        toolGrabRing.position.copy(toolMesh.position);
        toolGrabRing.scale.setScalar(pulse);
        cutGuideGroup.visible = false;
        carriedPieceGroup.visible = false;
        revealCoin.visible = false;

        if (hasSmoothHand && smoothHand.distanceTo(toolMesh.position) < 1.25) {
          grabDwell += dt * (isPinchOrFist ? 3.5 : 1.7);
          (toolGrabRing.material as THREE.MeshBasicMaterial).color.setHex(0x4ade80);
          if (grabDwell >= 0.45) {
            grabDwell = 0;
            playChime(3);
            turnStartRef.current = performance.now();
            setTurnElapsedMs(0);
            setCutProgress(0);
            cutProgRef.current = 0;
            setStage('CUT_OR_PICK');
          }
        } else {
          grabDwell = Math.max(0, grabDwell - dt * 1.5);
          (toolGrabRing.material as THREE.MeshBasicMaterial).color.setHex(0xfbbf24);
        }
      } else if (curStage === 'CUT_OR_PICK') {
        toolGrabRing.visible = false;
        toolMesh.visible = true;
        carriedPieceGroup.visible = false;
        revealCoin.visible = false;

        // Attach 3D Knife/Tool directly to player's moving hand!
        if (hasSmoothHand) {
          toolMesh.position.lerp(smoothHand, 0.45);
          const vx = smoothHand.x - prevHand.x;
          const vy = smoothHand.y - prevHand.y;
          toolMesh.rotation.set(0.15, -0.25, -0.45 + Math.max(-0.5, Math.min(0.5, vy * 4 - vx * 2)));
        }

        const sliceCenterWorld = new THREE.Vector3(0, -1.35, 0.2);

        if (isCake) {
          // Show animated glowing Cut Guide Line along the active cake wedge!
          cutGuideGroup.visible = true;
          const targetAngle = activeIdx * wedgeAngle;
          cutGuideGroup.rotation.y = targetAngle;
          cutRingGlow.position.x = 0.25 + ((elapsed * 1.1) % 1.35);

          // Detect knife slicing through the 3D cake!
          const handSpeed = smoothHand.distanceTo(prevHand);
          const overCake = smoothHand.distanceTo(sliceCenterWorld) < 1.95;
          if (hasSmoothHand && overCake && (handSpeed > 0.018 || isPinchOrFist)) {
            cutProgRef.current = Math.min(1, cutProgRef.current + Math.max(0.025, handSpeed * 0.42));
            setCutProgress(cutProgRef.current);
            if (Math.random() < 0.35) {
              spawnCrumbs(smoothHand, 0xfbbf24, 3);
            }
            if (cutProgRef.current >= 1) {
              playPerfectParry();
              spawnCrumbs(sliceCenterWorld, 0xfde047, 22);
              sliceGrabDwell = 0;
              setStage('GRAB_SLICE');
            }
          }
        } else {
          // China / Germany / USA / Uzbekistan: Hover tool over any available 3D piece to scoop/pick it!
          cutGuideGroup.visible = false;
          if (hasSmoothHand) {
            for (let i = 0; i < totalPieces; i++) {
              if (piecesRef.current[i].eatenByPlayerId !== null) continue;
              const worldPiece = new THREE.Vector3();
              pieceMeshes[i].getWorldPosition(worldPiece);
              if (smoothHand.distanceTo(worldPiece) < 1.15) {
                activeSliceRef.current = i;
                setActiveSliceIdx(i);
                cutProgRef.current = Math.min(1, cutProgRef.current + dt * 2.2);
                setCutProgress(cutProgRef.current);
                if (cutProgRef.current >= 1) {
                  playPerfectParry();
                  spawnCrumbs(worldPiece, 0xfde047, 16);
                  setStage('FEED_MOUTH');
                  break;
                }
              }
            }
          }
        }
      } else if (curStage === 'GRAB_SLICE') {
        // Cake slice has slid out! Put knife down & highlight the carved 3D slice to pick up!
        toolMesh.position.lerp(toolHomeWorld, 0.14);
        cutGuideGroup.visible = false;
        carriedPieceGroup.visible = false;
        revealCoin.visible = false;

        const targetWedgeWorld = new THREE.Vector3();
        const midA = (activeIdx + 0.5) * wedgeAngle;
        targetWedgeWorld.set(Math.cos(midA) * 1.1, -1.35, 0.5);

        toolGrabRing.visible = true;
        toolGrabRing.position.copy(targetWedgeWorld);
        toolGrabRing.scale.setScalar(pulse * 0.9);

        if (hasSmoothHand && smoothHand.distanceTo(targetWedgeWorld) < 1.45) {
          sliceGrabDwell += dt * (isPinchOrFist ? 3.5 : 1.9);
          (toolGrabRing.material as THREE.MeshBasicMaterial).color.setHex(0x4ade80);
          if (sliceGrabDwell >= 0.4) {
            sliceGrabDwell = 0;
            playChime(4);
            wasMouthOpenRef.current = false;
            setStage('FEED_MOUTH');
          }
        } else {
          sliceGrabDwell = Math.max(0, sliceGrabDwell - dt * 1.2);
          (toolGrabRing.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
        }
      } else if (curStage === 'FEED_MOUTH') {
        // Hide knife/ring — Player now holds the 3D slice right in their hand & brings it into the Mouth Frame!
        toolMesh.visible = false;
        toolGrabRing.visible = false;
        cutGuideGroup.visible = false;
        revealCoin.visible = false;
        carriedPieceGroup.visible = true;

        const remainScale = Math.max(0.32, 1 - (bitesRef.current / cfg.bitesPerPiece) * 0.68);
        carriedPieceGroup.scale.setScalar(remainScale);

        if (hasSmoothHand) {
          carriedPieceGroup.position.lerp(smoothHand, 0.42);
        } else {
          // If hand leaves frame momentarily, float slice gently near mouth center
          const mouthWorld = screenToWorld(mouthSx, mouthSy, cw, ch);
          carriedPieceGroup.position.lerp(mouthWorld, 0.12);
        }
        carriedPieceGroup.rotation.y = Math.sin(elapsed * 2.5) * 0.35;
        carriedPieceGroup.rotation.x = 0.35;
        slicePosRef.current.copy(carriedPieceGroup.position);

        // Check if player's hand holding the 3D slice is inside the Glowing Mouth Target Frame!
        const distToMouthPx =
          rawSx !== null && rawSy !== null
            ? Math.hypot(rawSx - mouthSx, rawSy - mouthSy)
            : 0; // if hand momentarily occluded by chin/mouth, allow mouth chew!
        const inZone = distToMouthPx < Math.max(145, Math.min(cw, ch) * 0.22);
        setSliceInMouthZone(inZone);

        if (inZone) {
          mouthHoldTimer += dt;
          if (isMouthOpen && !wasMouthOpenRef.current) {
            wasMouthOpenRef.current = true;
          } else if (!isMouthOpen && wasMouthOpenRef.current) {
            wasMouthOpenRef.current = false;
            triggerOneBite();
          }
        } else {
          mouthHoldTimer = 0;
        }
      } else if (curStage === 'REVEAL') {
        // Grand 3D Spinning Gold Coin Reveal!
        toolMesh.visible = false;
        toolGrabRing.visible = false;
        cutGuideGroup.visible = false;
        carriedPieceGroup.visible = false;
        tableGroup.visible = false;
        revealCoin.visible = true;
        revealCoin.rotation.y = elapsed * 2.6;
        revealCoin.position.y = 0.85 + Math.sin(elapsed * 3) * 0.18;
        if (Math.random() < 0.25) {
          spawnCrumbs(
            new THREE.Vector3((Math.random() - 0.5) * 3.5, 1.4, 1.0),
            Math.random() > 0.5 ? 0xfacc15 : 0x38bdf8,
            2
          );
        }
      }

      // 4. Update 3D Crumb & Sparkle Particles
      for (let i = crumbs.length - 1; i >= 0; i--) {
        const c = crumbs[i];
        c.mesh.position.add(c.vel);
        c.vel.y -= 0.006;
        c.mesh.rotation.x += 0.15;
        c.mesh.rotation.y += 0.12;
        c.life -= 0.025;
        c.mesh.scale.setScalar(Math.max(0.01, c.life));
        if (c.life <= 0) {
          scene.remove(c.mesh);
          (c.mesh.material as THREE.Material).dispose();
          crumbs.splice(i, 1);
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.dispose();
    };
  }, [tradition.id, arBgEnabled, totalPieces, isCake, isSteamer, isPot, videoElement]);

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

  // Localized Step Instruction Banner
  const getStepText = () => {
    if (stage === 'GRAB_TOOL') {
      if (isCake) {
        return isRu
          ? '1. Поднесите руку к 3D-Ножу справа, чтобы взять его!'
          : '1. Reach your hand onto the glowing 3D Knife to grab it!';
      }
      if (isSteamer) {
        return isRu
          ? '1. Возьмите 3D-Палочки справа движением руки!'
          : '1. Reach your hand onto the 3D Chopsticks to grab them!';
      }
      if (isPot) {
        return isRu
          ? '1. Возьмите 3D-Ложку справа движением руки!'
          : '1. Reach your hand onto the 3D Wooden Ladle to grab it!';
      }
      return isRu
        ? '1. Возьмите 3D-Щипцы справа движением руки!'
        : '1. Reach your hand onto the 3D Pastry Tongs to grab them!';
    }
    if (stage === 'CUT_OR_PICK') {
      if (isCake) {
        return isRu
          ? `2. Проведите 3D-Ножом по светящейся линии, чтобы отрезать кусочек! (${Math.round(cutProgress * 100)}%)`
          : `2. Swipe the 3D Knife across the glowing line to cut your slice! (${Math.round(cutProgress * 100)}%)`;
      }
      return isRu
        ? `2. Выберите и зачерпните свой ${cfg.pieceName.toLowerCase()}! (${Math.round(cutProgress * 100)}%)`
        : `2. Scoop / pick your 3D ${cfg.pieceName.toLowerCase()} from the dish! (${Math.round(cutProgress * 100)}%)`;
    }
    if (stage === 'GRAB_SLICE') {
      return isRu
        ? '3. Поднесите руку к отрезанному 3D-кусочку пирога, чтобы взять его!'
        : '3. Grab your freshly cut 3D Cake Slice with your hand!';
    }
    if (stage === 'FEED_MOUTH') {
      return sliceInMouthZone
        ? isRu
          ? `😮 ОТКРЫВАЙТЕ И ЗАКРЫВАЙТЕ РОТ! (${bitesDone}/${cfg.bitesPerPiece})`
          : `😮 OPEN & CLOSE YOUR MOUTH TO CHEW! (${bitesDone}/${cfg.bitesPerPiece})`
        : isRu
        ? '4. Поднесите руку с 3D-кусочком прямо к рамке вокруг вашего РТА!'
        : '4. Bring your hand carrying the 3D piece up into the Mouth Frame!';
    }
    return '';
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none"
      style={{
        background: arBgEnabled
          ? 'linear-gradient(180deg, rgba(2,6,23,0.58) 0%, rgba(2,6,23,0.03) 18%, rgba(2,6,23,0.05) 75%, rgba(2,6,23,0.62) 100%)'
          : isLight
          ? 'linear-gradient(160deg, #fffbeb 0%, #fef3c7 50%, #e0f2fe 100%)'
          : `linear-gradient(160deg, ${cfg.bgGradient[0]} 0%, ${cfg.bgGradient[1]} 100%)`,
      }}
    >
      {/* Full-Screen Transparent Three.js 3D WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0 z-10 cursor-pointer" />

      {/* Top Compact Step-by-Step Visual Guide Bar (below HUD, never covers face!) */}
      {stage !== 'REVEAL' && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 w-[92%] max-w-2xl">
          <div className="flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-slate-950/85 border border-amber-400/60 backdrop-blur-md shadow-xl text-white">
            <span className="font-bold text-amber-300 text-xs md:text-sm">
              {currentPlayer.name}
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-xs md:text-sm font-semibold">{getStepText()}</span>
            {isScoredMode && stage !== 'GRAB_TOOL' && (
              <span className="ml-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 font-mono text-xs flex items-center gap-1">
                <Timer size={12} />
                {(turnElapsedMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>

          {/* Mini Step Progress Pills */}
          <div className="flex items-center gap-1.5 text-[10px] font-mono">
            {(isCake
              ? (['GRAB_TOOL', 'CUT_OR_PICK', 'GRAB_SLICE', 'FEED_MOUTH'] as EatingStage[])
              : (['GRAB_TOOL', 'CUT_OR_PICK', 'FEED_MOUTH'] as EatingStage[])
            ).map((st, idx) => (
              <span
                key={st}
                className={`px-2.5 py-0.5 rounded-full border ${
                  stage === st
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold'
                    : 'bg-slate-950/70 text-slate-300 border-slate-700'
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
                  : st === 'CUT_OR_PICK'
                  ? isCake
                    ? isRu
                      ? 'Отрезать'
                      : 'Cut Pie'
                    : isRu
                    ? 'Взять'
                    : 'Pick'
                  : st === 'GRAB_SLICE'
                  ? isRu
                    ? 'Кусочек'
                    : 'Slice'
                  : isRu
                  ? 'В рот!'
                  : 'Eat!'}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* NEW GLOWING MOUTH TARGET FRAME — Locked Directly onto Player's Real Mouth during FEED_MOUTH! */}
      {stage === 'FEED_MOUTH' && mouthBoxScreen && (
        <div
          className="pointer-events-none fixed z-25 -translate-x-1/2 -translate-y-1/2 transition-all duration-75"
          style={{ left: `${mouthBoxScreen.x}px`, top: `${mouthBoxScreen.y}px` }}
        >
          <div
            className={`w-44 h-36 rounded-3xl border-4 flex flex-col items-center justify-between p-2 transition-all ${
              sliceInMouthZone
                ? mouthOpenNow
                  ? 'border-emerald-400 bg-emerald-500/15 shadow-[0_0_35px_rgba(52,211,153,0.75)] scale-105'
                  : 'border-amber-400 bg-amber-500/10 shadow-[0_0_25px_rgba(251,191,36,0.55)]'
                : 'border-sky-400/85 border-dashed bg-sky-500/5 shadow-[0_0_20px_rgba(56,189,248,0.35)]'
            }`}
          >
            <div
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono ${
                sliceInMouthZone
                  ? mouthOpenNow
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-amber-400 text-slate-950'
                  : 'bg-sky-500 text-slate-950'
              }`}
            >
              {sliceInMouthZone
                ? mouthOpenNow
                  ? isRu
                    ? '😮 ЗАКРОЙТЕ РОТ!'
                    : '😮 CLOSE TO CHEW!'
                  : isRu
                  ? 'ОТКРОЙТЕ РОТ 😮'
                  : 'OPEN MOUTH 😮'
                : isRu
                ? 'ПОДНЕСИТЕ СЮДА'
                : 'BRING SLICE HERE'}
            </div>

            {/* Bite Progress Bar at bottom of Mouth Frame */}
            <div className="w-full">
              <div className="h-2.5 rounded-full bg-slate-950/85 overflow-hidden border border-white/30">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-200"
                  style={{ width: `${(bitesDone / cfg.bitesPerPiece) * 100}%` }}
                />
              </div>
              <div className="text-[10px] font-mono text-center text-white font-bold drop-shadow mt-0.5">
                {bitesDone} / {cfg.bitesPerPiece} {isRu ? 'укусов' : 'bites'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Bottom Action Bar (Accessible fallback + hand status) */}
      {stage !== 'REVEAL' && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3">
          <div className="px-3.5 py-1.5 rounded-full bg-slate-950/80 border border-slate-700 text-xs font-mono text-slate-300 flex items-center gap-1.5">
            <Hand size={13} className={handScreenPos.visible ? 'text-emerald-400' : 'text-amber-400'} />
            <span>
              {handScreenPos.visible
                ? isRu
                  ? 'Рука в кадре'
                  : 'Hand Tracked'
                : isRu
                ? 'Поднимите руку (или мышь)'
                : 'Raise Hand (or Mouse)'}
            </span>
          </div>

          {stage === 'FEED_MOUTH' && (
            <button
              type="button"
              onClick={triggerOneBite}
              className="px-4 py-1.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg"
            >
              {t.chompBite} (Space)
            </button>
          )}
        </div>
      )}

      {/* Floating Toast Notification (Bottom-Left) */}
      {toastMsg && (
        <div className="fixed bottom-5 left-5 z-50 px-5 py-2.5 rounded-full bg-slate-950/92 border border-amber-400 text-amber-200 font-bold text-sm shadow-2xl animate-fade-in-up max-w-[90vw]">
          {toastMsg}
        </div>
      )}

      {/* PHASE 5: GRAND REVEAL (OVER 3D SPINNING GOLD COIN!) */}
      {stage === 'REVEAL' && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-end pb-8 px-4 bg-slate-950/45 pointer-events-auto overflow-y-auto">
          <div className="max-w-xl w-full text-center space-y-4 animate-fade-in-up">
            <h2 className="text-4xl md:text-5xl font-christmas gold-text drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
              {treasureFinderName} {t.foundTreasurePrefix} {cfg.treasureName}!
            </h2>

            {isScoredMode ? (
              <div
                className={`rounded-3xl border p-5 shadow-2xl space-y-3 backdrop-blur-md ${
                  isLight
                    ? 'bg-white/92 border-amber-300 text-slate-900'
                    : 'bg-slate-950/85 border-amber-400/50 text-white'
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
                                  ? `Время: ${rec.timeSec}с · Скорость: +${rec.speedPoints}`
                                  : `Time: ${rec.timeSec}s · Speed: +${rec.speedPoints} pts`}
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
                    ? 'bg-white/92 border-emerald-300 text-slate-900'
                    : 'bg-slate-950/85 border-emerald-400/50 text-white'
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

export default ThreeEatingTradition;
