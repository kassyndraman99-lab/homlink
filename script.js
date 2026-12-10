/*@cc_on @if (@_jscript)
  WScript.Echo("Ce fichier ne s'ouvre pas en double-clic.\n\nOuvrez plutot le fichier index.html (double-clic) : le site et le catalogue s'afficheront dans votre navigateur.");
  WScript.Quit();
@else @*/

/* ===== Configuration : modifiez ici ===== */
/* Ce fichier est chargé automatiquement par index.html. Ne l'ouvrez pas directement : ouvrez index.html. */
const WHATSAPP_NUMBER = "2250705352793"; // format international, sans + ni espaces

/* ===== Statistiques de visites (Google Analytics 4) =====
   Identifiant de la balise Google (GTM-… ou G-…), copié depuis Google Analytics.
   Tant que cette ligne est vide, aucune statistique n'est collectée. */
const GA_ID = "GTM-5836PFDX";
(function () {
  if (!GA_ID) return;
  const g = document.createElement("script");
  g.async = true;
  g.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
  document.head.appendChild(g);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  if (GA_ID.indexOf("G-") === 0) window.gtag("config", GA_ID); // avec un identifiant GTM-, la balise Google est déjà configurée par Google
})();
function track(name, params) {
  try { if (window.gtag) window.gtag("event", name, params || {}); } catch (e) {}
}
document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest('a[href^="https://wa.me"]');
  if (a) track("whatsapp_click", { zone: a.classList.contains("wa-float") ? "bouton_flottant" : "lien" });
});

/* Les logements se modifient dans le fichier logements.js */
const LISTINGS = (typeof LOGEMENTS !== "undefined" && LOGEMENTS) || [];

/* ===== Catégories et liens de partage ===== */
const CATS = [
  { name: "Standard", cls: "standard", def: "Logement simple, propre et fonctionnel." },
  { name: "Confort", cls: "confort", def: "Logement bien équipé, avec un bon niveau de confort." },
  { name: "Haut standing", cls: "hautstanding", def: "Logement moderne, élégant, avec des équipements et des finitions de qualité supérieure." },
  { name: "Luxe", cls: "luxe", def: "Prestations haut de gamme, équipements premium et services exclusifs." }
];
function slugify(s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "logement"; }
function slugsOf(items) {
  const seen = {};
  return items.map((it) => {
    const base = slugify(it.name + (it.area ? " " + it.area : ""));
    let s = base, n = 1;
    while (seen[s]) { n++; s = base + "-" + n; }
    seen[s] = 1; return s;
  });
}
const SLUGS = slugsOf(LISTINGS);
const CAT_DEFAUT = (typeof CATEGORIES_DEFAUT !== "undefined" && CATEGORIES_DEFAUT) || {};
const catOf = (l) => {
  const idx = LISTINGS.indexOf(l), v = l.cat || CAT_DEFAUT[SLUGS[idx]];
  return CATS.find((c) => c.name === v) || CATS[1];
};
const shareUrl = (slug) => new URL("partage/" + slug + ".html", location.href).href;

