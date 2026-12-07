// ---------------------------------------------------------------------------
// Identité du player
// ---------------------------------------------------------------------------

export const WIND_CREATOR_TITLE = 'windCreator';

export const isWindCreator = title => title === WIND_CREATOR_TITLE;

export const WIND_DEFAULT_FILTER = 900;
export const WIND_FILTER_MAX = 5000;
export const WIND_MIN_GAIN = 0.0;

/** Une seule piste de vent. */
export const MAX_WIND_LAYERS = 1;

// ---------------------------------------------------------------------------
// Une piste = bruit → HP → LP → gain (Perlin à sa speed)
// ---------------------------------------------------------------------------

/** Réglages par défaut d'une nouvelle piste (profil flutter). */
export const DEFAULT_LAYER_SETTINGS = {
  enabled: true,
  volume: 0.7,
  speed: 0.0245,
  highpass: 700,
  lowpass: 8000,
};

/** Curseurs de la piste (HP/LP → BandFilterSlider ; le volume = celui de la carte). */
export const WIND_LAYER_SLIDERS = [
  {
    key: 'speed',
    label: 'Speed',
    icon: 'gauge-high',
    min: 0.0005,
    max: 0.08,
    step: 0.0005,
  },
];

/** Plage Hz du slider bande par piste (alignée sur l’ancien LP wind). */
export const WIND_BAND_FILTER = {
  min: 20,
  max: 12000,
  step: 10,
  gap: 50,
};

let layerIdCounter = 1;

export function createWindLayer(overrides = {}) {
  const id = `layer-${layerIdCounter++}`;
  return {
    id,
    ...DEFAULT_LAYER_SETTINGS,
    ...overrides,
  };
}

/**
 * Plage d'intensité (0 = silence, 1 = tempête) : au gré des rafales, le vent
 * varie entre `intensityMin` et `intensityMax`. 50–90 % = le vent d'origine.
 */
export const DEFAULT_WIND_INTENSITY_MIN = 0.5;
export const DEFAULT_WIND_INTENSITY_MAX = 0.9;

/** Curseur double de la plage d'intensité. */
export const WIND_INTENSITY_RANGE = { min: 0, max: 1, step: 0.01, gap: 0.05 };

/**
 * Paramètres live (state React + lecture à chaque tick audio).
 * Une seule piste (flutter).
 */
