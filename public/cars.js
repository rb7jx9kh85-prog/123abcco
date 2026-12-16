// 30 voitures, de plus en plus chères. stats sur 10. fly = peut voler.
const CARS = [
  ['citadine','Pico Citadine','compact','#38BDF8',0,4,4,6,2,'Petite, agile, gratuite.'],
  ['berline','Berline Léman','sedan','#E2E8F0',0,5,4,5,3,'La fidèle de tous les jours.'],
  ['taxi','Taxi Genevois','sedan','#FACC15',0,5,5,5,3,'Connaît toutes les rues.'],
  ['pickup','Pickup Rocheux','pickup','#B45309',150,5,4,4,5,'Robuste mais lourd.'],
  ['hatch','Hot Hatch GTi','compact','#E11D48',300,6,6,7,3,'Nerveuse en ville.'],
  ['van','Van Alpin','van','#94A3B8',450,4,3,3,7,'Un tank... ou presque.'],
  ['buggy','Buggy des Dunes','buggy','#F97316',700,6,7,8,3,'Saute partout.'],
  ['police','Interceptor','sedan','#1E3A8A',1000,7,6,6,5,'Sirène incluse.'],
  ['muscle','Muscle V8','muscle','#DC2626',1400,7,8,5,4,'Du couple à revendre.'],
  ['rally','Rallye Montagne','compact','#2563EB',1900,7,7,8,4,'Né pour les virages.'],
  ['coupe','Coupé Riviera','sport','#10B981',2500,7,7,7,4,'Élégant et rapide.'],
  ['truck','Camion Monstre','pickup','#65A30D',3200,6,5,3,9,'Écrase le trafic... presque.'],
  ['gt','GT Lac Bleu','sport','#0EA5E9',4200,8,7,7,4,'Grand tourisme suisse.'],
  ['electric','Volt EV','sport','#A3E635',5500,8,9,7,4,'Accélération instantanée.'],
  ['super','Supercar Fulgur','super','#F59E0B',7000,9,8,7,4,'Le rêve sur roues.'],
  ['retro','Rétro 1965','muscle','#BE185D',9000,8,7,6,5,'Le charme d\'antan.'],
  ['f1','Monoplace F1','f1','#EF4444',12000,9,9,9,2,'Ultra-légère, ultra-rapide.'],
  ['armored','Blindée Coffre-Fort','van','#334155',15000,7,6,4,10,'Imperméable aux chocs.'],
  ['hyper','Hypercar Nébula','hyper','#8B5CF6',19000,10,9,8,4,'Au-delà de la vitesse.'],
  ['hover1','Glisseur Hover','hover','#22D3EE',24000,8,8,8,5,'Plane au-dessus de la route.',1],
  ['skycar','SkyCar Volante','sport','#F472B6',30000,8,8,8,5,'Déploie ses ailes.',1],
  ['drone','Taxi-Drone','drone','#FDE047',38000,8,8,9,4,'Quatre rotors, zéro bouchon.',1],
  ['jetcar','Jet-Car Réacteur','jet','#F8FAFC',48000,9,9,8,5,'Un réacteur dans le coffre.',1],
  ['dragon','Dragon de Feu','hyper','#B91C1C',60000,9,10,8,6,'Crache des flammes.',1],
  ['ufo','Soucoupe OVNI','ufo','#A7F3D0',75000,9,9,10,6,'Venue d\'ailleurs.',1],
  ['phantom','Phantom Furtif','jet','#111827',90000,10,9,9,6,'Invisible aux radars.',1],
  ['rocket','Fusée Orbitale','rocket','#FB923C',110000,10,10,8,6,'Décollage imminent.',1],
  ['gold','Lingot d\'Or','hyper','#EAB308',140000,10,10,9,8,'Pour les millionnaires.',1],
  ['quantum','Quantum X','ufo','#6366F1',180000,10,10,10,8,'Défie la physique.',1],
  ['legend','Légende Ultime','rocket','#FFFFFF',250000,10,10,10,10,'La voiture absolue.',1],
].map(([id,name,shape,color,price,speed,accel,handling,armor,desc,fly]) =>
  ({id,name,shape,color,price,speed,accel,handling,armor,desc,fly:!!fly}));

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = f < 0 ? 0 : 255, p = Math.abs(f);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return `rgb(${r},${g},${b})`;
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }

