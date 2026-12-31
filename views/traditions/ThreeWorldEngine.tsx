import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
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
import {
  ThreeSparkSystem,
  animateLiveMouthRig,
  create3DPropMesh,
  createLiveMouthRig,
  createPuppetRig,
  createScreenUnprojector,
  mapCamToScreen,
  setPuppetDemoPose,
} from './threeShared';
import { Hand } from 'lucide-react';

interface ThreeWorldEngineProps {
  country: CountryTradition;
  tradition: TraditionItem;
  playMode: PlayMode;
  hardwareMode: InputHardwareMode;
  allowPointerKeyboard: boolean;
  arBgEnabled: boolean;
  lang: LanguageCode;
  isPaused: boolean;
  detectedInputRef: React.MutableRefObject<DetectedInput | null>;
  videoElement: HTMLVideoElement | null;
  onScore: (points: number) => void;
  onProgress: (done: number, goal: number) => void;
  onGoalComplete: () => void;
}

function checkPoseMatch(pose: any[], check: string): number {
  if (!pose || pose.length < 25) return 0;
  const ls = pose[11], rs = pose[12], lw = pose[15], rw = pose[16], lh = pose[23], rh = pose[24], nose = pose[0];
  if (!ls || !rs || !lw || !rw || !lh || !rh) return 0;
  const shoulderY = (ls.y + rs.y) / 2;
  const hipY = (lh.y + rh.y) / 2;
  const torsoH = Math.max(0.08, Math.abs(hipY - shoulderY));
  const shoulderW = Math.max(0.06, Math.abs(ls.x - rs.x));

  if (check === 'arms_up') {
    const lUp = lw.y < shoulderY - torsoH * 0.18;
    const rUp = rw.y < shoulderY - torsoH * 0.18;
    return (lUp ? 0.5 : 0) + (rUp ? 0.5 : 0);
  }
  if (check === 'wide_t') {
    const span = Math.abs(lw.x - rw.x);
    const level = Math.abs(lw.y - shoulderY) < torsoH * 0.65 && Math.abs(rw.y - shoulderY) < torsoH * 0.65;
    return span > shoulderW * 2.0 && level ? 1 : span > shoulderW * 1.55 ? 0.55 : 0.15;
  }
  if (check === 'left_up') return lw.y < shoulderY - torsoH * 0.15 || rw.y < shoulderY - torsoH * 0.15 ? 1 : 0.2;
  if (check === 'right_up') return rw.y < shoulderY - torsoH * 0.15 || lw.y < shoulderY - torsoH * 0.15 ? 1 : 0.2;
  if (check === 'squat') {
    const kneeY = ((pose[25]?.y ?? hipY + torsoH) + (pose[26]?.y ?? hipY + torsoH)) / 2;
    return Math.abs(kneeY - hipY) < torsoH * 0.68 ? 1 : 0.25;
  }
  if (check === 'bow') return nose && nose.y > shoulderY - torsoH * 0.15 ? 1 : 0.2;
  return 0;
}

// Create bespoke centerpiece 3D Instrument for Rhythm traditions (Japan Bell, Romania Drum, Korea Yutnori, Israel Shofar)
function createRhythmInstrument3D(traditionId: string): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.88, roughness: 0.2 });

  if (traditionId === 'japan_joya_no_kane') {
    const bell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.72, 1.15, 24),
      new THREE.MeshStandardMaterial({ color: 0x92400e, metalness: 0.85, roughness: 0.28 })
    );
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.07, 10, 28), goldMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.52;
    g.add(bell, rim);
  } else if (traditionId === 'romania_bear_dance') {
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.78, 0.78, 0.52, 24),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.5 })
    );
    drum.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(
      new THREE.CircleGeometry(0.72, 24),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 })
    );
    head.position.z = 0.27;
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.06, 10, 24), goldMat);
    hoop.position.z = 0.25;
    g.add(drum, head, hoop);
  } else if (traditionId === 'korea_sebae_yutnori') {
    // 4 Carved Wooden Yutnori Sticks!
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });
    for (let i = 0; i < 4; i++) {
      const stick = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.95, 6, 12), woodMat);
      stick.position.set(-0.48 + i * 0.32, 0, 0);
      stick.rotation.z = (i - 1.5) * 0.14;
      g.add(stick);
    }
  } else {
    // Israel Curved Golden Shofar Horn + Red Apple
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.65, -0.25, 0),
      new THREE.Vector3(-0.1, -0.32, 0.12),
      new THREE.Vector3(0.45, 0.05, 0.1),
      new THREE.Vector3(0.72, 0.52, 0),
    ]);
    const horn = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 22, 0.14, 12, false),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.35 })
    );
    const bellEnd = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.34, 14), goldMat);
    bellEnd.position.set(0.76, 0.58, 0);
    bellEnd.rotation.z = -0.5;
    g.add(horn, bellEnd);
  }
  return g;
}

