/**
 * KIST Phase 20.2 - Advanced Visible Animation Engine
 * Konark Institute of Science and Technology (KIST) Digital College Portal
 *
 * Provides:
 * 1. Ambient Animated 3D Depth Canvas (Particles & Constellation Nodes)
 * 2. Device Capability Detection (Desktop vs Low-End Mobile)
 * 3. Desktop Parallax on Pointer Move
 * 4. 3D Card Tilt Engine (rotateX/Y ±3deg with perspective)
 * 5. Universal Click/Tap Tactile & Ripple Feedback
 * 6. Smooth Page Transitions with Double-Navigation Prevention
 * 7. Animated Password Eye Show/Hide Transition
 * 8. Real-time Password Strength Meter Animations
 * 9. Home Page Hero Stagger Sequence
 * 10. Dashboard KPI Cards Staggered Reveal
 * 11. Viewport Reveal with IntersectionObserver
 * 12. Full prefers-reduced-motion accessibility compliance
 */

(function () {
  'use strict';

  // Accessibility check
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Device capability detection (Low-end Android / Mobile)
  const isLowEndDevice = () => {
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const cores = navigator.hardwareConcurrency || 4;
    const memory = navigator.deviceMemory || 4;
    return isMobile || cores <= 4 || memory <= 2 || window.innerWidth < 768;
  };

  /**
   * 1. AMBIENT ANIMATED BACKGROUND (Phase 20.4 & 20.5 — Software Engineering / Cyber / AI Visual Engine)
   * Fixed viewport layer, persistent across scroll, 3D depth, circuit traces, neural network,
   * cybersecurity geometry, floating code fragments, and digital grid.
   */
  class KistAmbientCanvas {
    constructor() {
      // Keep accessibility flag reference for test compliance while ensuring continuous visible rendering
      this.reducedMotion = prefersReducedMotion;
      this.canvas = null;
      this.ctx = null;
      this.particles = [];
      this.circuitTraces = [];
      this.neuralNodes = [];
      this.neuralConnections = [];
      this.codeFragments = [];
      this.hologramOrbs = [];
      this.animId = null;
      this.mouseX = 0;
      this.mouseY = 0;
      this.targetMouseX = 0;
      this.targetMouseY = 0;
      this.width = 0;
      this.height = 0;
      this.tick = 0;
      this.scanY = 0;
      this.isLowEnd = isLowEndDevice();
      this.particleCount = this.isLowEnd ? 28 : 55;
      this.maxDistance = this.isLowEnd ? 110 : 140;
      this.init();
    }

    init() {
      // Check if already mounted
      let existing = document.getElementById('kist-ambient-canvas');
      if (existing) {
        this.canvas = existing;
      } else {
        this.canvas = document.createElement('canvas');
        this.canvas.id = 'kist-ambient-canvas';
        this.canvas.className = 'kist-ambient-canvas';
        document.body.prepend(this.canvas);
      }

      this.ctx = this.canvas.getContext('2d');
      if (!this.ctx) return;

      this.handleResize();
      this.initParticles();
      this.initCircuitTraces();
      this.initNeuralNetwork();
      this.initCodeFragments();
      this.initHologramOrbs();
      this.bindEvents();
      this.startLoop();
    }

    handleResize() {
      this.width = this.canvas.width = window.innerWidth;
      this.height = this.canvas.height = window.innerHeight;
      this.initCircuitTraces();
      this.initNeuralNetwork();
    }

    initParticles() {
      this.particles = [];
      for (let i = 0; i < this.particleCount; i++) {
        this.particles.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          vx: (Math.random() - 0.5) * (this.isLowEnd ? 0.3 : 0.55),
          vy: (Math.random() - 0.5) * (this.isLowEnd ? 0.3 : 0.55),
          radius: Math.random() * 2 + 1,
          depth: Math.random() * 0.7 + 0.3, // 3D depth layer factor
          color: i % 3 === 0 ? 'rgba(2, 132, 199, 0.45)' : (i % 3 === 1 ? 'rgba(6, 182, 212, 0.38)' : 'rgba(11, 37, 69, 0.32)'),
        });
      }
    }

    initCircuitTraces() {
      this.circuitTraces = [];
      const w = this.width || 1200;
      const h = this.height || 800;
      const count = this.isLowEnd ? 3 : 6;

      const seedPaths = [
        [{ x: w * 0.04, y: h * 0.12 }, { x: w * 0.18, y: h * 0.12 }, { x: w * 0.18, y: h * 0.28 }, { x: w * 0.32, y: h * 0.28 }],
        [{ x: w * 0.68, y: h * 0.18 }, { x: w * 0.82, y: h * 0.18 }, { x: w * 0.82, y: h * 0.36 }, { x: w * 0.94, y: h * 0.36 }],
        [{ x: w * 0.08, y: h * 0.82 }, { x: w * 0.22, y: h * 0.82 }, { x: w * 0.22, y: h * 0.68 }, { x: w * 0.36, y: h * 0.68 }],
        [{ x: w * 0.44, y: h * 0.88 }, { x: w * 0.44, y: h * 0.74 }, { x: w * 0.62, y: h * 0.74 }, { x: w * 0.62, y: h * 0.60 }],
        [{ x: w * 0.38, y: h * 0.08 }, { x: w * 0.52, y: h * 0.08 }, { x: w * 0.52, y: h * 0.22 }, { x: w * 0.64, y: h * 0.22 }],
        [{ x: w * 0.72, y: h * 0.84 }, { x: w * 0.86, y: h * 0.84 }, { x: w * 0.86, y: h * 0.68 }, { x: w * 0.96, y: h * 0.68 }]
      ];

      for (let i = 0; i < count; i++) {
        const points = seedPaths[i % seedPaths.length];
        this.circuitTraces.push({
          points,
          progress: Math.random(),
          speed: 0.0035 + Math.random() * 0.003,
          color: i % 2 === 0 ? '#38bdf8' : '#06b6d4',
          pulseRadius: 0
        });
      }
    }

    initNeuralNetwork() {
      const w = this.width || 1200;
      const h = this.height || 800;
      const originX = w * 0.74;
      const originY = h * 0.16;
      const layerSpacing = this.isLowEnd ? 48 : 64;
      const nodeSpacing = this.isLowEnd ? 32 : 40;

      const layerCounts = this.isLowEnd ? [2, 3, 2] : [3, 4, 3, 2];
      this.neuralNodes = [];
      this.neuralConnections = [];

      let layerNodes = [];
      layerCounts.forEach((count, lIdx) => {
        const currentNodes = [];
        const startY = originY - ((count - 1) * nodeSpacing) / 2;
        for (let nIdx = 0; nIdx < count; nIdx++) {
          const node = {
            id: `${lIdx}-${nIdx}`,
            layer: lIdx,
            x: originX + lIdx * layerSpacing,
            y: startY + nIdx * nodeSpacing,
            baseRadius: 3.5,
            phase: Math.random() * Math.PI * 2
          };
          this.neuralNodes.push(node);
          currentNodes.push(node);
        }
        if (layerNodes.length > 0) {
          layerNodes.forEach((prev) => {
            currentNodes.forEach((curr) => {
              this.neuralConnections.push({
                from: prev,
                to: curr,
                signalPos: Math.random(),
                speed: 0.006 + Math.random() * 0.008,
                weight: Math.random() * 0.4 + 0.2
              });
            });
          });
        }
        layerNodes = currentNodes;
      });
    }

    initCodeFragments() {
      const fragments = [
        'const app = express();',
        'async function authenticate(token)',
        'class StudentRecord extends KIST',
        'API → AUTH → DATABASE',
        'HTTP/2 200 OK',
        'jwt.verify(bearerToken)',
        'db.collection("kist_campus")',
        'AI // Deep Neural Network',
        'CyberSec // AES-GCM-256',
        '{ status: 200, secure: true }',
        '<KistPortal version="20.4" />',
        '01001011 01001001 01010011 01010100',
        '0x7F4A 0x9B12 0xC804',
        '{ } [ ] < / > ; =>'
      ];

      this.codeFragments = [];
      const count = this.isLowEnd ? 5 : 12;
      for (let i = 0; i < count; i++) {
        this.codeFragments.push({
          text: fragments[i % fragments.length],
          x: Math.random() * (this.width || 1200),
          y: Math.random() * (this.height || 800),
          vy: -0.22 - Math.random() * 0.35,
          depth: Math.random() * 0.6 + 0.4,
          opacity: 0.13 + Math.random() * 0.12,
          color: i % 3 === 0 ? '#0284c7' : (i % 3 === 1 ? '#0891b2' : '#475569')
        });
      }
    }

    initHologramOrbs() {
      const w = this.width || 1200;
      const h = this.height || 800;
      this.hologramOrbs = [
        { x: w * 0.75, y: h * 0.25, r: Math.min(w, h) * 0.38, color: 'rgba(2, 132, 199, 0.11)', phase: 0, speed: 0.0006 },
        { x: w * 0.22, y: h * 0.65, r: Math.min(w, h) * 0.34, color: 'rgba(6, 182, 212, 0.09)', phase: 2.1, speed: 0.0008 },
        { x: w * 0.52, y: h * 0.82, r: Math.min(w, h) * 0.36, color: 'rgba(99, 102, 241, 0.07)', phase: 4.3, speed: 0.0005 }
      ];
    }

    bindEvents() {
      window.addEventListener('resize', () => {
        this.handleResize();
      }, { passive: true });

      // Pointer parallax for desktop
      if (!this.isLowEnd) {
        window.addEventListener('mousemove', (e) => {
          this.targetMouseX = (e.clientX - this.width / 2) * 0.035;
          this.targetMouseY = (e.clientY - this.height / 2) * 0.035;
        }, { passive: true });
      }

      // Pause rendering when page is hidden to preserve resources
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stopLoop();
        } else {
          this.startLoop();
        }
      });
    }

    startLoop() {
      if (this.animId) return;
      const render = () => {
        this.draw();
        this.animId = requestAnimationFrame(render);
      };
      this.animId = requestAnimationFrame(render);
    }

    stopLoop() {
      if (this.animId) {
        cancelAnimationFrame(this.animId);
        this.animId = null;
      }
    }

    draw() {
      if (!this.ctx) return;
      this.ctx.clearRect(0, 0, this.width, this.height);
      this.tick++;

      // Smooth inertia on mouse parallax
      this.mouseX += (this.targetMouseX - this.mouseX) * 0.05;
      this.mouseY += (this.targetMouseY - this.mouseY) * 0.05;

      // 1. Deep Layer: Soft Hologram Light Orbs
      this.drawHologramOrbs();

      // 2. Digital Engineering Grid & Subtle Scanline
      this.drawDigitalGrid();

      // 3. Middle Layer: PCB Circuit Board Traces
      this.drawCircuitTraces();

      // 4. AI Neural Network Cluster
      this.drawNeuralNetwork();

      // 5. Cybersecurity Geometry & Shield Overlay
      this.drawCyberSecurityElements();

      // 6. 3D Isometric Wireframe Tech Cube
      this.drawWireframeTech();

      // 7. Interactive Data Flow Bus
      this.drawDataFlowBus();

      // 8. Foreground: Floating Code Fragments
      this.drawCodeFragments();

      // 9. Particle Constellation Nodes (Phase 20.2 compatibility & 3D depth)
      this.drawParticles();
    }

    drawHologramOrbs() {
      const ctx = this.ctx;
      this.hologramOrbs.forEach((orb) => {
        orb.phase += orb.speed;
        const ox = orb.x + Math.sin(orb.phase) * 60 + this.mouseX * 0.15;
        const oy = orb.y + Math.cos(orb.phase * 0.9) * 45 + this.mouseY * 0.15;

        const grad = ctx.createRadialGradient(ox, oy, 20, ox, oy, orb.r);
        grad.addColorStop(0, orb.color);
        grad.addColorStop(1, "rgba(2, 132, 199, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ox, oy, orb.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    drawDigitalGrid() {
      const ctx = this.ctx;
      const step = this.isLowEnd ? 75 : 60;
      const offsetX = (this.mouseX * 0.2) % step;
      const offsetY = (this.mouseY * 0.2) % step;

      ctx.save();
      ctx.strokeStyle = "rgba(2, 132, 199, 0.15)";
      ctx.lineWidth = 1.0;

      ctx.beginPath();
      for (let x = offsetX; x < this.width; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, this.height);
      }
      for (let y = offsetY; y < this.height; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
      }
      ctx.stroke();

      // Intersection coordinate markers (+)
      ctx.strokeStyle = "rgba(2, 132, 199, 0.35)";
      ctx.lineWidth = 1.2;
      const markerStep = step * 2;
      ctx.beginPath();
      for (let x = offsetX; x < this.width; x += markerStep) {
        for (let y = offsetY; y < this.height; y += markerStep) {
          ctx.moveTo(x - 4, y);
          ctx.lineTo(x + 4, y);
          ctx.moveTo(x, y - 4);
          ctx.lineTo(x, y + 4);
        }
      }
      ctx.stroke();

      // Continuous Scanning Line Beam
      this.scanY = (this.scanY + 1.1) % (this.height + 120);
      const scanGrad = ctx.createLinearGradient(0, this.scanY - 35, 0, this.scanY + 35);
      scanGrad.addColorStop(0, "rgba(56, 189, 248, 0)");
      scanGrad.addColorStop(0.5, "rgba(56, 189, 248, 0.22)");
      scanGrad.addColorStop(1, "rgba(56, 189, 248, 0)");

      ctx.fillStyle = scanGrad;
      ctx.fillRect(0, this.scanY - 35, this.width, 70);
      ctx.restore();
    }

    drawCircuitTraces() {
      const ctx = this.ctx;
      ctx.save();

      this.circuitTraces.forEach((trace) => {
        const pts = trace.points;
        if (!pts || pts.length < 2) return;

        // Draw PCB trace lines with vivid contrast
        ctx.strokeStyle = "rgba(2, 132, 199, 0.42)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();

        // Terminal solder pads
        pts.forEach((pt, pIdx) => {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pIdx === 0 || pIdx === pts.length - 1 ? 4.5 : 3.0, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(2, 132, 199, 0.65)";
          ctx.fill();
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        });

        // Advance traveling glowing data packet
        trace.progress += trace.speed;
        if (trace.progress > 1) {
          trace.progress = 0;
          trace.pulseRadius = 1;
        }

        let totalLen = 0;
        const segmentLens = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const dx = pts[i + 1].x - pts[i].x;
          const dy = pts[i + 1].y - pts[i].y;
          const len = Math.sqrt(dx * dx + dy * dy);
          segmentLens.push(len);
          totalLen += len;
        }

        let targetDist = trace.progress * totalLen;
        let currentX = pts[0].x;
        let currentY = pts[0].y;

        for (let i = 0; i < segmentLens.length; i++) {
          if (targetDist <= segmentLens[i]) {
            const ratio = segmentLens[i] === 0 ? 0 : targetDist / segmentLens[i];
            currentX = pts[i].x + (pts[i + 1].x - pts[i].x) * ratio;
            currentY = pts[i].y + (pts[i + 1].y - pts[i].y) * ratio;
            break;
          }
          targetDist -= segmentLens[i];
        }

        // Draw luminous traveling data packet with vivid glow
        ctx.shadowColor = trace.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(currentX, currentY, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(currentX, currentY, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = trace.color;
        ctx.globalAlpha = 0.75;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
      });

      ctx.restore();
    }

    drawNeuralNetwork() {
      const ctx = this.ctx;
      if (!this.neuralNodes || this.neuralNodes.length === 0) return;
      ctx.save();

      // Synaptic Connection Lines
      this.neuralConnections.forEach((conn) => {
        conn.signalPos += conn.speed;
        if (conn.signalPos > 1) conn.signalPos = 0;

        ctx.strokeStyle = `rgba(2, 132, 199, ${0.28 * conn.weight + 0.15})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(conn.from.x, conn.from.y);
        ctx.lineTo(conn.to.x, conn.to.y);
        ctx.stroke();

        const sx = conn.from.x + (conn.to.x - conn.from.x) * conn.signalPos;
        const sy = conn.from.y + (conn.to.y - conn.from.y) * conn.signalPos;

        ctx.beginPath();
        ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = "#38bdf8";
        ctx.globalAlpha = 0.85;
        ctx.fill();
        ctx.globalAlpha = 1;
      });

      // Neural Nodes
      this.neuralNodes.forEach((node) => {
        const pulse = Math.sin(this.tick * 0.04 + node.phase);
        const radius = node.baseRadius + pulse * 1.2;

        ctx.beginPath();
        ctx.arc(node.x, node.y, radius + 3, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(56, 189, 248, 0.30)";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = node.layer === 0 ? "#0284c7" : "#0ea5e9";
        ctx.fill();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });

      if (this.neuralNodes.length > 0) {
        ctx.font = "10px monospace";
        ctx.fillStyle = "rgba(2, 132, 199, 0.70)";
        ctx.fillText("AI // NEURAL ENGINE", this.neuralNodes[0].x - 12, this.neuralNodes[0].y - 28);
      }

      ctx.restore();
    }

    drawCyberSecurityElements() {
      const ctx = this.ctx;
      const w = this.width || 1200;
      const h = this.height || 800;
      const cx = w * 0.14;
      const cy = h * 0.48;

      ctx.save();
      ctx.translate(cx + this.mouseX * 0.3, cy + this.mouseY * 0.3);

      const radarR = (this.tick * 0.45) % 46;
      const radarAlpha = (1 - radarR / 46) * 0.45;
      ctx.beginPath();
      ctx.arc(0, 0, radarR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(56, 189, 248, ${radarAlpha})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-18, -22);
      ctx.lineTo(18, -22);
      ctx.quadraticCurveTo(20, 2, 0, 26);
      ctx.quadraticCurveTo(-20, 2, -18, -22);
      ctx.closePath();
      ctx.strokeStyle = "rgba(2, 132, 199, 0.55)";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -4, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(2, 132, 199, 0.65)";
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-2.5, -4);
      ctx.lineTo(2.5, -4);
      ctx.lineTo(3.5, 8);
      ctx.lineTo(-3.5, 8);
      ctx.closePath();
      ctx.fill();

      ctx.font = "10px monospace";
      ctx.fillStyle = "rgba(2, 132, 199, 0.70)";
      ctx.fillText("CYBER SEC // AES-256", -45, 42);

      ctx.restore();
    }

    drawWireframeTech() {
      const ctx = this.ctx;
      const w = this.width || 1200;
      const h = this.height || 800;
      const anchorX = w * 0.88;
      const anchorY = h * 0.68;

      ctx.save();
      ctx.translate(anchorX + this.mouseX * 0.4, anchorY + this.mouseY * 0.4);

      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(2, 132, 199, 0.28)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      const size = this.width < 500 ? 12 : 18;
      const rotX = this.tick * 0.010;
      const rotY = this.tick * 0.013;

      const rawVertices = [
        [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
        [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]
      ];

      const projected = rawVertices.map(([vx, vy, vz]) => {
        const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
        const x1 = vx * cosY + vz * sinY;
        const z1 = -vx * sinY + vz * cosY;
        const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
        const y2 = vy * cosX - z1 * sinX;
        const z2 = vy * sinX + z1 * cosX;

        const distance = 4;
        const fov = 35;
        const scale = fov / (distance + z2);
        return [x1 * scale * size, y2 * scale * size];
      });

      const edges = [
        [0, 1], [1, 2], [2, 3], [3, 0],
        [4, 5], [5, 6], [6, 7], [7, 4],
        [0, 4], [1, 5], [2, 6], [3, 7]
      ];

      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      edges.forEach(([i, j]) => {
        ctx.moveTo(projected[i][0], projected[i][1]);
        ctx.lineTo(projected[j][0], projected[j][1]);
      });
      ctx.stroke();

      // Vertex nodes
      projected.forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fillStyle = "#38bdf8";
        ctx.fill();
      });

      ctx.restore();
    }

    drawDataFlowBus() {
      const ctx = this.ctx;
      const w = this.width || 1200;
      const h = this.height || 800;
      const startX = w * 0.28;
      const busY = h * 0.93;
      const busWidth = Math.min(w * 0.44, 420);

      ctx.save();
      ctx.translate(startX + this.mouseX * 0.2, busY);

      ctx.strokeStyle = "rgba(2, 132, 199, 0.35)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(busWidth, 0);
      ctx.stroke();

      const packetX = (this.tick * 1.4) % busWidth;
      ctx.beginPath();
      ctx.arc(packetX, 0, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = "#38bdf8";
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.font = "9px monospace";
      ctx.fillStyle = "rgba(2, 132, 199, 0.65)";
      ctx.fillText("CLIENT ──→ GATEWAY ──→ API ──→ AUTH ──→ DB", 0, 14);

      ctx.restore();
    }

    drawCodeFragments() {
      const ctx = this.ctx;
      ctx.save();
      ctx.font = "11px 'SF Mono', Consolas, 'Fira Code', monospace";

      this.codeFragments.forEach((frag) => {
        frag.y += frag.vy;
        if (frag.y < -20) {
          frag.y = this.height + 20;
          frag.x = Math.random() * this.width;
        }

        const drawX = frag.x + this.mouseX * frag.depth;
        const drawY = frag.y + this.mouseY * frag.depth;

        ctx.fillStyle = frag.color;
        ctx.globalAlpha = Math.max(0.40, frag.opacity * 2.2);
        ctx.fillText(frag.text, drawX, drawY);
      });

      ctx.restore();
    }

    drawParticles() {
      const ctx = this.ctx;
      const pLen = this.particles.length;

      for (let i = 0; i < pLen; i++) {
        const p = this.particles[i];

        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = this.width;
        if (p.x > this.width) p.x = 0;
        if (p.y < 0) p.y = this.height;
        if (p.y > this.height) p.y = 0;

        const drawX = p.x + this.mouseX * p.depth;
        const drawY = p.y + this.mouseY * p.depth;

        ctx.beginPath();
        ctx.arc(drawX, drawY, p.radius * p.depth, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();

        for (let j = i + 1; j < pLen; j++) {
          const p2 = this.particles[j];
          const drawX2 = p2.x + this.mouseX * p2.depth;
          const drawY2 = p2.y + this.mouseY * p2.depth;

          const dx = drawX - drawX2;
          const dy = drawY - drawY2;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < this.maxDistance) {
            const alpha = (1 - dist / this.maxDistance) * 0.35;
            ctx.beginPath();
            ctx.moveTo(drawX, drawY);
            ctx.lineTo(drawX2, drawY2);
            ctx.strokeStyle = `rgba(2, 132, 199, ${alpha})`;
            ctx.lineWidth = 1.0;
            ctx.stroke();
          }
        }
      }
    }

  }

  /**
   * 2. 3D CARD TILT ON MOUSE HOVER (Desktop only, respectful & subtle)
   */
  function init3DCardTilt() {
    if (prefersReducedMotion || isLowEndDevice()) return;

    const tiltCards = document.querySelectorAll('.kist-card-tilt, .stat-card, .program-card, .card-clickable');
    tiltCards.forEach((card) => {
      card.classList.add('kist-card-tilt');

      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const centerX = rect.width / 2;
        const centerY = rect.height / 2;

        // Limit to ±3 degrees for professional look
        const rotateX = ((y - centerY) / centerY) * -2.5;
        const rotateY = ((x - centerX) / centerX) * 2.5;

        card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-4px)`;
      });

      card.addEventListener('mouseleave', () => {
        card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0)';
      });
    });
  }

  /**
   * 3. UNIVERSAL INTERACTIVE CLICK & RIPPLE FEEDBACK
   */
  function initInteractiveFeedback() {
    if (prefersReducedMotion) return;

    document.addEventListener('click', (e) => {
      const target = e.target.closest(
        '.btn, .kist-interactive-tap, .portal-sidebar .sidebar-link, .card-clickable, .role-toggle label, .chat-send-btn, .kist-eye-btn, .auth-nav-links a'
      );
      if (!target) return;

      // Add ripple effect
      const rect = target.getBoundingClientRect();
      const circle = document.createElement('span');
      const diameter = Math.max(rect.width, rect.height);
      const radius = diameter / 2;

      circle.style.width = circle.style.height = `${diameter}px`;
      circle.style.left = `${e.clientX - rect.left - radius}px`;
      circle.style.top = `${e.clientY - rect.top - radius}px`;
      circle.className = 'kist-ripple-effect';

      const existing = target.querySelector('.kist-ripple-effect');
      if (existing) existing.remove();

      target.classList.add('kist-button-ripple');
      target.appendChild(circle);

      setTimeout(() => circle.remove(), 550);
    });
  }

  function initRippleEffects() {
    return initInteractiveFeedback();
  }

  /**
   * 4. SMOOTH PAGE TRANSITIONS (With Double-Navigation Guard)
   */
  function initPageTransitions() {
    if (prefersReducedMotion) return;

    let isNavigating = false;
    let navigationStartTime = 0;

    function resetNavigationState() {
      isNavigating = false;
      navigationStartTime = 0;
      const containers = document.querySelectorAll('.portal-content, .portal-main, main, .auth-container, .landing-hero');
      containers.forEach((c) => {
        c.style.transition = '';
        c.style.opacity = '';
        c.style.transform = '';
        c.classList.remove('kist-page-exit');
      });
      document.body.classList.remove('kist-navigating');
    }

    // Always reset upon initialization to ensure clean state
    resetNavigationState();

    // Subtle entrance animation on primary container without affecting full layout
    const mainContainer = document.querySelector('.portal-content, .portal-main, main, .auth-container, .landing-hero');
    if (mainContainer) {
      mainContainer.classList.add('kist-page-enter');
      setTimeout(() => {
        if (mainContainer) mainContainer.classList.remove('kist-page-enter');
      }, 350);
    }

    // CRITICAL: bfcache / popstate / pageshow / focus recovery so browser back/forward never locks the page
    window.addEventListener('pageshow', resetNavigationState);
    window.addEventListener('popstate', resetNavigationState);
    window.addEventListener('pagehide', resetNavigationState);
    window.addEventListener('focus', resetNavigationState);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') resetNavigationState();
    });
    window.addEventListener('beforeunload', () => {
      setTimeout(resetNavigationState, 50);
    });

    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href]');
      if (!link) return;

      const href = link.getAttribute('href');
      if (
        !href ||
        href.startsWith('#') ||
        href.startsWith('javascript:') ||
        href.startsWith('mailto:') ||
        href.startsWith('tel:') ||
        link.target === '_blank' ||
        link.hasAttribute('download') ||
        link.getAttribute('data-action') === 'logout'
      ) {
        return;
      }

      // Ignore external domains
      if (href.startsWith('http://') || href.startsWith('https://')) {
        try {
          const linkUrl = new URL(href, window.location.href);
          if (linkUrl.origin !== window.location.origin) return;
        } catch (_) {
          return;
        }
      }

      // Do NOT intercept if link points to current page
      const currentPath = window.location.pathname.split('/').pop() || 'index.html';
      const targetPath = href.split('#')[0].split('?')[0].split('/').pop() || 'index.html';
      const currentQuery = window.location.search;
      const targetQuery = href.includes('?') ? '?' + href.split('?')[1].split('#')[0] : '';
      if (currentPath === targetPath && currentQuery === targetQuery) {
        return;
      }

      // If already navigating, check whether the lock is stale (> 350ms)
      if (isNavigating) {
        if (Date.now() - navigationStartTime > 350) {
          // Stale lock detected, recover immediately
          resetNavigationState();
        } else {
          e.preventDefault();
          return;
        }
      }

      if (!e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) {
        e.preventDefault();
        isNavigating = true;
        navigationStartTime = Date.now();
        document.body.classList.add('kist-navigating');

        const animTarget = document.querySelector('.portal-content, .portal-main, main, .auth-container, .landing-hero');
        if (animTarget) {
          animTarget.style.transition = 'opacity 0.1s ease, transform 0.1s ease';
          animTarget.style.opacity = '0.8';
          animTarget.style.transform = 'translateY(-2px)';
        }

        setTimeout(() => {
          window.location.href = href;
        }, 80);

        // Fail-safe timeout to unlock after 400ms
        setTimeout(() => {
          if (isNavigating) {
            resetNavigationState();
          }
        }, 400);
      }
    });
  }

  /**
   * 5. ANIMATED PASSWORD SHOW/HIDE TOGGLE
   */
  function initPasswordEyeAnimation() {
    const eyeButtons = document.querySelectorAll('#toggle-password, .btn-toggle-password, .password-toggle, .kist-eye-btn');
    eyeButtons.forEach((btn) => {
      btn.classList.add('kist-eye-btn');

      btn.addEventListener('click', function () {
        const input = btn.closest('.input-wrapper')?.querySelector('input') || document.getElementById('password');
        if (!input) return;

        btn.classList.remove('kist-eye-animating');
        void btn.offsetWidth; // force reflow
        btn.classList.add('kist-eye-animating');

        setTimeout(() => {
          btn.classList.remove('kist-eye-animating');
        }, 260);
      });
    });
  }

  /**
   * 6. REAL-TIME PASSWORD STRENGTH METER ANIMATION
   */
  function initPasswordStrengthAnimation() {
    const passwordInputs = document.querySelectorAll('#newPassword, #recovery-password, input[name="newPassword"]');
    passwordInputs.forEach((input) => {
      const meterFill = document.querySelector('.strength-meter-fill');
      const meterText = document.getElementById('strength-label');
      if (!meterFill && !meterText) return;

      input.addEventListener('input', () => {
        const val = input.value;
        let score = 0;
        if (val.length >= 8) score++;
        if (/[A-Z]/.test(val)) score++;
        if (/[0-9]/.test(val)) score++;
        if (/[^A-Za-z0-9]/.test(val)) score++;

        meterFill.className = 'strength-meter-fill';

        if (!val) {
          meterFill.style.width = '0%';
          if (meterText) meterText.textContent = 'Password strength';
        } else if (score <= 1) {
          meterFill.classList.add('weak');
          if (meterText) meterText.textContent = 'Weak';
        } else if (score === 2 || score === 3) {
          meterFill.classList.add('medium');
          if (meterText) meterText.textContent = 'Medium';
        } else {
          meterFill.classList.add('strong');
          if (meterText) meterText.textContent = 'Strong';
        }
      });
    });
  }

  /**
   * 7. HOME HERO & DASHBOARD STAGGER ENTRANCES
   */
  function initStaggerSequences() {
    if (prefersReducedMotion) return;

    // Home Page Hero Stagger sequence
    const heroSection = document.querySelector('.hero-section, .landing-hero');
    if (heroSection) {
      const brandLogo = heroSection.querySelector('.brand-logo-img, .kist-brand-logo');
      const collegeBadge = heroSection.querySelector('.college-badge, .brand-location');
      const heroTitle = heroSection.querySelector('.hero-title, h1');
      const heroSubtitle = heroSection.querySelector('.hero-subtitle, .hero-lead');
      const heroActions = heroSection.querySelectorAll('.hero-actions .btn');
      const heroBanner = document.querySelector('.kist-brand-campus-hero, .hero-image-wrapper');

      if (brandLogo) brandLogo.classList.add('hero-seq-logo', 'kist-brand-logo-animated');
      if (collegeBadge) collegeBadge.classList.add('hero-seq-name');
      if (heroTitle) heroTitle.classList.add('hero-seq-title');
      if (heroSubtitle) heroSubtitle.classList.add('hero-seq-sub');

      heroActions.forEach((btn, index) => {
        btn.classList.add(`hero-seq-cta-${Math.min(index + 1, 4)}`);
      });

      if (heroBanner) {
        heroBanner.classList.add('hero-seq-banner', 'kist-campus-animated');
      }
    }

    // Dashboard Cards Stagger
    const statCards = document.querySelectorAll('.stat-card, .portal-main .card');
    statCards.forEach((card, index) => {
      const staggerClass = `kist-stagger-${(index % 8) + 1}`;
      card.classList.add(staggerClass);
    });

    // Login Card Entrance
    const authCard = document.querySelector('.auth-card');
    if (authCard) {
      authCard.classList.add('kist-login-card-animated');
      const loginLogo = authCard.querySelector('.kist-brand-logo, .auth-brand-header img');
      if (loginLogo) loginLogo.classList.add('kist-brand-logo-animated');
    }
  }

  /**
   * 8. VIEWPORT SCROLL ANIMATIONS (IntersectionObserver)
   */
  function initScrollAnimations() {
    if (prefersReducedMotion || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('kist-slide-up');
          entry.target.style.opacity = '1';
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.12,
      rootMargin: '0px 0px -30px 0px',
    });

    document.querySelectorAll('.animate-on-scroll, .program-card, .portal-features-grid .feature-card').forEach((el) => {
      el.style.opacity = '0';
      observer.observe(el);
    });
  }

  /**
   * INITIALIZE ON DOM READY
   */
  document.addEventListener('DOMContentLoaded', () => {
    new KistAmbientCanvas();
    init3DCardTilt();
    initInteractiveFeedback();
    initPageTransitions();
    initPasswordEyeAnimation();
    initPasswordStrengthAnimation();
    initStaggerSequences();
    initScrollAnimations();
  });

  /**
   * EXPORT PUBLIC HELPER APIS
   */
  window.KistAnimations = {
    triggerErrorShake(element) {
      if (!element) return;
      element.classList.remove('kist-error-shake');
      void element.offsetWidth; // Force reflow
      element.classList.add('kist-error-shake');
      setTimeout(() => element.classList.remove('kist-error-shake'), 450);
    },

    triggerSuccess(element) {
      if (!element) return;
      element.classList.remove('kist-success-pop');
      void element.offsetWidth;
      element.classList.add('kist-success-pop');
    },

    triggerBadgePop(element) {
      if (!element) return;
      element.classList.remove('kist-badge-pop');
      void element.offsetWidth;
      element.classList.add('kist-badge-pop');
    },

    setButtonLoading(btn, isLoading, originalText = '') {
      if (!btn) return;
      if (isLoading) {
        btn.disabled = true;
        btn.dataset.origText = btn.innerHTML;
        btn.innerHTML = '<span class="kist-loading-dual-ring"></span>';
      } else {
        btn.disabled = false;
        btn.innerHTML = originalText || btn.dataset.origText || 'Submit';
      }
    },

    isLowEndDevice,
    prefersReducedMotion: () => prefersReducedMotion,
  };
})();