/* ===== Marque HOMLINK incrustée dans les images partagées (logo, fiche, lien : dans les pixels, impossibles à retirer) ===== */
var BRAND_PHONE = "+225 07 05 35 27 93", BRAND_URL = "kassyndraman99-lab.github.io/homlink";
function loadImage(src) { return new Promise(function (res, rej) { var i = new Image(); i.crossOrigin = "anonymous"; i.onload = function () { res(i); }; i.onerror = function () { rej(new Error("image")); }; i.src = src; }); }
function brandFit(x, text, weight, size, maxW) {
  var s = size; x.font = weight + " " + s + 'px Poppins, "Segoe UI", Arial, sans-serif';
  while (x.measureText(text).width > maxW && s > 10) { s -= 1; x.font = weight + " " + s + 'px Poppins, "Segoe UI", Arial, sans-serif'; }
}
function brandCanvas(photo, info, logo) {
  var pw = photo.naturalWidth || photo.width, ph = photo.naturalHeight || photo.height;
  var k = Math.min(1, 1400 / Math.max(pw, ph)), W = Math.round(pw * k), H = Math.round(ph * k);
  var c = document.createElement("canvas"); c.width = W; c.height = H;
  var x = c.getContext("2d"), u = W / 1000;
  x.drawImage(photo, 0, 0, W, H);
  /* filigrane diagonal discret sur toute la photo */
  x.save(); x.translate(W / 2, H / 2); x.rotate(-Math.PI / 6);
  x.fillStyle = "rgba(255,255,255,0.12)"; x.font = "700 " + 64 * u + 'px Poppins, "Segoe UI", Arial, sans-serif'; x.textAlign = "center"; x.textBaseline = "middle";
  var step = 180 * u, n = Math.ceil(Math.hypot(W, H) / step) + 1;
  for (var r = -n; r <= n; r++) for (var q = -4; q <= 4; q++) x.fillText("HOMLINK", q * 440 * u + (Math.abs(r) % 2 ? 220 * u : 0), r * step);
  x.restore();
  /* bandeau du bas : fiche + contact */
  var bh = Math.max(240 * u, Math.min(H * 0.34, 285 * u));
  var g = x.createLinearGradient(0, H - bh - 80 * u, 0, H - bh + 30 * u);
  g.addColorStop(0, "rgba(8,22,50,0)"); g.addColorStop(1, "rgba(8,22,50,0.94)");
  x.fillStyle = g; x.fillRect(0, H - bh - 80 * u, W, 110 * u);
  x.fillStyle = "rgba(8,22,50,0.94)"; x.fillRect(0, H - bh + 30 * u, W, bh - 30 * u);
  x.fillStyle = "#C9A24B"; x.fillRect(0, H - bh + 30 * u, W, 4 * u);
  var L = 128 * u, lx = 36 * u, ly = H - bh + 56 * u;
  if (logo) x.drawImage(logo, lx, ly, L, L);
  var tx = lx + L + 26 * u, mw = W - tx - 36 * u;
  x.textAlign = "left"; x.textBaseline = "alphabetic";
  x.fillStyle = "#FFFFFF"; brandFit(x, info.name, "700", 44 * u, mw); x.fillText(info.name, tx, ly + 38 * u);
  var sub = (info.area ? info.area + " · " : "") + (info.cat || ""); x.fillStyle = "#E6C97F"; brandFit(x, sub, "500", 30 * u, mw); x.fillText(sub, tx, ly + 78 * u);
  var price = info.price + " FCFA / nuit"; x.fillStyle = "#FFFFFF"; brandFit(x, price, "700", 46 * u, mw); x.fillText(price, tx, ly + 128 * u);
  var line = "WhatsApp " + BRAND_PHONE + "   |   " + BRAND_URL; x.fillStyle = "rgba(255,255,255,0.92)"; x.textAlign = "left";
  brandFit(x, line, "500", 27 * u, W - 72 * u); x.fillText(line, 36 * u, H - 24 * u);
  /* petit logo en haut à gauche de la photo */
  if (logo) { x.save(); x.shadowColor = "rgba(0,0,0,0.45)"; x.shadowBlur = 14 * u; x.drawImage(logo, 28 * u, 28 * u, 96 * u, 96 * u); x.restore(); }
  return c;
}
function brandBlob(photo, info, logo) {
  var c = brandCanvas(photo, info, logo);
  return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error("blob")); }, "image/jpeg", 0.88); });
}

/* Utilitaires */
const waLink = (text) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
const formatPrice = (n) => n.toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ");
const escapeHTML = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ===== Menu mobile ===== */
const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");

