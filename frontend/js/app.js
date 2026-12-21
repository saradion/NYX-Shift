import { api, auth, ORG, ApiError, qs } from "./api.js?v=4";
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const root = $("#app");
let me = null, shellOn = false, view;
const isA = () => me?.role === "admin";
const set = h => { view.innerHTML = h; };
const skel = n => '<div class="skel"></div>'.repeat(n);
const when = t => new Date(t).toLocaleString("fa-IR", { dateStyle: "short", timeStyle: "short" });   // datetimes shown in Jalali

// Persian labels for backend values
const TR = { pending: "در انتظار", approved: "تأیید شده", rejected: "رد شده", cancelled: "لغو شده", draft: "پیش‌نویس", published: "منتشر شده", archived: "بایگانی", pending_peer: "منتظر همکار", pending_admin: "منتظر مسئول", admin: "مدیر", employee: "کارمند", annual: "استحقاقی", sick: "استعلاجی", unpaid: "بدون حقوق", maternity: "زایمان", other: "سایر", objection: "اعتراض", change: "تغییر", swap: "جابه‌جایی", solver: "حل‌کننده", manual: "دستی", substitute: "جایگزین", all: "همه‌ی روزها", workdays: "روزهای کاری", off_days: "تعطیل‌ها", headcount: "کمبود نیرو", experience: "کمبود باتجربه", skill: "کمبود مهارت" };
const TONE = { approved: "ok", published: "ok", OPTIMAL: "ok", pending: "wn", pending_peer: "wn", pending_admin: "wn", draft: "wn", FEASIBLE: "wn", rejected: "bd", cancelled: "bd", INFEASIBLE: "bd" };
const BADGE = ["status", "solver_status", "request_type", "leave_type", "role", "source", "kind", "applies_to"];
const cell = (v, k) => v === null || v === undefined || v === "" ? "—" : typeof v === "boolean" ? (v ? "✓" : "—")
  : BADGE.includes(k) ? `<span class="badge ${TONE[v] || ""}">${TR[v] || esc(v)}</span>` : k === "created_at" ? when(v) : esc(v);

