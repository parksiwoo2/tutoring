// A metronome test fixture: sixteen short impulses at 120 BPM, no accompaniment.
const fs = require('node:fs');
const path = require('node:path');
const rate = 16000,
  seconds = 8;
const pcm = Buffer.alloc(rate * seconds * 2);
for (let beat = 0; beat < 16; beat++) {
  for (let i = 0; i < 340; i++) {
    const tone = beat % 4 === 0 ? 1450 : 950;
    const amplitude =
      Math.sin((2 * Math.PI * tone * i) / rate) * Math.exp(-i / 65) * 9500;
    pcm.writeInt16LE(Math.round(amplitude), ((beat * rate) / 2 + i) * 2);
  }
}
const head = Buffer.alloc(44);
head.write('RIFF');
head.writeUInt32LE(36 + pcm.length, 4);
head.write('WAVEfmt ', 8);
head.writeUInt32LE(16, 16);
head.writeUInt16LE(1, 20);
head.writeUInt16LE(1, 22);
head.writeUInt32LE(rate, 24);
head.writeUInt32LE(rate * 2, 28);
head.writeUInt16LE(2, 32);
head.writeUInt16LE(16, 34);
head.write('data', 36);
head.writeUInt32LE(pcm.length, 40);
for (const dir of ['../media', '../../front/public/mock']) {
  const dest = path.resolve(__dirname, dir);
  fs.mkdirSync(dest, { recursive: true });
  fs.writeFileSync(path.join(dest, 'click-v1.wav'), Buffer.concat([head, pcm]));
}