export const DEFAULT_WIND_PARAMS = {
  intensityMin: DEFAULT_WIND_INTENSITY_MIN,
  intensityMax: DEFAULT_WIND_INTENSITY_MAX,
  layers: [
    createWindLayer({
      volume: 0.7,
      speed: 0.0245,
      highpass: 700,
      lowpass: 8000,
    }),
  ],
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function normalizeLayer(layer) {
  const base = { ...DEFAULT_LAYER_SETTINGS, ...layer };
  if (base.volume == null && base.weight != null) {
    base.volume = base.weight;
  }
  delete base.weight;
  if (!base.id) {
    base.id = `layer-${layerIdCounter++}`;
  }
  // Piste unique : plus d'interrupteur, elle est toujours active.
  base.enabled = true;
  return base;
}

function readIntensity(value, fallback) {
  const n = Number(value);
  return value != null && Number.isFinite(n) ? clamp(n, 0, 1) : fallback;
}

/** Plage [min, max] valide (min ≤ max) à partir de params bruts. */
export function windIntensityRange(params) {
  const min = readIntensity(params?.intensityMin, DEFAULT_WIND_INTENSITY_MIN);
  const max = readIntensity(params?.intensityMax, DEFAULT_WIND_INTENSITY_MAX);
  return min <= max ? [min, max] : [max, min];
}

/** Fusionne les params UI avec les défauts. */
export function mergeWindParams(partial) {
  const base = DEFAULT_WIND_PARAMS;
  const incoming = partial || {};

  let layers;
  if (Array.isArray(incoming.layers) && incoming.layers.length > 0) {
    layers = incoming.layers.slice(0, MAX_WIND_LAYERS).map(normalizeLayer);
  } else {
    layers = base.layers.map(layer => normalizeLayer({ ...layer }));
  }

  const [intensityMin, intensityMax] = windIntensityRange(incoming);

  return {
    ...base,
    ...incoming,
    intensityMin,
    intensityMax,
    layers,
  };
}

/** Serializable snapshot of wind params (strips non-JSON-safe fields). */
export function serializeWindParams(params) {
  const merged = mergeWindParams(params);
  return {
    intensityMin: merged.intensityMin,
    intensityMax: merged.intensityMax,
    layers: merged.layers.map(layer => ({
      id: layer.id,
      enabled: Boolean(layer.enabled),
      volume: Number(layer.volume),
      speed: Number(layer.speed),
      highpass: Number(layer.highpass),
      lowpass: Number(layer.lowpass),
    })),
  };
}

// ---------------------------------------------------------------------------
// 1) Bruit rose
// ---------------------------------------------------------------------------

export function fillPinkNoise(samples) {
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < samples.length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    samples[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
}

// ---------------------------------------------------------------------------
// 2) Graphe
//
//   bruit rose stéréo ─┬─ piste i : HP → LP → gain → pan ─┐
//                      ├─ sifflement : bande étroite → gain ┼─ masterGain
//                      └─ grondement : LP grave → gain ─────┘
//
// Toujours MAX_WIND_LAYERS slots (slots inutilisés = gain 0).
// ---------------------------------------------------------------------------

/**
 * @returns {{
 *   masterGain: GainNode,
 *   layerNodes: Array<{ highpass: BiquadFilterNode, lowpass: BiquadFilterNode, gain: GainNode, panner: StereoPannerNode }>
 * }}
 * `layerNodes.whistle` / `layerNodes.rumble` hold the two shared voices.
 */
export function buildWindLayerGraph(audioCtx, inputNode, initialLayers) {
  const layersConfig = Array.isArray(initialLayers)
    ? initialLayers
    : DEFAULT_WIND_PARAMS.layers;
  const t = audioCtx.currentTime;

  const masterGain = audioCtx.createGain();
  masterGain.gain.value = 0;

  const layerNodes = [];

  for (let i = 0; i < MAX_WIND_LAYERS; i++) {
    const cfg = layersConfig[i] || DEFAULT_LAYER_SETTINGS;

    const highpass = audioCtx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(cfg.highpass, t);
    highpass.Q.setValueAtTime(0.7, t);

    const lowpass = audioCtx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(cfg.lowpass, t);
    lowpass.Q.setValueAtTime(0.7, t);

    const gain = audioCtx.createGain();
    gain.gain.value = 0;

    const panner = audioCtx.createStereoPanner();
    panner.pan.value = 0;

    // Pas de connexion à la source ici : startWindModulation ne branche que
    // les voix audibles (une voix débranchée ne coûte rien au rendu).
    highpass.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(panner);
    panner.connect(masterGain);

    setBlockRate(highpass.frequency);
    setBlockRate(lowpass.frequency);
    setBlockRate(panner.pan);

    layerNodes.push({ highpass, lowpass, gain, panner, entry: highpass });
  }

  // Sifflement (vent dans les câbles / interstices) : bande très étroite.
  const whistleFilter = audioCtx.createBiquadFilter();
  whistleFilter.type = 'bandpass';
  whistleFilter.frequency.setValueAtTime(700, t);
  whistleFilter.Q.setValueAtTime(WHISTLE_Q, t);
  setBlockRate(whistleFilter.frequency);
  const whistleGain = audioCtx.createGain();
  whistleGain.gain.value = 0;
  whistleFilter.connect(whistleGain);
  whistleGain.connect(masterGain);

  // Grondement : le corps grave du vent.
  const rumbleFilter = audioCtx.createBiquadFilter();
  rumbleFilter.type = 'lowpass';
  rumbleFilter.frequency.setValueAtTime(RUMBLE_CUTOFF, t);
  rumbleFilter.Q.setValueAtTime(0.5, t);
  const rumbleGain = audioCtx.createGain();
  rumbleGain.gain.value = 0;
  inputNode.connect(rumbleFilter);
  rumbleFilter.connect(rumbleGain);
  rumbleGain.connect(masterGain);

  layerNodes.whistle = { filter: whistleFilter, gain: whistleGain, entry: whistleFilter };
  layerNodes.rumble = { filter: rumbleFilter, gain: rumbleGain };

  layerNodes.input = inputNode;

  return { masterGain, layerNodes };
}

// ---------------------------------------------------------------------------
// Branchement paresseux : sur un mobile d'entrée de gamme, chaque filtre
// qui tourne pour rien suffit à provoquer des micro-coupures. Une voix n'est
// reliée à la source que tant que son gain programmé n'est pas nul.
// ---------------------------------------------------------------------------

function connectVoice(input, voice) {
  if (voice.connected) return;
  input.connect(voice.entry);
  voice.connected = true;
}

function disconnectVoice(input, voice) {
  if (!voice.connected) return;
  try {
    input.disconnect(voice.entry);
  } catch {
    /* already disconnected */
  }
  voice.connected = false;
}

/** Note qu'une voix est programmée à `gain` au temps `time`. */
function trackVoice(input, voice, gain, time) {
  if (gain > 0) {
    voice.offAt = null;
    connectVoice(input, voice);
  } else if (voice.offAt == null) {
    voice.offAt = time;
  }
}

/** Débranche les voix restées muettes depuis qu'elles ont atteint 0. */
function releaseSilentVoices(layerNodes, now) {
  for (const voice of [...layerNodes, layerNodes.whistle]) {
    if (voice.connected && voice.offAt != null && now > voice.offAt + 0.1) {
      disconnectVoice(layerNodes.input, voice);
    }
  }
}

/**
 * Calcule le paramètre une fois par bloc de 128 échantillons au lieu de
 * chaque échantillon. Pour une fréquence de filtre automatisée, ça évite de
 * recalculer les coefficients 48 000 fois par seconde (trop lourd sur mobile).
 */
function setBlockRate(param) {
  try {
    param.automationRate = 'k-rate';
  } catch {
    /* navigateur sans automationRate : reste a-rate */
  }
}

function safeDisconnect(node) {
  try {
    node?.disconnect();
  } catch {
    /* already disconnected */
  }
}

export function disconnectWindLayerGraph(layerNodes) {
  if (!layerNodes) return;
  for (const nodes of layerNodes) {
    if (!nodes) continue;
    safeDisconnect(nodes.highpass);
    safeDisconnect(nodes.lowpass);
    safeDisconnect(nodes.gain);
    safeDisconnect(nodes.panner);
  }
  for (const voice of [layerNodes.whistle, layerNodes.rumble]) {
    safeDisconnect(voice?.filter);
    safeDisconnect(voice?.gain);
  }
}

// ---------------------------------------------------------------------------
// 3) Modèle de vent
//
// Une seule « vitesse de vent » globale (houle lente + rafales) pilote toutes
// les pistes, chacune ajoutant sa propre turbulence à sa `speed`. Chaque
// enveloppe monte vite et retombe lentement (comme une vraie rafale). La
// vitesse ouvre les filtres (rafale = plus brillante), élargit la stéréo,
// fait monter le sifflement et gonfle le grondement.
// ---------------------------------------------------------------------------

/** Pas de simulation (s) — `speed` avance le bruit d'autant par pas. */
const STEP = 0.08;
/** Horizon programmé à l'avance sur l'horloge audio (s). */
const LOOKAHEAD = 1.5;
/** Fréquence de remplissage de l'horizon (ms). */
const REFILL_EVERY_MS = 250;
/** Plancher de gain du modèle d'origine (atteint à 50 % d'intensité). */
const GAIN_FLOOR = 0.12;
/** Courbe d'intensité (>1 = rafales plus marquées). */
const INTENSITY_CURVE = 2.2;
/** Constantes de temps (s) de l'enveloppe des rafales. */
const GUST_ATTACK = 0.45;
const GUST_RELEASE = 2.2;
/** Part du vent global dans chaque piste (le reste = turbulence propre). */
const GLOBAL_SHARE = 0.55;
/** Avance du bruit global par pas (rafales ~ 7 s, houle ~ 30 s). */
const GLOBAL_RATE = 0.012;
const SWELL_RATIO = 0.22;
const PAN_RATE = 0.004;
const PAN_DEPTH = 0.4;
const WHISTLE_Q = 22;
const WHISTLE_LEVEL = 1.8;
const RUMBLE_CUTOFF = 140;
const RUMBLE_LEVEL = 0.55;

// Bruit de gradient 1D à gradients aléatoires (moins régulier que ±x).
const GRADIENTS = Float32Array.from({ length: 256 }, () => Math.random() * 2 - 1);

function gradientNoise(x) {
  const i = Math.floor(x);
  const f = x - i;
  const a = GRADIENTS[i & 255] * f;
  const b = GRADIENTS[(i + 1) & 255] * (f - 1);
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  return (a + u * (b - a)) * 2;
}

/** Bruit fractal (3 octaves) ramené dans [0, 1]. */
function fbm01(x) {
  const v =
    0.57 * gradientNoise(x) +
    0.29 * gradientNoise(x * 2.03 + 17.1) +
    0.14 * gradientNoise(x * 4.11 + 41.7);
  return clamp(0.5 + v * 0.75, 0, 1);
}

/** Étire autour du milieu pour des creux et des rafales plus francs. */
function contrast(v, amount = 2.4) {
  return clamp(0.5 + (v - 0.5) * amount, 0, 1);
}

/** Suiveur d'enveloppe asymétrique : attaque rapide, relâche lente. */
function follow(current, target, tauScale = 1) {
  const tau = (target > current ? GUST_ATTACK : GUST_RELEASE) * tauScale;
  return current + (target - current) * (1 - Math.exp(-STEP / tau));
}

function createWindState() {
  const seed = () => Math.random() * 200;
  return {
    globalTime: seed(),
    globalEnv: 0.35,
    whistleTime: seed(),
    layers: Array.from({ length: MAX_WIND_LAYERS }, () => ({
      time: seed(),
      panTime: seed(),
      env: 0.35,
    })),
  };
}

function cloneWindState(state) {
  return {
    ...state,
    layers: state.layers.map(layer => ({ ...layer })),
  };
}

// ---------------------------------------------------------------------------
// Plage d'intensité. Le modèle (enveloppe 0 → 1) reproduit un vent qui souffle
// entre REF_LOW et REF_HIGH. L'enveloppe est projetée dans la plage choisie
// puis ramenée dans les unités du modèle : sous 0 le vent s'éteint (plus
// sourd, jusqu'au silence), au-dessus de 1 il passe en tempête.
// ---------------------------------------------------------------------------

const REF_LOW = DEFAULT_WIND_INTENSITY_MIN;
const REF_HIGH = DEFAULT_WIND_INTENSITY_MAX;
/** Enveloppe du modèle à 100 % d'intensité (tempête). */
const STORM_ENV = (1 - REF_LOW) / (REF_HIGH - REF_LOW);
/** Fermeture max des filtres quand le vent s'éteint. */
const CALM_FILTER_ENV = -0.5;
/** Pente du fondu vers le silence sous REF_LOW. */
const QUIET_CURVE = 1.2;

/** Enveloppe [0, 1] → enveloppe du modèle + atténuation vers le silence. */
function toModelEnv(env, [min, max]) {
  const strength = min + (max - min) * env;
  return {
    env: (strength - REF_LOW) / (REF_HIGH - REF_LOW),
    quiet:
      strength >= REF_LOW
        ? 1
        : Math.pow(Math.max(0, strength) / REF_LOW, QUIET_CURVE),
  };
}

/**
 * Avance la simulation d'un pas et renvoie les valeurs cibles des nœuds.
 * `range` = [intensité min, intensité max]. Mute `state`.
 */
function stepWind(state, layers, range) {
  const swell = fbm01(state.globalTime * SWELL_RATIO);
  const gust = contrast(fbm01(state.globalTime));
  state.globalEnv = follow(state.globalEnv, 0.4 * swell + 0.6 * gust);
  state.globalTime += GLOBAL_RATE;
  const globalWind = toModelEnv(state.globalEnv, range);
  const g = clamp(globalWind.env, 0, STORM_ENV);

  const out = { layers: [], whistleFreq: 0, whistleGain: 0, rumbleGain: 0 };
  let activeVolume = 0;

  for (let i = 0; i < MAX_WIND_LAYERS; i++) {
    const layer = layers[i];
    const ls = state.layers[i];

    const hpHz = clamp(layer?.highpass ?? DEFAULT_LAYER_SETTINGS.highpass, 20, 8000);
    const lpHz = clamp(Math.max(layer?.lowpass ?? DEFAULT_LAYER_SETTINGS.lowpass, hpHz + 50), 80, 16000);

    if (!layer || !layer.enabled) {
      out.layers.push({ active: false, gain: 0, highpass: hpHz, lowpass: lpHz, pan: 0 });
      continue;
    }

    const speed = Math.max(0.0001, layer.speed);
    const own = contrast(fbm01(ls.time));
    ls.time += speed;
    // Les pistes rapides réagissent plus vite.
    const tauScale = clamp(DEFAULT_LAYER_SETTINGS.speed / speed, 0.4, 2.5);
    ls.env = follow(ls.env, GLOBAL_SHARE * g + (1 - GLOBAL_SHARE) * own, tauScale);
    // Re-étirer : le mélange global/propre tasse la dynamique vers le milieu.
    const wind = toModelEnv(contrast(ls.env, 1.5), range);
    const env = clamp(wind.env, CALM_FILTER_ENV, STORM_ENV);
    const push = Math.max(0, env);

    const intensity =
      wind.quiet * (GAIN_FLOOR + (1 - GAIN_FLOOR) * Math.pow(push, INTENSITY_CURVE));
    // La bande réglée par l'utilisateur est l'ouverture d'une rafale forte :
    // au calme le passe-bas se referme vers le grave (en log), en tempête
    // il s'ouvre au-delà.
    const lowpass = hpHz * Math.pow(lpHz / hpHz, 0.5 + 0.5 * env);
    const highpass = hpHz * (0.85 + 0.25 * env);
    ls.panTime += PAN_RATE * (1 + i * 0.37);
    const pan = gradientNoise(ls.panTime) * PAN_DEPTH * (0.35 + 0.65 * push);

    out.layers.push({
      active: true,
      gain: Math.max(0, layer.volume * intensity),
      highpass,
      lowpass: Math.min(18000, Math.max(lowpass, highpass + 50)),
      pan: clamp(pan, -1, 1),
    });
    activeVolume += layer.volume;
  }

  // Sifflement : n'apparaît que dans les rafales fortes, hauteur liée au vent.
  const level = Math.min(1, activeVolume);
  state.whistleTime += 0.03;
  out.whistleFreq = 420 + 900 * g + 60 * gradientNoise(state.whistleTime);
  out.whistleGain =
    WHISTLE_LEVEL * level * Math.pow(clamp((g - 0.55) / 0.45, 0, 1), 2);
  out.rumbleGain = RUMBLE_LEVEL * level * globalWind.quiet * (0.3 + 0.7 * g);

  return out;
}

/** Fige un AudioParam à sa valeur courante à `time` (sans saut). */
function holdParam(param, time) {
  if (typeof param.cancelAndHoldAtTime === 'function') {
    param.cancelAndHoldAtTime(time);
  } else {
    const current = param.value;
    param.cancelScheduledValues(time);
    param.setValueAtTime(current, time);
  }
}

function windParams(layerNodes) {
  const list = [];
  for (const nodes of layerNodes) {
    list.push(nodes.gain.gain, nodes.highpass.frequency, nodes.lowpass.frequency, nodes.panner.pan);
  }
  list.push(layerNodes.whistle.filter.frequency, layerNodes.whistle.gain.gain, layerNodes.rumble.gain.gain);
  return list;
}

function rampAll(layerNodes, values, time) {
  for (let i = 0; i < MAX_WIND_LAYERS; i++) {
    const nodes = layerNodes[i];
    const v = values.layers[i];
    nodes.gain.gain.linearRampToValueAtTime(v.gain, time);
    trackVoice(layerNodes.input, nodes, v.gain, time);
    // Slot muet : ne rien automatiser d'autre (filtres figés = quasi gratuits).
    if (!v.active) continue;
    nodes.highpass.frequency.linearRampToValueAtTime(v.highpass, time);
    nodes.lowpass.frequency.linearRampToValueAtTime(v.lowpass, time);
    nodes.panner.pan.linearRampToValueAtTime(v.pan, time);
  }
  layerNodes.whistle.filter.frequency.linearRampToValueAtTime(values.whistleFreq, time);
  layerNodes.whistle.gain.gain.linearRampToValueAtTime(values.whistleGain, time);
  trackVoice(layerNodes.input, layerNodes.whistle, values.whistleGain, time);
  layerNodes.rumble.gain.gain.linearRampToValueAtTime(values.rumbleGain, time);
}

// ---------------------------------------------------------------------------
// 4) Modulation — programmée à l'avance sur l'horloge audio, pour que le vent
// continue de bouger même si les timers JS sont ralentis (onglet caché).
// ---------------------------------------------------------------------------

export function startWindModulation({
  masterGain,
  layerNodes,
  audioCtx,
  maxGain = 1.5,
  getParams,
  intervalRef,
  fadeInSeconds = 0.4,
}) {
  if (!masterGain || !layerNodes || !audioCtx || !intervalRef) return;

  if (intervalRef.current) {
    clearInterval(intervalRef.current);
  }

  const startTime = audioCtx.currentTime;
  const fadeSec = fadeInSeconds > 0 ? fadeInSeconds : 0.4;
  masterGain.gain.cancelScheduledValues(startTime);
  masterGain.gain.setValueAtTime(0, startTime);
  masterGain.gain.linearRampToValueAtTime(maxGain, startTime + fadeSec);

  const readParams = () => mergeWindParams(getParams?.());
  const step = (st, p) => stepWind(st, p.layers, windIntensityRange(p));
  const params = windParams(layerNodes);

  let state = createWindState();
  // Instantanés de l'état à chaque point programmé, pour pouvoir
  // reprogrammer depuis « maintenant » quand l'utilisateur touche un réglage.
  let scheduled = [];
  let horizon = startTime;

  // Point de départ, sans rampe depuis 0.
  const first = step(state, readParams());
  for (const param of params) holdParam(param, startTime);
  rampAll(layerNodes, first, startTime + 0.01);
  horizon = startTime + 0.01;

  const fill = () => {
    const now = audioCtx.currentTime;
    scheduled = scheduled.filter(point => point.time > now);
    // Après une longue pause des timers, repartir de maintenant.
    if (horizon < now) {
      for (const param of params) holdParam(param, now);
      horizon = now;
    }
    const current = readParams();
    while (horizon < now + LOOKAHEAD) {
      const snapshot = cloneWindState(state);
      const values = step(state, current);
      horizon += STEP;
      rampAll(layerNodes, values, horizon);
      scheduled.push({ time: horizon, state: snapshot });
    }
    releaseSilentVoices(layerNodes, now);
  };

  /** Réglages changés : jeter le futur programmé et le recalculer. */
  const refresh = () => {
    const now = audioCtx.currentTime;
    const from = now + 0.03;
    const keep = scheduled.find(point => point.time >= from);
    if (keep) state = keep.state;
    scheduled = [];
    for (const voice of [...layerNodes, layerNodes.whistle]) voice.offAt = null;
    for (const param of params) holdParam(param, from);
    horizon = from;
    fill();
  };

  fill();

  const schedule = () => {
    intervalRef.current = setInterval(fill, REFILL_EVERY_MS);
  };

  schedule();

  // Gardé pour compat Player
  intervalRef.restart = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    schedule();
  };

  intervalRef.refresh = refresh;

  intervalRef.setMasterGain = value => {
    if (!masterGain || !audioCtx) return;
    const now = audioCtx.currentTime;
    const current = masterGain.gain.value;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(current, now);
    masterGain.gain.setTargetAtTime(Math.max(0, value), now, 0.05);
  };
}

export function stopWindModulation(intervalRef) {
  if (intervalRef?.current) {
    clearInterval(intervalRef.current);
    intervalRef.current = null;
  }
}
