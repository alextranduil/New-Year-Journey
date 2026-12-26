import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  CountryTradition,
  DetectedInput,
  GestureType,
  LanguageCode,
  PlayMode,
  TraditionItem,
} from '../../types';
import {
  playChime,
  playFireworkBoom,
  playHitFail,
  playPerfectParry,
  playScoreDing,
} from '../../services/soundService';
import { Hand } from 'lucide-react';

interface ThreeSpainGrapesProps {
  country: CountryTradition;
  tradition: TraditionItem;
  playMode: PlayMode;
  arBgEnabled: boolean;
  lang: LanguageCode;
  isPaused: boolean;
  detectedInputRef: React.MutableRefObject<DetectedInput | null>;
  videoElement: HTMLVideoElement | null;
  onScore: (points: number) => void;
  onProgress: (done: number, goal: number) => void;
  onGoalComplete: () => void;
}

// =========================================================================
// 1. REAL 3D PUERTA DEL SOL WATCH TOWER (Real Casa de Correos, Madrid)
// =========================================================================
interface WatchTowerRig {
  group: THREE.Group;
  bellPivot: THREE.Group;
  goldenBall: THREE.Mesh;
  minuteHand: THREE.Mesh;
  hourHand: THREE.Mesh;
  bellRingWave: THREE.Mesh;
}

function createPuertaDelSolTower(): WatchTowerRig {
  const group = new THREE.Group();

  const brickMat = new THREE.MeshStandardMaterial({ color: 0xb94a39, roughness: 0.72 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.25 });
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.3 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.9,
    roughness: 0.18,
    emissive: 0x713f12,
    emissiveIntensity: 0.3,
  });

  // Lower Palace Base
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.45, 1.2), brickMat);
  base.position.y = 0.72;
  group.add(base);

  // White Stone Trim Cornice
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.16, 1.32), stoneMat);
  cornice.position.y = 1.48;
  group.add(cornice);

  // 3 Glowing Arched Palace Windows
  for (const wx of [-0.62, 0, 0.62]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.58, 0.08), winGlowMat);
    win.position.set(wx, 0.75, 0.6);
    group.add(win);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.12), stoneMat);
    frame.position.set(wx, 1.06, 0.61);
    group.add(frame);
  }

  // Upper Clock Turret
  const turret = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.45, 1.05), stoneMat);
  turret.position.y = 2.26;
  group.add(turret);

  // Dark Slate Sloped Roof Cap
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.06, 0.55, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 3.25;
  group.add(roof);

  // Illuminated 3D Clock Face
  const clockCenterY = 2.3;
  const clockZ = 0.55;
  const clockBezel = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.065, 12, 32), goldMat);
  clockBezel.position.set(0, clockCenterY, clockZ);
  group.add(clockBezel);

  const clockDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.47, 32),
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde68a,
      emissiveIntensity: 0.55,
    })
  );
  clockDisc.position.set(0, clockCenterY, clockZ - 0.01);
  group.add(clockDisc);

  // 12 Hour Markers
  const tickMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(i % 3 === 0 ? 0.045 : 0.025, i % 3 === 0 ? 0.09 : 0.055, 0.02),
      tickMat
    );
    tick.position.set(Math.sin(a) * 0.37, clockCenterY + Math.cos(a) * 0.37, clockZ + 0.01);
    tick.rotation.z = -a;
    group.add(tick);
  }

  // Rotating 3D Clock Hands
  const hourGeom = new THREE.BoxGeometry(0.045, 0.24, 0.025);
  hourGeom.translate(0, 0.1, 0);
  const hourHand = new THREE.Mesh(hourGeom, tickMat);
  hourHand.position.set(0, clockCenterY, clockZ + 0.025);
  group.add(hourHand);

  const minGeom = new THREE.BoxGeometry(0.032, 0.36, 0.025);
  minGeom.translate(0, 0.15, 0);
  const minuteHand = new THREE.Mesh(minGeom, tickMat);
  minuteHand.position.set(0, clockCenterY, clockZ + 0.035);
  group.add(minuteHand);

  // Wrought-Iron Rooftop Bell Cage (Templete)
  const cageBaseY = 3.5;
  for (const [px, pz] of [
    [-0.36, -0.36],
    [0.36, -0.36],
    [-0.36, 0.36],
    [0.36, 0.36],
  ]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 8), ironMat);
    pillar.position.set(px, cageBaseY + 0.42, pz);
    group.add(pillar);
  }
  const cageTop = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 8, 24), ironMat);
  cageTop.rotation.x = Math.PI / 2;
  cageTop.position.y = cageBaseY + 0.85;
  group.add(cageTop);

  // Spire Pole + Famous Dropping Golden Midnight Ball ("La Bola")
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.95, 8), ironMat);
  spire.position.y = cageBaseY + 1.25;
  group.add(spire);

  const goldenBall = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), goldMat);
  goldenBall.position.y = cageBaseY + 1.62; // Drops down to cageBaseY + 0.96 across 4 warning chimes!
  group.add(goldenBall);

  // Swinging 3D Bronze Bell inside Cage
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, cageBaseY + 0.78, 0);
  const bellMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.85,
    roughness: 0.25,
    emissive: 0x78350f,
    emissiveIntensity: 0.2,
  });
  const bellBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 0.38, 18), bellMat);
  bellBody.position.y = -0.22;
  bellPivot.add(bellBody);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), goldMat);
  clapper.position.y = -0.43;
  bellPivot.add(clapper);
  group.add(bellPivot);

  // Expanding Golden Chime Wave Ring around Bell
  const bellRingWave = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.045, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0 })
  );
  bellRingWave.position.set(0, cageBaseY + 0.45, 0.25);
  group.add(bellRingWave);

  return { group, bellPivot, goldenBall, minuteHand, hourHand, bellRingWave };
}

