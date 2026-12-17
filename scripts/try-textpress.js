import { randomBytes } from 'node:crypto';
import textpress from 'textpress-wasm';

const { createTextPress } = textpress;

const FORMATS = ['.huff', '.lz78', '.hlz'];

// Sample with ASCII, Hindi, emoji, and CRLF line endings repeated so compression shrinks it.
const utf8Sample = Buffer.from(
  'Textpress sample line — हिंदी पाठ 😀\r\n'.repeat(200),
  'utf8'
);

const tp = await createTextPress();
console.log(`Loaded textpress-wasm v${tp.version}`);
console.log(`\n1) UTF-8 round-trip (${utf8Sample.byteLength} bytes):`);

for (const format of FORMATS) {
  const compressed = tp.compress(utf8Sample, format);
  const restored = tp.decompress(compressed.data);
  const exactMatch = Buffer.compare(utf8Sample, Buffer.from(restored.data)) === 0;

  console.log(
    `  ${format.padEnd(5)} -> ${compressed.algorithm.padEnd(19)} | ` +
      `${compressed.originalSize} B -> ${compressed.compressedSize} B ` +
      `(${compressed.ratio.toFixed(1)}% saved) | exactMatch=${exactMatch}`
  );

  if (!exactMatch) {
    throw new Error(`Unexpected UTF-8 round-trip mismatch for ${format}`);
  }
}

console.log('\n2) Random bytes with .lz78 (expected to fail round-trip):');
const randomSample = randomBytes(1024);
const lz78Out = tp.compress(randomSample, '.lz78');
const lz78Back = tp.decompress(lz78Out.data);
const randomMatch = Buffer.compare(randomSample, Buffer.from(lz78Back.data)) === 0;

console.log(
  `  .lz78 -> original=${randomSample.byteLength} B, ` +
    `compressed=${lz78Out.compressedSize} B, ` +
    `restored=${lz78Back.restoredSize} B, exactMatch=${randomMatch}`
);
