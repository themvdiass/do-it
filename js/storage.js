// Guarda o projeto no IndexedDB do navegador (cabe fotos, ao contrário do localStorage).

const DB_NAME = 'do-it';
const STORE = 'kv';
const KEY = 'project';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
  });
}

export const loadProject = () => tx('readonly', (s) => s.get(KEY));
export const saveProject = (project) => tx('readwrite', (s) => s.put(structuredClone(project), KEY));

// Marcas salvas pelo usuário (valem para todos os projetos)
export const loadBrands = () => tx('readonly', (s) => s.get('brands'));
export const saveBrands = (brands) => tx('readwrite', (s) => s.put(structuredClone(brands), 'brands'));