// Dessine une voiture vue de dessus centrée sur (0,0), largeur w, hauteur h (avant vers le haut).
function drawCar(c, car, w, h, t = 0, flying = false) {
  const col = car.color, dark = shade(col, -0.45), light = shade(col, 0.35);
  const glass = '#0F172A', wheel = '#111';
  const W = w / 2, H = h / 2;
  switch (car.shape) {
    case 'f1':
      c.fillStyle = wheel;
      for (const sy of [-0.6, 0.6]) for (const sx of [-1, 1]) c.fillRect(sx * W * 0.95 - w * 0.12, sy * H - h * 0.1, w * 0.24, h * 0.2);
      c.fillStyle = dark; c.fillRect(-W * 0.9, -H, w * 0.9, h * 0.08); c.fillRect(-W * 0.8, H - h * 0.1, w * 0.8, h * 0.1);
      c.fillStyle = col; rr(c, -W * 0.35, -H * 0.95, w * 0.35, h * 0.95, w * 0.15); c.fill();
      c.fillStyle = glass; c.beginPath(); c.ellipse(0, 0, W * 0.2, H * 0.15, 0, 0, 7); c.fill();
      return;
    case 'drone':
      c.fillStyle = dark; c.fillRect(-W, -2, w, 4); c.fillRect(-2, -H, 4, h);
      for (const [x, y] of [[-W, -H * 0.7], [W, -H * 0.7], [-W, H * 0.7], [W, H * 0.7]]) {
        c.fillStyle = 'rgba(200,220,255,.35)'; c.beginPath(); c.arc(x * 0.8, y, w * 0.28, 0, 7); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); const a = t * 30;
        c.moveTo(x * 0.8 + Math.cos(a) * w * 0.26, y + Math.sin(a) * w * 0.26); c.lineTo(x * 0.8 - Math.cos(a) * w * 0.26, y - Math.sin(a) * w * 0.26); c.stroke();
      }
      c.fillStyle = col; rr(c, -W * 0.55, -H * 0.55, w * 0.55, h * 0.55, 8); c.fill();
      c.fillStyle = glass; rr(c, -W * 0.35, -H * 0.45, w * 0.35, h * 0.2, 5); c.fill();
      return;
    case 'ufo': {
      c.fillStyle = dark; c.beginPath(); c.arc(0, 0, W * 1.05, 0, 7); c.fill();
      c.fillStyle = col; c.beginPath(); c.arc(0, 0, W * 0.95, 0, 7); c.fill();
      c.fillStyle = 'rgba(180,255,240,.7)'; c.beginPath(); c.arc(0, 0, W * 0.45, 0, 7); c.fill();
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + t * 3; c.fillStyle = i % 2 ? '#FDE047' : '#F472B6'; c.beginPath(); c.arc(Math.cos(a) * W * 0.75, Math.sin(a) * W * 0.75, 3, 0, 7); c.fill(); }
      return;
    }
    case 'rocket': {
      const fl = 0.7 + Math.random() * 0.3;
      c.fillStyle = '#FB923C'; c.beginPath(); c.moveTo(-W * 0.4, H * 0.8); c.lineTo(0, H * (1 + 0.6 * fl)); c.lineTo(W * 0.4, H * 0.8); c.fill();
      c.fillStyle = '#FDE047'; c.beginPath(); c.moveTo(-W * 0.2, H * 0.8); c.lineTo(0, H * (1 + 0.3 * fl)); c.lineTo(W * 0.2, H * 0.8); c.fill();
      c.fillStyle = dark; c.beginPath(); c.moveTo(-W, H * 0.8); c.lineTo(-W * 0.5, H * 0.1); c.lineTo(-W * 0.5, H * 0.8); c.fill();
      c.beginPath(); c.moveTo(W, H * 0.8); c.lineTo(W * 0.5, H * 0.1); c.lineTo(W * 0.5, H * 0.8); c.fill();
      c.fillStyle = col; c.beginPath(); c.moveTo(0, -H); c.quadraticCurveTo(W * 0.7, -H * 0.4, W * 0.55, H * 0.85); c.lineTo(-W * 0.55, H * 0.85); c.quadraticCurveTo(-W * 0.7, -H * 0.4, 0, -H); c.fill();
      c.fillStyle = '#E11D48'; c.beginPath(); c.moveTo(0, -H); c.quadraticCurveTo(W * 0.35, -H * 0.75, W * 0.4, -H * 0.55); c.lineTo(-W * 0.4, -H * 0.55); c.quadraticCurveTo(-W * 0.35, -H * 0.75, 0, -H); c.fill();
      c.fillStyle = glass; c.beginPath(); c.arc(0, -H * 0.25, W * 0.22, 0, 7); c.fill();
      return;
    }
    case 'jet':
      c.fillStyle = dark; c.beginPath(); c.moveTo(-W * 1.2, H * 0.3); c.lineTo(0, -H * 0.3); c.lineTo(W * 1.2, H * 0.3); c.lineTo(W * 1.2, H * 0.5); c.lineTo(-W * 1.2, H * 0.5); c.fill();
      c.fillStyle = col; c.beginPath(); c.moveTo(0, -H); c.lineTo(W * 0.5, -H * 0.3); c.lineTo(W * 0.5, H); c.lineTo(-W * 0.5, H); c.lineTo(-W * 0.5, -H * 0.3); c.fill();
      c.fillStyle = glass; c.beginPath(); c.ellipse(0, -H * 0.35, W * 0.25, H * 0.25, 0, 0, 7); c.fill();
      c.fillStyle = `rgba(56,189,248,${0.5 + Math.random() * 0.5})`; c.fillRect(-W * 0.3, H, w * 0.3, h * 0.15);
      return;
    case 'hover':
      c.fillStyle = 'rgba(34,211,238,.35)'; rr(c, -W * 1.1, -H * 1.02, w * 1.1, h * 1.04, w * 0.4); c.fill();
      c.fillStyle = col; rr(c, -W * 0.9, -H * 0.9, w * 0.9, h * 0.9, w * 0.35); c.fill();
      c.fillStyle = glass; rr(c, -W * 0.55, -H * 0.5, w * 0.55, h * 0.4, w * 0.2); c.fill();
      c.fillStyle = light; c.fillRect(-W * 0.7, H * 0.6, w * 0.7, 3);
      return;
  }
  // voitures à roues
  const body = { compact: [0.9, 0.85, 0.3], sedan: [0.95, 0.95, 0.22], sport: [0.95, 0.95, 0.35], super: [1, 1, 0.45],
    hyper: [1, 1, 0.5], muscle: [1, 1, 0.18], pickup: [1, 1, 0.12], van: [1, 1, 0.1], buggy: [0.8, 0.8, 0.3] }[car.shape] || [0.95, 0.95, 0.25];
  c.fillStyle = wheel;
  for (const sy of [-0.6, 0.6]) for (const sx of [-1, 1]) c.fillRect(sx > 0 ? W * body[0] - w * 0.08 : -W * body[0] - w * 0.04, sy * H - h * 0.1, w * 0.12, h * 0.2);
  c.fillStyle = col; rr(c, -W * body[0], -H * body[1], w * body[0], h * body[1], w * body[2]); c.fill();
  c.fillStyle = light; rr(c, -W * body[0] * 0.85, -H * body[1] * 0.95, w * body[0] * 0.85, h * 0.08, 4); c.fill();
  if (car.shape === 'pickup') {
    c.fillStyle = glass; rr(c, -W * 0.75, -H * 0.5, w * 0.75, h * 0.15, 4); c.fill();
    c.fillStyle = dark; rr(c, -W * 0.8, -H * 0.05, w * 0.8, h * 0.5, 4); c.fill();
  } else if (car.shape === 'van') {
    c.fillStyle = glass; rr(c, -W * 0.8, -H * 0.8, w * 0.8, h * 0.13, 4); c.fill();
    c.fillStyle = dark; c.fillRect(-W * 0.8, -H * 0.5, w * 0.8, h * 0.6);
  } else if (car.shape === 'buggy') {
    c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(-W * 0.6, -H * 0.4, w * 0.6, h * 0.5);
    c.fillStyle = '#111'; c.beginPath(); c.arc(0, 0, W * 0.25, 0, 7); c.fill();
  } else {
    const r = car.shape === 'super' || car.shape === 'hyper' ? 0.35 : 0.25;
    c.fillStyle = glass;
    rr(c, -W * 0.7, -H * r, w * 0.7, h * 0.18, 5); c.fill();
    c.fillStyle = dark; rr(c, -W * 0.65, -H * r + h * 0.09, w * 0.65, h * 0.3, 5); c.fill();
    c.fillStyle = glass; rr(c, -W * 0.6, H * 0.4, w * 0.6, h * 0.1, 4); c.fill();
    if (car.shape === 'muscle' || car.id === 'gt') { c.fillStyle = '#fff'; c.fillRect(-W * 0.12, -H * 0.95, w * 0.07, h * 0.95); c.fillRect(W * 0.05, -H * 0.95, w * 0.07, h * 0.95); }
    if (car.shape === 'hyper' || car.shape === 'super') { c.fillStyle = dark; c.fillRect(-W * 1.05, H * 0.82, w * 1.05, h * 0.07); }
  }
  if (car.id === 'police') { c.fillStyle = Math.floor(t * 6) % 2 ? '#EF4444' : '#3B82F6'; c.fillRect(-W * 0.5, -H * 0.05, w * 0.5, h * 0.06); }
  if (car.id === 'taxi') { c.fillStyle = '#111'; c.fillRect(-W * 0.3, -H * 0.02, w * 0.3, h * 0.05); }
  if (car.id === 'dragon') { c.fillStyle = `rgba(251,146,60,${0.6 + Math.random() * 0.4})`; c.beginPath(); c.moveTo(-W * 0.4, H); c.lineTo(0, H * (1.3 + Math.random() * 0.3)); c.lineTo(W * 0.4, H); c.fill(); }
  if (car.fly && flying && car.shape !== 'hover') { // ailes déployées
    c.fillStyle = 'rgba(226,232,240,.85)'; c.beginPath(); c.moveTo(-W, 0); c.lineTo(-W * 2, H * 0.3); c.lineTo(-W, H * 0.4); c.fill();
    c.beginPath(); c.moveTo(W, 0); c.lineTo(W * 2, H * 0.3); c.lineTo(W, H * 0.4); c.fill();
  }
  // phares
  c.fillStyle = '#FEF9C3'; c.fillRect(-W * 0.8, -H * body[1], w * 0.15, 3); c.fillRect(W * 0.8 - w * 0.15, -H * body[1], w * 0.15, 3);
  c.fillStyle = '#EF4444'; c.fillRect(-W * 0.8, H * body[1] - 3, w * 0.15, 3); c.fillRect(W * 0.8 - w * 0.15, H * body[1] - 3, w * 0.15, 3);
}
