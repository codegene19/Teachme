// A save file on your computer, picked once and kept up to date after every
// change — in browsers that let a page write to a file (Chrome, Edge, Opera
// on a computer). The file is a normal Lexicosmos universe: Import reads it,
// and it carries every language you're learning.
//
// The link to the file survives reloads (it's kept in IndexedDB). After a
// restart the browser may ask once more before the page can write to it, so
// the app offers a "Reconnect" button.

const DB = 'lexicosmos-files';
const STORE = 'handles';
const KEY = 'savefile';

let handle = null;      // the linked file
let access = 'none';    // 'none' | 'granted' | 'prompt'
let timer = null;
let pending = null;
let lastSaved = null;
let writing = Promise.resolve();
const listeners = new Set();

/** Can this browser write to a file you pick? */
export const fileSaveSupported = () => typeof window.showSaveFilePicker === 'function';
export const onFileSave = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const tell = (s) => listeners.forEach((fn) => { try { fn(s); } catch { /* ignore */ } });

/** { name, access, lastSaved } or null when no file is linked. */
export const saveFileInfo = () => (handle ? { name: handle.name, access, lastSaved } : null);
export const fileSaving = () => !!handle && access === 'granted';

// ---------------------------------------------------------------- IndexedDB
function db() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idb(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
  });
}
const remember = (h) => idb('readwrite', (s) => s.put(h, KEY)).catch(() => {});
const forget = () => idb('readwrite', (s) => s.delete(KEY)).catch(() => {});
const recall = () => idb('readonly', (s) => s.get(KEY)).catch(() => null);

// ---------------------------------------------------------------- file access
const PICK = { types: [{ description: 'Lexicosmos universe', accept: { 'application/json': ['.json'] } }] };

async function permission(h, ask) {
  const opts = { mode: 'readwrite' };
  try {
    if ((await h.queryPermission(opts)) === 'granted') return 'granted';
    if (ask && (await h.requestPermission(opts)) === 'granted') return 'granted';
  } catch { /* a browser without permission queries */ }
  return 'prompt';
}

async function readJSON(h) {
  const f = await h.getFile();
  const text = await f.text();
  return text.trim() ? JSON.parse(text) : null;
}

/** Why a picker failed, in words — or null when you simply closed it. */
function explain(err) {
  if (err?.name === 'AbortError') return null;
  if (err?.name === 'SecurityError' || /cross-origin|sub frames|user gesture/i.test(err?.message || '')) {
    return 'This page isn’t allowed to open files here (for example inside a preview frame). Open Lexicosmos in its own tab, or use Export.';
  }
  return err?.message || 'The file could not be opened.';
}

/**
 * At start-up: find the file linked last time. Returns the universe saved in
 * it when the browser still lets the page read it, so the caller can pick
 * whichever copy is newer. Otherwise the link waits for reconnect().
 */
export async function restoreSaveFile() {
  if (!fileSaveSupported()) return null;
  const h = await recall();
  if (!h) return null;
  handle = h;
  access = await permission(h, false);
  tell(saveFileInfo());
  if (access !== 'granted') return null;
  try { return await readJSON(h); } catch { return null; }
}

/** Ask again for permission (needs a click). Returns the universe in the file, if any. */
export async function reconnect() {
  if (!handle) return null;
  access = await permission(handle, true);
  tell(saveFileInfo());
  if (access !== 'granted') return null;
  try { return await readJSON(handle); } catch { return null; }
}

/** Pick a new file and start saving to it. `json` is written right away. */
export async function chooseSaveFile(json) {
  try {
    const h = await window.showSaveFilePicker({ ...PICK, suggestedName: 'lexicosmos-universe.json' });
    handle = h;
    access = 'granted';
    await remember(h);
    await write(json);
    return { ok: true, name: h.name };
  } catch (err) {
    const why = explain(err);
    return why ? { ok: false, error: why } : { ok: false, cancelled: true };
  }
}

/** Open a save file you already have: returns its universe and keeps saving there. */
export async function openSaveFile() {
  try {
    const [h] = await window.showOpenFilePicker({ ...PICK, multiple: false });
    const data = await readJSON(h);
    const ok = await permission(h, true);
    handle = h;
    access = ok;
    await remember(h);
    tell(saveFileInfo());
    return { ok: true, name: h.name, data };
  } catch (err) {
    const why = err instanceof SyntaxError ? 'That file is not a Lexicosmos universe.' : explain(err);
    return why ? { ok: false, error: why } : { ok: false, cancelled: true };
  }
}

/** Stop saving to the file (the file itself is left as it is). */
export async function unlinkSaveFile() {
  clearTimeout(timer);
  pending = null;
  handle = null;
  access = 'none';
  lastSaved = null;
  await forget();
  tell(null);
}

/** Save soon: many quick changes become one write. */
export function queueFileSave(json) {
  if (!fileSaving()) return;
  pending = json;
  clearTimeout(timer);
  timer = setTimeout(() => flushFileSave(), 900);
}

/** Write whatever is waiting now (when the tab is hidden, for instance). */
export function flushFileSave(json) {
  clearTimeout(timer);
  const body = json ?? pending;
  pending = null;
  if (body == null || !fileSaving()) return writing;
  return write(body);
}

function write(body) {
  const h = handle;
  writing = writing.then(async () => {
    try {
      const w = await h.createWritable();
      await w.write(body);
      await w.close();
      lastSaved = Date.now();
      tell({ ...saveFileInfo(), ok: true });
    } catch (err) {
      // permission gone (e.g. revoked in the browser's site settings)
      if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') access = 'prompt';
      tell({ ...(saveFileInfo() || {}), ok: false, error: err?.message });
    }
  });
  return writing;
}