function setMenu(open) {
  mainNav.classList.toggle("open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
}
menuToggle.addEventListener("click", () => setMenu(!mainNav.classList.contains("open")));
mainNav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

/* ===== Catalogue ===== */
const catalogue = document.getElementById("catalogue");

const zoneOf = (l) => /^riviera/i.test(l.area || "") ? "Riviera" : /^angr/i.test(l.area || "") ? "Angré" : "Autres quartiers";
const fState = { type: "all", zone: "all", budget: "all", cat: "all" };
function renderCatalogue() {
  const [bmin, bmax] = fState.budget === "all" ? [0, Infinity] : fState.budget.split("-").map(Number);
  const items = LISTINGS.filter((l) =>
    (fState.type === "all" || l.type === fState.type) &&
    (fState.zone === "all" || zoneOf(l) === fState.zone) &&
    (fState.cat === "all" || catOf(l).name === fState.cat) &&
    l.price >= bmin && l.price < bmax);
  if (!items.length) {
    catalogue.innerHTML = `<p class="center small" style="grid-column:1/-1">Aucun logement ne correspond à ces filtres pour le moment. Changez de filtre ou écrivez-nous sur WhatsApp : nous cherchons pour vous.</p>`;
    renderFeatured([]);
    return;
  }
  catalogue.innerHTML = items.map((l) => {
    const pics = (l.photos && l.photos.length ? l.photos : (l.photo ? [l.photo] : []));
    let media = '<span class="no-photo">Photo bientôt disponible</span>';
    if (pics.length) {
      const slides = pics.map((src, i) =>
        `<img src="${escapeHTML(encodeURI(src))}" alt="${escapeHTML(l.name)} - photo ${i + 1}" ${i ? 'loading="lazy"' : ""}>`).join("");
      const nav = pics.length > 1
        ? `<button class="car-btn prev" type="button" aria-label="Photo précédente">‹</button>
           <button class="car-btn next" type="button" aria-label="Photo suivante">›</button>
           <span class="car-count" aria-hidden="true">1 / ${pics.length}</span>`
        : "";
      media = `<div class="carousel" tabindex="0" aria-label="Photos de ${escapeHTML(l.name)}"><div class="car-track">${slides}</div>${nav}</div>`;
    }
    const amenities = (l.amenities || []).map((a) => `<li>${escapeHTML(a)}</li>`).join("");
    return `
      <article class="card listing reveal visible" id="r-${SLUGS[LISTINGS.indexOf(l)]}">
        <div class="thumb t-${l.type.toLowerCase()}">
          ${media}
          <span class="type-tag">${escapeHTML(l.type)}</span>
          <span class="cat-tag cat-${catOf(l).cls}">${escapeHTML(catOf(l).name)}</span>
        </div>
        <div class="listing-body">
          <h3>${escapeHTML(l.name)}</h3>
          <p class="where">${l.area ? escapeHTML(l.area) + ", " : ""}Abidjan</p>
          <p class="price"><span>${formatPrice(l.price)}</span> FCFA / nuit</p>
          ${l.note ? `<p class="promo">${escapeHTML(l.note)}</p>` : ""}
          <ul class="amenities">${amenities}</ul>
          <div class="listing-actions">
            <button type="button" class="btn btn-gold btn-reserve" data-idx="${LISTINGS.indexOf(l)}">Réserver sur WhatsApp</button>
            <button type="button" class="btn btn-share" data-share="${LISTINGS.indexOf(l)}" aria-label="Partager ${escapeHTML(l.name)}">Partager</button>
          </div>
        </div>
      </article>`;
  }).join("");
  initCarousels();
  renderFeatured(items);
}

/* ===== Résidences à la une : une image par résidence, défilement automatique, prix bien visible ===== */
const featBox = document.getElementById("featured"), featTrack = document.getElementById("featTrack");
let featTimer = null, featPausedUntil = 0, featVisible = true;
function featStep() { const c = featTrack.querySelector(".feat-card"); return c ? c.getBoundingClientRect().width + 14 : 280; }
function renderFeatured(items) {
  if (!featBox) return;
  if (!items.length) { featBox.hidden = true; return; }
  featBox.hidden = false;
  featTrack.innerHTML = items.map((l, n) => {
    const idx = LISTINGS.indexOf(l), pic = (l.photos && l.photos[0]) || l.photo || "", c = catOf(l);
    return `<a class="feat-card" href="#r-${SLUGS[idx]}" data-slug="${SLUGS[idx]}" aria-label="${escapeHTML(l.name)}, ${formatPrice(l.price)} FCFA par nuit">
      ${pic ? `<img src="${escapeHTML(encodeURI(pic))}" alt="${escapeHTML(l.name)}" ${n > 2 ? 'loading="lazy"' : ""}>` : '<span class="no-photo">Photo bientôt disponible</span>'}
      <span class="cat-tag cat-${c.cls}">${escapeHTML(c.name)}</span>
      <span class="feat-info"><strong>${escapeHTML(l.name)}</strong><em>${l.area ? escapeHTML(l.area) : "Abidjan"}</em></span>
      <span class="feat-price"><b>${formatPrice(l.price)}</b><small>FCFA / nuit</small></span>
    </a>`;
  }).join("");
  featTrack.scrollLeft = 0;
}
if (featTrack) {
  featTrack.addEventListener("error", (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.tried) return;
    img.dataset.tried = "1";
    const raw = decodeURI(img.getAttribute("src"));
    img.src = encodeURI(/^Images\//i.test(raw) ? raw.replace(/^Images\//i, "") : "Images/" + raw);
  }, true);
  featTrack.addEventListener("click", (e) => {
    const a = e.target.closest(".feat-card"); if (!a) return;
    e.preventDefault();
    const el = document.getElementById("r-" + a.dataset.slug);
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("is-target"); setTimeout(() => el.classList.remove("is-target"), 4500); }
    track("clic_a_la_une", { residence: a.getAttribute("aria-label") });
  });
  const pauseFeat = () => { featPausedUntil = Date.now() + 8000; };
  ["pointerdown", "touchstart", "wheel", "keydown", "focusin"].forEach((ev) => featTrack.addEventListener(ev, pauseFeat, { passive: true }));
  featTrack.addEventListener("mouseenter", () => { featPausedUntil = Date.now() + 1e9; });
  featTrack.addEventListener("mouseleave", () => { featPausedUntil = Date.now() + 2000; });
  featBox.querySelector(".prev").addEventListener("click", () => { pauseFeat(); featTrack.scrollBy({ left: -featStep(), behavior: "smooth" }); });
  featBox.querySelector(".next").addEventListener("click", () => { pauseFeat(); featTrack.scrollBy({ left: featStep(), behavior: "smooth" }); });
  if ("IntersectionObserver" in window) new IntersectionObserver((en) => { featVisible = en[0].isIntersecting; }, { threshold: 0.25 }).observe(featBox);
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    featTimer = setInterval(() => {
      if (document.hidden || !featVisible || Date.now() < featPausedUntil || featBox.hidden) return;
      const max = featTrack.scrollWidth - featTrack.clientWidth;
      if (featTrack.scrollLeft >= max - 4) featTrack.scrollTo({ left: 0, behavior: "smooth" });
      else featTrack.scrollBy({ left: featStep(), behavior: "smooth" });
    }, 3200);
  }
}

