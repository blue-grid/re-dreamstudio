// Re-Dream Studio — every word is an object.
// State lives in one array of tokens; the DOM is reconciled by id so
// focus, FLIP motion and the composer survive every change.

/* ───────────── Vocabulary ───────────── */
const CATS = {
  lighting: { label: "Lighting", groups: [
    { name: "Setting", opts: ["interior", "exterior", "studio"] },
    { name: "Time", opts: ["dawn", "morning", "day", "golden hour", "blue hour", "night"] },
    { name: "Quality", opts: ["soft", "hard", "backlit", "rim light", "neon", "candlelight", "overcast"] },
  ], natural: v => (/(light|lit|hour)$/.test(v) || ["interior", "exterior", "studio"].includes(v) ? `${v} lighting` : `${v} light`) },
  camera: { label: "Camera", groups: [
    { name: "Angle", opts: ["eye level", "low angle", "high angle", "overhead", "dutch angle"] },
    { name: "Distance", opts: ["close-up", "medium shot", "wide shot", "extreme wide"] },
  ] },
  lens: { label: "Lens", groups: [
    { name: "Focal length", opts: ["14mm", "24mm", "35mm", "50mm", "85mm", "135mm"] },
    { name: "Character", opts: ["shallow depth of field", "deep focus", "tilt-shift", "anamorphic", "macro"] },
  ], natural: v => (/mm$/.test(v) ? `${v} lens` : v) },
  film: { label: "Film", groups: [
    { name: "Stock", opts: ["Portra 400", "HP5", "Cinestill 800T", "Velvia 50", "digital"] },
    { name: "Finish", opts: ["fine grain", "heavy grain", "halation", "matte", "high contrast"] },
  ], natural: v => (/(400|HP5|800T|50)$/.test(v) ? `shot on ${v}` : v) },
  mood: { label: "Mood", groups: [{ name: "Tone", opts: ["quiet", "melancholic", "euphoric", "ominous", "tender", "surreal", "nostalgic"] }],
    natural: v => `${v} mood` },
  composition: { label: "Composition", groups: [{ name: "Framing", opts: ["centered", "rule of thirds", "symmetrical", "negative space", "leading lines"] }] },
  medium: { label: "Medium", groups: [{ name: "Medium", opts: ["oil", "watercolor", "gouache", "charcoal", "risograph", "3D render", "linocut"] }],
    natural: v => (["oil", "watercolor", "gouache", "charcoal"].includes(v) ? `${v} painting` : v) },
  style: { label: "Style", groups: [{ name: "Movement", opts: ["bauhaus", "art nouveau", "ukiyo-e", "brutalist", "minimalist", "baroque"] }],
    natural: v => `${v} style` },
  palette: { label: "Palette", groups: [{ name: "Palette", opts: ["monochrome", "muted earth", "pastel", "duotone", "high saturation"] }],
    natural: v => `${v} palette` },
  weather: { label: "Weather", groups: [
    { name: "Sky", opts: ["clear", "fog", "rain", "snow", "storm"] },
    { name: "Season", opts: ["spring", "summer", "autumn", "winter"] },
  ] },
  backdrop: { label: "Backdrop", groups: [
    { name: "Type", opts: ["seamless paper", "solid color", "gradient", "studio backdrop", "real environment", "transparent"] },
    { name: "Tone", opts: ["white", "black", "warm grey", "cool grey", "pastel", "saturated"] },
    { name: "Texture", opts: ["clean", "painted canvas", "concrete", "fabric", "paper grain"] },
  ], natural: v => `${v} background` },
  depth: { label: "Depth", groups: [
    { name: "Focus", opts: ["in focus", "soft blur", "heavy bokeh", "out of focus"] },
    { name: "Distance", opts: ["close behind", "far behind", "vast"] },
  ], natural: v => `${v} background` },
  motion: { label: "Camera move", groups: [
    { name: "Move", opts: ["static", "slow push-in", "dolly", "orbit", "handheld", "crane up"] },
    { name: "Pace", opts: ["slow motion", "real time", "timelapse"] },
  ] },
};

const KINDS = {
  photo: { label: "Photograph", cats: ["lighting", "camera", "lens", "film", "mood", "composition"],
    words: ["photo", "photograph", "photography", "image", "picture", "shot", "portrait", "polaroid", "selfie"] },
  art: { label: "Artwork", cats: ["medium", "style", "palette", "lighting", "mood", "composition"],
    words: ["painting", "illustration", "drawing", "sketch", "render", "poster", "artwork", "mural"] },
  place: { label: "Place", cats: ["weather", "lighting", "mood"],
    words: ["landscape", "city", "street", "room", "forest", "beach", "desert", "mountain", "ocean", "sea", "kitchen", "garden", "harbor"] },
  background: { label: "Background", cats: ["backdrop", "depth", "lighting", "palette", "mood"],
    words: ["background", "backdrop", "wallpaper"] },
  motion: { label: "Moving image", cats: ["motion", "lens", "lighting", "mood"],
    words: ["video", "film", "clip", "footage", "animation", "timelapse"] },
};

const RATIOS = ["1:1", "4:5", "3:2", "16:9", "9:16"];
const LS = { draft: "redream:v2:draft", programme: "redream:v2:programme", key: "redream:v2:key" };

/* ───────────── State ───────────── */
const uid = () => Math.random().toString(36).slice(2, 10);
const clean = s => s.toLowerCase().replace(/[^\p{L}\p{N}-]/gu, "");
// Filler words: plain text. Editable in place, but no toolbar, drag, weight or direction.
const FILLERS = new Set(("a an the of by in on at to with and or for from into onto upon over under near " +
  "is are was were be its it as than that this these those his her their our my your").split(" "));
const isFiller = t => !t.negative && !t.kind && t.weight === 1 && !Object.values(t.mods).some(v => v.length) && t.text.split(/\s+/).every(w => FILLERS.has(clean(w)));
const kindOf = t => {
  if (t.kind) return t.kind === "none" ? null : t.kind;
  // whole-word match only (plus plurals): "photo", "photos" — never "photoshoot" or "lighthouse"
  const w = clean(t.text);
  const forms = [w, w.replace(/s$/, ""), w.replace(/es$/, ""), w.replace(/ies$/, "y")];
  for (const [k, v] of Object.entries(KINDS)) {
    if (forms.some(f => v.words.includes(f))) return k;
  }
  // a word that already carries settings keeps a type that fits them, so they stay editable
  const used = Object.keys(t.mods || {}).filter(c => t.mods[c]?.length);
  if (used.length) return Object.keys(KINDS).find(k => used.every(c => KINDS[k].cats.includes(c))) || "photo";
  return null;
};
const mkTok = (text, extra = {}) => ({ id: uid(), text, weight: 1, negative: false, mods: {}, ...extra });

const SEED = () => {
  const t = "a quiet photo of a lighthouse keeper reading by the window".split(" ").map(w => mkTok(w));
  t[2].mods = { lighting: ["blue hour", "interior"], lens: ["35mm"] };
  t[5].weight = 1.3;
  t.push(mkTok("people", { negative: true }), mkTok("text", { negative: true }));
  return { tokens: t, format: "weighted", ratio: "4:5", no: 1 };
};

let state;
try { state = JSON.parse(localStorage.getItem(LS.draft)) || SEED(); } catch { state = SEED(); }
state.format ||= "natural"; state.ratio ||= "1:1"; state.no ||= 1;
let programme = [];
try { programme = JSON.parse(localStorage.getItem(LS.programme)) || []; } catch {}

let selectedId = null;
let directing = null; // { id, cat }
let editingId = null;
const freshIds = new Set();

const save = () => localStorage.setItem(LS.draft, JSON.stringify(state));
const byId = id => state.tokens.find(t => t.id === id);
const idx = id => state.tokens.findIndex(t => t.id === id);

/* ───────────── DOM refs ───────────── */
const $ = s => document.querySelector(s);
const sentence = $("#sentence"), withoutEl = $("#without"), withoutZone = $("#withoutZone");
const composer = $("#composer"), composerWrap = $("#composerWrap"), sizer = composerWrap.querySelector(".composer__sizer");
const negComposer = $("#negComposer"), negComposerWrap = $("#negComposerWrap"), negSizer = negComposerWrap.querySelector(".composer__sizer");
const toolbar = $("#toolbar"), director = $("#director"), menu = $("#menu");
const caret = $("#dropCaret"), toast = $("#toast");
const nodes = new Map();

