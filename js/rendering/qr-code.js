// QR code encoder for the score image. Self-contained so sharing works offline
// and the link is never sent to a third-party service. Byte mode, error
// correction level M (about 15% of the code can be damaged), versions 1–40.
const QR_ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26,
  26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28];
const QR_BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16,
  17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49];

// Data and error-correction bits left once the fixed patterns are placed.
function qrRawBits(version) {
  let bits = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const align = Math.floor(version / 7) + 2;
    bits -= (25 * align - 10) * align - 55;
    if (version >= 7) bits -= 36;
  }
  return bits;
}

function qrMultiply(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11D);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

function qrDivisor(degree) {
  const result = new Array(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = qrMultiply(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = qrMultiply(root, 2);
  }
  return result;
}

function qrRemainder(data, divisor) {
  const result = divisor.map(() => 0);
  for (const byte of data) {
    const factor = byte ^ result.shift();
    result.push(0);
    divisor.forEach((coefficient, i) => { result[i] ^= qrMultiply(coefficient, factor); });
  }
  return result;
}

function qrAlignmentPositions(version, size) {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const step = Math.floor((version * 8 + count * 3 + 5) / (count * 4 - 4)) * 2;
  const positions = [6];
  for (let pos = size - 7; positions.length < count; pos -= step) positions.splice(1, 0, pos);
  return positions;
}

function qrMaskBit(mask, x, y) {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: return (x * y) % 2 + (x * y) % 3 === 0;
    case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
    default: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
  }
}

// How hard a pattern is to scan: long runs, solid squares, shapes that look
// like a corner marker, and too much of either colour.
function qrPenalty(modules) {
  const size = modules.length;
  let penalty = 0;
  let dark = 0;
  const lines = [];
  for (let i = 0; i < size; i++) {
    lines.push(modules[i].map(Number).join(''));
    lines.push(modules.map(row => Number(row[i])).join(''));
  }
  for (const line of lines) {
    for (const run of line.match(/0{5,}|1{5,}/g) || []) penalty += run.length - 2;
    for (const marker of ['10111010000', '00001011101']) {
      for (let at = line.indexOf(marker); at !== -1; at = line.indexOf(marker, at + 1)) penalty += 40;
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (modules[y][x]) dark++;
      if (x + 1 < size && y + 1 < size && modules[y][x] === modules[y][x + 1]
        && modules[y][x] === modules[y + 1][x] && modules[y][x] === modules[y + 1][x + 1]) penalty += 3;
    }
  }
  return penalty + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
}

