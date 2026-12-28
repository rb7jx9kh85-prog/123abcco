// Génère dist/ : la page, l'icône et le dépôt Cydia (.deb qui installe un WebClip).
const fs = require('fs'), zlib = require('zlib'), crypto = require('crypto');
const hote = process.env.VERCEL_PROJECT_PRODUCTION_URL || 'horloge-ipad2.vercel.app';
const url = 'https://' + hote + '/';

function crc(b) {
  let c = ~0;
  for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
  return ~c >>> 0;
}
function bloc(type, data) {
  const t = Buffer.concat([Buffer.from(type), data]), n = Buffer.alloc(4), s = Buffer.alloc(4);
  n.writeUInt32BE(data.length); s.writeUInt32BE(crc(t));
  return Buffer.concat([n, t, s]);
}
function icone(N) { // cadran blanc sur fond noir
  const img = Buffer.alloc((N * 3 + 1) * N);
  const dist = (x, y, a, b, c, d) => {
    const k = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)));
    return Math.hypot(x - a - k * (c - a), y - b - k * (d - b));
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, r = Math.hypot(u - .5, v - .5);
    const blanc = Math.abs(r - .37) < .025 || dist(u, v, .5, .5, .5, .24) < .025 || dist(u, v, .5, .5, .68, .58) < .025;
    img.fill(blanc ? 255 : 20, y * (N * 3 + 1) + 1 + x * 3, y * (N * 3 + 1) + 4 + x * 3);
  }
  const h = Buffer.alloc(13);
  h.writeUInt32BE(N, 0); h.writeUInt32BE(N, 4); h[8] = 8; h[9] = 2;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), bloc('IHDR', h), bloc('IDAT', zlib.deflateSync(img)), bloc('IEND', Buffer.alloc(0))]);
}
function tar(entrees) {
  const out = [];
  for (const [nom, data, mode] of entrees) {
    const dir = data === null, h = Buffer.alloc(512), taille = dir ? 0 : data.length;
    const oct = (v, pos, len) => h.write(v.toString(8).padStart(len - 1, '0'), pos);
    h.write(nom, 0); oct(mode, 100, 8); oct(0, 108, 8); oct(0, 116, 8); oct(taille, 124, 12); oct(0, 136, 12);
    h.fill(' ', 148, 156); h.write(dir ? '5' : '0', 156); h.write('ustar\x0000', 257);
    h.write('root', 265); h.write('wheel', 297);
    h.write(h.reduce((a, b) => a + b, 0).toString(8).padStart(6, '0') + '\0 ', 148);
    out.push(h);
    if (!dir) out.push(data, Buffer.alloc((512 - taille % 512) % 512));
  }
  out.push(Buffer.alloc(1024));
  return zlib.gzipSync(Buffer.concat(out));
}
function ar(membres) {
  const out = [Buffer.from('!<arch>\n')];
  for (const [nom, data] of membres) {
    out.push(Buffer.from(nom.padEnd(16) + '0'.padEnd(12) + '0'.padEnd(6) + '0'.padEnd(6) + '100644'.padEnd(8) + String(data.length).padEnd(10) + '`\n'), data);
    if (data.length % 2) out.push(Buffer.from('\n'));
  }
  return Buffer.concat(out);
}

const icon = icone(144);
const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Title</key><string>Horloge</string>
<key>URL</key><string>${url}</string>
<key>FullScreen</key><true/>
<key>IsRemovable</key><true/>
<key>IconIsPrecomposed</key><false/>
</dict></plist>
`;
const control = `Package: ch.horloge.ipad2
Name: Horloge Météo
Version: 1.0.0
Architecture: iphoneos-arm
Section: Utilities
Maintainer: Horloge
Author: Horloge
Depends: firmware (>= 5.0)
Description: Horloge plein écran avec température et météo.
`;
const relancer = '#!/bin/sh\nif [ -n "$CYDIA" ]; then\n  set -- $CYDIA\n  eval "echo finish:restart >&$1"\nfi\nexit 0\n';
const clip = './var/mobile/Library/WebClips/ch.horloge.ipad2.webclip/';
const dossiers = ['./', './var/', './var/mobile/', './var/mobile/Library/', './var/mobile/Library/WebClips/', clip];
const deb = ar([
  ['debian-binary', Buffer.from('2.0\n')],
  ['control.tar.gz', tar([['./', null, 0o755], ['./control', Buffer.from(control), 0o644],
    ['./postinst', Buffer.from(relancer), 0o755], ['./postrm', Buffer.from(relancer), 0o755]])],
  ['data.tar.gz', tar(dossiers.map(d => [d, null, 0o755]).concat([
    [clip + 'Info.plist', Buffer.from(plist), 0o644], [clip + 'icon.png', icon, 0o644]]))],
]);
const somme = (a, b) => crypto.createHash(a).update(b).digest('hex');
const fichier = 'debs/ch.horloge.ipad2_1.0.0_iphoneos-arm.deb';
const paquets = control + `Filename: ${fichier}\nSize: ${deb.length}\nMD5sum: ${somme('md5', deb)}\nSHA1: ${somme('sha1', deb)}\n\n`;

fs.mkdirSync('dist/debs', { recursive: true });
fs.copyFileSync('index.html', 'dist/index.html');
fs.writeFileSync('dist/icon.png', icon);
fs.writeFileSync('dist/CydiaIcon.png', icon);
fs.writeFileSync('dist/' + fichier, deb);
fs.writeFileSync('dist/Packages', paquets);
fs.writeFileSync('dist/Packages.gz', zlib.gzipSync(paquets));
fs.writeFileSync('dist/Release', 'Origin: Horloge\nLabel: Horloge\nSuite: stable\nCodename: ios\nArchitectures: iphoneos-arm\nComponents: main\nDescription: Horloge météo pour iPad 2\n');
console.log('Dépôt Cydia généré pour ' + url);
