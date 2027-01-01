// Loads one day's artwork into its page and connects the controls it supports.
// The README describes what a sketch receives and what it can return.

const config = JSON.parse(document.querySelector('#entry-data').textContent);
const wrap = document.querySelector('#stage-wrap');
const stage = document.querySelector('#stage');
const controls = document.querySelector('#controls');
const announcer = document.querySelector('#announcer');

const params = new URLSearchParams(location.search);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const published = config.status === 'published';
// Unfinished days show a placeholder sketch unless you add ?preview to the address.
const placeholder = !published && !params.has('preview');
if (placeholder) {
  Object.assign(config, { interactive: false, controls: ['playpause', 'fullscreen', 'hide-ui'], seed: config.day });
  config.display = { type: 'module', src: config.placeholder };
  params.delete('seed');
  stage.className = 'stage stage--module';
  wrap.className = 'stage-wrap stage-wrap--contained';
  wrap.style.cssText = '--ratio: 1.77778; --stage-background: #e5e5e2';
  stage.setAttribute('role', 'img');
  stage.setAttribute('aria-label', `Animated placeholder for ${config.label.toLowerCase()}. The artwork is not finished yet.`);
}

const announce = (message) => { announcer.textContent = message; };
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

// Seeded random numbers (mulberry32): the same seed always gives the same sequence.
function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function firstSeed() {
  const fromUrl = params.get('seed');
  if (fromUrl !== null && /^\d+$/.test(fromUrl)) return Number(fromUrl) >>> 0;
  return config.seed === null ? newSeed() : config.seed >>> 0;
}

function showError(error) {
  console.error(error);
  stage.innerHTML = '<p class="stage-message">This artwork could not load. Try refreshing the page.</p>';
}

// ------------------------------------------------------------------- modules

let instance = null;
let playing = true;
let cleanup = new AbortController();
let mountId = 0;

const stageSize = () => ({
  width: Math.max(1, Math.round(stage.clientWidth)),
  height: Math.max(1, Math.round(stage.clientHeight)),
  pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
});

function unmount() {
  cleanup.abort();
  try {
    instance?.destroy?.();
  } catch (error) {
    console.error(error);
  }
  instance = null;
  stage.replaceChildren();
}

async function mountModule(seed) {
  mountId += 1;
  const id = mountId;
  unmount();
  cleanup = new AbortController();
  const { default: create } = await import(new URL(config.display.src, document.baseURI).href);
  if (id !== mountId) return;
  const created = (await create({
    container: stage,
    ...stageSize(),
    seed,
    random: createRandom(seed),
    createRandom,
    day: config.day,
    reducedMotion,
    signal: cleanup.signal,
    announce,
  })) || {};
  if (id !== mountId) { // Restarted while this one was still loading.
    created.destroy?.();
    return;
  }
  instance = created;
  playing = true;
  // With reduced motion on, a work that can be paused waits for Play.
  if (reducedMotion && instance.pause && instance.play) setPlaying(false);
}

function setPlaying(next) {
  playing = next;
  if (next) instance.play(); else instance.pause();
  const button = controls.querySelector('[data-control="playpause"]');
  if (button) button.textContent = next ? 'Pause' : 'Play';
}

async function startModule() {
  await mountModule(firstSeed());
  let last = stageSize();
  new ResizeObserver(() => {
    const size = stageSize();
    if (size.width === last.width && size.height === last.height && size.pixelRatio === last.pixelRatio) return;
    last = size;
    instance?.resize?.(size);
  }).observe(stage);

  const supported = {
    restart: async () => {
      const seed = newSeed();
      const url = new URL(location.href);
      url.searchParams.set('seed', seed);
      history.replaceState(null, '', url);
      try {
        await mountModule(seed);
        setLabel('playpause', playing ? 'Pause' : 'Play');
        announce('Artwork restarted');
      } catch (error) {
        showError(error);
      }
    },
  };
  if (instance.play && instance.pause) supported.playpause = () => setPlaying(!playing);
  if (instance.snapshot) supported.save = savePng;
  return supported;
}

