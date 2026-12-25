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
export function plankTexture() {
  return canvasTexture(1024, 128, (g) => {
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
  });
}

/** Near-white wallpaper with stars and moons, tinted by the wall colour. */
export function starWallpaper() {
  return canvasTexture(512, 512, (g) => {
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
  });
}

/** Flashlight cookie: hot centre, faint reflector rings, soft edge. */
export function flashlightCookie() {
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
}
