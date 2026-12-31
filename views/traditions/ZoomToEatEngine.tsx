import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../types';
import { BespokeTraditionProps } from './europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../services/soundService';
import Button from '../../components/Button';

export interface ZoomEatTheme {
  dishType: 'round_cake' | 'platter_items';
  dishNameEn: string;
  dishNameRu: string;
  pieceLabelEn: string;
  pieceLabelRu: string;
  pieceEmoji: string;
  treasureEmoji: string;
  treasureNameEn: string;
  treasureNameRu: string;
  fortuneEn: string; // uses {player}
  fortuneRu: string; // uses {player}
  bgGradient: string;
  platterBg: string;
  accentHex: string;
  cakeColors?: [string, string, string]; // outer crust, inner golden crumb, highlight
  bitesToFinish?: number;
}

interface ZoomToEatEngineProps extends BespokeTraditionProps {
  themeConfig: ZoomEatTheme;
}

interface PieceState {
  id: number;
  eatenBy: string | null;
  eatenByIdx: number | null;
  hasTreasure: boolean;
}

interface Crumb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const BITES_DEFAULT = 4;

// Helper to draw a pie-wedge SVG path inside a 400x400 viewBox centered at (200, 200)
function wedgePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const x1 = cx + r * Math.cos(startAngle);
  const y1 = cy + r * Math.sin(startAngle);
  const x2 = cx + r * Math.cos(endAngle);
  const y2 = cy + r * Math.sin(endAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

const ZoomToEatEngine: React.FC<ZoomToEatEngineProps> = ({
  country,
  players,
  allowPointerKeyboard,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
  themeConfig,
}) => {
  const isRu = lang === 'ru';
  const bitesGoal = themeConfig.bitesToFinish ?? BITES_DEFAULT;

  const activePlayers = useMemo(
    () =>
      players.length > 0
        ? players
        : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }],
    [players, isRu]
  );

  // Always generate at least 4 pieces (or exact player count if >= 4, capped at 12 for clean visuals)
  const totalPieces = Math.min(12, Math.max(4, activePlayers.length));
  const isSolo = activePlayers.length === 1;

  // For multi-player: guarantee one random participant receives the hidden coin/treasure upon final reveal.
  // For solo: hide the treasure in one of the 4 pieces so the solo player searches piece by piece!
  const luckyPlayerTurnIdx = useMemo(
    () => Math.floor(Math.random() * activePlayers.length),
    [activePlayers.length]
  );
  const soloTreasurePieceId = useMemo(
    () => Math.floor(Math.random() * totalPieces),
    [totalPieces]
  );

  const [pieces, setPieces] = useState<PieceState[]>(() =>
    Array.from({ length: totalPieces }, (_, i) => ({
      id: i,
      eatenBy: null,
      eatenByIdx: null,
      hasTreasure: isSolo ? i === soloTreasurePieceId : false,
    }))
  );

  const [stage, setStage] = useState<'PICK' | 'ZOOM_EAT' | 'NEXT_PLAYER' | 'REVEAL'>('PICK');
  const [turnIdx, setTurnIdx] = useState(0);
  const [selectedPieceId, setSelectedPieceId] = useState<number | null>(null);
  const [bitesDone, setBitesDone] = useState(0);
  const [hoveredPieceId, setHoveredPieceId] = useState<number | null>(null);
  const [hoverPct, setHoverPct] = useState(0);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [mouthRatioUI, setMouthRatioUI] = useState(0);
  const [crumbs, setCrumbs] = useState<Crumb[]>([]);
  const [soloMissBanner, setSoloMissBanner] = useState('');
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const turnIdxRef = useRef(turnIdx);
  const selectedIdRef = useRef(selectedPieceId);
  const bitesRef = useRef(bitesDone);
  const piecesRef = useRef(pieces);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const containerRef = useRef<HTMLDivElement>(null);
  const platterCenterRef = useRef<HTMLDivElement>(null);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });
  const prevMouthOpenRef = useRef(false);
  const lastBiteMsRef = useRef(0);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { turnIdxRef.current = turnIdx; }, [turnIdx]);
  useEffect(() => { selectedIdRef.current = selectedPieceId; }, [selectedPieceId]);
  useEffect(() => { bitesRef.current = bitesDone; }, [bitesDone]);
  useEffect(() => { piecesRef.current = pieces; }, [pieces]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const currentPlayer = activePlayers[turnIdx % activePlayers.length];

  const selectPiece = (pieceId: number) => {
    if (stageRef.current !== 'PICK') return;
    const target = piecesRef.current.find((p) => p.id === pieceId);
    if (!target || target.eatenBy !== null) return;
    playChime(2);
    setSoloMissBanner('');
    setSelectedPieceId(pieceId);
    setBitesDone(0);
    setHoveredPieceId(null);
    setHoverPct(0);
    setStage('ZOOM_EAT');
  };

  const spawnBurstCrumbs = () => {
    const batch: Crumb[] = Array.from({ length: 10 }, (_, i) => ({
      id: Date.now() + i,
      x: 50 + (Math.random() - 0.5) * 16,
      y: 52 + (Math.random() - 0.5) * 12,
      vx: (Math.random() - 0.5) * 18,
      vy: -6 - Math.random() * 10,
    }));
    setCrumbs(batch);
    window.setTimeout(() => setCrumbs([]), 550);
  };

  const triggerOneBite = () => {
    if (stageRef.current !== 'ZOOM_EAT') return;
    const now = performance.now();
    if (now - lastBiteMsRef.current < 320) return;
    lastBiteMsRef.current = now;

    const nextBites = bitesRef.current + 1;
    bitesRef.current = nextBites;
    setBitesDone(nextBites);
    spawnBurstCrumbs();
    playScoreDing();

    if (nextBites >= bitesGoal) {
      const pid = selectedIdRef.current;
      const tIdx = turnIdxRef.current;
      const eater = activePlayers[tIdx % activePlayers.length];
      const gotTreasure = isSolo
        ? pid === soloTreasurePieceId
        : tIdx === luckyPlayerTurnIdx;

      const updatedPieces = piecesRef.current.map((p) =>
        p.id === pid
          ? {
              ...p,
              eatenBy: eater.name,
              eatenByIdx: tIdx,
              hasTreasure: gotTreasure,
            }
          : p
      );
      piecesRef.current = updatedPieces;
      setPieces(updatedPieces);
      playChime(4);

      if (isSolo) {
        const remaining = updatedPieces.filter((p) => p.eatenBy === null).length;
        if (gotTreasure || remaining === 0) {
          window.setTimeout(() => {
            playFireworkBoom();
            setStage('REVEAL');
          }, 550);
        } else {
          setSoloMissBanner(
            isRu
              ? `В кусочке #${(pid ?? 0) + 1} не оказалось сюрприза — выберите другой кусочек!`
              : `No ${themeConfig.treasureNameEn.toLowerCase()} in piece #${(pid ?? 0) + 1} — pick another piece!`
          );
          window.setTimeout(() => {
            setSelectedPieceId(null);
            setStage('PICK');
          }, 650);
        }
      } else {
        // Multi-player: keep treasure a secret until EVERY player has eaten their piece!
        if (tIdx + 1 < activePlayers.length) {
          setStage('NEXT_PLAYER');
          window.setTimeout(() => {
            setTurnIdx(tIdx + 1);
            setSelectedPieceId(null);
            setStage('PICK');
          }, 1700);
        } else {
          window.setTimeout(() => {
            playFireworkBoom();
            setStage('REVEAL');
          }, 600);
        }
      }
    }
  };

  // Optional keyboard Space shortcut ONLY when Mouse/Touchpad/Keyboard is enabled in Settings
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!allowPtrRef.current || isPausedRef.current) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (stageRef.current === 'ZOOM_EAT') {
          triggerOneBite();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Main 60 FPS Camera Hand (PICK) + Live Camera Mouth (ZOOM_EAT) Loop
  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hovId: number | null = null;
    let hovStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current) return;

      const inp = detectedInputRef.current;
      const allowPtr = allowPtrRef.current;

      // 1. Hand Tracking (strictly Camera only unless allowPointerKeyboard is ON!)
      let rawX = allowPtr ? mouseRef.current.x : smoothX;
      let rawY = allowPtr ? mouseRef.current.y : smoothY;
      let grabbing = allowPtr ? mouseRef.current.down : false;
      let visible = allowPtr ? mouseRef.current.active : false;

      if (inp?.landmarks?.[0]?.[9]) {
        const lm = inp.landmarks[0];
        rawX = 1 - lm[9].x;
        rawY = lm[9].y;
        const pinch = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y);
        grabbing = inp.gestures?.[0] === GestureType.CLOSED_FIST || pinch < 0.075;
        visible = true;
      }

      smoothX += (rawX - smoothX) * 0.36;
      smoothY += (rawY - smoothY) * 0.36;

      // 2. PICK Stage: Hit-test slices or platter items directly against camera hand!
      if (stageRef.current === 'PICK' && visible && containerRef.current && platterCenterRef.current) {
        const cRect = containerRef.current.getBoundingClientRect();
        const pRect = platterCenterRef.current.getBoundingClientRect();
        const handPxX = cRect.left + smoothX * cRect.width;
        const handPxY = cRect.top + smoothY * cRect.height;

        const cx = pRect.left + pRect.width / 2;
        const cy = pRect.top + pRect.height / 2;
        const radius = Math.min(pRect.width, pRect.height) * 0.45;
        const dx = handPxX - cx;
        const dy = handPxY - cy;
        const dist = Math.hypot(dx, dy);

        let hit: number | null = null;
        if (themeConfig.dishType === 'round_cake') {
          if (dist > radius * 0.14 && dist < radius * 1.08) {
            let ang = Math.atan2(dy, dx) + Math.PI / 2;
            if (ang < 0) ang += Math.PI * 2;
            const idx = Math.floor((ang / (Math.PI * 2)) * totalPieces) % totalPieces;
            const piece = piecesRef.current[idx];
            if (piece && piece.eatenBy === null) hit = idx;
          }
        } else {
          // Platter items arranged on a circle
          let bestDist = radius * 0.42;
          for (let i = 0; i < totalPieces; i++) {
            const piece = piecesRef.current[i];
            if (!piece || piece.eatenBy !== null) continue;
            const a = (i / totalPieces) * Math.PI * 2 - Math.PI / 2;
            const ix = cx + Math.cos(a) * radius * 0.62;
            const iy = cy + Math.sin(a) * radius * 0.62;
            const d = Math.hypot(handPxX - ix, handPxY - iy);
            if (d < bestDist) {
              bestDist = d;
              hit = i;
            }
          }
        }

        if (hit !== null) {
          if (hovId !== hit) {
            hovId = hit;
            hovStart = now;
          }
          const pct = Math.min(100, ((now - hovStart) / 680) * 100);
          if (grabbing || pct >= 100) {
            hovId = null;
            selectPiece(hit);
          } else if (now - lastSync > 45) {
            setHoveredPieceId(hit);
            setHoverPct(pct);
          }
        } else {
          hovId = null;
          if (now - lastSync > 60) {
            setHoveredPieceId(null);
            setHoverPct(0);
          }
        }
      }

      // 3. ZOOM_EAT Stage: Live Camera Mouth Open -> Close Chewing!
      const mOpen = Boolean(inp?.mouthOpen);
      const mRatio = inp?.mouthRatio ?? (mOpen ? 0.65 : 0.05);
      if (stageRef.current === 'ZOOM_EAT') {
        if (prevMouthOpenRef.current && !mOpen) {
          triggerOneBite();
        }
        if (inp?.relic?.bootTap) {
          triggerOneBite();
        }
      }
      prevMouthOpenRef.current = mOpen;

      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
        setMouthOpen(mOpen);
        setMouthRatioUI(Math.min(1, Math.max(0, mRatio * 2.2)));
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef, totalPieces, themeConfig.dishType]);

  const treasureWinner =
    pieces.find((p) => p.hasTreasure && p.eatenBy !== null)?.eatenBy || activePlayers[0].name;

  const handleFinish = () => {
    const blessing = (isRu ? themeConfig.fortuneRu : themeConfig.fortuneEn).replace(
      '{player}',
      treasureWinner
    );
    const summary = isRu
      ? `Найдено: ${themeConfig.treasureNameRu}`
      : `Found: ${themeConfig.treasureNameEn}`;
    onComplete(undefined, blessing, [treasureWinner], summary);
  };

  const [cCrust, cBody, cLight] = themeConfig.cakeColors || ['#c2410c', '#f59e0b', '#fde68a'];
  const biteScale = Math.max(0.28, 1 - bitesDone * (0.68 / bitesGoal));
  const mouthGapPx = Math.round(6 + mouthRatioUI * 56);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : themeConfig.bgGradient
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
      {/* Top Instruction Pill */}
      {stage !== 'REVEAL' && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center space-y-1.5">
          <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
            <div className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
              {country.flag} {country.name} · {isRu ? themeConfig.dishNameRu : themeConfig.dishNameEn}
            </div>
            <div className="text-sm sm:text-base font-bold text-white mt-0.5">
              {stage === 'PICK' &&
                (isRu
                  ? `Ход игрока ${currentPlayer.name}: выберите свой ${themeConfig.pieceLabelRu} рукой (✊ кулак или удерживайте)!`
                  : `${currentPlayer.name}'s Turn: Grab your ${themeConfig.pieceLabelEn} with your hand (✊ fist or hover)!`)}
              {stage === 'ZOOM_EAT' &&
                (mouthOpen
                  ? isRu
                    ? `😮 Рот открыт — закройте рот, чтобы откусить! (${bitesDone}/${bitesGoal})`
                    : `😮 Mouth open — close your mouth to chew! (${bitesDone}/${bitesGoal})`
                  : isRu
                  ? `😋 ${currentPlayer.name}, открывайте и закрывайте рот перед камерой, чтобы съесть! (${bitesDone}/${bitesGoal})`
                  : `😋 ${currentPlayer.name}, open & close your mouth on camera to eat! (${bitesDone}/${bitesGoal})`)}
              {stage === 'NEXT_PLAYER' &&
                (isRu
                  ? `✨ ${currentPlayer.name} съел(а) свой кусочек! Готовится ${activePlayers[(turnIdx + 1) % activePlayers.length]?.name}...`
                  : `✨ ${currentPlayer.name} finished! Next up: ${activePlayers[(turnIdx + 1) % activePlayers.length]?.name}...`)}
            </div>
          </div>

          {soloMissBanner && stage === 'PICK' && (
            <div className="inline-block bg-slate-950/90 border border-sky-400/60 text-sky-200 rounded-full px-4 py-1 text-xs font-bold">
              {soloMissBanner}
            </div>
          )}
        </div>
      )}

      {/* STAGE 1: PICK A PIECE FROM THE CAKE / PLATTER */}
      {stage === 'PICK' && (
        <div className="relative flex flex-col items-center justify-center w-full h-full pt-14">
          <div
            ref={platterCenterRef}
            className="relative w-[min(74vw,430px)] h-[min(74vw,430px)] flex items-center justify-center"
          >
            {themeConfig.dishType === 'round_cake' ? (
              <svg viewBox="0 0 400 400" className="w-full h-full drop-shadow-[0_18px_40px_rgba(0,0,0,0.75)]">
                {/* Wooden serving board */}
                <circle cx="200" cy="200" r="192" fill="#451a03" stroke="#92400e" strokeWidth="6" />
                <circle cx="200" cy="200" r="176" fill="#291206" opacity="0.45" />

                {/* Sliced Cake Wedges */}
                {pieces.map((p, idx) => {
                  const sliceAngle = (Math.PI * 2) / totalPieces;
                  const startA = idx * sliceAngle - Math.PI / 2;
                  const endA = startA + sliceAngle;
                  const midA = (startA + endA) / 2;
                  const isEaten = p.eatenBy !== null;
                  const isHov = hoveredPieceId === p.id;
                  const offset = isHov ? 11 : 3;
                  const ox = Math.cos(midA) * offset;
                  const oy = Math.sin(midA) * offset;
                  const labelX = 200 + Math.cos(midA) * 108 + ox;
                  const labelY = 200 + Math.sin(midA) * 108 + oy;

                  if (isEaten) {
                    return (
                      <g key={p.id}>
                        <path
                          d={wedgePath(200, 200, 165, startA, endA)}
                          fill="rgba(15, 23, 42, 0.35)"
                          stroke="rgba(251, 191, 36, 0.2)"
                          strokeDasharray="5 5"
                          strokeWidth="1.5"
                        />
                        <text
                          x={200 + Math.cos(midA) * 105}
                          y={200 + Math.sin(midA) * 105}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill="rgba(226,232,240,0.75)"
                          fontSize="12"
                          fontWeight="700"
                        >
                          {p.eatenBy}
                        </text>
                      </g>
                    );
                  }

                  return (
                    <g
                      key={p.id}
                      transform={`translate(${ox}, ${oy})`}
                      onClick={() => allowPointerKeyboard && selectPiece(p.id)}
                      className={allowPointerKeyboard ? 'cursor-pointer' : ''}
                    >
                      {/* Outer Crust */}
                      <path
                        d={wedgePath(200, 200, 166, startA, endA)}
                        fill={cCrust}
                        stroke="#7c2d12"
                        strokeWidth="2.5"
                      />
                      {/* Golden Cake Top */}
                      <path
                        d={wedgePath(200, 200, 152, startA, endA)}
                        fill={isHov ? cLight : cBody}
                        stroke={isHov ? '#ffffff' : '#fef3c7'}
                        strokeWidth={isHov ? '4' : '2'}
                      />
                      {/* Almond / sugar accent dot */}
                      <circle
                        cx={200 + Math.cos(midA) * 134}
                        cy={200 + Math.sin(midA) * 134}
                        r="5.5"
                        fill="#fffbeb"
                        opacity="0.85"
                      />
                      <text
                        x={labelX - ox}
                        y={labelY - oy}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="#451a03"
                        fontSize="18"
                        fontWeight="900"
                      >
                        #{p.id + 1}
                      </text>
                    </g>
                  );
                })}

                {/* Sugar-stenciled Year Center Medallion */}
                <circle cx="200" cy="200" r="36" fill="#fffbeb" stroke="#d97706" strokeWidth="3.5" />
                <text
                  x="200"
                  y="202"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#92400e"
                  fontSize="20"
                  fontWeight="900"
                  fontFamily="serif"
                >
                  2027
                </text>
              </svg>
            ) : (
              /* Platter Items Layout (Berliner, Dumplings, Bowls, Plates) */
              <div
                className="relative w-full h-full rounded-full border-4 border-amber-500/70 shadow-[0_18px_45px_rgba(0,0,0,0.75)] flex items-center justify-center"
                style={{ background: themeConfig.platterBg }}
              >
                {pieces.map((p, idx) => {
                  const a = (idx / totalPieces) * Math.PI * 2 - Math.PI / 2;
                  const px = 50 + Math.cos(a) * 32;
                  const py = 50 + Math.sin(a) * 32;
                  const isEaten = p.eatenBy !== null;
                  const isHov = hoveredPieceId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => allowPointerKeyboard && !isEaten && selectPiece(p.id)}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-20 h-20 sm:w-24 sm:h-24 rounded-full flex flex-col items-center justify-center transition-all border-2 ${
                        isEaten
                          ? 'bg-slate-950/40 border-slate-700/50 opacity-55'
                          : isHov
                          ? 'bg-amber-400/35 border-amber-300 scale-115 shadow-[0_0_24px_rgba(251,191,36,0.9)]'
                          : 'bg-slate-900/80 border-amber-400/50 shadow-xl'
                      }`}
                      style={{ left: `${px}%`, top: `${py}%` }}
                    >
                      {isEaten ? (
                        <span className="text-[11px] font-bold text-slate-300 px-1 truncate max-w-full">
                          ✓ {p.eatenBy}
                        </span>
                      ) : (
                        <>
                          <span className="text-4xl sm:text-5xl leading-none">{themeConfig.pieceEmoji}</span>
                          <span className="text-[10px] font-mono font-bold text-amber-200 mt-0.5">
                            #{p.id + 1}
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Hover Progress Ring */}
            {hoveredPieceId !== null && hoverPct > 0 && (
              <div className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 w-48 h-2.5 rounded-full bg-slate-900 border border-amber-400/60 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-75"
                  style={{ width: `${hoverPct}%` }}
                />
              </div>
            )}
          </div>

          {/* Turn Progress Dots */}
          {!isSolo && (
            <div className="mt-8 flex flex-wrap justify-center gap-2 px-4">
              {activePlayers.map((pl, idx) => (
                <div
                  key={pl.id}
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    idx < turnIdx
                      ? 'bg-emerald-950/80 border-emerald-400 text-emerald-200'
                      : idx === turnIdx
                      ? 'bg-amber-400 text-slate-950 border-amber-200 shadow'
                      : 'bg-slate-900/80 border-slate-700 text-slate-400'
                  }`}
                >
                  {idx < turnIdx ? '✓ ' : ''}
                  {pl.name}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* STAGE 2: ZOOMED-IN PIECE + LIVE CAMERA MOUTH TO EAT */}
      {stage === 'ZOOM_EAT' && (
        <div className="relative flex flex-col items-center justify-center w-full h-full pt-14 px-4 animate-fade-in-up">
          <div className="relative w-full max-w-2xl bg-slate-950/82 backdrop-blur-md border-2 border-amber-400/60 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col items-center gap-6">
            {/* Live Camera Mouth Visualizer (Synced 1:1 to player's real webcam mouth!) */}
            <div className="flex flex-col items-center gap-2">
              <div className="text-xs font-mono uppercase tracking-widest text-sky-300">
                {isRu ? 'Датчик рта камеры · Открывайте и закрывайте рот' : 'Live Camera Mouth · Open & Close to Chew'}
              </div>
              <div className="relative w-52 h-28 flex items-center justify-center">
                {/* Outer Warm Glow */}
                <div
                  className={`absolute inset-2 rounded-full blur-xl transition-opacity ${
                    mouthOpen ? 'bg-rose-500/45 opacity-100' : 'bg-amber-400/20 opacity-60'
                  }`}
                />
                {/* Expressive Animated Lips */}
                <svg viewBox="0 0 220 120" className="relative z-10 w-full h-full drop-shadow-xl">
                  {/* Mouth Interior Cavity */}
                  <ellipse
                    cx="110"
                    cy="60"
                    rx="72"
                    ry={Math.max(4, mouthGapPx * 0.62)}
                    fill="#450a0a"
                  />
                  {/* Upper Teeth */}
                  {mouthGapPx > 14 && (
                    <rect
                      x="58"
                      y={60 - mouthGapPx * 0.52}
                      width="104"
                      height="11"
                      rx="4"
                      fill="#ffffff"
                    />
                  )}
                  {/* Tongue */}
                  {mouthGapPx > 20 && (
                    <ellipse
                      cx="110"
                      cy={60 + mouthGapPx * 0.34}
                      rx="42"
                      ry="12"
                      fill="#fb7185"
                    />
                  )}
                  {/* Upper Lip */}
                  <path
                    d={`M 32 60 Q 76 ${38 - mouthGapPx * 0.45} 110 ${48 - mouthGapPx * 0.35} Q 144 ${38 - mouthGapPx * 0.45} 188 60`}
                    fill="none"
                    stroke="#f43f5e"
                    strokeWidth="10"
                    strokeLinecap="round"
                  />
                  {/* Lower Lip */}
                  <path
                    d={`M 32 60 Q 110 ${78 + mouthGapPx * 0.65} 188 60`}
                    fill="none"
                    stroke="#e11d48"
                    strokeWidth="11"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div
                className={`px-4 py-1 rounded-full text-xs font-black tracking-wide ${
                  mouthOpen
                    ? 'bg-emerald-500 text-slate-950 animate-pulse'
                    : 'bg-amber-500/20 border border-amber-400/60 text-amber-200'
                }`}
              >
                {mouthOpen
                  ? isRu
                    ? '😮 ОТКРЫТ! ТЕПЕРЬ ЗАКРОЙТЕ РОТ!'
                    : '😮 WIDE OPEN! NOW CLOSE TO BITE!'
                  : isRu
                  ? 'ОТКРОЙТЕ РОТ ШИРЕ 😮'
                  : 'OPEN MOUTH WIDE 😮'}
              </div>
            </div>

            {/* Zoomed-In Selected Slice / Dish Item (shrinks with each bite!) */}
            <div className="relative h-44 flex items-center justify-center">
              <div
                className="transition-transform duration-300 flex flex-col items-center justify-center"
                style={{ transform: `scale(${biteScale})` }}
              >
                {themeConfig.dishType === 'round_cake' ? (
                  <svg viewBox="0 0 220 180" className="w-56 h-44 drop-shadow-[0_14px_26px_rgba(0,0,0,0.65)]">
                    {/* Thick 3D Zoomed Cake Wedge */}
                    <path d="M 28 118 L 195 45 L 195 95 L 28 158 Z" fill={cCrust} />
                    <path d="M 25 112 L 190 36 A 160 120 0 0 1 195 106 Z" fill={cBody} stroke="#fef3c7" strokeWidth="4" />
                    <path d="M 28 118 L 192 98 L 192 126 L 28 152 Z" fill="#fef08a" opacity="0.92" />
                    <circle cx="145" cy="70" r="8" fill="#fffbeb" />
                    <circle cx="110" cy="92" r="6" fill="#fffbeb" opacity="0.8" />
                  </svg>
                ) : (
                  <div className="text-[112px] leading-none drop-shadow-[0_14px_26px_rgba(0,0,0,0.65)]">
                    {themeConfig.pieceEmoji}
                  </div>
                )}
              </div>

              {/* Flying Crumbs */}
              {crumbs.map((c) => (
                <span
                  key={c.id}
                  className="pointer-events-none absolute w-2.5 h-2.5 rounded-full bg-amber-300 animate-ping"
                  style={{ left: `${c.x}%`, top: `${c.y}%` }}
                />
              ))}
            </div>

            {/* Bite Progress Bar */}
            <div className="w-full max-w-sm space-y-1.5">
              <div className="flex justify-between text-xs font-mono text-amber-200">
                <span>
                  {isRu ? 'Кусочек' : 'Piece'} #{(selectedPieceId ?? 0) + 1}
                </span>
                <span>
                  {bitesDone} / {bitesGoal} {isRu ? 'укусов' : 'bites'}
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-900 border border-slate-700 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-200"
                  style={{ width: `${(bitesDone / bitesGoal) * 100}%` }}
                />
              </div>
            </div>

            {/* Optional Button ONLY if Mouse/Touchpad/Keyboard is enabled in Settings */}
            {allowPointerKeyboard && (
              <button
                type="button"
                onClick={triggerOneBite}
                className="px-5 py-2 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg"
              >
                {isRu ? 'Откусить (Пробел)' : 'Take a Bite (Space)'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* STAGE 2.5: BRIEF HANDOFF BETWEEN PLAYERS */}
      {stage === 'NEXT_PLAYER' && (
        <div className="text-center space-y-3 p-6 animate-fade-in-up">
          <div className="text-7xl">😋✨</div>
          <h3 className="text-3xl sm:text-4xl font-christmas gold-text">
            {isRu
              ? `${currentPlayer.name} съел(а) свой кусочек!`
              : `${currentPlayer.name} finished their piece!`}
          </h3>
          <p className="text-base text-sky-200">
            {isRu
              ? `Следующий игрок: ${activePlayers[(turnIdx + 1) % activePlayers.length]?.name} (нажмите «Пауза» сверху, если нужно поменяться местами)`
              : `Next up: ${activePlayers[(turnIdx + 1) % activePlayers.length]?.name} (click Pause at top if you need time to swap)`}
          </p>
        </div>
      )}

      {/* STAGE 3: GRAND COIN / TREASURE REVEAL (AFTER EVERYONE HAS EATEN!) */}
      {stage === 'REVEAL' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-lg w-full bg-gradient-to-b from-slate-900 to-amber-950/90 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-5">
            <div className="text-7xl animate-bounce">{themeConfig.treasureEmoji}</div>
            <div className="text-xs font-mono uppercase tracking-widest text-amber-300">
              {country.flag} {country.name} · {isRu ? 'Сюрприз найден!' : 'Secret Revealed!'}
            </div>
            <h3 className="text-3xl sm:text-4xl font-christmas gold-text">
              {isRu
                ? `${treasureWinner} нашёл(шла): ${themeConfig.treasureNameRu}!`
                : `${treasureWinner} found the ${themeConfig.treasureNameEn}!`}
            </h3>

            {/* Show every player's slice in a clean non-competitive summary */}
            <div className="flex flex-wrap justify-center gap-2">
              {pieces
                .filter((p) => p.eatenBy !== null)
                .map((p) => (
                  <div
                    key={p.id}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                      p.hasTreasure
                        ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-lg scale-105'
                        : 'bg-slate-900/90 text-slate-300 border-slate-700'
                    }`}
                  >
                    {p.hasTreasure ? `${themeConfig.treasureEmoji} ` : ''}
                    {p.eatenBy} (#{p.id + 1})
                  </div>
                ))}
            </div>

            <p className="text-sm sm:text-base text-amber-100 leading-relaxed">
              {(isRu ? themeConfig.fortuneRu : themeConfig.fortuneEn).replace(
                '{player}',
                treasureWinner
              )}
            </p>

            <Button onClick={handleFinish} className="w-full text-lg py-3.5">
              {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
            </Button>
          </div>
        </div>
      )}

      {/* Live Camera Hand Cursor (during PICK stage only) */}
      {stage === 'PICK' && cursorUI.visible && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-2xl shadow-lg ${
              cursorUI.grabbing
                ? 'bg-amber-400/45 border-amber-300 scale-90'
                : 'bg-sky-400/25 border-white'
            }`}
          >
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}
    </div>
  );
};

export default ZoomToEatEngine;
