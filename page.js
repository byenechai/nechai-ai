"use strict";
// Класс js ставит сам скрипт: не загрузился, и всё видно без анимаций.
document.documentElement.classList.add("js");
const $ = (s, r = document) => [...r.querySelectorAll(s)];
const cards = $(".card");
const still = matchMedia("(prefers-reduced-motion:reduce)").matches || navigator.connection?.saveData;

// Беззвучные петли: грузятся и играют, только пока карточка на экране.
const loops = new IntersectionObserver((list) => list.forEach(({ target, isIntersecting }) => {
  if (!isIntersecting) return target.pause();
  if (!target.src) target.src = target.dataset.src;
  if (!player.open) target.play().catch(() => {});
}), { rootMargin: "120px 0px" });
const player = $(".player")[0];
if (!still) $(".card video").forEach((v) => loops.observe(v));

// Крупные слова наводятся на резкость.
const seen = new IntersectionObserver((list) => list.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); }
}), { threshold: 0.25 });
$(".focus").forEach((el) => seen.observe(el));

// Проигрыватель со звуком. «Назад» на телефоне закрывает его, а не страницу.
const film = $("video", player)[0];
const [title, note] = $("p b, p span", player);
const want = $(".want", player)[0];
let now = 0;
function show(n) {
  now = (n + cards.length) % cards.length;
  const c = cards[now];
  film.poster = $("video", c)[0].poster;
  film.src = c.href;
  title.textContent = c.dataset.title;
  note.textContent = c.dataset.note;
  want.href = "https://t.me/byenech?text=" + encodeURIComponent(`здравствуйте! посмотрел ваш пример «${c.dataset.title}», хочу такой ролик. `);
  film.play().catch(() => {});
}
cards.forEach((c, n) => c.addEventListener("click", (e) => {
  if (e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  $(".card video").forEach((v) => v.pause());
  player.showModal();
  history.pushState({ film: 1 }, "");
  show(n);
}));
$(".nx", player)[0].addEventListener("click", () => show(now + 1));
$(".x", player)[0].addEventListener("click", () => player.close());
player.addEventListener("close", () => {
  film.pause(); film.removeAttribute("src"); film.load();
  if (history.state?.film) history.back();
  if (!still) $(".card video").forEach((v) => { loops.unobserve(v); loops.observe(v); });
});
addEventListener("popstate", () => { if (player.open) player.close(); });

// ===== v4: шапка, нижняя панель, где я сейчас, вкладки цен, появление, счётчики =====
const mast = $(".mast")[0], dock = $(".dock")[0];
const spyIds = ["brand", "expert", "crew", "prices", "extra"];
let lastY = scrollY;
const spyLinks = $("[data-spy]");
const cast = $(".cast img");
const wide = matchMedia("(min-width:820px)");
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
const reveal = new IntersectionObserver((list) => list.forEach((e) => {
  if (!e.isIntersecting) return;
  e.target.classList.add("in");
  if (!still) $(".cnt", e.target).forEach(count);
  reveal.unobserve(e.target);
}), { threshold: 0, rootMargin: "0px 0px -8% 0px" });
$(".rv, .chap, .big, .num").forEach((el) => reveal.observe(el));
