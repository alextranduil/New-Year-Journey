import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

type CraftPartType =
  | 'paper_ball'
  | 'papier_mache'
  | 'box'
  | 'shirt'
  | 'pants'
  | 'stick'
  | 'hat'
  | 'scarf';

interface CraftPartOption {
  id: CraftPartType;
  icon: string;
  en: string;
  ru: string;
}

const CRAFT_PARTS: CraftPartOption[] = [
  { id: 'paper_ball', icon: '🗞️', en: 'Paper Ball', ru: 'Комок бумаги' },
  { id: 'papier_mache', icon: '🏺', en: 'Papier-Mâché', ru: 'Папье-маше' },
  { id: 'box', icon: '📦', en: 'Cardboard Box', ru: 'Коробка' },
  { id: 'shirt', icon: '👕', en: 'Old Shirt', ru: 'Рубашка' },
  { id: 'pants', icon: '👖', en: 'Old Pants', ru: 'Штаны' },
  { id: 'stick', icon: '🪵', en: 'Wood Stick', ru: 'Палка' },
  { id: 'hat', icon: '🎩', en: 'Straw Hat', ru: 'Шляпа' },
  { id: 'scarf', icon: '🧣', en: 'Scarf', ru: 'Шарф' },
];

const PALETTE = [
  '#ef4444', // red
  '#f97316', // orange
  '#eab308', // yellow
  '#22c55e', // green
  '#06b6d4', // cyan
  '#3b82f6', // blue
  '#a855f7', // purple
  '#ec4899', // pink
  '#f5f5dc', // newspaper cream
  '#334155', // charcoal
];

const createCraftMesh = (type: CraftPartType, hexColor: string, opacity = 1): THREE.Object3D => {
  const color = new THREE.Color(hexColor);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0.08,
    transparent: opacity < 1,
    opacity,
  });

  switch (type) {
    case 'paper_ball': {
      const geo = new THREE.IcosahedronGeometry(0.42, 1);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.set(Math.random(), Math.random(), 0);
      return mesh;
    }
    case 'papier_mache': {
      const geo = new THREE.SphereGeometry(0.52, 18, 16);
      return new THREE.Mesh(geo, mat);
    }
    case 'box': {
      const geo = new THREE.BoxGeometry(0.95, 1.0, 0.65);
      return new THREE.Mesh(geo, mat);
    }
    case 'shirt': {
      const g = new THREE.Group();
      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.15, 0.55), mat);
      const sleeveL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.68, 12), mat);
      sleeveL.position.set(-0.68, 0.22, 0);
      sleeveL.rotation.z = 0.65;
      const sleeveR = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.68, 12), mat);
      sleeveR.position.set(0.68, 0.22, 0);
      sleeveR.rotation.z = -0.65;
      g.add(torso, sleeveL, sleeveR);
      return g;
    }
    case 'pants': {
      const g = new THREE.Group();
      const waist = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.36, 0.52), mat);
      waist.position.y = 0.42;
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 1.0, 12), mat);
      legL.position.set(-0.24, -0.2, 0);
      const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 1.0, 12), mat);
      legR.position.set(0.24, -0.2, 0);
      g.add(waist, legL, legR);
      return g;
    }
    case 'stick': {
      const geo = new THREE.CylinderGeometry(0.09, 0.09, 1.45, 10);
      return new THREE.Mesh(geo, mat);
    }
    case 'hat': {
      const g = new THREE.Group();
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.78, 0.08, 24), mat);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.68, 20), mat);
      crown.position.y = 0.36;
      g.add(brim, crown);
      return g;
    }
    case 'scarf': {
      const geo = new THREE.TorusGeometry(0.42, 0.13, 12, 24);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = Math.PI / 2;
      return mesh;
    }
  }
};