/* ───────────── Rendering ───────────── */
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

function directedIndex(id) {
  let n = 0;
  for (const t of state.tokens) { if (!t.negative && kindOf(t)) n++; if (t.id === id) return n; }
  return n;
}

function tokNode(t) {
  let el = nodes.get(t.id);
  if (!el) {
    el = document.createElement("span");
    el.className = "tok";
    el.tabIndex = -1;
    el.setAttribute("role", "listitem");
    el.dataset.id = t.id;
    el.innerHTML = `<span class="tok__grip" aria-hidden="true" title="Drag to move"></span><span class="tok__word"></span><span class="tok__w"></span><button class="tok__note" type="button" tabindex="-1"></button><span class="tok__mods"><span class="tok__mods-in"></span></span>`;
    nodes.set(t.id, el);
  }
  const kind = t.negative ? null : kindOf(t);
  const wordEl = el.querySelector(".tok__word");
  if (editingId !== t.id && wordEl.textContent !== t.text) wordEl.textContent = t.text;
  // every word is static text until clicked, so a mouse drag can select across words
  if (wordEl.isContentEditable && editingId !== t.id) makeStatic(wordEl);
  const wght = Math.round(Math.min(900, Math.max(100, 400 + (t.weight - 1) * 420)));
  el.style.setProperty("--wght", wght);
  el.classList.toggle("is-light", t.weight < 1);
  el.classList.toggle("is-filler", isFiller(t));
  el.classList.toggle("is-selected", selectedId === t.id);
  el.classList.toggle("is-directing", directing?.id === t.id);
  el.classList.toggle("is-new", freshIds.has(t.id));
  el.dataset.kind = kind || "";

  const wEl = el.querySelector(".tok__w");
  wEl.textContent = t.weight !== 1 && !t.negative ? t.weight.toFixed(1) : "";
  wEl.hidden = !wEl.textContent;

  const note = el.querySelector(".tok__note");
  note.hidden = !kind;
  if (kind) { note.textContent = directedIndex(t.id); note.setAttribute("aria-label", `Direct “${t.text}”`); }

  const modsEl = el.querySelector(".tok__mods-in");
  const html = t.negative ? "" : Object.entries(t.mods).filter(([, v]) => v.length)
    .map(([c, v]) => `<span class="mod" data-cat="${c}"><b>${CATS[c]?.label.toLowerCase() || c}:</b> ${v.map(esc).join(", ")}</span>`).join(" ");
  if (modsEl.innerHTML !== html) modsEl.innerHTML = html;
  el.querySelector(".tok__mods").hidden = !html;

  const label = [t.text, t.weight !== 1 ? `weight ${t.weight.toFixed(1)}` : "", kind ? `${KINDS[kind].label}, directable` : "",
    ...Object.entries(t.mods).filter(([, v]) => v.length).map(([c, v]) => `${c}: ${v.join(", ")}`)].filter(Boolean).join(". ");
  el.setAttribute("aria-label", label);
  return el;
}

function render({ flip = true } = {}) {
  if (!editingId) mergeFillers();
  const before = new Map();
  if (flip && !reduced) nodes.forEach((el, id) => el.isConnected && before.set(id, el.getBoundingClientRect()));

  const live = new Set(state.tokens.map(t => t.id));
  nodes.forEach((el, id) => { if (!live.has(id)) { el.remove(); nodes.delete(id); } });

  const main = state.tokens.filter(t => !t.negative), neg = state.tokens.filter(t => t.negative);
  // only move nodes that are out of place — moving a focused node would blur it
  const place = (list, parent, end) => {
    let ref = end;
    for (let i = list.length - 1; i >= 0; i--) {
      const el = tokNode(list[i]);
      if (el.parentNode !== parent || el.nextSibling !== ref) parent.insertBefore(el, ref);
      ref = el;
    }
  };
  place(main, sentence, composerWrap);
  place(neg, withoutEl, negComposerWrap);
  withoutZone.classList.toggle("has-words", neg.length > 0);

  composer.placeholder = main.length ? "" : "describe a dream";
  sizeComposer();

  if (before.size) {
    nodes.forEach((el, id) => {
      const a = before.get(id); if (!a) return;
      const b = el.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 380, easing: "cubic-bezier(.2,.7,.1,1)" });
      }
    });
  }
  freshIds.clear();
  // flag settings that overflow their one-line budget so they show a "more" fade
  nodes.forEach(el => {
    const box = el.querySelector(".tok__mods"), inner = el.querySelector(".tok__mods-in");
    if (box.hidden) return;
    const open = box.matches(":hover");
    const clamped = open ? box.classList.contains("is-clamped") : inner.scrollHeight > parseFloat(getComputedStyle(inner).maxHeight) + 4; // more than 4 lines
    box.classList.toggle("is-clamped", clamped);
  });
  renderMeta();
  placeToolbar();
  if (directing) placeDirector();
  save();
}

function sizeComposer() {
  sizer.textContent = composer.value || composer.placeholder || " ";
  negComposer.placeholder = state.tokens.some(t => t.negative) ? "" : "no text, no people…";
  negSizer.textContent = negComposer.value || negComposer.placeholder || " ";
}

function renderMeta() {
  const main = state.tokens.filter(t => !t.negative);
  $("#cWords").textContent = main.length;
  $("#cDirected").textContent = main.filter(t => kindOf(t)).length;
  $("#cWithout").textContent = state.tokens.length - main.length;
  $("#promptNo").textContent = `N° ${String(state.no).padStart(3, "0")}`;
  document.querySelectorAll("#formatSeg button").forEach(b => b.setAttribute("aria-checked", b.dataset.format === state.format));
  document.querySelectorAll("#ratioSeg button").forEach(b => b.setAttribute("aria-checked", b.dataset.ratio === state.ratio));
  const { prompt, negative } = compile(state.format);
  $("#compiledText").textContent = prompt;
  $("#compiledNeg").textContent = negative ? `Negative — ${negative}` : "";
  $("#frame").style.setProperty("--ar", state.ratio.replace(":", " / "));
  updateReframe();
  $("#frameRatio").textContent = state.ratio;
}

const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ───────────── Compile ───────────── */
function phrase(cat, v) { const f = CATS[cat]?.natural; return f ? f(v) : v; }
function compile(format) {
  const main = state.tokens.filter(t => !t.negative), neg = state.tokens.filter(t => t.negative).map(t => t.text);
  const tail = [];
  let prompt;
  if (format === "weighted") {
    prompt = main.map(t => {
      let w = t.weight !== 1 ? `(${t.text}:${t.weight.toFixed(1)})` : t.text;
      const m = Object.entries(t.mods).filter(([, v]) => v.length).map(([c, v]) => `[${(CATS[c]?.label || c).toLowerCase()}: ${v.join(", ")}]`).join(" ");
      return m ? `${w} ${m}` : w;
    }).join(" ");
  } else {
    main.forEach(t => Object.entries(t.mods).forEach(([c, v]) => v.forEach(x => tail.push(phrase(c, x)))));
    prompt = main.map(t => t.text).join(" ");
    if (tail.length) prompt += (prompt ? ", " : "") + tail.join(", ");
    if (format === "midjourney") {
      const strong = main.filter(t => t.weight > 1).map(t => t.text);
      if (strong.length) prompt += ` — emphasis on ${strong.join(", ")}`;
      prompt += ` --ar ${state.ratio}`;
      if (neg.length) prompt += ` --no ${neg.join(", ")}`;
      return { prompt, negative: "" };
    }
  }
  return { prompt, negative: neg.join(", ") };
}

/* ───────────── Mutations ───────────── */
// prompt words split on spaces; negative entries are phrases ("crooked hands") split on Tab / comma / newline
const splitUnits = (text, negative) => negative
  ? text.split(/[,\n\t]+/).map(p => p.trim().replace(/\s+/g, " ")).filter(Boolean)
  : text.split(/\s+/).filter(Boolean);
