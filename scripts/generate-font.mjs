import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fontPath = path.join(root, 'public/fonts/DejaVuSans-Bold.ttf');
const b = fs.readFileSync(fontPath);
const font = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const chars = Array.from(new Set(Array.from('АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯЪЬ0123456789!?:.,+-—%()«»/ ').join('') +
  'СОЕДТЫФИГЛ?!'.split('').join('')));

const scale = (100000) / ((font.unitsPerEm || 2048) * 72);
const round = Math.round;
const glyphs = {};

for (const ch of chars) {
  const glyph = font.charToGlyph(ch);
  const commands = (glyph.path?.commands || []).map((c) => ({ ...c }));
  const token = {
    ha: round((glyph.advanceWidth || font.unitsPerEm * 0.5) * scale),
    x_min: round((glyph.xMin || 0) * scale),
    x_max: round((glyph.xMax || 0) * scale),
    o: ''
  };
  for (const command of commands) {
    const raw = command.type.toLowerCase();
    const type = raw === 'c' ? 'b' : raw;
    token.o += type + ' ';
    if (type === 'b') {
      token.o += `${round(command.x * scale)} ${round(command.y * scale)} ${round(command.x1 * scale)} ${round(command.y1 * scale)} ${round(command.x2 * scale)} ${round(command.y2 * scale)} `;
    } else if (type === 'q') {
      token.o += `${round(command.x * scale)} ${round(command.y * scale)} ${round(command.x1 * scale)} ${round(command.y1 * scale)} `;
    } else if (command.x !== undefined && command.y !== undefined) {
      token.o += `${round(command.x * scale)} ${round(command.y * scale)} `;
    }
  }
  glyphs[ch] = token;
}
glyphs[' '] = { ha: round(font.charToGlyph(' ').advanceWidth * scale), x_min: 0, x_max: 0, o: '' };

const out = {
  glyphs,
  familyName: 'Neigboar Bold Rounded',
  ascender: round(font.ascender * scale),
  descender: round(font.descender * scale),
  underlinePosition: font.tables.post?.underlinePosition || -80,
  underlineThickness: font.tables.post?.underlineThickness || 80,
  boundingBox: {
    xMin: font.tables.head.xMin,
    xMax: font.tables.head.xMax,
    yMin: font.tables.head.yMin,
    yMax: font.tables.head.yMax
  },
  resolution: 1000,
  original_font_information: 'DejaVu Sans Bold, Bitstream Vera / DejaVu license (public/fonts/LICENSE-DejaVu.txt)'
};
fs.writeFileSync(path.join(root, 'src/assets/neigboar-font.json'), JSON.stringify(out));
console.log('Generated font with', Object.keys(glyphs).length, 'glyphs');
