import React, { useEffect, useRef } from 'react';
import { DetectedInput, GestureType } from '../types';
import {
  playMidnightBellsGame,
  playShieldBridgeGame,
  playIceStatuesGame,
  playAuroraForgeGame,
  playFrostDragonGame,
} from './RelicMiniGames';

interface MiniGameEngineProps {
  locationId: string;
  isPaused: boolean;
  detectedInputRef: React.MutableRefObject<DetectedInput | null>;
  onScore: (points: number) => void;
  videoElement: HTMLVideoElement | null;
  pointsPerAction: number;
}

const MiniGameEngine: React.FC<MiniGameEngineProps> = ({ locationId, isPaused, detectedInputRef, onScore, videoElement, pointsPerAction }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameState = useRef<any>({});
  const lastTimeRef = useRef<number>(0);

  // Helper for fair random distribution
  const createFairGrid = (cols: number, rows: number, targetType: string, fillType: string, percentage: number) => {
      const totalCells = cols * rows;
      const targetCount = Math.floor(totalCells * percentage);
      const grid = [];
      
      // Create array with fixed counts
      for (let i = 0; i < totalCells; i++) {
          grid.push(i < targetCount ? targetType : fillType);
      }
      
      // Fisher-Yates Shuffle
      for (let i = grid.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [grid[i], grid[j]] = [grid[j], grid[i]];
      }

      // Map to coordinates (Avoid edges for fairness in reachability)
      const mappedGrid = [];
      const width = window.innerWidth;
      const height = window.innerHeight;
      
      // Safe zone margins (keep game in center)
      // UPDATED: Increased padding to 15% to match request
      const marginX = width * 0.15;
      const marginY = height * 0.1;
      const playW = width - (marginX * 2);
      const playH = height - (marginY * 2);

      const cellW = playW / cols;
      const cellH = playH / rows;

      for(let r=0; r<rows; r++) {
          for(let c=0; c<cols; c++) {
              const type = grid[r * cols + c];
              // Specific overrides to keep center clear for player start
              const isCenter = Math.abs(c - cols/2) < 2 && Math.abs(r - rows/2) < 2;
              
              mappedGrid.push({
                  c, r,
                  x: marginX + c * cellW,
                  y: marginY + r * cellH,
                  w: cellW, 
                  h: cellH,
                  type: isCenter ? fillType : type,
                  interacted: false
              });
          }
      }
      return mappedGrid;
  };

  // Initialize Game State based on Location
  useEffect(() => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    
    const baseState: any = {
      scoreCooldown: 0,
      objects: [],
      particles: [],
      player: { x: width / 2, y: height / 2, dir: 'down', state: 'idle' }, 
      cursor: { x: 0.5, y: 0.5 },
      grid: [], 
      gameTimer: 0,
      spawnedCount: 0, // Track spawns for fairness
      maxSpawns: 50 // Default cap per game session
    };

    // Specific Init Logic
    if (locationId === 'home') {
       // Denser grid: 16x12
       baseState.grid = createFairGrid(16, 12, 'house', 'snow', 0.15); // Less houses, more snow to clean
    } 
    else if (locationId === 'arendelle') {
        baseState.grid = createFairGrid(12, 10, 'house', 'road', 0.3); // 30% houses to visit
        baseState.player = { x: width/2, y: height/2, speed: 12 };
    }
    else if (locationId === 'yeti') {
        baseState.grid = createFairGrid(16, 12, 'snow', 'ice', 0.7); // 70% snow to roll over
        baseState.player = { x: width/2, y: height/2, r: 20 };
    }
    else if (locationId === 'polar') {
        baseState.player = { state: 'IDLE', timer: 0, fish: null };
    }
    else if (locationId === 'troll' || locationId === 'elf' || locationId === 'castle') {
        baseState.player = { handState: 'open', holding: null };
        baseState.maxSpawns = 15; // Lower count for drag/drop games
    }
    else {
        // Spawning games (Snowman, Narnia, Giant, Father Frost)
        baseState.maxSpawns = 60; // High count for shooter/dodger
    }

    gameState.current = baseState;
  }, [locationId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;

    const render = (time: number) => {
      const deltaTime = time - lastTimeRef.current;
      lastTimeRef.current = time;

      if (isPaused) {
        animationId = requestAnimationFrame(render);
        return;
      }

      // Resize
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;

      // --- BACKGROUNDS ---
      drawBackground(ctx, canvas, locationId);

      // --- GAME LOGIC ---
      const input = detectedInputRef.current;
      
      switch (locationId) {
        case 'home': playHomeGame(ctx, canvas, input); break;
        case 'snowman': playSnowmanGame(ctx, canvas, input); break;
        case 'midnight_bells': playMidnightBellsGame(ctx, canvas, input, gameState.current, onScore, pointsPerAction); break;
        case 'narnia': playNarniaGame(ctx, canvas, input); break;
        case 'troll': playTrollGame(ctx, canvas, input); break;
        case 'shield_bridge': playShieldBridgeGame(ctx, canvas, input, gameState.current, onScore, pointsPerAction); break;
        case 'arendelle': playArendelleGame(ctx, canvas, input); break;
        case 'ice_statues': playIceStatuesGame(ctx, canvas, input, gameState.current, onScore, pointsPerAction); break;
        case 'giant': playGiantGame(ctx, canvas, input); break;
        case 'polar': playPolarGame(ctx, canvas, input); break;
        case 'yeti': playYetiGame(ctx, canvas, input); break;
        case 'elf': playElfGame(ctx, canvas, input); break;
        case 'aurora_forge': playAuroraForgeGame(ctx, canvas, input, gameState.current, onScore, pointsPerAction); break;
        case 'snowmaiden': playSnowmaidenGame(ctx, canvas, input); break;
        case 'father_frost': playFatherFrostGame(ctx, canvas, input); break;
        case 'frost_dragon': playFrostDragonGame(ctx, canvas, input, gameState.current, onScore, pointsPerAction); break;
        case 'castle': playCastleGame(ctx, canvas, input); break;
      }

      // --- PIP CAMERA & WIFI RF VISUALIZER ---
      drawPipCamera(ctx, canvas, videoElement, input);

      animationId = requestAnimationFrame(render);
    };

    animationId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationId);
  }, [locationId, isPaused, pointsPerAction]);

  // ==========================================
  // HELPER: Backgrounds
  // ==========================================
  const drawBackground = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, id: string) => {
      const w = canvas.width;
      const h = canvas.height;

      if (id === 'home' || id === 'yeti' || id === 'arendelle') {
          // Handled by grid rendering, just fill base
          ctx.fillStyle = '#1e293b'; 
          ctx.fillRect(0,0,w,h);
      }
      else if (id === 'snowman') {
          ctx.fillStyle = '#bae6fd'; // Light Blue
          ctx.fillRect(0,0,w,h);
      }
      else if (id === 'narnia') {
          ctx.fillStyle = '#064e3b'; // Dark Green
          ctx.fillRect(0,0,w,h);
          // Ornament Pattern
          ctx.fillStyle = '#065f46';
          for(let i=0; i<w; i+=100) {
              ctx.beginPath();
              ctx.moveTo(i, h); ctx.lineTo(i+50, h-100); ctx.lineTo(i+100, h);
              ctx.fill();
          }
      }
      else if (id === 'troll') {
          ctx.fillStyle = '#374151'; // Dark Grey
          ctx.fillRect(0,0,w,h);
      }
      else if (id === 'giant' || id === 'polar') {
          ctx.fillStyle = '#ffffff'; // White
          ctx.fillRect(0,0,w,h);
      }
      else if (id === 'elf') {
          ctx.fillStyle = '#451a03'; // Brown
          ctx.fillRect(0,0,w,h);
      }
      else if (id === 'snowmaiden') {
           const grad = ctx.createRadialGradient(w/2, h/2, 10, w/2, h/2, w);
           grad.addColorStop(0, '#e0f2fe');
           grad.addColorStop(1, '#7dd3fc');
           ctx.fillStyle = grad;
           ctx.fillRect(0,0,w,h);
      }
      else if (id === 'father_frost') {
          ctx.fillStyle = '#14532d'; // Forest
          ctx.fillRect(0,0,w,h);
          // Trees
          ctx.fillStyle = '#052e16';
          for(let i=0; i<20; i++) {
              const x = (i * 150) % w;
              ctx.beginPath();
              ctx.moveTo(x, h); ctx.lineTo(x+30, h-200); ctx.lineTo(x+60, h);
              ctx.fill();
          }
      }
      else if (id === 'castle') {
          ctx.fillStyle = '#0f172a'; // Night
          ctx.fillRect(0,0,w,h);
          // Stars/Dots
          ctx.fillStyle = 'white';
          for(let i=0; i<50; i++) {
              ctx.fillRect(Math.random()*w, Math.random()*h, 2, 2);
          }
          // Ground
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(0, h-50, w, 50);
      }
  };

  // ==========================================
  // ==========================================
  // HELPER: Camera PIP & WiFi RF Visualizer
  // ==========================================
  const drawPipCamera = (
    ctx: CanvasRenderingContext2D, 
    canvas: HTMLCanvasElement, 
    video: HTMLVideoElement | null, 
    input: DetectedInput | null
  ) => {
    const camW = 160;
    const camH = 120;
    const pad = 10;
    const x = canvas.width - camW - pad;
    const y = pad + 60; // Below top bar

    if (video && video.videoWidth > 0 && input?.activeMode !== 'WIFI_ONLY') {
      ctx.save();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, camW, camH);
      ctx.beginPath();
      ctx.rect(x, y, camW, camH);
      ctx.clip();
      ctx.translate(x + camW, y);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, camW, camH);
      ctx.restore();
    } else if (input?.wifi?.connected || input?.activeMode === 'WIFI_ONLY') {
      // Draw WiFi CSI PiP Display when camera is off or in WiFi mode
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, camW, camH);
      ctx.strokeRect(x, y, camW, camH);

      // Grid
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.15)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + camW / 2, y); ctx.lineTo(x + camW / 2, y + camH);
      ctx.moveTo(x, y + camH / 2); ctx.lineTo(x + camW, y + camH / 2);
      ctx.stroke();

      // WiFi CSI 3D Header
      ctx.font = '10px monospace';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('📡 3D MAP (X,Y,Z)', x + 8, y + 14);

      // Mini Isometric 3D Room Projection
      const rx = Math.max(-1, Math.min(1, input.effectiveX));
      const ry = Math.max(0, Math.min(1, input.effectiveY ?? 0.5));
      const rz = Math.max(-1, Math.min(1, (input.effectiveZ ?? 0.5) * 2 - 1));

      const p3 = (ix: number, iy: number, iz: number): [number, number] => {
        const sx = x + camW / 2 + (ix * 0.85 - iz * 0.42) * 34;
        const sy = y + camH * 0.64 - iy * 36 + (ix * 0.18 + iz * 0.35) * 22;
        return [sx, sy];
      };

      // Floor square + ceiling corners
      const f0 = p3(-1, 0, -1), f1 = p3(1, 0, -1), f2 = p3(1, 0, 1), f3 = p3(-1, 0, 1);
      const t0 = p3(-1, 1, -1), t1 = p3(1, 1, -1), t2 = p3(1, 1, 1), t3 = p3(-1, 1, 1);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(f0[0], f0[1]); ctx.lineTo(f1[0], f1[1]); ctx.lineTo(f2[0], f2[1]); ctx.lineTo(f3[0], f3[1]); ctx.closePath();
      ctx.moveTo(t0[0], t0[1]); ctx.lineTo(t1[0], t1[1]); ctx.lineTo(t2[0], t2[1]); ctx.lineTo(t3[0], t3[1]); ctx.closePath();
      ctx.moveTo(f0[0], f0[1]); ctx.lineTo(t0[0], t0[1]);
      ctx.moveTo(f1[0], f1[1]); ctx.lineTo(t1[0], t1[1]);
      ctx.moveTo(f2[0], f2[1]); ctx.lineTo(t2[0], t2[1]);
      ctx.moveTo(f3[0], f3[1]); ctx.lineTo(t3[0], t3[1]);
      ctx.stroke();

      // Floor shadow & vertical height drop-line
      const [shX, shY] = p3(rx, 0, rz);
      const [px, py] = p3(rx, ry, rz);
      ctx.strokeStyle = '#4ade80';
      ctx.beginPath();
      ctx.moveTo(shX, shY);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();

      // Pulsing RF Waves
      const pulse = (Date.now() / 250) % 14;
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.5)';
      ctx.beginPath();
      ctx.arc(px, py, 4 + pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '8px monospace';
      ctx.fillText(
        `X:${rx.toFixed(1)} Y:${ry.toFixed(1)} Z:${(input.effectiveZ ?? 0.5).toFixed(1)}`,
        x + 8,
        y + camH - 5
      );
      ctx.restore();
    }
  };

  // ==========================================
  // GAME 1: HOME (Cleaning)
  // ==========================================
  const playHomeGame = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, input: DetectedInput | null) => {
      const grid = gameState.current.grid;
      // Grid generation already handles padding
      
      // Draw Grid
      grid.forEach((cell: any) => {
          if (cell.type === 'house') {
              ctx.fillStyle = '#ef4444'; // Red House
              ctx.fillRect(cell.x + 1, cell.y + 1, cell.w - 2, cell.h - 2);
              // Roof
              ctx.fillStyle = '#7f1d1d';
              ctx.beginPath();
              ctx.moveTo(cell.x, cell.y);
              ctx.lineTo(cell.x + cell.w/2, cell.y - 5);
              ctx.lineTo(cell.x + cell.w, cell.y);
              ctx.fill();
          } else if (cell.type === 'snow') {
              ctx.fillStyle = '#f8fafc'; // White Snow
              ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
          } else {
              ctx.fillStyle = '#64748b'; // Grey Road
              ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
          }
      });

      // User Hand as Shovel
      if (input?.landmarks && input.landmarks.length > 0) {
          input.landmarks.forEach((hand: any[]) => {
              const hx = (1 - hand[8].x) * canvas.width;
              const hy = hand[8].y * canvas.height;
              
              // Draw Shovel
              ctx.fillStyle = '#f59e0b';
              ctx.beginPath();
              ctx.arc(hx, hy, 20, 0, Math.PI*2);
              ctx.fill();
              ctx.fillStyle = '#78350f';
              ctx.fillRect(hx-4, hy, 8, 40); // Handle

              // Interaction
              grid.forEach((cell: any) => {
                  if (cell.type === 'snow') {
                      if (hx > cell.x && hx < cell.x + cell.w && hy > cell.y && hy < cell.y + cell.h) {
                          cell.type = 'cleared';
                          onScore(pointsPerAction);
                      }
                  }
              });
          });
      }

      // WiFi CSI 3D Real-Time RF Wave Shovel(s) — tracks 1 or multiple selected persons simultaneously!
      if ((input?.wifi?.connected || input?.activeMode === 'WIFI_ONLY') && (!input?.landmarks || input.landmarks.length === 0 || input.activeMode === 'HYBRID')) {
          const palette = ['#38bdf8', '#c084fc', '#fb7185', '#fbbf24'];
          const playersToDraw =
            input.trackedPlayers && input.trackedPlayers.length > 0
              ? input.trackedPlayers
              : [{ id: 1, x: input.effectiveX, y: input.effectiveY ?? 0.5, z: input.effectiveZ ?? 0.5, motion: input.motionEnergy, action: input.actionTriggered }];

          playersToDraw.forEach((tp, idx) => {
              const wx = ((tp.x + 1) / 2) * canvas.width;
              const wy = (1 - tp.y) * canvas.height;
              const proximityBoost = (1 - tp.z) * 28;
              const energyRadius = 22 + (tp.motion * 46) + proximityBoost;
              const color = palette[idx % palette.length];

              ctx.strokeStyle = color;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(wx, wy, energyRadius, 0, Math.PI * 2);
              ctx.stroke();
              ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
              ctx.fill();

              ctx.font = 'bold 13px monospace';
              ctx.fillStyle = '#fff';
              ctx.fillText(`P${tp.id}`, wx - 9, wy + 5);

              // Only clear snow on live human motion or close proximity (no stale drift)
              grid.forEach((cell: any) => {
                  if (cell.type === 'snow') {
                      const cx = cell.x + cell.w / 2;
                      const cy = cell.y + cell.h / 2;
                      const dist = Math.hypot(wx - cx, wy - cy);
                      if (dist < energyRadius + 14) {
                          cell.type = 'cleared';
                          onScore(pointsPerAction);
                      }
                  }
              });
          });
      }
  };

  // ==========================================
  // GAME 2: SNOWMAN (Shooter)
  // ==========================================
  const playSnowmanGame = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, input: DetectedInput | null) => {
      // Increased frequency (0.12) and max cap logic
      spawnObjects(canvas, 0.12, 'snowman'); 
      handleShooterLogic(ctx, canvas, input, '☃️', pointsPerAction);
  };

  // ==========================================
  // GAME 3: NARNIA (Eating)
  // ==========================================
  const playNarniaGame = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, input: DetectedInput | null) => {
      const paddingX = canvas.width * 0.15;
      const playWidth = canvas.width - (paddingX * 2);

      if (Math.random() < 0.08 && gameState.current.spawnedCount < gameState.current.maxSpawns) {
          gameState.current.spawnedCount++;
          const fruits = ['🍎', '🍇', '🍊', '🍌'];
          const f = fruits[Math.floor(Math.random() * fruits.length)];
          gameState.current.objects.push({
              x: Math.random() * (playWidth - 100) + paddingX + 50, // Padded Spawn
              y: -50,
              type: 'good',
              icon: f,
              speedY: Math.random() * 3 + 4, // Faster
              active: true
          });
      }
      handleFaceEatLogic(ctx, canvas, input, pointsPerAction);
  };

  // ==========================================
  // GAME 4: TROLL (Decoration)
  // ==========================================
  const playTrollGame = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, input: DetectedInput | null) => {
      const paddingX = canvas.width * 0.15;
      const playWidth = canvas.width - (paddingX * 2);

      // Layout
      const treeX = canvas.width / 2;
      const treeY = canvas.height / 2;
      const boxY = canvas.height - 150;

      // Draw Tree
      ctx.fillStyle = '#15803d'; // Green
      ctx.beginPath();
      ctx.moveTo(treeX, treeY - 200);
      ctx.lineTo(treeX - 150, treeY + 150);
      ctx.lineTo(treeX + 150, treeY + 150);
      ctx.fill();
      
      // Draw Box (Padded)
      ctx.fillStyle = '#78350f';
      ctx.fillRect(paddingX, boxY, playWidth, 150);
      ctx.fillStyle = '#fff';
      ctx.font = '20px Arial';
      ctx.fillText("Toys Box", paddingX + 20, boxY + 30);

      // Render already placed items (decorations)
      gameState.current.objects.forEach((obj: any) => {
          if (obj.isPlaced) {
              ctx.beginPath();
              ctx.arc(obj.x, obj.y, 10, 0, Math.PI*2); // Smaller radius on tree
              ctx.fillStyle = obj.color;
              ctx.fill();
          }
      });

      // Spawn Toys in box if low (active ones)
      const activeCount = gameState.current.objects.filter((o:any) => !o.isPlaced && o.active).length;
      if (activeCount < 4 && gameState.current.spawnedCount < gameState.current.maxSpawns) {
          gameState.current.spawnedCount++;
          gameState.current.objects.push({
              x: Math.random() * (playWidth - 100) + paddingX + 50,
              y: boxY + 75,
              r: 30,
              color: `hsl(${Math.random()*360}, 70%, 50%)`,
              active: true,
              isHeld: false,
              isPlaced: false
          });
      }

      handleDragDropLogic(ctx, canvas, input, (obj) => {
          // Check drop zone (Tree)
          const dist = Math.hypot(obj.x - treeX, obj.y - treeY);
          return dist < 120; // Within tree area
      }, (obj) => {
          if (!obj.isPlaced) {
            // Render Movable Toy
            ctx.beginPath();
            ctx.arc(obj.x, obj.y, obj.r, 0, Math.PI*2);
            ctx.fillStyle = obj.color;
            ctx.fill();
          }
      }, (obj) => {
          // Custom Drop Logic for Tree
          const dist = Math.hypot(obj.x - treeX, obj.y - treeY);
          if (dist < 120) {
              obj.isPlaced = true;
              obj.isHeld = false;
              obj.r = 10; // Shrink
              onScore(pointsPerAction);
              return true; // Consumed/Handled
          }
          return false;
      });
  };

  // ==========================================
  // GAME 5: ARENDELLE (Olaf Map)
  // ==========================================
  const playArendelleGame = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, input: DetectedInput | null) => {
      const grid = gameState.current.grid;
      const player = gameState.current.player;

      // Draw Map
      grid.forEach((cell: any) => {
          if (cell.type === 'house') {
              ctx.fillStyle = cell.interacted ? '#22c55e' : '#f43f5e'; // Green if visited, Red if not
              ctx.fillRect(cell.x + 1, cell.y + 1, cell.w - 2, cell.h - 2);
              if(!cell.interacted) {
                 ctx.font = '20px Arial';
                 ctx.fillStyle = 'white';
                 ctx.fillText('🏠', cell.x + cell.w/2 - 10, cell.y + cell.h/2 + 8);
              }
          } else {
              ctx.fillStyle = '#94a3b8'; // Grey Road
              ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
          }
      });

      // Draw Olaf
      ctx.font = '30px Arial';
      ctx.fillText('⛄', player.x - 15, player.y + 10);

      // Input Logic
      let dx = 0; 
      let dy = 0;
      let action = 'none'; // 'knock'

      if (input?.landmarks && input.landmarks.length > 0) {
          const hand = input.landmarks[0];
          const hx = (1 - hand[8].x) * canvas.width;
          const hy = hand[8].y * canvas.height;
          
          const cx = canvas.width / 2;
          const cy = canvas.height / 2;
          
          if (Math.abs(hx - cx) > 40) dx = (hx - cx) > 0 ? 1 : -1;
          if (Math.abs(hy - cy) > 40) dy = (hy - cy) > 0 ? 1 : -1;

          const g = input.gestures[0];
          if (g === GestureType.CLOSED_FIST) action = 'knock';

          // Control Stick Visual
          ctx.strokeStyle = 'rgba(255,255,255,0.3)';
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(hx, hy);
          ctx.stroke();
      } else if (input?.wifi?.connected || input?.activeMode === 'WIFI_ONLY') {
          if (Math.abs(input.effectiveX) > 0.12) dx = input.effectiveX > 0 ? 1 : -1;
          const ry = input.effectiveY ?? 0.5;
          // In canvas Y: negative moves UP, positive moves DOWN
          if (ry > 0.56) dy = -1;
          else if (ry < 0.44) dy = 1;
          if (input.actionTriggered || input.motionEnergy > 0.55) action = 'knock';
      }

      // Move Player
      player.x += dx * player.speed;
      player.y += dy * player.speed;
      
      // Bounds (Keep within safe area - 15% padding)
      const marginX = canvas.width * 0.15;
      const marginY = canvas.height * 0.1;
      player.x = Math.max(marginX, Math.min(canvas.width - marginX, player.x));
      player.y = Math.max(marginY, Math.min(canvas.height - marginY, player.y));

      // Check Interaction
      if (action !== 'none') {
          grid.forEach((cell: any) => {
              if (cell.type === 'house' && !cell.interacted) {
                  const dist = Math.hypot(player.x - (cell.x + cell.w/2), player.y - (cell.y + cell.h/2));
                  if (dist < cell.w) { // Near house
                       if (action === 'knock') {
                           cell.interacted = true;
                           onScore(pointsPerAction);
                           ctx.fillStyle = 'white';
                           ctx.font = '20px Arial';
                           ctx.fillText("Happy New Year!", player.x - 50, player.y - 20);
                       }
                  }
              }
          });
      }
  };

  // ==========================================
  // GAME 6: GIANT (Dodge & Collect)
  // ==========================================
  const playGiantGame = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, input: DetectedInput | null) => {
      const paddingX = canvas.width * 0.15;
      const playWidth = canvas.width - (paddingX * 2);

      const px = (0.5 + (input?.headX || 0) * 0.8) * canvas.width;
      const py = canvas.height - 100;

      // Draw Player Dot
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(px, py, 15, 0, Math.PI*2);
      ctx.fill();

      // Spawn Rocks & Stars
      if (Math.random() < 0.08 && gameState.current.spawnedCount < gameState.current.maxSpawns) {
          gameState.current.spawnedCount++;
          // More stars than rocks for better scoring potential
          const isRock = Math.random() > 0.6; // 40% rocks, 60% stars
          gameState.current.objects.push({
              x: Math.random() * (playWidth - 100) + paddingX + 50, // Padded Spawn
              y: -50,
              type: isRock ? 'rock' : 'star',
              speed: Math.random() * 6 + 6, // Faster falling
              active: true
          });
      }

      gameState.current.objects.forEach((obj: any) => {
          if (!obj.active) return;
          obj.y += obj.speed;

          if (obj.type === 'rock') {
              ctx.fillStyle = '#64748b';
              ctx.beginPath();
              ctx.arc(obj.x, obj.y, 25, 0, Math.PI*2);
              ctx.fill();
          } else {
              ctx.fillStyle = '#eab308';
              ctx.font = '40px Arial';
              ctx.fillText('⭐', obj.x - 20, obj.y);
          }

          // Collision
          const dist = Math.hypot(px - obj.x, py - obj.y);
          if (dist < 40) {
              obj.active = false;
              if (obj.type === 'rock') {
                  onScore(-10);
                  ctx.fillStyle = 'red';
                  ctx.fillRect(0,0,canvas.width, canvas.height); // Flash
              } else {
                  onScore(pointsPerAction);
              }
          }
      });
      gameState.current.objects = gameState.current.objects.filter((o:any) => o.y < canvas.height && o.active);
  };

  // ==========================================
  // GAME 7: POLAR (Fishing)
  // ==========================================
  const playPolarGame = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, input: DetectedInput | null) => {
      const state = gameState.current.player;
      
      const paddingX = canvas.width * 0.15;

      // Bucket Area - Left Center (Padded)
      const bucketW = 120;
      const bucketH = 100;
      const bucketX = paddingX + 20; 
      const bucketY = canvas.height / 2 - bucketH / 2;
      
      ctx.fillStyle = '#78350f';
      ctx.fillRect(bucketX, bucketY, bucketW, bucketH);
      ctx.fillStyle = '#fff';
      ctx.font = '20px Arial';
      ctx.fillText("Bucket", bucketX + 20, bucketY + bucketH/2);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.strokeRect(bucketX, bucketY, bucketW, bucketH);

      // Rod Position (Follows Index)
      let handX = 0, handY = 0;
      let gesture = GestureType.NONE;

      if (input?.landmarks && input.landmarks.length > 0) {
          handX = (1 - input.landmarks[0][8].x) * canvas.width;
          handY = input.landmarks[0][8].y * canvas.height;
          gesture = input.gestures[0];
      } else if (input?.wifi?.connected || input?.activeMode === 'WIFI_ONLY') {
          handX = ((input.effectiveX + 1) / 2) * canvas.width;
          handY = (1 - (input.effectiveY ?? 0.5)) * canvas.height;
          gesture = input.gestures[0];
          if (input.actionTriggered || input.motionEnergy > 0.5) gesture = GestureType.POINTING;
      }

      // State Machine
      if (state.state === 'IDLE') {
          ctx.fillStyle = '#000';
          ctx.fillText("Point ☝️ to Cast Rod", canvas.width/2 - 100, 100);
          if (gesture === GestureType.POINTING) {
              state.state = 'WAITING';
              state.timer = 60; // FIXED: 60 frames (approx 1 second)
              state.rodX = handX;
              state.rodY = handY;
          }
      } 
      else if (state.state === 'WAITING') {
          // Draw Line into water
          ctx.beginPath();
          ctx.moveTo(state.rodX, state.rodY);
          ctx.lineTo(state.rodX, canvas.height/2 + 50);
          ctx.strokeStyle = '#000';
          ctx.lineWidth = 1;
          ctx.stroke();
          
          ctx.fillStyle = '#64748b';
          const secondsLeft = Math.ceil(state.timer / 60);
          ctx.fillText(`Wait... ${secondsLeft}`, state.rodX + 20, state.rodY);

          state.timer--;
          if (state.timer <= 0) {
              state.state = 'BITE';
              state.timer = 120; // 2 seconds to react
          }
      }
      else if (state.state === 'BITE') {
          // Bobber / Splash
          ctx.beginPath();
          ctx.moveTo(state.rodX, state.rodY);
          ctx.lineTo(state.rodX, canvas.height/2 + 50);
          ctx.stroke();

          ctx.font = '50px Arial';
          ctx.fillText("💦 🐟", state.rodX - 25, canvas.height/2 + 50);
          ctx.fillStyle = 'red';
          ctx.fillText("PULL! (✌️)", canvas.width/2 - 50, 100);

          if (gesture === GestureType.VICTORY) {
              state.state = 'HOLDING';
              state.fish = { x: state.rodX, y: canvas.height/2 };
          }
          
          state.timer--;
          if (state.timer <= 0) {
              state.state = 'IDLE'; // Lost it
          }
      }
      else if (state.state === 'HOLDING') {
          // Fish stuck to hand
          ctx.font = '40px Arial';
          ctx.fillText("🐟", handX, handY);
          ctx.fillStyle = '#000';
          ctx.fillText("Put in Bucket (Left) ✋", canvas.width/2 - 150, 100);

          // Check bucket intersection
          if (handX > bucketX && handX < bucketX + bucketW && handY > bucketY && handY < bucketY + bucketH) {
             onScore(pointsPerAction);
             state.state = 'IDLE';
             // Feedback
             ctx.fillStyle = 'gold';
             ctx.fillText("+Pts", bucketX, bucketY - 20);
          }
      }
  };

  // ==========================================
  // GAME 8: YETI (Snowball Push)
  // ==========================================
  const playYetiGame = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, input: DetectedInput | null) => {
      const grid = gameState.current.grid;
      const ball = gameState.current.player;

      // Render Grid
      grid.forEach((cell: any) => {
          ctx.fillStyle = cell.type === 'ice' ? '#bae6fd' : '#f8fafc'; // Blue Ice vs White Snow
          ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
          ctx.strokeStyle = '#e2e8f0';
          ctx.strokeRect(cell.x, cell.y, cell.w, cell.h);
      });

      // Ball Control (Two hands average)
      if (input?.landmarks && input.landmarks.length > 0) {
          let avgX = 0, avgY = 0;
          let count = 0;
          input.landmarks.forEach((hand: any[]) => {
              avgX += (1 - hand[8].x) * canvas.width;
              avgY += hand[8].y * canvas.height;
              count++;
          });
          if (count > 0) {
              const targetX = avgX / count;
              const targetY = avgY / count;
              // Move ball towards hands
              ball.x += (targetX - ball.x) * 0.1;
              ball.y += (targetY - ball.y) * 0.1;
          }
      } else if (input?.wifi?.connected || input?.activeMode === 'WIFI_ONLY') {
          const targetX = ((input.effectiveX + 1) / 2) * canvas.width;
          const targetY = (1 - (input.effectiveY ?? 0.5)) * canvas.height;
          ball.x += (targetX - ball.x) * 0.78;
          ball.y += (targetY - ball.y) * 0.78;
      }

      // Draw Ball
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI*2);
      ctx.fillStyle = '#fff';
      ctx.shadowBlur = 10;
      ctx.shadowColor = 'black';
      ctx.fill();
      ctx.shadowBlur = 0;

      // Logic: Pass over white snow -> Turn blue -> Grow ball -> Score
      grid.forEach((cell: any) => {
          if (cell.type === 'snow') {
               const dist = Math.hypot(ball.x - (cell.x + cell.w/2), ball.y - (cell.y + cell.h/2));
               if (dist < ball.r) {
                   cell.type = 'ice';
                   ball.r += 0.5; // Grow
                   onScore(pointsPerAction / 5); // Small points per tile
               }
          }
      });
  };

  // ==========================================
  // GAME 9: ELF (Sorting)
  // ==========================================
  const playElfGame = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, input: DetectedInput | null) => {
      const paddingX = canvas.width * 0.15;
      const playWidth = canvas.width - (paddingX * 2);

      // Left Zone (Storage) - Padded
      ctx.fillStyle = '#b45309';
      ctx.fillRect(paddingX, 100, 150, canvas.height - 200);
      ctx.fillStyle = '#fff';
      ctx.fillText("Storage", paddingX + 20, 150);

      // Right Zone (Bag) - Padded
      const bagX = canvas.width - paddingX - 150;
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(bagX, 100, 150, canvas.height - 200);
      ctx.fillText("Santa Bag", bagX + 20, 150);

      // Spawn Presents in Storage
      if (gameState.current.objects.length < 3 && gameState.current.spawnedCount < gameState.current.maxSpawns) {
          gameState.current.spawnedCount++;
          gameState.current.objects.push({
              x: paddingX + 75,
              y: 200 + Math.random() * (canvas.height - 400),
              w: 50, h: 50,
              color: `hsl(${Math.random()*360}, 60%, 60%)`,
              active: true,
              isHeld: false
          });
      }

      handleDragDropLogic(ctx, canvas, input, (obj) => {
          // Drop in Bag?
          return obj.x > bagX;
      }, (obj) => {
          ctx.fillStyle = obj.color;
          ctx.fillRect(obj.x - obj.w/2, obj.y - obj.h/2, obj.w, obj.h);
          ctx.strokeStyle = 'gold';
          ctx.lineWidth = 2;
          ctx.strokeRect(obj.x - obj.w/2, obj.y - obj.h/2, obj.w, obj.h);
      });
  };

  // ==========================================
  // GAME 10: SNOWMAIDEN (Hair Brush)
  // ==========================================
  const playSnowmaidenGame = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, input: DetectedInput | null) => {
      // Render Head Mask on Player
      if (input?.faceLandmarks) {
          const headX = (0.5 + (input.headX || 0) * 0.8) * canvas.width;
          const headY = canvas.height / 2; 

          // Draw "Mask" (Snowmaiden crown)
          ctx.font = '100px Arial';
          ctx.textAlign = 'center';
          ctx.fillText("👸", headX, headY);

          // Hair segments (Long rects going down)
          if (!gameState.current.hair) {
              gameState.current.hair = Array.from({length: 10}).map((_, i) => ({
                   offset: (i - 5) * 15,
                   brushed: 0 
              }));
          }

          gameState.current.hair.forEach((strand: any) => {
              const hx = headX + strand.offset;
              const hy = headY + 50;
              
              ctx.fillStyle = strand.brushed > 100 ? '#fde047' : '#ca8a04'; // Shiny vs Dull
              ctx.fillRect(hx - 5, hy, 10, 300);
          });

          // Brush Logic (Hand intersection)
          if (input.landmarks && input.landmarks.length > 0) {
              const hand = input.landmarks[0];
              const hx = (1 - hand[8].x) * canvas.width;
              const hy = hand[8].y * canvas.height;

              // Draw Comb Emoji instead of Hand
              ctx.font = '60px Arial';
              ctx.fillText("🪮", hx, hy);

              gameState.current.hair.forEach((strand: any) => {
                  const strandX = headX + strand.offset;
                  if (Math.abs(hx - strandX) < 25 && hy > headY + 50 && hy < headY + 350) {
                      if (strand.brushed < 120) {
                          strand.brushed += 4; // Faster brushing
                          if (strand.brushed % 10 === 0) onScore(2); // More points
                      }
                  }
              });
          }
      }
  };

  // ==========================================
  // GAME 11: FATHER FROST (Lasso)
  // ==========================================
  const playFatherFrostGame = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, input: DetectedInput | null) => {
      spawnObjects(canvas, 0.08, 'reindeer');
      
      let cursorX = (gameState.current.cursor?.x || 0.5) * canvas.width;
      let cursorY = (gameState.current.cursor?.y || 0.5) * canvas.height;

      let isLassoing = false;
      if (input?.landmarks && input.landmarks.length > 0) {
          const hand = input.landmarks[0];
          const targetX = (1 - hand[8].x) * canvas.width;
          const targetY = hand[8].y * canvas.height;
          cursorX += (targetX - cursorX) * 0.2;
          cursorY += (targetY - cursorY) * 0.2;
          gameState.current.cursor = { x: cursorX / canvas.width, y: cursorY / canvas.height };

          if (input.gestures[0] === GestureType.OK_SIGN) isLassoing = true;
      } else if (input?.wifi?.connected || input?.activeMode === 'WIFI_ONLY') {
          const targetX = ((input.effectiveX + 1) / 2) * canvas.width;
          const targetY = (1 - (input.effectiveY ?? 0.5)) * canvas.height;
          cursorX += (targetX - cursorX) * 0.85;
          cursorY += (targetY - cursorY) * 0.85;
          gameState.current.cursor = { x: cursorX / canvas.width, y: cursorY / canvas.height };
          if (input.actionTriggered || input.motionEnergy > 0.55) isLassoing = true;
      }

      // Draw Lasso
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 3;
      if (isLassoing) {
          ctx.beginPath();
          ctx.ellipse(cursorX, cursorY, 60, 40, 0, 0, Math.PI*2);
          ctx.stroke();
      } else {
          ctx.beginPath();
          ctx.arc(cursorX, cursorY, 10, 0, Math.PI*2);
          ctx.stroke();
      }

      gameState.current.objects.forEach((obj: any) => {
          if (!obj.active) return;
          obj.y -= obj.speedY; 

          ctx.font = '60px Arial';
          ctx.fillText("🦌", obj.x, obj.y);

          if (isLassoing) {
              const dist = Math.hypot(cursorX - obj.x, cursorY - obj.y);
              if (dist < 60) {
                  obj.active = false;
                  onScore(pointsPerAction);
              }
          }

          if (obj.y < -50) obj.active = false;
      });
      gameState.current.objects = gameState.current.objects.filter((o:any) => o.active);
  };

  // ==========================================
  // GAME 12: CASTLE (Fireworks)
  // ==========================================
  const playCastleGame = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, input: DetectedInput | null) => {
      const paddingX = canvas.width * 0.15;
      const playWidth = canvas.width - (paddingX * 2);
      const maxX = canvas.width - paddingX;

      // Box at bottom (Padded)
      const boxH = 150;
      ctx.fillStyle = '#334155';
      ctx.fillRect(paddingX, canvas.height - boxH, playWidth, boxH);
      
      // Line
      const lineY = canvas.height / 2;
      ctx.strokeStyle = '#fbbf24';
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(paddingX, lineY);
      ctx.lineTo(maxX, lineY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fbbf24';
      ctx.fillText("Explode Above This Line (🖐️)", canvas.width/2, lineY - 20);

      if (gameState.current.objects.length < 3 && gameState.current.spawnedCount < gameState.current.maxSpawns) {
          gameState.current.spawnedCount++;
          gameState.current.objects.push({
              x: Math.random() * (playWidth - 100) + paddingX + 50,
              y: canvas.height - 75,
              r: 20,
              active: true,
              isHeld: false
          });
      }

      handleDragDropLogic(ctx, canvas, input, (obj) => {
          return obj.y < lineY;
      }, (obj) => {
          ctx.font = '40px Arial';
          ctx.fillText("🧨", obj.x, obj.y);
      }, (obj) => {
          if (obj.y < lineY) {
               obj.active = false;
               onScore(pointsPerAction);
               // Explosion
               ctx.fillStyle = '#facc15';
               ctx.beginPath();
               ctx.arc(obj.x, obj.y, 100, 0, Math.PI*2);
               ctx.fill();
               return true; // Consumed
          }
          return false;
      });
  };


  // ==========================================
  // UTILS & SHARED LOGIC
  // ==========================================
  
  const spawnObjects = (canvas: HTMLCanvasElement, chance: number, type: string) => {
      // Padded Spawning for general objects
      const paddingX = canvas.width * 0.15;
      const playWidth = canvas.width - (paddingX * 2);

      // Check fairness cap
      if (Math.random() < chance && 
          gameState.current.objects.length < 15 && 
          gameState.current.spawnedCount < gameState.current.maxSpawns) {
          
        gameState.current.spawnedCount++;
        gameState.current.objects.push({
            x: Math.random() * (playWidth - 100) + paddingX + 50, // Constrained X
            y: canvas.height + 50,
            speedY: Math.random() * 3 + 3, // Increased speed
            active: true
        });
      }
  };

  const handleShooterLogic = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, input: DetectedInput | null, icon: string, pts: number) => {
      const palette = ['#22d3ee', '#c084fc', '#fb7185', '#fbbf24'];
      const cursors: Array<{ x: number; y: number; shooting: boolean; label?: string; color: string }> = [];

      if (input?.landmarks && input.landmarks.length > 0) {
          let cursorX = (gameState.current.cursor?.x || 0.5) * canvas.width;
          let cursorY = (gameState.current.cursor?.y || 0.5) * canvas.height;
          const hand = input.landmarks[0];
          const targetX = (1 - hand[8].x) * canvas.width;
          const targetY = hand[8].y * canvas.height;
          cursorX += (targetX - cursorX) * 0.35;
          cursorY += (targetY - cursorY) * 0.35;
          gameState.current.cursor = { x: cursorX / canvas.width, y: cursorY / canvas.height };

          const g = input.gestures[0];
          const isShooting = g === GestureType.POINTING || g === GestureType.GUN || Boolean(input.relic?.boot || input.relic?.bootTap);
          cursors.push({ x: cursorX, y: cursorY, shooting: isShooting, color: isShooting ? 'red' : 'cyan' });
      } else if (input?.wifi?.connected || input?.activeMode === 'WIFI_ONLY') {
          const playersToAim =
            input.trackedPlayers && input.trackedPlayers.length > 0
              ? input.trackedPlayers
              : [{ id: 1, x: input.effectiveX, y: input.effectiveY ?? 0.5, z: input.effectiveZ ?? 0.5, motion: input.motionEnergy, action: input.actionTriggered }];

          playersToAim.forEach((tp, idx) => {
              const cx = ((tp.x + 1) / 2) * canvas.width;
              const cy = (1 - tp.y) * canvas.height;
              const shooting = tp.action || tp.motion > 0.55;
              cursors.push({
                  x: cx,
                  y: cy,
                  shooting,
                  label: `P${tp.id}`,
                  color: shooting ? '#ef4444' : palette[idx % palette.length],
              });
          });
      }

      cursors.forEach((c) => {
          ctx.strokeStyle = c.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(c.x, c.y, 22, 0, Math.PI * 2); ctx.stroke();
          if (c.shooting) {
              ctx.fillStyle = c.color;
              ctx.beginPath(); ctx.arc(c.x, c.y, 6, 0, Math.PI * 2); ctx.fill();
          }
          if (c.label) {
              ctx.font = 'bold 11px monospace';
              ctx.fillStyle = '#fff';
              ctx.fillText(c.label, c.x + 25, c.y + 4);
          }
      });

      gameState.current.objects.forEach((obj: any) => {
          if (!obj.active) return;
          obj.y -= obj.speedY;

          ctx.font = '60px Arial';
          ctx.fillText(icon, obj.x, obj.y);

          if (gameState.current.scoreCooldown <= 0) {
              for (const c of cursors) {
                  if (!c.shooting) continue;
                  const dist = Math.hypot(c.x - obj.x, c.y - obj.y);
                  if (dist < 55) {
                      obj.active = false;
                      onScore(pts);
                      gameState.current.scoreCooldown = 8;
                      ctx.fillStyle = 'orange';
                      ctx.beginPath(); ctx.arc(obj.x, obj.y, 60, 0, Math.PI * 2); ctx.fill();
                      break;
                  }
              }
          }
          if (obj.y < -50) obj.active = false;
      });
      if(gameState.current.scoreCooldown > 0) gameState.current.scoreCooldown--;
      gameState.current.objects = gameState.current.objects.filter((o:any) => o.active);
  };

  const handleFaceEatLogic = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, input: DetectedInput | null, pts: number) => {
      const playerX = (0.5 + (input?.headX || 0) * 0.8) * canvas.width;
      const playerY =
        input?.activeMode !== 'CAMERA_ONLY' && input?.wifi?.connected
          ? canvas.height * (0.86 - (input.effectiveY ?? 0.2) * 0.5)
          : canvas.height - 150;

      ctx.font = '60px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(input?.mouthOpen ? '😮' : '😐', playerX, playerY);

      gameState.current.objects.forEach((obj: any) => {
          if (!obj.active) return;
          obj.y += obj.speedY || 5;
          ctx.font = '40px Arial';
          ctx.fillText(obj.icon, obj.x, obj.y);

          const dist = Math.hypot(playerX - obj.x, playerY - obj.y);
          if (dist < 60) {
              if (input?.mouthOpen) {
                  obj.active = false;
                  onScore(pts);
                  ctx.fillStyle = 'lime';
                  ctx.fillText("Yum!", playerX, playerY - 60);
              }
          }
          if (obj.y > canvas.height) obj.active = false;
      });
      gameState.current.objects = gameState.current.objects.filter((o:any) => o.active);
  };

  const handleDragDropLogic = (
      ctx: CanvasRenderingContext2D, 
      canvas: HTMLCanvasElement, 
      input: DetectedInput | null,
      checkDropZone: (obj: any) => boolean,
      renderObj: (obj: any) => void,
      onDropCustom?: (obj: any) => boolean
  ) => {
      let handX = canvas.width/2, handY = canvas.height/2;
      let isGrabbing = false;
      let isOpen = false;

      if (input?.landmarks && input.landmarks.length > 0) {
          const hand = input.landmarks[0];
          handX = (1 - hand[8].x) * canvas.width;
          handY = hand[8].y * canvas.height;
          const g = input.gestures[0];
          if (g === GestureType.CLOSED_FIST || g === GestureType.OK_SIGN) isGrabbing = true;
          if (g === GestureType.OPEN_PALM) isOpen = true;
      } else if (input?.wifi?.connected || input?.activeMode === 'WIFI_ONLY') {
          handX = ((input.effectiveX + 1) / 2) * canvas.width;
          handY = (1 - (input.effectiveY ?? 0.5)) * canvas.height;
          if (input.actionTriggered || input.gestures[0] === GestureType.CLOSED_FIST) isGrabbing = true;
          if (input.gestures[0] === GestureType.OPEN_PALM || input.motionEnergy > 0.6) isOpen = true;
      }

      ctx.font = '30px Arial';
      ctx.fillText(isGrabbing ? '✊' : (isOpen ? '🖐️' : '☝️'), handX, handY);

      gameState.current.objects.forEach((obj: any) => {
          if (!obj.active) return;

          if (isGrabbing && !gameState.current.grabbedObject) {
              const dist = Math.hypot(handX - obj.x, handY - obj.y);
              if (dist < 50) {
                  obj.isHeld = true;
                  gameState.current.grabbedObject = obj;
              }
          }
          
          if (obj.isHeld) {
              obj.x = handX;
              obj.y = handY;
              
              if (isOpen) {
                  obj.isHeld = false;
                  gameState.current.grabbedObject = null;
                  
                  let consumed = false;
                  if (onDropCustom) {
                      consumed = onDropCustom(obj);
                  } 
                  if (!consumed && checkDropZone(obj)) {
                       obj.active = false;
                       onScore(pointsPerAction);
                  }
              }
          }

          renderObj(obj);
      });
      gameState.current.objects = gameState.current.objects.filter((o:any) => o.active || o.isPlaced);
  };

  return <canvas ref={canvasRef} className="absolute inset-0 z-10 w-full h-full" />;
};

export default MiniGameEngine;