// =========================================================================
// 2. INTERACTIVE 3D PLAZA MAN (Puppeted live by Player's Real Body & Hands!)
// =========================================================================
interface PlazaManRig {
  group: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  baseY: number;
}

function createPlazaManRig(): PlazaManRig {
  const group = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

  // Legs
  for (const lx of [-0.14, 0.14]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.52, 10), darkMat);
    leg.position.set(lx, 0.26, 0);
    group.add(leg);
  }

  // Festive Winter Coat Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.72, 14), coatMat);
  torso.position.y = 0.85;
  group.add(torso);

  // Golden Spanish New Year Scarf
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.065, 10, 20), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.22;
  group.add(scarf);

  // Expressive Head Group
  const head = new THREE.Group();
  head.position.y = 1.48;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), skinMat);
  head.add(skull);

  // Festive Beret Hat
  const beret = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), darkMat);
  beret.scale.set(1.12, 0.6, 1.12);
  beret.position.set(0.03, 0.12, 0);
  beret.rotation.z = -0.18;
  head.add(beret);

  // Eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  for (const ex of [-0.085, 0.085]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
    eye.position.set(ex, 0.03, 0.21);
    head.add(eye);
  }

  // Animated Mini Mouth on 3D Character (opens when player opens mouth!)
  const jaw = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x450a0a })
  );
  jaw.scale.set(1.1, 0.2, 0.4);
  jaw.position.set(0, -0.09, 0.22);
  head.add(jaw);
  group.add(head);

  // Articulated Left & Right Arms (raise & wave with player's real arms!)
  const makeArm = (side: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.3, 1.12, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.55, 10), coatMat);
    sleeve.position.y = -0.24;
    armPivot.add(sleeve);
    const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), scarfMat);
    mitten.position.y = -0.54;
    armPivot.add(mitten);
    return armPivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  group.add(leftArm);
  group.add(rightArm);

  return { group, head, jaw, leftArm, rightArm, baseY: -2.05 };
}

// =========================================================================
// 3. LIVE 1:1 3D ANIMATED MOUTH ON PLAYER'S FACE
// =========================================================================
interface LiveMouthRig {
  group: THREE.Group;
  upperLipGroup: THREE.Group;
  lowerLipGroup: THREE.Group;
  cavity: THREE.Mesh;
  tongue: THREE.Mesh;
  halo: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
}

