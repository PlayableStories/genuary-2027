// Example artwork. Copy this file into a day's folder and change draw().
// Everything except create() itself is optional: leave out what you don't need,
// and the page hides the matching control.

export default function create({
  container, // the element to draw in
  width, height, pixelRatio, // its size in CSS pixels, and the screen density
  random, // seeded replacement for Math.random()
  reducedMotion, // true if the visitor asked for less motion
  signal, // pass to addEventListener so listeners are removed for you
}) {
  // --- Initialisation
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  container.append(canvas);

  const waves = Array.from({ length: 4 }, () => ({
    x: (random() - 0.5) * 7,
    y: (random() - 0.5) * 7,
    phase: random() * Math.PI * 2,
    speed: 0.15 + random() * 0.35,
  }));
  const pointer = { x: 0.5, y: 0.5, strength: 0, target: 0 };
  let columns = 44;
  let time = 0;
  let previous = 0;
  let frame = 0;
  let audio = null;

  // --- Drawing. Positions are 0 to 1, so the picture is the same at any size.
  function draw() {
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#0b0b0b';
    ctx.lineWidth = Math.max(0.75, width / 900);
    const step = width / columns;
    const rows = Math.ceil(height / step);
    ctx.beginPath();
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const x = (column + 0.5) * step;
        const y = (row + 0.5) * step;
        const u = x / width;
        const v = y / height;
        let angle = 0;
        for (const wave of waves) angle += Math.sin(u * wave.x + v * wave.y + wave.phase + time * wave.speed);
        const dx = u - pointer.x;
        const dy = (v - pointer.y) * (height / width);
        angle += Math.exp(-(dx * dx + dy * dy) * 30) * pointer.strength * Math.PI;
        const length = step * 0.62;
        ctx.moveTo(x - Math.cos(angle) * length, y - Math.sin(angle) * length);
        ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
      }
    }
    ctx.stroke();
  }

  // --- Animation loop
  function tick(now) {
    const delta = previous ? Math.min((now - previous) / 1000, 0.1) : 0;
    previous = now;
    time += delta;
    pointer.strength += (pointer.target - pointer.strength) * Math.min(1, delta * 6);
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

  // --- Responsive canvas
  function resize(size) {
    ({ width, height, pixelRatio } = size);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    draw();
  }

  // --- Mouse and touch. Pointer events cover both.
  canvas.style.touchAction = 'pan-y'; // a vertical swipe still scrolls the page
  function movePointer(event) {
    const box = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - box.left) / box.width;
    pointer.y = (event.clientY - box.top) / box.height;
    pointer.target = 1;
    if (!frame) { pointer.strength = 1; draw(); }
  }
  canvas.addEventListener('pointermove', movePointer, { signal });
  canvas.addEventListener('pointerleave', () => { pointer.target = 0; }, { signal });
  canvas.addEventListener('click', (event) => {
    movePointer(event);
    playTone(220 + (1 - pointer.y) * 440);
  }, { signal });

  // --- Keyboard. Listening on the container leaves the rest of the page alone.
  container.addEventListener('keydown', (event) => {
    const change = { ArrowUp: 4, ArrowDown: -4 }[event.key];
    if (!change) return;
    event.preventDefault();
    columns = Math.min(90, Math.max(12, columns + change));
    draw();
  }, { signal });

  // --- Sound. Created inside a click, so nothing plays until the visitor acts.
  function playTone(frequency) {
    audio = audio || new AudioContext();
    audio.resume();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.5);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.5);
  }

  resize({ width, height, pixelRatio });
  if (!reducedMotion) play();

  return {
    play, // play and pause together give a Play/Pause button
    pause,
    resize, // called with { width, height, pixelRatio }
    snapshot() { draw(); return canvas; }, // gives a Save PNG button
    destroy() { // called before a restart and when leaving the page
      pause();
      audio?.close();
      canvas.remove();
    },
  };
}
