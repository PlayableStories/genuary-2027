// The stand-in shown on every unfinished day: the day number as a moving
// halftone. The day is the seed, so each one has its own angle and rhythm.
// It is always drawn at 1920 x 1080 and scaled to fit its 16:9 frame.
// It is black and grey and labelled, so nobody takes it for the artwork.

const width = 1920;
const height = 1080;

const cell = height / 54;
const LEVELS = 48;
const MAX_RADIUS = cell * 0.56;

// Dots are stamped from ready-made circles instead of drawing thousands of arcs
// in every frame.
function makeStamps() {
  return Array.from({ length: LEVELS }, (_, level) => {
    const radius = ((level + 1) / LEVELS) * MAX_RADIUS;
    const stamp = document.createElement('canvas');
    stamp.width = stamp.height = Math.ceil(radius * 2) + 2;
    const s = stamp.getContext('2d');
    s.fillStyle = '#0b0b0b';
    s.arc(stamp.width / 2, stamp.width / 2, radius, 0, Math.PI * 2);
    s.fill();
    return stamp;
  });
}

export default function create({ container, random, day, signal }) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const label = document.createElement('p');
  label.className = 'placeholder-label';
  label.innerHTML = '<span>Placeholder</span><span>Artwork to come</span>';
  container.append(canvas, label);

  const angle = (random() - 0.5) * (Math.PI / 2);
  const waves = Array.from({ length: 3 }, () => ({
    x: (random() - 0.5) * 14,
    y: (random() - 0.5) * 14,
    speed: (0.4 + random() * 0.7) * (random() < 0.5 ? -1 : 1),
    phase: random() * Math.PI * 2,
  }));
  const pointer = { x: 0, y: 0, strength: 0, target: 0 };
  const stamps = makeStamps();
  let dots = [];
  let time = random() * 100;
  let previous = 0;
  let frame = 0;

  // Draws the number on a hidden canvas, then notes which dots fall inside it.
  function layout() {
    const mask = document.createElement('canvas');
    mask.width = width;
    mask.height = height;
    const m = mask.getContext('2d', { willReadFrequently: true });
    const text = String(day);
    m.font = '500 100px "Helvetica Neue", Helvetica, Arial, sans-serif';
    const box = m.measureText(text);
    const inkWidth = box.actualBoundingBoxLeft + box.actualBoundingBoxRight;
    const inkHeight = box.actualBoundingBoxAscent + box.actualBoundingBoxDescent;
    const scale = Math.min((width * 0.78) / inkWidth, (height * 0.7) / inkHeight);
    m.setTransform(scale, 0, 0, scale, width / 2, height / 2);
    m.fillText(text, (box.actualBoundingBoxLeft - box.actualBoundingBoxRight) / 2,
      (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
    const pixels = m.getImageData(0, 0, width, height).data;

    const reach = Math.ceil(Math.hypot(width, height) / 2 / cell) + 1;
    const cos = Math.cos(angle) * cell;
    const sin = Math.sin(angle) * cell;
    dots = [];
    for (let row = -reach; row <= reach; row += 1) {
      for (let column = -reach; column <= reach; column += 1) {
        const x = width / 2 + column * cos - row * sin;
        const y = height / 2 + column * sin + row * cos;
        if (x < -cell || y < -cell || x > width + cell || y > height + cell) continue;
        const px = Math.round(x);
        const py = Math.round(y);
        const inside = px >= 0 && py >= 0 && px < width && py < height && pixels[(py * width + px) * 4 + 3] > 127;
        dots.push({ x, y, inside });
      }
    }
  }

  function draw() {
    ctx.fillStyle = '#e5e5e2';
    ctx.fillRect(0, 0, width, height);
    const size = Math.min(width, height);
    for (const dot of dots) {
      let wave = 0;
      for (const w of waves) wave += Math.sin((dot.x / size) * w.x + (dot.y / size) * w.y + time * w.speed + w.phase);
      const swell = wave / 6 + 0.5; // 0 to 1
      let radius = dot.inside ? 0.38 + swell * 0.14 : 0.04 + swell * 0.13;
      if (pointer.strength > 0.01) {
        const distance = Math.hypot(dot.x - pointer.x, dot.y - pointer.y) / size;
        const near = Math.exp(-distance * distance * 60) * pointer.strength;
        radius += (dot.inside ? -0.22 : 0.16) * near;
      }
      const level = Math.round((radius * cell / MAX_RADIUS) * LEVELS) - 1;
      const stamp = stamps[Math.max(0, Math.min(LEVELS - 1, level))];
      ctx.drawImage(stamp, dot.x - stamp.width / 2, dot.y - stamp.width / 2);
    }
  }

  function tick(now) {
    const delta = previous ? Math.min((now - previous) / 1000, 0.1) : 0;
    previous = now;
    time += delta;
    pointer.strength += (pointer.target - pointer.strength) * Math.min(1, delta * 5);
    draw();
    frame = requestAnimationFrame(tick);
  }
  function play() {
    if (frame) return;
    previous = 0;
    frame = requestAnimationFrame(tick);
  }
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('pointermove', (event) => {
    const box = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - box.left) / box.width) * width;
    pointer.y = ((event.clientY - box.top) / box.height) * height;
    pointer.target = 1;
  }, { signal });
  canvas.addEventListener('pointerleave', () => { pointer.target = 0; }, { signal });

  layout();
  draw();
  play();
  return { play, pause, destroy: pause };
}
