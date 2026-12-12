import React, { useEffect, useRef } from 'react';
import { WiFiPerson } from '../types';
import { getLatestWiFiTelemetry } from '../services/wifiService';

export type RoomSensorLayout = 'LEFT_RIGHT' | 'FRONT_BACK';

interface Room3DMapProps {
  persons: WiFiPerson[];
  selectedPersonIds: number[]; // Empty = Auto (first person); non-empty = locked group
  motionEnergy: number; // 0 to 1
  connected: boolean;
  apName?: string;
  dataSourceLabel?: string;
  rssiDbm?: number;
  layout?: RoomSensorLayout;
  onTogglePerson?: (personId: number) => void;
  onRouterClick?: () => void;
  width?: number;
  height?: number;
}

const PERSON_COLORS = [
  { fill: '#22d3ee', glow: 'rgba(34, 211, 238, 0.32)' }, // P1 Cyan
  { fill: '#c084fc', glow: 'rgba(192, 132, 252, 0.32)' }, // P2 Violet
  { fill: '#fb7185', glow: 'rgba(251, 113, 133, 0.32)' }, // P3 Rose
  { fill: '#fbbf24', glow: 'rgba(251, 191, 36, 0.32)' }, // P4 Amber
];

export const Room3DMap: React.FC<Room3DMapProps> = ({
  persons,
  selectedPersonIds,
  motionEnergy,
  connected,
  apName = 'TP-LINK_A70C08',
  dataSourceLabel = '',
  rssiDbm,
  layout = 'LEFT_RIGHT',
  onTogglePerson,
  onRouterClick,
  width = 260,
  height = 176,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hitTargetsRef = useRef<Array<{ kind: 'person' | 'router'; id: number; x: number; y: number; r: number }>>([]);
  const rotRef = useRef({
    yaw: -0.58,
    pitch: 0.42,
    dragging: false,
    moved: false,
    lastX: 0,
    lastY: 0,
  });
  const latestRef = useRef({
    persons,
    selectedPersonIds,
    motionEnergy,
    connected,
    apName,
    dataSourceLabel,
    rssiDbm,
    layout,
  });

  useEffect(() => {
    latestRef.current = {
      persons,
      selectedPersonIds,
      motionEnergy,
      connected,
      apName,
      dataSourceLabel,
      rssiDbm,
      layout,
    };
  }, [persons, selectedPersonIds, motionEnergy, connected, apName, dataSourceLabel, rssiDbm, layout]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastDraw = 0;

    const project = (x: number, y: number, z: number): [number, number] => {
      const { yaw, pitch } = rotRef.current;
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      const rx = x * cy - z * sy;
      const rz = x * sy + z * cy;
      const ry = (y - 0.5) * cp - rz * sp;
      const depth = (y - 0.5) * sp + rz * cp + 3.55;
      const scale = (Math.min(width, height) * 1.15) / Math.max(0.8, depth);

      return [width / 2 + rx * scale, height / 2 - ry * scale + 4];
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

    const render = (nowTs = 0) => {
      rafId = requestAnimationFrame(render);
      // Cap 3D map canvas to ~20 FPS (50ms) so it never fights MediaPipe/game canvas for GPU
      if (nowTs - lastDraw < 48) return;
      lastDraw = nowTs;

      // Read live telemetry directly (bypasses React throttle for instant real-time dot!)
      const live = getLatestWiFiTelemetry();
      const {
        apName: routerName,
        layout: sensorLayout,
      } = latestRef.current;
      const currPersons = live.persons;
      const selIds = live.selectedPersonIds || [];
      const energy = live.movementScore;
      const isLive = live.connected;
      const srcLabel = live.dataSourceLabel;
      const rssi = live.rssiDbm;

      ctx.clearRect(0, 0, width, height);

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
        drawLine3([i, 0, -1], [i, 0, 1], 'rgba(56, 189, 248, 0.14)', 1);
        drawLine3([-1, 0, i], [1, 0, i], 'rgba(56, 189, 248, 0.14)', 1);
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
      edges.forEach(([a, b]) => drawLine3(c[a], c[b], 'rgba(148, 163, 184, 0.28)', 1));

      // Colored Axis Guides
      drawLine3([-1, 0, -1], [1, 0, -1], 'rgba(248, 113, 113, 0.55)', 1.3);
      drawLine3([-1, 0, -1], [-1, 1, -1], 'rgba(74, 222, 128, 0.65)', 1.3);
      drawLine3([-1, 0, -1], [-1, 0, 1], 'rgba(96, 165, 250, 0.55)', 1.3);

      const fontSize = width > 360 ? 11 : 9;
      ctx.font = `bold ${fontSize}px monospace`;
      const [lx, ly] = project(1.12, 0, -1);
      ctx.fillStyle = '#f87171';
      ctx.fillText('X', lx - 3, ly + 3);
      const [ux, uy] = project(-1, 1.14, -1);
      ctx.fillStyle = '#4ade80';
      ctx.fillText('UP(Y)', ux - 12, uy);
      const [zx, zy] = project(-1, 0, 1.15);
      ctx.fillStyle = '#60a5fa';
      ctx.fillText('Z', zx - 3, zy + 3);

      // Router AP & ESP32 on opposite sides + glowing Fresnel Wi-Fi Sensing Beam
      const apPos: [number, number, number] =
        sensorLayout === 'LEFT_RIGHT' ? [-1, 0.48, 0] : [0, 0.48, 1];
      const espPos: [number, number, number] =
        sensorLayout === 'LEFT_RIGHT' ? [1, 0.48, 0] : [0, 0.48, -1];

      // Sensing Beam between Router and ESP32
      drawLine3(
        apPos,
        espPos,
        isLive ? 'rgba(16, 185, 129, 0.48)' : 'rgba(148, 163, 184, 0.25)',
        isLive ? 2 : 1,
        [5, 4]
      );
      drawLine3([apPos[0], 0, apPos[2]], apPos, 'rgba(16, 185, 129, 0.45)', 1, [2, 2]);
      drawLine3([espPos[0], 0, espPos[2]], espPos, 'rgba(245, 158, 11, 0.45)', 1, [2, 2]);

      const newHits: Array<{ kind: 'person' | 'router'; id: number; x: number; y: number; r: number }> = [];

      // Clickable ROUTER (AP) Button Node in 3D
      const [rx, ry] = project(apPos[0], apPos[1], apPos[2]);
      const apPulse = (Date.now() / 42) % 14;
      ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - apPulse / 14) * 0.65})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(rx, ry, 5 + apPulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#10b981';
      ctx.strokeStyle = '#a7f3d0';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(rx, ry, width > 360 ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = `bold ${Math.max(8, fontSize - 1)}px monospace`;
      ctx.fillStyle = '#6ee7b7';
      const shortAp = routerName.length > 12 ? routerName.slice(0, 12) : routerName;
      ctx.fillText(`📶 ${shortAp}`, rx - 24, ry - 9);
      newHits.push({ kind: 'router', id: 0, x: rx, y: ry, r: 18 });

      // ESP32 Sensor Beacon Node on Opposite Side
      const [ex, ey] = project(espPos[0], espPos[1], espPos[2]);
      const espPulse = ((Date.now() + 300) / 42) % 14;
      ctx.strokeStyle = `rgba(245, 158, 11, ${(1 - espPulse / 14) * 0.6})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(ex, ey, 4 + espPulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ex, ey, width > 360 ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fde68a';
      ctx.fillText('ESP32', ex + 7, ey + 3);
      newHits.push({ kind: 'router', id: 1, x: ex, y: ey, r: 16 });

      // Tracked Person(s) in Real Time (No stale trail)
      if (isLive && currPersons.length > 0) {
        const isGroupLocked = selIds.length > 0;

        currPersons.forEach((person, idx) => {
          const palette = PERSON_COLORS[idx % PERSON_COLORS.length];
          const nx = Math.max(-1, Math.min(1, Number(person.position?.[0] ?? 0) / 2.0));
          const ny = Math.max(0, Math.min(1, Number(person.position?.[1] ?? 1.0) / 2.0));
          const nz = Math.max(-1, Math.min(1, (Number(person.position?.[2] ?? 1.75) / 3.5) * 2 - 1));

          const isLocked = selIds.includes(person.id);
          const isTracked = isGroupLocked ? isLocked : idx === 0;
          const pMotion = person.motion ?? (isTracked ? energy : 0);

          ctx.save();
          ctx.globalAlpha = isTracked ? 1.0 : 0.32;

          // Vertical Height Pillar
          drawLine3(
            [nx, 0, nz],
            [nx, ny, nz],
            isLocked
              ? 'rgba(250, 204, 21, 0.92)'
              : isTracked
              ? 'rgba(74, 222, 128, 0.85)'
              : 'rgba(148, 163, 184, 0.4)',
            isTracked ? 2 : 1,
            [3, 3]
          );

          // Floor Shadow Ring
          const [sx, sy] = project(nx, 0, nz);
          ctx.fillStyle = palette.glow;
          ctx.beginPath();
          ctx.ellipse(sx, sy, isTracked ? 8 : 5, isTracked ? 4 : 2.5, 0, 0, Math.PI * 2);
          ctx.fill();

          // Player 3D Avatar Sphere
          const [px, py] = project(nx, ny, nz);
          const baseR = width > 360 ? 8 : 5.5;
          const radius = baseR + (isTracked ? pMotion * 4.5 : 0);

          if (isLocked) {
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(px, py, radius + 5, 0, Math.PI * 2);
            ctx.stroke();
          } else if (isTracked) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(px, py, radius + 4, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.fillStyle = person.rejectedObject ? 'rgba(248, 113, 113, 0.4)' : palette.glow;
          ctx.beginPath();
          ctx.arc(px, py, radius + 4, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = person.rejectedObject ? '#f87171' : palette.fill;
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(px - 1.5, py - 1.5, 2, 0, Math.PI * 2);
          ctx.fill();

          ctx.font = `bold ${fontSize}px monospace`;
          ctx.fillStyle = isLocked ? '#fde047' : isTracked ? '#f8fafc' : '#94a3b8';
          const tag = person.rejectedObject
            ? `🤖 P${person.id}`
            : `${isLocked ? '★ ' : ''}P${person.id}${!isTracked ? ' (off)' : ''}`;
          ctx.fillText(tag, px + radius + 5, py + 3);
          ctx.restore();

          newHits.push({ kind: 'person', id: person.id, x: px, y: py, r: radius + 14 });
        });
      } else {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Waiting for ESP32 / Sim...', width / 2, height / 2);
        ctx.textAlign = 'left';
      }

      // Live Data Source Watermark inside 3D Diagram
      if (srcLabel) {
        ctx.font = `${width > 360 ? 10 : 8.5}px monospace`;
        ctx.fillStyle = srcLabel.includes('LIVE')
          ? '#34d399'
          : srcLabel.includes('SIM')
          ? '#60a5fa'
          : '#f87171';
        const rssiTag = rssi != null ? ` · ${Math.round(rssi)}dBm` : '';
        ctx.fillText(`● ${srcLabel}${rssiTag}`, 6, height - 6);
      }

      hitTargetsRef.current = newHits;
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

    if (wasClick && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const scaleX = width / rect.width;
      const scaleY = height / rect.height;
      const cx = (e.clientX - rect.left) * scaleX;
      const cy = (e.clientY - rect.top) * scaleY;

      for (const hit of hitTargetsRef.current) {
        if (Math.hypot(cx - hit.x, cy - hit.y) <= hit.r) {
          if (hit.kind === 'person' && onTogglePerson) {
            onTogglePerson(hit.id);
          } else if (hit.kind === 'router' && onRouterClick) {
            onRouterClick();
          }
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
      title="Drag to rotate · Click Person to lock · Click Router/ESP32 to flip room layout"
      className="w-full rounded-lg border border-slate-800 cursor-grab active:cursor-grabbing block"
    />
  );
};

export default Room3DMap;
