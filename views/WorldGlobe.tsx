import React, { useEffect, useRef, useState } from 'react';
import { CountryTradition, PlayMode, PlayerProfile, PlayerResult } from '../types';
import { COUNTRIES } from '../data/countries';
import { WORLD_LAND_POLYGONS, LatLng } from '../data/worldLandPolygons';
import {
  Globe2,
  Trophy,
  Users,
  RotateCcw,
  Lock,
  CheckCircle2,
  RefreshCw,
  Compass,
  ZoomIn,
  ZoomOut,
  Pause,
  Play,
  Sparkles,
  Calendar,
  X,
  List,
  ChevronRight,
} from 'lucide-react';
import Button from '../components/Button';

interface WorldGlobeProps {
  playMode: PlayMode;
  allowReplay: boolean;
  completedCountryIds: string[];
  players: PlayerProfile[];
  onChangeMode: (mode: PlayMode) => void;
  onToggleAllowReplay: () => void;
  onOpenLeaderboard: () => void;
  onResetGame: () => void;
  onCompleteCountryDemo: (
    country: CountryTradition,
    results?: PlayerResult[],
    blessingText?: string
  ) => void;
}

const DEG2RAD = Math.PI / 180;

// Subdivide land polygon edges once so continents hug the curved 3D horizon cleanly
const SUBDIVIDED_LAND: LatLng[][] = WORLD_LAND_POLYGONS.map((poly) => {
  const out: LatLng[] = [];
  for (let i = 0; i < poly.length; i++) {
    const [lat1, lng1] = poly[i];
    const [lat2, lng2] = poly[(i + 1) % poly.length];
    const dist = Math.hypot(lat2 - lat1, lng2 - lng1);
    const steps = Math.max(1, Math.ceil(dist / 3.5));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push([lat1 + (lat2 - lat1) * t, lng1 + (lng2 - lng1) * t]);
    }
  }
  return out;
});

interface ProjectedPin {
  country: CountryTradition;
  x: number;
  y: number;
  z: number;
  visible: boolean;
}

const projectPoint = (
  lat: number,
  lng: number,
  rotLng: number,
  rotLat: number,
  cx: number,
  cy: number,
  radius: number
) => {
  const latRad = lat * DEG2RAD;
  const dLng = (lng - rotLng) * DEG2RAD;
  const tilt = rotLat * DEG2RAD;

  const cosLat = Math.cos(latRad);
  const x1 = cosLat * Math.sin(dLng);
  const y1 = Math.sin(latRad);
  const z1 = cosLat * Math.cos(dLng);

  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);

  const x = x1;
  const y = y1 * cosTilt - z1 * sinTilt;
  const z = y1 * sinTilt + z1 * cosTilt;

  return {
    x: cx + x * radius,
    y: cy - y * radius,
    nx: x,
    ny: y,
    z,
  };
};

// Pre-generate deterministic stars so the night sky never flickers on re-render
const STARS = Array.from({ length: 160 }, (_, i) => ({
  x: ((i * 73.137) % 100) / 100,
  y: ((i * 41.923) % 100) / 100,
  r: 0.6 + ((i * 19) % 10) * 0.14,
  phase: (i * 1.7) % (Math.PI * 2),
}));

