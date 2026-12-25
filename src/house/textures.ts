import * as THREE from 'three';
import { makeRng } from '../core/math';

/** All textures are painted here. Swap any of these for a TextureLoader call to use real files. */
function canvasTexture(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** One floorboard: grain along u, with darkened seams at v = 0 and v = 1. */
export const plankTexture = () => once('plank', () => canvasTexture(1024, 128, (g) => {
    const rnd = makeRng(11);
    g.fillStyle = '#ececec';
    g.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 150; i++) {
      const y = rnd() * 128;
      const freq = (1 + Math.floor(rnd() * 3)) * ((Math.PI * 2) / 1024); // whole waves, so it tiles
      const amp = rnd() * 4;
      const phase = rnd() * 6.28;
      g.strokeStyle = `rgba(${rnd() < 0.75 ? '70,55,45' : '255,255,255'},${0.05 + rnd() * 0.13})`;
      g.lineWidth = 0.6 + rnd() * 2;
      g.beginPath();
      for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x * freq + phase) * amp);
      g.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const x = 100 + rnd() * 820, y = 30 + rnd() * 68;
      for (let r = 11; r > 1; r -= 2.4) {
        g.strokeStyle = 'rgba(70,45,30,.28)';
        g.beginPath();
        g.ellipse(x, y, r * 2.3, r, 0, 0, 7);
        g.stroke();
      }
    }
    const seam = g.createLinearGradient(0, 0, 0, 128);
    seam.addColorStop(0, 'rgba(15,8,5,.95)');
    seam.addColorStop(0.035, 'rgba(15,8,5,.3)');
    seam.addColorStop(0.08, 'rgba(15,8,5,0)');
    seam.addColorStop(0.92, 'rgba(15,8,5,0)');
    seam.addColorStop(0.965, 'rgba(15,8,5,.3)');
    seam.addColorStop(1, 'rgba(15,8,5,.95)');
    g.fillStyle = seam;
    g.fillRect(0, 0, 1024, 128);
}));

export type Wallpaper = 'stars' | 'stripes' | 'damask' | 'leaves' | 'plain' | 'dots';

const PAPERS: Record<Wallpaper, (g: CanvasRenderingContext2D) => void> = {
  stars(g) {
    g.fillStyle = '#dfe3ea';
    g.fillRect(0, 0, 512, 512);
    const star = (x: number, y: number, r: number, a: number) => {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 ? r * 0.45 : r;
        const t = (i / 10) * Math.PI * 2 + a;
        g.lineTo(x + Math.sin(t) * rr, y - Math.cos(t) * rr);
      }
      g.closePath();
      g.fill();
    };
    g.fillStyle = '#fffdf0';
    star(80, 90, 21, 0.2);
    star(336, 346, 21, -0.25);
    star(215, 205, 11, 0.4);
    star(470, 465, 11, 0);
    star(300, 60, 9, 0.1);
    star(60, 330, 9, 0.5);
    for (const [x, y] of [[400, 150], [150, 420]]) {
      g.fillStyle = '#fffdf0';
      g.beginPath(); g.arc(x, y, 23, 0, 7); g.fill();
      g.fillStyle = '#dfe3ea';
      g.beginPath(); g.arc(x + 11, y - 6, 20, 0, 7); g.fill();
    }
    g.fillStyle = '#c3cad6';
    for (const [x, y] of [[30, 190], [260, 300], [480, 260], [190, 40], [400, 420], [250, 480], [110, 230]]) {
      g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill();
    }
  },
  stripes(g) {
    g.fillStyle = '#e6e0d4';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = '#cfc7b6';
      g.fillRect(i * 128, 0, 56, 512);
      g.fillStyle = '#f6f1e4';
      g.fillRect(i * 128 + 74, 0, 5, 512);
      g.fillRect(i * 128 + 104, 0, 5, 512);
    }
  },
  damask(g) {
    g.fillStyle = '#dcd6cb';
    g.fillRect(0, 0, 512, 512);
    const motif = (x: number, y: number) => {
      for (const s of [-1, 1]) for (const [dx, dy, rx, ry, a] of [[26, 0, 13, 38, 0.5], [44, 40, 9, 30, 1.0], [17, -48, 9, 28, -0.35], [30, 70, 7, 22, 0.2]]) {
        g.beginPath();
        g.ellipse(x + s * dx, y + dy, rx, ry, s * a, 0, 7);
        g.fill();
      }
      g.beginPath(); g.ellipse(x, y - 12, 10, 32, 0, 0, 7); g.fill();
      g.beginPath(); g.arc(x, y + 48, 9, 0, 7); g.fill();
    };
    g.fillStyle = '#f3eee2';
    for (const [x, y] of [[128, 128], [384, 384], [384, -128], [384, 640], [-128, 384], [640, 128]]) motif(x, y);
    g.fillStyle = '#c9c1b3';
    for (const [x, y] of [[384, 128], [128, 384]]) { g.beginPath(); g.ellipse(x, y, 9, 15, 0, 0, 7); g.fill(); }
  },
  leaves(g) {
    g.fillStyle = '#e2e4da';
    g.fillRect(0, 0, 512, 512);
    const rnd = makeRng(19);
    for (let i = 0; i < 30; i++) {
      const x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.28, c = ['#c6cfbb', '#f3f4ea', '#b9c4ae'][i % 3];
      for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
        g.save();
        g.translate(x + ox, y + oy);
        g.rotate(a);
        g.fillStyle = c;
        for (let k = -2; k <= 2; k++) { g.beginPath(); g.ellipse(k * 11, k % 2 ? 10 : -10, 15, 6, k % 2 ? 0.7 : -0.7, 0, 7); g.fill(); }
        g.restore();
      }
    }
  },
  dots(g) {
    g.fillStyle = '#ece4e2';
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#fffaf5';
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 64 + (y % 2 ? 48 : 16), y * 64 + 32, 9, 0, 7); g.fill(); }
  },
  plain(g) {
    g.fillStyle = '#e4e2dc';
    g.fillRect(0, 0, 512, 512);
    const rnd = makeRng(2);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(120,110,100,.06)';
      g.fillRect(rnd() * 512, rnd() * 512, 20 + rnd() * 50, 2 + rnd() * 5);
    }
  },
};