/* ===== Carrousel photos : défilement intelligent =====
   - défile tout seul, seulement quand la carte est visible à l'écran
   - s'arrête au survol, au toucher, au clavier ; reprend après 8 s sans action
   - ne défile pas si l'onglet est caché ou si l'appareil demande moins d'animations
   - revient à la première photo après la dernière */
const AUTO_DELAY = 3500;
const IDLE_RESUME = 8000;
let carouselTimers = [];
let carouselObserver = null;

function initCarousels() {
  carouselTimers.forEach(clearInterval);
  carouselTimers = [];
  if (carouselObserver) carouselObserver.disconnect();
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const visibleSet = new WeakSet();
  carouselObserver = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((en) => { en.isIntersecting ? visibleSet.add(en.target) : visibleSet.delete(en.target); });
      }, { threshold: 0.6 })
    : null;

  catalogue.querySelectorAll(".carousel").forEach((car) => {
    const track = car.querySelector(".car-track");
    const imgs = track.querySelectorAll("img");
    const count = car.querySelector(".car-count");
    if (!count) return;
    let paused = false;
    let lastUser = 0;

    const current = () => Math.round(track.scrollLeft / track.clientWidth);
    const goTo = (i) => {
      const n = imgs.length;
      const target = (i + n) % n;
      const wrap = Math.abs(target - current()) > 1;
      if (imgs[target]) imgs[target].loading = "eager";
      if (imgs[(target + 1) % n]) imgs[(target + 1) % n].loading = "eager";
      track.scrollTo({ left: target * track.clientWidth, behavior: wrap ? "auto" : "smooth" });
    };
    const go = (dir) => goTo(current() + dir);
    const touched = () => { lastUser = Date.now(); };

    car.querySelector(".prev").addEventListener("click", () => { touched(); go(-1); });
    car.querySelector(".next").addEventListener("click", () => { touched(); go(1); });
    car.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { touched(); go(-1); }
      if (e.key === "ArrowRight") { touched(); go(1); }
    });
    ["pointerdown", "touchstart", "wheel"].forEach((ev) => car.addEventListener(ev, touched, { passive: true }));
    car.addEventListener("mouseenter", () => { paused = true; });
    car.addEventListener("mouseleave", () => { paused = false; touched(); });
    car.addEventListener("focusin", () => { paused = true; });
    car.addEventListener("focusout", () => { paused = false; });
    track.addEventListener("scroll", () => {
      const i = current() + 1;
      count.textContent = `${i} / ${imgs.length}`;
    }, { passive: true });

    if (carouselObserver) carouselObserver.observe(car);
    if (!reduce) {
      const delay = AUTO_DELAY + Math.floor(Math.random() * 900); // les cartes ne changent pas toutes en même temps
      carouselTimers.push(setInterval(() => {
        if (document.hidden || paused) return;
        if (carouselObserver && !visibleSet.has(car)) return;
        if (Date.now() - lastUser < IDLE_RESUME) return;
        go(1);
      }, delay));
    }
  });
}