function createLiveMouthRig(): LiveMouthRig {
  const group = new THREE.Group();

  const cavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0x2b0710, roughness: 0.9 })
  );
  cavity.scale.set(1, 0.05, 0.25);
  cavity.position.z = -0.14;
  group.add(cavity);

  const tongue = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.55 })
  );
  tongue.scale.set(1, 0.35, 0.4);
  tongue.position.set(0, -0.12, -0.05);
  tongue.visible = false;
  group.add(tongue);

  const lipMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.35,
    emissive: 0x4c0519,
    emissiveIntensity: 0.25,
  });
  const teethMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 });

  const upperLipGroup = new THREE.Group();
  const upperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.52, 0, 0),
    new THREE.Vector3(-0.22, 0.13, 0.06),
    new THREE.Vector3(0, 0.07, 0.08),
    new THREE.Vector3(0.22, 0.13, 0.06),
    new THREE.Vector3(0.52, 0, 0),
  ]);
  upperLipGroup.add(new THREE.Mesh(new THREE.TubeGeometry(upperCurve, 22, 0.065, 10, false), lipMat));
  const uTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.1, 0.07), teethMat);
  uTeeth.position.set(0, -0.02, -0.02);
  upperLipGroup.add(uTeeth);
  group.add(upperLipGroup);

  const lowerLipGroup = new THREE.Group();
  const lowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.5, 0, 0),
    new THREE.Vector3(-0.22, -0.12, 0.05),
    new THREE.Vector3(0, -0.15, 0.08),
    new THREE.Vector3(0.22, -0.12, 0.05),
    new THREE.Vector3(0.5, 0, 0),
  ]);
  lowerLipGroup.add(new THREE.Mesh(new THREE.TubeGeometry(lowerCurve, 22, 0.068, 10, false), lipMat));
  const lTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.095, 0.07), teethMat);
  lTeeth.position.set(0, 0.02, -0.02);
  lowerLipGroup.add(lTeeth);
  group.add(lowerLipGroup);

  const haloMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.85 });
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.038, 10, 32), haloMat);
  halo.position.z = -0.08;
  group.add(halo);

  return { group, upperLipGroup, lowerLipGroup, cavity, tongue, halo, haloMat };
}