const ThreeWorldEngine: React.FC<ThreeWorldEngineProps> = ({
  country,
  tradition,
  playMode,
  allowPointerKeyboard,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  videoElement,
  onScore,
  onProgress,
  onGoalComplete,
}) => {
  const isRu = lang === 'ru';
  const t = UI_STRINGS[lang];
  const cfg: CanvasTraditionTheme =
    CANVAS_TRADITION_THEMES[tradition.id] || CANVAS_TRADITION_THEMES.italy_twelve_lentils;
  const isScoredMode = playMode !== 'collaborative';

  const [statusPrompt, setStatusPrompt] = useState<string>(tradition.title);
  const [feedbackBanner, setFeedbackBanner] = useState<{ text: string; color: string } | null>(null);
  const [handTracked, setHandTracked] = useState(false);

  const mountRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(isPaused);
  const allowPointerKeyboardRef = useRef(allowPointerKeyboard);
  const completedRef = useRef(false);
  const manualTriggerRef = useRef(false);
  const mouseRef = useRef({ x: 0, y: 0, active: false, down: false });

  useEffect(() => { pausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPointerKeyboardRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  useEffect(() => {
    completedRef.current = false;
    onProgress(0, cfg.targetGoal);
    const onKey = (e: KeyboardEvent) => {
      if (!allowPointerKeyboardRef.current) return;
      if (e.code === 'Space') {
        e.preventDefault();
        manualTriggerRef.current = true;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tradition.id]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(0, 0.2, 8.6);
    camera.lookAt(0, -0.1, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Rich Festive 3D Lighting
    scene.add(new THREE.AmbientLight(0xf1f5f9, 0.92));
    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
    dirLight.position.set(4, 6, 6);
    scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rimLight.position.set(-5, 2, -2);
    scene.add(rimLight);
    const warmLight = new THREE.PointLight(new THREE.Color(cfg.accent).getHex(), 1.4, 14);
    warmLight.position.set(0, 0.8, 3.5);
    scene.add(warmLight);

    const sparks = new ThreeSparkSystem(scene);
    const screenToWorld = createScreenUnprojector(camera, 0.5);

    // 1. Live 3D Hand Cursors (up to 2 hands!)
    const handCursors = [0, 1].map((idx) => {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.25, 0.042, 10, 24),
        new THREE.MeshBasicMaterial({
          color: idx === 0 ? 0x38bdf8 : 0xfbbf24,
          transparent: true,
          opacity: 0.92,
        })
      );
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      g.add(ring, core);
      g.visible = false;
      scene.add(g);
      return { g, ring, pos: new THREE.Vector3(), active: false, fist: false };
    });

    // 3. Mode-Specific 3D Scene Objects
    const mode = cfg.specialMode || 'four_hand_collect';
    const accentHex = new THREE.Color(cfg.accent).getHex();

    // Live 1:1 3D Animated Mouth (Italy Lentils & Estonia 7 Lucky Bites)
    const needsMouth = mode === 'italy_lentils' || mode === 'estonia_stop_ancestor';
    const liveMouth = createLiveMouthRig(accentHex);
    liveMouth.group.visible = needsMouth;
    scene.add(liveMouth.group);

    // Articulated 3D Character Puppet (Jump, Pose Demo Guide, Dodge Run, Bali Freeze, Italy Cheer)
    const needsPuppet =
      mode === 'denmark_midnight_jump' ||
      mode === 'waves_or_bonfires' ||
      mode === 'pose_relay' ||
      mode === 'dodge_run' ||
      mode === 'bali_freeze';
    const puppetColorMap: Record<string, [number, number, number]> = {
      denmark: [0xdc2626, 0xffffff, 0x1e293b],
      brazil: [0x16a34a, 0xfacc15, 0x1d4ed8],
      iran: [0x15803d, 0xf97316, 0x7c2d12],
      scotland: [0x1d4ed8, 0xf8fafc, 0x1e3a8a],
      netherlands: [0xf97316, 0xffffff, 0x1d4ed8],
      colombia: [0xfacc15, 0x1d4ed8, 0xdc2626],
      china: [0xdc2626, 0xfacc15, 0x991b1b],
      india: [0xf97316, 0x4ade80, 0x7e22ce],
      egypt_coptic: [0xca8a04, 0xdc2626, 0x1e293b],
      indonesia_bali: [0x9333ea, 0xfbbf24, 0x312e81],
    };
    const [pCoat, pAcc, pHat] = puppetColorMap[country.id] || [0x2563eb, 0xfacc15, 0x1e293b];
    const puppet = createPuppetRig(pCoat, pAcc, pHat);
    puppet.group.visible = needsPuppet;
    if (mode === 'pose_relay') {
      // Pose Demo Mannequin sits cleanly on the RIGHT side demonstrating the exact target 3D pose!
      puppet.group.position.set(2.85, -1.25, 0.2);
      puppet.group.scale.setScalar(1.22);
      puppet.group.rotation.y = -0.3;
    } else if (mode === 'dodge_run') {
      puppet.group.position.set(0, -2.25, 0.35);
      puppet.group.scale.setScalar(1.05);
      if (tradition.id === 'colombia_suitcase_run') {
        const bag = create3DPropMesh('colombia_suitcase_run');
        puppet.propSlot.add(bag);
      }
    } else {
      puppet.group.position.set(0, -2.2, 0.3);
      puppet.group.scale.setScalar(1.1);
    }
    scene.add(puppet.group);

    // Pose Scan Progress 3D Ring (around the right-side Pose Demo Mannequin)
    const poseBgRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.06, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.65 })
    );
    poseBgRing.position.set(2.85, -0.25, 0.0);
    poseBgRing.visible = mode === 'pose_relay';
    scene.add(poseBgRing);

    const poseGlowRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.085, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 })
    );
    poseGlowRing.position.set(2.85, -0.25, 0.05);
    poseGlowRing.visible = mode === 'pose_relay';
    scene.add(poseGlowRing);

    // Jump Obstacles (3D Rolling Blue Ocean Wave / 3D Crackling Bonfire / 3D Danish Wooden Chair)
    const obstacleGroup = new THREE.Group();
    obstacleGroup.visible = mode === 'waves_or_bonfires' || mode === 'denmark_midnight_jump';
    if (tradition.id === 'brazil_seven_waves') {
      const waveMat = new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.2,
        metalness: 0.15,
        emissive: 0x0369a1,
        emissiveIntensity: 0.3,
      });
      const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 1.4, 18), waveMat);
      crest.rotation.x = Math.PI / 2;
      const foam = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.24, 1.1, 6, 12),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.8 })
      );
      foam.rotation.x = Math.PI / 2;
      foam.position.set(-0.28, 0.42, 0);
      obstacleGroup.add(crest, foam);
    } else if (tradition.id === 'iran_bonfire_jump') {
      const logMat = new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.8 });
      for (const a of [-0.5, 0.5]) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.1, 8), logMat);
        log.rotation.z = Math.PI / 2;
        log.rotation.y = a;
        log.position.y = -0.2;
        obstacleGroup.add(log);
      }
      const flame1 = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 1.1, 8),
        new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.85 })
      );
      flame1.position.y = 0.35;
      const flame2 = new THREE.Mesh(
        new THREE.ConeGeometry(0.26, 0.72, 8),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.9 })
      );
      flame2.position.y = 0.25;
      obstacleGroup.add(flame1, flame2);
    } else if (mode === 'denmark_midnight_jump') {
      // 3D Danish Wooden Chair underneath Puppet!
      const wood = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.85), wood);
      seat.position.y = 0.4;
      obstacleGroup.add(seat);
      for (const [lx, lz] of [[-0.4, -0.35], [0.4, -0.35], [-0.4, 0.35], [0.4, 0.35]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.6, 8), wood);
        leg.position.set(lx, 0.1, lz);
        obstacleGroup.add(leg);
      }
      obstacleGroup.position.set(0, -2.4, 0.2);
    }
    scene.add(obstacleGroup);

    // Estonia 3D Feast Plate & Glowing Candlelit Ancestor Plate (Lower-Right)
    const estoniaPlateGroup = new THREE.Group();
    estoniaPlateGroup.position.set(2.35, -1.65, 0.35);
    estoniaPlateGroup.visible = mode === 'estonia_stop_ancestor';
    const eDish = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.78, 0.12, 28),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 })
    );
    const eBiteMesh = create3DPropMesh('estonia_lucky_meals', false, 0);
    eBiteMesh.position.y = 0.32;
    const eCandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.65, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.5 })
    );
    eCandle.position.y = 0.38;
    eCandle.visible = false;
    estoniaPlateGroup.add(eDish, eBiteMesh, eCandle);
    scene.add(estoniaPlateGroup);

    const carriedBite = create3DPropMesh('estonia_lucky_meals', false, 1);
    carriedBite.visible = false;
    scene.add(carriedBite);

    // Bali 3D Ogoh-Ogoh Torch Orb / Nyepi Floating Lotus (Right side)
    const baliOrb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.68, 1),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.75 })
    );
    baliOrb.position.set(2.75, 0.15, 0.2);
    baliOrb.visible = mode === 'bali_freeze';
    scene.add(baliOrb);

    // Rhythm 3D Centerpiece Instrument + Closing 3D Timing Torus Ring (Docked Right-Center so face stays clear!)
    const rhythmGroup = new THREE.Group();
    rhythmGroup.position.set(2.25, -0.35, 0.3);
    rhythmGroup.visible = mode === 'esp32_rhythm_gong';
    const rhythmInstrument = createRhythmInstrument3D(tradition.id);
    rhythmGroup.add(rhythmInstrument);
    const rhythmTargetRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.06, 12, 36),
      new THREE.MeshBasicMaterial({ color: accentHex })
    );
    rhythmGroup.add(rhythmTargetRing);
    const rhythmClosingRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.055, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
    );
    rhythmGroup.add(rhythmClosingRing);
    scene.add(rhythmGroup);

    // Calm 3D Silver Crescent Moon (Islamic World)
    const crescentGroup = new THREE.Group();
    crescentGroup.position.set(0, -0.1, -0.2);
    crescentGroup.visible = mode === 'calm_crescent';
    const moonArc = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.16, 12, 36, Math.PI * 1.15),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2, emissive: 0x38bdf8, emissiveIntensity: 0.2 })
    );
    moonArc.rotation.z = Math.PI * 0.45;
    crescentGroup.add(moonArc);
    scene.add(crescentGroup);

    // Aim Reticle 3D Ring (for esp32_aim_trigger)
    const aimReticle = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.045, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
    );
    aimReticle.visible = mode === 'esp32_aim_trigger';
    scene.add(aimReticle);

    // Dynamic 3D Items & 3D Slots Pools
    interface ActiveItem3D {
      mesh: THREE.Group;
      vel: THREE.Vector3;
      isHaz: boolean;
      dwell: number;
      ring?: THREE.Mesh;
      active: boolean;
    }
    const activeItems: ActiveItem3D[] = [];

    interface Slot3D {
      mesh: THREE.Group;
      ring: THREE.Mesh;
      pos: THREE.Vector3;
      lit: boolean;
      label: string;
    }
    const slots3D: Slot3D[] = [];

    // Initialize 3D Slots (Iran Haft-Sin, India 6 Flavors, NZ Matariki 9 Stars, Islamic 8 Lanterns)
    if (mode === 'four_hand_slots' || mode === 'calm_crescent') {
      const count = mode === 'calm_crescent' ? cfg.targetGoal : cfg.goodItems.length;
      for (let i = 0; i < count; i++) {
        let px = 0, py = 0;
        if (mode === 'calm_crescent') {
          const frac = i / Math.max(1, count - 1);
          const a = Math.PI * 0.55 + frac * Math.PI * 1.05;
          px = Math.cos(a) * 2.35;
          py = -0.15 + Math.sin(a) * 1.85;
        } else {
          // Outer ring around player's face so player's face stays clear in center!
          const a = (i / count) * Math.PI * 2 - Math.PI / 2;
          px = Math.cos(a) * 2.85;
          py = -0.2 + Math.sin(a) * 1.75;
        }
        const pos = new THREE.Vector3(px, py, 0.45);
        const prop = create3DPropMesh(tradition.id, false, i);
        prop.position.copy(pos);
        prop.scale.setScalar(0.85);
        scene.add(prop);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.46, 0.045, 10, 24),
          new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.7 })
        );
        ring.position.copy(pos);
        scene.add(ring);

        slots3D.push({
          mesh: prop,
          ring,
          pos,
          lit: false,
          label: cfg.goodItems[i]?.label || `#${i + 1}`,
        });
      }
    }

    // Gameplay State Variables
    let doneCount = 0;
    let spawnTimer = 0;
    let smoothMouthOpen = 0;
    let smoothMouthScale = 1.0;
    let smoothMouthRoll = 0;
    const smoothMouthWorld = new THREE.Vector3(0, 0.85, 0.45);
    let wasMouthOpen = false;
    let holdingEstoniaBite = false;
    let baselineShoulderY: number | null = null;
    let jumpCooldown = 0;
    let puppetJumpVel = 0;
    let puppetJumpY = 0;
    let waveX = 4.2;
    let countdownVal = 2.8;
    let poseIdx = 0;
    let poseHold = 0;
    let dodgePlayerX = 0;
    let baliPhase: 'DANCE' | 'STILL' = 'DANCE';
    let baliTimer = 0;
    let prevMotionPt: { x: number; y: number } | null = null;
    let ringProg = 0;
    let ringHitThisBeat = false;
    let fistCooldown = 0;

    const showFeedback = (text: string, color = '#4ade80') => {
      setFeedbackBanner({ text, color });
      setTimeout(() => {
        setFeedbackBanner((cur) => (cur?.text === text ? null : cur));
      }, 1000);
    };

    const award = (pts: number, msg: string, worldPos?: THREE.Vector3, colorHex = 0x4ade80) => {
      if (completedRef.current) return;
      doneCount += 1;
      if (worldPos) sparks.burst(worldPos, colorHex, 18);
      if (isScoredMode) onScore(pts);
      onProgress(doneCount, cfg.targetGoal);
      showFeedback(msg, '#4ade80');

      if (doneCount >= cfg.targetGoal) {
        completedRef.current = true;
        playFireworkBoom();
        sparks.burst(new THREE.Vector3(0, 0.8, 0.5), 0xfacc15, 36, 0.24);
        sparks.burst(new THREE.Vector3(-2, 1.2, 0.2), 0x38bdf8, 28, 0.22);
        setTimeout(() => onGoalComplete(), 900);
      }
    };

    const onResize = () => {
      if (!container) return;
      const rw = container.clientWidth || window.innerWidth;
      const rh = container.clientHeight || window.innerHeight;
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
    };
    window.addEventListener('resize', onResize);

    const onPointerMove = (e: PointerEvent) => {
      if (!allowPointerKeyboardRef.current) return;
      const r = renderer.domElement.getBoundingClientRect();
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

      // 1. Track Up to 2 Hands in 3D World Space (Camera Hands -> Pose Wrists -> Mouse Fallback)
      const trackedHands: { world: THREE.Vector3; sx: number; sy: number; fist: boolean }[] = [];
      if (inp?.landmarks && inp.landmarks.length > 0) {
        inp.landmarks.slice(0, 2).forEach((hand: any[], idx: number) => {
          const tip = hand[9] || hand[8] || hand[0];
          if (tip) {
            const p = mapCamToScreen(tip.x, tip.y, cw, ch, arBgEnabled, videoElement);
            const g = inp.gestures?.[idx];
            trackedHands.push({
              world: screenToWorld(p.x, p.y, cw, ch),
              sx: p.x,
              sy: p.y,
              fist: g === GestureType.CLOSED_FIST || g === GestureType.OK_SIGN,
            });
          }
        });
      } else if (inp?.poses?.[0]) {
        for (const wIdx of [15, 16]) {
          const wp = inp.poses[0][wIdx];
          if (wp && (wp.visibility ?? 0) > 0.45) {
            const p = mapCamToScreen(wp.x, wp.y, cw, ch, arBgEnabled, videoElement);
            trackedHands.push({ world: screenToWorld(p.x, p.y, cw, ch), sx: p.x, sy: p.y, fist: false });
          }
        }
      } else if (allowPointerKeyboardRef.current && mouseRef.current.active) {
        trackedHands.push({
          world: screenToWorld(mouseRef.current.x, mouseRef.current.y, cw, ch),
          sx: mouseRef.current.x,
          sy: mouseRef.current.y,
          fist: mouseRef.current.down,
        });
      }

      handCursors.forEach((hc, idx) => {
        const th = trackedHands[idx];
        if (th) {
          if (!hc.active) hc.pos.copy(th.world);
          else hc.pos.lerp(th.world, 0.38);
          hc.active = true;
          hc.fist = th.fist;
          hc.g.visible = true;
          hc.g.position.copy(hc.pos);
          (hc.ring.material as THREE.MeshBasicMaterial).color.setHex(
            th.fist ? 0x4ade80 : idx === 0 ? 0x38bdf8 : 0xfbbf24
          );
        } else {
          hc.active = false;
          hc.g.visible = false;
        }
      });
      setHandTracked(trackedHands.length > 0);

      // 2. Track Live 1:1 3D Mouth when needed
      const isMouthOpen = Boolean(inp?.mouthOpen);
      const mouthChewDone = !isMouthOpen && wasMouthOpen;
      let mouthSx = cw * 0.5;
      let mouthSy = ch * 0.36;

      if (needsMouth) {
        let targetScale = 1.05;
        let targetRoll = 0;
        if (inp?.faceLandmarks?.[13] && inp?.faceLandmarks?.[14]) {
          const fl = inp.faceLandmarks;
          const pT = mapCamToScreen(fl[13].x, fl[13].y, cw, ch, arBgEnabled, videoElement);
          const pB = mapCamToScreen(fl[14].x, fl[14].y, cw, ch, arBgEnabled, videoElement);
          mouthSx = (pT.x + pB.x) * 0.5;
          mouthSy = (pT.y + pB.y) * 0.5;
          if (fl[61] && fl[291]) {
            const pL = mapCamToScreen(fl[61].x, fl[61].y, cw, ch, arBgEnabled, videoElement);
            const pR = mapCamToScreen(fl[291].x, fl[291].y, cw, ch, arBgEnabled, videoElement);
            const wL = screenToWorld(pL.x, pL.y, cw, ch);
            const wR = screenToWorld(pR.x, pR.y, cw, ch);
            targetScale = Math.max(0.65, Math.min(2.0, wL.distanceTo(wR) * 1.15));
            const dx = wR.x >= wL.x ? wR.x - wL.x : wL.x - wR.x;
            const dy = wR.x >= wL.x ? wR.y - wL.y : wL.y - wR.y;
            targetRoll = Math.atan2(dy, dx);
          }
        }
        const mWorld = screenToWorld(mouthSx, mouthSy, cw, ch);
        mWorld.z = 0.42;
        smoothMouthWorld.lerp(mWorld, 0.42);
        smoothMouthScale += (targetScale - smoothMouthScale) * 0.3;
        smoothMouthRoll += (targetRoll - smoothMouthRoll) * 0.3;
        const rawOpen = Math.max(0, Math.min(1.25, ((inp?.mouthRatio ?? 0) - 0.03) * 2.6));
        smoothMouthOpen += (rawOpen - smoothMouthOpen) * 0.45;

        liveMouth.group.position.copy(smoothMouthWorld);
        liveMouth.group.scale.setScalar(smoothMouthScale);
        liveMouth.group.rotation.z = smoothMouthRoll;
        animateLiveMouthRig(liveMouth, smoothMouthOpen);
        liveMouth.haloMat.color.setHex(isMouthOpen ? 0x4ade80 : accentHex);
      }

      const consumeManual = () => {
        if (manualTriggerRef.current) {
          manualTriggerRef.current = false;
          return true;
        }
        return false;
      };

      // ==========================================================
      // MODE 1: ITALY 3D FALLING COIN-LENTILS INTO LIVE 3D MOUTH
      // ==========================================================
      if (mode === 'italy_lentils') {
        wasMouthOpen = isMouthOpen;
        setStatusPrompt(
          isRu
            ? `🍲 Ловите падающие 3D-монетки чечевицы открытым 3D-ртом! (${doneCount}/${cfg.targetGoal})`
            : `🍲 Open your 3D Mouth to catch falling 3D golden coin-lentils! (${doneCount}/${cfg.targetGoal})`
        );
        spawnTimer += dt;
        if (spawnTimer > 0.55 && activeItems.length < 7) {
          spawnTimer = 0;
          const m = create3DPropMesh('italy_twelve_lentils', false, doneCount);
          m.position.set((Math.random() - 0.5) * 4.8, 3.1, 0.5);
          scene.add(m);
          activeItems.push({
            mesh: m,
            vel: new THREE.Vector3(0, -(1.6 + Math.random() * 1.2), 0),
            isHaz: false,
            dwell: 0,
            active: true,
          });
        }
        const eatNow = isMouthOpen || consumeManual();
        for (const it of activeItems) {
          if (!it.active) continue;
          it.mesh.position.addScaledVector(it.vel, dt);
          it.mesh.rotation.y += dt * 4;
          if (eatNow && it.mesh.position.distanceTo(smoothMouthWorld) < 1.15) {
            it.active = false;
            scene.remove(it.mesh);
            playScoreDing();
            award(12, isRu ? '🍲 +Богатство!' : '🍲 Yum! +Wealth!', smoothMouthWorld, 0xfacc15);
          } else if (it.mesh.position.y < -3.2) {
            it.active = false;
            scene.remove(it.mesh);
          }
        }
      }

      // ==========================================================
      // MODE 2: ESTONIA 7 LUCKY 3D BITES + ANCESTOR PLATE STOP
      // ==========================================================
      else if (mode === 'estonia_stop_ancestor') {
        const isAncestor = doneCount >= cfg.targetGoal;
        eBiteMesh.visible = !isAncestor && !holdingEstoniaBite;
        eCandle.visible = isAncestor;
        eBiteMesh.rotation.y = elapsed * 2;

        if (!holdingEstoniaBite && !isAncestor) {
          if (handCursors[0].active && handCursors[0].pos.distanceTo(estoniaPlateGroup.position) < 1.35) {
            holdingEstoniaBite = true;
            playChime(2);
          }
        }
        carriedBite.visible = holdingEstoniaBite && !isAncestor;
        if (holdingEstoniaBite && handCursors[0].active) {
          carriedBite.position.lerp(handCursors[0].pos, 0.45);
          carriedBite.rotation.y = elapsed * 2.5;
        }

        const nearMouth =
          holdingEstoniaBite &&
          handCursors[0].active &&
          handCursors[0].pos.distanceTo(smoothMouthWorld) < 1.35;

        setStatusPrompt(
          isAncestor
            ? t.stopAncestorPlate
            : !holdingEstoniaBite
            ? isRu
              ? `🍽️ Возьмите 3D-угощение #${doneCount + 1} с тарелки справа!`
              : `🍽️ Grab 3D Lucky Bite #${doneCount + 1} from the plate on the right!`
            : nearMouth
            ? isRu
              ? '😮 ОТКРОЙТЕ И ЗАКРОЙТЕ РОТ!'
              : '😮 OPEN & CLOSE YOUR MOUTH TO EAT!'
            : isRu
            ? 'Поднесите 3D-угощение прямо к 3D-рту на лице!'
            : 'Bring the 3D Bite right to the live 3D Mouth!'
        );

        const manual = consumeManual();
        if (manual || (nearMouth && mouthChewDone)) {
          if (!isAncestor) {
            holdingEstoniaBite = false;
            playScoreDing();
            award(15, `🍽️ #${doneCount + 1}!`, smoothMouthWorld, 0x38bdf8);
          }
        }
        wasMouthOpen = isMouthOpen;
      }

      // ==========================================================
      // MODE 3: 3D FULL-BODY JUMP (DENMARK CHAIR / BRAZIL 7 WAVES / IRAN 7 BONFIRES)
      // ==========================================================
      else if (mode === 'denmark_midnight_jump' || mode === 'waves_or_bonfires') {
        const pose = inp?.poses?.[0];
        let jumped = consumeManual();
        if (pose?.[11] && pose?.[12] && pose?.[23] && pose?.[24]) {
          const shY = (pose[11].y + pose[12].y) / 2;
          const hipY = (pose[23].y + pose[24].y) / 2;
          const torso = Math.max(0.08, Math.abs(hipY - shY));
          if (baselineShoulderY === null) baselineShoulderY = shY;
          else {
            if (shY >= baselineShoulderY - torso * 0.1) baselineShoulderY = baselineShoulderY * 0.96 + shY * 0.04;
            const wristsHigh = pose[15] && pose[16] && pose[15].y < shY - torso * 0.4 && pose[16].y < shY - torso * 0.4;
            if (shY < baselineShoulderY - torso * 0.2 || wristsHigh) jumped = true;
          }
        }
        if (trackedHands.some((hd) => hd.sy < ch * 0.34)) jumped = true;
        if (jumpCooldown > 0) jumpCooldown -= dt;

        if (jumped && puppetJumpY <= 0.05) {
          puppetJumpVel = 0.24;
        }
        puppetJumpVel -= 0.013;
        puppetJumpY = Math.max(0, puppetJumpY + puppetJumpVel);
        if (puppetJumpY <= 0) puppetJumpVel = 0;

        puppet.group.position.y = -2.15 + puppetJumpY;
        puppet.leftArm.rotation.z = puppetJumpY > 0.1 ? -2.7 : -0.35;
        puppet.rightArm.rotation.z = puppetJumpY > 0.1 ? 2.7 : 0.35;

        if (mode === 'denmark_midnight_jump') {
          countdownVal -= dt;
          const label = countdownVal > 0.3 ? `${Math.ceil(countdownVal)}...` : isRu ? 'ПРЫГАЙТЕ! 00:00!' : 'JUMP NOW! 00:00!';
          setStatusPrompt(`🎉 ${label} (${doneCount}/${cfg.targetGoal})`);
          if (countdownVal <= 0.45 && (jumped || puppetJumpY > 0.25) && jumpCooldown <= 0) {
            jumpCooldown = 0.65;
            countdownVal = 2.4;
            playPerfectParry();
            award(25, isRu ? '🎉 ПРЫЖОК В ЯНВАРЬ!' : '🎉 LEAPED INTO JANUARY!', new THREE.Vector3(0, -1, 0.4), 0x4ade80);
          } else if (countdownVal < -1.1) {
            countdownVal = 2.4;
          }
        } else {
          // Approaching 3D Wave or 3D Bonfire!
          const speed = 3.2;
          waveX -= speed * dt;
          obstacleGroup.position.set(waveX, -1.95, 0.35);
          obstacleGroup.rotation.y = Math.sin(elapsed * 4) * 0.15;
          setStatusPrompt(
            isRu
              ? `Прыгните (или вскиньте руки), когда 3D-${tradition.id === 'brazil_seven_waves' ? 'волна' : 'костёр'} подойдёт! (${doneCount}/${cfg.targetGoal})`
              : `JUMP (or raise both hands high) over each approaching 3D ${tradition.id === 'brazil_seven_waves' ? 'Wave' : 'Bonfire'}! (${doneCount}/${cfg.targetGoal})`
          );

          if (Math.abs(waveX) < 1.15 && (jumped || puppetJumpY > 0.2) && jumpCooldown <= 0) {
            jumpCooldown = 0.55;
            waveX = 4.5;
            playPerfectParry();
            award(20, isRu ? `✨ Желание #${doneCount + 1}!` : `✨ Wish #${doneCount + 1} Cleared!`, new THREE.Vector3(0, -1.2, 0.5), accentHex);
          } else if (waveX < -4.2) {
            waveX = 4.5;
          }
        }
      }

      // ==========================================================
      // MODE 4: 3D FULL-BODY POSE RELAY (3D MANNEQUIN SHOWS EXACT TARGET POSE!)
      // ==========================================================
      else if (mode === 'pose_relay') {
        const poseList = cfg.poses || [{ name: 'Raise Both Hands High!', emoji: '⭐', check: 'arms_up' }];
        const target = poseList[poseIdx % poseList.length];
        setPuppetDemoPose(puppet, target.check, elapsed);

        const pose = inp?.poses?.[0];
        let match = pose ? checkPoseMatch(pose, target.check) : 0;
        if (match < 0.5 && trackedHands.length > 0) {
          if (target.check === 'arms_up' && trackedHands.some((hd) => hd.sy < ch * 0.38)) match = 0.9;
          if (target.check === 'wide_t' && trackedHands.length >= 2 && Math.abs(trackedHands[0].sx - trackedHands[1].sx) > cw * 0.3) match = 0.9;
          if ((target.check === 'left_up' || target.check === 'right_up') && trackedHands.some((hd) => hd.sy < ch * 0.45)) match = 0.85;
        }
        if (consumeManual()) poseHold = 1;

        if (match >= 0.72) poseHold = Math.min(1, poseHold + dt * 1.45);
        else poseHold = Math.max(0, poseHold - dt * 0.65);

        poseGlowRing.scale.setScalar(0.55 + poseHold * 0.48);
        (poseGlowRing.material as THREE.MeshBasicMaterial).color.setHex(
          match >= 0.72 ? 0x4ade80 : 0x38bdf8
        );

        setStatusPrompt(
          match >= 0.72
            ? `${target.emoji} ${target.name} · ${t.holdPoseScanning} ${Math.round(poseHold * 100)}%`
            : `${target.emoji} ${target.name} — ${isRu ? 'Повторите позу 3D-персонажа справа!' : 'Copy the 3D character pose on the right!'}`
        );

        if (poseHold >= 1) {
          poseHold = 0;
          poseIdx += 1;
          playPerfectParry();
          award(20, `✨ ${target.name}`, new THREE.Vector3(2.85, -0.25, 0.5), 0x4ade80);
        }
      }

      // ==========================================================
      // MODE 5: 3D FULL-BODY DODGE RUN (NETHERLANDS WINDMILL / COLOMBIA SUITCASE)
      // ==========================================================
      else if (mode === 'dodge_run') {
        const pose = inp?.poses?.[0];
        let targetX = dodgePlayerX;
        if (pose?.[11] && pose?.[12]) {
          const cx = mapCamToScreen((pose[11].x + pose[12].x) / 2, 0.5, cw, ch, arBgEnabled, videoElement).x;
          targetX = screenToWorld(cx, ch * 0.75, cw, ch).x;
        } else if (inp?.faceLandmarks?.[1]) {
          const cx = mapCamToScreen(inp.faceLandmarks[1].x, 0.5, cw, ch, arBgEnabled, videoElement).x;
          targetX = screenToWorld(cx, ch * 0.75, cw, ch).x;
        } else if (handCursors[0].active) {
          targetX = handCursors[0].pos.x;
        }
        dodgePlayerX += (Math.max(-3.6, Math.min(3.6, targetX)) - dodgePlayerX) * 0.22;
        puppet.group.position.x = dodgePlayerX;
        puppet.leftLeg.rotation.x = Math.sin(elapsed * 10) * 0.45;
        puppet.rightLeg.rotation.x = -Math.sin(elapsed * 10) * 0.45;
        puppet.leftArm.rotation.z = -0.5;
        puppet.rightArm.rotation.z = 0.5;

        setStatusPrompt(
          isRu
            ? `Двигайтесь влево/вправо, уворачиваясь от 3D-помех и собирая цели! (${doneCount}/${cfg.targetGoal})`
            : `Sidestep Left/Right to dodge 3D hazards & collect targets! (${doneCount}/${cfg.targetGoal})`
        );

        spawnTimer += dt;
        if (spawnTimer > 0.55 && activeItems.length < 7) {
          spawnTimer = 0;
          const isHaz = Boolean(cfg.hazardItems && Math.random() < 0.3);
          const m = create3DPropMesh(tradition.id, isHaz, doneCount);
          m.position.set((Math.random() - 0.5) * 6.4, 3.1, 0.35);
          scene.add(m);
          activeItems.push({
            mesh: m,
            vel: new THREE.Vector3(0, -(2.4 + Math.random() * 1.4), 0),
            isHaz,
            dwell: 0,
            active: true,
          });
        }

        const playerPos = new THREE.Vector3(dodgePlayerX, -1.6, 0.35);
        for (const it of activeItems) {
          if (!it.active) continue;
          it.mesh.position.addScaledVector(it.vel, dt);
          it.mesh.rotation.y += dt * 3;
          if (it.mesh.position.distanceTo(playerPos) < 0.92) {
            it.active = false;
            scene.remove(it.mesh);
            if (it.isHaz) {
              playHitFail();
              sparks.burst(playerPos, 0xf87171, 14);
              showFeedback(isRu ? 'Ой! Помеха!' : 'Oops! Hazard hit!', '#f87171');
            } else {
              playScoreDing();
              award(15, '+15!', playerPos, 0x4ade80);
            }
          } else if (it.mesh.position.y < -3.2) {
            it.active = false;
            scene.remove(it.mesh);
          }
        }
        if (consumeManual()) {
          award(15, '+15!', playerPos, 0x4ade80);
        }
      }

      // ==========================================================
      // MODE 6: 3D BALI NYEPI (OGOH-OGOH DANCE -> TOTAL STILLNESS)
      // ==========================================================
      else if (mode === 'bali_freeze') {
        baliTimer += dt;
        const cycleLen = baliPhase === 'DANCE' ? 4.4 : 3.2;
        if (baliTimer >= cycleLen) {
          baliTimer = 0;
          baliPhase = baliPhase === 'DANCE' ? 'STILL' : 'DANCE';
          playFreezeAlert();
        }
        const pose = inp?.poses?.[0];
        const curPt = pose?.[0]
          ? { x: pose[0].x, y: pose[0].y }
          : trackedHands[0]
          ? { x: trackedHands[0].sx / cw, y: trackedHands[0].sy / ch }
          : null;
        let motion = 0;
        if (curPt && prevMotionPt) motion = Math.hypot(curPt.x - prevMotionPt.x, curPt.y - prevMotionPt.y);
        prevMotionPt = curPt;

        const isDance = baliPhase === 'DANCE';
        setStatusPrompt(isDance ? t.danceOgoh : t.freezeNyepi);
        (baliOrb.material as THREE.MeshStandardMaterial).color.setHex(isDance ? 0xf97316 : 0x38bdf8);
        (baliOrb.material as THREE.MeshStandardMaterial).emissive.setHex(isDance ? 0xea580c : 0x0284c7);
        baliOrb.rotation.y += dt * (isDance ? 5 : 0.4);
        baliOrb.scale.setScalar(isDance ? 1.15 + Math.sin(elapsed * 12) * 0.15 : 0.85);

        if (isDance) {
          puppet.leftArm.rotation.z = -2.2 + Math.sin(elapsed * 10) * 0.6;
          puppet.rightArm.rotation.z = 2.2 - Math.sin(elapsed * 10) * 0.6;
          if (motion > 0.014 || consumeManual()) {
            spawnTimer += dt;
            if (spawnTimer > 0.22) {
              spawnTimer = 0;
              award(5, isRu ? '🔥 Танцуем!' : '🔥 Banishing Negativity!', baliOrb.position, 0xf97316);
            }
          }
        } else {
          puppet.leftArm.rotation.z = -0.25;
          puppet.rightArm.rotation.z = 0.25;
          if (motion > 0.032 && isScoredMode) {
            playHitFail();
            showFeedback(isRu ? 'Тсс! Замрите!' : 'Shhh! Freeze 100% still!', '#f87171');
          } else {
            spawnTimer += dt;
            if (spawnTimer > 0.3) {
              spawnTimer = 0;
              award(5, isRu ? '🌺 Тишина Ньепи!' : '🌺 Peaceful Stillness!', baliOrb.position, 0x38bdf8);
            }
          }
        }
      }

      // ==========================================================
      // MODE 7: 3D COLLECT & SHATTER + 3D SLOTS / CONSTELLATION / CRESCENT LANTERNS
      // ==========================================================
      else if (mode === 'four_hand_collect' || mode === 'four_hand_slots' || mode === 'calm_crescent') {
        if (mode === 'four_hand_slots' || mode === 'calm_crescent') {
          setStatusPrompt(
            isRu
              ? `Коснитесь рукой всех 3D-символов вокруг! (${doneCount}/${slots3D.length})`
              : `Touch every glowing 3D symbol with your hand! (${doneCount}/${slots3D.length})`
          );
          for (const sl of slots3D) {
            sl.mesh.rotation.y += dt * (sl.lit ? 3.5 : 1.1);
            if (sl.lit) {
              sl.mesh.scale.setScalar(1.08);
              (sl.ring.material as THREE.MeshBasicMaterial).color.setHex(0x4ade80);
            } else {
              sl.ring.scale.setScalar(1 + 0.08 * Math.sin(elapsed * 5));
              if (handCursors.some((hc) => hc.active && hc.pos.distanceTo(sl.pos) < 0.85)) {
                sl.lit = true;
                playChime(Math.min(5, doneCount + 1));
                award(18, `✨ ${sl.label}!`, sl.pos, 0xfde047);
              }
            }
          }
          if (consumeManual()) {
            const next = slots3D.find((s) => !s.lit);
            if (next) {
              next.lit = true;
              playChime(3);
              award(18, `✨ ${next.label}!`, next.pos, 0xfde047);
            }
          }
        } else {
          // 3D Floating Collect / Shatter (Plates, Wheat, Fruits, Carp->Dragon, Parasols, Fireballs, Lamb)
          setStatusPrompt(
            isRu
              ? `Касайтесь и собирайте 3D-объекты руками! (${doneCount}/${cfg.targetGoal})`
              : `Swipe & catch the floating 3D objects with your hands! (${doneCount}/${cfg.targetGoal})`
          );
          spawnTimer += dt;
          if (spawnTimer > 0.48 && activeItems.length < 7) {
            spawnTimer = 0;
            const isHaz = Boolean(cfg.hazardItems && Math.random() < 0.24);
            const m = create3DPropMesh(tradition.id, isHaz, doneCount + activeItems.length);
            m.position.set((Math.random() - 0.5) * 6.2, -1.4 + Math.random() * 3.6, 0.45);
            scene.add(m);
            activeItems.push({
              mesh: m,
              vel: new THREE.Vector3((Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 0.9, 0),
              isHaz,
              dwell: 0,
              active: true,
            });
          }

          for (const it of activeItems) {
            if (!it.active) continue;
            it.mesh.position.addScaledVector(it.vel, dt);
            if (Math.abs(it.mesh.position.x) > 3.5) it.vel.x *= -1;
            if (it.mesh.position.y > 2.3 || it.mesh.position.y < -1.8) it.vel.y *= -1;
            it.mesh.rotation.y += dt * 2.2;
            it.mesh.rotation.x += dt * 0.8;

            if (handCursors.some((hc) => hc.active && hc.pos.distanceTo(it.mesh.position) < 0.95)) {
              it.active = false;
              const hitPos = it.mesh.position.clone();
              scene.remove(it.mesh);
              if (it.isHaz) {
                playHitFail();
                sparks.burst(hitPos, 0xef4444, 14);
                showFeedback(isRu ? 'Осторожно!' : 'Watch out!', '#f87171');
              } else {
                playScoreDing();
                const burstCol = tradition.id === 'denmark_lucky_plates' ? 0xf8fafc : accentHex;
                award(14, `+14!`, hitPos, burstCol);
              }
            }
          }
          if (consumeManual()) {
            const g = activeItems.find((i) => i.active && !i.isHaz);
            if (g) {
              g.active = false;
              const pos = g.mesh.position.clone();
              scene.remove(g.mesh);
              playScoreDing();
              award(14, '+14!', pos, accentHex);
            }
          }
        }
      }

      // ==========================================================
      // MODE 8: 3D AIM & TRIGGER + 3D RHYTHM BELL / DRUM / STICKS / SHOFAR
      // ==========================================================
      else if (mode === 'esp32_aim_trigger' || mode === 'esp32_rhythm_gong') {
        if (fistCooldown > 0) fistCooldown -= dt;
        const fistFired = handCursors[0].active && handCursors[0].fist && fistCooldown <= 0;
        if (fistFired) fistCooldown = 0.35;
        const manual = consumeManual();

        if (mode === 'esp32_rhythm_gong') {
          ringProg += dt * 0.85;
          if (ringProg >= 1.2) {
            ringProg = 0;
            ringHitThisBeat = false;
          }
          const scale = Math.max(0.32, 2.2 * (1 - ringProg * 0.82));
          rhythmClosingRing.scale.setScalar(scale);
          const inWindow = Math.abs(scale - 1.0) < 0.36;
          (rhythmClosingRing.material as THREE.MeshBasicMaterial).color.setHex(
            inWindow ? 0x4ade80 : 0x38bdf8
          );
          rhythmInstrument.rotation.z = Math.sin(elapsed * 3) * 0.12;

          setStatusPrompt(
            isRu
              ? `Поднимите руку (или сожмите кулак), когда 3D-кольцо сойдётся! (${doneCount}/${cfg.targetGoal})`
              : `Raise your hand (or close fist ✊) right as the 3D ring hits the target! (${doneCount}/${cfg.targetGoal})`
          );

          const handHigh = trackedHands.some((hd) => hd.sy < ch * 0.36);
          if ((handHigh || fistFired || manual) && !ringHitThisBeat && inWindow) {
            ringHitThisBeat = true;
            rhythmInstrument.rotation.z = 0.45;
            playPerfectParry();
            award(20, isRu ? '✨ ТОЧНО В ТАКТ!' : '✨ PERFECT 3D STRIKE!', rhythmGroup.position, 0xfde047);
          }
        } else {
          // 3D Aim & Burst (Pomegranate ruby explosion, Sydney Fireworks, Wax Omens, Soup, Jasmine, Flowers)
          setStatusPrompt(
            isRu
              ? `Наведите 3D-прицел на светящуюся цель и сожмите кулак ✊ (или задержите)! (${doneCount}/${cfg.targetGoal})`
              : `Aim the 3D Reticle onto each target & close fist ✊ (or hover) to trigger! (${doneCount}/${cfg.targetGoal})`
          );

          if (activeItems.filter((i) => i.active).length < 3) {
            const m = create3DPropMesh(tradition.id, false, doneCount + activeItems.length);
            const ring = new THREE.Mesh(
              new THREE.TorusGeometry(0.55, 0.045, 10, 24),
              new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.8 })
            );
            m.add(ring);
            m.position.set((Math.random() - 0.5) * 5.6, -1.2 + Math.random() * 3.1, 0.45);
            scene.add(m);
            activeItems.push({ mesh: m, vel: new THREE.Vector3(), isHaz: false, dwell: 0, ring, active: true });
          }

          const aimPos = handCursors[0].active
            ? handCursors[0].pos
            : new THREE.Vector3(-(inp?.headX ?? 0) * 2.5, 0, 0.5);
          aimReticle.position.lerp(aimPos, 0.42);
          aimReticle.rotation.z = elapsed * 2;

          for (const it of activeItems) {
            if (!it.active) continue;
            it.mesh.rotation.y += dt * 1.8;
            const hover = aimReticle.position.distanceTo(it.mesh.position) < 0.95;
            if (hover) it.dwell += dt * 1.65;
            else it.dwell = Math.max(0, it.dwell - dt);

            if (it.ring) {
              (it.ring.material as THREE.MeshBasicMaterial).color.setHex(hover ? 0x4ade80 : accentHex);
              it.ring.scale.setScalar(1 + it.dwell * 0.25);
            }

            if (hover && (fistFired || manual || it.dwell >= 1)) {
              it.active = false;
              const hitPos = it.mesh.position.clone();
              scene.remove(it.mesh);
              playFireworkBoom();
              const burstCol =
                tradition.id === 'greece_podariko_pomegranate'
                  ? 0xe11d48
                  : tradition.id === 'australia_harbour_fireworks'
                  ? [0x38bdf8, 0xfacc15, 0xf472b6][doneCount % 3]
                  : 0xfde047;
              award(18, '✨ +18!', hitPos, burstCol);
            }
          }
          if (manual) {
            const first = activeItems.find((i) => i.active);
            if (first) {
              first.active = false;
              const pos = first.mesh.position.clone();
              scene.remove(first.mesh);
              playFireworkBoom();
              award(18, '✨ +18!', pos, 0xfde047);
            }
          }
        }
      }

      // Prune inactive 3D items
      for (let i = activeItems.length - 1; i >= 0; i--) {
        if (!activeItems[i].active) activeItems.splice(i, 1);
      }

      sparks.update();
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      sparks.dispose();
      renderer.dispose();
    };
  }, [tradition.id, country.id, arBgEnabled, playMode, lang, videoElement]);

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none"
      style={{
        background: arBgEnabled
          ? 'linear-gradient(180deg, rgba(2,6,23,0.58) 0%, rgba(2,6,23,0.03) 20%, rgba(2,6,23,0.05) 78%, rgba(2,6,23,0.65) 100%)'
          : `linear-gradient(180deg, ${cfg.bgTop} 0%, ${cfg.bgBottom} 100%)`,
      }}
    >
      {/* Full-Screen Transparent Three.js 3D WebGL Scene */}
      <div ref={mountRef} className="absolute inset-0 z-10 cursor-pointer" />

      {/* Top Compact Guide Pill (Never blocks player's face!) */}
      <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 w-[92%] max-w-2xl">
        <div className="px-4 py-1.5 rounded-full bg-slate-950/82 border border-amber-400/55 backdrop-blur-md shadow-xl text-white text-xs md:text-sm font-bold text-center">
          {tradition.icon} {statusPrompt}
        </div>
        {feedbackBanner && (
          <div
            className="px-4 py-1 rounded-full bg-slate-950/92 border border-white/25 text-xs md:text-sm font-bold shadow-lg animate-fade-in-up"
            style={{ color: feedbackBanner.color }}
          >
            {feedbackBanner.text}
          </div>
        )}
      </div>

      {/* Bottom Compact Controls / Status Bar */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5">
        <div className="px-3.5 py-1.5 rounded-full bg-slate-950/80 border border-slate-700 text-xs font-mono text-slate-300 flex items-center gap-1.5">
          <Hand size={13} className={handTracked ? 'text-emerald-400' : 'text-amber-400'} />
          <span>
            {handTracked
              ? isRu
                ? '3D-Отслеживание активно'
                : '3D Tracking Active'
              : allowPointerKeyboard
              ? isRu
                ? 'Поднимите руку (или мышь)'
                : 'Raise Hand (or Mouse)'
              : isRu
              ? 'Поднимите руку перед камерой'
              : 'Raise Hand on Camera'}
          </span>
        </div>
        {allowPointerKeyboard && (
          <button
            type="button"
            onClick={() => {
              manualTriggerRef.current = true;
            }}
            className="px-3.5 py-1.5 rounded-full bg-amber-500/90 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow"
          >
            {isRu ? 'Действие (Space)' : 'Action (Space)'}
          </button>
        )}
      </div>
    </div>
  );
};

export default ThreeWorldEngine;