/* Si une photo ne charge pas, on essaie l'autre emplacement (avec ou sans dossier Images) */
catalogue.addEventListener("error", (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || img.dataset.tried) return;
  img.dataset.tried = "1";
  const raw = decodeURI(img.getAttribute("src"));
  const alt = /^Images\//i.test(raw) ? raw.replace(/^Images\//i, "") : "Images/" + raw;
  img.src = encodeURI(alt);
}, true);

document.querySelectorAll(".filter").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach((b) => {
      b.classList.remove("is-active");
      b.setAttribute("aria-pressed", "false");
    });
    btn.classList.add("is-active");
    btn.setAttribute("aria-pressed", "true");
    fState.type = btn.dataset.filter;
    renderCatalogue();
  });
});
const zoneSel = document.getElementById("filterZone"), budgetSel = document.getElementById("filterBudget");
[...new Set(LISTINGS.map(zoneOf))].forEach((z) => zoneSel.insertAdjacentHTML("beforeend", `<option value="${escapeHTML(z)}">${escapeHTML(z)}</option>`));
zoneSel.addEventListener("change", () => { fState.zone = zoneSel.value; renderCatalogue(); });
budgetSel.addEventListener("change", () => { fState.budget = budgetSel.value; renderCatalogue(); });

/* Barre des catégories (aussi des filtres) */
const catBox = document.getElementById("catPills");
function renderCatCards() {
  if (!catBox) return;
  const pill = (name, cls, label, n, on) => `<button type="button" class="cat-pill-btn cat-${cls}${on ? " is-active" : ""}" data-cat="${escapeHTML(name)}" aria-pressed="${on}"><i aria-hidden="true"></i>${escapeHTML(label)}<span>${n}</span></button>`;
  catBox.innerHTML = pill("all", "toutes", "Toutes", LISTINGS.length, fState.cat === "all") +
    CATS.map((c) => pill(c.name, c.cls, c.name, LISTINGS.filter((l) => catOf(l).name === c.name).length, fState.cat === c.name)).join("");
  const cur = CATS.find((c) => c.name === fState.cat);
  const def = document.getElementById("catDef");
  if (def) def.innerHTML = cur ? `<strong>${escapeHTML(cur.name)}</strong> : ${escapeHTML(cur.def)}` : "Touchez une catégorie pour voir seulement ces résidences.";
  const lg = document.getElementById("catLegend");
  if (lg && !lg.children.length) lg.innerHTML = CATS.map((c) => `<li><b class="cat-${c.cls}">${escapeHTML(c.name)}</b> ${escapeHTML(c.def)}</li>`).join("");
}
if (catBox) catBox.addEventListener("click", (e) => {
  const b = e.target.closest("[data-cat]"); if (!b) return;
  fState.cat = (b.dataset.cat === fState.cat) ? "all" : b.dataset.cat;
  renderCatCards(); renderCatalogue();
  track("filtre_categorie", { categorie: fState.cat });
});
renderCatCards();
renderCatalogue();

