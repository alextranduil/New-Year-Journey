import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

type ToolId = 'overview' | 'vacuum' | 'duster' | 'soap' | 'towel';

const CAMERA_TARGETS: Record<ToolId, { pos: [number, number, number]; look: [number, number, number] }> = {
  overview: { pos: [0, 3.15, 6.1], look: [0, 1.25, -0.6] },
  vacuum: { pos: [0, 2.85, 3.25], look: [0, 0.08, 0.75] },
  duster: { pos: [0.15, 2.45, 0.55], look: [0.15, 2.3, -2.4] },
  soap: { pos: [2.55, 2.15, 0.85], look: [2.55, 1.18, -1.25] },
  towel: { pos: [1.35, 2.3, 1.25], look: [1.25, 1.8, -1.85] },
};

const DISH_COUNT = 5;

const TOOLS: {
  id: Exclude<ToolId, 'overview'>;
  icon: string;
  en: string;
  ru: string;
}[] = [
  { id: 'vacuum', icon: '🧹', en: 'Vacuum Cleaner', ru: 'Пылесос' },
  { id: 'duster', icon: '🪶', en: 'Feather Duster', ru: 'Пипидастр для пыли' },
  { id: 'soap', icon: '🧴', en: 'Dish Cleaner', ru: 'Средство для посуды' },
  { id: 'towel', icon: '🧻', en: 'Dish Towel', ru: 'Полотенце для посуды' },
];

