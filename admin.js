/* HOMLINK Admin : ajoute / modifie des résidences et des photos.
   Fonctionne sans serveur : tout est enregistré dans le dépôt GitHub du site (un seul commit par publication). */
"use strict";
const $ = (s, r = document) => r.querySelector(s);
const LS = "homlinkAdminCfg";
const DEFAULT_REPO = "kassyndraman99-lab/homlink";
const TYPES = ["Studio", "Appartement", "Villa"];
const BASE_AMENITIES = ["Wi-Fi", "Climatisation", "TV", "Netflix et Canal+", "Cuisine équipée", "Chauffe-eau", "Piscine", "Jacuzzi", "Parking", "Sécurité", "Groupe électrogène", "Café offert"];
const MAX_SIDE = 1400, JPG_Q = 0.82;

let cfg = null;          // { token, repo, branch }
let data = { header: "", items: [], sha: "" };
let edit = null;         // { index|null, item, photos:[{kind:"old"|"new", name, blob?, url}] }

try { cfg = JSON.parse(localStorage.getItem(LS) || "null"); } catch (e) { cfg = null; }

/* ---------- utilitaires ---------- */
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function toast(msg, kind) { const t = $("#toast"); t.textContent = msg; t.className = kind || ""; t.style.display = "block"; clearTimeout(toast._t); toast._t = setTimeout(() => (t.style.display = "none"), kind === "err" ? 7000 : 3500); }
function slug(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "logement"; }
function fmtPrice(n) { return Number(n || 0).toLocaleString("fr-FR").replace(/ | /g, " ") + " FCFA / nuit"; }
function b64ToText(b64) { const bin = atob(b64.replace(/\s/g, "")); return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))); }
function textToB64(t) { const b = new TextEncoder().encode(t); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
function blobToB64(blob) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = rej; r.readAsDataURL(blob); }); }

/* ---------- API GitHub ---------- */
async function gh(path, opt = {}) {
  const r = await fetch("https://api.github.com/repos/" + cfg.repo + path, {
    method: opt.method || "GET",
    headers: { Authorization: "Bearer " + cfg.token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(opt.body ? { "Content-Type": "application/json" } : {}) },
    body: opt.body ? JSON.stringify(opt.body) : undefined,
    cache: "no-store",
  });
  if (!r.ok) {
    let m = ""; try { m = (await r.json()).message || ""; } catch (e) {}
    const err = new Error(m || "Erreur " + r.status); err.status = r.status; throw err;
  }
  return r.json();
}
function explain(e) {
  if (e.status === 401) return "Jeton refusé ou expiré. Déconnectez-vous et créez un nouveau jeton.";
  if (e.status === 403 || e.status === 404) return "Le jeton n'a pas le droit d'écrire dans le dépôt (permission « Contents : Read and write »).";
  if (e.status === 409 || e.status === 422) return "Le site a changé pendant votre travail. Rechargez la liste puis recommencez.";
  if (!navigator.onLine || /fetch/i.test(e.message)) return "Pas de connexion internet.";
  return e.message;
}

/* ---------- lecture / écriture de logements.js ---------- */
async function loadData() {
  const f = await gh("/contents/logements.js?ref=" + encodeURIComponent(cfg.branch));
  const text = b64ToText(f.content);
  const i = text.indexOf("var LOGEMENTS");
  if (i < 0) throw new Error("Fichier logements.js non reconnu.");
  const items = new Function(text.slice(i) + "\n;return LOGEMENTS;")();
  let catDef = {};
  try { const c = await gh("/contents/categories.js?ref=" + encodeURIComponent(cfg.branch)); catDef = new Function(b64ToText(c.content) + "\n;return CATEGORIES_DEFAUT;")() || {}; } catch (e) { catDef = {}; }
  data = { header: text.slice(0, i), items, sha: f.sha, catDef };
}
function fmtItem(it) {
  const order = ["name", "type", "cat", "area", "price", "note", "amenities", "photos"];
  const keys = order.filter((k) => it[k] !== undefined && it[k] !== "" && !(Array.isArray(it[k]) && !it[k].length && k !== "photos")).concat(Object.keys(it).filter((k) => !order.includes(k)));
  return "{ " + keys.map((k) => k + ": " + JSON.stringify(it[k])).join(", ") + " }";
}
function serialize() { return data.header + "var LOGEMENTS = [\n" + data.items.map((it) => "  " + fmtItem(it)).join(",\n") + "\n];\n"; }