async function savePng() {
  try {
    const result = await instance.snapshot();
    const blob = result instanceof Blob ? result : await new Promise((done) => { result.toBlob(done, 'image/png'); });
    if (!blob) throw new Error('The artwork returned an empty image.');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${config.slug}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    announce('Image saved');
  } catch (error) {
    console.error(error);
    announce('The image could not be saved');
  }
}

// ---------------------------------------------------------- iframes and media

function startIframe() {
  const frame = document.createElement('iframe');
  frame.title = config.title;
  frame.allow = ['fullscreen', config.display.allow].filter(Boolean).join('; ');
  frame.src = config.display.src;
  stage.replaceChildren(frame);
  return { restart: () => { frame.src = config.display.src; announce('Artwork restarted'); } };
}

function startMedia() {
  stage.replaceChildren(...config.display.media.map((item) => {
    const isVideo = item.type === 'video' || /\.(mp4|webm|mov)$/i.test(item.src);
    const element = document.createElement(isVideo ? 'video' : 'img');
    if (isVideo) {
      element.controls = true;
      element.playsInline = true;
      element.preload = 'metadata';
      if (item.poster) element.poster = item.poster;
      element.setAttribute('aria-label', item.alt || config.title);
    } else {
      element.alt = item.alt || '';
    }
    element.src = item.src;
    return element;
  }));
  return {};
}

// ------------------------------------------------------------------ controls

const LABELS = {
  playpause: () => (playing ? 'Pause' : 'Play'),
  restart: () => (config.display.type === 'module' ? 'Regenerate' : 'Restart'),
  save: () => 'Save PNG',
  fullscreen: () => 'Fullscreen',
  'hide-ui': () => 'Hide interface',
};

function setLabel(name, text) {
  const button = controls.querySelector(`[data-control="${name}"]`);
  if (button) button.textContent = text;
}

function setInterfaceHidden(hidden) {
  document.body.classList.toggle('ui-hidden', hidden);
  setLabel('hide-ui', hidden ? 'Show interface' : 'Hide interface');
  // The text above the artwork has just come back, so return to the artwork.
  if (!hidden) wrap.scrollIntoView({ block: 'end' });
}

function buildControls(supported) {
  // iPhones can't make a page element fullscreen, so the button is left out there.
  if (document.fullscreenEnabled) {
    supported.fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : wrap.requestFullscreen());
    // Fullscreen opens with the interface hidden, and leaving it puts things back.
    let hiddenBefore = false;
    document.addEventListener('fullscreenchange', () => {
      const entered = Boolean(document.fullscreenElement);
      setLabel('fullscreen', entered ? 'Exit fullscreen' : 'Fullscreen');
      const toggle = controls.querySelector('[data-control="hide-ui"]');
      if (!toggle) return; // Without "Show interface", hiding would leave no way back.
      if (entered) hiddenBefore = document.body.classList.contains('ui-hidden');
      setInterfaceHidden(entered || hiddenBefore);
      if (entered) toggle.focus({ preventScroll: true }); // The pressed button is now hidden.
    });
  }
  supported['hide-ui'] = () => setInterfaceHidden(!document.body.classList.contains('ui-hidden'));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && document.body.classList.contains('ui-hidden')) setInterfaceHidden(false);
  });

  const allowed = config.controls || Object.keys(LABELS);
  for (const name of Object.keys(LABELS)) {
    if (!supported[name] || !allowed.includes(name)) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.control = name;
    button.textContent = LABELS[name]();
    button.addEventListener('click', supported[name]);
    controls.append(button);
  }
  controls.hidden = controls.childElementCount === 0;
}

// --------------------------------------------------------------------- start

if (config.interactive && config.display.type === 'module') {
  stage.tabIndex = 0;
  stage.setAttribute('role', 'application');
  stage.setAttribute('aria-label', `${config.title}, interactive artwork`);
}
const start = { module: startModule, iframe: startIframe, media: startMedia }[config.display.type];
Promise.resolve().then(start).then(buildControls).catch(showError);
addEventListener('pagehide', (event) => {
  if (!event.persisted && config.display.type === 'module') unmount();
});
