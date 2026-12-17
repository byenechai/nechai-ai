"use strict";
// Выполняется в head. Браузер без скриптов сам подгружает обычные img и открывает mp4 по ссылке.
const $ = (s, r = document) => [...r.querySelectorAll(s)];
const canObserve = typeof IntersectionObserver === "function";
if (canObserve) {
  const posters = new IntersectionObserver((list) => list.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return;
    $(".poster", target)[0].classList.add("near");
    posters.unobserve(target);
  }), { rootMargin: "240px 0px" });
  document.addEventListener("DOMContentLoaded", () => $(".card .scr").forEach(s => posters.observe(s)));
  document.documentElement.classList.add("lazy-posters");
}

document.addEventListener("DOMContentLoaded", () => {
const cards = $(".card");
const player = $(".player")[0];
const motion = matchMedia("(prefers-reduced-motion:reduce)");
const connection = navigator.connection;
const wide = matchMedia("(min-width:820px)");
const still = motion.matches || connection?.saveData;

// Показ обложек не зависит от автозапуска. Из видимых выбираем самые открытые.
const visible = new Map(), active = new Set();
function syncLoops() {
  const slow = connection?.saveData || /^(slow-)?[23]g$/.test(connection?.effectiveType);
  const stop = document.hidden || player.open || motion.matches || slow;
  const next = stop ? [] : [...visible].sort((a,b) => b[1] - a[1])
    .slice(0, wide.matches ? 2 : 1).map(([v]) => v);
  for (const v of active) {
    if (next.includes(v)) continue;
    active.delete(v);
    v.pause();
    v.classList.remove("playing");
  }
  for (const v of next) {
    if (active.has(v)) continue;
    active.add(v);
    if (!v.src) v.src = v.dataset.src;
    v.muted = true;
    v.play()?.catch(() => v.classList.remove("playing"));
  }
}
if (canObserve) {
  const loops = new IntersectionObserver((list) => {
    for (const {target, isIntersecting, intersectionRatio} of list) {
      if (isIntersecting && intersectionRatio >= .15) visible.set(target, intersectionRatio);
      else visible.delete(target);
    }
    syncLoops();
  }, { threshold: [0, .15, .4, .65, .9, 1] });
  $(".card video").forEach(v => {
    v.addEventListener("playing", () => {
      if (!active.has(v)) return v.pause();
      v.classList.add("playing");
    });
    for (const event of ["pause", "error", "emptied"])
      v.addEventListener(event, () => v.classList.remove("playing"));
    loops.observe(v);
  });
  document.addEventListener("visibilitychange", syncLoops);
  for (const source of [motion, wide, connection]) source?.addEventListener?.("change", syncLoops);
}

// Проигрыватель со звуком. «Назад» на телефоне закрывает его, а не страницу.
const film = $("video", player)[0];
const [title, note] = $("p b, p span", player);
const want = $(".want", player)[0];
let now = 0;
function show(n) {
  now = (n + cards.length) % cards.length;
  const c = cards[now];
  film.poster = $(".poster", c)[0].src;
  film.src = c.href;
  title.textContent = c.dataset.title;
  note.textContent = c.dataset.note;
  want.href = "https://t.me/byenech?text=" + encodeURIComponent(`здравствуйте! посмотрел ваш пример «${c.dataset.title}», хочу такой ролик. `);
  film.muted = false;
  film.play()?.catch(() => {});
}
cards.forEach((c, n) => c.addEventListener("click", (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !player.showModal) return;
  player.showModal();
  e.preventDefault();
  syncLoops();
  try { history.pushState({ film: 1 }, ""); } catch { /* Встроенный просмотрщик может запретить историю. */ }
  show(n);
}));
$(".nx", player)[0].addEventListener("click", () => show(now + 1));
$(".x", player)[0].addEventListener("click", () => player.close());
player.addEventListener("close", () => {
  film.pause(); film.removeAttribute("src"); film.load();
  if (history.state?.film) history.back();
  syncLoops();
});
addEventListener("popstate", () => { if (player.open) player.close(); });

// ===== v4: шапка, нижняя панель, где я сейчас, вкладки цен, появление, счётчики =====
const mast = $(".mast")[0], dock = $(".dock")[0];
const spyIds = ["brand", "expert", "crew", "prices", "extra"];
let lastY = scrollY;
const spyLinks = $("[data-spy]");
const cast = $(".cast img");
let ticking = false;
function onScroll() {
  ticking = false;
  const y = scrollY, h = innerHeight;
  mast.classList.toggle("on", y > 40);
  mast.style.setProperty("--p", Math.min(1, y / (document.documentElement.scrollHeight - h)).toFixed(4));
  // Панель снизу прячется, пока листают вниз, и возвращается при движении вверх и в конце страницы.
  const atEnd = y + h > document.documentElement.scrollHeight - 40;
  dock.classList.toggle("show", y > h * 0.75 && (y < lastY - 2 || atEnd || (dock.classList.contains("show") && y <= lastY + 2)));
  lastY = y;
  let cur = "";
  for (const id of spyIds) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < h * 0.4) cur = id; }
  spyLinks.forEach((a) => a.classList.toggle("on", a.dataset.spy === cur || (cur === "extra" && a.dataset.spy === "prices" && a.closest(".dock"))));
  if (!still && wide.matches && y < h * 1.2) cast.forEach((img, i) => { img.style.transform = `translateY(${(y * [0.12, 0.2, 0.08][i]).toFixed(1)}px)`; });
}
addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener("resize", () => {
  if (!wide.matches) cast.forEach(img => img.style.removeProperty("transform"));
  onScroll();
});
onScroll();