function commitText(text, { at = null, negative = false } = {}) {
  const words = splitUnits(text, negative);
  if (!words.length) return [];
  const toks = words.map(w => mkTok(w, { negative }));
  toks.forEach(t => freshIds.add(t.id));
  if (at === null) state.tokens.push(...toks); else state.tokens.splice(at, 0, ...toks);
  return toks;
}
function removeTok(id) {
  const i = idx(id); if (i < 0) return;
  const group = state.tokens.filter(t => t.negative === state.tokens[i].negative);
  const gi = group.findIndex(t => t.id === id);
  const next = group[gi + 1] || group[gi - 1];
  state.tokens.splice(i, 1);
  if (editingId === id) editingId = null;
  if (directing?.id === id) closeDirector();
  select(next ? next.id : null, { focus: !!next });
  render();
  if (!next) composer.focus();
}
function moveBy(id, d) {
  const t = byId(id); if (!t) return;
  const group = state.tokens.filter(x => x.negative === t.negative);
  const gi = group.indexOf(t), target = group[gi + d];
  if (!target) return;
  const a = idx(t.id), b = idx(target.id);
  [state.tokens[a], state.tokens[b]] = [state.tokens[b], state.tokens[a]];
  render(); nodes.get(id)?.focus();
}
function setWeight(id, w) {
  const t = byId(id); if (!t || t.negative || isFiller(t)) return;
  t.weight = Math.round(Math.min(2, Math.max(0.3, w)) * 10) / 10;
  render({ flip: false });
}
function toggleNegative(id) {
  const t = byId(id); if (!t) return;
  t.negative = !t.negative;
  // move to end of its new group so it lands naturally
  state.tokens.splice(idx(id), 1);
  state.tokens.push(t);
  if (directing?.id === id) closeDirector();
  render(); nodes.get(id)?.focus();
}

/* ───────────── Selection & toolbar ───────────── */
function select(id, { focus = true } = {}) {
  selectedId = id;
  nodes.forEach((el, k) => el.classList.toggle("is-selected", k === id));
  if (id && focus) {
    const t = byId(id);
    if (t && isFiller(t)) { selectedId = null; nodes.get(id)?.classList.remove("is-selected"); caretInto(id, "end"); }
    else nodes.get(id)?.focus({ preventScroll: true });
  }
  placeToolbar();
}
function placeToolbar() {
  const t = selectedId && byId(selectedId), el = t && nodes.get(selectedId);
  if (!t || !el || directing || isFiller(t) || drag?.active) { toolbar.hidden = true; return; }
  toolbar.hidden = false;
  toolbar.querySelector('[data-tool="direct"]').hidden = t.negative;
  toolbar.querySelector('[data-tool="lighter"]').hidden = t.negative;
  toolbar.querySelector('[data-tool="heavier"]').hidden = t.negative;
  $("#toolbarW").hidden = t.negative;
  $("#toolNegate").textContent = t.negative ? "Restore" : "Negative";
  $("#toolbarW").textContent = t.weight.toFixed(1);
  const r = el.querySelector(".tok__word").getBoundingClientRect();
  const tw = toolbar.offsetWidth, th = toolbar.offsetHeight;
  let x = r.left + r.width / 2 - tw / 2, y = r.top - th - 10;
  if (y < 72) y = r.bottom + 10;
  x = Math.max(8, Math.min(innerWidth - tw - 8, x));
  toolbar.style.left = `${x}px`; toolbar.style.top = `${y}px`;
}

toolbar.addEventListener("pointerdown", e => e.preventDefault()); // keep word focus
toolbar.addEventListener("click", e => {
  const b = e.target.closest("[data-tool]"); if (!b || !selectedId) return;
  const id = selectedId, t = byId(id);
  // structural actions finish the text edit first; weight can change mid-edit
  if (editingId && !["edit", "lighter", "heavier"].includes(b.dataset.tool)) document.activeElement?.blur?.();
  ({
    edit: () => startEdit(id),
    left: () => moveBy(id, -1),
    right: () => moveBy(id, 1),
    lighter: () => setWeight(id, t.weight - 0.1),
    heavier: () => setWeight(id, t.weight + 0.1),
    direct: () => openDirector(id),
    negate: () => toggleNegative(id),
    remove: () => removeTok(id),
  })[b.dataset.tool]?.();
});

/* ───────────── Live text editing ─────────────
   One click turns a word into editable text with the caret where you clicked.
   Filler runs ("by the") are always editable text and are kept as one run.    */
function makeEditable(w, t) {
  if (w.isContentEditable) return;
  w.contentEditable = "plaintext-only";
  if (w.contentEditable !== "plaintext-only") w.contentEditable = "true";
  w.spellcheck = false;
  w.setAttribute("role", "textbox"); w.setAttribute("aria-label", `Edit “${t.text}”`);
}
function makeStatic(w) { w.removeAttribute("contenteditable"); w.removeAttribute("role"); w.removeAttribute("aria-label"); }
function mergeFillers() {
  const out = [];
  for (const t of state.tokens) {
    const prev = out[out.length - 1];
    if (prev && !t.negative && !prev.negative && isFiller(t) && isFiller(prev)) prev.text += " " + t.text;
    else out.push(t);
  }
  state.tokens = out;
}
function setCaret(w, where) {
  const sel = getSelection(), r = document.createRange();
  let placed = false;
  if (where && typeof where === "object") {
    let p = null;
    if (document.caretPositionFromPoint) { const c = document.caretPositionFromPoint(where.x, where.y); if (c) { p = document.createRange(); p.setStart(c.offsetNode, c.offset); } }
    else if (document.caretRangeFromPoint) p = document.caretRangeFromPoint(where.x, where.y);
    if (p && w.contains(p.startContainer)) { r.setStart(p.startContainer, p.startOffset); r.collapse(true); placed = true; }
  }
  if (!placed && typeof where === "number") {
    const tn = w.firstChild;
    if (tn && tn.nodeType === 3) { r.setStart(tn, Math.min(where, tn.length)); r.collapse(true); placed = true; }
  }
  if (!placed) { r.selectNodeContents(w); if (where !== "all") r.collapse(where === "start"); }
  sel.removeAllRanges(); sel.addRange(r);
}
function startEdit(id, where = "end") {
  const t = byId(id), el = nodes.get(id); if (!t || !el) return;
  const w = el.querySelector(".tok__word");
  makeEditable(w, t);
  w.focus({ preventScroll: true });
  setCaret(w, where);
}
const caretInto = (id, where = "end") => startEdit(id, where);
function caretOffset(w) {
  const sel = getSelection(); if (!sel.rangeCount || !w.contains(sel.anchorNode)) return { at: -1, collapsed: true };
  const r = sel.getRangeAt(0), pre = r.cloneRange();
  pre.selectNodeContents(w); pre.setEnd(r.startContainer, r.startOffset);
  return { at: pre.toString().length, collapsed: r.collapsed };
}
function neighbour(id, d) {
  const t = byId(id), g = state.tokens.filter(x => x.negative === t.negative);
  return g[g.indexOf(t) + d];
}
function goTo(tok, where) {
  if (!tok) return;
  if (isFiller(tok)) startEdit(tok.id, where); else select(tok.id);
}
function commitEdit(id, w) {
  const t = byId(id); if (!t) return;
  const v = w.textContent.replace(/[\s ]+/g, " ").trim();
  if (!v) { state.tokens.splice(idx(id), 1); if (selectedId === id) selectedId = null; render(); return; }
  const [first, ...rest] = splitUnits(v, t.negative);
  t.text = first;
  if (rest.length) commitText(rest.join(t.negative ? "," : " "), { at: idx(id) + 1, negative: t.negative });
  w.textContent = t.text;
  render({ flip: rest.length > 0 });
}
for (const c of [sentence, withoutEl]) {
  c.addEventListener("focusin", e => {
    const w = e.target.closest(".tok__word[contenteditable]"); if (!w) return;
    const id = w.closest(".tok").dataset.id, t = byId(id);
    editingId = id; w.dataset.orig = w.textContent;
    if (t && isFiller(t)) select(null, { focus: false });
    else { selectedId = id; nodes.forEach((el, k) => el.classList.toggle("is-selected", k === id)); placeToolbar(); }
  });
  c.addEventListener("focusout", e => {
    const w = e.target.closest(".tok__word[contenteditable]"); if (!w) return;
    const id = w.closest(".tok").dataset.id;
    if (editingId === id) editingId = null;
    commitEdit(id, w);
  });
  c.addEventListener("keydown", e => {
    const w = e.target.closest(".tok__word[contenteditable]"); if (!w || !w.matches(":focus")) return;
    e.stopImmediatePropagation(); // plain text editing: project shortcuts stay out of the way
    const id = w.closest(".tok").dataset.id, t = byId(id), len = w.textContent.length, { at, collapsed } = caretOffset(w);
    const home = t?.negative ? negComposer : composer;
    if (e.key === "Enter") { e.preventDefault(); const keep = t && !isFiller(t); w.blur(); if (keep && byId(id)) select(id); else home.focus(); return; }
    if (e.key === "Escape") { e.preventDefault(); w.textContent = w.dataset.orig ?? w.textContent; w.blur(); home.focus(); return; }
    if (e.key === "ArrowLeft" && collapsed && at === 0) { const p = neighbour(id, -1); if (p) { e.preventDefault(); w.blur(); goTo(byId(p.id), "end"); } return; }
    if (e.key === "ArrowRight" && collapsed && at === len) { e.preventDefault(); const n = neighbour(id, 1); w.blur(); if (n) goTo(byId(n.id), "start"); else home.focus(); return; }
    if (e.key === "Backspace" && collapsed && at === 0 && !len) { e.preventDefault(); const p = neighbour(id, -1); w.blur(); if (p) goTo(byId(p.id), "end"); else home.focus(); return; }
  });
}

