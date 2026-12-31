import React, { useEffect, useRef, useState } from 'react';
import {
  CountryTradition,
  InputHardwareMode,
  LanguageCode,
  PlayMode,
  PlayerProfile,
  PlayerResult,
  ThemeMode,
  TraditionItem,
} from '../types';
import { getCountriesByLanguage } from '../data/countries';
import { UI_STRINGS } from '../utils/i18n';
import { WORLD_LAND_POLYGONS, LatLng } from '../data/worldLandPolygons';
import {
  Globe2,
  Trophy,
  Users,
  Lock,
  CheckCircle2,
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
  ArrowLeft,
  BookOpen,
  Camera,
  Cpu,
  Lightbulb,
  MapPin,
  Maximize2,
  Settings,
} from 'lucide-react';
import Button from '../components/Button';
import CountryFlag from '../components/CountryFlag';
import TraditionSession from './TraditionSession';
import { getCountryFlagImage } from '../utils/flagRenderer';

interface WorldGlobeProps {
  theme: ThemeMode;
  lang: LanguageCode;
  playMode: PlayMode;
  kidsMode: boolean;
  allowReplay: boolean;
  showTryItYourself: boolean;
  hardwareMode: InputHardwareMode;
  allowPointerKeyboard: boolean;
  arBgEnabled: boolean;
  completedCountryIds: string[];
  completedTraditionIds: string[];
  inactiveCountryIds: string[];
  traditionWinnersCount?: number;
  traditionNotesCount?: number;
  players: PlayerProfile[];
  onChangeMode: (mode: PlayMode) => void;
  onToggleAllowReplay: () => void;
  onOpenSettings: () => void;
  onOpenLeaderboard: () => void;
  onEditRoster: () => void;
  onSaveTraditionNote?: (
    country: CountryTradition,
    tradition: TraditionItem,
    note: { label: string; text: string; playerName?: string }
  ) => void;
  onCompleteTradition: (
    country: CountryTradition,
    tradition: TraditionItem,
    results?: PlayerResult[],
    blessingText?: string,
    winnerNames?: string[],
    winnerSummary?: string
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

// Pre-generate deterministic stars / sparkles so the backdrop never flickers on re-render
const STARS = Array.from({ length: 160 }, (_, i) => ({
  x: ((i * 73.137) % 100) / 100,
  y: ((i * 41.923) % 100) / 100,
  r: 0.6 + ((i * 19) % 10) * 0.14,
  phase: (i * 1.7) % (Math.PI * 2),
}));

const WorldGlobe: React.FC<WorldGlobeProps> = ({
  theme,
  lang,
  playMode,
  kidsMode,
  allowReplay,
  showTryItYourself,
  hardwareMode,
  allowPointerKeyboard,
  arBgEnabled,
  completedCountryIds,
  completedTraditionIds,
  inactiveCountryIds,
  traditionWinnersCount = 0,
  traditionNotesCount = 0,
  players,
  onChangeMode,
  onToggleAllowReplay,
  onOpenSettings,
  onOpenLeaderboard,
  onEditRoster,
  onSaveTraditionNote,
  onCompleteTradition,
}) => {
  const isLight = theme === 'light';
  const t = UI_STRINGS[lang];
  const countries = getCountriesByLanguage(lang);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Globe camera orientation (degrees): start facing Europe / Mediterranean
  const rotLngRef = useRef<number>(20);
  const rotLatRef = useRef<number>(26);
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

  // Two-step Country & Tradition(s) -> Play Tradition (Rules & Launch) flow
  const [selectedCountry, setSelectedCountry] = useState<CountryTradition | null>(null);
  const [selectedTradition, setSelectedTradition] = useState<TraditionItem | null>(null);
  const [modalStep, setModalStep] = useState<'COUNTRY' | 'PLAY'>('COUNTRY');
  const [activeSession, setActiveSession] = useState<{
    country: CountryTradition;
    tradition: TraditionItem;
  } | null>(null);

  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [photoLightboxOpen, setPhotoLightboxOpen] = useState<boolean>(false);
  const [inactiveToast, setInactiveToast] = useState<string | null>(null);
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [blessingBanner, setBlessingBanner] = useState<{
    text: string;
    country: CountryTradition;
    nextTradition: TraditionItem | null;
  } | null>(null);

  // Keep refs synced with props for the 60 FPS canvas loop
  const completedRef = useRef<string[]>(completedCountryIds);
  const inactiveRef = useRef<string[]>(inactiveCountryIds);
  const allowReplayRef = useRef<boolean>(allowReplay);
  const themeRef = useRef<ThemeMode>(theme);
  const countriesRef = useRef<CountryTradition[]>(countries);
  useEffect(() => {
    completedRef.current = completedCountryIds;
  }, [completedCountryIds]);
  useEffect(() => {
    inactiveRef.current = inactiveCountryIds;
  }, [inactiveCountryIds]);
  useEffect(() => {
    allowReplayRef.current = allowReplay;
  }, [allowReplay]);
  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);
  useEffect(() => {
    const updatedList = getCountriesByLanguage(lang);
    countriesRef.current = updatedList;
    setRegionFilter('ALL');
    setSelectedCountry((prev) => {
      if (!prev) return null;
      const fresh = updatedList.find((c) => c.id === prev.id) || prev;
      setSelectedTradition((prevTrad) =>
        prevTrad
          ? fresh.traditions.find((tr) => tr.id === prevTrad.id) || fresh.traditions[0] || null
          : fresh.traditions[0] || null
      );
      return fresh;
    });
    setHoveredCountry((prev) =>
      prev ? updatedList.find((c) => c.id === prev.id) || null : null
    );
    setActiveSession((prev) => {
      if (!prev) return null;
      const freshC = updatedList.find((c) => c.id === prev.country.id) || prev.country;
      const freshT = freshC.traditions.find((tr) => tr.id === prev.tradition.id) || prev.tradition;
      return { country: freshC, tradition: freshT };
    });
  }, [lang]);

  const openCountryModal = (country: CountryTradition) => {
    setSelectedCountry(country);
    const firstUnfinished =
      country.traditions.find((t) => !completedTraditionIds.includes(t.id)) ||
      country.traditions[0] ||
      null;
    setSelectedTradition(firstUnfinished);
    setModalStep('COUNTRY');
  };

  const closeCountryModal = () => {
    setPhotoLightboxOpen(false);
    setSelectedCountry(null);
    setSelectedTradition(null);
    setModalStep('COUNTRY');
  };

  useEffect(() => {
    if (!photoLightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPhotoLightboxOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [photoLightboxOpen]);

  const flyToCountry = (country: CountryTradition, openCard = true) => {
    autoSpinRef.current = false;
    setAutoSpin(false);
    velLngRef.current = 0;
    velLatRef.current = 0;
    targetRotRef.current = {
      lng: country.lng,
      lat: Math.max(-60, Math.min(60, country.lat)),
    };
    if (inactiveRef.current.includes(country.id)) {
      const msg =
        lang === 'ru'
          ? `${country.name} сейчас неактивна — включите её в ⚙️ Настройках`
          : `${country.name} is inactive — enable it in ⚙️ Settings`;
      setInactiveToast(msg);
      window.setTimeout(() => setInactiveToast((prev) => (prev === msg ? null : prev)), 2800);
      return;
    }
    if (openCard) {
      openCountryModal(country);
    }
  };

  const resetGlobeView = () => {
    zoomRef.current = 1;
    targetRotRef.current = { lng: 20, lat: 26 };
    autoSpinRef.current = true;
    setAutoSpin(true);
  };

  // Main 60 FPS Canvas Rendering Loop (adapts smoothly to Light & Dark theme)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const render = (time: number) => {
      const light = themeRef.current === 'light';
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
          rotLngRef.current = (rotLngRef.current + 0.1) % 360;
        }
      }

      const cx = cssW / 2;
      const cy = cssH / 2 + 12;
      const baseRadius = Math.min(cssW * 0.42, cssH * 0.39);
      const radius = Math.max(120, baseRadius * zoomRef.current);

      // 1. Deep Cosmic Space Background (both modes keep starry space; Light mode adds a radiant Sun on the left!)
      const bgGrad = ctx.createRadialGradient(
        cx,
        cy,
        radius * 0.4,
        cx,
        cy,
        Math.max(cssW, cssH) * 0.85
      );
      bgGrad.addColorStop(0, light ? '#102447' : '#0f1e3d');
      bgGrad.addColorStop(0.55, light ? '#081329' : '#070e20');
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

      // Radiant Sun on the Left in Light (Day) Mode
      if (light) {
        const sunX = Math.max(84, cx - radius * 1.42);
        const sunY = Math.max(115, cy - radius * 0.38);
        const sunR = Math.max(30, Math.min(54, radius * 0.19));
        const pulseSun = 1 + 0.04 * Math.sin(tSec * 1.8);

        // Wide warm golden solar flare reaching toward Earth
        const coronaGrad = ctx.createRadialGradient(
          sunX,
          sunY,
          sunR * 0.4,
          sunX,
          sunY,
          sunR * 5.2 * pulseSun
        );
        coronaGrad.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
        coronaGrad.addColorStop(0.18, 'rgba(253, 224, 71, 0.72)');
        coronaGrad.addColorStop(0.42, 'rgba(251, 146, 60, 0.28)');
        coronaGrad.addColorStop(0.72, 'rgba(251, 191, 36, 0.08)');
        coronaGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = coronaGrad;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunR * 5.2 * pulseSun, 0, Math.PI * 2);
        ctx.fill();

        // Subtle rotating solar rays
        ctx.save();
        ctx.translate(sunX, sunY);
        ctx.rotate(tSec * 0.08);
        for (let rIdx = 0; rIdx < 12; rIdx++) {
          ctx.rotate((Math.PI * 2) / 12);
          const rayGrad = ctx.createLinearGradient(sunR * 0.9, 0, sunR * 2.5, 0);
          rayGrad.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
          rayGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.strokeStyle = rayGrad;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(sunR * 0.95, 0);
          ctx.lineTo(sunR * 2.45, 0);
          ctx.stroke();
        }
        ctx.restore();

        // Crisp glowing solar disc
        const discGrad = ctx.createRadialGradient(sunX - sunR * 0.2, sunY - sunR * 0.2, 2, sunX, sunY, sunR);
        discGrad.addColorStop(0, '#ffffff');
        discGrad.addColorStop(0.55, '#fef08a');
        discGrad.addColorStop(1, '#f59e0b');
        ctx.fillStyle = discGrad;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Outer Atmospheric Halo
      const haloGrad = ctx.createRadialGradient(cx, cy, radius * 0.92, cx, cy, radius * 1.24);
      if (light) {
        haloGrad.addColorStop(0, 'rgba(125, 211, 252, 0.42)');
        haloGrad.addColorStop(0.45, 'rgba(253, 224, 71, 0.14)');
        haloGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      } else {
        haloGrad.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
        haloGrad.addColorStop(0.45, 'rgba(251, 191, 36, 0.08)');
        haloGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      }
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
      if (light) {
        oceanGrad.addColorStop(0, '#60a5fa');
        oceanGrad.addColorStop(0.55, '#2563eb');
        oceanGrad.addColorStop(1, '#1d4ed8');
      } else {
        oceanGrad.addColorStop(0, '#1e4b85');
        oceanGrad.addColorStop(0.55, '#0f2b56');
        oceanGrad.addColorStop(1, '#06132b');
      }
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

      // 4. Subtle Graticule (Latitude & Longitude Lines)
      ctx.strokeStyle = light
        ? 'rgba(255, 255, 255, 0.22)'
        : 'rgba(148, 163, 184, 0.14)';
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
      ctx.fillStyle = light ? '#22c55e' : '#1b5a4e';
      ctx.strokeStyle = light
        ? 'rgba(220, 252, 231, 0.7)'
        : 'rgba(110, 231, 183, 0.42)';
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

      // Inner spherical shading
      const shadeGrad = ctx.createRadialGradient(
        cx - radius * 0.25,
        cy - radius * 0.25,
        radius * 0.5,
        cx,
        cy,
        radius
      );
      if (light) {
        shadeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
        shadeGrad.addColorStop(0.75, 'rgba(15, 23, 42, 0.04)');
        shadeGrad.addColorStop(1, 'rgba(15, 23, 42, 0.28)');
      } else {
        shadeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.03)');
        shadeGrad.addColorStop(0.75, 'rgba(2, 6, 23, 0.08)');
        shadeGrad.addColorStop(1, 'rgba(2, 6, 23, 0.58)');
      }
      ctx.fillStyle = shadeGrad;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

