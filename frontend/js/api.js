export let API = "/api/";
export let ORG = "department";
export let PATHS = [], STAFF = "staff", NURSE = false;

const KEY = "shiftyar_tokens", CFG = "shiftyar_cfg";
let tok = JSON.parse(localStorage.getItem(KEY) || "null"); 
export const auth = {
  get in() { return !!tok; },
  set(t) { tok = t; t ? localStorage.setItem(KEY, JSON.stringify(t)) : localStorage.removeItem(KEY); },
};

export class ApiError extends Error { constructor(status, data, url = "", snip = "") { super(""); Object.assign(this, { status, data, url, snip }); } }

export const qs = o => { const p = new URLSearchParams(); for (const k in o) if (o[k] !== "" && o[k] != null) p.set(k, o[k]); const s = p.toString(); return s ? "?" + s : ""; };


const fix = p => { if (STAFF !== "staff") p = p.replace(/^staff\//, STAFF ? STAFF + "/" : ""); return NURSE ? p.replace(/employees/g, "nurses") : p; };

const swapKeys = (o, a, b) => Array.isArray(o) ? o.map(x => swapKeys(x, a, b)) : o && typeof o === "object"
  ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k.replace(a, b), k === "role" && v === a.source ? b : swapKeys(v, a, b)])) : o;

export async function discover(force) {
  const c = JSON.parse(localStorage.getItem(CFG) || "null");
  if (c?.v === 3 && !force) { ({ API, ORG, STAFF, NURSE, PATHS } = c); return; }
  for (const s of ["/api/v1/schema/", "/api/schema/"]) {
    try {
      const r = await fetch(s + "?format=json", { credentials: "omit", signal: AbortSignal.timeout(10000) });
      if (!r.ok) continue;
      const P = Object.keys((await r.json()).paths || {});
      const t = P.find(p => p.endsWith("/accounts/token/")); if (!t) continue;
      API = t.slice(0, -"accounts/token/".length); 
      const d = P.find(p => p.endsWith("/departments/") && !p.includes("{"));
      const org = d ? d.slice(API.length, -"departments/".length).replace(/\/$/, "") : "";
      if (org) ORG = org;                                                
      const st = P.find(p => /\/(employees|nurses)\/$/.test(p) && !p.includes("{")); 
      if (st) { NURSE = /nurses\/$/.test(st); STAFF = st.slice(API.length).replace(/(employees|nurses)\/$/, "").replace(/\/$/, ""); }
      PATHS = P.filter(p => !p.includes("{"));
      localStorage.setItem(CFG, JSON.stringify({ v: 3, API, ORG, STAFF, NURSE, PATHS })); return;
    } catch { /* try the next candidate */ }
  }
}

async function send(path, { method = "GET", body, anon } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (tok && !anon) headers.Authorization = "Bearer " + tok.access;
  let r;
  path = fix(path);
  try { r = await fetch(API + path, { method, headers, credentials: "omit", body: body ? JSON.stringify(NURSE ? swapKeys(body, /employee/g, "nurse") : body) : undefined }); }
  catch { throw new ApiError(0, null, API + path); }  
  const raw = r.status === 204 ? "" : await r.text(); let d = null;
  try { d = raw ? JSON.parse(raw) : null; } catch { /* an HTML page, e.g. Django's 404/500 */ }
  if (NURSE && d) d = swapKeys(d, /nurse/g, "employee");
  const snip = d ? "" : raw.replace(/<(style|script)[\s\S]*?<\/\1>/g, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 400);
  return { r, d, snip };
}

export async function api(path, opt = {}) {
  let { r, d, snip } = await send(path, opt);
  if (r.status === 401 && tok && !opt.anon) {                    
    const f = await send("accounts/token/refresh/", { method: "POST", body: { refresh: tok.refresh }, anon: true });
    if (f.r.ok) { auth.set({ ...tok, access: f.d.access }); ({ r, d, snip } = await send(path, opt)); } 
    else { auth.set(null); location.hash = "#/login"; }
  }
  if (!r.ok) {
    if (r.status === 404 && !d) localStorage.removeItem(CFG);    
    if (r.status === 403 && /temporary password/i.test(d?.detail || "")) location.hash = "#/change-password";
    throw new ApiError(r.status, d, API + fix(path), snip);
  }
  return d;
}
await discover(); 
