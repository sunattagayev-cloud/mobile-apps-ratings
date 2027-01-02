/* Mobil ilovalar reytingi — dashboard.
   Tashqi kutubxonasiz: GitHub Pages'da ham, kompyuterdagi fayldan ham ochiladi. */
"use strict";
(() => {
  const kunlar = new Map();   // sana → kun tafsiloti
  const waiting = new Map();  // sana → Promise hal qiluvchi
  let D = null;               // umumiy ma'lumot

  window.REYTING = {
    kun(date, data) { kunlar.set(date, data); waiting.get(date)?.(data); },
    umumiy(data) { D = data; start(); },
  };

  /* ───────── Yordamchilar ───────── */
  const $ = id => document.getElementById(id);
  const store = {
    get(k) { try { return localStorage.getItem("reyting." + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem("reyting." + k, v); } catch { /* saqlash imkoni yo'q */ } },
  };
  const TILLAR = Object.keys(MATN);
  const S = { til: TILLAR.includes(store.get("til")) ? store.get("til") : "uz", tab: "reyting", per: "kun", key: null, sek: null, q: "", sort: ["r", 1], picks: {}, metric: "f" };
  const t = () => MATN[S.til];
  const SVG = "http://www.w3.org/2000/svg";

  // Matnlar faqat textContent orqali qo'yiladi: ilova nomlari tashqi manbadan keladi
  function h(tag, attrs, ...kids) {
    const svg = tag.startsWith("svg:");
    const el = svg ? document.createElementNS(SVG, tag.slice(4)) : document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
      else if (!svg && k in el && k !== "list" && k !== "role") el[k === "class" ? "className" : k] = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    el.append(...kids.flat(9).filter(x => x != null && x !== false).map(x => x instanceof Node ? x : String(x)));
    return el;
  }
  const nf = (x, d = 0) => x == null ? "–" : new Intl.NumberFormat(t().locale, { minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
  const short = x => {
    if (x == null) return "–";
    const [k, m, b] = t().big, gap = S.til === "en" ? "" : " ";
    return x >= 1e9 ? nf(x / 1e9, 1) + gap + b : x >= 1e6 ? nf(x / 1e6, 1) + gap + m : x >= 1e4 ? nf(x / 1e3, 0) + gap + k : nf(x);
  };
  // Sana: 31.12.2026, inglizchada 31 Dec 2026
  const dm = (iso, year = true) => {
    if (!iso) return "–";
    const [y, m, d] = iso.split("-");
    return S.til === "en" ? `${+d} ${t().months[m - 1].slice(0, 3)}${year ? ` ${y}` : ""}` : `${d}.${m}${year ? `.${y}` : ""}`;
  };
  const utc = iso => new Date(iso + "T00:00:00Z");
  const iso = d => d.toISOString().slice(0, 10);
  const plus = (d, n) => { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
  const fam = g => g <= 3 ? "a" : g <= 6 ? "b" : g <= 9 ? "c" : "d";
  // Reyting milliy shkalada beriladi: (uz) AAA. Qatordan qatorga bo'linmasligi uchun bo'sh joy ajralmas
  const gradeName = g => `${AGENTLIK.shkala}\u00a0${D.shkala[g - 1].k}`;
  const gradeEl = g => h("span", { class: `grade g${fam(g)}`, title: D.shkala[g - 1][S.til] }, h("small", {}, AGENTLIK.shkala), `\u00a0${D.shkala[g - 1].k}`);
  const sectorApps = () => Object.keys(D.ilovalar).filter(n => D.ilovalar[n].s === S.sek);
  const safeUrl = u => /^https:\/\//.test(u || "") ? u : null;

  function icon(name) {
    const info = D.ilovalar[name], letters = (name.match(/[\p{L}\d]+/gu) || ["?"]).slice(0, 2).map(w => w[0]).join("");
    const fallback = () => h("span", { class: "icon", "aria-hidden": "true" }, letters);
    if (!safeUrl(info?.i)) return fallback();
    const img = h("img", { class: "icon", src: iconUrl(info.i), alt: "", loading: "lazy", width: 38, height: 38 });
    img.addEventListener("error", () => img.replaceWith(fallback()), { once: true });
    return img;
  }
  const iconUrl = u => /googleusercontent\.com/.test(u) && !/=/.test(u) ? u + "=w120" : u;

  /* ───────── Davrlar ───────── */
  const PER = {
    kun: { key: d => d, end: k => k, label: k => `${dm(k)}, ${t().days[utc(k).getUTCDay()]}`, tick: k => dm(k, false) },
    hafta: {
      key: d => plus(d, -((utc(d).getUTCDay() + 6) % 7)), end: k => plus(k, 6),
      label: k => `${dm(k, k.slice(0, 4) !== plus(k, 6).slice(0, 4))} – ${dm(plus(k, 6))}`, tick: k => dm(k, false),
    },
    oy: {
      key: d => d.slice(0, 7), end: k => { const [y, m] = k.split("-").map(Number); return iso(new Date(Date.UTC(y, m, 0))); },
      label: k => t().month(t().months[+k.slice(5) - 1], k.slice(0, 4)), tick: k => `${k.slice(5)}.${k.slice(0, 4)}`,
    },
    yil: { key: d => d.slice(0, 4), end: k => `${k}-12-31`, label: k => t().year(k), tick: k => k },
  };
  /** Davrlar ro'yxati: reyting har doim davr ichidagi OXIRGI yig'ilgan sanaga olinadi.
      Avval e'lon qilingan oylik natijalar ("nashr") faqat oylik va yillik reytingda ko'rinadi. */
  function periods(per = S.per) {
    const map = new Map(), names = sectorApps(), monthly = per === "oy" || per === "yil";
    D.sanalar.forEach((d, i) => { if ((monthly || D.manbalar[i] !== "nashr") && names.some(n => D.ballar[n][i] != null)) map.set(PER[per].key(d), d); });
    const last = D.sanalar.at(-1);
    return [...map].map(([key, asof]) => ({ key, asof, label: PER[per].label(key), tick: PER[per].tick(key), open: PER[per].end(key) > last }));
  }

  function loadDay(date) {
    if (!date) return Promise.resolve(null);
    if (kunlar.has(date)) return Promise.resolve(kunlar.get(date));
    return new Promise((ok, fail) => {
      waiting.set(date, ok);
      document.head.append(h("script", { src: `data/kun/${date}.js`, onerror: () => fail(new Error(date)) }));
    });
  }

  /* ───────── Holat va manzil ───────── */
  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    if (MATN.uz.tabs[p.get("bolim")]) S.tab = p.get("bolim");
    if (PER[p.get("davr")]) S.per = p.get("davr");
    if (D.sektorlar.some(s => s.id === p.get("sektor"))) S.sek = p.get("sektor");
    S.key = p.get("sana") || S.key;
  }
  function writeHash() {
    const p = new URLSearchParams({ bolim: S.tab, davr: S.per, sana: S.key || "", sektor: S.sek });
    history.replaceState(null, "", "#" + p);
  }

  function start() {
    S.sek = D.sektorlar[0]?.id;
    readHash();
    addEventListener("hashchange", () => { readHash(); render(); });
    $("drawer").addEventListener("click", e => { if (e.target === $("drawer")) $("drawer").close(); });
    render();
  }

  /* ───────── Karkas ───────── */
  const seg = (items, cur, pick, label) => h("div", { class: "seg", role: "group", "aria-label": label },
    items.map(([id, text]) => h("button", { type: "button", "aria-pressed": String(id === cur), onclick: () => pick(id) }, text)));

  let turn = 0;
  async function render() {
    const me = ++turn, x = t(), main = $("main");
    document.documentElement.lang = S.til;
    document.title = `${x.title} – ${AGENTLIK.nom}`;
    $("title").textContent = x.title;
    $("brand").href = AGENTLIK.sayt;
    drawTools();
    $("tabs").replaceChildren(...Object.entries(x.tabs).map(([id, text]) =>
      h("button", { type: "button", role: "tab", "aria-selected": String(S.tab === id), onclick: () => { S.tab = id; render(); } }, text)));
    $("tabs").setAttribute("role", "tablist");
    drawFooter();
    nextSlogan(true);
    if (!$("design").hidden) drawDesign();

    const list = D?.sanalar.length ? periods() : [];
    if (!list.length) {
      $("subtitle").textContent = ""; $("filters").replaceChildren();
      main.replaceChildren(h("div", { class: "panel empty" }, h("b", {}, x.emptyAll), x.emptyHint));
      return;
    }
    let i = list.findIndex(p => p.key === S.key);
    if (i < 0) i = list.length - 1;
    const cur = list[i], prev = list[i - 1] || null;
    S.key = cur.key;
    writeHash();
    $("subtitle").textContent = x.sub(dm(cur.asof), x.per[S.per], cur.open);
    drawFilters(list, i);
    $("filters").parentElement.hidden = S.tab === "metodika";
    if (S.tab === "metodika") { $("subtitle").textContent = ""; return main.replaceChildren(...viewMethod()); }

    main.classList.add("busy");
    let day, before;
    try {
      [day, before] = await Promise.all([loadDay(cur.asof), loadDay(prev?.asof)]);
    } catch {
      if (me === turn) main.replaceChildren(h("div", { class: "panel empty" }, h("b", {}, x.failDay), x.failHint));
      return main.classList.remove("busy");
    }
    if (me !== turn) return;
    main.classList.remove("busy");
    const view = { reyting: viewRating, dinamika: viewTrend, holat: viewHealth }[S.tab];
    main.replaceChildren(...view({ cur, prev, day, before, list, i }).filter(Boolean));
    const strip = main.querySelector(".ladder-scroll"); // kichik ekranda yuqori ballar tomoni ko'rinsin
    if (strip) strip.scrollLeft = strip.scrollWidth;
  }

  /* Oddiy chiziqli belgilar (24×24) */
  const GLYPH = {
    sun: "M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8",
    moon: "M20 14.2A8.2 8.2 0 0 1 9.8 4 8.2 8.2 0 1 0 20 14.2",
    sliders: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5",
    print: "M7 9V3.5h10V9M7 17H4V9h16v8h-3M7 14h10v6.5H7z",
    plane: "M21 4 3 11l6 2.2M21 4l-3.2 15.5L9 13.2M21 4 9 13.2V19l3.2-3.4",
    globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3.3 9.5h17.4M3.3 14.5h17.4M12 3c-5 5.6-5 12.4 0 18 5-5.6 5-12.4 0-18",
  };
  const glyph = id => h("svg:svg", { viewBox: "0 0 24 24", class: "glyph", "aria-hidden": "true" }, h("svg:path", { d: GLYPH[id] }));

  function drawTools() {
    const x = t(), dark = isDark();
    $("tools").replaceChildren(
      D?.sanalar.length ? h("button", { type: "button", class: "main", onclick: exportExcel }, x.excel) : "",
      h("button", { type: "button", class: "square", title: x.print, "aria-label": x.print, onclick: () => print() }, glyph("print")),
      h("button", { type: "button", title: x.design, "aria-label": x.design, "aria-expanded": String(!$("design").hidden), onclick: toggleDesign }, glyph("sliders"), h("span", {}, x.design)),
      h("div", { class: "switch", role: "group", "aria-label": x.mode },
        [["light", "sun", x.day], ["dark", "moon", x.night]].map(([mode, id, text]) =>
          h("button", { type: "button", title: text, "aria-pressed": String(dark === (mode === "dark")), onclick: () => setDesign({ mode }) }, glyph(id), h("span", {}, text)))),
      h("div", { class: "switch", role: "group", "aria-label": x.lang }, TILLAR.map(l =>
        h("button", { type: "button", lang: l, "aria-pressed": String(S.til === l), onclick: () => { S.til = l; store.set("til", l); render(); } }, l.toUpperCase()))),
    );
  }

  const links = () => [["telegram", "plane", "Telegram"], ["sayt", "globe", t().web]].map(([k, g, text]) =>
    h("a", { class: "link-btn", href: AGENTLIK[k], target: "_blank", rel: "noopener" }, glyph(g), text));

  function drawFooter() {
    const x = t(), year = Math.max(AGENTLIK.yil, +(D?.sanalar.at(-1) || "0").slice(0, 4));
    $("footer").replaceChildren(
      h("img", { class: "logo", src: "assets/logo.svg", alt: AGENTLIK.nom, width: 151, height: 50 }),
      h("div", { class: "foot-text" }, h("p", { class: "disclaimer" }, x.disclaimer), h("p", {}, `${x.foot}${D?.yangilangan ? ` ${x.hLast}: ${dm(D.yangilangan.slice(0, 10))}, ${D.yangilangan.slice(11)}.` : ""}`), h("p", { class: "copy" }, `© ${year} ${AGENTLIK.nom}`)),
      h("div", { class: "foot-links" }, links()));
  }

  /* ───────── Almashib turadigan sloganlar ───────── */
  let sloganAt = 0, sloganHold = false;
  function nextSlogan(keep) {
    const el = $("slogan"), list = SLOGANLAR[S.til] || [];
    el.hidden = Z.hide.includes("slogan") || !list.length;
    if (el.hidden) return;
    if (keep) { el.textContent = list[sloganAt % list.length]; return; }
    el.classList.add("out");
    setTimeout(() => { sloganAt++; el.textContent = (SLOGANLAR[S.til] || [])[sloganAt % list.length]; el.classList.remove("out"); }, 450);
  }
  $("slogan").addEventListener("pointerenter", () => { sloganHold = true; }); // o'qib olish uchun to'xtaydi
  $("slogan").addEventListener("pointerleave", () => { sloganHold = false; });
  setInterval(() => { if (!sloganHold && !document.hidden) nextSlogan(); }, 5000);

  /* ───────── Dizayn sozlamalari ───────── */
  const RANGLAR = ["#1d71b8", "#0b8a94", "#1f8a4c", "#6a4cc4", "#a8324a", "#c25a12", "#4a5563"];
  const ASL = { mode: "auto", color: RANGLAR[0], head: "color", font: 0, size: 100, dense: false, round: 4, hide: [] };
  const SHRIFTLAR = [null, ['system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'], ['Georgia,"Times New Roman",serif', 'Georgia,"Times New Roman",serif']];
  let Z = { ...ASL };
  try { Z = { ...ASL, ...JSON.parse(store.get("dizayn") || "{}") }; } catch { /* buzilgan yozuv — asl holat */ }
  if (!Array.isArray(Z.hide) || !/^#[0-9a-f]{6}$/i.test(Z.color)) Z = { ...ASL };

  const isDark = () => Z.mode === "dark" || (Z.mode === "auto" && matchMedia("(prefers-color-scheme:dark)").matches);
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, k) => "#" + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * k).toString(16).padStart(2, "0")).join("");
  const lum = c => { const [r, g, b] = rgb(c).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  /** Tanlangan rang qanday bo'lishidan qat'i nazar, yozuv o'qiladigan darajagacha to'qlashtiriladi yoki ochartiriladi. */
  const readable = (c, bg, need, to) => { let k = 0; while (contrast(mix(c, to, k), bg) < need && k < 1) k += .02; return mix(c, to, Math.min(k, 1)); };

  function applyDesign() {
    const r = document.documentElement, band = readable(Z.color, "#ffffff", 8.2, "#04101f");
    if (Z.mode === "auto") delete r.dataset.theme; else r.dataset.theme = Z.mode;
    r.dataset.head = Z.head;
    r.dataset.dense = String(Z.dense);
    const vars = {
      "--accent-l": readable(Z.color, "#ffffff", 4.6, "#000000"), "--accent-d": readable(Z.color, "#16202c", 6, "#ffffff"),
      "--band-l": band, "--band-d": mix(band, "#08111d", .45), "--r": `${Z.round}px`, "--zoom": Z.size / 100,
      "--cond": SHRIFTLAR[Z.font]?.[0], "--body": SHRIFTLAR[Z.font]?.[1],
    };
    for (const [k, v] of Object.entries(vars)) v == null ? r.style.removeProperty(k) : r.style.setProperty(k, v);
  }
  function setDesign(change, full) {
    Z = { ...Z, ...change };
    store.set("dizayn", JSON.stringify(Z));
    applyDesign();
    if (full) render(); else { drawTools(); if (!$("design").hidden) drawDesign(); fitFilters(); }
  }
  function toggleDesign() {
    const box = $("design");
    box.hidden = !box.hidden;
    if (!box.hidden) { drawDesign(); box.querySelector("button")?.focus(); }
    drawTools();
  }
  function drawDesign() {
    const x = t(), d = x.dz, box = $("design"), focus = document.activeElement?.dataset?.k;
    const block = (title, ...kids) => h("section", {}, h("h3", {}, title), kids);
    const range = (k, min, max, step, unit) => h("label", { class: "range" }, h("input", { type: "range", min, max, step, value: Z[k], "data-k": k, "aria-label": k === "size" ? d.size : d.round, oninput: e => setDesign({ [k]: +e.target.value }) }), h("output", {}, Z[k] + unit));
    box.setAttribute("aria-label", x.design);
    box.replaceChildren(
      h("div", { class: "design-head" }, h("h2", {}, x.design), h("button", { type: "button", onclick: toggleDesign }, x.close)),
      block(d.mode, seg([["light", x.day], ["dark", x.night], ["auto", d.auto]], Z.mode, mode => setDesign({ mode }), d.mode)),
      block(d.color, h("div", { class: "swatches" }, RANGLAR.map((c, i) => h("button", { type: "button", title: d.colors[i], "aria-label": d.colors[i], "aria-pressed": String(c === Z.color), style: { background: c }, onclick: () => setDesign({ color: c }) }))),
        h("label", { class: "custom" }, h("input", { type: "color", value: Z.color, "data-k": "color", oninput: e => setDesign({ color: e.target.value }) }), d.custom)),
      block(d.head, seg([["color", d.headColor], ["light", d.headLight]], Z.head, head => setDesign({ head }), d.head)),
      block(d.font, seg(d.fonts.map((f, i) => [i, f]), Z.font, font => setDesign({ font }), d.font)),
      block(d.size, range("size", 85, 125, 5, "%")),
      block(d.dens, seg([[false, d.airy], [true, d.dense]], Z.dense, dense => setDesign({ dense }), d.dens)),
      block(d.round, range("round", 0, 20, 2, " px")),
      block(d.parts, Object.entries(d.partNames).map(([id, text]) => h("label", { class: "check" }, h("input", { type: "checkbox", checked: !Z.hide.includes(id), onchange: e => setDesign({ hide: e.target.checked ? Z.hide.filter(v => v !== id) : [...Z.hide, id] }, true) }), text))),
      h("button", { type: "button", class: "reset", onclick: () => setDesign({ ...ASL, hide: [] }, true) }, d.reset), h("p", { class: "muted" }, d.note));
    if (focus) box.querySelector(`[data-k="${focus}"]`)?.focus(); // surgich qayta chizilganda qo'ldan chiqib ketmasin
  }
  applyDesign();
  matchMedia("(prefers-color-scheme:dark)").addEventListener("change", drawTools);
  addEventListener("keydown", e => { if (e.key === "Escape" && !$("design").hidden) toggleDesign(); });

  /* ───────── Filtrlar: har doim bitta qatorda ───────── */
  /** Joy yetsa tugmalar, yetmasa ochiladigan ro'yxat ko'rinishida chiqadi. */
  const choice = (cls, items, cur, pick, label) => h("div", { class: `choice ${cls}` }, seg(items, cur, pick, label),
    h("select", { "aria-label": label, onchange: e => pick(e.target.value) }, items.map(([id, text]) => h("option", { value: id, selected: id === cur }, text))));

  function drawFilters(list, i) {
    const x = t(), box = $("filters");
    if (document.activeElement?.classList.contains("search") && box.contains(document.activeElement)) return; // qidiruvda kursor yo'qolmasligi uchun
    const go = k => { S.key = k; render(); };
    box.replaceChildren(
      choice("c-per", Object.entries(x.per), S.per, id => { const asof = list[i].asof; S.per = id; S.key = PER[id].key(asof); render(); }, x.period),
      h("div", { class: "stepper" },
        h("button", { type: "button", "aria-label": x.prev, title: x.prev, disabled: i === 0, onclick: () => go(list[i - 1].key) }, "‹"),
        h("select", { "aria-label": x.period, onchange: e => go(e.target.value) },
          [...list].reverse().map(p => h("option", { value: p.key, selected: p.key === list[i].key }, p.label + (p.open ? ` (${x.open})` : "")))),
        h("button", { type: "button", "aria-label": x.next, title: x.next, disabled: i === list.length - 1, onclick: () => go(list[i + 1].key) }, "›")),
      choice("c-sek", D.sektorlar.map(s => [s.id, s[S.til]]), S.sek, id => { S.sek = id; render(); }, x.sector),
      S.tab === "reyting" ? h("input", { class: "search", type: "search", value: S.q, placeholder: x.search, "aria-label": x.search, oninput: e => { S.q = e.target.value; render(); } }) : "",
    );
    fitFilters();
  }
  function fitFilters() {
    const box = $("filters");
    for (const level of [0, 1, 2, 3]) { // 3 — telefon: ikki ustunli to'r
      box.dataset.fit = level;
      if (box.scrollWidth <= box.clientWidth) break;
    }
  }
  new ResizeObserver(fitFilters).observe($("filters").parentElement);
  document.fonts?.ready.then(fitFilters);

  /* ───────── Reyting ───────── */
  const count = r => (r?.gp?.n || 0) + (r?.as?.n || 0);

  function rowsFor(day, before, prev) {
    const same = !!before && (before.manba === "yigish") === (day.manba === "yigish");
    return sectorApps().filter(n => day.ilovalar[n]).map(n => {
      const r = day.ilovalar[n], b = before?.ilovalar[n];
      return {
        n, d: r, r: r.r, g: r.g, f: r.f, gp: r.gp?.s, as: r.as?.s, u: r.u.s, cnt: count(r), inst: r.gp?.inst,
        mv: b ? b.r - r.r : null, isNew: !!prev && !b, df: b ? r.f - b.f : null,
        // Excel'dan yuklangan (yaxlitlangan) va jonli yig'ilgan sonlar farqi haqiqiy o'sish emas — ko'rsatilmaydi
        dcnt: b && same ? count(r) - count(b) : null, dinst: same && b?.gp?.inst != null && r.gp?.inst != null ? r.gp.inst - b.gp.inst : null,
      };
    }).sort((a, b) => a.r - b.r || a.n.localeCompare(b.n));
  }
  const match = row => {
    const q = S.q.trim().toLowerCase();
    return !q || (row.n + " " + (D.ilovalar[row.n].t || "")).toLowerCase().includes(q);
  };
  const move = row => row.mv == null ? (row.isNew ? h("span", { class: "muted" }, t().newIn) : "") :
    row.mv > 0 ? h("span", { class: "up" }, `▲ ${row.mv}`) : row.mv < 0 ? h("span", { class: "down" }, `▼ ${-row.mv}`) : h("span", { class: "muted" }, "=");
  const delta = v => v == null || v === 0 ? "" : h("span", { class: "sub muted num" }, `${v > 0 ? "+" : "−"}${short(Math.abs(v))}`);

  function viewRating({ cur, prev, day, before, list, i }) {
    const x = t(), rows = rowsFor(day, before, prev), shown = rows.filter(match);
    const missing = sectorApps().filter(n => day.yoq[n]);
    return [
      Z.hide.includes("shkala") ? null : h("section", { class: "panel ladder" }, h("h2", {}, x.ladder), h("p", { class: "lead" }, x.ladderLead), h("div", { class: "ladder-scroll" }, ladder(rows, cur)), Z.hide.includes("xulosa") ? null : facts(rows)),
      Z.hide.includes("shkala") && !Z.hide.includes("xulosa") ? h("section", { class: "panel only-facts" }, facts(rows)) : null,
      Z.hide.includes("bozor") ? null : market(day, rows, list.slice(Math.max(0, i - 11), i + 1)),
      shown.length ? h("div", { class: "table-wrap" }, rankTable(shown, cur)) : h("div", { class: "panel empty" }, h("b", {}, x.none), x.noneHint),
      missing.length ? h("details", { class: "unrated" }, h("summary", {}, x.unrated(missing.length)),
        h("ul", {}, missing.map(n => h("li", {}, `${n}: Google Play – ${x.st[day.yoq[n][0]] || day.yoq[n][0]}, App Store – ${x.st[day.yoq[n][1]] || day.yoq[n][1]}`)))) : null,
    ];
  }

  /* ───────── Bozor tahlili ───────── */
  const mean = xs => { const v = xs.filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const profile = r => [r.gp?.v, r.gp?.h, r.u.s, r.as?.h, r.as?.v];
  const sectorProfile = day => { const all = sectorApps().map(n => day.ilovalar[n]).filter(Boolean).map(profile); return [0, 1, 2, 3, 4].map(i => mean(all.map(p => p[i]))); };

  function market(day, rows, recent) {
    const x = t(), names = sectorApps(), at = p => D.sanalar.indexOf(p.asof);
    const averages = recent.map(p => mean(names.map(n => D.ballar[n][at(p)])));
    const bars = [["Google Play", mean(rows.map(r => r.gp))], ["App Store", mean(rows.map(r => r.as))], [x.cols.u, mean(rows.map(r => r.u))]];
    return h("div", { class: "market" },
      h("section", { class: "panel" }, h("h3", {}, x.mTrend), h("p", { class: "lead" }, x.mTrendLead(recent.length)),
        recent.length < 2 ? h("div", { class: "empty" }, h("b", {}, x.few), x.fewHint)
          : lineChart([{ name: x.sectorAvg, color: "--accent", values: averages }], recent, { height: 372, width: 560, digits: 2 })),
      h("section", { class: "panel" }, h("h3", {}, x.mRadar),
        radar([{ name: x.sectorAvg, color: "--accent", values: sectorProfile(day) }, rows[0] && { name: rows[0].n, color: "--s2", values: profile(rows[0].d) }].filter(Boolean)),
        h("div", { class: "avg-bars" }, bars.filter(b => b[1] != null).map(([name, v]) => [h("span", {}, name), h("div", { class: "track" }, h("i", { style: { width: v + "%" } })), h("b", { class: "num" }, nf(v, 1))]))),
      h("section", { class: "agency" }, h("img", { class: "logo", src: "assets/logo.svg", alt: AGENTLIK.nom, width: 181, height: 60 }), h("p", { class: "agency-note" }, x.disclaimer), h("p", {}, x.contact), h("div", { class: "agency-links" }, links())));
  }

  /** Besh o'qli diagramma: shakl qanchalik tashqariga cho'zilsa, ko'rsatkich shuncha yuqori. */
  function radar(series) {
    const W = 380, H = 262, cx = W / 2, cy = 136, R = 88, axes = t().axes;
    const low = Math.min(40, Math.floor(Math.min(...series.flatMap(s => s.values.filter(v => v != null))) / 10) * 10), k = v => Math.max(0, (v - low) / (100 - low)) * R;
    const pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    const ring = r => [0, 1, 2, 3, 4].map(i => pt(i, r).map(v => v.toFixed(1)).join(",")).join(" ");
    const svg = h("svg:svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": series.map(s => `${s.name}: ${axes.map((a, i) => `${a} ${nf(s.values[i], 1)}`).join(", ")}`).join("; ") });
    for (let v = 100; v > low; v -= 20) svg.append(h("svg:polygon", { points: ring(k(v)), class: "web" }));
    axes.forEach((name, i) => {
      const [x1, y1] = pt(i, R), [lx, ly] = pt(i, R + 13), cut = name.lastIndexOf(" "), anchor = Math.abs(lx - cx) < 8 ? "middle" : lx > cx ? "start" : "end";
      const lines = cut > 0 ? [name.slice(0, cut), name.slice(cut + 1)] : [name], top = i === 0 ? ly - 14 * (lines.length - 1) : ly + (lines.length > 1 ? -2 : 5);
      svg.append(h("svg:line", { x1: cx, y1: cy, x2: x1, y2: y1, class: "web" }), h("svg:text", { "text-anchor": anchor }, lines.map((l, n) => h("svg:tspan", { x: lx, y: top + n * 14 }, l))));
    });
    for (const s of [...series].reverse()) { // yo'q ko'rsatkich (masalan, App Store'da yo'q ilova) chizilmaydi
      const pts = s.values.map((v, i) => v == null ? null : pt(i, k(v))).filter(Boolean);
      svg.append(h("svg:polygon", { points: pts.map(p => p.map(v => v.toFixed(1)).join(",")).join(" "), fill: `var(${s.color})`, "fill-opacity": .13, stroke: `var(${s.color})`, "stroke-width": 2, "stroke-linejoin": "round" }),
        ...pts.map(p => h("svg:circle", { cx: p[0], cy: p[1], r: 4, class: "dot", fill: `var(${s.color})` })));
    }
    hover(svg, () => [...axes.map((a, i) => h("div", { class: "radar-row" }, h("span", { class: "muted" }, a), series.map(s => h("b", { style: { color: `var(${s.color})` } }, nf(s.values[i], 1)))))]);
    return h("div", { class: "chart radar" }, svg, h("ul", { class: "keys" }, series.map(s => h("li", {}, h("i", { style: { background: `var(${s.color})` } }), s.name))));
  }

  function facts(rows) {
    const x = t(), byMove = rows.filter(r => r.mv).sort((a, b) => b.mv - a.mv), known = rows.some(r => r.mv != null);
    const mover = (r, sign) => r && Math.sign(r.mv) === sign ? [r.n, h("small", {}, `${x.places(Math.abs(r.mv))}, ${r.df >= 0 ? "+" : "−"}${nf(Math.abs(r.df), 2)} ${x.points}`)] : h("small", {}, known ? x.noMove : x.noPrev);
    const avg = rows.reduce((s, r) => s + r.f, 0) / rows.length;
    return h("dl", { class: "facts" },
      h("div", {}, h("dt", {}, x.leader), h("dd", {}, rows[0]?.n || "–", rows[0] && h("small", {}, `${nf(rows[0].f, 2)} ${x.points}`))),
      h("div", {}, h("dt", {}, x.average), h("dd", {}, rows.length ? nf(avg, 2) : "–", h("small", {}, x.rated(rows.length)))),
      h("div", {}, h("dt", {}, x.riser), h("dd", {}, mover(byMove[0], 1))),
      h("div", {}, h("dt", {}, x.faller), h("dd", {}, mover(byMove.at(-1), -1))));
  }

  /** Reyting shkalasi: gorizontal o'q – ball, ustunlar – AAA…D pog'onalari, belgilar – ilovalar. */
  function ladder(rows, cur) {
    const W = 1270, pad = 14, corner = Math.min(8, 4 + Z.round / 2), size = rows.length > 24 ? 30 : 34, step = D.qadam;
    const floor = 100 - step * 9; // D pog'onasi shu yerdan pastda
    const min = Math.min(floor - 5, Math.floor(Math.min(...rows.map(r => r.f), 100) - 2));
    const X = v => pad + (v - min) / (100 - min) * (W - pad * 2);
    const lanes = [];
    const placed = [...rows].sort((a, b) => a.f - b.f).map(r => {
      const cx = Math.min(Math.max(X(r.f), pad + size / 2), W - pad - size / 2);
      let lane = lanes.findIndex(end => cx - end >= size + 3);
      if (lane < 0) lane = lanes.push(-1e9) - 1;
      lanes[lane] = cx;
      return { r, cx, lane };
    });
    const top = 12, base = top + Math.max(lanes.length, 2) * (size + 4) + 6, H = base + 50;
    const svg = h("svg:svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": t().ladder });
    D.shkala.forEach((g, i) => {
      const hi = 100 - step * i, lo = i === D.shkala.length - 1 ? min : hi - step;
      if (hi <= min) return;
      const x0 = X(Math.max(lo, min)), w = X(hi) - x0;
      svg.append(
        h("svg:rect", { x: x0 + 1, y: top - 6, width: w - 2, height: base - top + 6, fill: `var(--${fam(i + 1)}-bg)`, opacity: .55 }),
        h("svg:rect", { x: x0 + 1, y: base, width: w - 2, height: 5, fill: `var(--${fam(i + 1)})` }),
        h("svg:text", { x: x0 + w / 2, y: base + 25, "text-anchor": "middle", fill: `var(--${fam(i + 1)})`, style: "font:800 18px var(--cond)" }, h("svg:tspan", { style: "font-size:16.5px;font-weight:700" }, AGENTLIK.shkala), `\u00a0${g.k}`),
        h("svg:text", { x: X(hi), y: base + 42, "text-anchor": i ? "middle" : "end", fill: "var(--muted)", style: "font:500 13px var(--cond)" }, hi));
    });
    for (const { r, cx, lane } of placed) {
      const y = base - 6 - size - lane * (size + 4), x0 = cx - size / 2, info = D.ilovalar[r.n], id = "c" + Math.random().toString(36).slice(2);
      const g = h("svg:g", {
        class: "mark" + (match(r) ? "" : " dim"), tabindex: 0, role: "button", "aria-label": `${r.r}. ${r.n}: ${nf(r.f, 2)}, ${gradeName(r.g)}`,
        onclick: () => openDetail(r.n, cur), onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDetail(r.n, cur); } },
      },
        h("svg:rect", { x: x0, y, width: size, height: size, rx: corner, fill: "var(--soft)" }),
        h("svg:text", { x: cx, y: y + size / 2 + 5, "text-anchor": "middle", fill: "var(--muted)", style: "font:700 14px var(--cond)" }, r.n.slice(0, 2)),
        h("svg:clipPath", { id }, h("svg:rect", { x: x0, y, width: size, height: size, rx: corner })),
        safeUrl(info.i) ? h("svg:image", { href: iconUrl(info.i), x: x0, y, width: size, height: size, "clip-path": `url(#${id})`, preserveAspectRatio: "xMidYMid slice", onerror: e => e.target.remove() }) : null,
        h("svg:rect", { class: "ring", x: x0, y, width: size, height: size, rx: corner, fill: "none" }));
      hover(g, () => [h("b", {}, `${nf(r.f, 2)}  ${gradeName(r.g)}`), h("div", {}, `${r.r}. ${r.n}`), info.t ? h("div", { class: "muted" }, info.t) : ""]);
      svg.append(g);
    }
    return svg;
  }

  function rankTable(rows, cur) {
    const x = t(), [key, dir] = S.sort;
    const sorted = [...rows].sort((a, b) => {
      const p = a[key], q = b[key];
      if (p == null || q == null) return (p == null) - (q == null);
      return (typeof p === "string" ? p.localeCompare(q) : p - q) * dir || a.r - b.r;
    });
    const col = (id, cls = "") => h("th", { class: cls, scope: "col", "aria-sort": key === id ? (dir > 0 ? "ascending" : "descending") : null },
      h("button", { type: "button", onclick: () => { S.sort = key === id ? [id, -dir] : [id, id === "r" || id === "n" || id === "g" ? 1 : -1]; render(); } }, x.cols[id], key === id ? (dir > 0 ? " ▲" : " ▼") : ""));
    const scoreCell = (v, part, cls) => h("td", { class: "r cell-num " + cls }, nf(v, 1), part?.eski && h("span", { class: "sub stale" }, x.stale(dm(part.eski))));
    return h("table", { class: "rank-table" },
      h("thead", {}, h("tr", {}, col("r", "r"), col("mv"), col("n"), col("g"), col("f"), col("gp", "r hide-s"), col("as", "r hide-s"), col("u", "r hide-m"), col("cnt", "r hide-m"), col("inst", "r hide-m"))),
      h("tbody", {}, sorted.map(r => h("tr", { onclick: () => openDetail(r.n, cur) },
        h("td", { class: "place" }, r.r), h("td", { class: "move" }, move(r)),
        h("td", {}, h("div", { class: "org" }, icon(r.n), h("div", {}, h("button", { type: "button", onclick: e => { e.stopPropagation(); openDetail(r.n, cur); } }, r.n), h("small", {}, D.ilovalar[r.n].t || "")))),
        h("td", {}, gradeEl(r.g), h("span", { class: "sub muted hide-m", style: "margin-top:3px" }, D.shkala[r.g - 1][S.til])),
        h("td", { class: "final" }, h("b", {}, nf(r.f, 2)), r.df ? h("span", { class: `num ${r.df > 0 ? "up" : "down"}`, style: "margin-left:8px" }, Math.abs(r.df) >= .005 ? `${r.df > 0 ? "+" : "−"}${nf(Math.abs(r.df), 2)}` : "") : "", h("div", { class: "bar" }, h("i", { style: { width: r.f + "%", background: `var(--${fam(r.g)})` } }))),
        scoreCell(r.gp, r.d.gp, "hide-s"), scoreCell(r.as, r.d.as, "hide-s"), h("td", { class: "r cell-num hide-m" }, nf(r.u, 1)),
        h("td", { class: "r cell-num hide-m" }, nf(r.cnt), delta(r.dcnt)), h("td", { class: "r cell-num hide-m" }, short(r.inst), delta(r.dinst))))));
  }

  /* ───────── Tafsilot oynasi ───────── */
  async function openDetail(name, cur) {
    const day = await loadDay(cur.asof), r = day.ilovalar[name], x = t(), info = D.ilovalar[name], m = D.metodika;
    if (!r) return;
    hideTip();
    const total = Object.keys(day.ilovalar).filter(n => D.ilovalar[n]?.s === info.s).length;
    const sum = p => p ? p.c.reduce((a, b) => a + b, 0) : 0, ng = sum(r.gp), na = sum(r.as);
    const parts = [
      ["Google Play", r.gp ? r.gp.s * ng / (ng + na) * m.yakuniy_dokonlar : 0, r.gp && `${nf(r.gp.s, 2)} × ${nf(ng / (ng + na) * 100, 1)}% × ${nf(m.yakuniy_dokonlar, 1)}`, "--s1"],
      ["App Store", r.as ? r.as.s * na / (ng + na) * m.yakuniy_dokonlar : 0, r.as && `${nf(r.as.s, 2)} × ${nf(na / (ng + na) * 100, 1)}% × ${nf(m.yakuniy_dokonlar, 1)}`, "--s2"],
      [x.cols.u, r.u.s * m.yakuniy_faollik, `${nf(r.u.s, 2)} × ${nf(m.yakuniy_faollik, 1)}`, "--s3"],
    ];
    const storeBlock = (title, p, url) => h("section", {}, h("h3", {}, title),
      !p ? h("p", { class: "muted" }, x.notIn) : [
        p.eski && h("p", { class: "stale" }, x.stale(dm(p.eski))),
        h("div", { class: "stars" }, [5, 4, 3, 2, 1].map((s, i) => {
          const tot = p.c.reduce((a, b) => a + b, 0), pc = tot ? p.c[i] / tot * 100 : 0;
          return [h("span", { class: "num" }, `${s} ★`), h("div", { class: "track" }, h("i", { style: { width: pc + "%" } })), h("span", { class: "num r" }, nf(p.c[i])), h("span", { class: "num r muted" }, `${nf(pc, 1)}%`)];
        })),
        h("dl", { class: "pairs" }, pair(x.vert, nf(p.v, 2)), pair(x.horiz, nf(p.h, 2)), pair(x.avg, nf(p.avg, 2)), pair(x.ratings, nf(p.n)),
          "inst" in p && pair(x.installs, nf(p.inst)), p.upd && pair(x.updated, dm(p.upd)), p.ver && pair(x.version, p.ver))],
      safeUrl(url) && h("p", { style: "margin:10px 0 0" }, h("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, x.openStore)));
    const u = r.u, past = periods().map(p => ({ ...p, v: D.ballar[name][D.sanalar.indexOf(p.asof)] })).filter(p => p.v != null);
    const unit = (label, v) => v == null ? label : `${label} (${v})`;
    $("drawer").replaceChildren(
      h("div", { class: "d-head" }, icon(name), h("div", {}, h("h2", { id: "drawer-title" }, name), h("p", {}, info.t || "")), h("button", { type: "button", onclick: () => $("drawer").close() }, x.close)),
      h("div", { class: "d-body" },
        h("section", {},
          h("div", { class: "verdict" }, h("span", { class: "big" }, nf(r.f, 2)), gradeEl(r.g), h("div", {}, h("b", {}, D.shkala[r.g - 1][S.til]), h("div", { class: "muted" }, `${x.place(r.r, total)}, ${dm(cur.asof)}`))),
          h("h3", { style: "margin-top:20px" }, x.how),
          h("div", { class: "parts", "aria-hidden": "true" }, parts.filter(p => p[1]).map(p => h("i", { style: { width: p[1] + "%", background: `var(${p[3]})` } }))),
          h("ul", { class: "legend" }, parts.filter(p => p[1]).map(p => h("li", {}, h("i", { style: { background: `var(${p[3]})` } }), h("span", {}, p[0], h("span", { class: "muted num" }, `  ${p[2]}`)), h("b", { class: "num" }, nf(p[1], 2)))))),
        storeBlock("Google Play", r.gp, info.gp), storeBlock("App Store", r.as, info.as),
        h("section", {}, h("h3", {}, x.versus), radar([{ name, color: "--accent", values: profile(r) }, { name: x.sectorAvg, color: "--s2", values: S.sek === info.s ? sectorProfile(day) : [] }].filter(v => v.values.length))),
        h("section", {}, h("h3", {}, x.act), h("dl", { class: "pairs" }, pair(x.cols.u, nf(u.s, 2)),
          u.a != null && pair(unit(x.aAge, u.d && x.daysN(nf(u.d))), nf(u.a, 2)), u.i != null && pair(unit(x.aInst, u.ipd != null ? nf(u.ipd) : null), nf(u.i, 2)),
          u.n != null && pair(unit(x.aRate, u.rpd != null ? nf(u.rpd, 1) : null), nf(u.n, 2)), u.p != null && pair(x.aShare, nf(u.p, 2)))),
        past.length > 1 && h("section", {}, h("h3", {}, x.trend), lineChart([{ name, color: "--accent", values: past.map(p => p.v) }], past, { height: 210, width: 560, digits: 2 })),
      ));
    $("drawer").showModal();
    $("drawer").scrollTop = 0;
  }
  const pair = (k, v) => h("div", {}, h("dt", {}, k), h("dd", {}, v));

  /* ───────── Dinamika ───────── */
  const COLORS = ["--s1", "--s2", "--s3", "--s4", "--s5"];

  function ranksAt(i) {
    const names = sectorApps().filter(n => D.ballar[n][i] != null).sort((a, b) => D.ballar[b][i] - D.ballar[a][i]);
    return Object.fromEntries(names.map(n => [n, 1 + names.filter(o => D.ballar[o][i] > D.ballar[n][i]).length]));
  }

  function viewTrend({ day, list }) {
    const x = t(), all = rowsFor(day, null, null).map(r => r.n);
    // Rang ilovaga biriktiriladi: biri olib tashlansa, qolganlarining rangi o'zgarmaydi
    const slots = S.picks[S.sek] ??= COLORS.map((_, i) => all[i] ?? null);
    const picks = slots.map((n, i) => n && { n, color: COLORS[i] }).filter(Boolean);
    const idx = list.map(p => D.sanalar.indexOf(p.asof)), ranks = S.metric === "r" ? idx.map(ranksAt) : null;
    const series = picks.map(p => ({ name: p.n, color: p.color, values: idx.map((i, k) => ranks ? ranks[k][p.n] ?? null : D.ballar[p.n][i]) }));
    const free = slots.indexOf(null), digits = S.metric === "r" ? 0 : 2;
    return [
      h("section", { class: "panel" }, h("h2", {}, x.tabs.dinamika), h("p", { class: "lead" }, x.dynLead),
        h("div", { class: "picker" },
          seg([["f", x.mScore], ["r", x.mRank]], S.metric, id => { S.metric = id; render(); }, x.tabs.dinamika),
          picks.map(p => h("span", { class: "chip" }, h("i", { style: { background: `var(${p.color})` } }), p.n, h("button", { type: "button", "aria-label": `${x.remove}: ${p.n}`, onclick: () => { slots[slots.indexOf(p.n)] = null; render(); } }, "×"))),
          free >= 0 && h("select", { "aria-label": x.add, onchange: e => { slots[free] = e.target.value; render(); } }, h("option", { value: "", selected: true, disabled: true }, x.add),
            sectorApps().filter(n => !slots.includes(n)).sort((a, b) => a.localeCompare(b)).map(n => h("option", { value: n }, n)))),
        list.length < 2 ? h("div", { class: "empty" }, h("b", {}, x.few), x.fewHint) : series.length ? lineChart(series, list, { height: 430, width: 1230, digits, invert: S.metric === "r", names: true }) : null),
      series.length ? h("div", { class: "table-wrap" }, h("table", {},
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, x.period), series.map(s => h("th", { class: "r", scope: "col" }, s.name)))),
        h("tbody", {}, list.map((p, k) => h("tr", {}, h("td", {}, p.label + (p.open ? ` (${x.open})` : "")), series.map(s => h("td", { class: "r cell-num" }, nf(s.values[k], digits))))).reverse().slice(0, 60)))) : null,
    ];
  }

  /** points — davrlar ({label, tick}); series — [{name, color, values}] */
  function lineChart(series, points, { width: W, height: H, digits, invert, names }) {
    const nums = series.flatMap(s => s.values).filter(v => v != null);
    let lo = Math.min(...nums), hi = Math.max(...nums);
    if (digits) { const g = Math.max((hi - lo) * .12, .25); lo = Math.max(0, lo - g); hi = Math.min(100, hi + g); } else { lo = Math.max(1, lo - 1); hi += 1; }
    const L = 48, R = names ? 210 : 16, top = 14, B = 30, n = points.length;
    const X = i => L + (n < 2 ? .5 : i / (n - 1)) * (W - L - R), f = v => (v - lo) / (hi - lo || 1), Y = v => top + (invert ? f(v) : 1 - f(v)) * (H - top - B);
    const svg = h("svg:svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": series.map(s => s.name).join(", ") });
    for (const v of ticks(lo, hi, 7, !digits)) svg.append(h("svg:line", { class: "grid", x1: L, x2: W - R, y1: Y(v), y2: Y(v) }), h("svg:text", { x: L - 8, y: Y(v) + 4, "text-anchor": "end" }, nf(v, digits && hi - lo < 5 ? 1 : 0)));
    const every = Math.ceil(n / Math.max(2, Math.floor((W - L - R) / 64)));
    points.forEach((p, i) => { if ((n - 1 - i) % every === 0) svg.append(h("svg:text", { x: X(i), y: H - 8, "text-anchor": i === n - 1 && !names && n > 1 ? "end" : "middle" }, p.tick)); });
    const cross = h("svg:line", { class: "cross", y1: top, y2: H - B, visibility: "hidden" });
    svg.append(cross);
    const ends = [];
    for (const s of series) {
      let path = "", pen = false;
      s.values.forEach((v, i) => { if (v == null) { pen = false; return; } path += `${pen ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; });
      svg.append(h("svg:path", { class: "line", d: path, stroke: `var(${s.color})` }));
      if (n <= 40) s.values.forEach((v, i) => v != null && svg.append(h("svg:circle", { class: "dot", cx: X(i), cy: Y(v), r: 4.5, fill: `var(${s.color})` })));
      const last = s.values.findLastIndex(v => v != null);
      if (last >= 0) ends.push({ s, y: Y(s.values[last]) });
    }
    if (names) { // yozuvlar bir-birini yopmasligi uchun pastga suriladi
      ends.sort((a, b) => a.y - b.y);
      let y = -99;
      for (const e of ends) { y = Math.max(e.y, y + 19); svg.append(h("svg:line", { x1: W - R + 8, x2: W - R + 20, y1: y, y2: y, stroke: `var(${e.s.color})`, "stroke-width": 3 }), h("svg:text", { class: "name", x: W - R + 26, y: y + 5 }, e.s.name.length > 25 ? e.s.name.slice(0, 24) + "…" : e.s.name)); }
    }
    const at = e => { const b = svg.getBoundingClientRect(); return Math.min(n - 1, Math.max(0, Math.round(((e.clientX - b.left) / b.width * W - L) / (W - L - R) * (n - 1)))); };
    svg.addEventListener("pointermove", e => {
      const i = at(e);
      cross.setAttribute("x1", X(i)); cross.setAttribute("x2", X(i)); cross.setAttribute("visibility", "visible");
      showTip(e.clientX, e.clientY, [h("div", { class: "muted" }, points[i].label), ...[...series].sort((a, b) => ((b.values[i] ?? -1) - (a.values[i] ?? -1)) * (invert ? -1 : 1)).map(s => h("div", { class: "row" }, h("i", { style: { background: `var(${s.color})` } }), h("b", {}, nf(s.values[i], digits)), h("span", {}, s.name)))]);
    });
    svg.addEventListener("pointerleave", () => { cross.setAttribute("visibility", "hidden"); hideTip(); });
    return h("div", { class: "chart" }, svg);
  }
  function ticks(lo, hi, n, whole) {
    const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw || 1)), step = Math.max(whole ? 1 : 0, [1, 2, 5, 10].map(k => k * p).find(s => s >= raw));
    const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6));
    return out;
  }

  /* ───────── Ma'lumot holati ───────── */
  function viewHealth({ day }) {
    const x = t(), log = [...D.jurnal].reverse(), daily = D.sanalar.filter((_, i) => D.manbalar[i] !== "nashr"), archive = D.sanalar.filter((_, i) => D.manbalar[i] === "nashr");
    const stale = Object.entries(day.ilovalar).filter(([, r]) => r.gp?.eski || r.as?.eski);
    const warn = new Map(); // bitta ilovaning bir xil muammosi (ikki do'kon) bitta qatorda
    for (const w of D.ogohlantirishlar) { const k = w.n + "|" + w.k; (warn.get(k) || warn.set(k, { ...w, v: [] }).get(k)).v.push(w.v); }
    const month = d => PER.oy.label(d.slice(0, 7)), stamp = s => s ? `${dm(s.slice(0, 10))}, ${s.slice(11)}` : "–";
    return [
      h("div", { class: "two" },
        h("section", { class: "panel" }, h("h3", {}, x.hLast), h("p", { class: "flat" }, D.yangilangan ? stamp(D.yangilangan) : x.hNever)),
        h("section", { class: "panel" }, h("h3", {}, x.hDays), daily.length ? h("p", { class: "flat" }, x.hTotal(daily.length, dm(daily[0]))) : null, archive.length ? h("p", { class: "flat" }, x.hArchive(archive.length, month(archive[0]), month(archive.at(-1)))) : null)),
      h("section", { class: "panel" }, h("h3", {}, x.hWarn), warn.size ? h("ul", { class: "warn" }, [...warn.values()].map(w => h("li", {}, h("b", {}, w.n), `: ${x.warn[w.k](w.v.filter(Boolean).join(", "))}`))) : h("p", { class: "flat" }, x.hOk)),
      stale.length ? h("section", { class: "panel" }, h("h3", {}, x.hStale), h("p", { class: "lead" }, x.hStaleLead),
        h("ul", { class: "warn" }, stale.map(([n, r]) => h("li", {}, `${n}: ${[r.gp?.eski && `Google Play – ${dm(r.gp.eski)}`, r.as?.eski && `App Store – ${dm(r.as.eski)}`].filter(Boolean).join(", ")}`)))) : null,
      log.length ? h("section", {}, h("h3", {}, x.hLog), h("div", { class: "table-wrap" }, h("table", {},
        h("thead", {}, h("tr", {}, x.hCols.map(c => h("th", { scope: "col" }, c)))),
        h("tbody", {}, log.map(l => h("tr", {}, h("td", { class: "cell-num" }, dm(l.hisobot_kuni)), h("td", { class: "cell-num" }, stamp(l.tugadi)), h("td", { class: "cell-num" }, `${l.gp_ok}/${l.gp_jami}`), h("td", { class: "cell-num" }, `${l.as_ok}/${l.as_jami}`), h("td", {}, l.xatolar || "–"))))))) : null,
    ];
  }

  /* ───────── Metodika ───────── */
  function viewMethod() {
    const x = t(), m = D.metodika, stars = [5, 4, 3, 2, 1].map(n => [n, m[`yulduz_${n}`].ogirlik]), all = stars.reduce((a, [, w]) => a + w, 0);
    const steps = METODIKA_MATNI[S.til](m, v => nf(v * 100) + "%", stars.map(([n, w]) => `${n}★ – ${w}/${all}`).join(", "));
    return [h("div", { class: "two" },
      h("section", { class: "panel" }, h("h2", {}, x.tabs.metodika), h("ol", { class: "steps" }, steps.map(([a, b]) => h("li", {}, h("b", {}, a), h("div", {}, b))))),
      h("section", { class: "table-wrap" }, h("table", {}, h("thead", {}, h("tr", {}, [x.cols.g, x.score, x.meaning].map(c => h("th", { scope: "col" }, c)))),
        h("tbody", {}, D.shkala.map((g, i) => h("tr", {}, h("td", {}, gradeEl(i + 1)), h("td", { class: "cell-num" }, `${i === D.shkala.length - 1 ? 0 : 100 - D.qadam * (i + 1)}–${100 - D.qadam * i}`), h("td", {}, g[S.til])))))))];
  }

  /* ───────── Ko'rsatma oynasi ───────── */
  const tip = $("tip");
  function showTip(x, y, kids) {
    tip.replaceChildren(...kids.filter(Boolean)); tip.hidden = false;
    const b = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, x + 16 + b.width > innerWidth ? x - b.width - 14 : x + 16) + "px";
    tip.style.top = Math.max(8, Math.min(y + 14, innerHeight - b.height - 8)) + "px";
  }
  const hideTip = () => { tip.hidden = true; };
  function hover(el, kids) {
    el.addEventListener("pointermove", e => showTip(e.clientX, e.clientY, kids()));
    el.addEventListener("pointerleave", hideTip);
    el.addEventListener("focus", () => { const b = el.getBoundingClientRect(); showTip(b.right, b.top, kids()); });
    el.addEventListener("blur", hideTip);
  }

  /* ───────── Excel eksport (kutubxonasiz .xlsx) ───────── */
  async function exportExcel() {
    const x = t(), list = periods(), i = Math.max(0, list.findIndex(p => p.key === S.key)), cur = list[i], prev = list[i - 1];
    const [day, before] = await Promise.all([loadDay(cur.asof), loadDay(prev?.asof)]);
    const head = [x.cols.r, x.cols.mv, x.cols.n, x.app, x.cols.g, x.cols.f, "Google Play", "App Store", x.cols.u, x.cols.cnt, x.cols.inst,
      ...["Google Play", "App Store"].flatMap(s => [5, 4, 3, 2, 1].map(n => `${s} ${n}★`))];
    const sheet = sec => {
      const keep = S.sek; S.sek = sec.id;
      const rows = rowsFor(day, before, prev).map(r => [r.r, r.mv, r.n, D.ilovalar[r.n].t, `${AGENTLIK.shkala} ${D.shkala[r.g - 1].k}`, r.f, r.gp, r.as, r.u, r.cnt, r.inst, ...(r.d.gp?.c || Array(5).fill(null)), ...(r.d.as?.c || Array(5).fill(null))]);
      S.sek = keep;
      return { name: sec[S.til], rows: [[`${AGENTLIK.nom}. ${x.title}. ${sec[S.til]}`], [x.sub(dm(cur.asof), x.per[S.per], cur.open)], [`${x.disclaimer} © ${Math.max(AGENTLIK.yil, +cur.asof.slice(0, 4))} ${AGENTLIK.nom}`], head, ...rows] };
    };
    const url = URL.createObjectURL(xlsx(D.sektorlar.map(sheet).filter(s => s.rows.length > 4)));
    h("a", { href: url, download: `reyting_${S.per}_${cur.key}.xlsx` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function xlsx(sheets) {
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
    const ref = (c, r) => { let s = ""; for (c++; c; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s + (r + 1); };
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = "http://schemas.openxmlformats.org", W = [7, 7, 34, 34, 10, 13, 12, 12, 11, 14, 16];
    const ws = s => `${X}<worksheet xmlns="${NS}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${s.rows[3].map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${W[i] || 15}" customWidth="1"/>`).join("")}</cols><sheetData>${s.rows.map((r, y) => `<row r="${y + 1}">${r.map((v, c) => {
      if (v == null || v === "") return "";
      const st = y === 0 ? 1 : y === 3 ? 2 : y > 3 && c >= 5 && c <= 8 ? 3 : y > 3 && c >= 9 ? 4 : 0;
      return typeof v === "number" ? `<c r="${ref(c, y)}" s="${st}"><v>${v}</v></c>` : `<c r="${ref(c, y)}" s="${st}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`;
    }).join("")}</row>`).join("")}</sheetData><autoFilter ref="A4:${ref(s.rows[3].length - 1, Math.max(s.rows.length - 1, 3))}"/></worksheet>`;
    const files = {
      "[Content_Types].xml": `${X}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
      "_rels/.rels": `${X}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="r1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      "xl/workbook.xml": `${X}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="r${i + 1}"/>`).join("")}</sheets></workbook>`,
      "xl/_rels/workbook.xml.rels": `${X}<Relationships xmlns="${NS}/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="r${i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="s" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
      "xl/styles.xml": `${X}<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="15"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF123A78"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf fontId="1" applyFont="1"/><xf fontId="2" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="2" applyNumberFormat="1"/><xf numFmtId="3" applyNumberFormat="1"/></cellXfs></styleSheet>`,
      ...Object.fromEntries(sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, ws(s)])),
    };
    return zip(files);
  }

  function zip(files) {
    const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
    const crc = b => { let c = -1; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
    const le = (...p) => { const o = []; for (const [v, n] of p) for (let i = 0; i < n; i++) o.push(Math.floor(v / 256 ** i) & 255); return Uint8Array.from(o); };
    const enc = new TextEncoder(), body = [], dir = []; let at = 0, size = 0, n = 0;
    for (const [name, text] of Object.entries(files)) {
      const f = enc.encode(name), b = enc.encode(text), c = crc(b), common = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [c, 4], [b.length, 4], [b.length, 4], [f.length, 2], [0, 2]];
      const head = le([0x04034b50, 4], ...common), cd = le([0x02014b50, 4], [20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]);
      body.push(head, f, b); dir.push(cd, f); at += head.length + f.length + b.length; size += cd.length + f.length; n++;
    }
    return new Blob([...body, ...dir, le([0x06054b50, 4], [0, 2], [0, 2], [n, 2], [n, 2], [size, 4], [at, 4], [0, 2])], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  // data/umumiy.js topilmasa, bo'sh holat ko'rsatiladi
  addEventListener("DOMContentLoaded", () => { if (!D) render(); });
})();