      ctx.restore(); // end sphere clip

      // Crisp Globe Rim
      ctx.strokeStyle = light
        ? 'rgba(255, 255, 255, 0.75)'
        : 'rgba(125, 211, 252, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // 6. Project & Draw Marked Country Pins
      const pins: ProjectedPin[] = countriesRef.current.map((country) => {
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
      }).sort((a, b) => a.z - b.z);

      projectedPinsRef.current = pins;

      const completedSet = new Set(completedRef.current);
      const inactiveSet = new Set(inactiveRef.current);
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 3.4);

      // Pass 1: Draw all glowing dots
      for (const pin of pins) {
        if (!pin.visible) continue;
        const isInactive = inactiveSet.has(pin.country.id);
        const isCompleted = completedSet.has(pin.country.id);
        const isLocked = isInactive || (isCompleted && !allowReplayRef.current);
        const isHovered = hoveredIdRef.current === pin.country.id;
        const edgeFade = Math.min(1, (pin.z - 0.08) / 0.25);

        ctx.save();
        ctx.globalAlpha = isInactive ? edgeFade * 0.55 : edgeFade;

        if (!isLocked) {
          const ringR = (isHovered ? 16 : 9) + pulse * 5;
          ctx.strokeStyle = isCompleted
            ? 'rgba(16, 185, 129, 0.7)'
            : light
            ? 'rgba(245, 158, 11, 0.85)'
            : 'rgba(251, 191, 36, 0.6)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(pin.x, pin.y, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }

        const dotR = isHovered ? 10 : 7;
        ctx.fillStyle = isInactive
          ? '#64748b'
          : isCompleted
          ? isLocked
            ? '#64748b'
            : '#10b981'
          : '#f59e0b';
        ctx.strokeStyle = isInactive
          ? '#94a3b8'
          : isHovered
          ? '#ffffff'
          : light
          ? '#ffffff'
          : '#fef3c7';
        ctx.lineWidth = isHovered ? 2.8 : 1.8;
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, dotR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isInactive ? '#cbd5e1' : '#0f172a';
        ctx.font = `bold ${isHovered ? 10 : 8}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isInactive ? '–' : isCompleted ? '✓' : '★', pin.x, pin.y + 0.5);

        ctx.restore();
      }

      // Pass 2: Draw non-overlapping label pills with crisp vector flags
      const placedLabels: { x: number; y: number; w: number; h: number }[] = [];
      let hoveredPin: ProjectedPin | null = null;

      const drawPinLabel = (pin: ProjectedPin, isHovered: boolean) => {
        const isInactive = inactiveSet.has(pin.country.id);
        const isCompleted = completedSet.has(pin.country.id);
        const isLocked = isInactive || (isCompleted && !allowReplayRef.current);
        const edgeFade = Math.min(1, (pin.z - 0.08) / 0.25);

        const flagImg = getCountryFlagImage(pin.country.id);
        const flagW = isHovered ? 20 : 16;
        const flagH = isHovered ? 13 : 11;
        const flagGap = 5;

        const nameText = pin.country.name;
        ctx.font = `${isHovered ? 'bold 13px' : '600 11px'} system-ui, -apple-system, sans-serif`;
        const textW = ctx.measureText(nameText).width;
        const pillW = flagW + flagGap + textW + 14;
        const pillH = isHovered ? 25 : 21;
        const pillX = pin.x - pillW / 2;
        const pillY = pin.y - (isHovered ? 10 : 7) - pillH - 5;

        if (!isHovered) {
          const overlaps = placedLabels.some(
            (b) =>
              pillX < b.x + b.w + 4 &&
              pillX + pillW + 4 > b.x &&
              pillY < b.y + b.h + 3 &&
              pillY + pillH + 3 > b.y
          );
          if (overlaps) return;
          placedLabels.push({ x: pillX, y: pillY, w: pillW, h: pillH });
        }

        ctx.save();
        ctx.globalAlpha = isInactive ? edgeFade * 0.58 : isHovered ? 1 : edgeFade;
        ctx.fillStyle = isInactive
          ? light
            ? 'rgba(226, 232, 240, 0.9)'
            : 'rgba(30, 41, 59, 0.85)'
          : light
          ? isHovered
            ? 'rgba(255, 255, 255, 0.98)'
            : 'rgba(255, 255, 255, 0.9)'
          : isHovered
          ? 'rgba(15, 23, 42, 0.96)'
          : 'rgba(15, 23, 42, 0.82)';
        ctx.strokeStyle = isInactive
          ? 'rgba(148, 163, 184, 0.55)'
          : isCompleted
          ? 'rgba(16, 185, 129, 0.8)'
          : isHovered
          ? '#f59e0b'
          : light
          ? 'rgba(148, 163, 184, 0.7)'
          : 'rgba(251, 191, 36, 0.48)';
        ctx.lineWidth = isHovered ? 1.8 : 1.1;

        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 10);
        ctx.fill();
        ctx.stroke();

        const fx = pillX + 7;
        const fy = pillY + (pillH - flagH) / 2;
        if (flagImg) {
          ctx.save();
          if (isInactive) ctx.filter = 'grayscale(100%) opacity(0.65)';
          ctx.beginPath();
          ctx.roundRect(fx, fy, flagW, flagH, 2);
          ctx.clip();
          ctx.drawImage(flagImg, fx, fy, flagW, flagH);
          ctx.restore();
          ctx.strokeStyle = light ? 'rgba(15, 23, 42, 0.2)' : 'rgba(255, 255, 255, 0.25)';
          ctx.lineWidth = 0.6;
          ctx.strokeRect(fx, fy, flagW, flagH);
        }

        ctx.fillStyle = isInactive
          ? '#94a3b8'
          : isLocked
          ? '#64748b'
          : light
          ? '#0f172a'
          : '#f8fafc';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(nameText, fx + flagW + flagGap, pillY + pillH / 2 + 0.5);
        ctx.restore();
      };

      for (let i = pins.length - 1; i >= 0; i--) {
        const pin = pins[i];
        if (!pin.visible) continue;
        if (hoveredIdRef.current === pin.country.id) {
          hoveredPin = pin;
          continue;
        }
        drawPinLabel(pin, false);
      }
      if (hoveredPin) {
        drawPinLabel(hoveredPin, true);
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

    let best: CountryTradition | null = null;
    let bestDist = 22;
    for (let i = projectedPinsRef.current.length - 1; i >= 0; i--) {
      const pin = projectedPinsRef.current[i];
      if (!pin.visible) continue;
      const distDot = Math.hypot(px - pin.x, py - pin.y);
      const distLabel = Math.hypot(px - pin.x, py - (pin.y - 18));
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
    const delta = e.deltaY > 0 ? -0.12 : 0.12;
    zoomRef.current = Math.max(0.75, Math.min(2.4, zoomRef.current + delta));
  };

  const handleLaunchTradition = (country: CountryTradition, tradition: TraditionItem) => {
    setActiveSession({ country, tradition });
  };

  const handleSessionFinished = (
    results?: PlayerResult[],
    blessingText?: string,
    winnerNames?: string[],
    winnerSummary?: string
  ) => {
    if (!activeSession) return;
    const { country, tradition } = activeSession;
    setActiveSession(null);

    const nextDoneSet = new Set([...completedTraditionIds, tradition.id]);
    const nextUnfinished =
      country.traditions.find((t) => !nextDoneSet.has(t.id)) || null;

    onCompleteTradition(country, tradition, results, blessingText, winnerNames, winnerSummary);

    if (playMode !== 'collaborative') {
      if (nextUnfinished) {
        setSelectedCountry(country);
        setSelectedTradition(nextUnfinished);
        setModalStep('PLAY');
      } else {
        closeCountryModal();
      }
    } else {
      closeCountryModal();
      setBlessingBanner({
        text:
          blessingText ||
          tradition.blessingTemplate.replace(
            '{player}',
            players.map((p) => p.name).join(' & ') || 'Everyone'
          ),
        country,
        nextTradition: nextUnfinished,
      });
    }
  };

  const regions = ['ALL', ...Array.from(new Set(countries.map((c) => c.region)))];
  const filteredCountries =
    regionFilter === 'ALL'
      ? countries
      : countries.filter((c) => c.region === regionFilter);

  const activeTradition = selectedTradition || selectedCountry?.traditions[0] || null;
  const activeTraditionDone = activeTradition
    ? completedTraditionIds.includes(activeTradition.id)
    : false;
  const activeTraditionLocked = activeTraditionDone && !allowReplay;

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
        <div
          className={`pointer-events-auto flex items-center gap-3 backdrop-blur-md px-4 py-2 rounded-2xl border shadow-xl ${
            isLight
              ? 'bg-white/88 border-sky-200 text-slate-900'
              : 'bg-slate-950/80 border-sky-500/30 text-white'
          }`}
        >
          <Globe2 className={isLight ? 'text-amber-600 shrink-0' : 'text-amber-400 shrink-0'} size={26} />
          <div>
            <h1 className="text-lg md:text-2xl font-christmas gold-text leading-none">
              {t.appTitle}
            </h1>
            <p className={`text-[11px] font-mono mt-0.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              {completedCountryIds.length} / {countries.length} {t.countriesCelebrated}
            </p>
          </div>
        </div>

        {/* Actions + Unified Settings Menu */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {/* Competitive mode & Leaderboard hidden — pure non-competitive celebration mode */}

          {/* Edit Travelers Roster */}
          <button
            onClick={onEditRoster}
            className={`flex items-center gap-1 px-3 py-2 rounded-full border shadow-lg text-xs font-bold transition-all ${
              isLight
                ? 'bg-white/90 hover:bg-white border-slate-300 text-slate-800'
                : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-sky-300'
            }`}
            title={playMode === 'team_coop' ? t.teamsBtn : t.playersBtn}
          >
            <Users size={13} />
            <span className="hidden md:inline">
              {playMode === 'team_coop' ? t.teamsBtn : t.playersBtn}
            </span>
          </button>

          {/* Winners & Wishes History Board */}
          <button
            onClick={onOpenLeaderboard}
            className="flex items-center gap-1.5 bg-amber-600 hover:bg-amber-500 text-white px-3.5 py-2 rounded-full border border-amber-400/80 shadow-lg text-xs font-bold transition-all"
          >
            <Trophy size={14} />
            <span>
              {lang === 'ru' ? 'Победители и история' : 'Winners & History'}
              {traditionWinnersCount + traditionNotesCount > 0
                ? ` (${traditionWinnersCount + traditionNotesCount})`
                : ''}
            </span>
          </button>

          {/* Passport Drawer Toggle */}
          <button
            onClick={() => setDrawerOpen((prev) => !prev)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full border shadow-lg text-xs font-bold transition-all ${
              isLight
                ? 'bg-white/90 hover:bg-white border-slate-300 text-slate-800'
                : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-slate-100'
            }`}
          >
            <List size={14} className={isLight ? 'text-sky-600' : 'text-sky-400'} />
            <span>
              {t.countriesBtn} ({countries.length})
            </span>
          </button>

          {/* Unified Settings Menu */}
          <button
            onClick={onOpenSettings}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full border backdrop-blur-md text-xs font-bold transition-all shadow-lg ${
              isLight
                ? 'bg-white/90 hover:bg-white border-slate-300 text-slate-800'
                : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-amber-300'
            }`}
            title={t.settingsTitle}
          >
            <Settings size={14} />
            <span className="hidden sm:inline">{t.settingsBtn}</span>
          </button>
        </div>
      </div>

      {/* Hover Tooltip Pill */}
      {hoveredCountry && !selectedCountry && (
        <div
          className={`pointer-events-none absolute bottom-20 left-1/2 -translate-x-1/2 z-20 backdrop-blur-md border rounded-2xl px-4 py-2.5 shadow-2xl flex items-center gap-3 animate-fade-in-up max-w-[90vw] ${
            isLight
              ? 'bg-white/95 border-amber-400 text-slate-900'
              : 'bg-slate-950/92 border-amber-400/50 text-white'
          }`}
        >
          <CountryFlag
            countryId={hoveredCountry.id}
            countryName={hoveredCountry.name}
            className="w-11 h-7"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-sm">{hoveredCountry.name}</span>
              <span
                className={`text-[11px] font-mono ${
                  isLight ? 'text-amber-700' : 'text-amber-300'
                }`}
              >
                {hoveredCountry.celebrationDate}
              </span>
            </div>
            <p className={`text-xs truncate ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              {hoveredCountry.festivalName} ·{' '}
              {hoveredCountry.traditions.filter((tr) => completedTraditionIds.includes(tr.id)).length}/
              {hoveredCountry.traditions.length}{' '}
              {hoveredCountry.traditions.length === 1 ? t.traditionSingle : t.traditionPlural}
            </p>
          </div>
          {completedCountryIds.includes(hoveredCountry.id) && (
            <span className="text-xs font-bold text-emerald-500 flex items-center gap-1 ml-1 shrink-0">
              <CheckCircle2 size={14} /> {t.doneBadge}
            </span>
          )}
        </div>
      )}

      {/* Bottom Controls Bar */}
      <div className="absolute bottom-4 left-4 right-4 z-20 flex flex-wrap justify-between items-center gap-2 pointer-events-none">
        <div
          className={`pointer-events-auto backdrop-blur-md border rounded-full px-4 py-1.5 text-xs flex items-center gap-2 shadow ${
            isLight
              ? 'bg-white/85 border-slate-300 text-slate-700'
              : 'bg-slate-950/75 border-slate-800 text-slate-300'
          }`}
        >
          <Compass size={14} className={isLight ? 'text-sky-600' : 'text-sky-400'} />
          <span>{t.globeHint}</span>
        </div>

        <div
          className={`pointer-events-auto flex items-center gap-1.5 backdrop-blur-md border rounded-full p-1 shadow-xl ${
            isLight
              ? 'bg-white/90 border-slate-300'
              : 'bg-slate-950/80 border-slate-700'
          }`}
        >
          <button
            onClick={() => {
              const next = !autoSpin;
              setAutoSpin(next);
              autoSpinRef.current = next;
            }}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-colors ${
              autoSpin
                ? 'bg-sky-600 text-white'
                : isLight
                ? 'text-slate-700 hover:bg-slate-100'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
            title={t.spinLabel}
          >
            {autoSpin ? <Pause size={12} /> : <Play size={12} />}
            <span>{t.spinLabel}</span>
          </button>
          <button
            onClick={() => {
              zoomRef.current = Math.min(2.4, zoomRef.current + 0.22);
            }}
            className={`p-1.5 rounded-full ${
              isLight ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-200 hover:bg-slate-800'
            }`}
            title="Zoom In"
          >
            <ZoomIn size={15} />
          </button>
          <button
            onClick={() => {
              zoomRef.current = Math.max(0.75, zoomRef.current - 0.22);
            }}
            className={`p-1.5 rounded-full ${
              isLight ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-200 hover:bg-slate-800'
            }`}
            title="Zoom Out"
          >
            <ZoomOut size={15} />
          </button>
          <button
            onClick={resetGlobeView}
            className={`px-2.5 py-1 rounded-full text-xs ${
              isLight
                ? 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title={t.centerLabel}
          >
            {t.centerLabel}
          </button>
        </div>
      </div>

      {/* Collapsible Country Passport Drawer (Quick-Jump List) */}
      {drawerOpen && (
        <div
          className={`absolute top-20 right-4 bottom-20 w-80 max-w-[90vw] z-30 backdrop-blur-lg border rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-fade-in-up ${
            isLight
              ? 'bg-white/95 border-slate-200 text-slate-900'
              : 'bg-slate-950/92 border-slate-700/80 text-white'
          }`}
        >
          <div
            className={`p-3.5 border-b flex items-center justify-between ${
              isLight ? 'border-slate-200' : 'border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2">
              <Globe2 size={18} className={isLight ? 'text-amber-600' : 'text-amber-400'} />
              <h2 className="font-bold text-sm">
                {t.worldPassport} ({filteredCountries.length})
              </h2>
            </div>
            <button
              onClick={() => setDrawerOpen(false)}
              className={`p-1 ${
                isLight ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
            >
              <X size={18} />
            </button>
          </div>

          {/* Region Filter Pills */}
          <div
            className={`p-2.5 flex flex-wrap gap-1 border-b ${
              isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-900/60'
            }`}
          >
            {regions.map((r) => (
              <button
                key={r}
                onClick={() => setRegionFilter(r)}
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold transition-colors ${
                  regionFilter === r
                    ? 'bg-amber-500 text-slate-950'
                    : isLight
                    ? 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {r === 'ALL' ? t.allRegion : r}
              </button>
            ))}
          </div>

          {/* Country Rows */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {filteredCountries.map((c) => {
              const isInactive = inactiveCountryIds.includes(c.id);
              const doneCount = c.traditions.filter((t) =>
                completedTraditionIds.includes(t.id)
              ).length;
              const allDone = doneCount === c.traditions.length;
              const isLocked = isInactive || (allDone && !allowReplay);
              return (
                <button
                  key={c.id}
                  onClick={() => flyToCountry(c, true)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center gap-3 ${
                    isInactive
                      ? isLight
                        ? 'bg-slate-200/75 border-slate-300 text-slate-500 opacity-65'
                        : 'bg-slate-900/40 border-slate-800 text-slate-500 opacity-60'
                      : isLocked
                      ? isLight
                        ? 'bg-slate-100 border-slate-200 text-slate-500'
                        : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:border-slate-700'
                      : allDone
                      ? isLight
                        ? 'bg-emerald-50 border-emerald-300 hover:border-emerald-500 text-slate-900'
                        : 'bg-emerald-950/30 border-emerald-500/40 hover:border-emerald-400 text-white'
                      : doneCount > 0
                      ? isLight
                        ? 'bg-amber-50 border-amber-300 hover:border-amber-500 text-slate-900'
                        : 'bg-amber-950/25 border-amber-500/40 hover:border-amber-400 text-white'
                      : isLight
                      ? 'bg-white border-slate-200 hover:border-amber-400 text-slate-900'
                      : 'bg-slate-900/80 border-slate-800 hover:border-amber-400/70 text-white'
                  }`}
                >
                  <CountryFlag
                    countryId={c.id}
                    countryName={c.name}
                    className={`w-9 h-6 ${isInactive ? 'grayscale opacity-60' : ''}`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm truncate">{c.name}</span>
                      {isInactive && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-700/80 text-slate-300 shrink-0">
                          {lang === 'ru' ? 'Неактивна' : 'Inactive'}
                        </span>
                      )}
                      {!isInactive && allDone && (
                        <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
                      )}
                      {!isInactive && !allDone && c.traditions.length > 1 && (
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                            isLight
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-800 text-amber-300'
                          }`}
                        >
                          {doneCount}/{c.traditions.length}
                        </span>
                      )}
                      {!isInactive && isLocked && <Lock size={12} className="text-slate-400 shrink-0" />}
                    </div>
                    <p
                      className={`text-[11px] truncate ${
                        isLight ? 'text-slate-500' : 'text-slate-400'
                      }`}
                    >
                      {c.festivalName} · {c.celebrationDate}
                    </p>
                  </div>
                  <ChevronRight size={16} className="text-slate-400 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Subtle Toast when clicking an Inactive Country */}
      {inactiveToast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-slate-900/95 border border-slate-600 text-slate-200 text-xs font-bold shadow-2xl animate-fade-in-up">
          {inactiveToast}
        </div>
      )}

      {/* ===================================================================== */}
      {/* FULL-SCREEN THREE-STEP COUNTRY -> EXACT TRADITION -> PLAY VIEW        */}
      {/* ===================================================================== */}
      {selectedCountry && (
        <div
          className={`fixed inset-0 z-40 flex flex-col overflow-hidden animate-fade-in-up transition-colors duration-300 ${
            isLight
              ? 'bg-gradient-to-br from-sky-50 via-white to-amber-50 text-slate-900'
              : 'bg-gradient-to-br from-slate-950 via-[#0a162e] to-slate-950 text-slate-100'
          }`}
        >
          {/* Top Full-Width Country Banner Header */}
          <div
            className={`px-6 md:px-10 py-3.5 border-b flex items-center justify-between gap-4 backdrop-blur-md shrink-0 ${
              isLight
                ? 'border-amber-200 bg-white/85'
                : 'border-amber-500/25 bg-slate-900/75'
            }`}
          >
            <div className="flex items-center gap-4 min-w-0">
              <CountryFlag
                countryId={selectedCountry.id}
                countryName={selectedCountry.name}
                className={`w-16 h-11 md:w-24 md:h-16 rounded-xl shadow-xl border-2 ${
                  isLight ? 'border-slate-200' : 'border-white/25'
                }`}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-2xl md:text-4xl font-christmas gold-text leading-tight">
                    {selectedCountry.name}
                  </h2>
                  <span
                    className={`px-3 py-0.5 rounded-full text-xs border font-mono ${
                      isLight
                        ? 'bg-sky-50 text-sky-700 border-sky-200'
                        : 'bg-slate-800 text-sky-300 border-sky-500/30'
                    }`}
                  >
                    {selectedCountry.region}
                  </span>
                  <span
                    className={`px-3 py-0.5 rounded-full text-xs border font-mono ${
                      isLight
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                        : 'bg-indigo-950 text-indigo-200 border-indigo-500/30'
                    }`}
                  >
                    {selectedCountry.calendarType}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 mt-0.5">
                  <p
                    className={`text-sm md:text-lg font-semibold ${
                      isLight ? 'text-slate-800' : 'text-white'
                    }`}
                  >
                    {selectedCountry.festivalName}
                  </p>
                  <div
                    className={`flex items-center gap-1.5 text-xs md:text-sm font-mono ${
                      isLight ? 'text-amber-700' : 'text-amber-300'
                    }`}
                  >
                    <Calendar size={14} />
                    <span>{selectedCountry.celebrationDate}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={onOpenSettings}
                className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-full border transition-colors text-xs font-bold ${
                  isLight
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                    : 'bg-slate-800/90 hover:bg-slate-700 border-slate-600 text-amber-300'
                }`}
                title={t.settingsTitle}
              >
                <Settings size={16} />
                <span className="hidden sm:inline">{t.settingsBtn}</span>
              </button>
              <button
                onClick={closeCountryModal}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-full border transition-colors ${
                  isLight
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                    : 'bg-slate-800/90 hover:bg-slate-700 border-slate-600 text-slate-200 hover:text-white'
                }`}
                title={t.globeBack}
              >
                <X size={20} />
                <span className="hidden sm:inline text-sm font-bold">{t.globeBack}</span>
              </button>
            </div>
          </div>

          {/* Progress Step Bar */}
          <div
            className={`px-6 md:px-10 py-3 border-b flex flex-wrap items-center justify-between gap-3 shrink-0 ${
              isLight
                ? 'border-slate-200 bg-slate-50/90'
                : 'border-slate-800/80 bg-slate-950/60'
            }`}
          >
            <div className="flex items-center gap-2 text-xs md:text-sm font-mono">
              <button
                type="button"
                onClick={() => setModalStep('COUNTRY')}
                className={`px-3.5 py-1 rounded-full transition-colors ${
                  modalStep === 'COUNTRY'
                    ? 'bg-amber-500 text-slate-950 font-bold shadow'
                    : isLight
                    ? 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {t.stepAbout} {selectedCountry.name}
              </button>
              <span className="text-slate-400">→</span>
              <button
                type="button"
                disabled={!activeTradition}
                onClick={() => activeTradition && setModalStep('PLAY')}
                className={`px-3.5 py-1 rounded-full transition-colors ${
                  modalStep === 'PLAY'
                    ? 'bg-amber-500 text-slate-950 font-bold shadow'
                    : isLight
                    ? 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {t.stepPlayTradition}
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono">
              <span
                className={`px-3 py-1 rounded-full border font-bold ${
                  playMode === 'competitive'
                    ? isLight
                      ? 'bg-amber-50 border-amber-400 text-amber-800'
                      : 'bg-amber-500/15 border-amber-400/50 text-amber-300'
                    : playMode === 'team_coop'
                    ? isLight
                      ? 'bg-sky-50 border-sky-400 text-sky-800'
                      : 'bg-sky-500/15 border-sky-400/50 text-sky-300'
                    : isLight
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                    : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                }`}
              >
                {playMode === 'competitive'
                  ? `🏆 ${t.modeCompetitive}`
                  : playMode === 'team_coop'
                  ? `🤝 ${t.modeTeam}`
                  : `🎉 ${t.modeInfo}`}
              </span>
            </div>
          </div>

          {/* Scrollable Main Full-Screen Content */}
          <div className="flex-1 overflow-y-auto px-5 md:px-10 py-4 md:py-6">
            {/* STEP 1: WORDS ABOUT THE COUNTRY & CHOOSE SEPARATE TRADITION */}
            {modalStep === 'COUNTRY' && (
              <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Full Detailed Story (+ Regional Festivals & Optional Try It Yourself) */}
                <div className="lg:col-span-7 space-y-5">
                  <div
                    className={`border rounded-3xl p-6 md:p-8 shadow-xl ${
                      isLight
                        ? 'bg-white border-sky-200'
                        : 'bg-slate-900/80 border-sky-500/25'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <h3
                        className={`text-xs md:text-sm uppercase tracking-widest font-bold flex items-center gap-2 ${
                          isLight ? 'text-sky-700' : 'text-sky-400'
                        }`}
                      >
                        <BookOpen size={17} />
                        <span>
                          {t.howPeopleCelebrate} {selectedCountry.name}
                        </span>
                      </h3>
                      {kidsMode && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            isLight
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                              : 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                          }`}
                        >
                          ✨ {t.kidsModeBadge}
                        </span>
                      )}
                    </div>

                    <div
                      className={`space-y-4 text-base md:text-lg leading-relaxed ${
                        isLight ? 'text-slate-800' : 'text-slate-100'
                      }`}
                    >
                      {(kidsMode && selectedCountry.aboutCountryKids
                        ? selectedCountry.aboutCountryKids
                        : selectedCountry.aboutCountry
                      )
                        .split(/\n\n+/)
                        .filter((para) => para.trim().length > 0)
                        .map((para, idx) => (
                          <p key={idx}>{para}</p>
                        ))}
                    </div>
                  </div>

                  {/* Regional Festivals Grid (e.g., India's 10 Regional New Year Festivals) */}
                  {selectedCountry.regionalFestivals &&
                    selectedCountry.regionalFestivals.length > 0 && (
                      <div
                        className={`border rounded-3xl p-5 md:p-6 shadow-xl ${
                          isLight
                            ? 'bg-white border-indigo-200'
                            : 'bg-slate-900/80 border-indigo-500/25'
                        }`}
                      >
                        <h4
                          className={`text-xs md:text-sm uppercase tracking-widest font-bold mb-3.5 flex items-center gap-2 ${
                            isLight ? 'text-indigo-700' : 'text-indigo-300'
                          }`}
                        >
                          <MapPin size={16} />
                          <span>{t.regionalFestivalsTitle}</span>
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {selectedCountry.regionalFestivals.map((rf, i) => (
                            <div
                              key={i}
                              className={`p-3.5 rounded-2xl border ${
                                isLight
                                  ? 'bg-indigo-50/50 border-indigo-200/80'
                                  : 'bg-slate-950/70 border-slate-800'
                              }`}
                            >
                              <div className="flex flex-wrap items-baseline justify-between gap-1 mb-0.5">
                                <span
                                  className={`font-bold text-sm ${
                                    isLight ? 'text-slate-900' : 'text-amber-300'
                                  }`}
                                >
                                  {rf.name}
                                </span>
                                <span
                                  className={`text-[11px] font-mono ${
                                    isLight ? 'text-indigo-700' : 'text-sky-300'
                                  }`}
                                >
                                  {rf.region}
                                </span>
                              </div>
                              {rf.timing && (
                                <div
                                  className={`text-[11px] font-mono mb-1.5 ${
                                    isLight ? 'text-amber-700' : 'text-amber-400/90'
                                  }`}
                                >
                                  {rf.timing}
                                </div>
                              )}
                              <p
                                className={`text-xs leading-relaxed ${
                                  isLight ? 'text-slate-700' : 'text-slate-300'
                                }`}
                              >
                                {kidsMode && rf.customsKids ? rf.customsKids : rf.customs}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Try It Yourself Card — Globally disabled by default; shown ONLY when toggled ON in Settings */}
                  {showTryItYourself && selectedCountry.tryItYourself && (
                    <div
                      className={`border rounded-3xl p-5 md:p-6 shadow-xl ${
                        isLight
                          ? 'bg-amber-50/90 border-amber-300'
                          : 'bg-amber-950/25 border-amber-500/35'
                      }`}
                    >
                      <h4
                        className={`text-xs md:text-sm uppercase tracking-widest font-bold mb-2 flex items-center gap-2 ${
                          isLight ? 'text-amber-800' : 'text-amber-400'
                        }`}
                      >
                        <Lightbulb size={16} />
                        <span>{t.realLifeTip}</span>
                      </h4>
                      <p
                        className={`text-sm md:text-base leading-relaxed ${
                          isLight ? 'text-amber-950' : 'text-amber-100'
                        }`}
                      >
                        {kidsMode && selectedCountry.tryItYourselfKids
                          ? selectedCountry.tryItYourselfKids
                          : selectedCountry.tryItYourself}
                      </p>
                    </div>
                  )}
                </div>

                {/* Right Column: Separate Traditions Picker + Separate Click-to-Expand Tradition Photo Block */}
                <div className="lg:col-span-5 space-y-5">
                  <div
                    className={`border rounded-3xl p-6 shadow-xl space-y-4 ${
                      isLight
                        ? 'bg-white border-amber-200'
                        : 'bg-slate-900/80 border-amber-500/30'
                    }`}
                  >
                  <h3
                    className={`text-xs md:text-sm uppercase tracking-widest font-bold flex items-center gap-2 ${
                      isLight ? 'text-amber-700' : 'text-amber-400'
                    }`}
                  >
                    <Sparkles size={16} />
                    <span>
                      {selectedCountry.traditions.length > 1
                        ? `${t.chooseTradition} (${selectedCountry.traditions.length} ${t.separateTraditions})`
                        : t.signatureTradition}
                    </span>
                  </h3>

                  <div className="space-y-3">
                    {selectedCountry.traditions.map((trad) => {
                      const isPicked = activeTradition?.id === trad.id;
                      const isDone = completedTraditionIds.includes(trad.id);
                      const isLocked = isDone && !allowReplay;
                      return (
                        <button
                          key={trad.id}
                          type="button"
                          onClick={() => setSelectedTradition(trad)}
                          className={`w-full text-left p-4 md:p-5 rounded-2xl border transition-all flex items-center gap-4 ${
                            isPicked
                              ? isLight
                                ? 'bg-amber-50 border-amber-500 shadow-md'
                                : 'bg-amber-500/15 border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.2)]'
                              : isLight
                              ? 'bg-slate-50 border-slate-200 hover:border-slate-400'
                              : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <span className="text-4xl shrink-0">{trad.icon}</span>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`font-bold text-base md:text-lg ${
                                  isLight ? 'text-slate-900' : 'text-white'
                                }`}
                              >
                                {trad.title}
                              </span>
                              {isDone && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] border font-bold flex items-center gap-1 ${
                                    isLight
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                      : 'bg-emerald-950 text-emerald-300 border-emerald-500/40'
                                  }`}
                                >
                                  <CheckCircle2 size={12} /> {t.completedBadge}
                                </span>
                              )}
                              {isLocked && (
                                <span className={isLight ? 'text-amber-600' : 'text-amber-400'}>
                                  <Lock size={13} />
                                </span>
                              )}
                            </div>
                          </div>
                          <ChevronRight
                            size={20}
                            className={isLight ? 'text-amber-600 shrink-0' : 'text-amber-400 shrink-0'}
                          />
                        </button>
                      );
                    })}
                  </div>

                  {activeTradition && (
                    <Button
                      onClick={() => setModalStep('PLAY')}
                      className="w-full text-lg md:text-xl py-4 mt-2"
                    >
                      {t.playTraditionBtn}
                    </Button>
                  )}
                  </div>

                  {/* Separate Country Tradition Photo Block Under Tradition Picker (Click to Open Full Screen) */}
                  {selectedCountry.photo && (
                    <figure
                      className={`border rounded-3xl overflow-hidden shadow-xl ${
                        isLight
                          ? 'bg-white border-amber-200'
                          : 'bg-slate-900/85 border-amber-500/30'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setPhotoLightboxOpen(true)}
                        className="group relative w-full h-56 sm:h-64 bg-slate-950 overflow-hidden flex items-center justify-center cursor-zoom-in block"
                        title={lang === 'ru' ? 'Открыть фото на весь экран' : 'View full-size photo'}
                      >
                        <img
                          src={selectedCountry.photo.url}
                          alt=""
                          aria-hidden="true"
                          loading="lazy"
                          className="absolute inset-0 w-full h-full object-cover scale-110 blur-xl opacity-45 pointer-events-none"
                        />
                        <img
                          src={selectedCountry.photo.url}
                          alt={selectedCountry.photo.caption}
                          loading="lazy"
                          className="relative z-10 max-w-full max-h-full object-contain shadow-xl transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div className="absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/85 backdrop-blur-md border border-amber-400/60 text-amber-300 text-xs font-bold shadow-lg max-w-[72%]">
                          <Camera size={12} className="shrink-0" />
                          <span className="truncate">{selectedCountry.photo.tag}</span>
                        </div>
                        <div className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-950/85 group-hover:bg-amber-500 text-white group-hover:text-slate-950 border border-white/20 text-[11px] font-bold shadow-lg transition-colors">
                          <Maximize2 size={12} />
                          <span>{lang === 'ru' ? 'Полный' : 'Full'}</span>
                        </div>
                      </button>
                      <figcaption
                        className={`px-4 py-3 space-y-1 text-xs border-t ${
                          isLight
                            ? 'bg-amber-50/60 border-slate-200 text-slate-700'
                            : 'bg-slate-950/85 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="font-medium leading-snug">
                          {selectedCountry.photo.caption}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 truncate">
                          {selectedCountry.photo.credit}
                        </div>
                      </figcaption>
                    </figure>
                  )}
                </div>
              </div>
            )}

            {/* STEP 2: PLAY TRADITION (WIDE LAYOUT — HOW WE PLAY + MODE RULES + LAUNCH) */}
            {modalStep === 'PLAY' && activeTradition && (
              <div className="max-w-7xl mx-auto space-y-5">
                <div
                  className={`border rounded-3xl p-6 md:p-8 shadow-2xl space-y-5 ${
                    isLight
                      ? 'bg-white border-sky-200'
                      : 'bg-gradient-to-br from-slate-900 via-[#0f1f3d] to-slate-950 border-sky-500/35'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <span className="text-5xl shrink-0">{activeTradition.icon}</span>
                      <div className="min-w-0">
                        <div
                          className={`text-xs md:text-sm uppercase tracking-widest font-bold ${
                            isLight ? 'text-sky-700' : 'text-sky-400'
                          }`}
                        >
                          {t.stepPlayTradition} · {selectedCountry.name}
                        </div>
                        <h3
                          className={`text-2xl md:text-4xl font-bold leading-tight mt-0.5 ${
                            isLight ? 'text-slate-900' : 'text-white'
                          }`}
                        >
                          {activeTradition.title}
                        </h3>
                      </div>
                    </div>

                    {/* Active Control Hardware Indicator (configurable in Settings menu) */}
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className={`flex items-center gap-2 px-4 py-2 rounded-full border text-xs md:text-sm font-bold shadow-sm transition-colors ${
                        hardwareMode === 'camera_esp32'
                          ? isLight
                            ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-800'
                            : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/50 text-amber-300'
                          : isLight
                          ? 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-800'
                          : 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-400/40 text-sky-300'
                      }`}
                      title={t.settingsTitle}
                    >
                      {hardwareMode === 'camera_esp32' ? <Cpu size={15} /> : <Camera size={15} />}
                      <span>
                        {hardwareMode === 'camera_esp32' ? t.plusEsp32 : t.cameraOnly}
                      </span>
                      <Settings size={13} className="opacity-70" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Interactive Controls & Gameplay Instructions (switches live with Camera-Only vs +ESP32) */}
                    <div
                      className={`border rounded-2xl p-5 md:p-6 transition-colors ${
                        hardwareMode === 'camera_esp32'
                          ? isLight
                            ? 'bg-amber-50/75 border-amber-300'
                            : 'bg-amber-950/25 border-amber-500/40'
                          : isLight
                          ? 'bg-sky-50/70 border-sky-200'
                          : 'bg-slate-950/75 border-slate-800'
                      }`}
                    >
                      <div
                        className={`text-xs md:text-sm uppercase tracking-wider font-bold mb-2 flex items-center gap-2 ${
                          hardwareMode === 'camera_esp32'
                            ? isLight
                              ? 'text-amber-700'
                              : 'text-amber-400'
                            : isLight
                            ? 'text-sky-700'
                            : 'text-sky-400'
                        }`}
                      >
                        {hardwareMode === 'camera_esp32' ? (
                          <Cpu size={16} />
                        ) : (
                          <Camera size={16} />
                        )}
                        <span>
                          {t.howWePlay} ·{' '}
                          {hardwareMode === 'camera_esp32' ? t.plusEsp32 : t.cameraOnly}
                        </span>
                      </div>
                      <p
                        className={`text-base md:text-xl leading-relaxed ${
                          isLight ? 'text-slate-800' : 'text-slate-100'
                        }`}
                      >
                        {hardwareMode === 'camera_esp32'
                          ? (kidsMode && activeTradition.esp32DescriptionKids) ||
                            activeTradition.esp32Description ||
                            activeTradition.description
                          : (kidsMode && activeTradition.descriptionKids) ||
                            activeTradition.description}
                      </p>
                    </div>

                    {/* Active Mode Rules Banner (switches live with Camera-Only vs +ESP32) */}
                    <div
                      className={`rounded-2xl p-5 md:p-6 border ${
                        playMode === 'competitive'
                          ? isLight
                            ? 'bg-amber-50 border-amber-300 text-amber-950'
                            : 'bg-amber-500/10 border-amber-400/40 text-amber-100'
                          : playMode === 'team_coop'
                          ? isLight
                            ? 'bg-sky-50 border-sky-300 text-sky-950'
                            : 'bg-sky-500/10 border-sky-400/40 text-sky-100'
                          : isLight
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                          : 'bg-emerald-500/10 border-emerald-400/40 text-emerald-100'
                      }`}
                    >
                      <div className="font-bold text-xs md:text-sm uppercase tracking-wider mb-2 flex items-center gap-2">
                        {playMode === 'competitive' ? (
                          <>
                            <Trophy size={16} className={isLight ? 'text-amber-600' : 'text-amber-400'} />
                            <span>
                              {t.competitiveRulesTitle}
                              {hardwareMode === 'camera_esp32' ? ` (${t.plusEsp32})` : ''}
                            </span>
                          </>
                        ) : playMode === 'team_coop' ? (
                          <>
                            <Users size={16} className={isLight ? 'text-sky-600' : 'text-sky-400'} />
                            <span>{t.teamRulesTitle}</span>
                          </>
                        ) : (
                          <>
                            <Users size={16} className={isLight ? 'text-emerald-600' : 'text-emerald-400'} />
                            <span>{t.infoRulesTitle}</span>
                          </>
                        )}
                      </div>
                      <p className="text-base md:text-xl leading-relaxed opacity-95">
                        {playMode === 'collaborative'
                          ? (kidsMode && activeTradition.collaborativeRuleKids) ||
                            activeTradition.collaborativeRule
                          : hardwareMode === 'camera_esp32'
                          ? (kidsMode && activeTradition.esp32CompetitiveRuleKids) ||
                            activeTradition.esp32CompetitiveRule ||
                            activeTradition.competitiveRule
                          : (kidsMode && activeTradition.competitiveRuleKids) ||
                            activeTradition.competitiveRule}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Locked Notice if completed & replay OFF */}
                {activeTraditionLocked && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-3 border rounded-2xl p-4 text-sm ${
                      isLight
                        ? 'bg-slate-100 border-slate-300 text-slate-800'
                        : 'bg-slate-900 border-slate-700 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Lock size={18} className={isLight ? 'text-amber-600 shrink-0' : 'text-amber-400 shrink-0'} />
                      <span>{t.lockedNotice}</span>
                    </div>
                    <button
                      onClick={onToggleAllowReplay}
                      className="px-4 py-1.5 rounded-full bg-cyan-600 hover:bg-cyan-500 text-white font-bold shrink-0"
                    >
                      {t.allowReplayBtn}
                    </button>
                  </div>
                )}

                {/* Step 3 Footer */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalStep('COUNTRY')}
                    className={`flex items-center gap-2 text-base px-4 py-3 rounded-xl border transition-colors ${
                      isLight
                        ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 hover:text-slate-950'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    <ArrowLeft size={18} />
                    <span>
                      {t.backToCountry} {selectedCountry.name}
                    </span>
                  </button>

                  {!activeTraditionLocked && (
                    <Button
                      onClick={() =>
                        handleLaunchTradition(selectedCountry, activeTradition)
                      }
                      className="text-xl px-10 py-4"
                    >
                      {playMode === 'competitive'
                        ? t.launchCompetitive
                        : playMode === 'team_coop'
                        ? t.launchTeam
                        : t.celebrateTogether}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* FULL-SCREEN PHOTO LIGHTBOX MODAL */}
      {photoLightboxOpen && selectedCountry?.photo && (
        <div
          className="fixed inset-0 z-[65] bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-6 animate-fade-in-up"
          onClick={() => setPhotoLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setPhotoLightboxOpen(false)}
            className="absolute top-4 right-4 z-20 p-2.5 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-white shadow-xl"
            aria-label={t.closeBtn}
          >
            <X size={22} />
          </button>

          <div
            className="max-w-5xl w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-slate-900/90 border border-amber-400/60 text-amber-300 text-xs sm:text-sm font-bold">
              <Camera size={14} />
              <span>
                {selectedCountry.name} · {selectedCountry.photo.tag}
              </span>
            </div>

            <img
              src={selectedCountry.photo.url}
              alt={selectedCountry.photo.caption}
              className="max-w-full max-h-[76vh] object-contain rounded-2xl border border-white/15 shadow-2xl bg-black"
            />

            <div className="text-center max-w-2xl space-y-1">
              <p className="text-sm sm:text-base text-slate-100 leading-snug">
                {selectedCountry.photo.caption}
              </p>
              <p className="text-[11px] font-mono text-slate-400">
                {selectedCountry.photo.credit}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* LIVE INTERACTIVE TRADITION SESSION (CAMERA ONLY OR CAMERA + ESP32) */}
      {activeSession && (
        <TraditionSession
          country={activeSession.country}
          tradition={activeSession.tradition}
          players={players}
          playMode={playMode}
          kidsMode={kidsMode}
          hardwareMode={hardwareMode}
          allowPointerKeyboard={allowPointerKeyboard}
          arBgEnabled={arBgEnabled}
          onOpenSettings={onOpenSettings}
          theme={theme}
          lang={lang}
          onSaveNote={(note) =>
            onSaveTraditionNote?.(activeSession.country, activeSession.tradition, note)
          }
          onFinish={handleSessionFinished}
          onExit={() => setActiveSession(null)}
        />
      )}

      {/* Collaborative Blessing Celebration Modal */}
      {blessingBanner && (
        <div
          className={`fixed inset-0 z-50 backdrop-blur-sm flex items-center justify-center p-4 ${
            isLight ? 'bg-slate-900/45' : 'bg-black/75'
          }`}
        >
          <div
            className={`border rounded-3xl p-8 max-w-md w-full text-center shadow-2xl animate-fade-in-up ${
              isLight
                ? 'bg-white border-emerald-400 text-slate-900'
                : 'bg-gradient-to-b from-slate-900 to-emerald-950/90 border-emerald-400/50 text-white'
            }`}
          >
            <div className="text-5xl mb-3">✨🎉✨</div>
            <h3 className="text-2xl font-christmas gold-text mb-3">{t.traditionComplete}</h3>
            <p
              className={`text-base leading-relaxed mb-6 ${
                isLight ? 'text-emerald-900' : 'text-emerald-100'
              }`}
            >
              {blessingBanner.text}
            </p>
            <div className="space-y-2.5">
              {blessingBanner.nextTradition && (
                <Button
                  onClick={() => {
                    const { country, nextTradition } = blessingBanner;
                    setBlessingBanner(null);
                    setSelectedCountry(country);
                    setSelectedTradition(nextTradition);
                    setModalStep('PLAY');
                  }}
                  className="w-full"
                >
                  {t.nextInCountry} {blessingBanner.country.name}: {blessingBanner.nextTradition.icon}{' '}
                  {blessingBanner.nextTradition.title} →
                </Button>
              )}
              <Button
                variant={blessingBanner.nextTradition ? 'secondary' : 'primary'}
                onClick={() => setBlessingBanner(null)}
                className="w-full"
              >
                {t.spinNextCountry}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorldGlobe;