const cache = new Map<string, THREE.Texture>();
const once = (key: string, make: () => THREE.Texture) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key)!;
};

/** Near-white wallpapers, tinted by each room's wall colour. */
export const wallpaper = (kind: Wallpaper) => once(`paper-${kind}`, () => canvasTexture(512, 512, PAPERS[kind]));

/** One glazed tile with a grout border. */
export const tileTexture = () => once('tile', () => canvasTexture(256, 256, (g) => {
  g.fillStyle = '#6f6a64';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#efefef';
  g.beginPath(); g.roundRect(5, 5, 246, 246, 9); g.fill();
  const rnd = makeRng(31);
  for (let i = 0; i < 34; i++) {
    g.strokeStyle = `rgba(150,150,160,${0.04 + rnd() * 0.08})`;
    g.lineWidth = 1 + rnd() * 5;
    const y = rnd() * 256;
    g.beginPath(); g.moveTo(8, y); g.bezierCurveTo(80, y + rnd() * 60 - 30, 160, y + rnd() * 60 - 30, 248, y + rnd() * 80 - 40); g.stroke();
  }
}));

export const carpetTexture = () => once('carpet', () => canvasTexture(256, 256, (g) => {
  g.fillStyle = '#dcdcdc';
  g.fillRect(0, 0, 256, 256);
  const rnd = makeRng(47);
  for (let i = 0; i < 5200; i++) {
    const v = 175 + rnd() * 80;
    g.fillStyle = `rgba(${v},${v},${v},.55)`;
    g.fillRect(rnd() * 256, rnd() * 256, 2.5, 2.5);
  }
}));

/** Flashlight cookie: hot centre, faint reflector rings, soft edge. */
export const flashlightCookie = () => once('cookie', () => {
  const t = canvasTexture(256, 256, (g) => {
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, '#fff');
    grad.addColorStop(0.2, '#ececec');
    grad.addColorStop(0.34, '#b4b4b4');
    grad.addColorStop(0.42, '#b9b9b9');
    grad.addColorStop(0.62, '#7c7c7c');
    grad.addColorStop(0.7, '#808080');
    grad.addColorStop(0.86, '#3a3a3a');
    grad.addColorStop(1, '#000');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
});
