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

  /* ───────── Matnlar ───────── */
  const T = {
    uz: {
      title: "Mobil ilovalar reytingi", tabs: { reyting: "Reyting", dinamika: "Dinamika", holat: "Ma'lumot holati", metodika: "Metodika" },
      per: { kun: "Kunlik", hafta: "Haftalik", oy: "Oylik", yil: "Yillik" },
      sub: (d, p, open) => `${d} holatiga ${p.toLowerCase()} reyting${open ? ", davr hali yakunlanmagan" : ""}`,
      months: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"],
      days: ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"],
      month: (m, y) => `${y}-yil ${m}`, year: y => `${y}-yil`, open: "joriy",
      theme: "Mavzu", excel: "Excelga yuklash", print: "Chop etish", search: "Tashkilot yoki ilova", prev: "Oldingi davr", next: "Keyingi davr", period: "Davr", sector: "Sektor",
      ladder: "Shkala bo'yicha joylashuv", ladderLead: "Har bir belgi bitta ilova. Ustiga bosilsa, ball qanday shakllangani ochiladi.",
      leader: "Yetakchi", average: "O'rtacha ball", riser: "Eng ko'p ko'tarilgan", faller: "Eng ko'p tushgan", places: n => `${n} o'ringa`, points: "ball", rated: n => `${n} ta ilova baholandi`,
      noPrev: "Oldingi davr ma'lumoti yo'q", noMove: "O'zgarish yo'q",
      cols: { r: "O'rin", mv: "+/−", n: "Tashkilot", g: "Reyting", f: "Yakuniy ball", gp: "Google Play", as: "App Store", u: "Faollik", cnt: "Baholar soni", inst: "Yuklashlar" },
      unrated: n => `Reytingga kirmagan ilovalar: ${n} ta`, st: { topilmadi: "do'konda topilmadi", baho_yoq: "baho yo'q", xato: "yig'ilmadi", havola_yoq: "havola yo'q" },
      stale: d => `${d} holatiga`, newIn: "yangi", none: "Mos ilova topilmadi", noneHint: "Qidiruv matnini o'zgartiring yoki boshqa sektorni tanlang.",
      close: "Yopish", place: (r, n) => `${n} ta ilova ichida ${r}-o'rin`, how: "Ball qanday shakllandi", act: "Foydalanuvchilar faolligi", trend: "Yakuniy ball dinamikasi",
      vert: "Vertikal ball", horiz: "Gorizontal ball", avg: "O'rtacha baho", ratings: "Jami baholar", installs: "Yuklashlar", version: "Versiya", updated: "Yangilangan", openStore: "Do'konda ochish", notIn: "Bu do'konda baholangan ilova yo'q.",
      aAge: "Ilova yoshi", aInst: "Kunlik yuklashlar", aRate: "Kunlik baholar", aShare: "Baholar salmog'i", daysN: n => `${n} kun`, perDay: n => `kuniga ${n}`,
      dynLead: "Beshtagacha ilovani tanlab, ularning ballari yoki o'rinlarini davrlar bo'yicha solishtiring.", add: "Ilova qo'shish", remove: "Olib tashlash", mScore: "Yakuniy ball", mRank: "O'rin", few: "Dinamika uchun kamida ikki davr kerak", fewHint: "Har kungi yig'ishdan keyin chiziqlar o'zi to'lib boradi.", table: "Jadval ko'rinishi",
      hLast: "Oxirgi yig'ish", hNever: "Avtomatik yig'ish hali ishlamagan", hLog: "Yig'ish jurnali", hWarn: "E'tibor talab qiladi", hOk: "Muammo topilmadi.", hDays: "Saqlangan kunlar", hCols: ["Hisobot kuni", "Tugadi", "Google Play", "App Store", "Yig'ilmaganlar"], hStale: "Eskirgan ma'lumot bilan hisoblanganlar", hStaleLead: "Shu kuni yig'ilmagan, shuning uchun oxirgi muvaffaqiyatli qiymat ishlatilgan.", hTotal: (n, a, b) => `${n} kun: ${a} – ${b}`,
      foot: "Ma'lumot manbalari: Google Play va App Store ochiq sahifalari.", loading: "Yuklanmoqda", failDay: "Kun ma'lumoti ochilmadi", failHint: "Sahifani yangilang yoki python -m reyting build buyrug'ini ishga tushiring.",
      emptyAll: "Hali ma'lumot yo'q", emptyHint: "Birinchi yig'ishdan keyin reyting shu yerda paydo bo'ladi: python -m reyting collect, so'ng python -m reyting build.",
    },
    ru: {
      title: "Рейтинг мобильных приложений", tabs: { reyting: "Рейтинг", dinamika: "Динамика", holat: "Состояние данных", metodika: "Методика" },
      per: { kun: "Дневной", hafta: "Недельный", oy: "Месячный", yil: "Годовой" },
      sub: (d, p, open) => `${p} рейтинг по состоянию на ${d}${open ? ", период ещё не завершён" : ""}`,
      months: ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"],
      days: ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"],
      month: (m, y) => `${m} ${y}`, year: y => `${y} год`, open: "текущий",
      theme: "Тема", excel: "Скачать Excel", print: "Печать", search: "Организация или приложение", prev: "Предыдущий период", next: "Следующий период", period: "Период", sector: "Сектор",
      ladder: "Положение на шкале", ladderLead: "Каждая отметка — одно приложение. Нажмите, чтобы увидеть, из чего сложился балл.",
      leader: "Лидер", average: "Средний балл", riser: "Самый большой рост", faller: "Самое большое падение", places: n => `на ${n} мест`, points: "балла", rated: n => `оценено приложений: ${n}`,
      noPrev: "Нет данных за прошлый период", noMove: "Без изменений",
      cols: { r: "Место", mv: "+/−", n: "Организация", g: "Рейтинг", f: "Итоговый балл", gp: "Google Play", as: "App Store", u: "Активность", cnt: "Число оценок", inst: "Загрузки" },
      unrated: n => `Не вошли в рейтинг: ${n}`, st: { topilmadi: "не найдено в магазине", baho_yoq: "нет оценок", xato: "не собрано", havola_yoq: "нет ссылки" },
      stale: d => `на ${d}`, newIn: "новое", none: "Ничего не найдено", noneHint: "Измените запрос или выберите другой сектор.",
      close: "Закрыть", place: (r, n) => `${r} место из ${n}`, how: "Из чего сложился балл", act: "Активность пользователей", trend: "Динамика итогового балла",
      vert: "Вертикальный балл", horiz: "Горизонтальный балл", avg: "Средняя оценка", ratings: "Всего оценок", installs: "Загрузки", version: "Версия", updated: "Обновлено", openStore: "Открыть в магазине", notIn: "В этом магазине нет оценённого приложения.",
      aAge: "Возраст приложения", aInst: "Загрузок в день", aRate: "Оценок в день", aShare: "Доля оценок", daysN: n => `${n} дн.`, perDay: n => `${n} в день`,
      dynLead: "Выберите до пяти приложений и сравните их баллы или места по периодам.", add: "Добавить приложение", remove: "Убрать", mScore: "Итоговый балл", mRank: "Место", few: "Для динамики нужно минимум два периода", fewHint: "Линии будут заполняться после каждого ежедневного сбора.", table: "Показать таблицей",
      hLast: "Последний сбор", hNever: "Автоматический сбор ещё не запускался", hLog: "Журнал сбора", hWarn: "Требует внимания", hOk: "Проблем не найдено.", hDays: "Сохранённые дни", hCols: ["Отчётный день", "Завершён", "Google Play", "App Store", "Не собрано"], hStale: "Рассчитаны по прежним данным", hStaleLead: "В этот день данные не собраны, взято последнее успешное значение.", hTotal: (n, a, b) => `${n} дн.: ${a} – ${b}`,
      foot: "Источники: открытые страницы Google Play и App Store.", loading: "Загрузка", failDay: "Не удалось открыть данные за день", failHint: "Обновите страницу или выполните python -m reyting build.",
      emptyAll: "Данных пока нет", emptyHint: "Рейтинг появится после первого сбора: python -m reyting collect, затем python -m reyting build.",
    },
  };

  /* ───────── Yordamchilar ───────── */
  const $ = id => document.getElementById(id);
  const store = {
    get(k) { try { return localStorage.getItem("reyting." + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem("reyting." + k, v); } catch { /* saqlash imkoni yo'q */ } },
  };
  const S = { til: store.get("til") || "uz", tab: "reyting", per: "kun", key: null, sek: null, q: "", sort: ["r", 1], picks: {}, metric: "f" };
  const t = () => T[S.til];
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
  const nf = (x, d = 0) => x == null ? "–" : new Intl.NumberFormat("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
  const short = x => x == null ? "–" : x >= 1e9 ? nf(x / 1e9, 1) + (S.til === "ru" ? " млрд" : " mlrd") : x >= 1e6 ? nf(x / 1e6, 1) + (S.til === "ru" ? " млн" : " mln") : x >= 1e4 ? nf(x / 1e3, 0) + (S.til === "ru" ? " тыс." : " ming") : nf(x);
  const dm = iso => iso ? iso.split("-").reverse().join(".") : "–";
  const utc = iso => new Date(iso + "T00:00:00Z");
  const iso = d => d.toISOString().slice(0, 10);
  const plus = (d, n) => { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
  const fam = g => g <= 3 ? "a" : g <= 6 ? "b" : g <= 9 ? "c" : "d";
  const gradeEl = g => h("span", { class: `grade g${fam(g)}`, title: D.shkala[g - 1][S.til] }, D.shkala[g - 1].k);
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
    kun: { key: d => d, end: k => k, label: k => `${dm(k)}, ${t().days[utc(k).getUTCDay()]}` },
    hafta: {
      key: d => plus(d, -((utc(d).getUTCDay() + 6) % 7)), end: k => plus(k, 6),
      label: k => `${dm(k).slice(0, k.slice(0, 4) === plus(k, 6).slice(0, 4) ? 5 : 10)} – ${dm(plus(k, 6))}`,
    },
    oy: {
      key: d => d.slice(0, 7), end: k => { const [y, m] = k.split("-").map(Number); return iso(new Date(Date.UTC(y, m, 0))); },
      label: k => t().month(t().months[+k.slice(5) - 1], k.slice(0, 4)),
    },
    yil: { key: d => d.slice(0, 4), end: k => `${k}-12-31`, label: k => t().year(k) },
  };
  /** Davrlar ro'yxati: reyting har doim davr ichidagi OXIRGI yig'ilgan sanaga olinadi. */
  function periods(per = S.per) {
    const map = new Map();
    for (const d of D.sanalar) map.set(PER[per].key(d), d);
    const last = D.sanalar.at(-1);
    return [...map].map(([key, asof]) => ({ key, asof, label: PER[per].label(key), open: PER[per].end(key) > last }));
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
    if (T.uz.tabs[p.get("bolim")]) S.tab = p.get("bolim");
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
    document.title = x.title;
    $("title").textContent = x.title;
    drawTools();
    $("tabs").replaceChildren(...Object.entries(x.tabs).map(([id, text]) =>
      h("button", { type: "button", role: "tab", "aria-selected": String(S.tab === id), onclick: () => { S.tab = id; render(); } }, text)));
    $("tabs").setAttribute("role", "tablist");
    $("footer").textContent = `${x.foot}${D?.yangilangan ? ` ${x.hLast}: ${D.yangilangan}.` : ""}`;

    if (!D?.sanalar.length) {
      $("subtitle").textContent = ""; $("filters").replaceChildren();
      main.replaceChildren(h("div", { class: "panel empty" }, h("b", {}, x.emptyAll), x.emptyHint));
      return;
    }
    const list = periods();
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
    main.replaceChildren(...view({ cur, prev, day, before, list }).filter(Boolean));
    const strip = main.querySelector(".ladder-scroll"); // kichik ekranda yuqori ballar tomoni ko'rinsin
    if (strip) strip.scrollLeft = strip.scrollWidth;
  }

  function drawTools() {
    const x = t(), dark = document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme:dark)").matches);
    $("tools").replaceChildren(
      D?.sanalar.length ? h("button", { type: "button", class: "main", onclick: exportExcel }, x.excel) : "",
      h("button", { type: "button", onclick: () => print() }, x.print),
      h("button", { type: "button", onclick: () => { const v = dark ? "light" : "dark"; document.documentElement.dataset.theme = v; store.set("mavzu", v); drawTools(); } }, x.theme),
      h("button", { type: "button", lang: S.til === "uz" ? "ru" : "uz", onclick: () => { S.til = S.til === "uz" ? "ru" : "uz"; store.set("til", S.til); render(); } }, S.til === "uz" ? "Русский" : "O'zbekcha"),
    );
  }

  function drawFilters(list, i) {
    const x = t(), box = $("filters");
    const typing = document.activeElement?.classList.contains("search");
    if (typing) return; // qidiruvda kursor yo'qolmasligi uchun
    const go = k => { S.key = k; render(); };
    box.replaceChildren(
      seg(Object.entries(x.per), S.per, id => { const asof = list[i].asof; S.per = id; S.key = PER[id].key(asof); render(); }, x.period),
      h("div", { class: "stepper" },
        h("button", { type: "button", "aria-label": x.prev, title: x.prev, disabled: i === 0, onclick: () => go(list[i - 1].key) }, "‹"),
        h("select", { "aria-label": x.period, onchange: e => go(e.target.value) },
          [...list].reverse().map(p => h("option", { value: p.key, selected: p.key === list[i].key }, p.label + (p.open ? ` (${x.open})` : "")))),
        h("button", { type: "button", "aria-label": x.next, title: x.next, disabled: i === list.length - 1, onclick: () => go(list[i + 1].key) }, "›")),
      seg(D.sektorlar.map(s => [s.id, s[S.til]]), S.sek, id => { S.sek = id; render(); }, x.sector),
      S.tab === "reyting" ? h("input", { class: "search", type: "search", value: S.q, placeholder: x.search, "aria-label": x.search, oninput: e => { S.q = e.target.value; render(); } }) : "",
    );
  }

  /* ───────── Reyting ───────── */
  const count = r => (r?.gp?.n || 0) + (r?.as?.n || 0);

  function rowsFor(day, before, prev) {
    const same = before?.manba === day.manba;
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

  function viewRating({ cur, prev, day, before }) {
    const x = t(), rows = rowsFor(day, before, prev), shown = rows.filter(match);
    const missing = sectorApps().filter(n => day.yoq[n]);
    return [
      h("section", { class: "panel ladder" }, h("h2", {}, x.ladder), h("p", { class: "lead" }, x.ladderLead), h("div", { class: "ladder-scroll" }, ladder(rows, cur)), facts(rows)),
      shown.length ? h("div", { class: "table-wrap" }, rankTable(shown, cur)) : h("div", { class: "panel empty" }, h("b", {}, x.none), x.noneHint),
      missing.length ? h("details", { class: "unrated" }, h("summary", {}, x.unrated(missing.length)),
        h("ul", {}, missing.map(n => h("li", {}, `${n}: Google Play – ${x.st[day.yoq[n][0]] || day.yoq[n][0]}, App Store – ${x.st[day.yoq[n][1]] || day.yoq[n][1]}`)))) : null,
    ];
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
    const W = 1270, pad = 14, size = rows.length > 24 ? 30 : 34, step = D.qadam;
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
        h("svg:text", { x: x0 + w / 2, y: base + 25, "text-anchor": "middle", fill: `var(--${fam(i + 1)})`, style: "font:800 18px var(--cond)" }, g.k),
        h("svg:text", { x: X(hi), y: base + 42, "text-anchor": i ? "middle" : "end", fill: "var(--muted)", style: "font:500 13px var(--cond)" }, hi));
    });
    for (const { r, cx, lane } of placed) {
      const y = base - 6 - size - lane * (size + 4), x0 = cx - size / 2, info = D.ilovalar[r.n], id = "c" + Math.random().toString(36).slice(2);
      const g = h("svg:g", {
        class: "mark" + (match(r) ? "" : " dim"), tabindex: 0, role: "button", "aria-label": `${r.r}. ${r.n}: ${nf(r.f, 2)}`,
        onclick: () => openDetail(r.n, cur), onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDetail(r.n, cur); } },
      },
        h("svg:rect", { x: x0, y, width: size, height: size, rx: 8, fill: "var(--soft)" }),
        h("svg:text", { x: cx, y: y + size / 2 + 5, "text-anchor": "middle", fill: "var(--muted)", style: "font:700 14px var(--cond)" }, r.n.slice(0, 2)),
        h("svg:clipPath", { id }, h("svg:rect", { x: x0, y, width: size, height: size, rx: 8 })),
        safeUrl(info.i) ? h("svg:image", { href: iconUrl(info.i), x: x0, y, width: size, height: size, "clip-path": `url(#${id})`, preserveAspectRatio: "xMidYMid slice", onerror: e => e.target.remove() }) : null,
        h("svg:rect", { class: "ring", x: x0, y, width: size, height: size, rx: 8, fill: "none" }));
      hover(g, () => [h("b", {}, `${nf(r.f, 2)}  ${D.shkala[r.g - 1].k}`), h("div", {}, `${r.r}. ${r.n}`), info.t ? h("div", { class: "muted" }, info.t) : ""]);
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
          "inst" in p && pair(x.installs, nf(p.inst)), pair(x.updated, dm(p.upd)), p.ver && pair(x.version, p.ver))],
      safeUrl(url) && h("p", { style: "margin:10px 0 0" }, h("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, x.openStore)));
    const u = r.u, days = D.sanalar.map((d, i) => [d, D.ballar[name][i]]).filter(p => p[1] != null);
    $("drawer").replaceChildren(
      h("div", { class: "d-head" }, icon(name), h("div", {}, h("h2", { id: "drawer-title" }, name), h("p", {}, info.t || "")), h("button", { type: "button", onclick: () => $("drawer").close() }, x.close)),
      h("div", { class: "d-body" },
        h("section", {},
          h("div", { class: "verdict" }, h("span", { class: "big" }, nf(r.f, 2)), gradeEl(r.g), h("div", {}, h("b", {}, D.shkala[r.g - 1][S.til]), h("div", { class: "muted" }, `${x.place(r.r, total)}, ${dm(cur.asof)}`))),
          h("h3", { style: "margin-top:20px" }, x.how),
          h("div", { class: "parts", "aria-hidden": "true" }, parts.filter(p => p[1]).map(p => h("i", { style: { width: p[1] + "%", background: `var(${p[3]})` } }))),
          h("ul", { class: "legend" }, parts.filter(p => p[1]).map(p => h("li", {}, h("i", { style: { background: `var(${p[3]})` } }), h("span", {}, p[0], h("span", { class: "muted num" }, `  ${p[2]}`)), h("b", { class: "num" }, nf(p[1], 2)))))),
        storeBlock("Google Play", r.gp, info.gp), storeBlock("App Store", r.as, info.as),
        h("section", {}, h("h3", {}, x.act), h("dl", { class: "pairs" },
          pair(`${x.aAge} (${x.daysN(nf(u.d))})`, nf(u.a, 2)), pair(`${x.aInst} (${nf(u.ipd)})`, nf(u.i, 2)), pair(`${x.aRate} (${nf(u.rpd, 1)})`, nf(u.n, 2)), pair(x.aShare, nf(u.p, 2)))),
        days.length > 1 && h("section", {}, h("h3", {}, x.trend), lineChart([{ name, color: "--s1", values: days.map(p => p[1]) }], days.map(p => dm(p[0])), { height: 210, width: 560, digits: 2 })),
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
        list.length < 2 ? h("div", { class: "empty" }, h("b", {}, x.few), x.fewHint) : series.length ? lineChart(series, list.map(p => p.label), { height: 430, width: 1230, digits, invert: S.metric === "r", names: true }) : null),
      series.length ? h("div", { class: "table-wrap" }, h("table", {},
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, x.period), series.map(s => h("th", { class: "r", scope: "col" }, s.name)))),
        h("tbody", {}, list.map((p, k) => h("tr", {}, h("td", {}, p.label + (p.open ? ` (${x.open})` : "")), series.map(s => h("td", { class: "r cell-num" }, nf(s.values[k], digits))))).reverse().slice(0, 60)))) : null,
    ];
  }

  function lineChart(series, labels, { width: W, height: H, digits, invert, names }) {
    const nums = series.flatMap(s => s.values).filter(v => v != null);
    let lo = Math.min(...nums), hi = Math.max(...nums);
    if (digits) { const g = Math.max((hi - lo) * .12, .25); lo = Math.max(0, lo - g); hi = Math.min(100, hi + g); } else { lo = Math.max(1, lo - 1); hi += 1; }
    const L = 48, R = names ? 210 : 16, top = 14, B = 30, n = labels.length;
    const X = i => L + (n < 2 ? .5 : i / (n - 1)) * (W - L - R), f = v => (v - lo) / (hi - lo || 1), Y = v => top + (invert ? f(v) : 1 - f(v)) * (H - top - B);
    const svg = h("svg:svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": series.map(s => s.name).join(", ") });
    for (const v of ticks(lo, hi, 7, !digits)) svg.append(h("svg:line", { class: "grid", x1: L, x2: W - R, y1: Y(v), y2: Y(v) }), h("svg:text", { x: L - 8, y: Y(v) + 4, "text-anchor": "end" }, nf(v, digits && hi - lo < 5 ? 1 : 0)));
    const every = Math.ceil(n / Math.max(2, Math.floor((W - L - R) / 130)));
    labels.forEach((l, i) => { if ((n - 1 - i) % every === 0) svg.append(h("svg:text", { x: X(i), y: H - 8, "text-anchor": i === n - 1 && !names ? "end" : "middle" }, l.split(",")[0])); });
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
      showTip(e.clientX, e.clientY, [h("div", { class: "muted" }, labels[i]), ...[...series].sort((a, b) => ((b.values[i] ?? -1) - (a.values[i] ?? -1)) * (invert ? -1 : 1)).map(s => h("div", { class: "row" }, h("i", { style: { background: `var(${s.color})` } }), h("b", {}, nf(s.values[i], digits)), h("span", {}, s.name)))]);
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
    const x = t(), log = [...D.jurnal].reverse();
    const stale = Object.entries(day.ilovalar).filter(([, r]) => r.gp?.eski || r.as?.eski);
    return [
      h("div", { class: "two" },
        h("section", { class: "panel" }, h("h3", {}, x.hLast), h("p", { style: "margin:0" }, D.yangilangan || x.hNever)),
        h("section", { class: "panel" }, h("h3", {}, x.hDays), h("p", { style: "margin:0" }, x.hTotal(D.sanalar.length, dm(D.sanalar[0]), dm(D.sanalar.at(-1)))))),
      h("section", { class: "panel" }, h("h3", {}, x.hWarn), D.ogohlantirishlar.length ? h("ul", { class: "warn" }, D.ogohlantirishlar.map(w => h("li", {}, w))) : h("p", { style: "margin:0" }, x.hOk)),
      stale.length ? h("section", { class: "panel" }, h("h3", {}, x.hStale), h("p", { class: "lead" }, x.hStaleLead),
        h("ul", { class: "warn" }, stale.map(([n, r]) => h("li", {}, `${n}: ${[r.gp?.eski && `Google Play – ${dm(r.gp.eski)}`, r.as?.eski && `App Store – ${dm(r.as.eski)}`].filter(Boolean).join(", ")}`)))) : null,
      log.length ? h("section", {}, h("h3", {}, x.hLog), h("div", { class: "table-wrap" }, h("table", {},
        h("thead", {}, h("tr", {}, x.hCols.map(c => h("th", { scope: "col" }, c)))),
        h("tbody", {}, log.map(l => h("tr", {}, h("td", { class: "cell-num" }, dm(l.hisobot_kuni)), h("td", { class: "cell-num" }, l.tugadi), h("td", { class: "cell-num" }, `${l.gp_ok}/${l.gp_jami}`), h("td", { class: "cell-num" }, `${l.as_ok}/${l.as_jami}`), h("td", {}, l.xatolar || "–"))))))) : null,
    ];
  }

  /* ───────── Metodika ───────── */
  function viewMethod() {
    const m = D.metodika, uz = S.til === "uz", pc = v => nf(v * 100) + "%", stars = [5, 4, 3, 2, 1].map(s => [s, m[`yulduz_${s}`]]), wsum = stars.reduce((a, [, p]) => a + p.ogirlik, 0);
    const steps = uz ? [
      ["Vertikal ball", `Har bir yulduz bo'yicha ilovaning sektor ichidagi o'rni (${pc(m.orin_salmogi)}) va baholar sonidagi ulushi (${pc(m.ulush_salmogi)}) ballga aylantiriladi. 5 yulduzning salmog'i eng katta: ${stars.map(([s, p]) => `${s}★ – ${p.ogirlik}/${wsum}`).join(", ")}.`],
      ["Gorizontal ball", "Ilova olgan yulduzlarning o'rtacha qiymati 100 ballik shkalaga o'tkaziladi: o'rtacha yulduz / 5 × 100."],
      ["Do'kon balli", `Vertikal (${pc(m.vertikal_salmogi)}) va gorizontal (${pc(m.gorizontal_salmogi)}) ballar yig'indisi. Google Play va App Store uchun alohida hisoblanadi.`],
      ["Foydalanuvchilar faolligi", `Ilova yoshi ${pc(m.faollik_yosh)}, kunlik yuklashlar ${pc(m.faollik_yuklash)}, kunlik baholar ${pc(m.faollik_baholar)}, baholarning yuklashlarga nisbati ${pc(m.faollik_ulush)}.`],
      ["Yakuniy ball", `Ikki do'kon balli baholar soniga mutanosib qo'shiladi (${pc(m.yakuniy_dokonlar)}) va faollik balli qo'shiladi (${pc(m.yakuniy_faollik)}).`],
      ["Davr reytingi", "Kunlik, haftalik, oylik va yillik reyting davr ichida ma'lumot yig'ilgan oxirgi sana holatiga olinadi. Davr tugamagan bo'lsa, «joriy» deb belgilanadi."],
    ] : [
      ["Вертикальный балл", `По каждой звезде в балл переводятся место приложения внутри сектора (${pc(m.orin_salmogi)}) и доля в числе оценок (${pc(m.ulush_salmogi)}). Наибольший вес у 5 звёзд: ${stars.map(([s, p]) => `${s}★ – ${p.ogirlik}/${wsum}`).join(", ")}.`],
      ["Горизонтальный балл", "Среднее число звёзд приводится к 100-балльной шкале: средняя оценка / 5 × 100."],
      ["Балл магазина", `Сумма вертикального (${pc(m.vertikal_salmogi)}) и горизонтального (${pc(m.gorizontal_salmogi)}) баллов. Считается отдельно для Google Play и App Store.`],
      ["Активность пользователей", `Возраст приложения ${pc(m.faollik_yosh)}, загрузки в день ${pc(m.faollik_yuklash)}, оценки в день ${pc(m.faollik_baholar)}, отношение оценок к загрузкам ${pc(m.faollik_ulush)}.`],
      ["Итоговый балл", `Баллы двух магазинов складываются пропорционально числу оценок (${pc(m.yakuniy_dokonlar)}), затем добавляется активность (${pc(m.yakuniy_faollik)}).`],
      ["Рейтинг за период", "Дневной, недельный, месячный и годовой рейтинг берётся на последнюю дату сбора внутри периода. Незавершённый период помечен как «текущий»."],
    ];
    return [h("div", { class: "two" },
      h("section", { class: "panel" }, h("h2", {}, t().tabs.metodika), h("ol", { class: "steps" }, steps.map(([a, b]) => h("li", {}, h("b", {}, a), h("div", {}, b))))),
      h("section", { class: "table-wrap" }, h("table", {}, h("thead", {}, h("tr", {}, h("th", { scope: "col" }, t().cols.g), h("th", { scope: "col" }, uz ? "Ball" : "Баллы"), h("th", { scope: "col" }, uz ? "Ma'nosi" : "Значение"))),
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
    const head = [x.cols.r, x.cols.mv, x.cols.n, x.tabs.reyting === "Reyting" ? "Ilova" : "Приложение", x.cols.g, x.cols.f, "Google Play", "App Store", x.cols.u, x.cols.cnt, x.cols.inst,
      ...["Google Play", "App Store"].flatMap(s => [5, 4, 3, 2, 1].map(n => `${s} ${n}★`))];
    const sheet = sec => {
      const keep = S.sek; S.sek = sec.id;
      const rows = rowsFor(day, before, prev).map(r => [r.r, r.mv, r.n, D.ilovalar[r.n].t, `(uz) ${D.shkala[r.g - 1].k}`, r.f, r.gp, r.as, r.u, r.cnt, r.inst, ...(r.d.gp?.c || Array(5).fill(null)), ...(r.d.as?.c || Array(5).fill(null))]);
      S.sek = keep;
      return { name: sec[S.til], rows: [[`${x.title}. ${sec[S.til]}`], [x.sub(dm(cur.asof), x.per[S.per], cur.open)], [], head, ...rows] };
    };
    const url = URL.createObjectURL(xlsx(D.sektorlar.map(sheet)));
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