// Вкладки цен: бренд или эксперт. Ссылки «Цены для …» сразу открывают нужную.
const tabs = $(".tabs")[0];
function pick(who, chosen) {
  tabs.dataset.on = who;
  // Выбор человека переносится в «Написать» сверху и в Telegram в нижней панели.
  if (chosen) $(".tgw").forEach((a) => { a.href = a.dataset[who]; });
  $("[role=tab]", tabs).forEach((b) => {
    const on = b.id === "t-" + who;
    b.setAttribute("aria-selected", on);
    b.tabIndex = on ? 0 : -1;
    document.getElementById(b.getAttribute("aria-controls")).hidden = !on;
  });
}
$("[role=tab]", tabs).forEach((b) => b.addEventListener("click", () => pick(b.id.slice(2), true)));
tabs.addEventListener("keydown", (e) => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const next = tabs.dataset.on === "brand" ? "expert" : "brand";
  pick(next, true); document.getElementById("t-" + next).focus();
});
$("[data-tab]").forEach((a) => a.addEventListener("click", () => pick(a.dataset.tab, true)));
const fromLink = ["#expert", "#p-expert"].includes(location.hash) ? "expert" : ["#brand", "#p-brand"].includes(location.hash) ? "brand" : "";
const only = document.documentElement.dataset.only;
pick(only || fromLink || "brand", !!(only || fromLink));

// Появление блоков и счётчики цифр.
const fmt = (v, dec) => dec ? v.toFixed(dec).replace(".", ",") : Math.round(v).toLocaleString("ru-RU").replace(/\s/g, " ");
function count(el) {
  const to = +el.dataset.to, dec = +(el.dataset.dec || 0), t0 = performance.now(), dur = 1400;
  const step = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = fmt(to * (1 - Math.pow(1 - k, 3)), dec); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
if (canObserve && !still) {
const seen = new IntersectionObserver((list) => list.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); }
}), { threshold: 0.25 });
$(".focus").forEach((el) => seen.observe(el));
const reveal = new IntersectionObserver((list) => list.forEach((e) => {
  if (!e.isIntersecting) return;
  e.target.classList.add("in");
  if (!still) $(".cnt", e.target).forEach(count);
  reveal.unobserve(e.target);
}), { threshold: 0, rootMargin: "0px 0px -8% 0px" });
$(".rv, .chap, .big, .num").forEach((el) => reveal.observe(el));
} else {
  $(".focus, .rv, .chap, .big, .num").forEach(el => el.classList.add("in"));
}
// Скрывающие элементы стили включаем только после инициализации обработчиков.
document.documentElement.classList.add("js");
});
