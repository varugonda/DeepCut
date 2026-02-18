const { PNG } = require('pngjs');
const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname, '..', 'public');
// Theme color #111827 = rgb(17, 24, 39)
const r = 17, g = 24, b = 39;

function writeIcon(size) {
  return new Promise((resolve, reject) => {
    const png = new PNG({ width: size, height: size });
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (size * y + x) << 2;
        png.data[i] = r;
        png.data[i + 1] = g;
        png.data[i + 2] = b;
        png.data[i + 3] = 255;
      }
    }
    const out = path.join(publicDir, `pwa-${size}x${size}.png`);
    const stream = fs.createWriteStream(out);
    stream.on('finish', resolve);
    stream.on('error', reject);
    png.pack().pipe(stream);
  });
}

(async () => {
  await Promise.all([writeIcon(192), writeIcon(512)]);
  console.log('Created pwa-192x192.png and pwa-512x512.png in public/');
})();
