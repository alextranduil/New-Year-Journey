import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

const COLORS = ['#fbbf24', '#38bdf8', '#f43f5e', '#34d399', '#c084fc', '#fb923c'];

const AustraliaSydneyHarbour: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [stage, setStage] = useState<'CEREMONY' | 'FIREWORKS'>('CEREMONY');
  const [launched, setLaunched] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);

  const launchBurst = (x: number, y: number) => {
    playFireworkBoom();
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    for (let i = 0; i < 36; i++) {
      const a = (Math.PI * 2 * i) / 36 + Math.random() * 0.12;
      const spd = 1.6 + Math.random() * 3.4;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color,
        life: 1,
      });
    }
    setLaunched((n) => n + 1);
  };

  useEffect(() => {
    if (stage !== 'FIREWORKS') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = 'rgba(5, 11, 28, 0.22)';
      ctx.fillRect(0, 0, w, h);

      // Sydney Harbour Bridge silhouette + Opera House sails
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w * 0.38, h * 0.92, w * 0.22, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, h * 0.88, w, h * 0.12);
      // Opera House shells
      ctx.fillStyle = 'rgba(226, 232, 240, 0.75)';
      ctx.beginPath();
      ctx.moveTo(w * 0.68, h * 0.88);
      ctx.quadraticCurveTo(w * 0.72, h * 0.7, w * 0.78, h * 0.88);
      ctx.moveTo(w * 0.76, h * 0.88);
      ctx.quadraticCurveTo(w * 0.81, h * 0.73, w * 0.86, h * 0.88);
      ctx.fill();

      // Update particles
      const next: Particle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.045;
        p.life -= 0.018;
        if (p.life > 0) {
          ctx.globalAlpha = p.life;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
          ctx.fill();
          next.push(p);
        }
      }
      ctx.globalAlpha = 1;
      particlesRef.current = next;
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [stage]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🎆 Happy New Year из гавани Сиднея! Летний салют над Оперой зажжён для ${names}!`
          : `🎆 Happy New Year from Sydney Harbour! Your summer skyline fireworks shone bright for ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 100 + Math.min(40, launched * 4) })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#040c21] via-[#0c1d42] to-[#050b1c]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-sky-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-sky-300">
            🇦🇺 {isRu ? 'Австралия · Гавань Сиднея (Calling Country)' : 'Australia · Sydney Harbour & Calling Country'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {stage === 'CEREMONY'
              ? isRu
                ? '1. 19:30 Церемония окуривания и Welcome to Country'
                : '1. 7:30 PM Smoking Ceremony & Welcome to Country'
              : isRu
              ? '2. Дирижёр салюта над Сиднейской оперой'
              : '2. Conduct the Sydney Harbour Fireworks'}
          </h2>
        </div>

        {stage === 'CEREMONY' ? (
          <div className="text-center space-y-4 py-2">
            <div className="text-6xl">🌿⛵🌅</div>
            <p className="text-sm md:text-base text-slate-200 max-w-xl mx-auto leading-relaxed">
              {isRu
                ? 'Перед главным летним салютом программа Сиднея открывается в 19:30 Церемонией окуривания на лодках аборигенов и приветствием старейшин народа гадигал (Welcome to Country), а в 21:00 гремит салют Calling Country.'
                : 'Before midnight, Sydney Harbour begins at 7:30 PM with an Aboriginal Smoking Ceremony on the water, an 8:45 PM Welcome to Country from Gadigal Elders, and the 9:00 PM Calling Country Fireworks.'}
            </p>
            <Button
              onClick={() => {
                playChime(3);
                setStage('FIREWORKS');
              }}
              className="text-lg px-9 py-3.5"
            >
              🎆 {isRu ? 'Открыть ночное небо гавани Сиднея →' : 'Open Sydney Harbour Midnight Sky →'}
            </Button>
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <p className="text-xs text-slate-300">
              {isRu
                ? 'Нажимайте в любом месте ночного неба над мостом Харбор-Бридж и Сиднейской оперой, чтобы запустить свой салют!'
                : 'Click anywhere in the night sky above the Sydney Harbour Bridge & Opera House to conduct your fireworks show!'}
            </p>
            <canvas
              ref={canvasRef}
              width={640}
              height={260}
              onPointerDown={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * e.currentTarget.width;
                const y = ((e.clientY - rect.top) / rect.height) * e.currentTarget.height;
                launchBurst(x, y);
              }}
              className="w-full h-60 rounded-2xl border border-sky-500/40 bg-[#050b1c] cursor-pointer touch-none"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-amber-300">
                🎆 {isRu ? `Запущено залпов: ${launched}` : `Bursts Launched: ${launched}`}
              </span>
              <Button disabled={launched < 3} onClick={handleFinish} className="text-base px-8 py-3">
                {isRu ? 'Завершить салют →' : 'Complete Finale →'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AustraliaSydneyHarbour;