/* ───────────── Selections across words ─────────────
   Drag-select any stretch of the sentence; Delete, typing, cut and copy act on it
   like a text editor. The first touched word keeps its settings.                  */
function offsetIn(w, node, off) { const pre = document.createRange(); pre.selectNodeContents(w); pre.setEnd(node, off); return pre.toString().length; }
function coveredTokens() {
  if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || "")) return null; // typing in a field, not the sentence
  const sel = getSelection(); if (!sel.rangeCount || sel.isCollapsed) return null;
  const r = sel.getRangeAt(0), list = [];
  for (const container of [sentence, withoutEl]) {
    for (const el of container.querySelectorAll(":scope > .tok")) {
      const t = byId(el.dataset.id), w = el.querySelector(".tok__word");
      if (!t || !r.intersectsNode(w)) continue;
      const len = w.textContent.length;
      const s0 = w.contains(r.startContainer) ? offsetIn(w, r.startContainer, r.startOffset) : 0;
      const e0 = w.contains(r.endContainer) ? offsetIn(w, r.endContainer, r.endOffset) : len;
      if (s0 >= e0) continue;
      list.push({ t, w, s: s0, e: e0 });
    }
  }
  return list.length ? list : null;
}
const selectionText = cov => cov.map(x => x.w.textContent.slice(x.s, x.e)).join(cov[0].t.negative ? ", " : " ");
const nativeOnly = cov => cov.length === 1 && editingId === cov[0].t.id && cov[0].w.matches(":focus"); // inside the word being edited
function replaceSelection(ins) {
  const all = coveredTokens(); if (!all || nativeOnly(all)) return false;
  const c = all.filter(x => x.t.negative === all[0].t.negative);
  const first = c[0], last = c[c.length - 1];
  const pre = first.w.textContent.slice(0, first.s), post = last.w.textContent.slice(last.e);
  getSelection().removeAllRanges();
  for (const x of c.slice(1)) state.tokens.splice(idx(x.t.id), 1);
  const text = pre + ins + post;
  if (!text.trim()) {
    const before = neighbour(first.t.id, -1);
    state.tokens.splice(idx(first.t.id), 1);
    editingId = null; selectedId = null; render();
    if (before) goTo(byId(before.id), "end"); else (first.t.negative ? negComposer : composer).focus();
    return true;
  }
  first.t.text = text;
  editingId = first.t.id; first.w.textContent = text; // hold the edit open through the render
  render({ flip: false });
  startEdit(first.t.id, pre.length + ins.length);
  return true;
}
function selectAllWords(container) {
  const ws = container.querySelectorAll(":scope > .tok > .tok__word"); if (!ws.length) return false;
  const r = document.createRange();
  r.setStart(ws[0], 0); r.setEnd(ws[ws.length - 1], ws[ws.length - 1].childNodes.length);
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  return true;
}
document.addEventListener("keydown", e => {
  if (e.isComposing) return;
  const mod = e.ctrlKey || e.metaKey, k = e.key;
  if (mod && k.toLowerCase() === "a") {
    const ae = document.activeElement;
    const zone = sentence.contains(ae) || (ae === composer && !composer.value) ? sentence
      : withoutEl.contains(ae) || (ae === negComposer && !negComposer.value) ? withoutEl : null;
    if (zone) { e.preventDefault(); e.stopImmediatePropagation(); if (ae?.isContentEditable || ae === composer || ae === negComposer) ae.blur(); selectAllWords(zone); }
    return;
  }
  const cov = coveredTokens(); if (!cov || nativeOnly(cov)) return;
  let ins = null;
  if (mod && k.toLowerCase() === "x") { navigator.clipboard?.writeText(selectionText(cov)).catch(() => {}); ins = ""; }
  else if (mod || e.altKey) return; // copy etc. handled by the copy event
  else if (k === "Backspace" || k === "Delete") ins = "";
  else if (k.length === 1) ins = k;
  else if (k === "Escape") { getSelection().removeAllRanges(); e.preventDefault(); return; }
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
  replaceSelection(ins);
}, true);
document.addEventListener("copy", e => {
  const cov = coveredTokens(); if (!cov || nativeOnly(cov)) return;
  e.clipboardData.setData("text/plain", selectionText(cov)); e.preventDefault();
});
document.addEventListener("cut", e => {
  const cov = coveredTokens(); if (!cov || nativeOnly(cov)) return;
  e.clipboardData.setData("text/plain", selectionText(cov)); e.preventDefault();
  replaceSelection("");
});