const WorldGlobe: React.FC<WorldGlobeProps> = ({
  playMode,
  allowReplay,
  completedCountryIds,
  players,
  onChangeMode,
  onToggleAllowReplay,
  onOpenLeaderboard,
  onResetGame,
  onCompleteCountryDemo,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Globe camera orientation (degrees): start facing Europe / Greece
  const rotLngRef = useRef<number>(18);
  const rotLatRef = useRef<number>(22);
  const velLngRef = useRef<number>(0);
  const velLatRef = useRef<number>(0);
  const targetRotRef = useRef<{ lng: number; lat: number } | null>(null);
  const zoomRef = useRef<number>(1);
  const autoSpinRef = useRef<boolean>(true);

  // Pointer drag state
  const isDraggingRef = useRef<boolean>(false);
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragDistanceRef = useRef<number>(0);

  // Projected pin cache for hit-testing & hover
  const projectedPinsRef = useRef<ProjectedPin[]>([]);
  const hoveredIdRef = useRef<string | null>(null);

  const [autoSpin, setAutoSpin] = useState(true);
  const [hoveredCountry, setHoveredCountry] = useState<CountryTradition | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<CountryTradition | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [regionFilter, setRegionFilter] = useState<string>('All');
  const [blessingBanner, setBlessingBanner] = useState<string | null>(null);

  // Keep refs synced with props for the 60 FPS canvas loop
  const completedRef = useRef<string[]>(completedCountryIds);
  const allowReplayRef = useRef<boolean>(allowReplay);
  useEffect(() => {
    completedRef.current = completedCountryIds;
  }, [completedCountryIds]);
  useEffect(() => {
    allowReplayRef.current = allowReplay;
  }, [allowReplay]);

  const flyToCountry = (country: CountryTradition, openCard = true) => {
    autoSpinRef.current = false;
    setAutoSpin(false);
    velLngRef.current = 0;
    velLatRef.current = 0;
    targetRotRef.current = {
      lng: country.lng,
      lat: Math.max(-60, Math.min(60, country.lat)),
    };
    if (openCard) {
      setSelectedCountry(country);
    }
  };

  const resetGlobeView = () => {
    zoomRef.current = 1;
    targetRotRef.current = { lng: 18, lat: 22 };
    autoSpinRef.current = true;
    setAutoSpin(true);
  };

  // Main 60 FPS Canvas Rendering Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const render = (time: number) => {
      const dpr = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth;
      const cssH = canvas.clientHeight;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Update orientation: fly-to OR inertia OR gentle auto-spin
      if (targetRotRef.current) {
        const diffLng = ((targetRotRef.current.lng - rotLngRef.current + 540) % 360) - 180;
        const diffLat = targetRotRef.current.lat - rotLatRef.current;
        rotLngRef.current += diffLng * 0.11;
        rotLatRef.current += diffLat * 0.11;
        if (Math.abs(diffLng) < 0.25 && Math.abs(diffLat) < 0.25) {
          rotLngRef.current = targetRotRef.current.lng;
          rotLatRef.current = targetRotRef.current.lat;
          targetRotRef.current = null;
        }
      } else if (!isDraggingRef.current) {
        if (Math.abs(velLngRef.current) > 0.01 || Math.abs(velLatRef.current) > 0.01) {
          rotLngRef.current += velLngRef.current;
          rotLatRef.current = Math.max(-68, Math.min(68, rotLatRef.current + velLatRef.current));
          velLngRef.current *= 0.92;
          velLatRef.current *= 0.92;
        } else if (autoSpinRef.current) {
          rotLngRef.current = (rotLngRef.current + 0.12) % 360;
        }
      }

      const cx = cssW / 2;
      const cy = cssH / 2 + 12;
      const baseRadius = Math.min(cssW * 0.42, cssH * 0.39);
      const radius = Math.max(120, baseRadius * zoomRef.current);

      // 1. Deep Midnight Space Background
      const bgGrad = ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, Math.max(cssW, cssH) * 0.85);
      bgGrad.addColorStop(0, '#0f1e3d');
      bgGrad.addColorStop(0.55, '#070e20');
      bgGrad.addColorStop(1, '#020612');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cssW, cssH);

      // Twinkling Starfield
      const tSec = time * 0.001;
      for (const s of STARS) {
        const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(tSec * 1.4 + s.phase));
        ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * cssW, s.y * cssH, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Outer Atmospheric Halo
      const haloGrad = ctx.createRadialGradient(cx, cy, radius * 0.92, cx, cy, radius * 1.24);
      haloGrad.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
      haloGrad.addColorStop(0.45, 'rgba(251, 191, 36, 0.08)');
      haloGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.24, 0, Math.PI * 2);
      ctx.fill();

      // 3. Ocean Sphere Body
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();

      const oceanGrad = ctx.createRadialGradient(
        cx - radius * 0.32,
        cy - radius * 0.32,
        radius * 0.08,
        cx,
        cy,
        radius * 1.05
      );
      oceanGrad.addColorStop(0, '#1e4b85');
      oceanGrad.addColorStop(0.55, '#0f2b56');
      oceanGrad.addColorStop(1, '#06132b');
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

      // 4. Subtle Graticule (Latitude & Longitude Lines)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;

      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let drawing = false;
        for (let lng = -180; lng <= 180; lng += 6) {
          const p = projectPoint(lat, lng, rotLngRef.current, rotLatRef.current, cx, cy, radius);
          if (p.z > 0) {
            if (!drawing) {
              ctx.moveTo(p.x, p.y);
              drawing = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            drawing = false;
          }
        }
        ctx.stroke();
      }

      for (let lng = -180; lng < 180; lng += 30) {
        ctx.beginPath();
        let drawing = false;
        for (let lat = -84; lat <= 84; lat += 6) {
          const p = projectPoint(lat, lng, rotLngRef.current, rotLatRef.current, cx, cy, radius);
          if (p.z > 0) {
            if (!drawing) {
              ctx.moveTo(p.x, p.y);
              drawing = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            drawing = false;
          }
        }
        ctx.stroke();
      }

      // 5. Continents & Major Islands
      ctx.fillStyle = '#1b5a4e';
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.42)';
      ctx.lineWidth = 1.25;

      for (const poly of SUBDIVIDED_LAND) {
        let hasVisible = false;
        const pts: { x: number; y: number }[] = [];

        for (let i = 0; i < poly.length; i++) {
          const [lat, lng] = poly[i];
          const p = projectPoint(lat, lng, rotLngRef.current, rotLatRef.current, cx, cy, radius);
          if (p.z >= 0) {
            hasVisible = true;
            pts.push({ x: p.x, y: p.y });
          } else {
            // Project back-hemisphere vertices smoothly onto the sphere's horizon edge
            const len = Math.hypot(p.nx, p.ny) || 1;
            pts.push({
              x: cx + (p.nx / len) * radius * 1.01,
              y: cy - (p.ny / len) * radius * 1.01,
            });
          }
        }

        if (!hasVisible || pts.length < 3) continue;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Subtle inner specular highlight + edge vignette for 3D depth
      const shadeGrad = ctx.createRadialGradient(
        cx - radius * 0.25,
        cy - radius * 0.25,
        radius * 0.5,
        cx,
        cy,
        radius
      );
      shadeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.03)');
      shadeGrad.addColorStop(0.75, 'rgba(2, 6, 23, 0.08)');
      shadeGrad.addColorStop(1, 'rgba(2, 6, 23, 0.58)');
      ctx.fillStyle = shadeGrad;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

      ctx.restore(); // end sphere clip

      // Crisp Globe Rim
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // 6. Project & Draw Marked Country Pins
      const pins: ProjectedPin[] = COUNTRIES.map((country) => {
        const p = projectPoint(
          country.lat,
          country.lng,
          rotLngRef.current,
          rotLatRef.current,
          cx,
          cy,
          radius
        );
        return {
          country,
          x: p.x,
          y: p.y,
          z: p.z,
          visible: p.z > 0.08,
        };
      }).sort((a, b) => a.z - b.z); // draw far pins first, closest pins on top

      projectedPinsRef.current = pins;

      const completedSet = new Set(completedRef.current);
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 3.4);

      for (const pin of pins) {
        if (!pin.visible) continue;
        const isCompleted = completedSet.has(pin.country.id);
        const isLocked = isCompleted && !allowReplayRef.current;
        const isHovered = hoveredIdRef.current === pin.country.id;
        const edgeFade = Math.min(1, (pin.z - 0.08) / 0.25);

        ctx.save();
        ctx.globalAlpha = edgeFade;

        // Pulsing ring for selectable countries
        if (!isLocked) {
          const ringR = (isHovered ? 18 : 11) + pulse * 6;
          ctx.strokeStyle = isCompleted
            ? 'rgba(52, 211, 153, 0.55)'
            : 'rgba(251, 191, 36, 0.65)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pin.x, pin.y, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Main Pin Dot
        const dotR = isHovered ? 11 : 8;
        ctx.fillStyle = isCompleted
          ? isLocked
            ? '#334155'
            : '#10b981'
          : '#f59e0b';
        ctx.strokeStyle = isHovered ? '#ffffff' : '#fef3c7';
        ctx.lineWidth = isHovered ? 3 : 2;
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, dotR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner check or star mark
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${isHovered ? 11 : 9}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isCompleted ? '✓' : '★', pin.x, pin.y + 0.5);

        // Label Pill (flag + country name)
        const label = `${pin.country.flag} ${pin.country.name}`;
        ctx.font = `${isHovered ? 'bold 13px' : '600 11px'} system-ui, -apple-system, sans-serif`;
        const textW = ctx.measureText(label).width;
        const pillW = textW + 14;
        const pillH = isHovered ? 24 : 20;
        const pillX = pin.x - pillW / 2;
        const pillY = pin.y - dotR - pillH - 6;

        ctx.fillStyle = isHovered
          ? 'rgba(15, 23, 42, 0.94)'
          : 'rgba(15, 23, 42, 0.76)';
        ctx.strokeStyle = isCompleted
          ? 'rgba(52, 211, 153, 0.65)'
          : isHovered
          ? '#fbbf24'
          : 'rgba(251, 191, 36, 0.4)';
        ctx.lineWidth = 1.2;

        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isLocked ? '#94a3b8' : '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, pin.x, pillY + pillH / 2 + 0.5);

        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const findPinAt = (clientX: number, clientY: number): CountryTradition | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;

    // Search front-most pins first
    let best: CountryTradition | null = null;
    let bestDist = 28;
    for (let i = projectedPinsRef.current.length - 1; i >= 0; i--) {
      const pin = projectedPinsRef.current[i];
      if (!pin.visible) continue;
      // Allow clicking either the glowing dot or the label pill right above it
      const distDot = Math.hypot(px - pin.x, py - pin.y);
      const distLabel = Math.hypot(px - pin.x, py - (pin.y - 22));
      const d = Math.min(distDot, distLabel);
      if (d < bestDist) {
        bestDist = d;
        best = pin.country;
      }
    }
    return best;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    targetRotRef.current = null;
    velLngRef.current = 0;
    velLatRef.current = 0;
    dragDistanceRef.current = 0;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDraggingRef.current) {
      const dx = e.clientX - lastPointerRef.current.x;
      const dy = e.clientY - lastPointerRef.current.y;
      dragDistanceRef.current += Math.hypot(dx, dy);
      lastPointerRef.current = { x: e.clientX, y: e.clientY };

      const sensitivity = 0.34 / zoomRef.current;
      const dLng = -dx * sensitivity;
      const dLat = dy * sensitivity;

      rotLngRef.current += dLng;
      rotLatRef.current = Math.max(-68, Math.min(68, rotLatRef.current + dLat));
      velLngRef.current = dLng * 0.85;
      velLatRef.current = dLat * 0.85;
      return;
    }

    const hit = findPinAt(e.clientX, e.clientY);
    const nextId = hit?.id || null;
    if (hoveredIdRef.current !== nextId) {
      hoveredIdRef.current = nextId;
      setHoveredCountry(hit);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;

    if (dragDistanceRef.current < 8) {
      const hit = findPinAt(e.clientX, e.clientY);
      if (hit) {
        flyToCountry(hit, true);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    zoomRef.current = Math.max(0.75, Math.min(1.8, zoomRef.current + delta));
  };

  const handlePreviewComplete = (country: CountryTradition) => {
    const activePlayers =
      players.length > 0
        ? players
        : [{ id: 0, name: 'Traveler 1', totalScore: 0, locationScores: {} }];
    const luckyPlayer = activePlayers[Math.floor(Math.random() * activePlayers.length)];

    if (playMode === 'competitive') {
      const demoResults: PlayerResult[] = activePlayers.map((p) => ({
        id: p.id,
        name: p.name,
        score:
          40 +
          Math.floor(Math.random() * 50) +
          (p.id === luckyPlayer.id ? 100 : 0),
      }));
      onCompleteCountryDemo(country, demoResults);
      setSelectedCountry(null);
    } else {
      const blessing = country.blessingTemplate.replace('{player}', luckyPlayer.name);
      onCompleteCountryDemo(country, undefined, blessing);
      setSelectedCountry(null);
      setBlessingBanner(blessing);
    }
  };

  const regions = ['All', 'Europe', 'Asia', 'Americas', 'Africa', 'Oceania'];
  const filteredCountries =
    regionFilter === 'All'
      ? COUNTRIES
      : COUNTRIES.filter((c) => c.region === regionFilter);

  const selectedIsCompleted = selectedCountry
    ? completedCountryIds.includes(selectedCountry.id)
    : false;
  const selectedIsLocked = selectedIsCompleted && !allowReplay;

  return (
    <div className="relative w-full h-screen bg-[#020612] overflow-hidden select-none">
      {/* Interactive 3D Globe Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className={`w-full h-full touch-none ${
          hoveredCountry ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {/* Top HUD Header */}
      <div className="absolute top-0 left-0 right-0 z-20 p-3 md:p-4 flex flex-wrap justify-between items-center gap-2 pointer-events-none">
        {/* Title + Progress */}
        <div className="pointer-events-auto flex items-center gap-3 bg-slate-950/80 backdrop-blur-md px-4 py-2 rounded-2xl border border-sky-500/30 shadow-xl">
          <Globe2 className="text-amber-400 shrink-0" size={26} />
          <div>
            <h1 className="text-lg md:text-2xl font-christmas gold-text leading-none">
              New Year Around the World
            </h1>
            <p className="text-[11px] text-slate-400 font-mono mt-0.5">
              {completedCountryIds.length} / {COUNTRIES.length} Countries Celebrated
            </p>
          </div>
        </div>

        {/* Mode Switcher + Replay Toggle + Actions */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {/* Play Mode Toggle */}
          <div className="flex items-center bg-slate-950/85 backdrop-blur-md p-1 rounded-full border border-slate-700 shadow-lg text-xs">
            <button
              onClick={() => onChangeMode('competitive')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold transition-all ${
                playMode === 'competitive'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
              title="Competitive Mode: Leaderboard, timers, speed points & prizes"
            >
              <Trophy size={13} />
              <span>Competitive</span>
            </button>
            <button
              onClick={() => onChangeMode('collaborative')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold transition-all ${
                playMode === 'collaborative'
                  ? 'bg-emerald-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
              title="Collaborative Mode: No leaderboard, no points — just fun & traditions"
            >
              <Users size={13} />
              <span>Collaborative</span>
            </button>
          </div>

          {/* Allow Replay Completed Toggle */}
          <button
            onClick={onToggleAllowReplay}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-full border backdrop-blur-md text-xs font-bold transition-all shadow-lg ${
              allowReplay
                ? 'bg-cyan-950/90 border-cyan-400/70 text-cyan-200'
                : 'bg-slate-950/85 border-slate-700 text-slate-300 hover:border-slate-500'
            }`}
            title={
              allowReplay
                ? 'Replay ON: Completed countries can be opened again anytime'
                : 'Replay OFF: Completed countries are marked done & locked'
            }
          >
            {allowReplay ? <RefreshCw size={13} className="text-cyan-400" /> : <Lock size={13} className="text-amber-400" />}
            <span>Replay: {allowReplay ? 'ON' : 'OFF'}</span>
          </button>

          {/* Leaderboard — ONLY in Competitive Mode */}
          {playMode === 'competitive' && (
            <button
              onClick={onOpenLeaderboard}
              className="flex items-center gap-1.5 bg-amber-600/90 hover:bg-amber-500 text-white px-3.5 py-2 rounded-full border border-amber-400/80 shadow-lg text-xs font-bold transition-all"
            >
              <Trophy size={14} />
              <span>Leaderboard</span>
            </button>
          )}

          {/* Passport Drawer Toggle */}
          <button
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="flex items-center gap-1.5 bg-slate-900/90 hover:bg-slate-800 text-slate-100 px-3.5 py-2 rounded-full border border-slate-700 shadow-lg text-xs font-bold transition-all"
          >
            <List size={14} className="text-sky-400" />
            <span>Countries</span>
          </button>

          {/* Reset Game */}
          <button
            onClick={onResetGame}
            className="flex items-center gap-1 bg-slate-900/90 hover:bg-rose-950 text-slate-300 hover:text-rose-200 px-3 py-2 rounded-full border border-slate-700 hover:border-rose-500/60 shadow-lg text-xs font-bold transition-all"
            title="Start a New Journey"
          >
            <RotateCcw size={13} />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>

      {/* Hover Tooltip Pill */}
      {hoveredCountry && !selectedCountry && (
        <div className="pointer-events-none absolute bottom-20 left-1/2 -translate-x-1/2 z-20 bg-slate-950/90 backdrop-blur-md border border-amber-400/50 rounded-2xl px-4 py-2.5 shadow-2xl flex items-center gap-3 animate-fade-in-up">
          <span className="text-3xl">{hoveredCountry.flag}</span>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-white text-sm">{hoveredCountry.name}</span>
              <span className="text-[11px] text-amber-300 font-mono">
                {hoveredCountry.celebrationDate}
              </span>
            </div>
            <p className="text-xs text-slate-300">{hoveredCountry.traditionTitle}</p>
          </div>
          {completedCountryIds.includes(hoveredCountry.id) && (
            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 ml-1">
              <CheckCircle2 size={14} /> Done
            </span>
          )}
        </div>
      )}

      {/* Bottom Controls Bar */}
      <div className="absolute bottom-4 left-4 right-4 z-20 flex flex-wrap justify-between items-center gap-2 pointer-events-none">
        <div className="pointer-events-auto bg-slate-950/75 backdrop-blur-md border border-slate-800 rounded-full px-4 py-1.5 text-xs text-slate-300 flex items-center gap-2">
          <Compass size={14} className="text-sky-400" />
          <span>Swipe or drag the globe to spin · Scroll to zoom · Click any glowing pin</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 bg-slate-950/80 backdrop-blur-md border border-slate-700 rounded-full p-1 shadow-xl">
          <button
            onClick={() => {
              const next = !autoSpin;
              setAutoSpin(next);
              autoSpinRef.current = next;
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-colors ${
              autoSpin ? 'bg-sky-600 text-white' : 'text-slate-300 hover:bg-slate-800'
            }`}
            title="Toggle Auto-Spin"
          >
            {autoSpin ? <Pause size={12} /> : <Play size={12} />}
            <span>Spin</span>
          </button>
          <button
            onClick={() => {
              zoomRef.current = Math.min(1.8, zoomRef.current + 0.18);
            }}
            className="p-1.5 rounded-full text-slate-200 hover:bg-slate-800"
            title="Zoom In"
          >
            <ZoomIn size={15} />
          </button>
          <button
            onClick={() => {
              zoomRef.current = Math.max(0.75, zoomRef.current - 0.18);
            }}
            className="p-1.5 rounded-full text-slate-200 hover:bg-slate-800"
            title="Zoom Out"
          >
            <ZoomOut size={15} />
          </button>
          <button
            onClick={resetGlobeView}
            className="px-2.5 py-1 rounded-full text-xs text-slate-300 hover:text-white hover:bg-slate-800"
            title="Reset Globe Camera"
          >
            Center
          </button>
        </div>
      </div>

      {/* Collapsible Country Passport Drawer (Quick-Jump List) */}
      {drawerOpen && (
        <div className="absolute top-20 right-4 bottom-20 w-80 max-w-[90vw] z-30 bg-slate-950/92 backdrop-blur-lg border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-fade-in-up">
          <div className="p-3.5 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe2 size={18} className="text-amber-400" />
              <h2 className="font-bold text-white text-sm">World Passport</h2>
            </div>
            <button
              onClick={() => setDrawerOpen(false)}
              className="text-slate-400 hover:text-white p-1"
            >
              <X size={18} />
            </button>
          </div>

          {/* Region Filter Pills */}
          <div className="p-2.5 flex flex-wrap gap-1 border-b border-slate-800 bg-slate-900/60">
            {regions.map((r) => (
              <button
                key={r}
                onClick={() => setRegionFilter(r)}
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold transition-colors ${
                  regionFilter === r
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          {/* Country Rows */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {filteredCountries.map((c) => {
              const isDone = completedCountryIds.includes(c.id);
              const isLocked = isDone && !allowReplay;
              return (
                <button
                  key={c.id}
                  onClick={() => flyToCountry(c, true)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center gap-3 ${
                    isLocked
                      ? 'bg-slate-900/50 border-slate-800 text-slate-400 hover:border-slate-700'
                      : isDone
                      ? 'bg-emerald-950/30 border-emerald-500/40 hover:border-emerald-400 text-white'
                      : 'bg-slate-900/80 border-slate-800 hover:border-amber-400/70 text-white'
                  }`}
                >
                  <span className="text-2xl">{c.flag}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm truncate">{c.name}</span>
                      {isDone && (
                        <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                      )}
                      {isLocked && <Lock size={12} className="text-slate-500 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">{c.traditionTitle}</p>
                  </div>
                  <ChevronRight size={16} className="text-slate-500 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Country Tradition Detail Modal */}
      {selectedCountry && (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/40 rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto animate-fade-in-up">
            {/* Header */}
            <div className="p-6 pb-4 border-b border-slate-800 flex items-start justify-between gap-4 bg-gradient-to-r from-slate-900 via-slate-800/80 to-slate-900">
              <div className="flex items-center gap-4">
                <span className="text-6xl leading-none drop-shadow">{selectedCountry.flag}</span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-3xl font-christmas gold-text">
                      {selectedCountry.name}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-xs bg-slate-800 text-sky-300 border border-sky-500/30 font-mono">
                      {selectedCountry.region}
                    </span>
                    {selectedIsCompleted && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs bg-emerald-950 text-emerald-300 border border-emerald-500/40 font-bold flex items-center gap-1">
                        <CheckCircle2 size={12} /> Completed
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-amber-300 text-xs font-mono mt-1.5">
                    <Calendar size={13} />
                    <span>Celebrated: {selectedCountry.celebrationDate}</span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setSelectedCountry(null)}
                className="text-slate-400 hover:text-white p-1.5 rounded-full hover:bg-slate-800"
              >
                <X size={22} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5">
              {/* How They Celebrate */}
              <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4">
                <h3 className="text-xs uppercase tracking-widest text-sky-400 font-bold mb-1.5">
                  How People Celebrate New Year
                </h3>
                <p className="text-slate-200 text-sm leading-relaxed">
                  {selectedCountry.howCelebrated}
                </p>
              </div>

              {/* Interactive Tradition Card */}
              <div className="bg-gradient-to-br from-amber-950/40 via-slate-900 to-slate-950 border border-amber-500/30 rounded-2xl p-5">
                <div className="flex items-center gap-2 text-amber-400 text-xs uppercase tracking-widest font-bold mb-1">
                  <Sparkles size={14} />
                  <span>Interactive Tradition Challenge</span>
                </div>
                <h4 className="text-xl font-bold text-white mb-2">
                  {selectedCountry.traditionTitle}
                </h4>
                <p className="text-slate-300 text-sm leading-relaxed mb-4">
                  {selectedCountry.traditionDescription}
                </p>

                {/* Active Mode Rules Banner */}
                <div
                  className={`rounded-xl p-3.5 border text-sm ${
                    playMode === 'competitive'
                      ? 'bg-amber-500/10 border-amber-400/40 text-amber-100'
                      : 'bg-emerald-500/10 border-emerald-400/40 text-emerald-100'
                  }`}
                >
                  <div className="font-bold text-xs uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    {playMode === 'competitive' ? (
                      <>
                        <Trophy size={13} className="text-amber-400" />
                        <span>Competitive Mode Rules</span>
                      </>
                    ) : (
                      <>
                        <Users size={13} className="text-emerald-400" />
                        <span>Collaborative Mode (No Points · Just Fun!)</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed opacity-90">
                    {playMode === 'competitive'
                      ? selectedCountry.competitiveRule
                      : selectedCountry.collaborativeRule}
                  </p>
                </div>
              </div>

              {/* Locked Notice if completed & replay OFF */}
              {selectedIsLocked && (
                <div className="flex items-center justify-between gap-3 bg-slate-800/80 border border-slate-700 rounded-xl p-3.5 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <Lock size={16} className="text-amber-400 shrink-0" />
                    <span>
                      This country is already completed. Enable <strong>Replay: ON</strong> to visit it again.
                    </span>
                  </div>
                  <button
                    onClick={onToggleAllowReplay}
                    className="px-3 py-1 rounded-full bg-cyan-600 hover:bg-cyan-500 text-white font-bold shrink-0"
                  >
                    Allow Replay
                  </button>
                </div>
              )}

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                <Button variant="secondary" onClick={() => setSelectedCountry(null)}>
                  Back to Globe
                </Button>
                {!selectedIsLocked && (
                  <Button onClick={() => handlePreviewComplete(selectedCountry)}>
                    {playMode === 'competitive'
                      ? 'Play Tradition (Preview Complete)'
                      : 'Celebrate Together (Preview Complete)'}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Collaborative Blessing Celebration Toast/Modal */}
      {blessingBanner && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-gradient-to-b from-slate-900 to-emerald-950/90 border border-emerald-400/50 rounded-3xl p-8 max-w-md w-full text-center shadow-2xl animate-fade-in-up">
            <div className="text-5xl mb-3">✨🎉✨</div>
            <h3 className="text-2xl font-christmas gold-text mb-3">
              Tradition Complete!
            </h3>
            <p className="text-emerald-100 text-base leading-relaxed mb-6">
              {blessingBanner}
            </p>
            <Button onClick={() => setBlessingBanner(null)} className="w-full">
              Spin the Globe for Next Country
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorldGlobe;