const ThreeSpainGrapes: React.FC<ThreeSpainGrapesProps> = ({
  playMode,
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
  const isScoredMode = playMode !== 'collaborative';

  const [clockPhase, setClockPhase] = useState<'WARNING' | 'CHIMES' | 'DONE'>('WARNING');
  const [warningCount, setWarningCount] = useState(0);
  const [grapesEaten, setGrapesEaten] = useState(0);
  const [holdingGrape, setHoldingGrape] = useState(false);
  const [grapeAtMouth, setGrapeAtMouth] = useState(false);
  const [mouthOpenNow, setMouthOpenNow] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [handTracked, setHandTracked] = useState(false);

  const mountRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(isPaused);
  const phaseRef = useRef<'WARNING' | 'CHIMES' | 'DONE'>('WARNING');
  const eatenRef = useRef(0);
  const holdingRef = useRef(false);
  const completedRef = useRef(false);
  const manualActionRef = useRef(false);
  const mouseFallbackRef = useRef({ x: 0, y: 0, active: false, down: false });

  useEffect(() => { pausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { phaseRef.current = clockPhase; }, [clockPhase]);
  useEffect(() => { eatenRef.current = grapesEaten; }, [grapesEaten]);
  useEffect(() => { holdingRef.current = holdingGrape; }, [holdingGrape]);

  useEffect(() => {
    onProgress(0, 12);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        manualActionRef.current = true;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.3, 8.6);
    camera.lookAt(0, -0.1, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Twilight Madrid Plaza Lighting
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.85));
    const moonLight = new THREE.DirectionalLight(0xfffbeb, 1.5);
    moonLight.position.set(4, 6, 6);
    scene.add(moonLight);
    const warmPlazaLight = new THREE.PointLight(0xf59e0b, 1.8, 12);
    warmPlazaLight.position.set(-2.5, 0.8, 3);
    scene.add(warmPlazaLight);
    const purpleRim = new THREE.PointLight(0xc084fc, 1.2, 10);
    purpleRim.position.set(3, -0.5, 2.5);
    scene.add(purpleRim);

    // 1. 3D Puerta del Sol Watch Tower (Left Foreground/Midground — Leaves Center Clear for Player!)
    const tower = createPuertaDelSolTower();
    tower.group.position.set(-2.95, -2.25, -0.4);
    tower.group.rotation.y = 0.34;
    tower.group.scale.setScalar(0.86);
    scene.add(tower.group);

    // 2. Live Puppeted 3D Plaza Man (Next to Watch Tower, Mirroring Player's Body & Arms!)
    const plazaMan = createPlazaManRig();
    plazaMan.group.position.set(-1.35, -2.2, 0.15);
    plazaMan.group.rotation.y = 0.22;
    scene.add(plazaMan.group);

    // 3. Gleaming 3D Silver Pedestal Bowl of 12 Purple Grapes (Lower-Right Foreground!)
    const bowlGroup = new THREE.Group();
    const bowlWorldPos = new THREE.Vector3(2.35, -1.78, 0.35);
    bowlGroup.position.copy(bowlWorldPos);
    bowlGroup.rotation.x = 0.32;
    scene.add(bowlGroup);

    const silverMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.88,
      roughness: 0.18,
    });
    const bowlBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 0.22, 24), silverMat);
    bowlBase.position.y = -0.45;
    bowlGroup.add(bowlBase);
    const bowlCup = new THREE.Mesh(
      new THREE.SphereGeometry(0.96, 24, 14, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
      silverMat
    );
    bowlCup.position.y = 0.28;
    bowlGroup.add(bowlCup);

    const grapeMat = new THREE.MeshStandardMaterial({
      color: 0x7e22ce,
      roughness: 0.22,
      metalness: 0.12,
      emissive: 0x3b0764,
      emissiveIntensity: 0.25,
    });
    const bowlGrapes: THREE.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      const layer = i < 7 ? 0 : 1;
      const idx = layer === 0 ? i : i - 7;
      const count = layer === 0 ? 7 : 5;
      const a = (idx / count) * Math.PI * 2;
      const r = layer === 0 ? 0.52 : 0.26;
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), grapeMat);
      g.position.set(Math.cos(a) * r, 0.08 + layer * 0.24, Math.sin(a) * r);
      bowlGroup.add(g);
      bowlGrapes.push(g);
    }

    // Glowing Pick Ring around Bowl
    const bowlRingMat = new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.85,
    });
    const bowlRing = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.05, 10, 32), bowlRingMat);
    bowlRing.position.copy(bowlWorldPos);
    bowlRing.position.y += 0.12;
    scene.add(bowlRing);

    // 4. Carried 3D Purple Grape on Player's Hand
    const carriedGrape = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 14), grapeMat);
    carriedGrape.visible = false;
    scene.add(carriedGrape);

    // 5. Hand Tracking Ring
    const handCursor = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.038, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
    );
    handCursor.visible = false;
    scene.add(handCursor);

    // 6. Live 1:1 3D Animated Mouth on Player's Face
    const liveMouth = createLiveMouthRig();
    liveMouth.group.visible = false;
    scene.add(liveMouth.group);

    // 7. 3D Star / Firework / Sparkle Particle System
    interface Spark {
      mesh: THREE.Mesh;
      vel: THREE.Vector3;
      life: number;
    }
    const sparks: Spark[] = [];
    const sparkGeom = new THREE.OctahedronGeometry(0.09, 0);
    const spawnSparks = (pos: THREE.Vector3, colorHex: number, count = 16) => {
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(
          sparkGeom,
          new THREE.MeshBasicMaterial({ color: colorHex })
        );
        m.position.copy(pos);
        scene.add(m);
        sparks.push({
          mesh: m,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 0.18,
            0.04 + Math.random() * 0.16,
            (Math.random() - 0.5) * 0.12
          ),
          life: 1,
        });
      }
    };

    // Coordinate helpers matching object-cover AR webcam!
    const mapCamToScreen = (nx: number, ny: number, cw: number, ch: number) => {
      if (arBgEnabled && videoElement && videoElement.videoWidth > 0 && videoElement.videoHeight > 0) {
        const scale = Math.max(cw / videoElement.videoWidth, ch / videoElement.videoHeight);
        const drawW = videoElement.videoWidth * scale;
        const drawH = videoElement.videoHeight * scale;
        return {
          x: (cw - drawW) / 2 + (1 - nx) * drawW,
          y: (ch - drawH) / 2 + ny * drawH,
        };
      }
      return { x: (1 - nx) * cw, y: ny * ch };
    };

    const raycaster = new THREE.Raycaster();
    const zPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.5);
    const screenToWorld = (sx: number, sy: number, cw: number, ch: number) => {
      const ndc = new THREE.Vector2((sx / cw) * 2 - 1, -(sy / ch) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const out = new THREE.Vector3();
      raycaster.ray.intersectPlane(zPlane, out);
      return out;
    };

    const smoothHand = new THREE.Vector3(2.2, -1.5, 0.5);
    const smoothMouthWorld = new THREE.Vector3(0, 0.9, 0.45);
    let smoothMouthOpen = 0;
    let smoothMouthScale = 1.05;
    let smoothMouthRoll = 0;
    let hasSmoothHand = false;
    let wasMouthOpen = false;
    let inZoneGrace = 0;
    let wasInMouthZone = false;
    let bellSwingVel = 0;
    let bellAngle = 0;
    let bellWaveAlpha = 0;
    let bellWaveScale = 1;
    let manJumpVel = 0;
    let manJumpY = 0;
    let manShakeTimer = 0;
    let chimeAccum = 0;
    let warnSteps = 0;

    const triggerBellRing = (big: boolean) => {
      bellSwingVel = big ? 0.28 : 0.16;
      bellWaveAlpha = 0.95;
      bellWaveScale = 0.8;
      if (big) playPerfectParry();
      else playChime(1);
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
      const r = renderer.domElement.getBoundingClientRect();
      mouseFallbackRef.current.x = e.clientX - r.left;
      mouseFallbackRef.current.y = e.clientY - r.top;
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

    const eatOneGrape = () => {
      if (completedRef.current) return;
      const next = eatenRef.current + 1;
      eatenRef.current = next;
      setGrapesEaten(next);
      holdingRef.current = false;
      setHoldingGrape(false);
      manJumpVel = 0.16;
      triggerBellRing(true);
      playScoreDing();
      spawnSparks(smoothMouthWorld, 0xc084fc, 16);
      spawnSparks(smoothMouthWorld, 0xfde047, 10);
      if (isScoredMode) onScore(15);
      onProgress(next, 12);

      if (next >= 12) {
        completedRef.current = true;
        phaseRef.current = 'DONE';
        setClockPhase('DONE');
        playFireworkBoom();
        spawnSparks(new THREE.Vector3(-2.6, 2.2, -0.5), 0xfacc15, 34);
        spawnSparks(new THREE.Vector3(0.5, 2.0, 0), 0x38bdf8, 30);
        setBannerMsg(isRu ? '🎉 12/12! ¡FELIZ AÑO NUEVO!' : '🎉 12/12! ¡FELIZ AÑO NUEVO!');
        setTimeout(() => onGoalComplete(), 1400);
      } else {
        setBannerMsg(
          isRu ? `🍇 Виноградина #${next} съедена!` : `🍇 Lucky Grape #${next} Eaten!`
        );
        setTimeout(() => setBannerMsg(null), 900);
      }
    };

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
      const curPhase = phaseRef.current;

      // 1. Watch Tower Clock & 4 Warning Chimes ("Cuartos") -> 12 Midnight Bell Strokes!
      if (curPhase === 'WARNING') {
        chimeAccum += dt;
        const interval = 0.85;
        if (chimeAccum >= interval) {
          chimeAccum = 0;
          warnSteps += 1;
          setWarningCount(warnSteps);
          triggerBellRing(false);
          if (warnSteps >= 4) {
            phaseRef.current = 'CHIMES';
            setClockPhase('CHIMES');
            triggerBellRing(true);
            // Auto-hand player their first grape or let them grab from bowl right away!
          }
        }
        // Drop Golden Ball smoothly from y = 5.12 down to y = 4.46 across the 4 warning chimes
        const dropFrac = Math.min(1, (warnSteps + chimeAccum / interval) / 4);
        tower.goldenBall.position.y = 5.12 - dropFrac * 0.66;
        // Minute hand ticks up to 12:00
        tower.minuteHand.rotation.z = (1 - dropFrac) * 0.42;
        tower.hourHand.rotation.z = (1 - dropFrac) * 0.04;
      } else {
        // Midnight 12:00! Both hands straight UP!
        tower.goldenBall.position.y = 4.46;
        tower.minuteHand.rotation.z = 0;
        tower.hourHand.rotation.z = 0;
        if (curPhase === 'CHIMES') {
          chimeAccum += dt;
          if (chimeAccum >= 2.2) {
            chimeAccum = 0;
            triggerBellRing(false);
          }
        }
      }

      // Bell pendulum physics & expanding chime wave
      bellSwingVel += -bellAngle * 0.12;
      bellSwingVel *= 0.92;
      bellAngle += bellSwingVel;
      tower.bellPivot.rotation.z = bellAngle;

      if (bellWaveAlpha > 0.01) {
        bellWaveAlpha *= 0.93;
        bellWaveScale += dt * 3.8;
        tower.bellRingWave.scale.setScalar(bellWaveScale);
        (tower.bellRingWave.material as THREE.MeshBasicMaterial).opacity = bellWaveAlpha;
      } else {
        (tower.bellRingWave.material as THREE.MeshBasicMaterial).opacity = 0;
      }

      // 2. Track Hand Position
      let rawSx: number | null = null;
      let rawSy: number | null = null;
      if (inp?.landmarks && inp.landmarks.length > 0) {
        const hand = inp.landmarks[0];
        const tip = hand[9] || hand[8] || hand[0];
        if (tip) {
          const p = mapCamToScreen(tip.x, tip.y, cw, ch);
          rawSx = p.x;
          rawSy = p.y;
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
      }

      if (rawSx !== null && rawSy !== null) {
        const wPt = screenToWorld(rawSx, rawSy, cw, ch);
        if (!hasSmoothHand) {
          smoothHand.copy(wPt);
          hasSmoothHand = true;
        } else {
          smoothHand.lerp(wPt, 0.38);
        }
        handCursor.visible = curPhase !== 'DONE';
        handCursor.position.copy(smoothHand);
        setHandTracked(true);
      } else {
        handCursor.visible = false;
        setHandTracked(false);
      }

      // 3. Track Real Mouth & Animate Live 1:1 3D Mouth on Face
      const isMouthOpen = Boolean(inp?.mouthOpen);
      setMouthOpenNow(isMouthOpen);

      let mouthSx = cw * 0.5;
      let mouthSy = ch * 0.35;
      let targetMouthScale = 1.05;
      let targetMouthRoll = 0;

      if (inp?.faceLandmarks?.[13] && inp?.faceLandmarks?.[14]) {
        const fl = inp.faceLandmarks;
        const pT = mapCamToScreen(fl[13].x, fl[13].y, cw, ch);
        const pB = mapCamToScreen(fl[14].x, fl[14].y, cw, ch);
        mouthSx = (pT.x + pB.x) * 0.5;
        mouthSy = (pT.y + pB.y) * 0.5;
        if (fl[61] && fl[291]) {
          const pL = mapCamToScreen(fl[61].x, fl[61].y, cw, ch);
          const pR = mapCamToScreen(fl[291].x, fl[291].y, cw, ch);
          const wL = screenToWorld(pL.x, pL.y, cw, ch);
          const wR = screenToWorld(pR.x, pR.y, cw, ch);
          targetMouthScale = Math.max(0.65, Math.min(2.0, wL.distanceTo(wR) * 1.15));
          const dx = wR.x >= wL.x ? wR.x - wL.x : wL.x - wR.x;
          const dy = wR.x >= wL.x ? wR.y - wL.y : wL.y - wR.y;
          targetMouthRoll = Math.atan2(dy, dx);
        }
      }

      const mWorld = screenToWorld(mouthSx, mouthSy, cw, ch);
      mWorld.z = 0.42;
      smoothMouthWorld.lerp(mWorld, 0.42);
      smoothMouthScale += (targetMouthScale - smoothMouthScale) * 0.3;
      smoothMouthRoll += (targetMouthRoll - smoothMouthRoll) * 0.3;

      const rawOpen = Math.max(0, Math.min(1.25, ((inp?.mouthRatio ?? 0) - 0.03) * 2.6));
      smoothMouthOpen += (rawOpen - smoothMouthOpen) * 0.45;

      liveMouth.group.visible = curPhase !== 'DONE';
      liveMouth.group.position.copy(smoothMouthWorld);
      liveMouth.group.scale.setScalar(smoothMouthScale);
      liveMouth.group.rotation.z = smoothMouthRoll;
      const sep = smoothMouthOpen * 0.33;
      liveMouth.upperLipGroup.position.y = sep * 0.78;
      liveMouth.lowerLipGroup.position.y = -sep * 1.05;
      liveMouth.cavity.scale.set(0.95, Math.max(0.04, smoothMouthOpen * 0.92), 0.25);
      liveMouth.tongue.visible = smoothMouthOpen > 0.22;
      liveMouth.tongue.position.y = -sep * 0.72;

      // 4. Puppet 3D Plaza Man Live with Player's Head, Mouth, and Arms!
      const swayX = -(inp?.headX ?? 0) * 0.45;
      plazaMan.group.position.x += (-1.35 + swayX - plazaMan.group.position.x) * 0.14;
      manJumpVel -= 0.012;
      manJumpY = Math.max(0, manJumpY + manJumpVel);
      if (manJumpY <= 0) manJumpVel = 0;
      plazaMan.group.position.y = plazaMan.baseY + manJumpY;

      plazaMan.jaw.scale.y = 0.18 + smoothMouthOpen * 1.1;
      if (manShakeTimer > 0) {
        manShakeTimer -= dt;
        plazaMan.head.rotation.y = Math.sin(elapsed * 26) * 0.45;
      } else {
        plazaMan.head.rotation.y = -(inp?.headX ?? 0) * 0.35;
        plazaMan.head.rotation.z = smoothMouthRoll * 0.7;
      }

      // Mirror player's arm height onto the 3D man!
      const pose = inp?.poses?.[0];
      if (pose?.[11] && pose?.[15]) {
        const lLift = Math.max(-0.4, Math.min(2.6, (pose[11].y - pose[15].y + 0.25) * 4.2));
        plazaMan.rightArm.rotation.z += (lLift - plazaMan.rightArm.rotation.z) * 0.25;
      } else {
        plazaMan.rightArm.rotation.z = holdingRef.current
          ? 2.1 + Math.sin(elapsed * 6) * 0.15
          : 0.25 + Math.sin(elapsed * 2.5) * 0.15;
      }
      if (pose?.[12] && pose?.[16]) {
        const rLift = Math.max(-0.4, Math.min(2.6, (pose[12].y - pose[16].y + 0.25) * 4.2));
        plazaMan.leftArm.rotation.z += (-rLift - plazaMan.leftArm.rotation.z) * 0.25;
      } else {
        plazaMan.leftArm.rotation.z = -0.25 - Math.sin(elapsed * 2.5) * 0.15;
      }

      // 5. Update 12 Grapes in Silver Bowl
      bowlGrapes.forEach((g, idx) => {
        const consumed = idx < eatenRef.current || (idx === eatenRef.current && holdingRef.current);
        g.visible = !consumed;
      });

      // 6. Pick Grape from 3D Bowl -> Hold at Live 3D Mouth -> Open & Close Mouth to Eat!
      const pulse = 1 + 0.1 * Math.sin(elapsed * 5.5);
      bowlRing.scale.setScalar(holdingRef.current ? 0.92 : pulse);
      bowlRingMat.color.setHex(
        curPhase === 'WARNING' ? 0xfbbf24 : holdingRef.current ? 0x475569 : 0xc084fc
      );

      if (curPhase === 'WARNING') {
        carriedGrape.visible = false;
        liveMouth.haloMat.color.setHex(0xfbbf24);
        // Check false start on warning chimes
        const chewDone = !isMouthOpen && wasMouthOpen;
        wasMouthOpen = isMouthOpen;
        if ((chewDone || manualActionRef.current) && isScoredMode) {
          manualActionRef.current = false;
          playHitFail();
          manShakeTimer = 0.7;
          setBannerMsg(
            isRu
              ? '⏳ Подождите! Идут 4 предупредительных боя!'
              : '⏳ Wait! Those are the 4 warning chimes!'
          );
          setTimeout(() => setBannerMsg(null), 1100);
        }
      } else if (curPhase === 'CHIMES') {
        if (manualActionRef.current) {
          manualActionRef.current = false;
          eatOneGrape();
        }

        // Grab next 3D grape when hand touches the 3D Silver Bowl!
        if (!holdingRef.current && hasSmoothHand) {
          if (smoothHand.distanceTo(bowlWorldPos) < 1.35) {
            holdingRef.current = true;
            setHoldingGrape(true);
            playChime(3);
          }
        }

        carriedGrape.visible = holdingRef.current;
        if (holdingRef.current) {
          carriedGrape.position.lerp(smoothHand, 0.48);
          carriedGrape.position.z = 0.66;

          const holdRadiusPx = Math.max(140, Math.min(cw, ch) * 0.2);
          let inZone = false;
          if (rawSx !== null && rawSy !== null) {
            inZone = Math.hypot(rawSx - mouthSx, rawSy - mouthSy) < holdRadiusPx;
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
          setGrapeAtMouth(inZone);

          liveMouth.haloMat.color.setHex(
            inZone ? (isMouthOpen ? 0x4ade80 : 0xfbbf24) : 0xc084fc
          );

          if (inZone) {
            if (isMouthOpen && !wasMouthOpen) {
              wasMouthOpen = true;
            } else if (!isMouthOpen && wasMouthOpen) {
              wasMouthOpen = false;
              eatOneGrape();
            }
          } else {
            wasMouthOpen = false;
          }
        } else {
          setGrapeAtMouth(false);
          liveMouth.haloMat.color.setHex(0x38bdf8);
        }
      } else {
        carriedGrape.visible = false;
      }

      // 7. Update 3D Sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.mesh.position.add(s.vel);
        s.vel.y -= 0.005;
        s.mesh.rotation.x += 0.14;
        s.mesh.rotation.y += 0.14;
        s.life -= 0.022;
        s.mesh.scale.setScalar(Math.max(0.01, s.life));
        if (s.life <= 0) {
          scene.remove(s.mesh);
          (s.mesh.material as THREE.Material).dispose();
          sparks.splice(i, 1);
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
  }, [arBgEnabled, videoElement]);

  const promptText =
    clockPhase === 'WARNING'
      ? isRu
        ? `⏳ ЖДИТЕ! Шар опускается на башне Пуэрта-дель-Соль (${warningCount}/4)`
        : `⏳ WAIT! Golden Ball dropping on Puerta del Sol Tower (${warningCount}/4)`
      : clockPhase === 'DONE'
      ? '🎉 ¡FELIZ AÑO NUEVO! 12 / 12!'
      : !holdingGrape
      ? isRu
        ? `🍇 Возьмите 3D-виноградину #${grapesEaten + 1} из чаши справа!`
        : `🍇 Grab 3D Grape #${grapesEaten + 1} from the Silver Bowl!`
      : grapeAtMouth
      ? mouthOpenNow
        ? isRu
          ? '😮 ЗАКРОЙТЕ РОТ, ЧТОБЫ СЪЕСТЬ!'
          : '😮 CLOSE MOUTH TO EAT GRAPE!'
        : isRu
        ? 'ДЕРЖИТЕ У РТА · ОТКРОЙТЕ РОТ 😮'
        : 'HOLD AT MOUTH · OPEN WIDE 😮'
      : isRu
      ? 'Поднесите 3D-виноградину прямо к 3D-рту на вашем лице!'
      : 'Bring the 3D Grape up to the live 3D Mouth on your face!';

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none"
      style={{
        background: arBgEnabled
          ? 'linear-gradient(180deg, rgba(15,23,42,0.55) 0%, rgba(15,23,42,0.03) 20%, rgba(15,23,42,0.06) 78%, rgba(15,23,42,0.65) 100%)'
          : 'linear-gradient(180deg, #0f172a 0%, #312e81 55%, #1e1b4b 100%)',
      }}
    >
      {/* Full-Screen Transparent Three.js 3D Scene (Watch Tower + 3D Plaza Man + Silver Bowl + Live 3D Mouth) */}
      <div ref={mountRef} className="absolute inset-0 z-10 cursor-pointer" />

      {/* Top Guide Banner (below HUD, never covers face!) */}
      <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 w-[92%] max-w-2xl">
        <div
          className={`px-4 py-1.5 rounded-full backdrop-blur-md border shadow-xl text-xs md:text-sm font-bold ${
            clockPhase === 'WARNING'
              ? 'bg-amber-950/85 border-amber-400 text-amber-200'
              : grapeAtMouth
              ? 'bg-emerald-950/85 border-emerald-400 text-emerald-200'
              : 'bg-slate-950/85 border-purple-400/70 text-white'
          }`}
        >
          {promptText}
        </div>
        {bannerMsg && (
          <div className="px-4 py-1 rounded-full bg-slate-950/90 border border-amber-400 text-amber-300 text-xs font-bold animate-fade-in-up">
            {bannerMsg}
          </div>
        )}
      </div>

      {/* Bottom 12 Grapes Progress Row + Hand Status */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2">
        <div className="flex items-center gap-1.5 bg-slate-950/75 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-purple-400/40">
          {Array.from({ length: 12 }, (_, i) => (
            <span
              key={i}
              className={`text-lg transition-all ${
                i < grapesEaten ? 'opacity-35 scale-75' : 'scale-105'
              }`}
            >
              {i < grapesEaten ? '✨' : '🍇'}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="px-3 py-1 rounded-full bg-slate-950/80 border border-slate-700 text-[11px] font-mono text-slate-300 flex items-center gap-1.5">
            <Hand size={12} className={handTracked ? 'text-emerald-400' : 'text-amber-400'} />
            <span>
              {handTracked
                ? isRu
                  ? 'Рука и 3D-персонаж в кадре'
                  : 'Hand & 3D Character Live'
                : isRu
                ? 'Поднимите руку (или мышь)'
                : 'Raise Hand (or Mouse)'}
            </span>
          </div>
          {clockPhase === 'CHIMES' && (
            <button
              type="button"
              onClick={() => {
                manualActionRef.current = true;
              }}
              className="px-3.5 py-1 rounded-full bg-purple-500 hover:bg-purple-400 text-white font-bold text-xs shadow"
            >
              {isRu ? '🍇 Съесть (Space)' : '🍇 Eat Grape (Space)'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ThreeSpainGrapes;