/* ───────────── Composers (prompt + negative) ───────────── */
function wireComposer(input, negative) {
  const group = () => state.tokens.filter(t => t.negative === negative);
  let idle = null, autoSet = null;
  input.addEventListener("input", () => {
    // typed on right after an auto-set keyword ("photo" → "photography"): take it back into the input
    if (!negative && autoSet && Date.now() - autoSet.at < 2500 && input.value && !/^\s/.test(input.value)) {
      const t = byId(autoSet.id), g = group();
      if (t && g[g.length - 1] === t && t.weight === 1 && !Object.values(t.mods).some(v => v.length)) {
        state.tokens.splice(idx(t.id), 1);
        input.value = t.text + input.value; render();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    }
    autoSet = null;
    clearTimeout(idle);
    const word = input.value.trim();
    if (!negative && word && !/\s/.test(word) && kindOf({ text: word, mods: {} })) {
      idle = setTimeout(() => {
        if (input.value.trim() !== word) return;
        const [t] = commitText(word); input.value = ""; render(); sizeComposer();
        if (t) autoSet = { id: t.id, at: Date.now() };
      }, 700);
    }
    const v = input.value;
    if (negative ? /,/.test(v) : /\s/.test(v)) {
      const parts = v.split(negative ? /,/ : /\s+/);
      const tail = negative ? parts.pop().replace(/^\s+/, "") : parts.pop();
      commitText(parts.join(negative ? "," : " "), { negative });
      input.value = tail;
      render();
    }
    sizeComposer();
  });
  input.addEventListener("keydown", e => {
    if (negative && e.key === "Tab" && !e.shiftKey && input.value.trim()) {
      e.preventDefault(); // Tab sets the phrase; with nothing typed it moves focus as usual
      commitText(input.value, { negative }); input.value = ""; render(); sizeComposer();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (input.value.trim()) { commitText(input.value, { negative }); input.value = ""; render(); }
      if (e.ctrlKey || e.metaKey) generate();
      return;
    }
    if (e.key === "Backspace" && !input.value) {
      const g = group(), last = g[g.length - 1];
      if (!last) return;
      e.preventDefault();
      const hasDirection = Object.values(last.mods).some(v => v.length) || last.weight !== 1;
      if (hasDirection) { select(last.id); return; }
      state.tokens.splice(idx(last.id), 1);
      input.value = last.text; render(); sizeComposer();
      return;
    }
    if (e.key === "ArrowLeft" && input.selectionStart === 0 && input.selectionEnd === 0) {
      const g = group();
      if (g.length) { e.preventDefault(); select(g[g.length - 1].id); }
    }
  });
  input.addEventListener("focus", () => { select(null, { focus: false }); });
  input.addEventListener("blur", () => {
    clearTimeout(idle);
    if (input.value.trim()) { commitText(input.value, { negative }); input.value = ""; render(); sizeComposer(); }
  });
  input.addEventListener("paste", e => {
    const text = e.clipboardData?.getData("text"); if (!text || !(negative ? /[,\n\t]/ : /\s/).test(text.trim())) return;
    e.preventDefault();
    const all = input.value + text;
    input.value = "";
    commitText(negative ? all : all.split(/\s+/).join(" "), { negative }); render();
  });
}
wireComposer(composer, false);
wireComposer(negComposer, true);

// clicking empty stage focuses the composer
$(".stage__body").addEventListener("click", e => {
  if (e.target.closest(".tok, .composer")) return;
  if (!getSelection().isCollapsed) return; // the user just selected text
  (e.target.closest("#withoutZone") ? negComposer : composer).focus();
});

/* ───────────── Token keyboard ───────────── */
function onTokKey(e) {
  const el = e.target.closest(".tok"); if (!el || editingId) return;
  const id = el.dataset.id, t = byId(id); if (!t) return;
  const group = state.tokens.filter(x => x.negative === t.negative), gi = group.indexOf(t);
  const k = e.key;
  if (isFiller(t) && (e.altKey || ["+", "=", "]", "-", "[", "n", "d", "ContextMenu"].includes(k))) { e.preventDefault(); return; }
  if (e.altKey && (k === "ArrowLeft" || k === "ArrowRight")) { e.preventDefault(); moveBy(id, k === "ArrowLeft" ? -1 : 1); return; }
  if (k === "ArrowLeft") { e.preventDefault(); if (group[gi - 1]) select(group[gi - 1].id); return; }
  if (k === "ArrowRight") { e.preventDefault(); if (group[gi + 1]) select(group[gi + 1].id); else if (!t.negative) composer.focus(); return; }
  if (k === "Enter" || k === "e" || k === "F2") { e.preventDefault(); startEdit(id, "end"); return; }
  if (k === "Delete" || k === "Backspace") { e.preventDefault(); removeTok(id); return; }
  if (k === "+" || k === "=" || k === "]") { e.preventDefault(); setWeight(id, t.weight + 0.1); return; }
  if (k === "-" || k === "[") { e.preventDefault(); setWeight(id, t.weight - 0.1); return; }
  if (k === "n") { e.preventDefault(); toggleNegative(id); return; }
  if (k === "d" || k === "ContextMenu") { e.preventDefault(); if (!t.negative) openDirector(id); return; }
  if (k === "Escape") { e.preventDefault(); select(null); composer.focus(); return; }
  if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { (t.negative ? negComposer : composer).focus(); }
}
sentence.addEventListener("keydown", onTokKey);
withoutEl.addEventListener("keydown", onTokKey);

/* ───────────── Pointer: select, drag, direct ───────────── */
let drag = null;

const HOLD_MS = 220; // press and hold this long (without moving) to pick a word up — or use the grip for an instant move
function onTokDown(e) {
  if (e.button !== 0) return;
  const note = e.target.closest(".tok__note"), mod = e.target.closest(".mod");
  const el = e.target.closest(".tok"); if (!el) return;
  const id = el.dataset.id;
  if (note) { e.preventDefault(); openDirector(id); return; }
  if (mod) { e.preventDefault(); openDirector(id, mod.dataset.cat); return; }
  const fresh = () => ({ id, el, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, pid: e.pointerId, active: false, moved: false, timer: null, press: null });
  if (e.target.closest(".tok__grip")) { // the grip moves the word straight away
    e.preventDefault(); closeMenus();
    if (editingId) document.activeElement?.blur?.();
    drag = fresh(); liftWord(); return;
  }
  if (e.target.closest(".tok__word[contenteditable]:focus")) { menu.hidden = true; return; } // editing: native caret & selection
  closeMenus();
  const t = byId(id);
  drag = fresh();
  if (t && !isFiller(t)) {
    drag.press = setTimeout(() => el.classList.add("is-pressing"), 70); // visible "about to lift" cue
    drag.timer = setTimeout(liftWord, HOLD_MS);
  }
  // no preventDefault: a press-and-drag starts an ordinary text selection
}
function unpress(d) { if (!d) return; clearTimeout(d.press); clearTimeout(d.timer); d.el.classList.remove("is-pressing"); }
function liftWord() {
  if (!drag || drag.moved || drag.active) return;
  unpress(drag);
  getSelection().removeAllRanges();
  document.body.classList.add("is-moving");
  try { drag.el.setPointerCapture(drag.pid); } catch {}
  beginDrag({ clientX: drag.x, clientY: drag.y });
  updateDrag({ clientX: drag.x, clientY: drag.y });
}
function onTokMove(e) {
  if (!drag || e.pointerId !== drag.pid) return;
  drag.x = e.clientX; drag.y = e.clientY;
  if (drag.active) { getSelection().removeAllRanges(); updateDrag(e); return; }
  if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 4) { drag.moved = true; unpress(drag); } // it's a text selection
}
function onTokUp(e) {
  if (!drag || e.pointerId !== drag.pid) return;
  const d = drag; drag = null; unpress(d);
  document.body.classList.remove("is-moving");
  if (d.active) { endDrag(d); return; }
  if (!d.moved && getSelection().isCollapsed) startEdit(d.id, { x: e.clientX, y: e.clientY }); // one click = editable text
}
function beginDrag(e) {
  drag.active = true; clearTimeout(drag.timer);
  toolbar.hidden = true;
  const ghost = drag.el.cloneNode(true);
  ghost.className = "drag-ghost";
  ghost.removeAttribute("role"); ghost.removeAttribute("tabindex");
  const r = drag.el.getBoundingClientRect();
  const size = parseFloat(getComputedStyle(drag.el).fontSize);
  ghost.style.fontSize = `${size}px`;
  ghost.style.setProperty("--wght", drag.el.style.getPropertyValue("--wght"));
  drag.off = { x: e.clientX - r.left, y: e.clientY - r.top };
  document.body.appendChild(ghost);
  drag.ghost = ghost;
  drag.el.classList.add("is-dragging");
  document.body.style.cursor = "grabbing";
}
function dropTarget(x, y) {
  const wz = withoutZone.getBoundingClientRect();
  const negative = y > wz.top - 12;
  const container = negative ? withoutEl : sentence;
  const els = [...container.querySelectorAll(":scope > .tok")].filter(el => el.dataset.id !== drag.id);
  let beforeId = null, caretRect = null;
  for (const el of els) {
    const r = el.querySelector(".tok__word").getBoundingClientRect();
    const sameLine = y >= r.top && y <= r.bottom;
    if (y < r.top || (sameLine && x < r.left + r.width / 2)) { beforeId = el.dataset.id; caretRect = { x: r.left - 6, top: r.top, h: r.height }; break; }
  }
  if (!caretRect) {
    const last = els[els.length - 1];
    if (last) { const r = last.getBoundingClientRect(); caretRect = { x: r.right + 6, top: r.top, h: r.height }; }
    else { const r = (negative ? withoutEl : sentence).getBoundingClientRect(); caretRect = { x: r.left, top: r.top, h: negative ? 40 : 100 }; }
  }
  return { negative, beforeId, caretRect };
}
function updateDrag(e) {
  drag.ghost.style.transform = `translate(${e.clientX - drag.off.x}px, ${e.clientY - drag.off.y}px) rotate(-2deg)`;
  const t = dropTarget(e.clientX, e.clientY);
  drag.target = t;
  withoutZone.classList.toggle("is-target", t.negative);
  caret.classList.add("is-on");
  caret.style.left = `${t.caretRect.x}px`; caret.style.top = `${t.caretRect.top}px`; caret.style.height = `${t.caretRect.h}px`;
  // autoscroll near edges
  if (e.clientY > innerHeight - 60) scrollBy(0, 12); else if (e.clientY < 90) scrollBy(0, -12);
}
function endDrag(d) {
  d.ghost?.remove(); d.el.classList.remove("is-dragging");
  caret.classList.remove("is-on"); withoutZone.classList.remove("is-target"); document.body.style.cursor = "";
  const tgt = d.target; if (!tgt) return;
  const t = byId(d.id);
  state.tokens.splice(idx(d.id), 1);
  t.negative = tgt.negative;
  if (tgt.beforeId) state.tokens.splice(idx(tgt.beforeId), 0, t);
  else {
    const group = state.tokens.filter(x => x.negative === t.negative);
    const last = group[group.length - 1];
    state.tokens.splice(last ? idx(last.id) + 1 : state.tokens.length, 0, t);
  }
  render(); select(d.id);
}
for (const c of [sentence, withoutEl]) {
  c.addEventListener("pointerdown", onTokDown);
  c.addEventListener("pointercancel", () => { if (!drag) return; unpress(drag); document.body.classList.remove("is-moving"); if (drag.active) endDrag(drag); drag = null; });
  c.addEventListener("contextmenu", e => {
    const el = e.target.closest(".tok"); if (!el) return;
    const t = byId(el.dataset.id);
    if (isFiller(t) || !getSelection().isCollapsed) { closeMenus(); return; } // native text menu (cut, copy, paste)
    e.preventDefault();
    select(t.id, { focus: false });
    if (!t.negative && kindOf(t)) openDirector(t.id, null, { x: e.clientX, y: e.clientY });
    else openMenu(t.id, e.clientX, e.clientY);
  });
}
document.addEventListener("pointermove", onTokMove);
document.addEventListener("pointerup", onTokUp);
document.addEventListener("selectstart", e => { if (drag?.active) e.preventDefault(); });
// scroll a selected word to weigh it
sentence.addEventListener("wheel", e => {
  const el = e.target.closest(".tok"); if (!el || el.dataset.id !== selectedId) return;
  e.preventDefault();
  const t = byId(selectedId);
  setWeight(selectedId, t.weight + (e.deltaY < 0 ? 0.1 : -0.1));
}, { passive: false });

