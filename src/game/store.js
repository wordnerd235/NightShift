// Small settings store. Embedded pages can have localStorage blocked, so window.name, which survives a reload, stands in for it.
const all = () => { try { return JSON.parse(window.name) || {}; } catch { return {}; } };
export const get = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return all()[k] ?? null; } };
export const put = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { const a = all(); if (v === null) delete a[k]; else a[k] = v; window.name = JSON.stringify(a); } };