/* ---------- photos ---------- */
async function compress(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Photo illisible"))), "image/jpeg", JPG_Q));
}
function usedNames() { const s = new Set(); data.items.forEach((it) => (it.photos || []).forEach((p) => s.add(p.toLowerCase()))); return s; }
const BASE = location.origin + location.pathname.replace(/\/admin(\/(index\.html)?)?$/, "/");
function oldSrc(name) { return BASE + name; }
/* ===== partage : identifiants et pages de partage (code commun site / admin) ===== */
var SITE_URL = BASE;
function slugify(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "logement"; }
function slugsOf(items) {
  var seen = {};
  return items.map(function (it) {
    var base = slugify(it.name + (it.area ? " " + it.area : "")), s = base, n = 1;
    while (seen[s]) { n++; s = base + "-" + n; }
    seen[s] = 1; return s;
  });
}
function escAttr(s) { return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function priceFr(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }
/* paths : ensemble des fichiers du dépôt (facultatif) pour retrouver une photo à la racine ou dans Images/ */
function sharePageHtml(it, slug, cat, paths, cover) {
  var title = it.name + (it.area ? " - " + it.area : "") + " | " + priceFr(it.price) + " FCFA par nuit";
  var desc = (cat ? "Catégorie " + cat + ". " : "") + "Logement meublé à Abidjan. Écrivez-nous sur WhatsApp pour confirmer la disponibilité et le tarif.";
  var photo = (it.photos && it.photos[0]) || "";
  if (photo && paths && !paths.has(photo) && paths.has("Images/" + photo)) photo = "Images/" + photo;
  var img = cover ? SITE_URL + "partage/" + slug + ".jpg" : photo ? SITE_URL + encodeURI(photo) : SITE_URL + "apple-touch-icon.png";
  var url = SITE_URL + "partage/" + slug + ".html", target = "../?r=" + slug;
  return '<!doctype html>\n<html lang="fr"><head><meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
    "<title>" + escAttr(title) + "</title>\n" +
    '<meta name="description" content="' + escAttr(desc) + '">\n' +
    '<meta property="og:type" content="website"><meta property="og:site_name" content="HOMLINK">\n' +
    '<meta property="og:title" content="' + escAttr(title) + '">\n' +
    '<meta property="og:description" content="' + escAttr(desc) + '">\n' +
    '<meta property="og:image" content="' + escAttr(img) + '">\n' +
    '<meta property="og:url" content="' + escAttr(url) + '"><meta property="og:locale" content="fr_FR">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<link rel="canonical" href="' + escAttr(url) + '">\n' +
    '<meta http-equiv="refresh" content="0;url=' + target + '">\n' +
    "<script>location.replace(" + JSON.stringify(target) + ");</script>\n" +
    '<style>body{font-family:system-ui,sans-serif;background:#0B2A5B;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px}a{color:#E6C97F}</style>\n' +
    '</head><body><p>HOMLINK<br>Ouverture de la résidence...<br><a href="' + target + '">Cliquez ici si rien ne se passe</a></p></body></html>\n';
}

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

async function loadPhotoAdmin(name) { try { return await loadImage(BASE + encodeURI(name)); } catch (e) { return await loadImage(BASE + "Images/" + encodeURI(name)); } }
async function brandedBlobFor(it, cat, photoImg) {
  const logo = await loadImage(BASE + "logo-icone.png").catch(() => null);
  return brandBlob(photoImg, { name: it.name, area: it.area || "", price: priceFr(it.price), cat }, logo);
}
async function sharePhotosAdmin(i) {
  const it = data.items[i], sl = slugsOf(data.items)[i], cat = catOfItem(it, i), pics = (it.photos || []).slice(0, 8), files = [];
  if (!pics.length) return toast("Pas de photo pour cette résidence.", "err");
  for (let n = 0; n < pics.length; n++) {
    toast("Préparation des photos " + (n + 1) + " / " + pics.length + "...");
    try { const b = await brandedBlobFor(it, cat, await loadPhotoAdmin(pics[n])); files.push(new File([b], "homlink-" + sl + "-" + (n + 1) + ".jpg", { type: "image/jpeg" })); } catch (e) {}
  }
  if (!files.length) return toast("Impossible de préparer les photos.", "err");
  const text = it.name + " : " + fmtPrice(it.price) + ". HOMLINK " + shareLink(sl);
  if (navigator.canShare && navigator.canShare({ files })) { try { await navigator.share({ files, title: it.name, text }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  files.forEach((f, n) => setTimeout(() => { const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }, n * 400));
  toast("Photos enregistrées sur l'appareil.");
}
const CAT_NAMES = ["Standard", "Confort", "Haut standing", "Luxe"];
const CAT_DEF = {
  "Standard": "Logement simple, propre et fonctionnel.",
  "Confort": "Logement bien équipé, avec un bon niveau de confort.",
  "Haut standing": "Logement moderne, élégant, avec des équipements et des finitions de qualité supérieure.",
  "Luxe": "Prestations haut de gamme, équipements premium et services exclusifs."
};
function catOfItem(it, i) { const v = it.cat || (data.catDef || {})[slugsOf(data.items)[i]]; return CAT_NAMES.includes(v) ? v : "Confort"; }
function shareLink(slug) { return BASE + "partage/" + slug + ".html"; }
async function repoPaths() {
  try { const t = await gh("/git/trees/" + encodeURIComponent(cfg.branch) + "?recursive=1"); return new Set((t.tree || []).map((x) => x.path)); }
  catch (e) { return new Set(); }
}
async function shareIt(slug, name, price) {
  const url = shareLink(slug), text = name + " : " + fmtPrice(price) + ". HOMLINK";
  if (navigator.share) { try { await navigator.share({ title: name, text, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(url); toast("Lien copié. Collez-le dans WhatsApp."); } catch (e) { window.prompt("Copiez ce lien :", url); }
}

/* ---------- écrans ---------- */
function setWho() { $("#who").textContent = cfg ? cfg.repo.split("/")[0] : ""; }

function viewLogin(msg) {
  setWho();
  $("#app").innerHTML = `
  <h1>Connexion</h1>
  <p class="hint">Cette application modifie votre site HOMLINK depuis votre téléphone. Il faut un « jeton » GitHub, à créer une seule fois.</p>
  <div class="card">
    <h2 style="margin-top:0">Créer le jeton (une seule fois)</h2>
    <ol class="steps">
      <li>Ouvrez <code>github.com</code> et connectez-vous.</li>
      <li>Votre photo en haut à droite, puis <code>Settings</code>, tout en bas <code>Developer settings</code>.</li>
      <li><code>Personal access tokens</code>, puis <code>Fine-grained tokens</code>, puis <code>Generate new token</code>.</li>
      <li>Nom : <code>HOMLINK Admin</code>. Expiration : 1 an.</li>
      <li><code>Only select repositories</code> : choisissez <code>homlink</code>.</li>
      <li><code>Permissions</code>, <code>Repository permissions</code>, <code>Contents</code> : <code>Read and write</code>.</li>
      <li>Cliquez <code>Generate token</code>, copiez le texte qui commence par <code>github_pat_</code> et collez-le ci-dessous.</li>
    </ol>
  </div>
  ${msg ? `<p class="hint" style="color:var(--red)">${esc(msg)}</p>` : ""}
  <div class="card">
    <label for="tk">Jeton GitHub</label><input id="tk" type="password" autocomplete="off" autocapitalize="off" placeholder="github_pat_...">
    <label for="rp">Dépôt du site</label><input id="rp" type="text" value="${esc((cfg && cfg.repo) || DEFAULT_REPO)}" autocapitalize="off">
    <label for="br">Branche</label><input id="br" type="text" value="${esc((cfg && cfg.branch) || "main")}" autocapitalize="off">
    <div class="row" style="margin-top:16px"><button class="btn gold grow" id="go">Se connecter</button></div>
    <p class="hint" style="margin-top:10px">Le jeton reste uniquement sur cet appareil. Ne le partagez jamais.</p>
  </div>`;
  $("#go").onclick = async () => {
    const token = $("#tk").value.trim(), repo = $("#rp").value.trim(), branch = $("#br").value.trim() || "main";
    if (!token || !/^[^/\s]+\/[^/\s]+$/.test(repo)) return toast("Entrez le jeton et le dépôt (nom/depot).", "err");
    cfg = { token, repo, branch }; $("#go").disabled = true; $("#go").textContent = "Vérification...";
    try { await loadData(); localStorage.setItem(LS, JSON.stringify(cfg)); viewList(); }
    catch (e) { cfg = null; viewLogin(explain(e)); }
  };
}

function viewList(flash) {
  setWho();
  const items = data.items;
  $("#app").innerHTML = `
  ${flash ? `<div class="ok-box">${esc(flash)}</div>` : ""}
  <div class="row"><h1 class="grow">Résidences (${items.length})</h1></div>
  <div class="row" style="margin-bottom:12px">
    <a class="btn line sm" href="${BASE}" target="_blank" rel="noopener">Voir le site</a>
    <button class="btn line sm" id="reload">Actualiser</button>
    <button class="btn line sm" id="mklinks">Créer les liens de partage</button>
    <button class="btn line sm" id="logout">Se déconnecter</button>
  </div>
  ${items.length ? items.map((it, i) => `
  <div class="card item">
    <img class="thumb" data-i="${i}" alt="" src="${esc(it.photos && it.photos[0] ? oldSrc(it.photos[0]) : "icon-192.png")}">
    <div class="grow">
      <h3>${esc(it.name)}</h3>
      <small>${esc(it.type)}${it.area ? " · " + esc(it.area) : ""} · ${(it.photos || []).length} photo(s)</small>
      <span class="cat-pill c-${slugify(catOfItem(it, i))}">${esc(catOfItem(it, i))}</span>
      <div class="price">${fmtPrice(it.price)}</div>
      <div class="actions">
        <button class="btn gold sm" data-edit="${i}">Modifier</button>
        <button class="btn line sm" data-share="${i}">Partager le lien</button>
        <button class="btn line sm" data-sp="${i}">Photos avec fiche</button>
        ${i > 0 ? `<button class="btn line sm" data-first="${i}">Mettre en premier</button>` : ""}
        <button class="btn red sm" data-del="${i}">Supprimer</button>
      </div>
    </div>
  </div>`).join("") : `<div class="empty">Aucune résidence pour le moment.</div>`}
  <div class="sticky"><button class="btn gold" id="add">Ajouter une résidence</button></div>`;
  document.querySelectorAll(".thumb").forEach((im) => { im.onerror = () => { const s = im.getAttribute("src"); if (!im.dataset.t) { im.dataset.t = 1; im.src = s.replace(BASE, BASE + "Images/"); } }; });
  $("#add").onclick = () => startEdit(null);
  $("#reload").onclick = async () => { try { await loadData(); viewList("Liste actualisée."); } catch (e) { toast(explain(e), "err"); } };
  $("#logout").onclick = () => { if (confirm("Se déconnecter de cet appareil ?")) { localStorage.removeItem(LS); cfg = null; viewLogin(); } };
  $("#mklinks").onclick = makeAllLinks;
  document.querySelectorAll("[data-share]").forEach((b) => (b.onclick = () => { const i = +b.dataset.share; shareIt(slugsOf(data.items)[i], data.items[i].name, data.items[i].price); }));
  document.querySelectorAll("[data-sp]").forEach((b) => (b.onclick = async () => { b.disabled = true; try { await sharePhotosAdmin(+b.dataset.sp); } finally { b.disabled = false; } }));
  document.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => startEdit(+b.dataset.edit)));
  document.querySelectorAll("[data-first]").forEach((b) => (b.onclick = () => moveFirst(+b.dataset.first)));
  document.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => removeItem(+b.dataset.del)));
}

function startEdit(i) {
  const src = i == null ? { name: "", type: "Appartement", area: "", price: "", amenities: [], note: "", photos: [] } : JSON.parse(JSON.stringify(data.items[i]));
  edit = { index: i, item: src, cat: i == null ? "Confort" : catOfItem(data.items[i], i), photos: (src.photos || []).map((n) => ({ kind: "old", name: n, url: oldSrc(n) })) };
  viewForm();
}

function viewForm() {
  const it = edit.item;
  const allAm = [...new Set([...BASE_AMENITIES, ...data.items.flatMap((x) => x.amenities || []), ...(it.amenities || [])])];
  const areas = [...new Set(data.items.map((x) => x.area).filter(Boolean))];
  $("#app").innerHTML = `
  <h1>${edit.index == null ? "Nouvelle résidence" : "Modifier la résidence"}</h1>
  <div class="card">
    <label for="f-name">Nom de l'annonce</label><input id="f-name" type="text" value="${esc(it.name)}" placeholder="Ex : Appartement 4 pièces avec piscine">
    <label for="f-type">Type</label><select id="f-type">${TYPES.map((t) => `<option ${t === it.type ? "selected" : ""}>${t}</option>`).join("")}</select>
    <label for="f-cat">Catégorie</label><select id="f-cat">${CAT_NAMES.map((c) => `<option ${c === edit.cat ? "selected" : ""}>${c}</option>`).join("")}</select>
    <p class="hint" id="cat-hint" style="margin:6px 0 0">${esc(CAT_DEF[edit.cat])}</p>
    <label for="f-area">Quartier</label><input id="f-area" type="text" list="areas" value="${esc(it.area || "")}" placeholder="Ex : Angré 9e tranche"><datalist id="areas">${areas.map((a) => `<option value="${esc(a)}">`).join("")}</datalist>
    <label for="f-price">Prix par nuit (FCFA)</label><input id="f-price" type="number" inputmode="numeric" min="0" step="1000" value="${esc(it.price)}" placeholder="Ex : 150000">
    <label for="f-note">Mention spéciale (facultatif)</label><input id="f-note" type="text" value="${esc(it.note || "")}" placeholder="Ex : Promo décembre">
  </div>
  <div class="card">
    <label style="margin-top:0">Équipements</label>
    <div class="chips" id="chips">${allAm.map((a) => `<button type="button" class="chip ${(it.amenities || []).includes(a) ? "on" : ""}" data-a="${esc(a)}">${esc(a)}</button>`).join("")}</div>
    <div class="row" style="margin-top:10px"><input id="f-new-am" type="text" class="grow" placeholder="Autre équipement"><button class="btn line sm" id="add-am" type="button">Ajouter</button></div>
  </div>
  <div class="card">
    <label style="margin-top:0">Photos <span style="font-weight:400;color:var(--mut)">(la 1re est la photo principale)</span></label>
    <div class="photos" id="photos"></div>
    <input id="f-files" type="file" accept="image/*" multiple hidden>
  </div>
  <div class="sticky"><button class="btn line" id="cancel">Annuler</button><button class="btn gold" id="save">Publier sur le site</button></div>`;
  drawPhotos();
  $("#f-cat").onchange = () => { $("#cat-hint").textContent = CAT_DEF[$("#f-cat").value]; };
  $("#chips").onclick = (e) => { const b = e.target.closest(".chip"); if (b) b.classList.toggle("on"); };
  $("#add-am").onclick = () => { const v = $("#f-new-am").value.trim(); if (!v) return; const b = document.createElement("button"); b.type = "button"; b.className = "chip on"; b.dataset.a = v; b.textContent = v; $("#chips").appendChild(b); $("#f-new-am").value = ""; };
  $("#f-files").onchange = async (e) => {
    const files = [...e.target.files]; e.target.value = "";
    for (const f of files) {
      try { const blob = await compress(f); edit.photos.push({ kind: "new", blob, url: URL.createObjectURL(blob) }); drawPhotos(); }
      catch (err) { toast("Photo ignorée : " + f.name, "err"); }
    }
  };
  $("#cancel").onclick = () => { if (!edit.photos.some((p) => p.kind === "new") || confirm("Abandonner les photos ajoutées ?")) { edit = null; viewList(); } };
  $("#save").onclick = save;
}

function readForm() {
  const it = edit.item;
  it.name = $("#f-name").value.trim(); it.type = $("#f-type").value; it.cat = $("#f-cat").value; it.area = $("#f-area").value.trim();
  it.price = parseInt($("#f-price").value, 10); it.note = $("#f-note").value.trim();
  it.amenities = [...document.querySelectorAll("#chips .chip.on")].map((b) => b.dataset.a);
}
function drawPhotos() {
  const box = $("#photos");
  box.innerHTML = edit.photos.map((p, i) => `
  <div class="ph"><img src="${esc(p.url)}" alt="" data-i="${i}">${i === 0 ? `<span class="tag">Principale</span>` : ""}
    <div class="bar"><button type="button" data-l="${i}" aria-label="Déplacer à gauche">&larr;</button><button type="button" data-x="${i}" aria-label="Retirer">&times;</button><button type="button" data-r="${i}" aria-label="Déplacer à droite">&rarr;</button></div>
  </div>`).join("") + `<div class="add-ph" id="pick">+ Ajouter des photos</div>`;
  box.querySelectorAll("img").forEach((im) => { im.onerror = () => { if (!im.dataset.t && edit.photos[+im.dataset.i].kind === "old") { im.dataset.t = 1; im.src = BASE + "Images/" + edit.photos[+im.dataset.i].name; } }; });
  $("#pick").onclick = () => $("#f-files").click();
  box.onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const P = edit.photos; let i;
    if (b.dataset.x != null) { i = +b.dataset.x; P.splice(i, 1); }
    else if (b.dataset.l != null) { i = +b.dataset.l; if (i > 0) [P[i - 1], P[i]] = [P[i], P[i - 1]]; }
    else if (b.dataset.r != null) { i = +b.dataset.r; if (i < P.length - 1) [P[i + 1], P[i]] = [P[i], P[i + 1]]; }
    drawPhotos();
  };
}

/* ---------- publication ---------- */
async function commit(message, files, onStep) {
  const ref = await gh("/git/ref/heads/" + encodeURIComponent(cfg.branch));
  const parent = ref.object.sha;
  const pc = await gh("/git/commits/" + parent);
  const tree = [];
  let n = 0;
  for (const f of files) {
    onStep(++n, files.length);
    if (f.del) { tree.push({ path: f.path, mode: "100644", type: "blob", sha: null }); continue; }
    const content = f.blob ? await blobToB64(f.blob) : textToB64(f.text);
    const b = await gh("/git/blobs", { method: "POST", body: { content, encoding: "base64" } });
    tree.push({ path: f.path, mode: "100644", type: "blob", sha: b.sha });
  }
  const t = await gh("/git/trees", { method: "POST", body: { base_tree: pc.tree.sha, tree } });
  const c = await gh("/git/commits", { method: "POST", body: { message, tree: t.sha, parents: [parent] } });
  await gh("/git/refs/heads/" + encodeURIComponent(cfg.branch), { method: "PATCH", body: { sha: c.sha } });
}

function progress(text, pct) {
  $("#app").innerHTML = `<h1>Publication en cours</h1><div class="card"><p class="hint" id="pt">${esc(text)}</p><div class="prog"><i id="pb" style="width:${pct}%"></i></div><p class="hint">Ne fermez pas l'application.</p></div>`;
}

async function save() {
  readForm();
  const it = edit.item;
  if (!it.name) return toast("Entrez le nom de l'annonce.", "err");
  if (!(it.price > 0)) return toast("Entrez le prix par nuit.", "err");
  if (!it.amenities.length) return toast("Choisissez au moins un équipement.", "err");
  if (!edit.photos.length && !confirm("Aucune photo. Publier quand même ?")) return;
  const files = [], taken = usedNames();
  if (edit.index != null) (data.items[edit.index].photos || []).forEach((p) => taken.delete(p.toLowerCase()));
  const base = slug(it.name); let k = 0;
  const finalPhotos = edit.photos.map((p) => {
    if (p.kind === "old") return p.name;
    let name; do { k++; name = base + "-" + k + ".jpg"; } while (taken.has(name));
    taken.add(name); files.push({ path: name, blob: p.blob }); return name;
  });
  const clean = { ...it, photos: finalPhotos };
  if (!clean.note) delete clean.note; if (!clean.area) delete clean.area;
  const backup = JSON.parse(JSON.stringify(data.items));
  if (edit.index == null) data.items.push(clean); else data.items[edit.index] = clean;
  files.push({ path: "logements.js", text: serialize() });
  progress("Envoi vers le site...", 5);
  try {
    const paths = await repoPaths();
    const slugsNow = slugsOf(data.items), si = edit.index == null ? data.items.length - 1 : edit.index;
    let cover = false;
    try {
      const p0 = edit.photos[0];
      if (p0) { const im = p0.kind === "new" ? await loadImage(p0.url) : await loadPhotoAdmin(p0.name); files.push({ path: "partage/" + slugsNow[si] + ".jpg", blob: await brandedBlobFor(clean, clean.cat, im) }); cover = true; }
    } catch (e) { cover = false; }
    files.push({ path: "partage/" + slugsNow[si] + ".html", text: sharePageHtml(clean, slugsNow[si], clean.cat, paths, cover) });
    if (edit.index != null) { const old = slugsOf(backup)[edit.index]; if (old !== slugsNow[si]) ["html", "jpg"].forEach((x) => { if (paths.has("partage/" + old + "." + x)) files.push({ path: "partage/" + old + "." + x, del: true }); }); }
    await commit((edit.index == null ? "Ajout : " : "Modification : ") + it.name + " (admin)", files, (n, t) => { $("#pt").textContent = "Envoi " + n + " / " + t + "..."; $("#pb").style.width = Math.round((n / t) * 90) + "%"; });
    const wasNew = edit.index == null; edit = null;
    await loadData();
    viewList((wasNew ? "Résidence ajoutée" : "Modification enregistrée") + ". Elle sera visible sur le site dans 1 à 2 minutes.");
  } catch (e) {
    data.items = backup; viewForm(); toast(explain(e), "err");
  }
}

async function removeItem(i) {
  const it = data.items[i];
  if (!confirm("Supprimer « " + it.name + " » du site ?")) return;
  const backup = data.items.slice(); data.items.splice(i, 1);
  progress("Suppression...", 30);
  try {
    const paths = await repoPaths(), old = slugsOf(backup)[i], fl = [{ path: "logements.js", text: serialize() }];
    ["html", "jpg"].forEach((x) => { if (paths.has("partage/" + old + "." + x)) fl.push({ path: "partage/" + old + "." + x, del: true }); });
    await commit("Suppression : " + it.name + " (admin)", fl, () => {}); await loadData(); viewList("Résidence supprimée. Le site sera mis à jour dans 1 à 2 minutes."); }
  catch (e) { data.items = backup; viewList(); toast(explain(e), "err"); }
}
async function makeAllLinks() {
  if (!confirm("Créer ou mettre à jour le lien de partage de toutes les résidences ?")) return;
  progress("Préparation des liens...", 10);
  try {
    const paths = await repoPaths(), sl = slugsOf(data.items);
    const fl = [];
    for (let i = 0; i < data.items.length; i++) {
      const it = data.items[i], cat = catOfItem(it, i); let cover = false;
      $("#pt").textContent = "Fiche " + (i + 1) + " / " + data.items.length + " : " + it.name;
      try { if (it.photos && it.photos[0]) { fl.push({ path: "partage/" + sl[i] + ".jpg", blob: await brandedBlobFor(it, cat, await loadPhotoAdmin(it.photos[0])) }); cover = true; } } catch (e) {}
      fl.push({ path: "partage/" + sl[i] + ".html", text: sharePageHtml(it, sl[i], cat, paths, cover) });
      $("#pb").style.width = Math.round(((i + 1) / data.items.length) * 40) + "%";
    }
    await commit("Liens de partage des résidences (admin)", fl, (n, t) => { $("#pt").textContent = "Envoi " + n + " / " + t + "..."; $("#pb").style.width = 40 + Math.round((n / t) * 55) + "%"; });
    await loadData(); viewList("Liens de partage créés. Ils fonctionnent dans 1 à 2 minutes.");
  } catch (e) { viewList(); toast(explain(e), "err"); }
}
async function moveFirst(i) {
  const backup = data.items.slice(); const [it] = data.items.splice(i, 1); data.items.unshift(it);
  progress("Mise à jour de l'ordre...", 30);
  try { await commit("Ordre : " + it.name + " en premier (admin)", [{ path: "logements.js", text: serialize() }], () => {}); await loadData(); viewList("Ordre modifié. Visible sur le site dans 1 à 2 minutes."); }
  catch (e) { data.items = backup; viewList(); toast(explain(e), "err"); }
}

/* ---------- démarrage ---------- */
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
(async function init() {
  if (!cfg || !cfg.token) return viewLogin();
  $("#app").innerHTML = `<p class="empty">Chargement...</p>`;
  try { await loadData(); viewList(); } catch (e) { viewLogin(explain(e)); }
})();