//toast, errors, modal
function toast(msg, kind = "") { const t = document.createElement("div"); t.className = "toast " + kind; t.textContent = msg; $("#toasts").append(t); setTimeout(() => t.classList.add("out"), 3800); setTimeout(() => t.remove(), 4300); }
// Turns any DRF error body.
function errText(e, labels = {}) {
  if (!(e instanceof ApiError)) return "مشکلی پیش آمد. لطفاً دوباره تلاش کنید.";
  const d = e.data;
  if (!d) return e.status === 0 ? "اتصال به سرور برقرار نشد. لطفاً دوباره تلاش کنید." : `خطایی رخ داد (${e.status}). لطفاً دوباره تلاش کنید.`;
  const f = x => Array.isArray(x) ? x.map(f).join(" ") : x && typeof x === "object" ? Object.entries(x).map(([k, v]) => (labels[k] || k) + ": " + f(v)).join(" | ") : String(x);
  return d.message || (d.detail ? f(d.detail) : f(d));
}
const call = async (fn, labels) => { try { return await fn(); } catch (e) { throw new Error(e instanceof ApiError ? errText(e, labels) : e.message); } };
function modal(title, body, onOk, okText = "ذخیره") {
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<form class="sheet"><h3>${title}</h3><div class="grid">${body}</div><p class="err" hidden></p><div class="row"><button class="btn">${okText}</button><button type="button" class="btn ghost" data-x>انصراف</button></div></form>`;
  const close = () => { m.classList.add("out"); setTimeout(() => m.remove(), 200); };
  m.onclick = e => { if (e.target === m || e.target.dataset.x !== undefined) close(); };
  m.firstChild.onsubmit = async e => {
    e.preventDefault(); const b = $(".btn", m); b.disabled = true;
    try { await onOk(e.target); close(); } catch (x) { const p = $(".err", m); p.textContent = x.message; p.hidden = false; b.disabled = false; }
  };
  document.body.append(m); $("input,select,textarea", m)?.focus();
}

const cache = {};
const choices = async o => cache[o.e] ??= (await api(o.e)).results.map(r => [r.id, (typeof o.l === "function" ? o.l : x => x[o.l])(r)]);
async function fieldHTML([k, l, t, o = {}], v) {
  if (o.admin && !isA()) return "";
  if (t === "c") return `<label class="chk"><input type="checkbox" name="${k}" ${v ? "checked" : ""}> ${l}</label>`;
  let i;
  if (t === "s") i = `<select name="${k}">${o.opts.map(([a, b]) => `<option value="${a}" ${a == v ? "selected" : ""}>${b}</option>`).join("")}</select>`;
  else if (t === "f") i = `<select name="${k}"><option value="">—</option>${(await choices(o)).map(([a, b]) => `<option value="${a}" ${a == v ? "selected" : ""}>${esc(b)}</option>`).join("")}</select>`;
  else if (t === "a") i = `<textarea name="${k}" rows="3">${esc(v)}</textarea>`;
  else i = `<input name="${k}" type="${{ n: "number", tm: "time", p: "password", col: "color" }[t] || "text"}" value="${esc(v)}" step="any" ${t === "d" ? 'dir="ltr" placeholder="1405-08-10"' : t === "p" || o.ltr ? 'dir="ltr"' : ""}>`;
  return `<div class="fld"><label>${l}</label>${i}</div>`;
}
function collect(form, fields) {   // form -> JSON body.
  const out = {};
  for (const [k, , t, o = {}] of fields) {
    const el = form.elements[k]; if (!el || (o.admin && !isA())) continue;
    if (t === "c") out[k] = el.checked; else if (el.value !== "") out[k] = t === "n" || t === "f" ? Number(el.value) : el.value; else if (o.req) out[k] = "";
  }
  return out;
}

// resources: one entry = one backend endpoint = one full page
const DEP = { e: `${ORG}/departments/`, l: "name" }, SHF = { e: `${ORG}/shift-types/`, l: "name" }, EMP = { e: "staff/employees/", l: "full_name" };
const LT = [["annual", "استحقاقی"], ["sick", "استعلاجی"], ["unpaid", "بدون حقوق"], ["maternity", "زایمان"], ["other", "سایر"]];
const RES = {
  departments: { t: "بخش‌ها", e: `${ORG}/departments/`, del: 1, cols: [["name", "نام"], ["code", "کد"], ["is_active", "فعال"]], f: [["name", "نام", "t"], ["code", "کد", "t", { ltr: 1 }], ["description", "توضیحات", "a"], ["is_active", "فعال", "c", { d: true }]] },
  skills: { t: "مهارت‌ها", e: `${ORG}/skills/`, del: 1, cols: [["name", "نام"], ["code", "کد"]], f: [["name", "نام", "t"], ["code", "کد", "t", { ltr: 1 }], ["description", "توضیحات", "a"]] },
  "shift-types": { t: "انواع شیفت", e: `${ORG}/shift-types/`, del: 1, cols: [["name", "نام"], ["start_time", "شروع"], ["duration_hours", "مدت"], ["min_rest_hours_after", "استراحت"], ["is_night", "شب"]], f: [["name", "نام", "t"], ["code", "کد", "t", { ltr: 1 }], ["start_time", "ساعت شروع", "tm"], ["duration_hours", "مدت (ساعت)", "n", { d: 12 }], ["min_rest_hours_after", "حداقل استراحت بعد (ساعت)", "n", { d: 24 }], ["is_night", "شیفت شب", "c"], ["color", "رنگ", "col", { d: "#5100b5" }], ["is_active", "فعال", "c", { d: true }]] },
  holidays: { t: "تعطیلات", e: `${ORG}/holidays/`, del: 1, cols: [["date", "تاریخ"], ["title", "عنوان"], ["is_official", "رسمی"]], f: [["date", "تاریخ", "d"], ["title", "عنوان", "t"], ["is_official", "رسمی", "c", { d: true }]] },
  employees: { t: "کارکنان", e: "staff/employees/", del: 1, delT: "غیرفعال", cols: [["personnel_code", "کد"], ["full_name", "نام"], ["home_department_name", "بخش"], ["experience_years", "سابقه"], ["is_active", "فعال"]],
    f: [["personnel_code", "کد پرسنلی", "t", { ltr: 1 }], ["username", "نام کاربری", "t", { ltr: 1, once: 1 }], ["password", "رمز عبور (موقت)", "p"], ["first_name", "نام", "t", { v: r => r.user.first_name }], ["last_name", "نام خانوادگی", "t", { v: r => r.user.last_name }], ["home_department", "بخش اصلی", "f", DEP], ["experience_years", "سابقه (سال)", "n"], ["employment_type", "نوع استخدام", "s", { opts: [["full_time", "تمام‌وقت"], ["part_time", "نیمه‌وقت"], ["contract", "قراردادی"]] }], ["hire_date", "تاریخ استخدام", "d"], ["can_work_nights", "می‌تواند شب کار کند", "c", { d: true }], ["is_active", "فعال", "c", { d: true }]] },
  "demand-rules": { t: "نیازمندی‌ها", e: "scheduling/demand-rules/", del: 1, cols: [["department_name", "بخش"], ["shift_type_name", "شیفت"], ["applies_to", "روزها"], ["min_employees", "نیرو"], ["min_experienced", "باتجربه"], ["is_active", "فعال"]],
    f: [["department", "بخش", "f", DEP], ["shift_type", "شیفت", "f", SHF], ["applies_to", "اعمال برای", "s", { opts: [["all", "همه‌ی روزها"], ["workdays", "روزهای کاری"], ["off_days", "تعطیل‌ها"]] }], ["min_employees", "حداقل نیرو", "n", { d: 1 }], ["min_experienced", "حداقل باتجربه", "n", { d: 0 }], ["required_skill", "مهارت لازم", "f", { e: `${ORG}/skills/`, l: "name" }], ["required_skill_count", "تعداد با مهارت", "n", { d: 0 }], ["is_active", "فعال", "c", { d: true }]] },
  schedules: { t: "برنامه‌ها", e: "scheduling/schedules/", del: 1, cols: [["name", "نام"], ["start_date", "از"], ["end_date", "تا"], ["status", "وضعیت"], ["solver_status", "حل‌کننده"], ["assignment_count", "شیفت"], ["shortage_count", "کمبود"]],
    f: [["name", "نام", "t"], ["start_date", "از تاریخ", "d"], ["end_date", "تا تاریخ", "d"], ["description", "توضیحات", "a"]], edit: r => r.status === "draft",
    a: [["تولید خودکار", "@solver/schedules/%/generate/", "", r => r.status === "draft", [["time_limit_seconds", "حداکثر زمان حل (ثانیه)", "n", { d: 30 }], ["fairness", "رعایت عدالت", "c", { d: true }]]],
      ["انتشار", "publish", "ok", r => r.status === "draft"], ["کپی سناریو", "duplicate", "ghost", () => true, [["name", "نام نسخه‌ی جدید", "t"]]], ["بایگانی", "archive", "ghost", r => r.status !== "archived"],
      ["شیفت‌ها", "#/assignments?schedule=%", "ghost"], ["کمبودها", "#/shortages?schedule=%", "ghost"]] },
  assignments: { t: "شیفت‌ها", e: "scheduling/assignments/", del: 1, cols: [["date", "تاریخ"], ["employee_name", "کارمند"], ["department_name", "بخش"], ["shift_type_name", "شیفت"], ["source", "منبع"], ["is_locked", "قفل"]],
    f: [["schedule", "برنامه", "f", { e: "scheduling/schedules/", l: "name" }], ["employee", "کارمند", "f", EMP], ["department", "بخش", "f", DEP], ["shift_type", "شیفت", "f", SHF], ["date", "تاریخ", "d"], ["is_locked", "قفل", "c", { d: true }]] },
  "my-shifts": { t: "شیفت‌های من", e: "scheduling/assignments/my/", ro: 1, cols: [["date", "تاریخ"], ["shift_type_name", "شیفت"], ["department_name", "بخش"]] },
  shortages: { t: "کمبودها", e: "scheduling/shortages/", ro: 1, cols: [["date", "تاریخ"], ["department_name", "بخش"], ["shift_type_name", "شیفت"], ["kind", "نوع"], ["required", "لازم"], ["assigned", "تخصیص"], ["reason", "دلیل"]] },
  "leave-requests": { t: "مرخصی‌ها", e: "staff/leave-requests/", cols: [["employee_name", "کارمند"], ["leave_type", "نوع"], ["start_date", "از"], ["end_date", "تا"], ["days", "روز"], ["status", "وضعیت"]], edit: r => r.status === "pending",
    f: [["employee", "کارمند", "f", { ...EMP, admin: 1 }], ["leave_type", "نوع", "s", { opts: LT }], ["start_date", "از تاریخ", "d"], ["end_date", "تا تاریخ", "d"], ["reason", "توضیحات", "a"]],
    a: [["تأیید", "approve", "ok", r => isA() && r.status === "pending", [["review_note", "یادداشت (اختیاری)", "a"]]], ["رد", "reject", "bd", r => isA() && r.status === "pending", [["review_note", "دلیل رد", "a"]]], ["لغو", "cancel", "ghost", r => ["pending", "approved"].includes(r.status)]] },
  requests: { t: "درخواست‌ها", e: "requests/", empOnly: 1, noEdit: 1, cols: [["request_type", "نوع"], ["requester_name", "درخواست‌دهنده"], ["assignment_date", "تاریخ شیفت"], ["assignment_shift", "شیفت"], ["target_employee_name", "همکار"], ["status", "وضعیت"]],
    f: [["request_type", "نوع درخواست", "s", { opts: [["objection", "اعتراض"], ["change", "تغییر شیفت"], ["swap", "جابه‌جایی / واگذاری"]] }], ["assignment", "شیفت من", "f", { e: "scheduling/assignments/my/", l: r => `${r.date} · ${r.shift_type_name} · ${r.department_name}` }], ["requested_date", "تاریخ پیشنهادی (برای تغییر)", "d"], ["target_employee", "شناسه‌ی همکار (برای جابه‌جایی)", "n"], ["target_assignment", "شناسه‌ی شیفت همکار (اختیاری)", "n"], ["reason", "دلیل", "a", { req: 1 }]],
    a: [["پذیرفتن", "accept", "ok", r => r.status === "pending_peer" && r.target_employee === me.employee_id], ["نپذیرفتن", "decline", "bd", r => r.status === "pending_peer" && r.target_employee === me.employee_id, [["note", "یادداشت", "a"]]],
      ["تأیید", "approve", "ok", r => isA() && r.status === "pending_admin", [["note", "یادداشت (اختیاری)", "a"]]], ["رد", "reject", "bd", r => isA() && r.status === "pending_admin", [["note", "دلیل رد", "a"]]],
      ["لغو", "cancel", "ghost", r => r.requester === me.employee_id && ["pending_peer", "pending_admin"].includes(r.status)]] },
  users: { t: "کاربران", e: "accounts/users/", cols: [["username", "نام کاربری"], ["first_name", "نام"], ["last_name", "نام خانوادگی"], ["role", "نقش"], ["is_active", "فعال"]],
    f: [["username", "نام کاربری", "t", { ltr: 1 }], ["password", "رمز عبور", "p", { once: 1 }], ["first_name", "نام", "t"], ["last_name", "نام خانوادگی", "t"], ["email", "ایمیل", "t", { ltr: 1 }], ["role", "نقش", "s", { opts: [["employee", "کارمند"], ["admin", "مدیر"]] }], ["is_active", "فعال", "c", { d: true }]],
    a: [["بازنشانی رمز", "set-password", "ghost", () => true, [["new_password", "رمز جدید", "p"]]]] },
  audit: { t: "گزارش تغییرات", e: "audit/logs/", ro: 1, cols: [["created_at", "زمان"], ["actor_name", "کاربر"], ["action", "عملیات"], ["summary", "شرح"]] },
};

// generic list page: search, pagination, create, edit, delete, row actions
async function listView(key, q) {
  const R = RES[key], canNew = R.f && !R.ro && !(R.empOnly && isA());
  set(`<div class="bar"><input class="search" placeholder="🔍 جستجو…" value="${esc(q.search || "")}"><span class="sp"></span>${canNew ? '<button class="btn" id="new">＋ جدید</button>' : ""}</div><div class="card tw" id="box">${skel(5)}</div><nav class="pager" id="pg"></nav>`);
  let rows = [];
  const btns = r => [
    R.f && !R.ro && !R.noEdit && (!R.edit || R.edit(r)) && '<button class="btn sm ghost" data-a="edit">ویرایش</button>',
    R.del && isA() && `<button class="btn sm bd" data-a="del">${R.delT || "حذف"}</button>`,
    ...(R.a || []).map(([l, p, c, cond], i) => (!cond || cond(r)) && (p[0] === "#" ? `<a class="btn sm ghost" href="${p.replace("%", r.id)}">${l}</a>` : `<button class="btn sm ${c}" data-a="${i}">${l}</button>`)),
  ].filter(Boolean).join("");
  const load = async () => {
    const box = $("#box"); box.innerHTML = skel(5);
    try {
      const d = await api(R.e + qs(q)); rows = d.results; const page = +(q.page || 1), last = Math.max(1, Math.ceil(d.count / 50));
      box.innerHTML = rows.length ? `<table><thead><tr>${R.cols.map(c => `<th>${c[1]}</th>`).join("")}<th></th></tr></thead><tbody>${rows.map(r => `<tr>${R.cols.map(([k, l]) => `<td data-l="${l}">${cell(r[k], k)}</td>`).join("")}<td class="acts">${btns(r)}</td></tr>`).join("")}</tbody></table>` : '<div class="empty">🫥 چیزی برای نمایش نیست</div>';
      $("#pg").innerHTML = last > 1 ? `<button class="btn sm ghost" ${page <= 1 ? "disabled" : ""} data-p="${page - 1}">قبلی</button><span>${page} / ${last}</span><button class="btn sm ghost" ${page >= last ? "disabled" : ""} data-p="${page + 1}">بعدی</button>` : "";
    } catch (e) { box.innerHTML = `<div class="empty">😕 ${errText(e)}</div>`; }
  };
  let tm; $(".search").oninput = e => { clearTimeout(tm); tm = setTimeout(() => { q.search = e.target.value; q.page = 1; load(); }, 350); };   // wait 350ms after typing stops
  $("#pg").onclick = e => { const p = e.target.dataset.p; if (p) { q.page = p; load(); } };
  if (canNew) $("#new").onclick = () => openForm(R, null, load);
  $("#box").onclick = e => {
    const b = e.target.closest("button[data-a]"); if (!b) return;
    const r = rows[b.closest("tr").rowIndex - 1], a = b.dataset.a;
    a === "edit" ? openForm(R, r, load) : a === "del" ? confirmDel(R, r, load) : runAction(R, R.a[a], r, load);
  };
  load();
}
async function openForm(R, row, reload) {
  const edit = !!row, fs = R.f.filter(f => !(edit && f[3]?.once)), labels = Object.fromEntries(R.f.map(f => [f[0], f[1]]));
  const body = (await Promise.all(fs.map(f => fieldHTML(f, edit ? (f[3]?.v ? f[3].v(row) : row[f[0]]) : f[3]?.d)))).join("");
  modal(edit ? "ویرایش" : "ایجاد", body, form => call(() => api(edit ? R.e + row.id + "/" : R.e, { method: edit ? "PATCH" : "POST", body: collect(form, fs) }), labels)
    .then(() => { for (const k in cache) delete cache[k]; toast("ذخیره شد ✓", "ok"); reload(); }));
}
function confirmDel(R, r, reload) {
  modal(R.delT || "حذف", "<p>مطمئن هستید؟</p>", () => call(() => api(R.e + r.id + "/", { method: "DELETE" })).then(() => { toast("انجام شد ✓", "ok"); reload(); }), "بله");
}
async function runAction(R, [l, p, , , ask], r, reload) {
  const url = p[0] === "@" ? p.slice(1).replace("%", r.id) : `${R.e}${r.id}/${p}/`;
  const go = async body => { const d = await api(url, { method: "POST", body }); toast(d?.message || "انجام شد ✓", "ok"); reload(); };
  if (!ask) return go({}).catch(e => toast(errText(e), "bd"));
  modal(l, (await Promise.all(ask.map(f => fieldHTML(f, f[3]?.d)))).join(""), form => call(() => go(collect(form, ask))));
}

//special pages
async function dash() {
  set(skel(4));
  const hi = `<h2 class="hi">سلام ${esc(me.first_name || me.username)} 👋</h2>`, tile = ([t, n, h]) => `<a class="stat" href="${h}"><b>${n}</b><span>${t}</span></a>`;
  if (isA()) {
    const c = async p => { try { return (await api(p)).count; } catch { return "⚠️"; } };
    const [s, l, r, sh] = await Promise.all([c("scheduling/schedules/?status=draft"), c("staff/leave-requests/?status=pending"), c("requests/?status=pending_admin"), c("scheduling/shortages/")]);
    set(hi + `<div class="stats">${[["برنامه‌ی پیش‌نویس", s, "#/schedules"], ["مرخصی در انتظار", l, "#/leave-requests"], ["درخواست در انتظار", r, "#/requests"], ["کمبودها", sh, "#/shortages"]].map(tile).join("")}</div>`);
  } else {
    const [m, u] = await Promise.all([api("scheduling/assignments/my/"), api("notifications/unread-count/")]);
    set(hi + `<div class="stats">${[["شیفت‌های من", m.count, "#/my-shifts"], ["اعلان خوانده‌نشده", u.unread, "#/notifications"]].map(tile).join("")}</div><div class="card"><h2>شیفت‌های پیش‌رو</h2>${m.results.slice(0, 5).map(a => `<div class="note"><b>${a.date}</b><span>${esc(a.shift_type_name)} · ${esc(a.department_name)}</span></div>`).join("") || '<div class="empty">فعلاً شیفتی ندارید 🌴</div>'}</div>`);
  }
}
async function notes() {
  const d = await api("notifications/");
  set(`<div class="bar"><span class="sp"></span><button class="btn ghost" id="all">همه خوانده شد</button></div><div class="card">${d.results.map(n => `<div class="note ${n.is_read ? "" : "new"}"><div><b>${esc(n.title)}</b><p>${esc(n.message)}</p><small>${when(n.created_at)}</small></div>${n.is_read ? "" : `<button class="btn sm ghost" data-id="${n.id}">خوانده شد</button>`}</div>`).join("") || '<div class="empty">🔕 اعلانی ندارید</div>'}</div>`);
  view.onclick = async e => { const id = e.target.dataset.id; if (id) await api(`notifications/${id}/mark-read/`, { method: "POST" }); else if (e.target.id !== "all") return; else await api("notifications/mark-all-read/", { method: "POST" }); notes(); bell(); };
}
const RULES = [["standard_monthly_hours", "ساعت استاندارد ماهانه", "n"], ["max_overtime_monthly_hours", "سقف اضافه‌کاری ماهانه", "n"], ["max_consecutive_shifts", "حداکثر شیفت پشت‌سرهم", "n"], ["max_night_shifts_monthly", "حداکثر شیفت شب در ماه", "n"], ["max_consecutive_night_shifts", "حداکثر شب پشت‌سرهم", "n"], ["experienced_min_years", "حداقل سابقه‌ی «باتجربه» (سال)", "n"]];
async function rules() {
  const d = await api(`${ORG}/work-rules/`);
  set(`<form class="card" id="rf"><h2>قوانین کاری سراسری</h2><div class="grid">${(await Promise.all(RULES.map(f => fieldHTML(f, d[f[0]])))).join("")}</div><p class="err" hidden></p><button class="btn">ذخیره</button></form>`);
  $("#rf").onsubmit = async e => { e.preventDefault(); try { await api(`${ORG}/work-rules/`, { method: "PATCH", body: collect(e.target, RULES) }); toast("ذخیره شد ✓", "ok"); } catch (x) { toast(errText(x), "bd"); } };
}
const pwForm = () => `<form class="card" id="pf"><h2>تغییر رمز عبور</h2><div class="fld"><label>رمز فعلی</label><input name="o" type="password" dir="ltr" autocomplete="current-password" required></div><div class="fld"><label>رمز جدید (حداقل ۱۰ کاراکتر)</label><input name="n" type="password" dir="ltr" autocomplete="new-password" required></div><p class="err" hidden></p><button class="btn wide">ذخیره</button></form>`;
function pwBind() {
  $("#pf").onsubmit = async e => { e.preventDefault(); const f = e.target; try { await api("accounts/me/change-password/", { method: "POST", body: { old_password: f.o.value, new_password: f.n.value } }); toast("رمز تغییر کرد ✓", "ok"); me = null; go("#/"); } catch (x) { const p = $(".err", f); p.textContent = errText(x, { old_password: "رمز فعلی", new_password: "رمز جدید" }); p.hidden = false; } };
}
function profile() { set(`<div class="card"><h2>${esc(me.first_name)} ${esc(me.last_name)}</h2><p class="mu">${esc(me.username)} · ${TR[me.role]}</p></div>` + pwForm()); pwBind(); }

// login
async function loginView() {
  shellOn = false;
  root.innerHTML = `<div class="login"><form class="card" id="lf"><div class="logo">📅</div><h2>NYX Shift</h2><p class="mu">برای ورود، اطلاعات حساب خود را وارد کنید</p><div class="fld"><label>نام کاربری</label><input name="u" dir="ltr" autocomplete="username" required></div><div class="fld"><label>رمز عبور</label><input name="p" type="password" dir="ltr" autocomplete="current-password" required></div><div class="fld"><label>کد امنیتی</label><div class="cap"><img id="ci" alt=""><button type="button" class="ib" id="cr">↻</button></div><input name="c" dir="ltr" inputmode="numeric" autocomplete="off"></div><p class="err" hidden></p><button class="btn wide">ورود</button></form></div>`;
  let key = "";
  const cap = async () => { try { const d = await api("accounts/captcha/", { anon: true }); key = d.key; $("#ci").src = d.image_url; $("[name=c]").value = ""; } catch { } };
  cap(); $("#cr").onclick = cap;
  $("#lf").onsubmit = async e => {
    e.preventDefault(); const f = e.target, p = $(".err", f);
    try {
      const d = await api("accounts/token/", { method: "POST", anon: true, body: { username: f.u.value, password: f.p.value, captcha_key: key, captcha_value: f.c.value } });
      auth.set({ access: d.access, refresh: d.refresh }); me = null;
      go(d.must_change_password ? "#/change-password" : "#/");
    } catch (x) { p.textContent = errText(x, { captcha_value: "کد امنیتی" }); p.hidden = false; cap(); } 
  };
}
function forcedPw() { shellOn = false; root.innerHTML = `<div class="login"><div>${pwForm().replace("<h2>تغییر رمز عبور</h2>", '<div class="logo">🔐</div><h2>رمز موقت است</h2><p class="mu">قبل از ادامه، رمز جدید انتخاب کنید.</p>')}</div></div>`; pwBind(); }

// app shell + router 
const NAV_E = [["", "🏠", "خانه"], ["my-shifts", "🗓", "شیفت‌های من"], ["leave-requests", "🌴", "مرخصی"], ["requests", "🔁", "درخواست‌ها"], ["notifications", "🔔", "اعلان‌ها"], ["profile", "👤", "پروفایل"]];
const NAV_A = [["", "🏠", "داشبورد"], ["schedules", "🗓", "برنامه‌ها"], ["assignments", "👥", "شیفت‌ها"], ["shortages", "⚠️", "کمبودها"], ["leave-requests", "🌴", "مرخصی‌ها"], ["requests", "🔁", "درخواست‌ها"], ["employees", "🧑‍⚕️", "کارکنان"], ["departments", "🏥", "بخش‌ها"], ["skills", "🎓", "مهارت‌ها"], ["shift-types", "⏰", "انواع شیفت"], ["holidays", "🎉", "تعطیلات"], ["demand-rules", "📋", "نیازمندی‌ها"], ["work-rules", "⚙️", "قوانین کاری"], ["users", "🔑", "کاربران"], ["audit", "📜", "گزارش تغییرات"], ["notifications", "🔔", "اعلان‌ها"], ["profile", "👤", "پروفایل"]];
function buildShell() {
  root.innerHTML = `<div class="app" id="shell"><aside class="side"><div class="brand">📅 NYX Shift</div>${(isA() ? NAV_A : NAV_E).map(([p, i, t]) => `<a href="#/${p}" data-p="${p}">${i} ${t}</a>`).join("")}</aside><div class="scrim"></div><div><header class="top"><button class="ib" id="menu">☰</button><h1 id="ttl"></h1><span class="sp"></span><a class="ib" href="#/notifications">🔔<b id="bell" hidden></b></a><button class="ib" id="theme">◐</button><button class="ib" id="out">خروج</button></header><main class="view" id="view"></main></div></div>`;
  shellOn = true; view = $("#view");
  const sh = $("#shell"); $("#menu").onclick = () => sh.classList.toggle("open"); $(".scrim").onclick = () => sh.classList.remove("open");
  $("#theme").onclick = () => { const d = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = d; localStorage.setItem("theme", d); };
  $("#out").onclick = () => { auth.set(null); me = null; location.hash = "#/login"; };
}
async function bell() { try { const u = (await api("notifications/unread-count/")).unread, b = $("#bell"); if (b) { b.hidden = !u; b.textContent = u; } } catch { } }
async function route() {
  const [path, qq = ""] = location.hash.slice(2).split("?"), q = Object.fromEntries(new URLSearchParams(qq));
  if (!auth.in) return path === "login" ? loginView() : void (location.hash = "#/login");
  if (path === "login") return void (location.hash = "#/");
  try { me ??= await api("accounts/me/"); } catch (e) { return auth.in ? fatal(e) : undefined; }
  if (me.must_change_password) return path === "change-password" ? forcedPw() : void (location.hash = "#/change-password");
  if (path === "change-password") return void (location.hash = "#/");
  if (!shellOn) buildShell();
  $("#shell").classList.remove("open");
  document.querySelectorAll(".side a").forEach(a => a.classList.toggle("on", a.dataset.p === path));
  $("#ttl").textContent = RES[path]?.t || (isA() ? NAV_A : NAV_E).find(n => n[0] === path)?.[2] || "";
  view.onclick = null; set(skel(5));
  try {
    const V = { "": dash, profile, notifications: notes, "work-rules": rules };
    if (V[path]) await V[path](); else if (RES[path]) await listView(path, q); else set('<div class="empty">🤷 این صفحه وجود ندارد</div>');
  } catch (e) { set(`<div class="card empty">😕 ${errText(e)}</div>`); }
  bell();
}
// navigation helper, failure screen, connection check
const go = h => location.hash === h ? route() : (location.hash = h);   // setting the same hash fires no event, so route() directly
function fatal(e) {   // explains what failed
  shellOn = false;
  root.innerHTML = `<div class="login"><div class="card"><div class="logo">😕</div><h2>مشکل در اتصال</h2><p class="mu">${esc(errText(e))}</p><div class="row"><button class="btn" id="rt">تلاش دوباره</button><button class="btn ghost" id="lo">خروج</button></div></div></div>`;
  $("#rt").onclick = () => route();
  $("#lo").onclick = () => { auth.set(null); me = null; go("#/login"); };
}
// any error nobody handled becomes a visible red message
addEventListener("unhandledrejection", e => { e.preventDefault(); toast(errText(e.reason), "bd"); });
document.documentElement.dataset.theme = localStorage.getItem("theme") || "dark";
addEventListener("hashchange", route); route();