const ScotlandTidyRoom3D: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  allowPointerKeyboard,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers =
    players.length > 0
      ? players
      : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const mountRef = useRef<HTMLDivElement>(null);

  const [activeTool, setActiveTool] = useState<ToolId>('overview');
  const [carpetDone, setCarpetDone] = useState(false);
  const [carpetPct, setCarpetPct] = useState(0);
  const [shelfDone, setShelfDone] = useState(false);
  const [shelfPct, setShelfPct] = useState(0);
  const [waterOn, setWaterOn] = useState(false);
  const [washedCount, setWashedCount] = useState(0); // 0..5
  const [shelvedCount, setShelvedCount] = useState(0); // 0..5
  const [sinkStep, setSinkStep] = useState<'GRAB' | 'DROP' | 'SCRUB'>('GRAB');
  const [scrubPct, setScrubPct] = useState(0);
  const [notice, setNotice] = useState<string>('');
  const [cursorUI, setCursorUI] = useState<{ x: number; y: number; grabbing: boolean; visible: boolean }>({
    x: 0.5,
    y: 0.5,
    grabbing: false,
    visible: false,
  });
  const [hoveredTool, setHoveredTool] = useState<string | null>(null);
  const [hoverProgress, setHoverProgress] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [allComplete, setAllComplete] = useState(false);

  // Refs for 60 FPS Three.js loop
  const activeToolRef = useRef<ToolId>('overview');
  const menuOpenRef = useRef(false);
  const isPausedRef = useRef(isPaused);
  const allowPointerKeyboardRef = useRef(allowPointerKeyboard);
  const waterOnRef = useRef(false);
  const shelfDoneRef = useRef(false);
  const washedCountRef = useRef(0);
  const shelvedCountRef = useRef(0);
  const mouseFallbackRef = useRef<{ x: number; y: number; down: boolean; active: boolean }>({
    x: 0.5,
    y: 0.5,
    down: false,
    active: false,
  });
  const toolButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => { activeToolRef.current = activeTool; }, [activeTool]);
  useEffect(() => { menuOpenRef.current = menuOpen; }, [menuOpen]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPointerKeyboardRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseFallbackRef.current.active = false;
      mouseFallbackRef.current.down = false;
    }
  }, [allowPointerKeyboard]);
  useEffect(() => { waterOnRef.current = waterOn; }, [waterOn]);
  useEffect(() => { shelfDoneRef.current = shelfDone; }, [shelfDone]);
  useEffect(() => { washedCountRef.current = washedCount; }, [washedCount]);
  useEffect(() => { shelvedCountRef.current = shelvedCount; }, [shelvedCount]);

  const soapDone = washedCount >= DISH_COUNT;
  const towelDone = shelvedCount >= DISH_COUNT;

  useEffect(() => {
    if (carpetDone && shelfDone && soapDone && towelDone && !allComplete) {
      setAllComplete(true);
      setActiveTool('overview');
      playFireworkBoom();
    }
  }, [carpetDone, shelfDone, soapDone, towelDone, allComplete]);

  const selectTool = (tool: ToolId) => {
    setNotice('');
    if (tool === 'towel') {
      if (!shelfDoneRef.current) {
        playChime(0);
        setNotice(
          isRu
            ? '⚠️ Сначала протрите полку от пыли пипидастром, прежде чем ставить туда чистую посуду!'
            : '⚠️ Dust the shelf with the Feather Duster first before putting dry dishes away!'
        );
        return;
      }
      if (washedCountRef.current < DISH_COUNT) {
        playChime(0);
        setNotice(
          isRu
            ? '⚠️ Сначала помойте все 5 тарелок в раковине средством для мытья!'
            : '⚠️ Wash all 5 dirty dishes in the sink with Dish Cleaner first!'
        );
        return;
      }
    }
    playChime(2);
    setActiveTool(tool);
    setMenuOpen(false);
  };

  // Main Three.js 3D Room Scene + Camera Controls Loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x161b29);
    scene.fog = new THREE.Fog(0x161b29, 9, 18);

    const camera = new THREE.PerspectiveCamera(
      48,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      40
    );
    camera.position.set(...CAMERA_TARGETS.overview.pos);
    const currentLookAt = new THREE.Vector3(...CAMERA_TARGETS.overview.look);
    camera.lookAt(currentLookAt);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    // Warm Scottish Cottage Lighting
    const ambient = new THREE.AmbientLight(0xffe8cc, 0.72);
    scene.add(ambient);
    const mainLight = new THREE.DirectionalLight(0xfff4e0, 1.15);
    mainLight.position.set(2.5, 5.5, 4.5);
    mainLight.castShadow = true;
    scene.add(mainLight);
    const hearthLight = new THREE.PointLight(0xff7a29, 1.3, 8);
    hearthLight.position.set(-2.5, 0.9, -1.2);
    scene.add(hearthLight);

    // 1. ROOM SHELL (Floor + Back/Side Walls)
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.85 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 5),
      new THREE.MeshStandardMaterial({ color: 0x2a3548, roughness: 0.9 })
    );
    backWall.position.set(0, 2.5, -2.6);
    scene.add(backWall);

    const leftWall = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 5),
      new THREE.MeshStandardMaterial({ color: 0x232d3f, roughness: 0.9 })
    );
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-4.6, 2.5, 1.2);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 5),
      new THREE.MeshStandardMaterial({ color: 0x232d3f, roughness: 0.9 })
    );
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(4.6, 2.5, 1.2);
    scene.add(rightWall);

    // 2. CARPET + 12 3D DUST/ASH PATCHES (for Vacuum Cleaner)
    const carpet = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.04, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x8b1e2b, roughness: 0.95 })
    );
    carpet.position.set(0, 0.02, 0.75);
    carpet.receiveShadow = true;
    scene.add(carpet);

    const carpetBorder = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.045, 1.85),
      new THREE.MeshStandardMaterial({ color: 0x1c4a38, roughness: 0.95 })
    );
    carpetBorder.position.set(0, 0.022, 0.75);
    scene.add(carpetBorder);

    const dustPatches: { mesh: THREE.Mesh; x: number; z: number; cleaned: boolean }[] = [];
    for (let i = 0; i < 12; i++) {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const dx = -1.35 + col * 0.54 + (row % 2) * 0.1;
      const dz = 0.25 + row * 0.95 + ((i % 3) - 1) * 0.16;
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 0.04, 12),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 1 })
      );
      m.position.set(dx, 0.055, dz);
      scene.add(m);
      dustPatches.push({ mesh: m, x: dx, z: dz, cleaned: false });
    }

    // 3D Vacuum Nozzle (shown when vacuuming)
    const vacuumGroup = new THREE.Group();
    const vacHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.12, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.3, roughness: 0.4 })
    );
    const vacPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 1.5, 10),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.25 })
    );
    vacPipe.position.set(0, 0.72, 0.28);
    vacPipe.rotation.x = 0.42;
    vacuumGroup.add(vacHead, vacPipe);
    vacuumGroup.position.set(0, 0.1, 0.75);
    vacuumGroup.visible = false;
    scene.add(vacuumGroup);

    // 3. COZY FIREPLACE & MESSY TABLE (left side context)
    const hearth = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.5, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
    );
    hearth.position.set(-2.6, 0.75, -2.15);
    scene.add(hearth);
    const fireGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.6, 0.15),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.4 })
    );
    fireGlow.position.set(-2.6, 0.45, -1.78);
    scene.add(fireGlow);

    // 4. WOODEN SHELF + 10 DUST CLOUDS (for Feather Duster / Pipidastr)
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.1, 0.48),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 })
    );
    shelf.position.set(0.15, 2.22, -2.35);
    scene.add(shelf);

    const shelfDust: { mesh: THREE.Mesh; x: number; cleaned: boolean }[] = [];
    for (let i = 0; i < 10; i++) {
      const sx = -0.82 + i * 0.215;
      const cloud = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.11, 0),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 1, transparent: true, opacity: 0.88 })
      );
      cloud.position.set(sx, 2.34 + (i % 2) * 0.05, -2.28);
      scene.add(cloud);
      shelfDust.push({ mesh: cloud, x: sx, cleaned: false });
    }

    // 3D Feather Duster (Pipidastr)
    const dusterGroup = new THREE.Group();
    const dHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b })
    );
    dHandle.position.y = -0.25;
    const dFluff = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.42, 10),
      new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.9 })
    );
    dFluff.position.y = 0.15;
    dusterGroup.add(dHandle, dFluff);
    dusterGroup.position.set(0.15, 2.35, -2.05);
    dusterGroup.visible = false;
    scene.add(dusterGroup);

    // 5. KITCHEN COUNTER + SINK + FAUCET + WATER + 4 PLATES
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 1.05, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
    );
    counter.position.set(2.55, 0.525, -1.25);
    scene.add(counter);

    const basin = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.16, 0.65),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 })
    );
    basin.position.set(2.55, 1.04, -1.25);
    scene.add(basin);

    // Faucet + Handle
    const faucetStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.42, 10),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 })
    );
    faucetStem.position.set(2.55, 1.28, -1.58);
    scene.add(faucetStem);

    const faucetSpout = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.07, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 })
    );
    faucetSpout.position.set(2.55, 1.48, -1.46);
    scene.add(faucetSpout);

    const faucetHandle = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 })
    );
    faucetHandle.position.set(2.74, 1.38, -1.56);
    scene.add(faucetHandle);

    // Animated Water Stream
    const waterStream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.055, 0.42, 10),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78, emissive: 0x0ea5e9, emissiveIntensity: 0.4 })
    );
    waterStream.position.set(2.55, 1.26, -1.34);
    waterStream.visible = false;
    scene.add(waterStream);

    // Glowing Drop-Zone Ring inside the Sink (shows user exactly where to place the dish!)
    const sinkDropRing = new THREE.Mesh(
      new THREE.RingGeometry(0.19, 0.25, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    sinkDropRing.rotation.x = -Math.PI / 2;
    sinkDropRing.position.set(2.55, 1.13, -1.25);
    sinkDropRing.visible = false;
    scene.add(sinkDropRing);

    // 5 Plates (state: dirty -> in_sink [locked!] -> wet [clean & white on right!] -> shelved)
    interface PlateObj {
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      homeX: number;
      homeY: number;
      state: 'dirty' | 'in_sink' | 'wet' | 'shelved';
      scrub: number;
      wipe: number;
    }
    const plates: PlateObj[] = [];
    for (let i = 0; i < DISH_COUNT; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.04, 18), mat);
      const homeX = 1.72;
      const homeY = 1.1 + i * 0.052;
      plate.position.set(homeX, homeY, -1.25);
      scene.add(plate);
      plates.push({ mesh: plate, mat, homeX, homeY, state: 'dirty', scrub: 0, wipe: 0 });
    }

    // Floating soap bubble spheres shown while scrubbing dish inside the sink
    const bubbles: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.035 + (i % 3) * 0.012, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.78, roughness: 0.1 })
      );
      b.visible = false;
      scene.add(b);
      bubbles.push(b);
    }

    // 3D Dish Towel indicator (for Towel step only — NO sponge/мочалка!)
    const towelMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.06, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.9 })
    );
    towelMesh.visible = false;
    scene.add(towelMesh);

    // Tracking state inside animation loop
    const raycaster = new THREE.Raycaster();
    const sinkPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1.25); // plane z = -1.25
    const rayHit = new THREE.Vector3();
    const ndcVec = new THREE.Vector2();
    const projVec = new THREE.Vector3();

    const toScreen01 = (worldPos: THREE.Vector3) => {
      projVec.copy(worldPos).project(camera);
      return { x: (projVec.x + 1) * 0.5, y: (1 - projVec.y) * 0.5 };
    };

    let hoverToolCandidate: string | null = null;
    let hoverStartMs = 0;
    let lastMenuToggleMs = 0;
    let plateHoverStartMs = 0;
    let lastHandX = 0.5;
    let lastHandY = 0.5;
    let smoothCursorX = 0.5;
    let smoothCursorY = 0.5;
    let heldPlateIdx: number | null = null;
    let prevScrubAngle: number | null = null;
    let lastUiSync = 0;

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (isPausedRef.current) return;

      const tool = activeToolRef.current;

      // 1. Smoothly lerp Three.js camera toward the selected object zoom target!
      const targetCfg = CAMERA_TARGETS[tool];
      camera.position.lerp(new THREE.Vector3(...targetCfg.pos), 0.075);
      currentLookAt.lerp(new THREE.Vector3(...targetCfg.look), 0.075);
      camera.lookAt(currentLookAt);

      // 2. Read live Webcam Hand / Full-Body Pose (Mouse/Touchpad ONLY if explicitly enabled in Settings!)
      const inp = detectedInputRef.current;
      const allowPtr = allowPointerKeyboardRef.current;
      let rawX = allowPtr ? mouseFallbackRef.current.x : smoothCursorX;
      let rawY = allowPtr ? mouseFallbackRef.current.y : smoothCursorY;
      let grabbing = allowPtr ? mouseFallbackRef.current.down : false;
      let cursorVisible = allowPtr ? mouseFallbackRef.current.active : false;
      let hasBodyPose = false;
      let bodyX = rawX;

      if (inp?.landmarks?.[0]?.[9]) {
        const lm = inp.landmarks[0];
        rawX = 1 - lm[9].x;
        rawY = lm[9].y;
        const pinchDist = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y);
        grabbing = inp.gestures?.[0] === GestureType.CLOSED_FIST || pinchDist < 0.085;
        cursorVisible = true;
      }

      if (inp?.poses?.[0]?.[11] && inp?.poses?.[0]?.[12]) {
        bodyX = 1 - (inp.poses[0][11].x + inp.poses[0][12].x) / 2;
        hasBodyPose = true;
      } else {
        bodyX = rawX;
      }

      smoothCursorX += (rawX - smoothCursorX) * 0.35;
      smoothCursorY += (rawY - smoothCursorY) * 0.35;
      const moveDelta = Math.hypot(smoothCursorX - lastHandX, smoothCursorY - lastHandY);
      lastHandX = smoothCursorX;
      lastHandY = smoothCursorY;

      // 3. Hand Hover-to-Select Small Corner Tools Menu (zero overlap with 3D play zone!)
      const rect = container.getBoundingClientRect();
      const clientX = rect.left + smoothCursorX * rect.width;
      const clientY = rect.top + smoothCursorY * rect.height;
      const activeKeys: string[] = menuOpenRef.current
        ? ['toggle', 'overview', 'vacuum', 'duster', 'soap', 'towel']
        : ['toggle'];
      let hitKey: string | null = null;
      if (cursorVisible) {
        for (const key of activeKeys) {
          const btn = toolButtonRefs.current[key];
          if (!btn) continue;
          const b = btn.getBoundingClientRect();
          if (clientX >= b.left && clientX <= b.right && clientY >= b.top && clientY <= b.bottom) {
            hitKey = key;
            break;
          }
        }
      }
      if (hitKey && hitKey !== tool) {
        if (hoverToolCandidate !== hitKey) {
          hoverToolCandidate = hitKey;
          hoverStartMs = now;
        }
        const dwellMs = hitKey === 'toggle' ? 550 : 650;
        const pct = Math.min(100, ((now - hoverStartMs) / dwellMs) * 100);
        if ((pct >= 100 || grabbing) && now - lastMenuToggleMs > 450) {
          lastMenuToggleMs = now;
          hoverToolCandidate = null;
          setHoverProgress(0);
          setHoveredTool(null);
          if (hitKey === 'toggle') {
            playChime(1);
            setMenuOpen((prev) => !prev);
          } else {
            selectTool(hitKey as ToolId);
          }
        } else if (now - lastUiSync > 50) {
          setHoveredTool(hitKey);
          setHoverProgress(pct);
        }
      } else {
        hoverToolCandidate = null;
        if (now - lastUiSync > 80) {
          setHoveredTool(null);
          setHoverProgress(0);
        }
      }

      // 4. TOOL-SPECIFIC 3D INTERACTIONS (paused while tool menu drawer is open)
      const canAct = !menuOpenRef.current;
      vacuumGroup.visible = tool === 'vacuum';
      dusterGroup.visible = tool === 'duster';
      towelMesh.visible = tool === 'towel';
      // Water flows automatically while washing dishes (no separate faucet-enabling step!)
      const soapWaterRunning = tool === 'soap' && washedCountRef.current < DISH_COUNT;
      waterStream.visible = soapWaterRunning;
      if (tool !== 'soap') {
        sinkDropRing.visible = false;
        bubbles.forEach((b) => { b.visible = false; });
      }

      if (soapWaterRunning) {
        waterStream.scale.x = 0.85 + Math.sin(now * 0.03) * 0.2;
        waterStream.scale.z = 0.85 + Math.cos(now * 0.03) * 0.2;
      }

      // --- TOOL A: VACUUM CLEANER (Full-body side-to-side motion over Carpet!) ---
      if (canAct && tool === 'vacuum' && (hasBodyPose || cursorVisible)) {
        const targetX = (bodyX - 0.5) * 3.4;
        const targetZ = 0.1 + smoothCursorY * 1.45;
        vacuumGroup.position.x += (targetX - vacuumGroup.position.x) * 0.25;
        vacuumGroup.position.z += (targetZ - vacuumGroup.position.z) * 0.25;

        let cleaned = 0;
        for (const d of dustPatches) {
          if (!d.cleaned) {
            const dist = Math.hypot(vacuumGroup.position.x - d.x, vacuumGroup.position.z - d.z);
            if (dist < 0.48) {
              d.cleaned = true;
              d.mesh.visible = false;
              playChime(2);
            }
          }
          if (d.cleaned) cleaned++;
        }
        const pct = Math.round((cleaned / dustPatches.length) * 100);
        if (now - lastUiSync > 70) setCarpetPct(pct);
        if (cleaned === dustPatches.length) {
          setCarpetDone(true);
          setActiveTool('overview');
          playChime(4);
        }
      }

      // --- TOOL B: FEATHER DUSTER / PIPIDASTR (Hand wave over Shelf!) ---
      if (canAct && tool === 'duster' && cursorVisible) {
        const sx = -1.0 + smoothCursorX * 2.3;
        const sy = 2.05 + (1 - smoothCursorY) * 0.65;
        dusterGroup.position.set(sx, sy, -2.18);
        dusterGroup.rotation.z = Math.sin(now * 0.02) * 0.35;

        let cleaned = 0;
        for (const sd of shelfDust) {
          if (!sd.cleaned) {
            const dist = Math.hypot(sx - sd.x, sy - sd.mesh.position.y);
            if (dist < 0.28 && moveDelta > 0.004) {
              sd.cleaned = true;
              sd.mesh.visible = false;
              playChime(3);
            }
          }
          if (sd.cleaned) cleaned++;
        }
        const pct = Math.round((cleaned / shelfDust.length) * 100);
        if (now - lastUiSync > 70) setShelfPct(pct);
        if (cleaned === shelfDust.length) {
          setShelfDone(true);
          setActiveTool('overview');
          playChime(4);
        }
      }

      // --- TOOL C: DISH WASHING AT SINK (Exact 3D raycast + screen projection! Water runs automatically -> Drag & Drop dish into sink [locked!] -> Circle-scrub -> Auto clean white on right!) ---
      if (canAct && tool === 'soap') {
        // Project cursor to exact 3D point on the sink plane (z = -1.25)
        ndcVec.set(smoothCursorX * 2 - 1, -(smoothCursorY * 2 - 1));
        raycaster.setFromCamera(ndcVec, camera);
        const hasHit = raycaster.ray.intersectPlane(sinkPlane, rayHit) !== null;

        const inSinkIdx = plates.findIndex((p) => p.state === 'in_sink');

        if (inSinkIdx !== -1) {
          // PHASE 2: Dish is LOCKED inside the sink — cannot be lifted! Clean with circular hand motions!
          sinkDropRing.visible = false;
          plateHoverStartMs = 0;
          const pl = plates[inSinkIdx];
          pl.mesh.position.set(2.55, 1.14, -1.25);

          if (now - lastUiSync > 60) {
            setSinkStep('SCRUB');
            setScrubPct(Math.round(pl.scrub));
          }

          const sinkScr = toScreen01(pl.mesh.position);
          const sdx = smoothCursorX - sinkScr.x;
          const sdy = smoothCursorY - sinkScr.y;
          const overSink = Math.hypot(sdx, sdy) < 0.26;

          if (overSink && cursorVisible) {
            const angle = Math.atan2(sdy, sdx);
            if (prevScrubAngle !== null) {
              let dAng = Math.abs(angle - prevScrubAngle);
              if (dAng > Math.PI) dAng = Math.PI * 2 - dAng;
              if (dAng > 0.035 && dAng < 1.2 && moveDelta > 0.003) {
                pl.scrub = Math.min(100, pl.scrub + dAng * 14);
                const c = new THREE.Color(0x78716c).lerp(new THREE.Color(0xffffff), pl.scrub / 100);
                pl.mat.color.copy(c);
                pl.mat.roughness = 0.9 - (pl.scrub / 100) * 0.75;
              }
            }
            prevScrubAngle = angle;

            // Animate rising soap bubbles around the dish
            bubbles.forEach((b, bi) => {
              b.visible = true;
              const a = now * 0.004 + bi * 0.8;
              b.position.set(
                2.55 + Math.cos(a) * (0.12 + (bi % 3) * 0.05),
                1.18 + ((now * 0.0005 + bi * 0.13) % 0.28),
                -1.25 + Math.sin(a) * 0.12
              );
            });

            if (pl.scrub >= 100) {
              pl.state = 'wet';
              pl.mat.color.setHex(0xffffff);
              pl.mat.roughness = 0.15;
              prevScrubAngle = null;
              bubbles.forEach((b) => { b.visible = false; });

              const doneIdx = plates.filter((x) => x.state === 'wet' || x.state === 'shelved').length;
              // Automatically place clean & bright white plate neatly on the RIGHT side of the sink!
              pl.mesh.position.set(3.34, 1.1 + (doneIdx - 1) * 0.052, -1.25);
              washedCountRef.current = doneIdx;
              setWashedCount(doneIdx);
              setScrubPct(0);
              playChime(4);

              if (doneIdx >= DISH_COUNT) {
                setActiveTool('overview');
              }
            }
          } else {
            prevScrubAngle = null;
            bubbles.forEach((b) => { b.visible = false; });
          }
        } else {
          // PHASE 1: Grab top dirty dish from left stack (pixel-exact screen match!) & Drop into highlighted Sink Drop-Zone!
          prevScrubAngle = null;
          bubbles.forEach((b) => { b.visible = false; });

          let topDirtyIdx = -1;
          for (let i = plates.length - 1; i >= 0; i--) {
            if (plates[i].state === 'dirty') {
              topDirtyIdx = i;
              break;
            }
          }

          if (topDirtyIdx !== -1) {
            const pl = plates[topDirtyIdx];
            sinkDropRing.visible = true;
            const pulse = 1 + Math.sin(now * 0.008) * 0.12;
            sinkDropRing.scale.set(pulse, pulse, 1);
            (sinkDropRing.material as THREE.MeshBasicMaterial).color.setHex(
              heldPlateIdx !== null ? 0xfbbf24 : 0x38bdf8
            );

            if (heldPlateIdx === null) {
              if (now - lastUiSync > 60) setSinkStep('GRAB');
              if (cursorVisible) {
                const plateScr = toScreen01(pl.mesh.position);
                const screenDist = Math.hypot(smoothCursorX - plateScr.x, smoothCursorY - plateScr.y);
                if (screenDist < 0.125) {
                  if (plateHoverStartMs === 0) plateHoverStartMs = now;
                  // Grab immediately on fist/pinch/click OR automatically after brief 0.32s hand hover!
                  if (grabbing || now - plateHoverStartMs > 320) {
                    heldPlateIdx = topDirtyIdx;
                    plateHoverStartMs = 0;
                    playChime(1);
                  }
                } else {
                  plateHoverStartMs = 0;
                }
              } else {
                plateHoverStartMs = 0;
              }
            } else if (heldPlateIdx === topDirtyIdx && cursorVisible) {
              if (now - lastUiSync > 60) setSinkStep('DROP');
              if (hasHit) {
                const tx = Math.min(2.95, Math.max(1.55, rayHit.x));
                const ty = Math.min(1.8, Math.max(1.12, rayHit.y));
                pl.mesh.position.x += (tx - pl.mesh.position.x) * 0.45;
                pl.mesh.position.y += (ty - pl.mesh.position.y) * 0.45;
              }
              const sinkScr = toScreen01(sinkDropRing.position);
              const overDropZone =
                Math.hypot(smoothCursorX - sinkScr.x, smoothCursorY - sinkScr.y) < 0.14 ||
                Math.hypot(pl.mesh.position.x - 2.55, pl.mesh.position.y - 1.2) < 0.32;
              if (overDropZone) {
                pl.state = 'in_sink';
                pl.mesh.position.set(2.55, 1.14, -1.25);
                heldPlateIdx = null;
                playChime(2);
              }
            }
          } else {
            sinkDropRing.visible = false;
          }
        }
      }

      // --- TOOL D: DISH TOWEL (Wipe Wet Dishes -> Place on Dusted Shelf!) ---
      if (canAct && tool === 'towel' && cursorVisible) {
        const twX = -0.7 + smoothCursorX * 4.2;
        const twY = 1.05 + (1 - smoothCursorY) * 1.55;
        towelMesh.position.set(twX, twY, -1.75);
        towelMesh.rotation.z = Math.sin(now * 0.025) * 0.2;

        const nextWetIdx = plates.findIndex((p) => p.state === 'wet');
        if (nextWetIdx !== -1) {
          const pl = plates[nextWetIdx];
          // Bring wet plate to wiping zone automatically if not wiped yet
          if (pl.wipe < 100) {
            pl.mesh.position.x += (1.35 - pl.mesh.position.x) * 0.15;
            pl.mesh.position.y += (1.65 - pl.mesh.position.y) * 0.15;
            pl.mesh.position.z += (-1.55 - pl.mesh.position.z) * 0.15;
            const dist = Math.hypot(twX - pl.mesh.position.x, twY - pl.mesh.position.y);
            if (dist < 0.65 && moveDelta > 0.008) {
              pl.wipe = Math.min(100, pl.wipe + moveDelta * 280);
              pl.mat.color.setHex(0xffffff);
              pl.mat.roughness = 0.2;
              if (pl.wipe >= 100) {
                pl.state = 'shelved';
                const placedNum = plates.filter((x) => x.state === 'shelved').length;
                // Neatly stack all 5 dishes onto the clean wooden shelf!
                pl.mesh.position.set(-0.72 + (placedNum - 1) * 0.42, 2.31, -2.35);
                shelvedCountRef.current = placedNum;
                setShelvedCount(placedNum);
                playChime(4);
                if (placedNum >= DISH_COUNT) {
                  setActiveTool('overview');
                }
              }
            }
          }
        }
      }

      // Sync lightweight cursor overlay ~20 FPS
      if (now - lastUiSync > 50) {
        lastUiSync = now;
        setCursorUI({ x: smoothCursorX, y: smoothCursorY, grabbing, visible: cursorVisible });
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [detectedInputRef]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `✨ Дом вычищен до блеска перед Хогманаем (ковёр пропылесосен, полка без пыли, посуда вымыта и расставлена) — светлого января для ${names}!`
          : `✨ Redding complete! Carpet vacuumed, shelf dusted, dishes washed, dried & shelved—welcome a spotless January for ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 140 })));
    }
  };

  const getInstruction = () => {
    if (allComplete) {
      return isRu
        ? '✨ Идеальный порядок! Вся комната готова к Новому году (Хогманай)!'
        : '✨ Spotless Scottish cottage! Every Hogmanay Redding chore is complete!';
    }
    if (activeTool === 'overview') {
      return isRu
        ? 'Наведите руку на кнопку «🧰 Инструменты» внизу слева, чтобы выбрать инструмент и приблизить зону!'
        : 'Hover your hand over the “🧰 Tools” menu button at the bottom-left to pick a tool and zoom in!';
    }
    if (activeTool === 'vacuum') {
      return isRu
        ? `🧹 Двигайтесь телом влево и вправо перед камерой, чтобы пропылесосить весь ковёр! (${carpetPct}%)`
        : `🧹 Move your full body left & right on camera to vacuum every dust patch on the carpet! (${carpetPct}%)`;
    }
    if (activeTool === 'duster') {
      return isRu
        ? `🪶 Машите рукой перед камерой вдоль полки, чтобы смахнуть всю пыль пипидастром! (${shelfPct}%)`
        : `🪶 Wave your hand back and forth along the shelf to sweep away every dust cloud! (${shelfPct}%)`;
    }
    if (activeTool === 'soap') {
      if (sinkStep === 'GRAB') {
        return isRu
          ? `🍽️ Поднесите руку к верхней грязной тарелке слева (или сожмите кулак ✊), чтобы взять её! (${washedCount}/${DISH_COUNT})`
          : `🍽️ Put your hand over the top dirty dish on the left (or close fist ✊) to pick it up! (${washedCount}/${DISH_COUNT})`;
      }
      if (sinkStep === 'DROP') {
        return isRu
          ? '⬇️ Перенесите тарелку прямо в светящееся кольцо внутри раковины!'
          : '⬇️ Move the dish straight onto the glowing ring inside the sink!';
      }
      return isRu
        ? `🔄 Тарелка в раковине! Делайте круговые движения рукой над ней под водой! (${scrubPct}% · ${washedCount}/${DISH_COUNT})`
        : `🔄 Dish is set in the sink! Make circular hand motions over it under the water! (${scrubPct}% · ${washedCount}/${DISH_COUNT})`;
    }
    return isRu
      ? `🧻 Протирайте мокрую тарелку движениями руки из стороны в сторону — чистая тарелка сама встанет на полку! (${shelvedCount}/${DISH_COUNT})`
      : `🧻 Wipe each wet plate side-to-side with your hand towel to dry and place it on the clean shelf! (${shelvedCount}/${DISH_COUNT})`;
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none bg-[#161b29]"
      onPointerMove={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseFallbackRef.current.x = (e.clientX - rect.left) / rect.width;
        mouseFallbackRef.current.y = (e.clientY - rect.top) / rect.height;
        mouseFallbackRef.current.active = true;
      }}
      onPointerDown={() => {
        if (!allowPointerKeyboard) return;
        mouseFallbackRef.current.down = true;
      }}
      onPointerUp={() => {
        if (!allowPointerKeyboard) return;
        mouseFallbackRef.current.down = false;
      }}
    >
      {/* 3D Three.js Room Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top Instruction Banner */}
      <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-3xl text-center pointer-events-none space-y-2">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/50 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-sky-300">
            🏴󠁧󠁢󠁳󠁣󠁴󠁿 {isRu ? 'Шотландия · 3D-уборка комнаты (Redding the House)' : 'Scotland · 3D Room Redding'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">{getInstruction()}</div>
        </div>

        {notice && (
          <div className="bg-rose-950/92 border border-rose-400 text-rose-100 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold shadow-xl">
            {notice}
          </div>
        )}
      </div>

      {/* Live Camera Hand Cursor */}
      {cursorUI.visible && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div
            className={`w-11 h-11 rounded-full border-2 flex items-center justify-center text-xl shadow-lg transition-transform ${
              cursorUI.grabbing
                ? 'bg-amber-400/40 border-amber-300 scale-90'
                : 'bg-sky-400/25 border-white scale-100'
            }`}
          >
            {activeTool === 'vacuum'
              ? '🧹'
              : activeTool === 'duster'
              ? '🪶'
              : activeTool === 'towel'
              ? '🧻'
              : cursorUI.grabbing
              ? '✊'
              : '✋'}
          </div>
        </div>
      )}

      {/* Victory CTA when all 4 chores done */}
      {allComplete && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30">
          <Button onClick={handleFinish} className="text-xl px-12 py-4 shadow-2xl">
            ✨ {isRu ? 'Комната сияет! Завершить Redding →' : 'Room Sparkles! Complete Redding →'}
          </Button>
        </div>
      )}

      {/* Compact Corner Tools Menu (Collapsed by default so it NEVER overlaps 3D actions!) */}
      {!allComplete && (
        <div className="absolute bottom-4 left-4 z-30 flex flex-col items-start gap-2">
          {menuOpen && (
            <div className="w-60 bg-slate-950/94 backdrop-blur-md border border-amber-400/50 rounded-2xl p-2 shadow-2xl flex flex-col gap-1.5 animate-fade-in-up">
              {activeTool !== 'overview' && (
                <button
                  ref={(el) => { toolButtonRefs.current.overview = el; }}
                  type="button"
                  onClick={() => { if (allowPointerKeyboard) selectTool('overview'); }}
                  className="relative overflow-hidden w-full text-left px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-100 flex items-center gap-2"
                >
                  {hoveredTool === 'overview' && (
                    <span
                      className="absolute inset-y-0 left-0 bg-amber-400/35 pointer-events-none"
                      style={{ width: `${hoverProgress}%` }}
                    />
                  )}
                  <span className="relative z-10">↩</span>
                  <span className="relative z-10">{isRu ? 'Обзор всей комнаты' : 'Back to Room View'}</span>
                </button>
              )}

              {TOOLS.map((tool) => {
                const isDone =
                  (tool.id === 'vacuum' && carpetDone) ||
                  (tool.id === 'duster' && shelfDone) ||
                  (tool.id === 'soap' && soapDone) ||
                  (tool.id === 'towel' && towelDone);
                const isSelected = activeTool === tool.id;
                const isHov = hoveredTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    ref={(el) => { toolButtonRefs.current[tool.id] = el; }}
                    type="button"
                    onClick={() => { if (allowPointerKeyboard) selectTool(tool.id); }}
                    className={`relative overflow-hidden w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2.5 transition-all ${
                      isDone
                        ? 'bg-emerald-950/80 border-emerald-400 text-emerald-200'
                        : isSelected
                        ? 'bg-amber-500 text-slate-950 border-amber-200 shadow'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-white'
                    }`}
                  >
                    {isHov && (
                      <span
                        className="absolute inset-y-0 left-0 bg-amber-400/35 pointer-events-none"
                        style={{ width: `${hoverProgress}%` }}
                      />
                    )}
                    <span className="text-lg relative z-10">{isDone ? '✅' : tool.icon}</span>
                    <span className="relative z-10">{isRu ? tool.ru : tool.en}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Small Corner Toggle Pill */}
          <button
            ref={(el) => { toolButtonRefs.current.toggle = el; }}
            type="button"
            onClick={() => {
              if (!allowPointerKeyboard) return;
              playChime(1);
              setMenuOpen((o) => !o);
            }}
            className={`relative overflow-hidden px-4 py-2.5 rounded-full border-2 text-xs sm:text-sm font-black shadow-2xl flex items-center gap-2 transition-all ${
              menuOpen
                ? 'bg-amber-500 text-slate-950 border-amber-200'
                : activeTool === 'overview'
                ? 'bg-slate-950/92 hover:bg-slate-900 text-amber-300 border-amber-400 animate-pulse'
                : 'bg-slate-950/88 hover:bg-slate-900 text-white border-slate-600'
            }`}
          >
            {hoveredTool === 'toggle' && (
              <span
                className="absolute inset-y-0 left-0 bg-amber-400/40 pointer-events-none"
                style={{ width: `${hoverProgress}%` }}
              />
            )}
            <span className="text-base relative z-10">🧰</span>
            <span className="relative z-10">
              {isRu ? 'Инструменты' : 'Tools'} ({[carpetDone, shelfDone, soapDone, towelDone].filter(Boolean).length}/4)
            </span>
          </button>
        </div>
      )}
    </div>
  );
};

export default ScotlandTidyRoom3D;