/* ───────────── Small menu (plain words) ───────────── */
function openMenu(id, x, y) {
  const t = byId(id);
  closeMenus();
  menu.innerHTML = `
    <button role="menuitem" data-m="edit">Edit <kbd>E</kbd></button>
    <button role="menuitem" data-m="dup">Duplicate</button>
    <button role="menuitem" data-m="neg">${t.negative ? "Restore to prompt" : "Move to negative"} <kbd>N</kbd></button>
    <button role="menuitem" data-m="remove">Remove <kbd>Del</kbd></button>
    ${t.negative ? "" : `<hr><p class="menu__label">Direct as</p>
    ${Object.entries(KINDS).map(([k, v]) => `<button role="menuitem" data-m="kind" data-kind="${k}">${v.label}</button>`).join("")}`}
    ${t.kind && t.kind !== "none" ? `<button role="menuitem" data-m="kind" data-kind="none">Stop directing</button>` : ""}`;
  menu.hidden = false;
  const w = menu.offsetWidth, h = menu.offsetHeight;
  menu.style.left = `${Math.min(x, innerWidth - w - 8)}px`;
  menu.style.top = `${Math.min(y, innerHeight - h - 8)}px`;
  menu.dataset.id = id;
  menu.querySelector("button")?.focus();
}
menu.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const id = menu.dataset.id, t = byId(id);
  menu.hidden = true;
  switch (b.dataset.m) {
    case "edit": startEdit(id); break;
    case "dup": { const c = mkTok(t.text, { weight: t.weight, negative: t.negative, mods: structuredClone(t.mods), kind: t.kind }); freshIds.add(c.id); state.tokens.splice(idx(id) + 1, 0, c); render(); select(c.id); break; }
    case "neg": toggleNegative(id); break;
    case "remove": removeTok(id); break;
    case "kind": t.kind = b.dataset.kind; if (t.kind === "none") t.mods = {}; render(); if (t.kind !== "none") openDirector(id); else select(id); break;
  }
});
menu.addEventListener("keydown", e => {
  const items = [...menu.querySelectorAll("button")], i = items.indexOf(document.activeElement);
  if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
  if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  if (e.key === "Escape") { menu.hidden = true; nodes.get(menu.dataset.id)?.focus(); }
});

