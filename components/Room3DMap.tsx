import React, { useEffect, useRef } from 'react';
import { WiFiPerson } from '../types';

interface Room3DMapProps {
  persons: WiFiPerson[];
  activePersonId?: number | null;
  lockedPersonId?: number | null;
  motionEnergy: number; // 0 to 1
  connected: boolean;
  onSelectPerson?: (personId: number) => void;
  width?: number;
  height?: number;
}

const PERSON_COLORS = [
  { fill: '#22d3ee', glow: 'rgba(34, 211, 238, 0.3)', trail: '56, 189, 248' },   // P1 Cyan
  { fill: '#c084fc', glow: 'rgba(192, 132, 252, 0.3)', trail: '192, 132, 252' }, // P2 Violet
  { fill: '#fb7185', glow: 'rgba(251, 113, 133, 0.3)', trail: '251, 113, 133' }, // P3 Rose
  { fill: '#fbbf24', glow: 'rgba(251, 191, 36, 0.3)', trail: '251, 191, 36' },   // P4 Amber
];

export const Room3DMap: React.FC<Room3DMapProps> = ({
  persons,
  activePersonId = null,
  lockedPersonId = null,
  motionEnergy,
  connected,
  onSelectPerson,
  width = 260,
  height = 176,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trailsRef = useRef<Record<number, Array<[number, number, number]>>>({});
  const hitTargetsRef = useRef<Array<{ id: number; x: number; y: number; r: number }>>([]);
  const rotRef = useRef({
    yaw: -0.58,
    pitch: 0.42,
    dragging: false,
    moved: false,
    lastX: 0,
    lastY: 0,
  });
  const latestRef = useRef({ persons, activePersonId, lockedPersonId, motionEnergy, connected });

  useEffect(() => {
    latestRef.current = { persons, activePersonId, lockedPersonId, motionEnergy, connected };
  }, [persons, activePersonId, lockedPersonId, motionEnergy, connected]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const project = (x: number, y: number, z: number): [number, number] => {
      const { yaw, pitch } = rotRef.current;
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      const rx = x * cy - z * sy;
      const rz = x * sy + z * cy;
      const ry = (y - 0.5) * cp - rz * sp;
      const depth = (y - 0.5) * sp + rz * cp + 3.45;
      const scale = (Math.min(width, height) * 1.18) / Math.max(0.8, depth);

      return [width / 2 + rx * scale, height / 2 - ry * scale + 6];
    };

    const drawLine3 = (
      a: [number, number, number],
      b: [number, number, number],
      color: string,
      lineWidth = 1,
      dash: number[] = []
    ) => {
      const [x1, y1] = project(a[0], a[1], a[2]);
      const [x2, y2] = project(b[0], b[1], b[2]);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    };

    const render = () => {
      const {
        persons: currPersons,
        activePersonId: activeId,
        lockedPersonId: lockedId,
        motionEnergy: energy,
        connected: isLive,
      } = latestRef.current;

      ctx.clearRect(0, 0, width, height);

      // Subtle radial glow background
      const bg = ctx.createRadialGradient(
        width / 2,
        height / 2,
        10,
        width / 2,
        height / 2,
        width * 0.72
      );
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(1, '#020617');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Floor Grid (Y = 0)
      for (let i = -1; i <= 1.001; i += 0.5) {
        drawLine3([i, 0, -1], [i, 0, 1], 'rgba(56, 189, 248, 0.16)', 1);
        drawLine3([-1, 0, i], [1, 0, i], 'rgba(56, 189, 248, 0.16)', 1);
      }

      // 3D Room Bounding Box
      const c: Array<[number, number, number]> = [
        [-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1],
        [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1],
      ];
      const edges: Array<[number, number]> = [
        [0, 1], [1, 2], [2, 3], [3, 0],
        [4, 5], [5, 6], [6, 7], [7, 4],
        [0, 4], [1, 5], [2, 6], [3, 7],
      ];
      edges.forEach(([a, b]) => drawLine3(c[a], c[b], 'rgba(148, 163, 184, 0.3)', 1));

      // Colored Axis Guides on front-left corner
      drawLine3([-1, 0, -1], [1, 0, -1], 'rgba(248, 113, 113, 0.65)', 1.5); // X
      drawLine3([-1, 0, -1], [-1, 1, -1], 'rgba(74, 222, 128, 0.75)', 1.5); // Y (UP)
      drawLine3([-1, 0, -1], [-1, 0, 1], 'rgba(96, 165, 250, 0.65)', 1.5);  // Z

      const fontSize = width > 360 ? 11 : 9;
      ctx.font = `bold ${fontSize}px monospace`;
      const [lx, ly] = project(1.12, 0, -1);
      ctx.fillStyle = '#f87171';
      ctx.fillText('X (L/R)', lx - 10, ly + 3);
      const [ux, uy] = project(-1, 1.14, -1);
      ctx.fillStyle = '#4ade80';
      ctx.fillText('UP (Y)', ux - 14, uy);
      const [zx, zy] = project(-1, 0, 1.15);
      ctx.fillStyle = '#60a5fa';
      ctx.fillText('Z (DEPTH)', zx - 12, zy + 3);

      // ESP32 Sensor Beacon at Front-Center (0, 0.2, -1)
      const [ex, ey] = project(0, 0.2, -1);
      const pulse = (Date.now() / 35) % 14;
      ctx.strokeStyle = `rgba(245, 158, 11, ${(1 - pulse / 14) * 0.6})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(ex, ey, 3 + pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(ex, ey, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.font = `${Math.max(8, fontSize - 1)}px monospace`;
      ctx.fillText('ESP32', ex + 6, ey + 3);

      const newHits: Array<{ id: number; x: number; y: number; r: number }> = [];

      if (isLive && currPersons.length > 0) {
        currPersons.forEach((person, idx) => {
          const palette = PERSON_COLORS[idx % PERSON_COLORS.length];
          const nx = Math.max(-1, Math.min(1, Number(person.position?.[0] ?? 0) / 2.0));
          const ny = Math.max(0, Math.min(1, Number(person.position?.[1] ?? 1.0) / 2.0));
          const nz = Math.max(-1, Math.min(1, (Number(person.position?.[2] ?? 1.75) / 3.5) * 2 - 1));

          const isSelected = activeId === person.id;
          const isLocked = lockedId === person.id;

          // Update trail per person
          if (!trailsRef.current[person.id]) trailsRef.current[person.id] = [];
          const trail = trailsRef.current[person.id];
          const prev = trail[trail.length - 1];
          if (!prev || Math.hypot(prev[0] - nx, prev[1] - ny, prev[2] - nz) > 0.025) {
            trail.push([nx, ny, nz]);
            if (trail.length > 20) trail.shift();
          }

          // 3D Motion Trail
          for (let i = 1; i < trail.length; i++) {
            const alpha = (i / trail.length) * (isSelected ? 0.7 : 0.3);
            drawLine3(trail[i - 1], trail[i], `rgba(${palette.trail}, ${alpha.toFixed(2)})`, isSelected ? 2 : 1.2);
          }

          // Vertical Height Pillar (floor shadow -> player 3D pos)
          drawLine3(
            [nx, 0, nz],
            [nx, ny, nz],
            isLocked ? 'rgba(250, 204, 21, 0.9)' : 'rgba(74, 222, 128, 0.75)',
            isSelected ? 2 : 1.2,
            [3, 3]
          );

          // Floor Shadow Ring
          const [sx, sy] = project(nx, 0, nz);
          ctx.fillStyle = palette.glow;
          ctx.beginPath();
          ctx.ellipse(sx, sy, isSelected ? 8 : 6, isSelected ? 4 : 3, 0, 0, Math.PI * 2);
          ctx.fill();

          // Player 3D Avatar Sphere
          const [px, py] = project(nx, ny, nz);
          const baseR = width > 360 ? 8 : 5.5;
          const radius = baseR + (isSelected ? energy * 4 : 0);

          // Golden Lock Ring for Selected / Locked Person
          if (isLocked || isSelected) {
            ctx.strokeStyle = isLocked ? '#facc15' : 'rgba(255, 255, 255, 0.75)';
            ctx.lineWidth = isLocked ? 2.2 : 1.4;
            ctx.beginPath();
            ctx.arc(px, py, radius + 5, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.fillStyle = palette.glow;
          ctx.beginPath();
          ctx.arc(px, py, radius + 4, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = palette.fill;
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(px - 1.5, py - 1.5, 2, 0, Math.PI * 2);
          ctx.fill();

          // Person Label (P1, P2, etc.)
          ctx.font = `bold ${fontSize}px monospace`;
          ctx.fillStyle = isLocked ? '#fde047' : '#f8fafc';
          ctx.fillText(
            `${isLocked ? '★ ' : ''}P${person.id}`,
            px + radius + 5,
            py + 3
          );

          newHits.push({ id: person.id, x: px, y: py, r: radius + 12 });
        });
      } else {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
        ctx.font = '11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Waiting for ESP32 / Sim...', width / 2, height / 2);
        ctx.textAlign = 'left';
      }

      hitTargetsRef.current = newHits;
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [width, height]);

  const handleMouseDown = (e: React.MouseEvent) => {
    rotRef.current.dragging = true;
    rotRef.current.moved = false;
    rotRef.current.lastX = e.clientX;
    rotRef.current.lastY = e.clientY;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!rotRef.current.dragging) return;
    const dx = e.clientX - rotRef.current.lastX;
    const dy = e.clientY - rotRef.current.lastY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) rotRef.current.moved = true;
    rotRef.current.yaw += dx * 0.01;
    rotRef.current.pitch = Math.max(0.08, Math.min(1.25, rotRef.current.pitch + dy * 0.01));
    rotRef.current.lastX = e.clientX;
    rotRef.current.lastY = e.clientY;
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    const wasClick = rotRef.current.dragging && !rotRef.current.moved;
    rotRef.current.dragging = false;

    if (wasClick && onSelectPerson && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const scaleX = width / rect.width;
      const scaleY = height / rect.height;
      const cx = (e.clientX - rect.left) * scaleX;
      const cy = (e.clientY - rect.top) * scaleY;

      for (const hit of hitTargetsRef.current) {
        if (Math.hypot(cx - hit.x, cy - hit.y) <= hit.r) {
          onSelectPerson(hit.id);
          return;
        }
      }
    }
  };

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={() => {
        rotRef.current.dragging = false;
      }}
      title="Drag to rotate 3D Room · Click a person to lock tracking"
      className="w-full rounded-lg border border-slate-800 cursor-grab active:cursor-grabbing block"
    />
  );
};

export default Room3DMap;