/* Partager une résidence : lien précis (aperçu avec photo dans WhatsApp) */
function flashMsg(msg) {
  let t = document.getElementById("flashMsg");
  if (!t) { t = document.createElement("div"); t.id = "flashMsg"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add("show");
  clearTimeout(flashMsg._t); flashMsg._t = setTimeout(() => t.classList.remove("show"), 2600);
}
/* Fenêtre de partage : le lien, ou les photos avec logo + fiche + lien incrustés */
let shareSheet = null, shareOpener = null;
function closeShare() { if (shareSheet) { shareSheet.remove(); shareSheet = null; if (shareOpener) shareOpener.focus(); } }
async function loadPhotoFor(src) {
  try { return await loadImage(encodeURI(src)); } catch (e) { return await loadImage("Images/" + encodeURI(src)); }
}
function shareInfo(l) { const c = catOf(l); return { name: l.name, area: l.area || "", price: formatPrice(l.price), cat: c.name }; }
async function sharePhotos(i, status) {
  const l = LISTINGS[i], url = shareUrl(SLUGS[i]), text = `${l.name}${l.area ? " - " + l.area : ""} : ${formatPrice(l.price)} FCFA / nuit. HOMLINK ${url}`;
  const pics = (l.photos && l.photos.length ? l.photos : (l.photo ? [l.photo] : [])).slice(0, 8);
  if (!pics.length) { status.textContent = "Pas encore de photo pour cette résidence."; return; }
  const logo = await loadImage(new URL("logo-icone.png", location.href).href).catch(() => null);
  const files = [];
  for (let n = 0; n < pics.length; n++) {
    status.textContent = `Préparation des photos ${n + 1} / ${pics.length}...`;
    try {
      const img = await loadPhotoFor(pics[n]);
      const blob = await brandBlob(img, shareInfo(l), logo);
      files.push(new File([blob], `homlink-${SLUGS[i]}-${n + 1}.jpg`, { type: "image/jpeg" }));
    } catch (err) { /* photo ignorée */ }
  }
  if (!files.length) { status.textContent = "Impossible de préparer les photos. Réessayez."; return; }
  track("partage_photos", { residence: l.name, nb: files.length });
  if (navigator.canShare && navigator.canShare({ files })) {
    try { await navigator.share({ files, title: l.name, text }); status.textContent = ""; return; }
    catch (err) { if (err && err.name === "AbortError") { status.textContent = ""; return; } }
  }
  files.forEach((f, n) => { setTimeout(() => { const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }, n * 400); });
  status.textContent = "Photos enregistrées sur votre appareil. Envoyez-les depuis votre galerie.";
}
async function shareLinkOnly(i, status) {
  const l = LISTINGS[i], url = shareUrl(SLUGS[i]);
  const text = `${l.name}${l.area ? " - " + l.area : ""} : ${formatPrice(l.price)} FCFA / nuit. HOMLINK`;
  track("partage_residence", { residence: l.name });
  if (navigator.share) { try { await navigator.share({ title: l.name, text, url }); return; } catch (err) { if (err && err.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(url); closeShare(); flashMsg("Lien copié. Collez-le dans WhatsApp."); }
  catch (err) { window.prompt("Copiez ce lien :", url); }
}
function openShare(i, opener) {
  closeShare(); shareOpener = opener;
  const l = LISTINGS[i];
  shareSheet = document.createElement("div");
  shareSheet.className = "share-sheet"; shareSheet.setAttribute("role", "dialog"); shareSheet.setAttribute("aria-modal", "true"); shareSheet.setAttribute("aria-label", "Partager " + l.name);
  shareSheet.innerHTML = `<div class="share-box">
    <h3>Partager cette résidence</h3>
    <p class="share-name">${escapeHTML(l.name)}</p>
    <button type="button" class="btn btn-gold" data-act="link">Partager le lien</button>
    <button type="button" class="btn btn-share-photos" data-act="photos">Partager les photos avec la fiche HOMLINK</button>
    <p class="share-note">Sur ces photos, le logo HOMLINK, la fiche (nom, quartier, prix) et le lien sont incrustés dans l'image : ils ne peuvent pas être retirés.</p>
    <p class="share-status" role="status"></p>
    <button type="button" class="share-close" data-act="close">Fermer</button>
  </div>`;
  document.body.appendChild(shareSheet);
  const status = shareSheet.querySelector(".share-status");
  shareSheet.addEventListener("click", (e) => {
    if (e.target === shareSheet) return closeShare();
    const b = e.target.closest("[data-act]"); if (!b) return;
    if (b.dataset.act === "close") closeShare();
    else if (b.dataset.act === "link") shareLinkOnly(i, status);
    else if (b.dataset.act === "photos") { b.disabled = true; sharePhotos(i, status).finally(() => { b.disabled = false; }); }
  });
  shareSheet.querySelector("[data-act=link]").focus();
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && shareSheet) closeShare(); });
catalogue.addEventListener("click", (e) => {
  const b = e.target.closest("[data-share]"); if (!b) return;
  openShare(+b.dataset.share, b);
});

/* Lien direct vers une résidence (?r=...) */
(function () {
  const r = new URLSearchParams(location.search).get("r");
  if (!r) return;
  const i = SLUGS.indexOf(r); if (i < 0) return;
  fState.type = "all"; fState.zone = "all"; fState.budget = "all"; fState.cat = "all";
  renderCatCards(); renderCatalogue();
  setTimeout(() => {
    const el = document.getElementById("r-" + r); if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("is-target");
    track("ouverture_lien_residence", { residence: LISTINGS[i].name });
  }, 350);
})();

/* ===== Fenêtre de réservation : questions avant WhatsApp ===== */
const resaModal = document.getElementById("resaModal");
const resaForm = document.getElementById("resaForm");
const resaPers = document.getElementById("resaPers");
const resaIn = document.getElementById("resaIn");
const resaOut = document.getElementById("resaOut");
const resaSummary = document.getElementById("resaSummary");
let resaListing = null;
let resaOpener = null;

const pad2 = (n) => String(n).padStart(2, "0");
const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const isoToUTC = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const utcToIso = (t) => { const d = new Date(t); return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`; };
const frDate = (iso) => iso.split("-").reverse().join("/");
const nightsBetween = (a, b) => Math.round((isoToUTC(b) - isoToUTC(a)) / 86400000);

function resaError(id, msg) {
  const el = document.getElementById(id + "-error");
  const input = document.getElementById(id);
  if (el) el.textContent = msg;
  input.closest(".field").classList.toggle("invalid", Boolean(msg));
  input.setAttribute("aria-invalid", msg ? "true" : "false");
  return !msg;
}

function updateResaSummary() {
  if (resaIn.value) resaError("resaIn", "");
  if (resaOut.value) resaError("resaOut", "");
  if (resaIn.value) resaOut.min = utcToIso(isoToUTC(resaIn.value) + 86400000);
  if (resaIn.value && resaOut.value && resaOut.value <= resaIn.value) resaOut.value = "";
  if (resaIn.value && resaOut.value) {
    const n = nightsBetween(resaIn.value, resaOut.value);
    const total = resaListing ? n * resaListing.price : 0;
    resaSummary.textContent = `Durée du séjour : ${n} nuit${n > 1 ? "s" : ""}` +
      (resaListing ? ` · estimation ${formatPrice(total)} FCFA (à confirmer par HOMLINK)` : "");
  } else {
    resaSummary.textContent = "Choisissez vos dates pour voir la durée du séjour.";
  }
}

function openResa(listing, opener) {
  resaListing = listing;
  resaOpener = opener || null;
  document.getElementById("resaSub").textContent =
    `${listing.name}${listing.area ? " · " + listing.area : ""} · ${formatPrice(listing.price)} FCFA / nuit`;
  resaForm.reset();
  ["resaPers", "resaIn", "resaOut"].forEach((id) => resaError(id, ""));
  const today = isoToday();
  resaIn.min = today;
  resaOut.min = utcToIso(isoToUTC(today) + 86400000);
  updateResaSummary();
  resaModal.hidden = false;
  document.body.classList.add("modal-open");
  resaPers.focus();
}

function closeResa() {
  resaModal.hidden = true;
  document.body.classList.remove("modal-open");
  if (resaOpener) resaOpener.focus();
}

catalogue.addEventListener("click", (e) => {
  const btn = e.target.closest(".btn-reserve");
  if (!btn) return;
  const listing = LISTINGS[Number(btn.dataset.idx)];
  if (listing) { track("reserve_click", { logement: listing.name, prix: listing.price }); openResa(listing, btn); }
});
document.getElementById("resaClose").addEventListener("click", closeResa);
resaModal.addEventListener("click", (e) => { if (e.target === resaModal) closeResa(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !resaModal.hidden) closeResa(); });
resaIn.addEventListener("change", updateResaSummary);
resaOut.addEventListener("change", updateResaSummary);
resaPers.addEventListener("change", () => resaError("resaPers", ""));

resaForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const today = isoToday();
  const okPers = resaError("resaPers", resaPers.value ? "" : "Indiquez le nombre de personnes.");
  const okIn = resaError("resaIn", !resaIn.value ? "Choisissez la date d'entrée." : (resaIn.value < today ? "La date d'entrée est déjà passée." : ""));
  const okOut = resaError("resaOut", !resaOut.value ? "Choisissez la date de sortie." : (resaIn.value && resaOut.value <= resaIn.value ? "La sortie doit être après l'entrée." : ""));
  if (!(okPers && okIn && okOut)) {
    const first = resaForm.querySelector('[aria-invalid="true"]');
    if (first) first.focus();
    return;
  }
  const l = resaListing;
  const n = nightsBetween(resaIn.value, resaOut.value);
  const lines = [
    "Bonjour HOMLINK, je souhaite réserver :",
    `Logement : ${l.name} (${l.type}${l.area ? ", " + l.area : ""})`,
    `Nombre de personnes : ${resaPers.value}`,
    `Date d'entrée : ${frDate(resaIn.value)}`,
    `Date de sortie : ${frDate(resaOut.value)}`,
    `Durée du séjour : ${n} nuit${n > 1 ? "s" : ""}`,
    `Prix indicatif : ${formatPrice(l.price)} FCFA / nuit (estimation ${formatPrice(n * l.price)} FCFA)`,
    "Pouvez-vous confirmer la disponibilité et le tarif ? Merci."
  ];
  track("reserve_submit", { logement: l.name, nuits: n });
  window.open(waLink(lines.join("\n")), "_blank", "noopener");
  closeResa();
});