/* ───────────── Director ───────────── */
function openDirector(id, cat = null, at = null) {
  const t = byId(id); if (!t || t.negative) return;
  let kind = kindOf(t);
  if (!kind) { t.kind = "photo"; kind = "photo"; }
  menu.hidden = true;
  const cats = KINDS[kind].cats;
  directing = { id, cat: cat && cats.includes(cat) ? cat : (cats.find(c => t.mods[c]?.length) || cats[0]), at };
  select(id, { focus: false });
  director.hidden = false;
  renderDirector();
  render({ flip: false });
  director.querySelector('[aria-selected="true"]')?.focus();
}
function renderDirector() {
  const t = byId(directing.id), kind = kindOf(t), cats = KINDS[kind].cats;
  $("#directorKind").textContent = `Directing · ${KINDS[kind].label}`;
  $("#directorWord").textContent = t.text;
  $("#directorCats").innerHTML = cats.map(c => `<li><button role="tab" data-cat="${c}" aria-selected="${c === directing.cat}">${CATS[c].label}<small>${t.mods[c]?.length || ""}</small></button></li>`).join("");
  const sel = t.mods[directing.cat] || [];
  const known = CATS[directing.cat].groups.flatMap(g => g.opts);
  const custom = sel.filter(v => !known.includes(v));
  $("#directorOpts").innerHTML = CATS[directing.cat].groups.map(g => `
    <div class="optgroup"><p class="eyebrow">${g.name}</p><div class="chips">
      ${g.opts.map(o => `<button class="chip" type="button" data-opt="${esc(o)}" aria-pressed="${sel.includes(o)}">${esc(o)}</button>`).join("")}
    </div></div>`).join("") + `
    <div class="optgroup"><p class="eyebrow">Your own</p><div class="chips">
      ${custom.map(o => `<button class="chip" type="button" data-opt="${esc(o)}" aria-pressed="true">${esc(o)}</button>`).join("")}
      <button class="chip chip--add" type="button" data-add>+ add</button>
    </div></div>`;
}
function placeDirector() {
  const el = nodes.get(directing.id); if (!el) return;
  const w = director.offsetWidth, h = director.offsetHeight;
  let x, y;
  // anchor under the whole word (incl. its brackets) so the inline result stays visible
  const r = el.getBoundingClientRect();
  x = directing.at ? Math.min(directing.at.x, r.left + r.width / 2) : r.left;
  y = r.bottom + 12;
  if (y + h > innerHeight - 8) y = r.top - h - 12;
  if (y < 72) { y = Math.max(72, innerHeight - h - 12); x = r.right + 16; } // no room above/below: sit beside

  director.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, x))}px`;
  director.style.top = `${Math.max(72, Math.min(innerHeight - h - 12, y))}px`;
}
function closeDirector() {
  if (!directing) return;
  const id = directing.id; directing = null; director.hidden = true;
  render({ flip: false });
  if (byId(id)) select(id);
}
function toggleOpt(v) {
  const t = byId(directing.id), c = directing.cat;
  const list = (t.mods[c] ||= []);
  const i = list.indexOf(v);
  if (i >= 0) list.splice(i, 1);
  else {
    // a word can only be one time of day / one focal length — swap within single-choice groups
    const grp = CATS[c].groups.find(g => g.opts.includes(v));
    if (grp && ["Time", "Focal length", "Distance", "Angle", "Stock", "Season", "Pace", "Type", "Tone", "Focus"].includes(grp.name)) {
      grp.opts.forEach(o => { const j = list.indexOf(o); if (j >= 0) list.splice(j, 1); });
    }
    list.push(v);
  }
  if (!list.length) delete t.mods[c];
  renderDirector(); render({ flip: false });
  director.querySelector(`[data-opt="${CSS.escape(v)}"]`)?.focus();
}
director.addEventListener("click", e => {
  const tab = e.target.closest("[role=tab]");
  if (tab) { directing.cat = tab.dataset.cat; renderDirector(); director.querySelector(`[data-cat="${tab.dataset.cat}"]`).focus(); return; }
  const opt = e.target.closest("[data-opt]"); if (opt) { toggleOpt(opt.dataset.opt); return; }
  const add = e.target.closest("[data-add]");
  if (add) {
    const inp = document.createElement("input");
    inp.className = "chipin"; inp.placeholder = `custom ${CATS[directing.cat].label.toLowerCase()}`;
    add.replaceWith(inp); inp.focus();
    inp.addEventListener("keydown", ev => {
      ev.stopPropagation();
      if (ev.key === "Enter" && inp.value.trim()) { toggleOpt(inp.value.trim()); }
      if (ev.key === "Escape") renderDirector();
    });
    inp.addEventListener("blur", () => setTimeout(() => directing && renderDirector(), 120));
    return;
  }
  const act = e.target.closest("[data-action]")?.dataset.action;
  if (act === "close-director") closeDirector();
  if (act === "clear-mods") { byId(directing.id).mods = {}; renderDirector(); render({ flip: false }); }
});
director.addEventListener("keydown", e => {
  if (e.key === "Escape") { e.preventDefault(); closeDirector(); }
  const tab = e.target.closest("[role=tab]");
  if (tab && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
    e.preventDefault();
    const tabs = [...director.querySelectorAll("[role=tab]")], i = tabs.indexOf(tab);
    const n = tabs[(i + (e.key === "ArrowDown" ? 1 : -1) + tabs.length) % tabs.length];
    directing.cat = n.dataset.cat; renderDirector(); director.querySelector(`[data-cat="${n.dataset.cat}"]`).focus();
  }
});

function closeMenus() { menu.hidden = true; if (directing) closeDirector(); }
document.addEventListener("pointerdown", e => {
  if (!e.target.closest(".menu")) menu.hidden = true;
  if (directing && !e.target.closest(".director, .tok")) closeDirector();
  if (!e.target.closest(".tok, .toolbar, .director, .menu")) { if (selectedId) select(null, { focus: false }); }
});
addEventListener("scroll", () => { placeToolbar(); if (directing) placeDirector(); }, { passive: true });
addEventListener("resize", () => { placeToolbar(); if (directing) placeDirector(); });

/* ───────────── Format / ratio / page actions ───────────── */
$("#formatSeg").addEventListener("click", e => { const b = e.target.closest("[data-format]"); if (b) { state.format = b.dataset.format; render({ flip: false }); } });
$("#ratioSeg").addEventListener("click", e => { const b = e.target.closest("[data-ratio]"); if (b) { state.ratio = b.dataset.ratio; render({ flip: false }); } });
for (const seg of [$("#formatSeg"), $("#ratioSeg")]) {
  seg.addEventListener("keydown", e => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const bs = [...seg.querySelectorAll("button")], i = bs.indexOf(document.activeElement);
    const n = bs[(i + (e.key === "ArrowRight" ? 1 : -1) + bs.length) % bs.length];
    n.focus(); n.click();
  });
}

document.addEventListener("click", e => {
  const a = e.target.closest("[data-action]")?.dataset.action;
  if (!a || e.target.closest(".director")) return;
  if (a === "generate") generate();
  if (a === "save-image") saveImage();
  if (a === "open-key") openKey();
  if (a === "copy") copyPrompt();
  if (a === "save") saveToProgramme();
  if (a === "clear") { state.tokens = []; selectedId = null; render(); composer.focus(); }
});
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); saveToProgramme(); }
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && document.activeElement !== composer) { e.preventDefault(); generate(); }
});

function say(msg) { toast.textContent = msg; toast.classList.add("is-on"); clearTimeout(say.t); say.t = setTimeout(() => toast.classList.remove("is-on"), 1800); }
async function copyPrompt() {
  const { prompt, negative } = compile(state.format);
  const text = negative ? `${prompt}\n\nNegative: ${negative}` : prompt;
  try { await navigator.clipboard.writeText(text); say("Prompt copied"); } catch { say("Copy failed — select the text instead"); }
}

/* ───────────── History ───────────── */
function snapshot() { return structuredClone({ tokens: state.tokens, ratio: state.ratio }); }
function saveToProgramme(thumb = null) {
  if (!state.tokens.length) { say("Nothing to save yet"); return; }
  programme.unshift({ id: uid(), no: state.no, date: new Date().toISOString(), ...snapshot(), prompt: compile("natural").prompt, thumb });
  programme = programme.slice(0, 24);
  persistProgramme();
  state.no++;
  render({ flip: false }); renderProgramme();
  say(thumb ? "Generated and added to history" : "Saved to history");
}
function persistProgramme() {
  try { localStorage.setItem(LS.programme, JSON.stringify(programme)); }
  catch { programme.forEach((p, i) => { if (i > 4) p.thumb = null; }); try { localStorage.setItem(LS.programme, JSON.stringify(programme)); } catch {} }
}
function renderProgramme() {
  const fmt = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  $("#programmeList").innerHTML = programme.map(p => `
    <li class="prow" data-id="${p.id}">
      <span class="prow__n">${String(p.no).padStart(3, "0")}</span>
      ${p.thumb ? `<div class="prow__thumb" style="background-image:url('${p.thumb}')" role="img" aria-label="Generated image"></div>` : `<div class="prow__thumb prow__thumb--empty">not generated</div>`}
      <div><p class="prow__title">${esc(p.prompt)}</p><p class="prow__meta">${fmt.format(new Date(p.date))} · ${p.ratio} · ${p.tokens.filter(t => t.negative).length} negative</p></div>
      <div class="prow__actions"><button class="link-sm" data-p="load">Load</button><button class="link-sm link-sm--muted" data-p="del">Remove</button></div>
    </li>`).join("");
  // "Remove all" only when there is something to remove; always resets to the unconfirmed state
  const pc = $("#programmeClear");
  pc.hidden = !programme.length;
  pc.querySelector('[data-pc="ask"]').hidden = false;
  pc.querySelector(".programme__confirm").hidden = true;
}
$("#programmeClear").addEventListener("click", e => {
  const b = e.target.closest("[data-pc]"); if (!b) return;
  const pc = $("#programmeClear"), ask = pc.querySelector('[data-pc="ask"]'), confirm = pc.querySelector(".programme__confirm");
  if (b.dataset.pc === "ask") {
    $("#programmeQ").textContent = `Remove all ${programme.length} dream${programme.length === 1 ? "" : "s"}? This can’t be undone.`;
    ask.hidden = true; confirm.hidden = false;
    pc.querySelector('[data-pc="no"]').focus(); // the safe choice gets focus
  } else if (b.dataset.pc === "no") {
    ask.hidden = false; confirm.hidden = true; ask.focus();
  } else if (b.dataset.pc === "yes") {
    const n = programme.length;
    programme = []; persistProgramme(); renderProgramme();
    say(`${n} dream${n === 1 ? "" : "s"} removed`);
  }
});
$("#programmeClear").addEventListener("keydown", e => {
  if (e.key === "Escape" && !$("#programmeClear .programme__confirm").hidden) { e.preventDefault(); $('#programmeClear [data-pc="no"]').click(); }
});
$("#programmeList").addEventListener("click", e => {
  const b = e.target.closest("[data-p]"); if (!b) return;
  const id = b.closest(".prow").dataset.id, p = programme.find(x => x.id === id);
  if (b.dataset.p === "load") {
    state.tokens = structuredClone(p.tokens).map(t => ({ ...t, id: uid() }));
    state.tokens.forEach(t => freshIds.add(t.id));
    state.ratio = p.ratio; nodes.forEach(el => el.remove()); nodes.clear();
    render({ flip: false }); scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  } else { programme = programme.filter(x => x.id !== id); persistProgramme(); renderProgramme(); }
});

/* ───────────── Key + Generate (Stability, BYO key) ───────────── */
const keyDialog = $("#keyDialog");
function openKey() { keyDialog.returnValue = ""; $("#keyInput").value = localStorage.getItem(LS.key) || ""; keyDialog.showModal(); }
keyDialog.addEventListener("close", () => {
  if (keyDialog.returnValue === "save") {
    const v = $("#keyInput").value.trim();
    if (v) localStorage.setItem(LS.key, v); else localStorage.removeItem(LS.key);
    say(v ? "Key saved in this browser" : "Key removed");
    if (v && generate.pending) { generate.pending = false; generate(); }
  }
});

let busy = false;
async function generate() {
  if (busy) return;
  if (composer.value.trim()) { commitText(composer.value); composer.value = ""; render(); }
  const { prompt, negative } = compile("natural");
  if (!prompt) { say("Write something first"); composer.focus(); return; }
  const key = localStorage.getItem(LS.key);
  if (!key) { generate.pending = true; openKey(); return; }

  busy = true;
  const frame = $("#frame"), status = $("#projStatus");
  document.querySelectorAll('[data-action="generate"]').forEach(b => (b.disabled = true));
  $("#generate").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
  frame.classList.add("is-loading"); frame.classList.remove("has-image");
  const words = state.tokens.filter(t => !t.negative).map(t => t.text);
  let wi = 0; const t0 = performance.now();
  const tick = setInterval(() => {
    $("#frameWords").textContent = words[wi++ % words.length] || "";
    $("#frameTime").textContent = `generating · ${((performance.now() - t0) / 1000).toFixed(0)}s`;
  }, 420);
  status.textContent = "Generating…";

  try {
    const fd = new FormData();
    fd.append("prompt", prompt);
    if (negative) fd.append("negative_prompt", negative);
    fd.append("aspect_ratio", state.ratio);
    fd.append("output_format", "jpeg");
    const res = await fetch("https://api.stability.ai/v2beta/stable-image/generate/core", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, Accept: "image/*" }, body: fd,
    });
    if (!res.ok) {
      let msg = `${res.status}`;
      try { const j = await res.json(); msg += ` — ${(j.errors || [j.message || j.name]).join("; ")}`; } catch {}
      throw new Error(msg);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const img = $("#frameImg");
    img.alt = prompt;
    await new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; img.src = url; });
    frame.classList.add("has-image");
    state.pos = { x: 50, y: 50 }; updateReframe();
    $("#projCaption").textContent = prompt;
    $("#frameTime").textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    status.textContent = "";
    saveToProgramme(thumbOf(img));
  } catch (err) {
    status.textContent = `Generation failed: ${err.message}`;
    $("#frameTime").textContent = "failed";
  } finally {
    clearInterval(tick); busy = false;
    frame.classList.remove("is-loading");
    document.querySelectorAll('[data-action="generate"]').forEach(b => (b.disabled = false));
  }
}
function thumbOf(img) {
  try {
    const c = document.createElement("canvas"), w = 480;
    c.width = w; c.height = Math.round(w * img.naturalHeight / img.naturalWidth);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.72);
  } catch { return null; }
}

/* ───────────── Reframe (position) + save ─────────────
   The image fills the frame (cover). When the ratio crops it, the crop can be
   moved with the arrow pad, the keyboard, or by dragging the image itself.     */
const frameEl = $("#frame"), frameImg = $("#frameImg");
const PAN_STEP = 10; // percent per click
const hasImage = () => frameEl.classList.contains("has-image") && frameImg.naturalWidth > 0;
function panAxes() {
  if (!hasImage()) return { x: false, y: false };
  const [rw, rh] = state.ratio.split(":").map(Number);
  const img = frameImg.naturalWidth / frameImg.naturalHeight, box = rw / rh;
  if (Math.abs(img - box) < 0.01) return { x: false, y: false };
  return img > box ? { x: true, y: false } : { x: false, y: true }; // wider image: slide sideways; taller: up/down
}
function updateReframe() {
  state.pos ||= { x: 50, y: 50 };
  frameImg.style.objectPosition = `${state.pos.x}% ${state.pos.y}%`;
  const ax = panAxes(), on = hasImage();
  const pad = $("#reframe");
  pad.querySelector('[data-pan="left"]').disabled = !ax.x || state.pos.x >= 100;
  pad.querySelector('[data-pan="right"]').disabled = !ax.x || state.pos.x <= 0;
  pad.querySelector('[data-pan="up"]').disabled = !ax.y || state.pos.y >= 100;
  pad.querySelector('[data-pan="down"]').disabled = !ax.y || state.pos.y <= 0;
  pad.querySelector('[data-pan="center"]').disabled = !(ax.x || ax.y) || (state.pos.x === 50 && state.pos.y === 50);
  frameEl.classList.toggle("can-pan", ax.x || ax.y);
  frameEl.tabIndex = ax.x || ax.y ? 0 : -1;
  $("#saveImage").disabled = !on;
  $("#reframeHint").textContent = !on ? "Generate an image, then pick a ratio to crop it."
    : ax.x ? "Slide the crop left or right — or drag the image."
    : ax.y ? "Slide the crop up or down — or drag the image."
    : "The image fits this ratio. Pick another ratio to crop it.";
}
// arrows say which way the picture moves: ← moves it left, showing more of its right side
function pan(dir) {
  const p = state.pos ||= { x: 50, y: 50 }, clamp = v => Math.max(0, Math.min(100, v));
  if (dir === "center") { p.x = 50; p.y = 50; }
  if (dir === "left") p.x = clamp(p.x + PAN_STEP);
  if (dir === "right") p.x = clamp(p.x - PAN_STEP);
  if (dir === "up") p.y = clamp(p.y + PAN_STEP);
  if (dir === "down") p.y = clamp(p.y - PAN_STEP);
  updateReframe(); save();
}
$("#reframe").addEventListener("click", e => { const b = e.target.closest("[data-pan]"); if (b && !b.disabled) pan(b.dataset.pan); });
frameEl.addEventListener("keydown", e => {
  const map = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Home: "center" };
  if (map[e.key] && frameEl.classList.contains("can-pan")) { e.preventDefault(); pan(map[e.key]); }
});
// drag the image itself to move the crop
let panDrag = null;
frameEl.addEventListener("pointerdown", e => {
  if (!frameEl.classList.contains("can-pan") || e.button !== 0) return;
  e.preventDefault(); frameEl.setPointerCapture(e.pointerId);
  const r = frameEl.getBoundingClientRect(), iw = frameImg.naturalWidth, ih = frameImg.naturalHeight;
  const scale = Math.max(r.width / iw, r.height / ih);
  panDrag = { x: e.clientX, y: e.clientY, p: { ...state.pos }, ox: iw * scale - r.width, oy: ih * scale - r.height };
  frameEl.classList.add("is-panning");
});
frameEl.addEventListener("pointermove", e => {
  if (!panDrag) return;
  const clamp = v => Math.max(0, Math.min(100, v));
  if (panDrag.ox > 1) state.pos.x = clamp(panDrag.p.x - (e.clientX - panDrag.x) / panDrag.ox * 100);
  if (panDrag.oy > 1) state.pos.y = clamp(panDrag.p.y - (e.clientY - panDrag.y) / panDrag.oy * 100);
  state.pos.x = Math.round(state.pos.x); state.pos.y = Math.round(state.pos.y);
  updateReframe();
});
const endPan = () => { if (!panDrag) return; panDrag = null; frameEl.classList.remove("is-panning"); save(); };
frameEl.addEventListener("pointerup", endPan);
frameEl.addEventListener("pointercancel", endPan);

// save exactly what the frame shows, at the image's own resolution
async function saveImage() {
  if (!hasImage()) return;
  const [rw, rh] = state.ratio.split(":").map(Number), box = rw / rh;
  const iw = frameImg.naturalWidth, ih = frameImg.naturalHeight;
  let cw = iw, ch = ih;
  if (iw / ih > box) cw = Math.round(ih * box); else ch = Math.round(iw / box);
  const sx = (iw - cw) * (state.pos.x / 100), sy = (ih - ch) * (state.pos.y / 100);
  const c = document.createElement("canvas"); c.width = cw; c.height = ch;
  c.getContext("2d").drawImage(frameImg, sx, sy, cw, ch, 0, 0, cw, ch);
  const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.95));
  if (!blob) { say("Could not save the image"); return; }
  const slug = compile("natural").prompt.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").split("-").slice(0, 6).join("-") || "dream";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `re-dream-${slug}-${state.ratio.replace(":", "x")}.jpg`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  say(`Saved ${cw}×${ch} image`);
}

/* ───────────── Keyword legend ───────────── */
function renderKeywords() {
  $("#kwList").innerHTML = Object.entries(KINDS).map(([k, v]) => `
    <div class="kw"><dt>${v.label}</dt><dd>${v.words.map(w => `<button type="button" data-kw="${w}">${w}</button>`).join(" ")}</dd></div>`).join("");
}
$("#kwList").addEventListener("click", e => {
  const b = e.target.closest("[data-kw]"); if (!b) return;
  if (composer.value.trim()) commitText(composer.value);
  composer.value = "";
  commitText(b.dataset.kw); render(); composer.focus();
});
renderKeywords();

/* ───────────── Boot ───────────── */
state.tokens.forEach(t => freshIds.add(t.id));
render({ flip: false });
renderProgramme();
document.fonts?.ready.then(() => { placeToolbar(); });
composer.focus({ preventScroll: true });