// Returns rows of booleans (true = dark), or null if the text is too long.
// The text must be ASCII, which every serialised URL is.
function createQrModules(text) {
  const bytes = Array.from(text, char => char.charCodeAt(0) & 0xFF);
  let version = 1;
  let capacity = 0;
  let lengthBits = 8;
  for (; version <= 40; version++) {
    lengthBits = version < 10 ? 8 : 16;
    capacity = Math.floor(qrRawBits(version) / 8) - QR_ECC_PER_BLOCK[version] * QR_BLOCKS[version];
    if (4 + lengthBits + bytes.length * 8 <= capacity * 8) break;
  }
  if (version > 40) return null;

  // Header, text, terminator and padding.
  let bits = '0100' + bytes.length.toString(2).padStart(lengthBits, '0')
    + bytes.map(byte => byte.toString(2).padStart(8, '0')).join('');
  bits += '0'.repeat(Math.min(4, capacity * 8 - bits.length));
  bits += '0'.repeat((8 - bits.length % 8) % 8);
  const data = bits.match(/.{8}/g).map(byte => parseInt(byte, 2));
  for (let pad = 0xEC; data.length < capacity; pad ^= 0xEC ^ 0x11) data.push(pad);

  // Split into blocks, add error correction to each, then interleave them.
  const blockCount = QR_BLOCKS[version];
  const eccLength = QR_ECC_PER_BLOCK[version];
  const shortLength = Math.floor(capacity / blockCount);
  const longBlocks = capacity % blockCount;
  const divisor = qrDivisor(eccLength);
  const blocks = [];
  for (let i = 0, at = 0; i < blockCount; i++) {
    const length = shortLength + (i >= blockCount - longBlocks ? 1 : 0);
    const block = data.slice(at, at + length);
    blocks.push({ data: block, ecc: qrRemainder(block, divisor) });
    at += length;
  }
  const codewords = [];
  for (let i = 0; i <= shortLength; i++) {
    for (const block of blocks) if (i < block.data.length) codewords.push(block.data[i]);
  }
  for (let i = 0; i < eccLength; i++) for (const block of blocks) codewords.push(block.ecc[i]);

  const size = version * 4 + 17;
  const modules = Array.from({ length: size }, () => new Array(size).fill(false));
  const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
  const setFixed = (x, y, isDark) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    modules[y][x] = Boolean(isDark);
    fixed[y][x] = true;
  };

  // Timing lines, corner markers and alignment markers.
  for (let i = 0; i < size; i++) {
    setFixed(6, i, i % 2 === 0);
    setFixed(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const ring = Math.max(Math.abs(dx), Math.abs(dy));
        setFixed(cx + dx, cy + dy, ring !== 2 && ring !== 4);
      }
    }
  }
  const align = qrAlignmentPositions(version, size);
  const last = align.length - 1;
  align.forEach((cx, i) => align.forEach((cy, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) setFixed(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }));

  const drawFormat = mask => {
    const value = mask; // level M is 00, so only the mask number remains
    let rem = value;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const format = ((value << 10) | rem) ^ 0x5412;
    const bit = i => (format >>> i) & 1;
    for (let i = 0; i <= 5; i++) setFixed(8, i, bit(i));
    setFixed(8, 7, bit(6));
    setFixed(8, 8, bit(7));
    setFixed(7, 8, bit(8));
    for (let i = 9; i < 15; i++) setFixed(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) setFixed(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) setFixed(8, size - 15 + i, bit(i));
    setFixed(8, size - 8, true);
  };
  drawFormat(0); // reserves the area; the chosen mask is written below
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    const info = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const a = size - 11 + i % 3;
      const b = Math.floor(i / 3);
      setFixed(a, b, (info >>> i) & 1);
      setFixed(b, a, (info >>> i) & 1);
    }
  }

  // Zigzag the codewords upwards and downwards through the free modules.
  let index = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const y = ((right + 1) & 2) === 0 ? size - 1 - step : step;
      for (const x of [right, right - 1]) {
        if (fixed[y][x] || index >= codewords.length * 8) continue;
        modules[y][x] = ((codewords[index >>> 3] >>> (7 - (index & 7))) & 1) === 1;
        index++;
      }
    }
  }

  const applyMask = mask => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) if (!fixed[y][x] && qrMaskBit(mask, x, y)) modules[y][x] = !modules[y][x];
    }
  };
  let bestMask = 0;
  let bestPenalty = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    applyMask(mask);
    drawFormat(mask);
    const penalty = qrPenalty(modules);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = mask;
    }
    applyMask(mask); // masking twice restores the original
  }
  applyMask(bestMask);
  drawFormat(bestMask);
  return modules;
}

// Paints the code centred in a white square, on whole pixels so it stays sharp,
// with the four-module margin scanners need. Returns false if it cannot fit.
function drawQrCode(c, text, x, y, boxSize) {
  const modules = text ? createQrModules(text) : null;
  const scale = modules ? Math.floor(boxSize / (modules.length + 8)) : 0;
  if (scale < 1) return false;
  c.fillStyle = '#ffffff';
  c.fillRect(x, y, boxSize, boxSize);
  const offset = Math.floor((boxSize - modules.length * scale) / 2);
  c.fillStyle = '#0f172a';
  modules.forEach((row, rowIndex) => row.forEach((isDark, columnIndex) => {
    if (isDark) c.fillRect(x + offset + columnIndex * scale, y + offset + rowIndex * scale, scale, scale);
  }));
  return true;
}