const EcuadorAnoViejo: React.FC<BespokeTraditionProps> = ({
  players,
  allowPointerKeyboard,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = useMemo(
    () =>
      players.length > 0
        ? players
        : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }],
    [players, isRu]
  );

  const mountRef = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<'BUILD' | 'DRAW'>('BUILD');
  const [selectedPart, setSelectedPart] = useState<CraftPartType>('paper_ball');
  const [selectedColor, setSelectedColor] = useState<string>(PALETTE[1]);
  const [pieceCount, setPieceCount] = useState(0);
  const [stage, setStage] = useState<'SANDBOX' | 'BURNING' | 'DONE'>('SANDBOX');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const toolRef = useRef(tool);
  const partRef = useRef(selectedPart);
  const colorRef = useRef(selectedColor);
  const stageRef = useRef(stage);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  // Three.js scene handles for Undo / Clear / Rotate / Burn
  const craftGroupRef = useRef<THREE.Group | null>(null);
  const placedObjectsRef = useRef<THREE.Object3D[]>([]);
  const ghostRef = useRef<THREE.Object3D | null>(null);
  const ghostParentRef = useRef<THREE.Scene | null>(null);
  const targetRotYRef = useRef(0);
  const burnStartMsRef = useRef(0);

  useEffect(() => { toolRef.current = tool; }, [tool]);
  useEffect(() => { partRef.current = selectedPart; }, [selectedPart]);
  useEffect(() => { colorRef.current = selectedColor; }, [selectedColor]);
  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  // Helper to convert normalized screen (0..1, 0..1) -> 3D craft plane coordinates inside turntable
  const screenToWorld3D = (nx: number, ny: number): THREE.Vector3 => {
    const wx = (nx - 0.5) * 6.4;
    const wy = (0.52 - ny) * 4.6;
    return new THREE.Vector3(
      Math.max(-2.7, Math.min(2.7, wx)),
      Math.max(-1.4, Math.min(2.3, wy)),
      (Math.random() - 0.5) * 0.25
    );
  };

  const placeCraftPartAt = (worldPos: THREE.Vector3) => {
    if (!craftGroupRef.current || stageRef.current !== 'SANDBOX') return;
    const obj = createCraftMesh(partRef.current, colorRef.current, 1);
    // Transform world position into turntable local coordinates so rotating keeps placement accurate!
    const localPos = craftGroupRef.current.worldToLocal(worldPos.clone());
    obj.position.copy(localPos);
    craftGroupRef.current.add(obj);
    placedObjectsRef.current.push(obj);
    setPieceCount(placedObjectsRef.current.length);
    playScoreDing();
  };

  const addPaintBeadAt = (worldPos: THREE.Vector3) => {
    if (!craftGroupRef.current || stageRef.current !== 'SANDBOX') return;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorRef.current),
      emissive: new THREE.Color(colorRef.current),
      emissiveIntensity: 0.25,
      roughness: 0.4,
    });
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), mat);
    const localPos = craftGroupRef.current.worldToLocal(worldPos.clone());
    bead.position.copy(localPos);
    craftGroupRef.current.add(bead);
    placedObjectsRef.current.push(bead);
    setPieceCount(placedObjectsRef.current.length);
  };

  const handleUndo = () => {
    const last = placedObjectsRef.current.pop();
    if (last && craftGroupRef.current) {
      craftGroupRef.current.remove(last);
      setPieceCount(placedObjectsRef.current.length);
      playChime(1);
    }
  };

  const handleClear = () => {
    if (!craftGroupRef.current) return;
    for (const obj of placedObjectsRef.current) {
      craftGroupRef.current.remove(obj);
    }
    placedObjectsRef.current = [];
    setPieceCount(0);
    playChime(0);
  };

  const triggerBurn = () => {
    if (stageRef.current !== 'SANDBOX') return;
    burnStartMsRef.current = performance.now();
    playFireworkBoom();
    setStage('BURNING');
    window.setTimeout(() => {
      playFireworkBoom();
      setStage('DONE');
    }, 2400);
  };

  // Update 3D Ghost Preview whenever selected part / color / tool changes
  useEffect(() => {
    const scene = ghostParentRef.current;
    if (!scene) return;
    if (ghostRef.current) {
      scene.remove(ghostRef.current);
      ghostRef.current = null;
    }
    if (tool === 'BUILD' && stage === 'SANDBOX') {
      const ghost = createCraftMesh(selectedPart, selectedColor, 0.45);
      ghost.visible = false;
      scene.add(ghost);
      ghostRef.current = ghost;
    }
  }, [selectedPart, selectedColor, tool, stage]);

  // Mount Three.js 3D Craft Workshop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    ghostParentRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      100
    );
    camera.position.set(0, 1.1, 7.6);
    camera.lookAt(0, 0.25, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Warm festive studio lights
    const hemi = new THREE.HemisphereLight(0xfff7ed, 0x1e293b, 1.1);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xfef08a, 1.4);
    dir.position.set(4, 7, 6);
    scene.add(dir);
    const fill = new THREE.PointLight(0xf97316, 1.0, 18);
    fill.position.set(-4, 2, 4);
    scene.add(fill);

    // Turntable Craft Group (everything placed & painted rotates smoothly together!)
    const craftGroup = new THREE.Group();
    craftGroupRef.current = craftGroup;
    scene.add(craftGroup);

    // Wooden Craft Turntable Base
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.85, 0.35, 36),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 })
    );
    base.position.set(0, -1.75, 0);
    craftGroup.add(base);

    // Subtle central wooden guide dowel so players have a craft reference stand
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 2.0, 10),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 })
    );
    post.position.set(0, -0.65, -0.15);
    craftGroup.add(post);

    // 3D Flame & Ember Particles (hidden until BURNING!)
    const emberGeo = new THREE.SphereGeometry(0.16, 8, 8);
    const embers: { mesh: THREE.Mesh; vy: number; vx: number; vz: number }[] = [];
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(
        emberGeo,
        new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? 0xfef08a : i % 3 === 1 ? 0xf97316 : 0xef4444,
        })
      );
      m.visible = false;
      scene.add(m);
      embers.push({
        mesh: m,
        vy: 0.04 + Math.random() * 0.08,
        vx: (Math.random() - 0.5) * 0.05,
        vz: (Math.random() - 0.5) * 0.05,
      });
    }

    // Initial ghost preview
    const initGhost = createCraftMesh(partRef.current, colorRef.current, 0.45);
    initGhost.visible = false;
    scene.add(initGhost);
    ghostRef.current = initGhost;

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let prevGrabbing = false;
    let lastPlaceMs = 0;
    let lastDrawMs = 0;
    let lastSync = 0;
    let burnInit = false;

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      if (isPausedRef.current) return;

      // Smooth turntable rotation
      if (stageRef.current === 'BURNING') {
        craftGroup.rotation.y += 0.045;
        if (!burnInit) {
          burnInit = true;
          embers.forEach((e) => {
            e.mesh.visible = true;
            e.mesh.position.set(
              (Math.random() - 0.5) * 2.4,
              -1.4 + Math.random() * 1.4,
              (Math.random() - 0.5) * 1.6
            );
          });
        }
        embers.forEach((e) => {
          e.mesh.position.y += e.vy;
          e.mesh.position.x += e.vx;
          e.mesh.position.z += e.vz;
          if (e.mesh.position.y > 3.2) {
            e.mesh.position.y = -1.3;
          }
        });
        const burnProgress = Math.min(1, (now - burnStartMsRef.current) / 2300);
        craftGroup.scale.setScalar(Math.max(0.05, 1 - burnProgress * 0.85));
      } else {
        craftGroup.rotation.y += (targetRotYRef.current - craftGroup.rotation.y) * 0.12;
      }

      if (stageRef.current === 'SANDBOX') {
        const inp = detectedInputRef.current;
        const allowPtr = allowPtrRef.current;
        let rawX = allowPtr ? mouseRef.current.x : smoothX;
        let rawY = allowPtr ? mouseRef.current.y : smoothY;
        let grabbing = allowPtr ? mouseRef.current.down : false;
        let visible = allowPtr ? mouseRef.current.active : false;

        if (inp?.landmarks?.[0]?.[9]) {
          const lm = inp.landmarks[0];
          rawX = 1 - lm[9].x;
          rawY = lm[9].y;
          const pinch = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y);
          grabbing = inp.gestures?.[0] === GestureType.CLOSED_FIST || pinch < 0.08;
          visible = true;
        }

        smoothX += (rawX - smoothX) * 0.42;
        smoothY += (rawY - smoothY) * 0.42;
        const worldPos = screenToWorld3D(smoothX, smoothY);

        if (ghostRef.current) {
          ghostRef.current.visible = visible && toolRef.current === 'BUILD' && smoothY < 0.78;
          ghostRef.current.position.copy(worldPos);
        }

        // Ignore dock area at bottom (y > 0.78) so clicking UI buttons doesn't place parts behind them!
        if (visible && smoothY > 0.18 && smoothY < 0.78) {
          if (toolRef.current === 'BUILD') {
            if (grabbing && !prevGrabbing && now - lastPlaceMs > 320) {
              lastPlaceMs = now;
              placeCraftPartAt(worldPos);
            }
          } else if (toolRef.current === 'DRAW') {
            if (grabbing && now - lastDrawMs > 55) {
              lastDrawMs = now;
              addPaintBeadAt(worldPos);
            }
          }
        }
        prevGrabbing = grabbing;

        if (now - lastSync > 45) {
          lastSync = now;
          setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
        }
      }

      renderer.render(scene, camera);
    };

    raf = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, [detectedInputRef]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🔥✨ Созданная своими руками 3D-кукла Аньо Вьехо (${pieceCount} деталей) проводила старый год искрами — ¡Feliz Año Nuevo для ${names}!`
        : `🔥✨ Your custom 3D Año Viejo craft sculpture (${pieceCount} parts & strokes) bid farewell to the old year—¡Feliz Año Nuevo to ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/35' : 'bg-gradient-to-b from-[#1f1008] via-[#381b0c] to-[#120804]'
      }`}
      onPointerMove={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current.x = (e.clientX - rect.left) / rect.width;
        mouseRef.current.y = (e.clientY - rect.top) / rect.height;
        mouseRef.current.active = true;
      }}
      onPointerDown={() => {
        if (!allowPointerKeyboard) return;
        mouseRef.current.down = true;
      }}
      onPointerUp={() => {
        if (!allowPointerKeyboard) return;
        mouseRef.current.down = false;
      }}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-orange-400/55 rounded-2xl px-5 py-2 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-orange-300">
            🇪🇨 {isRu ? `Эквадор · 3D-мастерская Año Viejo (${pieceCount} деталей)` : `Ecuador · 3D Año Viejo Craft Sandbox (${pieceCount} parts)`}
          </div>
          <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
            {stage === 'SANDBOX'
              ? tool === 'BUILD'
                ? isRu
                  ? 'Выбирайте материалы и цвета внизу — сожмите кулак ✊ (или нажмите), чтобы собрать свою 3D-куклу!'
                  : 'Pick materials & colors below — close fist ✊ (or click) anywhere on the 3D workbench to build!'
                : isRu
                ? 'Режим 3D-рисования 🎨: удерживайте кулак ✊ и рисуйте объёмными красками вокруг куклы!'
                : '3D Paint Mode 🎨: hold fist ✊ and move your hand to draw glowing 3D paint strokes!'
              : isRu
              ? '🔥 Прощай, старый год! Искры уносят все старые заботы!'
              : '🔥 Farewell Old Year! Golden embers carry old worries away!'}
          </div>
        </div>
      </div>

      {/* Three.js 3D WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 z-10" />

      {/* Bottom Collapsible 3D Craft Sandbox Controls */}
      {stage === 'SANDBOX' && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[96%] max-w-4xl flex flex-col items-center gap-1.5">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={() => setTool('BUILD')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-black border shadow ${
                tool === 'BUILD'
                  ? 'bg-amber-400 text-slate-950 border-white'
                  : 'bg-slate-900/90 text-slate-200 border-slate-600'
              }`}
            >
              🧱 {isRu ? 'Строить 3D' : 'Build 3D'}
            </button>
            <button
              type="button"
              onClick={() => setTool('DRAW')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-black border shadow ${
                tool === 'DRAW'
                  ? 'bg-pink-400 text-slate-950 border-white'
                  : 'bg-slate-900/90 text-slate-200 border-slate-600'
              }`}
            >
              🎨 {isRu ? 'Рисовать 3D' : '3D Paint'}
            </button>
            <button
              type="button"
              onClick={() => {
                targetRotYRef.current -= Math.PI / 4;
              }}
              className="px-3 py-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-xs font-bold text-slate-200"
            >
              ⟲
            </button>
            <button
              type="button"
              onClick={() => {
                targetRotYRef.current += Math.PI / 4;
              }}
              className="px-3 py-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-xs font-bold text-slate-200"
            >
              ⟳
            </button>
            <button
              type="button"
              onClick={handleUndo}
              className="px-3 py-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-xs font-bold text-slate-200"
            >
              ↩️ {isRu ? 'Отмена' : 'Undo'}
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="px-3 py-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-xs font-bold text-slate-200"
            >
              🗑️ {isRu ? 'Очистить' : 'Clear'}
            </button>
            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="px-3 py-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-xs font-bold text-amber-300"
            >
              {dockCollapsed ? (isRu ? '▲ Палитра' : '▲ Palette') : isRu ? '▼ Скрыть' : '▼ Hide'}
            </button>
            <button
              type="button"
              onClick={triggerBurn}
              className="px-4 py-1.5 rounded-full bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-400 hover:to-rose-500 text-white font-black text-xs border border-amber-300 shadow-lg"
            >
              🔥 {isRu ? 'Зажечь и проводить год!' : 'Light & Farewell Old Year!'}
            </button>
          </div>

          {!dockCollapsed && (
            <div className="w-full bg-slate-950/90 backdrop-blur-md border border-orange-400/45 rounded-2xl p-2.5 shadow-2xl space-y-2">
              {/* 8 Craft Materials Row */}
              {tool === 'BUILD' && (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {CRAFT_PARTS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPart(p.id)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-all flex items-center gap-1 ${
                        selectedPart === p.id
                          ? 'bg-orange-400 text-slate-950 border-white scale-105'
                          : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-orange-300'
                      }`}
                    >
                      <span>{p.icon}</span>
                      <span>{isRu ? p.ru : p.en}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* 10-Color Craft Palette */}
              <div className="flex items-center justify-center gap-2 flex-wrap">
                {PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setSelectedColor(hex)}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      selectedColor === hex ? 'border-white scale-125 shadow-lg' : 'border-slate-600'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={hex}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Hand Cursor */}
      {cursorUI.visible && stage === 'SANDBOX' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div
            className="w-11 h-11 rounded-full border-2 flex items-center justify-center text-xl shadow-lg"
            style={{
              borderColor: selectedColor,
              backgroundColor: `${selectedColor}44`,
            }}
          >
            {tool === 'DRAW' ? '🖌️' : cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-50 bg-slate-950/84 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-orange-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🔥✨🇪🇨</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Старый год провожён!' : 'Farewell to the Old Year!'}
            </h3>
            <p className="text-sm text-orange-100 leading-relaxed">
              {isRu
                ? 'Ваша уникальная 3D-кукла Аньо Вьехо из бумаги, папье-маше и красок унесла старые заботы в сияющее новогоднее небо!'
                : 'Your custom 3D Año Viejo sculpture of papier-mâché, clothes, and paint carried old worries into the bright New Year sky!'}
            </p>
            <Button onClick={handleFinish} className="w-full text-lg py-3.5">
              {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default EcuadorAnoViejo;
