import * as THREE from 'three';

function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s += 0x6D2B79F5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w = 256, h = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

export class TextureGenerator {
  constructor(renderer) {
    this.cache = new Map();
    this.maxAnisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 4);
  }

  toTexture(canvas, repeatX = 1, repeatY = 1, repeat = true) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    if (repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
    }
    return tex;
  }

  cached(key, factory) {
    if (!this.cache.has(key)) this.cache.set(key, factory());
    return this.cache.get(key);
  }

  woodPlanks() {
    return this.cached('woodPlanks', () => {
      const c = makeCanvas(512, 512), ctx = c.getContext('2d'), r = rng(17);
      const tones = ['#d89d64', '#cf9158', '#e0aa72', '#c88852', '#d59a61', '#e4b47c'];
      const rows = 8, rh = 512 / rows;
      for (let row = 0; row < rows; row++) {
        const y = row * rh;
        ctx.fillStyle = tones[row % tones.length];
        ctx.fillRect(0, y, 512, rh);
        for (let i = 0; i < 38; i++) {
          ctx.strokeStyle = `rgba(111,61,28,${0.035 + r() * 0.065})`;
          ctx.lineWidth = 1 + r() * 1.5;
          ctx.beginPath();
          const yy = y + 6 + r() * (rh - 12);
          ctx.moveTo(0, yy);
          ctx.bezierCurveTo(130, yy + (r() - 0.5) * 8, 360, yy + (r() - 0.5) * 8, 512, yy);
          ctx.stroke();
        }
        const joint = ((row * 173) % 390) + 40;
        ctx.fillStyle = 'rgba(91,50,26,.24)';
        ctx.fillRect(joint, y, 2, rh);
        ctx.fillRect(0, y, 512, 2.5);
        ctx.fillStyle = 'rgba(255,232,193,.16)';
        ctx.fillRect(0, y + 3, 512, 2);
      }
      return this.toTexture(c, 2.2, 1.4);
    });
  }

  woodFine() {
    return this.cached('woodFine', () => {
      const c = makeCanvas(256, 256), ctx = c.getContext('2d'), r = rng(8);
      ctx.fillStyle = '#d29a64';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 120; i++) {
        ctx.strokeStyle = `rgba(98,53,24,${0.03 + r() * 0.08})`;
        ctx.lineWidth = 0.7 + r() * 2;
        ctx.beginPath();
        const x = r() * 256;
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + (r() - 0.5) * 22, 80, x + (r() - 0.5) * 22, 170, x + (r() - 0.5) * 10, 256);
        ctx.stroke();
      }
      return this.toTexture(c, 1, 1);
    });
  }

  wallpaper(style = 'vitya') {
    return this.cached(`wall_${style}`, () => {
      const palettes = {
        vitya: ['#ead8be', '#e1cbae', '#cbb18f'],
        gym: ['#b9e3fb', '#a5d8f7', '#ff9a3d'],
        party: ['#6f53ad', '#845fc5', '#ff78b6'],
        player: ['#f7ead2', '#f0dfc1', '#57bfae'],
        music: ['#c9e6d6', '#b4d9c4', '#e4a94f'],
        karaoke: ['#efb0c6', '#e59ab6', '#8d54bb'],
        elite: ['#f4ead5', '#e6d6b5', '#d4af37']
      };
      const [bg, alt, accent] = palettes[style] || palettes.vitya;
      const c = makeCanvas(256, 256), ctx = c.getContext('2d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 256);
      if (style === 'gym') {
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.2;
        ctx.lineWidth = 8;
        for (let y = -40; y < 300; y += 64) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(64, y + 32); ctx.lineTo(128, y); ctx.lineTo(192, y + 32); ctx.lineTo(256, y); ctx.stroke();
        }
      } else if (style === 'party' || style === 'karaoke') {
        ctx.globalAlpha = 0.28;
        const colors = [accent, '#ffd166', '#55d6e8', '#ff6b7a'];
        for (let i = 0; i < 32; i++) {
          ctx.fillStyle = colors[i % colors.length];
          const x = (i * 73) % 256, y = (i * 47) % 256;
          ctx.beginPath();
          ctx.arc(x, y, i % 3 === 0 ? 6 : 3.5, 0, Math.PI * 2);
          ctx.fill();
          if (style === 'party' && i % 4 === 0) ctx.fillRect(x - 2, y - 12, 4, 18);
        }
      } else if (style === 'music') {
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = '#3c7763';
        ctx.lineWidth = 2;
        for (let y = 28; y < 256; y += 64) {
          for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(0, y + k * 6); ctx.lineTo(256, y + k * 6); ctx.stroke(); }
        }
        ctx.fillStyle = accent;
        for (let i = 0; i < 9; i++) {
          const x = 20 + i * 28, y = 45 + ((i * 29) % 170);
          ctx.beginPath(); ctx.ellipse(x, y, 7, 5, -0.35, 0, Math.PI * 2); ctx.fill();
          ctx.fillRect(x + 5, y - 24, 2.5, 25);
        }
      } else if (style === 'player') {
        for (let y = 22; y < 256; y += 52) {
          for (let x = 22 + ((y / 52) % 2) * 26; x < 256; x += 52) {
            ctx.fillStyle = accent;
            ctx.globalAlpha = 0.15;
            for (let p = 0; p < 5; p++) {
              const a = p * Math.PI * 2 / 5;
              ctx.beginPath(); ctx.arc(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 4.2, 0, Math.PI * 2); ctx.fill();
            }
            ctx.fillStyle = '#e7ae43';
            ctx.globalAlpha = 0.3;
            ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
          }
        }
      } else if (style === 'elite') {
        ctx.globalAlpha = 0.34;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        for (let x = -64; x < 320; x += 64) {
          for (let y = -64; y < 320; y += 64) {
            ctx.beginPath(); ctx.moveTo(x + 32, y); ctx.lineTo(x + 64, y + 32); ctx.lineTo(x + 32, y + 64); ctx.lineTo(x, y + 32); ctx.closePath(); ctx.stroke();
            ctx.beginPath(); ctx.arc(x + 32, y + 32, 5, 0, Math.PI * 2); ctx.stroke();
          }
        }
      } else {
        ctx.globalAlpha = 0.35;
        for (let x = 0; x < 256; x += 32) {
          ctx.fillStyle = alt; ctx.fillRect(x, 0, 15, 256);
          ctx.fillStyle = accent;
          for (let y = 12; y < 256; y += 32) {
            ctx.beginPath(); ctx.moveTo(x + 7, y - 4); ctx.lineTo(x + 11, y); ctx.lineTo(x + 7, y + 4); ctx.lineTo(x + 3, y); ctx.closePath(); ctx.fill();
          }
        }
      }
      ctx.globalAlpha = 1;
      return this.toTexture(c, 2.4, 1.15);
    });
  }

  carpet(key = 'red', base = '#9b3f3f', border = '#e6b86b', accent = '#315f63') {
    return this.cached(`carpet_${key}`, () => {
      const c = makeCanvas(256, 192), ctx = c.getContext('2d');
      ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 192);
      ctx.strokeStyle = border; ctx.lineWidth = 10; ctx.strokeRect(9, 9, 238, 174);
      ctx.strokeStyle = accent; ctx.lineWidth = 5; ctx.strokeRect(22, 22, 212, 148);
      ctx.fillStyle = border;
      ctx.beginPath(); ctx.moveTo(128, 40); ctx.lineTo(186, 96); ctx.lineTo(128, 152); ctx.lineTo(70, 96); ctx.closePath(); ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.moveTo(128, 58); ctx.lineTo(164, 96); ctx.lineTo(128, 134); ctx.lineTo(92, 96); ctx.closePath(); ctx.fill();
      ctx.fillStyle = base;
      ctx.beginPath(); ctx.arc(128, 96, 14, 0, Math.PI * 2); ctx.fill();
      for (let x = 42; x < 230; x += 28) {
        ctx.fillStyle = border;
        ctx.beginPath(); ctx.arc(x, 15, 3, 0, Math.PI * 2); ctx.arc(x, 177, 3, 0, Math.PI * 2); ctx.fill();
      }
      return this.toTexture(c, 1, 1, false);
    });
  }

  checker(colorA = '#5c3d8f', colorB = '#2c234d', tiles = 8) {
    return this.cached(`checker_${colorA}_${colorB}_${tiles}`, () => {
      const c = makeCanvas(256, 256), ctx = c.getContext('2d');
      const s = 256 / tiles;
      for (let y = 0; y < tiles; y++) for (let x = 0; x < tiles; x++) {
        ctx.fillStyle = (x + y) % 2 ? colorA : colorB;
        ctx.fillRect(x * s, y * s, s, s);
        ctx.strokeStyle = 'rgba(255,255,255,.08)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x * s + 1, y * s + 1, s - 2, s - 2);
      }
      return this.toTexture(c, 1.5, 1.2);
    });
  }

  tileFloor() {
    return this.cached('tileFloor', () => {
      const c = makeCanvas(256, 256), ctx = c.getContext('2d');
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#d6f2f5' : '#8ed4e4';
        ctx.fillRect(x * 64, y * 64, 64, 64);
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.fillRect(x * 64 + 5, y * 64 + 5, 26, 5);
        ctx.strokeStyle = '#f8ffff'; ctx.lineWidth = 3; ctx.strokeRect(x * 64, y * 64, 64, 64);
      }
      return this.toTexture(c, 3, 2);
    });
  }

  brick() {
    return this.cached('brick', () => {
      const c = makeCanvas(256, 256), ctx = c.getContext('2d'), r = rng(32);
      ctx.fillStyle = '#d9c8b2'; ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 8; y++) {
        for (let x = -1; x < 6; x++) {
          const shade = 175 + Math.floor(r() * 35);
          ctx.fillStyle = `rgb(${shade + 30},${shade - 15},${shade - 35})`;
          const bx = x * 52 + (y % 2) * 26 + 2, by = y * 32 + 2;
          ctx.fillRect(bx, by, 48, 28);
          ctx.fillStyle = 'rgba(255,240,220,.16)'; ctx.fillRect(bx + 2, by + 2, 44, 4);
        }
      }
      return this.toTexture(c, 1.2, 2);
    });
  }

  mirrorTiles() {
    return this.cached('mirrorTiles', () => {
      const c = makeCanvas(256, 128), ctx = c.getContext('2d');
      for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
        const v = 150 + ((x * 19 + y * 41) % 95);
        ctx.fillStyle = `rgb(${v},${Math.min(255, v + 8)},${Math.min(255, v + 22)})`;
        ctx.fillRect(x * 8 + 1, y * 8 + 1, 6, 6);
      }
      return this.toTexture(c, 2, 1);
    });
  }

  hawaiianPattern() {
    return this.cached('hawaiian', () => {
      const c = makeCanvas(256, 256), ctx = c.getContext('2d'), r = rng(99);
      ctx.fillStyle = '#1fb4a4'; ctx.fillRect(0, 0, 256, 256);
      const colors = ['#ff6b8b', '#ffd166', '#fff1d6', '#ff9636'];
      for (let i = 0; i < 28; i++) {
        const x = r() * 256, y = r() * 256, col = colors[i % colors.length];
        ctx.fillStyle = col;
        for (let p = 0; p < 5; p++) {
          const a = p * Math.PI * 2 / 5 + i;
          ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 10, y + Math.sin(a) * 10, 9, 5, a, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#ff9636'; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
      }
      return this.toTexture(c, 1.5, 1.5);
    });
  }

  fabricBump() {
    return this.cached('fabricBump', () => {
      const c = makeCanvas(64, 64), ctx = c.getContext('2d');
      ctx.fillStyle = '#888'; ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#a5a5a5';
      for (let i = 0; i < 64; i += 4) { ctx.fillRect(i, 0, 1, 64); ctx.fillRect(0, i, 64, 1); }
      const t = this.toTexture(c, 12, 12);
      t.colorSpace = THREE.NoColorSpace;
      return t;
    });
  }

  softCircle() {
    return this.cached('softCircle', () => {
      const c = makeCanvas(128, 128), ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, 'rgba(30,32,48,.58)');
      g.addColorStop(0.45, 'rgba(30,32,48,.32)');
      g.addColorStop(1, 'rgba(30,32,48,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
      return this.toTexture(c, 1, 1, false);
    });
  }

  label(text, bg = '#fff1d6', fg = '#293247', accent = '#ff6262', w = 256, h = 128) {
    const key = `label_${text}_${bg}_${fg}_${accent}_${w}_${h}`;
    return this.cached(key, () => {
      const c = makeCanvas(w, h), ctx = c.getContext('2d');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = accent; ctx.fillRect(0, 0, w, Math.max(8, h * 0.16));
      ctx.fillRect(0, h - Math.max(6, h * 0.1), w, Math.max(6, h * 0.1));
      ctx.strokeStyle = fg; ctx.lineWidth = 6; ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = fg;
      ctx.font = `bold ${Math.round(h * 0.38)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h * 0.53, w * 0.88);
      return this.toTexture(c, 1, 1, false);
    });
  }

  poster(kind = 0) {
    return this.cached(`poster_${kind}`, () => {
      const c = makeCanvas(192, 256), ctx = c.getContext('2d');
      const bg = ['#293247', '#ff6c63', '#48aee8', '#5c4096', '#f3c358'][kind % 5];
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 192, 256);
      ctx.strokeStyle = '#fff3d8'; ctx.lineWidth = 10; ctx.strokeRect(9, 9, 174, 238);
      if (kind % 3 === 0) {
        // Боксёрская перчатка
        ctx.fillStyle = '#ff524d'; ctx.beginPath(); ctx.ellipse(100, 125, 48, 58, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(62, 145, 25, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(64, 178, 62, 24);
      } else if (kind % 3 === 1) {
        // Винил
        ctx.fillStyle = '#151925'; ctx.beginPath(); ctx.arc(96, 128, 64, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(96, 128, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(96, 128, 6, 0, Math.PI * 2); ctx.fill();
      } else {
        // Силуэт с гантелью
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 16;
        ctx.beginPath(); ctx.moveTo(36, 78); ctx.lineTo(156, 78); ctx.stroke();
        ctx.lineWidth = 24; ctx.beginPath(); ctx.moveTo(40, 52); ctx.lineTo(40, 104); ctx.moveTo(152, 52); ctx.lineTo(152, 104); ctx.stroke();
        ctx.fillStyle = '#fff3d8'; ctx.beginPath(); ctx.arc(96, 145, 28, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(96, 200, 48, 38, 0, Math.PI, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#fff8e8'; ctx.font = 'bold 25px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(['СИЛА!', 'БИТ!', 'КАЧ!', 'БАС!'][kind % 4], 96, 232);
      return this.toTexture(c, 1, 1, false);
    });
  }

  artPainting(kind = 0) {
    return this.cached(`painting_${kind}`, () => {
      const c = makeCanvas(192, 144), ctx = c.getContext('2d');
      if (kind % 3 === 0) {
        const g = ctx.createLinearGradient(0, 0, 0, 144); g.addColorStop(0, '#75c9f7'); g.addColorStop(1, '#ffe0a3');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 192, 144);
        ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(142, 38, 20, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#6fb779'; ctx.beginPath(); ctx.moveTo(0, 120); ctx.lineTo(58, 58); ctx.lineTo(112, 120); ctx.fill();
        ctx.fillStyle = '#4e8e69'; ctx.beginPath(); ctx.moveTo(70, 120); ctx.lineTo(132, 70); ctx.lineTo(192, 120); ctx.fill();
      } else if (kind % 3 === 1) {
        // Семейное фото: мама, сосед и кот
        ctx.fillStyle = '#b8e0ef'; ctx.fillRect(0, 0, 192, 144);
        ctx.fillStyle = '#6e9e62'; ctx.fillRect(0, 105, 192, 39);
        const people = [[62, '#38b8c8', 20], [116, '#f5efe0', 24]];
        for (const [x, col, r] of people) {
          ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, 96, r + 8, 0, Math.PI, 0); ctx.fill();
          ctx.fillStyle = '#f0b58e'; ctx.beginPath(); ctx.arc(x, 64, r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#4b3327'; ctx.beginPath(); ctx.arc(x, 55, r * 0.8, Math.PI, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#f49a3f'; ctx.beginPath(); ctx.arc(152, 110, 15, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#f4a66b'; ctx.fillRect(0, 0, 192, 144);
        ctx.fillStyle = '#ff6262'; ctx.beginPath(); ctx.arc(70, 72, 38, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#55b8ff'; ctx.beginPath(); ctx.arc(120, 82, 30, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#293247'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(25, 110); ctx.quadraticCurveTo(100, 20, 170, 112); ctx.stroke();
      }
      return this.toTexture(c, 1, 1, false);
    });
  }

  createScreen(kind = 'cartoon') {
    const canvas = makeCanvas(256, 160);
    const ctx = canvas.getContext('2d');
    const texture = this.toTexture(canvas, 1, 1, false);
    let lastUpdate = -1;
    const draw = (time = 0, mode = kind) => {
      if (time - lastUpdate < 0.09 && mode === kind) return;
      lastUpdate = time;
      if (mode === 'karaoke') {
        ctx.fillStyle = '#43216e'; ctx.fillRect(0, 0, 256, 160);
        for (let i = 0; i < 14; i++) {
          const h = 20 + Math.abs(Math.sin(time * 3 + i * 0.6)) * 95;
          ctx.fillStyle = ['#ff6262', '#ffd166', '#38d9b8', '#55b8ff'][i % 4];
          ctx.fillRect(8 + i * 18, 140 - h, 12, h);
        }
        ctx.fillStyle = '#fff1d6'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('ЛА-ЛА-ЛА!', 128, 34);
      } else if (mode === 'party' || mode === 'game') {
        ctx.fillStyle = '#1c2342'; ctx.fillRect(0, 0, 256, 160);
        for (let i = 0; i < 18; i++) {
          ctx.fillStyle = ['#ff6262', '#ffd166', '#38d9b8', '#a78bfa'][i % 4];
          ctx.beginPath(); ctx.arc((i * 47 + time * 30) % 256, (i * 31) % 130 + 15, 4 + (i % 3), 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#55b8ff'; ctx.fillRect(112 + Math.sin(time * 2) * 60, 112, 32, 24);
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, '#65c6ff'); g.addColorStop(1, '#c7f3ff');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 160);
        ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(210, 34, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#76cf77';
        ctx.beginPath(); ctx.ellipse(60, 145, 120, 62, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(210, 150, 110, 52, 0, 0, Math.PI * 2); ctx.fill();
        const bx = 80 + Math.sin(time * 2.1) * 52, by = 92 + Math.abs(Math.cos(time * 4.2)) * -24;
        ctx.fillStyle = '#d98445'; ctx.beginPath(); ctx.arc(bx, by, 28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff1d6'; ctx.beginPath(); ctx.arc(bx - 9, by - 4, 8, 0, Math.PI * 2); ctx.arc(bx + 9, by - 4, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#293247'; ctx.beginPath(); ctx.arc(bx - 8, by - 4, 3, 0, Math.PI * 2); ctx.arc(bx + 10, by - 4, 3, 0, Math.PI * 2); ctx.fill();
      }
      texture.needsUpdate = true;
    };
    draw(1, kind);
    return { canvas, ctx, texture, draw, kind };
  }

  alarmClock() {
    const c = makeCanvas(256, 128), ctx = c.getContext('2d');
    const texture = this.toTexture(c, 1, 1, false);
    const set = (text = '07:00', bg = '#203244') => {
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 256, 128);
      ctx.strokeStyle = '#38d9b8'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, 244, 116);
      ctx.shadowColor = '#ffb43b'; ctx.shadowBlur = 18;
      ctx.fillStyle = '#ffcf56'; ctx.font = 'bold 78px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 67);
      ctx.shadowBlur = 0;
      texture.needsUpdate = true;
    };
    set('07:00');
    return { canvas: c, texture, set };
  }

  dispose() {
    for (const t of this.cache.values()) t.dispose();
    this.cache.clear();
  }
}