/* ===== Formulaire propriétaire (validation) ===== */
const form = document.getElementById("partnerForm");
const successMsg = document.getElementById("formSuccess");

function setError(id, message) {
  const input = document.getElementById(id);
  const error = document.getElementById(`${id}-error`);
  const field = input.closest(".field");
  if (error) error.textContent = message;
  if (field) field.classList.toggle("invalid", Boolean(message));
  input.setAttribute("aria-invalid", message ? "true" : "false");
  return !message;
}

function validate() {
  const nom = form.nom.value.trim();
  const tel = form.tel.value.replace(/[\s.\-()]/g, "");
  const email = form.email.value.trim();
  const quartier = form.quartier.value.trim();

  const results = [
    setError("nom", nom.length >= 3 ? "" : "Veuillez saisir votre nom complet."),
    setError("tel", /^(\+?225)?\d{10}$/.test(tel) ? "" : "Numéro invalide (10 chiffres, ex : 0700000000)."),
    setError("email", !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "" : "Adresse e-mail invalide."),
    setError("quartier", quartier.length >= 2 ? "" : "Indiquez le quartier du logement."),
    setError("type", form.type.value ? "" : "Choisissez un type de logement."),
    setError("consent", form.consent.checked ? "" : "Votre accord est nécessaire.")
  ];
  return results.every(Boolean);
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  successMsg.hidden = true;

  if (!validate()) {
    const firstInvalid = form.querySelector('[aria-invalid="true"]');
    if (firstInvalid) firstInvalid.focus();
    return;
  }

  const lines = [
    "Bonjour HOMLINK, je souhaite devenir partenaire.",
    `Nom : ${form.nom.value.trim()}`,
    `Téléphone : ${form.tel.value.trim()}`,
    form.email.value.trim() ? `E-mail : ${form.email.value.trim()}` : null,
    `Quartier : ${form.quartier.value.trim()}`,
    `Type de logement : ${form.type.value}`,
    form.message.value.trim() ? `Message : ${form.message.value.trim()}` : null
  ].filter(Boolean);

  track("contact_submit");
  window.open(waLink(lines.join("\n")), "_blank", "noopener");
  successMsg.hidden = false;
  form.reset();
});

// Efface l'erreur dès que l'utilisateur corrige un champ
form.querySelectorAll("input, select, textarea").forEach((el) => {
  el.addEventListener("input", () => { if (el.id && document.getElementById(`${el.id}-error`)) setError(el.id, ""); });
});

/* ===== Animations au défilement ===== */
const revealEls = document.querySelectorAll(".reveal:not(.visible)");
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add("visible"); io.unobserve(entry.target); }
    });
  }, { threshold: 0.12 });
  revealEls.forEach((el) => io.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("visible"));
}

/* ===== Année du pied de page ===== */
document.getElementById("year").textContent = new Date().getFullYear();

/*@end @*/
