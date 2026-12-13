/* CYA TV - Android TV (web). Controle: setas, OK, Voltar. */
(function () {
  var C = window.CFG, API = "https://api.themoviedb.org/3", IMG = "https://image.tmdb.org/t/p/";
  var bearer = C.tmdbKey.length > 40;
  var GEN = [[28, "Ação"], [35, "Comédia"], [27, "Terror"], [878, "Ficção científica"], [16, "Animação"], [18, "Drama"], [53, "Suspense"]];
  var DEFS = [
    { title: "Em alta hoje", path: "trending/movie/day", chip: "Em alta hoje" },
    { title: "Populares", path: "movie/popular", chip: "Popular" },
    { title: "Em cartaz", path: "movie/now_playing", chip: "Em cartaz" },
    { title: "Mais bem avaliados", path: "movie/top_rated", chip: "Aclamado" },
    { title: "Em breve", path: "movie/upcoming", chip: "Em breve" }
  ];
  GEN.forEach(function (g) { DEFS.push({ title: g[1], path: "discover/movie", q: { with_genres: g[0], sort_by: "popularity.desc", "vote_count.gte": 300 }, chip: g[1] }); });
  var GN = { 28: "Ação", 12: "Aventura", 16: "Animação", 35: "Comédia", 80: "Crime", 99: "Documentário", 18: "Drama", 10751: "Família", 14: "Fantasia", 36: "História", 27: "Terror", 10402: "Música", 9648: "Mistério", 10749: "Romance", 878: "Ficção científica", 53: "Suspense", 10752: "Guerra", 37: "Faroeste" };
  /* Apps: abrem pelo pacote Android (intent). match = nome do provedor no TMDB */
  var APPS = [
    { name: "YouTube", pkg: "com.google.android.youtube.tv", re: /^youtube$/i, color: "#e62117" },
    { name: "Netflix", pkg: "com.netflix.ninja", re: /^netflix$/i, color: "#b20710" },
    { name: "Prime Video", pkg: "com.amazon.amazonvideo.livingroom", re: /prime video/i, color: "#00a8e1" },
    { name: "Disney+", pkg: "com.disney.disneyplus", re: /disney/i, color: "#113ccf" },
    { name: "Max", pkg: "com.wbd.stream", re: /^(hbo )?max$/i, color: "#002be7" },
    { name: "Globoplay", pkg: "com.globo.globotv", re: /globoplay/i, color: "#e8483b" },
    { name: "Apple TV", pkg: "com.apple.atve.androidtv.appletv", re: /apple tv/i, color: "#222" },
    { name: "Spotify", pkg: "com.spotify.tv.android", re: /spotify/i, color: "#1db954" },
    { name: "Play Store", pkg: "com.android.vending", re: /^$/, color: "#2d7ff9" },
    { name: "Configurações", pkg: "com.android.tv.settings", re: /^$/, color: "#5b6779" }
  ];
  var $ = function (id) { return document.getElementById(id); };
  var S = { rows: [], r: 1, c: 0, mode: "home", last: null, bg: 0, timer: 0, hero: null, logos: {}, det: null, dc: 0 };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]; }); }
  function cut(s, n) { s = String(s || ""); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") + "…" : s; }
  function img(sz, p) { return p ? IMG + sz + p : ""; }
  function toast(t) { var e = $("toast"); e.textContent = t; e.style.display = "block"; clearTimeout(toast.t); toast.t = setTimeout(function () { e.style.display = "none"; }, 3200); }

  function api(path, q, cb) {
    var p = [], k; q = q || {};
    q.language = C.language; q.region = C.region; if (!bearer) q.api_key = C.tmdbKey;
    for (k in q) p.push(encodeURIComponent(k) + "=" + encodeURIComponent(q[k]));
    var opt = bearer ? { headers: { Authorization: "Bearer " + C.tmdbKey } } : {};
    fetch(API + "/" + path + "?" + p.join("&"), opt).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(function (d) { cb(null, d); }, function (e) { cb(e); });
  }
  function fit() { var s = Math.min(innerWidth / 1920, innerHeight / 1080); $("stage").style.transform = "scale(" + s + ")"; }

  /* ---------- apps ---------- */
  function launch(pkg, fallbackUrl) {
    if (window.Android) { if (!window.Android.launch(pkg)) toast("Não consegui abrir esse app"); return; }
    var hidden = false, f = function () { if (document.hidden) hidden = true; };
    document.addEventListener("visibilitychange", f);
    location.href = "intent://#Intent;package=" + pkg + ";action=android.intent.action.MAIN;category=android.intent.category.LEANBACK_LAUNCHER;end";
    setTimeout(function () {
      document.removeEventListener("visibilitychange", f);
      if (!hidden && !document.hidden) toast("Não consegui abrir (app instalado? navegador sem suporte a intent?)");
    }, 1800);
  }
  function openTrailer(key) {
    if (window.Android) { window.Android.trailer(key); return; }
    var hidden = false, f = function () { if (document.hidden) hidden = true; };
    document.addEventListener("visibilitychange", f);
    location.href = "intent://www.youtube.com/watch?v=" + key + "#Intent;scheme=https;package=com.google.android.youtube.tv;end";
    setTimeout(function () {
      document.removeEventListener("visibilitychange", f);
      if (!hidden && !document.hidden) location.href = "https://www.youtube.com/watch?v=" + key;
    }, 1800);
  }
  function nrm(x) { return String(x || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function matchApp(pname) {
    var n = nrm(pname);
    for (var i = 0; i < APPS.length; i++) { var a = APPS[i]; if (a.re ? a.re.test(pname) : (nrm(a.name) && n && (nrm(a.name).indexOf(n) >= 0 || n.indexOf(nrm(a.name)) >= 0))) return a; }
    return null;
  }
  function trailerKey(d) {
    var v = (d.videos && d.videos.results) || [], i, best = null;
    for (i = 0; i < v.length; i++) if (v[i].site === "YouTube" && v[i].type === "Trailer") { if (!best || (v[i].official && !best.official)) best = v[i]; }
    return best && best.key;
  }
  function trailerFor(m, cb) {
    api("movie/" + m.id + "/videos", { include_video_language: "pt,en,null" }, function (e, d) { cb(e ? null : trailerKey({ videos: d })); });
  }

  /* ---------- hero ---------- */
  function setBg(url) {
    if (!url) return;
    var a = $("bgA"), b = $("bgB"), on = S.bg ? b : a, off = S.bg ? a : b, im = new Image();
    im.onload = function () { off.style.backgroundImage = "url(" + url + ")"; off.className = "bg on"; on.className = "bg"; S.bg = S.bg ? 0 : 1; };
    im.src = url;
  }
  function paintHero(m, chip) {
    if (!m) return; S.hero = m;
    $("hChip").textContent = chip || ""; $("hTitle").textContent = m.title;
    var y = (m.release_date || "").slice(0, 4), g = (m.genre_ids || []).filter(function (i) { return GN[i]; }).slice(0, 2).map(function (i) { return GN[i]; });
    $("hMeta").innerHTML = (m.vote_average ? "<b>★ " + m.vote_average.toFixed(1) + "</b>" : "") + esc([y].concat(g).join(" · "));
    $("hText").textContent = cut(m.overview || "Sem sinopse em português.", 260);
    setBg(img("w1280", m.backdrop_path));
  }

  /* ---------- UI ---------- */
  function hydrate(row, c) { for (var i = Math.max(0, c - 3); i <= Math.min(row.els.length - 1, c + 12); i++) { var d = row.els[i]; if (!d.ld && row.items[i].poster_path) { d.style.backgroundImage = "url(" + img("w342", row.items[i].poster_path) + ")"; d.ld = 1; } } }
  function mkRow(title, kind) {
    var w = document.createElement("div"); w.className = "row " + kind;
    w.innerHTML = '<div class="rt">' + esc(title) + '</div><div class="track"></div>';
    $("rows").appendChild(w); return { wrap: w, track: w.lastChild, els: [], items: [], kind: kind, lastC: 0 };
  }
  function buildHeroBtns() {
    var box = $("hBtns"); box.innerHTML = "";
    var row = { kind: "h", els: [], items: [{ id: "trailer" }, { id: "info" }], lastC: 0, hero: 1 };
    [["▶  Trailer", "trailer"], ["ⓘ  Detalhes", "info"]].forEach(function (b, i) { var d = document.createElement("div"); d.className = "btn"; d.textContent = b[0]; box.appendChild(d); row.els.push(d); });
    S.rows[0] = row;
  }
  function fillApps(row) {
    row.items = APPS; row.els = []; row.track.innerHTML = "";
    APPS.forEach(function (a) {
      var d = document.createElement("div"); d.className = "app";
      d.innerHTML = '<div class="ic" style="background-color:' + (a.icon ? "transparent" : a.color || "#3a4458") + '">' + (a.icon ? "" : esc(a.name.charAt(0))) + '</div><div class="cp">' + esc(a.name) + "</div>";
      if (a.icon) { var ic = d.firstChild; ic.style.backgroundImage = "url(" + a.icon + ")"; ic.style.backgroundSize = "contain"; ic.style.width = "110px"; ic.style.height = "110px"; ic.style.left = "45px"; }
      row.track.appendChild(d); row.els.push(d);
    });
  }
  function buildApps() {
    var row = mkRow("Seus aplicativos", "a"); row.apps = 1; S.rows[1] = row; fillApps(row);
  }
  function loadInstalled() {
    if (!window.Android || !window.Android.apps) return;
    try {
      var list = JSON.parse(window.Android.apps()); if (!list.length) return;
      var pr = ["youtube", "netflix", "prime", "disney", "max", "globoplay", "apple", "spotify", "plex", "pluto"];
      function rank(n) { n = n.toLowerCase(); for (var i = 0; i < pr.length; i++) if (n.indexOf(pr[i]) >= 0) return i; return 99; }
      list.sort(function (a, b) { return rank(a.name) - rank(b.name) || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1); });
      APPS = list.map(function (x) { return { name: x.name, pkg: x.pkg, icon: x.icon ? "data:image/png;base64," + x.icon : "" }; });
      fillApps(S.rows[1]); if (S.r === 1) render(false);
    } catch (e) {}
  }
  function paintLogos() {
    APPS.forEach(function (a, i) {
      if (a.icon || !S.rows[1].els[i]) return;
      var lg; for (var n in S.logos) if (a.re ? a.re.test(n) : nrm(a.name) === nrm(n)) { lg = S.logos[n]; break; }
      if (lg) { var ic = S.rows[1].els[i].firstChild; ic.textContent = ""; ic.style.backgroundImage = "url(" + img("w154", lg) + ")"; ic.style.backgroundColor = "transparent"; ic.style.backgroundSize = "cover"; ic.style.width = "110px"; ic.style.height = "110px"; ic.style.left = "45px"; }
    });
  }
  function addMovies(def, items) {
    var row = mkRow(def.title, "m"); row.items = items; row.def = def;
    items.forEach(function (m) { var d = document.createElement("div"); d.className = "p"; if (!m.poster_path) d.innerHTML = '<div class="t">' + esc(m.title) + "</div>"; row.track.appendChild(d); row.els.push(d); });
    S.rows.push(row); hydrate(row, 0); return row;
  }
  function rowTop(r) { var y = 0; for (var i = 2; i < r; i++) y += 400; return r >= 2 ? 290 + y - 0 : 0; }
  function render(first) {
    var row = S.rows[S.r]; if (!row) return;
    if (S.last) S.last.classList.remove("focus");
    var el = row.els[S.c]; el.classList.add("focus"); S.last = el; row.lastC = S.c;
    if (row.kind === "m") hydrate(row, S.c);
    if (row.track) row.track.style.transform = "translateX(" + (-Math.max(0, S.c - 3) * 224) + "px)";
    $("rows").style.transform = "translateY(" + (-rowTop(S.r)) + "px)";
    if (row.kind === "m") { clearTimeout(S.timer); var m = row.items[S.c], ch = row.def.chip; if (first) paintHero(m, ch); else S.timer = setTimeout(function () { paintHero(m, ch); }, 280); }
  }
  function move(dr, dc) {
    var nr = S.r + dr, nc = S.c + dc, row = S.rows[S.r];
    if (dr) { if (nr < 0 || nr >= S.rows.length || !S.rows[nr]) return; row.lastC = S.c; S.r = nr; S.c = Math.min(S.rows[nr].lastC, S.rows[nr].els.length - 1); }
    else { if (nc < 0 || nc >= row.els.length) return; S.c = nc; }
    render(false);
  }

  /* ---------- detalhe ---------- */
  function showDetail(m) {
    S.mode = "detail"; S.det = { m: m, btns: [], key: null }; S.dc = 0;
    $("detail").style.display = "block";
    $("dBg").style.backgroundImage = m.backdrop_path ? "url(" + img("w1280", m.backdrop_path) + ")" : "none";
    $("dPoster").style.backgroundImage = m.poster_path ? "url(" + img("w500", m.poster_path) + ")" : "none";
    $("dTitle").textContent = m.title; $("dTag").textContent = ""; $("dMeta").textContent = ""; $("dText").textContent = m.overview || "Sem sinopse em português."; $("dCast").textContent = ""; $("dWhere").textContent = "Carregando…";
    drawBtns([]);
    api("movie/" + m.id, { append_to_response: "videos,credits,watch/providers,release_dates", include_video_language: "pt,en,null" }, function (e, d) {
      if (e || S.mode !== "detail" || S.det.m !== m) { if (e) $("dWhere").textContent = ""; return; }
      var y = (d.release_date || "").slice(0, 4), cert = "", rd = (d.release_dates && d.release_dates.results) || [];
      rd.forEach(function (x) { if (x.iso_3166_1 === "BR") x.release_dates.forEach(function (r) { if (!cert && r.certification) cert = r.certification; }); });
      $("dMeta").innerHTML = (d.vote_average ? "<b>★ " + d.vote_average.toFixed(1) + "</b>" : "") + (cert ? "<b>" + (cert === "L" ? "Livre" : cert + " anos") + "</b>" : "") + esc(y + (d.runtime ? " · " + Math.floor(d.runtime / 60) + "h " + d.runtime % 60 + "min" : "") + (d.genres && d.genres.length ? " · " + d.genres.map(function (g) { return g.name; }).join(", ") : ""));
      $("dTag").textContent = d.tagline || ""; if (d.overview) $("dText").textContent = cut(d.overview, 600);
      $("dCast").textContent = d.credits && d.credits.cast.length ? "Elenco: " + d.credits.cast.slice(0, 6).map(function (c) { return c.name; }).join(", ") : "";
      var br = d["watch/providers"] && d["watch/providers"].results && d["watch/providers"].results.BR, fl = (br && br.flatrate) || [], rn = (br && (br.rent || br.buy)) || [];
      $("dWhere").innerHTML = fl.length ? "<span>Assista em:</span> " + esc(fl.map(function (p) { return p.provider_name; }).join(", ")) : rn.length ? "<span>Alugar/comprar:</span> " + esc(rn.slice(0, 4).map(function (p) { return p.provider_name; }).join(", ")) : "Não está em streaming no Brasil agora.";
      var btns = [], key = trailerKey(d); S.det.key = key;
      if (key) btns.push({ t: "▶  Trailer", f: function () { openTrailer(key); } });
      fl.forEach(function (p) { var a = matchApp(p.provider_name); if (a && btns.length < 4) btns.push({ t: "Abrir " + a.name, f: function () { launch(a.pkg); } }); });
      drawBtns(btns);
    });
  }
  function drawBtns(b) {
    b.push({ t: "Voltar", f: closeDetail }); S.det.btns = b; S.dc = 0;
    var box = $("dBtns"); box.innerHTML = "";
    b.forEach(function (x, i) { var d = document.createElement("div"); d.className = "btn" + (i === 0 ? " focus" : ""); d.textContent = x.t; box.appendChild(d); });
  }
  function closeDetail() { S.mode = "home"; $("detail").style.display = "none"; }
  function detMove(d) { var n = S.dc + d, bs = $("dBtns").children; if (n < 0 || n >= bs.length) return; bs[S.dc].classList.remove("focus"); S.dc = n; bs[n].classList.add("focus"); }

  /* ---------- ações ---------- */
  function activate() {
    var row = S.rows[S.r]; if (!row) return;
    if (row.hero) {
      var m = S.hero; if (!m) return;
      if (S.c === 1) showDetail(m); else trailerFor(m, function (k) { if (k) openTrailer(k); else toast("Sem trailer disponível"); });
    } else if (row.apps) launch(row.items[S.c].pkg);
    else showDetail(row.items[S.c]);
  }
  function onKey(e) {
    var k = e.key, c = e.keyCode, n = "";
    if (k === "ArrowLeft" || c === 21 || c === 37) n = "L"; else if (k === "ArrowRight" || c === 22 || c === 39) n = "R";
    else if (k === "ArrowUp" || c === 19 || c === 38) n = "U"; else if (k === "ArrowDown" || c === 20 || c === 40) n = "D";
    else if (k === "Enter" || c === 13 || c === 23 || c === 66) n = "OK";
    else if (k === "Escape" || k === "Backspace" || k === "GoBack" || c === 4 || c === 27 || c === 8) n = "BACK";
    if (!n) return; e.preventDefault();
    if (S.mode === "detail") { if (n === "L") detMove(-1); else if (n === "R") detMove(1); else if (n === "OK") S.det.btns[S.dc].f(); else if (n === "BACK") closeDetail(); return; }
    if (!S.rows[2]) return;
    if (n === "L") move(0, -1); else if (n === "R") move(0, 1); else if (n === "U") move(-1, 0); else if (n === "D") move(1, 0); else if (n === "OK") activate();
    else if (n === "BACK") { if (S.r !== 0) { S.r = 0; S.c = 0; render(false); } }
  }

  function load(i) {
    if (i >= DEFS.length) return;
    var d = DEFS[i], q = {}; for (var k in (d.q || {})) q[k] = d.q[k]; q.page = 1;
    api(d.path, q, function (e, data) {
      if (e || !data.results) {
        if (i === 0) { $("msg").style.display = "block"; $("msg").innerHTML = "<b>Sem conexão com o TMDB</b><br>Confira a internet da TV e a chave em js/config.js<br>(" + esc(e && e.message) + ")"; setTimeout(function () { load(0); }, 8000); return; }
        return load(i + 1);
      }
      var items = data.results.filter(function (m) { return m.poster_path || m.backdrop_path; }).slice(0, 20);
      if (items.length) {
        var firstRow = S.rows.length < 3; addMovies(d, items);
        if (firstRow) { $("msg").style.display = "none"; S.r = 2; S.c = 0; render(true); }
      }
      load(i + 1);
    });
  }
  function tick() { var d = new Date(); $("clock").textContent = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }

  window.addEventListener("resize", fit); document.addEventListener("keydown", onKey);
  fit(); tick(); setInterval(tick, 15000);
  $("msg").style.display = "block"; $("msg").textContent = "Carregando catálogo…";
  buildHeroBtns(); buildApps(); loadInstalled();
  api("watch/providers/movie", { watch_region: C.region }, function (e, d) { if (!e && d.results) { d.results.forEach(function (p) { S.logos[p.provider_name] = p.logo_path; }); paintLogos(); } });
  load(0);
})();
