/*
 * Moduł kanban Gildii Innowacji — tablica zadań projektu na dowolnej podstronie.
 * Dane: zadania.json w katalogu głównym strony (edytor: zadania-edytor.html).
 *
 * Użycie (podstrona w pages/):
 *   <div class="gk-kanban" data-projekt="ogrod-lodowy" data-motyw="jasny"></div>
 *   <script src="../assets/kanban.js" defer></script>
 *
 * Atrybuty:
 *   data-projekt  id projektu z zadania.json; bez niego pokazują się zakładki wszystkich projektów
 *   data-motyw    "jasny" (domyślnie) albo "ciemny"
 *   data-zrodlo   ścieżka do zadania.json (domyślnie wyliczana z adresu skryptu)
 * Tryb admina: mały przycisk „Przejdź do trybu administracyjnego” pod tablicą (albo #admin na końcu adresu)
 *   i wklej token GitHuba (fine-grained, tylko repozytorium gildia-innowacji, Contents: Read and write).
 *   Token zostaje tylko w tej przeglądarce (localStorage), nigdy w repozytorium. Zapamiętany token
 *   NIE włącza trybu admina sam: tablica zawsze startuje w widoku publicznym.
 *
 * Linki w treści (opis zadania i „Teraz”): wklej adres https://… albo napisz [tekst](https://…).
 *
 * Format zadania.json:
 *   kolumny:   [{id, nazwa, kolor}]  (kolejność = kolejność na tablicy)
 *   pomoc:     (opcjonalnie) link przycisku „Chcę pomóc” dla wszystkich projektów, np. grupa WhatsApp
 *   projekty:  [{id, nazwa, link, teraz, pomoc, kategorie:[{id, nazwa, kolor}], zadania:[…]}]
 *   zadanie:   {id, tytul, opis, status (id kolumny), kategoria, priorytet (wysoki|sredni|niski),
 *               termin (RRRR-MM-DD), czas, kto, potrzeba}
 */
(function () {
  var WA = '48731370032';
  var ADMIN_ON = 'gildia-admin-on'; /* sessionStorage: tryb admina włączony w tej karcie */
  var DEFAULT_COLS = [
    { id: 'pomysly', nazwa: 'Pomysły', kolor: '#8a8f98' },
    { id: 'do-zrobienia', nazwa: 'Do zrobienia', kolor: '#e8771e' },
    { id: 'w-trakcie', nazwa: 'W trakcie', kolor: '#d4a20c' },
    { id: 'wstrzymane', nazwa: 'Wstrzymane', kolor: '#d0453a' },
    { id: 'zrobione', nazwa: 'Zrobione', kolor: '#2e9d5a' }
  ];
  var PRIO = { wysoki: ['Wysoki', '#d0453a'], sredni: ['Średni', '#d4a20c'], niski: ['Niski', '#2e9d5a'] };
  var script = document.currentScript;
  var defaultSrc = script ? new URL('../zadania.json', script.src).href : 'zadania.json';
  var editorUrl = script ? new URL('../zadania-edytor.html', script.src).href : 'zadania-edytor.html';

  var CSS = '\
.gk-kanban{--gk-accent:#f08a1c;--gk-bg:#eef5fd;--gk-card:#fff;--gk-text:#1b2547;--gk-muted:#55607f;--gk-line:#d5e4f5;--gk-chip:#e8f2fc;--gk-live:#2e9d5a;color:var(--gk-text);font:inherit}\
.gk-kanban[data-motyw="ciemny"]{--gk-accent:#F69F37;--gk-bg:#201a24;--gk-card:#2a2230;--gk-text:#f7f1ea;--gk-muted:rgba(247,241,234,.7);--gk-line:rgba(247,241,234,.1);--gk-chip:#33293a;--gk-live:#3ddc84}\
.gk-now{display:flex;gap:12px;align-items:flex-start;background:var(--gk-card);border:1px solid var(--gk-line);border-left:5px solid #d4a20c;border-radius:14px;padding:14px 16px;margin-bottom:14px}\
.gk-now .gk-dot{flex:none;width:10px;height:10px;border-radius:50%;background:var(--gk-live);margin-top:7px;box-shadow:0 0 0 0 rgba(46,157,90,.5);animation:gk-pulse 2s infinite}\
.gk-now b{display:block;font-size:.78rem;text-transform:uppercase;letter-spacing:.06em;color:var(--gk-muted)}\
.gk-now span{font-size:1.05rem;font-weight:700}\
.gk-now div{flex:1;min-width:0}\
@keyframes gk-pulse{70%{box-shadow:0 0 0 10px rgba(46,157,90,0)}100%{box-shadow:0 0 0 0 rgba(46,157,90,0)}}\
@media (prefers-reduced-motion:reduce){.gk-now .gk-dot{animation:none}}\
.gk-tabs,.gk-filters{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}\
.gk-tab{font:inherit;font-weight:700;font-size:.92rem;padding:9px 16px;border-radius:999px;border:1px solid var(--gk-line);background:var(--gk-card);color:var(--gk-muted);cursor:pointer}\
.gk-tab[aria-selected="true"]{background:var(--gk-accent);border-color:var(--gk-accent);color:#1b120a}\
.gk-chipf{font:inherit;font-size:.8rem;font-weight:700;padding:5px 12px;border-radius:999px;border:1px solid var(--gk-line);background:var(--gk-card);color:var(--gk-muted);cursor:pointer;display:inline-flex;align-items:center;gap:6px}\
.gk-chipf i{width:9px;height:9px;border-radius:50%;background:var(--k)}\
.gk-chipf[aria-pressed="true"]{border-color:var(--k,var(--gk-accent));color:var(--gk-text);background:color-mix(in srgb,var(--k,var(--gk-accent)) 16%,var(--gk-card))}\
.gk-board{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:12px}\
.gk-col{background:var(--gk-bg);border:1px solid var(--gk-line);border-top:4px solid var(--c);border-radius:14px;padding:10px;min-height:140px}\
.gk-col h3{font-size:.78rem;font-weight:800;text-transform:uppercase;letter-spacing:.05em;margin:4px 4px 10px;display:flex;justify-content:space-between;align-items:center;color:var(--c)}\
.gk-col h3 i{font-style:normal;background:var(--gk-card);color:var(--gk-muted);border-radius:999px;padding:2px 8px;font-size:.74rem}\
.gk-task{background:var(--gk-card);border:1px solid var(--gk-line);border-left:4px solid var(--k,var(--c));border-radius:12px;padding:11px 12px;margin-bottom:8px}\
.gk-task.gk-isdone{opacity:.72}\
.gk-task h4{font-size:.95rem;font-weight:700;line-height:1.3;margin:0}\
.gk-task p{font-size:.84rem;color:var(--gk-muted);margin:5px 0 0;line-height:1.45;white-space:pre-line}\
.gk-tags{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:7px}\
.gk-tag{font-size:.7rem;font-weight:800;padding:2px 8px;border-radius:999px;color:var(--k);background:color-mix(in srgb,var(--k) 15%,transparent)}\
.gk-meta{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;align-items:center}\
.gk-meta span{font-size:.72rem;font-weight:700;padding:3px 8px;border-radius:999px;background:var(--gk-chip);color:var(--gk-muted)}\
.gk-meta .gk-late{background:color-mix(in srgb,#d0453a 18%,transparent);color:#d0453a}\
.gk-who{display:inline-flex;align-items:center;gap:5px;font-size:.74rem;font-weight:700;color:var(--gk-muted)}\
.gk-who b{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:.62rem;color:#fff;background:var(--a)}\
.gk-help{display:inline-flex;align-items:center;gap:6px;margin-top:10px;font-size:.84rem;font-weight:800;padding:7px 14px;border-radius:999px;background:var(--gk-accent);color:#1b120a;text-decoration:none;border:0}\
.gk-help:hover,.gk-help:focus-visible{filter:brightness(1.08);text-decoration:none}\
.gk-task p a,.gk-now a{color:var(--gk-accent);font-weight:700;text-decoration:underline;overflow-wrap:anywhere}\
.gk-actl{display:flex;flex-wrap:wrap;gap:6px;align-items:center}\
.gk-actl .gk-st{margin-top:8px}\
.gk-ed{font:inherit;font-size:.8rem;font-weight:700;padding:6px 10px;border-radius:9px;border:1px solid var(--gk-line);background:var(--gk-bg);color:var(--gk-text);cursor:pointer;margin-top:8px}\
.gk-edit{margin-top:8px;display:grid;gap:6px}\
.gk-edit input,.gk-edit textarea{font:inherit;font-size:.85rem;padding:7px 9px;border-radius:9px;border:1px solid var(--gk-line);background:var(--gk-bg);color:var(--gk-text);width:100%;box-sizing:border-box}\
.gk-edit textarea{min-height:80px;resize:vertical}\
.gk-edit small{font-size:.74rem;color:var(--gk-muted)}\
.gk-katbox{background:var(--gk-card);border:1px solid var(--gk-line);border-radius:14px;padding:10px 12px;margin-bottom:12px;font-size:.86rem}\
.gk-katbox b{display:block;margin-bottom:6px}\
.gk-katrow{display:flex;gap:6px;align-items:center;margin-bottom:6px}\
.gk-katrow input[type=text]{flex:1;min-width:0;font:inherit;font-size:.85rem;padding:6px 9px;border-radius:9px;border:1px solid var(--gk-line);background:var(--gk-bg);color:var(--gk-text)}\
.gk-katrow input[type=color]{flex:none;width:36px;height:32px;padding:2px;border:1px solid var(--gk-line);border-radius:8px;background:var(--gk-bg);cursor:pointer}\
.gk-katrow button{font:inherit;font-size:.8rem;font-weight:700;padding:6px 11px;border-radius:999px;border:1px solid var(--gk-line);background:var(--gk-bg);color:var(--gk-text);cursor:pointer;flex:none}\
.gk-katrow span{font-size:.74rem;color:var(--gk-muted);flex:none}\
.gk-empty{color:var(--gk-muted);font-size:.85rem;padding:6px 4px;margin:0}\
.gk-info{font-size:.82rem;color:var(--gk-muted);margin-top:10px}\
.gk-swipe{display:none;font-size:.78rem;color:var(--gk-muted);margin:-4px 0 8px}\
@media (max-width:980px){\
.gk-board{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:minmax(250px,80%);overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;scrollbar-width:none}\
.gk-board::-webkit-scrollbar{display:none}.gk-col{scroll-snap-align:start}\
.gk-tabs,.gk-filters{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.gk-tab,.gk-chipf{white-space:nowrap;flex:none}\
.gk-swipe{display:block}}\
.gk-admin{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:var(--gk-card);border:2px dashed var(--gk-accent);border-radius:14px;padding:10px 12px;margin-bottom:14px;font-size:.88rem}\
.gk-admin b{margin-right:auto}\
.gk-admin a,.gk-admin button,.gk-login button{font:inherit;font-weight:700;font-size:.85rem;padding:7px 13px;border-radius:999px;border:1px solid var(--gk-line);background:var(--gk-bg);color:var(--gk-text);cursor:pointer;text-decoration:none}\
.gk-admin .gk-save,.gk-login .gk-save{background:var(--gk-accent);border-color:var(--gk-accent);color:#1b120a}\
.gk-admin .gk-save:disabled{opacity:.45;cursor:default}\
.gk-msg{flex-basis:100%;font-size:.82rem;color:var(--gk-muted);margin:0}\
.gk-msg.err{color:#d0453a}\
.gk-foot{display:flex;justify-content:flex-end;margin:10px 0 0}\
.gk-adm{font:inherit;font-size:.74rem;font-weight:600;padding:4px 10px;border-radius:999px;border:0;background:transparent;color:var(--gk-muted);cursor:pointer;opacity:.55}\
.gk-adm:hover,.gk-adm:focus-visible{opacity:1;color:var(--gk-text)}\
.gk-st,.gk-now input,.gk-login input{font:inherit;font-size:.85rem;padding:7px 9px;border-radius:9px;border:1px solid var(--gk-line);background:var(--gk-bg);color:var(--gk-text);margin-top:8px;max-width:100%}\
.gk-now input{width:100%;font-size:1rem;font-weight:700;margin-top:4px}\
.gk-login{background:var(--gk-card);border:2px dashed var(--gk-accent);border-radius:14px;padding:14px;margin-bottom:14px;font-size:.9rem}\
.gk-login p{margin:0 0 8px}\
.gk-login input{width:100%;margin:0 0 10px}\
.gk-login .gk-row{display:flex;gap:8px;flex-wrap:wrap}';

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function plural(n) { var d = n % 10, h = n % 100; return n === 1 ? 'zadanie' : (d >= 2 && d <= 4 && (h < 12 || h > 14)) ? 'zadania' : 'zadań'; }
  function isDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || ''); }
  function fmtDate(s) { if (!isDate(s)) return s || ''; var p = s.split('-'); return p[2] + '.' + p[1]; }
  function isLate(s) { if (!isDate(s)) return false; var t = new Date(); t.setHours(0, 0, 0, 0); return new Date(s + 'T00:00:00') < t; }
  function initials(n) { return String(n).trim().split(/\s+/).map(function (w) { return w[0]; }).join('').toUpperCase().slice(0, 2); }
  var AV = ['#2f7fd8', '#8e44ad', '#16a2a0', '#c2185b', '#d9822b', '#2e9d5a'];
  function avColor(n) { var h = 0; for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0; return AV[h % AV.length]; }
  /* tekst z linkami: adresy https://… i www.… oraz [tekst](https://…); reszta jest escapowana */
  var LINK_RE = /\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:|tel:)[^\s)]+)\)|((?:https?:\/\/|www\.)[^\s<]*[^\s<.,;:!?)"'\]])/gi;
  function rich(t) {
    t = String(t == null ? '' : t);
    var out = '', last = 0, m;
    LINK_RE.lastIndex = 0;
    while ((m = LINK_RE.exec(t))) {
      out += esc(t.slice(last, m.index));
      var href = m[2] || m[3], label = m[1] || m[3];
      if (/^www\./i.test(href)) href = 'https://' + href;
      out += '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(label) + '</a>';
      last = LINK_RE.lastIndex;
    }
    return out + esc(t.slice(last));
  }
  function helpUrl(p, t, data) {
    var text = encodeURIComponent('Cześć! Chcę pomóc przy zadaniu „' + t.tytul + '” (' + p.nazwa + ').');
    var base = (p.pomoc || (data && data.pomoc) || '').trim();
    if (!base) return 'https://wa.me/' + WA + '?text=' + text;
    if (/wa\.me\/\d+\/?$/.test(base)) return base.replace(/\/$/, '') + '?text=' + text;
    return base;
  }
  function adminOn(v) {
    try { if (v === undefined) return sessionStorage.getItem(ADMIN_ON) === '1'; if (v) sessionStorage.setItem(ADMIN_ON, '1'); else sessionStorage.removeItem(ADMIN_ON); } catch (e) {}
    return !!v;
  }
  function cols(data) { return (data && data.kolumny && data.kolumny.length) ? data.kolumny : DEFAULT_COLS; }
  function lastCol(data) { var c = cols(data); return c[c.length - 1].id; }

  /* ---------- GitHub (zapis dla admina) ---------- */
  var GH = { owner: 'wolaninw', repo: 'gildia-innowacji', branch: 'main', path: 'zadania.json', key: 'gildia-admin-token' };
  function token() { try { return localStorage.getItem(GH.key); } catch (e) { return null; } }
  function enc(str) { return btoa(unescape(encodeURIComponent(str))); }
  function dec(b64) { return decodeURIComponent(escape(atob(b64.replace(/\s/g, '')))); }
  function ghFetch(url, opt, tok) {
    opt = opt || {};
    opt.cache = 'no-store';
    opt.headers = { Authorization: 'Bearer ' + (tok || token()), Accept: 'application/vnd.github+json' };
    return fetch('https://api.github.com/repos/' + GH.owner + '/' + GH.repo + url, opt);
  }
  var BEZ_ZAPISU = 'Token ma tylko odczyt. Na github.com/settings/personal-access-tokens kliknij swój token → Edit → Repository permissions → Contents: „Read and write” → Update. Token zostaje ten sam, wystarczy zapisać jeszcze raz.';
  function ghErr(r, msg) {
    msg = msg || '';
    if (r.status === 401) return 'Token jest nieprawidłowy albo wygasł. Wyloguj się i wklej nowy.';
    if (r.status === 403 || r.status === 429) {
      if (r.headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(msg)) return 'GitHub chwilowo blokuje zapytania (limit). Spróbuj za kilka minut.';
      if (/not accessible|permission/i.test(msg)) return BEZ_ZAPISU;
      return 'GitHub odmówił (403' + (msg ? ': ' + msg : '') + '). Najczęściej token ma tylko odczyt — ustaw Contents: Read and write.';
    }
    if (r.status === 409 || r.status === 422) return 'Ktoś zmienił zadania w międzyczasie. Odśwież stronę i wprowadź zmianę jeszcze raz.';
    return 'Błąd GitHuba (' + r.status + (msg ? ': ' + msg : '') + '). Spróbuj ponownie.';
  }
  /* odrzuca obietnicę z czytelnym komunikatem (z treścią odpowiedzi GitHuba) */
  function fail(r) {
    return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(ghErr(r, j && j.message)); });
  }
  var gh = {
    token: token,
    setToken: function (t) { localStorage.setItem(GH.key, t); },
    logout: function () { localStorage.removeItem(GH.key); },
    /* sprawdza, czy token ma prawo zapisu do repozytorium */
    verify: function (t) {
      return ghFetch('', {}, t).then(function (r) {
        if (!r.ok) return fail(r);
        return r.json().then(function (j) { if (!j.permissions || !j.permissions.push) throw new Error('Ten token nie ma prawa zapisu do repozytorium.'); });
      }).then(function () {
        /* permissions.push mówi o koncie, nie o tokenie. Próba zapisu bez treści niczego nie zmienia:
           token bez zapisu dostaje 403, token z zapisem — 422 (brak pola content). */
        return ghFetch('/contents/' + GH.path, { method: 'PUT', body: JSON.stringify({ message: 'test uprawnień', branch: GH.branch }) }, t)
          .then(function (r) { if (r.status === 401 || r.status === 403) return fail(r); });
      });
    },
    /* świeże dane prosto z repozytorium (bez czekania na odświeżenie strony) */
    load: function () {
      return ghFetch('/contents/' + GH.path + '?ref=' + GH.branch).then(function (r) {
        if (r.status === 404) return { data: null, sha: null };
        if (!r.ok) return fail(r);
        return r.json().then(function (j) { return { data: JSON.parse(dec(j.content)), sha: j.sha }; });
      });
    },
    save: function (data, sha, msg) {
      var d = new Date();
      data.zaktualizowano = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      var body = { message: msg || 'Zadania: aktualizacja z panelu admina', content: enc(JSON.stringify(data, null, 2) + '\n'), branch: GH.branch };
      if (sha) body.sha = sha;
      return ghFetch('/contents/' + GH.path, { method: 'PUT', body: JSON.stringify(body) }).then(function (r) {
        if (!r.ok) return fail(r);
        return r.json().then(function (j) { return j.content.sha; });
      });
    }
  };

  /* ---------- widok tablicy ---------- */
  function taskHTML(el, p, t, data) {
    var admin = el.gk && el.gk.admin, done = t.status === lastCol(data);
    var kat = (p.kategorie || []).find(function (k) { return k.id === t.kategoria; });
    var tags = [];
    if (kat) tags.push('<span class="gk-tag" style="--k:' + esc(kat.kolor) + '">' + esc(kat.nazwa) + '</span>');
    if (PRIO[t.priorytet] && !done) tags.push('<span class="gk-tag" style="--k:' + PRIO[t.priorytet][1] + '">' + PRIO[t.priorytet][0] + '</span>');
    var meta = [];
    if (t.termin) meta.push('<span' + (isLate(t.termin) && !done ? ' class="gk-late" title="Po terminie"' : '') + '>📅 ' + esc(fmtDate(t.termin)) + '</span>');
    if (t.czas) meta.push('<span>⏱ ' + esc(t.czas) + '</span>');
    if (t.potrzeba) meta.push('<span>🙋 ' + esc(t.potrzeba) + '</span>');
    if (t.kto) meta.push('<span class="gk-who"><b style="--a:' + avColor(t.kto) + '">' + esc(initials(t.kto)) + '</b>' + esc(t.kto) + '</span>');
    var id = esc(t.id), ctl;
    if (admin && el.gkEdit === t.id) {
      ctl = '<div class="gk-edit"><input class="gk-e-tytul" data-id="' + id + '" maxlength="120" value="' + esc(t.tytul) + '" aria-label="Tytuł zadania">' +
        '<textarea class="gk-e-opis" data-id="' + id + '" maxlength="1000" aria-label="Opis zadania" placeholder="Opis zadania">' + esc(t.opis) + '</textarea>' +
        '<small>Link: wklej adres https://… albo napisz [tekst](https://…)</small>' +
        '<div class="gk-actl"><button type="button" class="gk-ed gk-e-ok">✔ Gotowe</button></div></div>';
    } else if (admin) {
      ctl = '<div class="gk-actl">' +
        '<select class="gk-st" data-id="' + id + '" aria-label="Status zadania">' + cols(data).map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === t.status ? ' selected' : '') + '>' + esc(o.nazwa) + '</option>'; }).join('') + '</select>' +
        '<select class="gk-st gk-kat" data-id="' + id + '" aria-label="Kategoria zadania"><option value="">— bez kategorii —</option>' + (p.kategorie || []).map(function (k) { return '<option value="' + esc(k.id) + '"' + (k.id === t.kategoria ? ' selected' : '') + '>' + esc(k.nazwa) + '</option>'; }).join('') + '</select>' +
        '<button type="button" class="gk-ed gk-e-open" data-id="' + id + '">✏️ Treść</button></div>';
    } else {
      ctl = !done ? '<a class="gk-help" href="' + esc(helpUrl(p, t, data)) + '" target="_blank" rel="noopener">🙋 Chcę pomóc</a>' : '';
    }
    var head = admin && el.gkEdit === t.id ? '' : '<h4>' + esc(t.tytul) + '</h4>' + (t.opis ? '<p>' + rich(t.opis) + '</p>' : '');
    return '<div class="gk-task' + (done ? ' gk-isdone' : '') + '"' + (kat ? ' style="--k:' + esc(kat.kolor) + '"' : '') + '>' +
      (tags.length ? '<div class="gk-tags">' + tags.join('') + '</div>' : '') + head +
      (meta.length ? '<div class="gk-meta">' + meta.join('') + '</div>' : '') + ctl + '</div>';
  }

  function renderBoard(el, p, data) {
    var admin = el.gk && el.gk.admin;
    var f = el.gkFilter || 'all';
    if (f !== 'all' && !(p.kategorie || []).some(function (k) { return k.id === f; })) f = el.gkFilter = 'all';
    var now = admin
      ? '<div class="gk-now"><span class="gk-dot"></span><div><b>Teraz</b><input class="gk-teraz" maxlength="140" placeholder="Co się teraz dzieje w projekcie?" value="' + esc(p.teraz) + '"></div></div>'
      : (p.teraz ? '<div class="gk-now"><span class="gk-dot"></span><div><b>Teraz</b><span>' + rich(p.teraz) + '</span></div></div>' : '');
    var katbox = admin && el.gkKat ? '<div class="gk-katbox"><b>🏷️ Kategorie projektu „' + esc(p.nazwa) + '”</b>' +
      (p.kategorie || []).map(function (k, i) {
        var n = p.zadania.filter(function (t) { return t.kategoria === k.id; }).length;
        return '<div class="gk-katrow" data-i="' + i + '"><input type="color" value="' + esc(k.kolor) + '" data-k="kolor" aria-label="Kolor"><input type="text" value="' + esc(k.nazwa) + '" maxlength="30" data-k="nazwa" aria-label="Nazwa"><span>' + n + ' zad.</span><button type="button" class="gk-kdel" aria-label="Usuń kategorię">✕</button></div>';
      }).join('') +
      '<div class="gk-katrow"><input type="color" class="gk-knew-k" value="#2f7fd8" aria-label="Kolor nowej kategorii"><input type="text" class="gk-knew" maxlength="30" placeholder="Nowa kategoria, np. Materiały"><button type="button" class="gk-kadd">+ Dodaj</button></div></div>' : '';
    var used = (p.kategorie || []).filter(function (k) { return p.zadania.some(function (t) { return t.kategoria === k.id; }); });
    var filters = used.length > 1 ? '<div class="gk-filters" role="group" aria-label="Filtruj według kategorii">' +
      '<button type="button" class="gk-chipf" data-f="all" aria-pressed="' + (f === 'all') + '">Wszystkie</button>' +
      used.map(function (k) { return '<button type="button" class="gk-chipf" data-f="' + esc(k.id) + '" style="--k:' + esc(k.kolor) + '" aria-pressed="' + (f === k.id) + '"><i></i>' + esc(k.nazwa) + '</button>'; }).join('') + '</div>' : '';
    var cl = cols(data);
    /* odwiedzający nie widzą pustych kolumn (np. pustych „Pomysłów”); admin widzi wszystkie */
    if (!admin) {
      var shown = cl.filter(function (c) { return p.zadania.some(function (t) { return t.status === c.id && (f === 'all' || t.kategoria === f); }); });
      if (shown.length) cl = shown;
    }
    var board = cl.map(function (c) {
      var list = p.zadania.filter(function (t) { return t.status === c.id && (f === 'all' || t.kategoria === f); });
      return '<div class="gk-col" style="--c:' + esc(c.kolor || '#888') + '"><h3>' + esc(c.nazwa) + '<i>' + list.length + '</i></h3>' +
        (list.length ? list.map(function (t) { return taskHTML(el, p, t, data); }).join('') : '<p class="gk-empty">Pusto.</p>') + '</div>';
    }).join('');
    var body = el.querySelector('.gk-body');
    body.innerHTML = now + katbox + filters + '<p class="gk-swipe">← przesuń, żeby zobaczyć kolejne kolumny →</p><div class="gk-board" style="--n:' + cl.length + '">' + board + '</div>';
    [].forEach.call(body.querySelectorAll('.gk-chipf'), function (b) { b.onclick = function () { el.gkFilter = b.dataset.f; renderBoard(el, p, data); }; });
    if (!admin) return;
    el.gkCur = p;
    [].forEach.call(body.querySelectorAll('.gk-kat'), function (s) {
      s.onchange = function () { var t = p.zadania.find(function (x) { return x.id === s.dataset.id; }); t.kategoria = s.value; dirty(el); renderBoard(el, p, data); };
    });
    [].forEach.call(body.querySelectorAll('.gk-e-open'), function (b) { b.onclick = function () { el.gkEdit = b.dataset.id; renderBoard(el, p, data); var i = body.querySelector('.gk-e-opis'); if (i) i.focus(); }; });
    [].forEach.call(body.querySelectorAll('.gk-e-tytul,.gk-e-opis'), function (i) {
      i.oninput = function () { var t = p.zadania.find(function (x) { return x.id === i.dataset.id; }), v = i.value.trim(); if (i.classList.contains('gk-e-tytul')) { if (v) t.tytul = v; } else t.opis = v; dirty(el); };
    });
    var ok = body.querySelector('.gk-e-ok'); if (ok) ok.onclick = function () { el.gkEdit = null; renderBoard(el, p, data); };
    var kb = body.querySelector('.gk-katbox');
    if (kb) {
      kb.onchange = function (e) {
        var r = e.target.closest('.gk-katrow[data-i]'); if (!r) return;
        var k = p.kategorie[+r.dataset.i], v = e.target.value.trim();
        if (e.target.dataset.k === 'nazwa' && !v) return renderBoard(el, p, data);
        k[e.target.dataset.k] = v; dirty(el); renderBoard(el, p, data);
      };
      kb.onclick = function (e) {
        if (e.target.closest('.gk-kdel')) {
          var k = p.kategorie[+e.target.closest('.gk-katrow').dataset.i];
          if (!confirm('Usunąć kategorię „' + k.nazwa + '”? Zadania zostaną, tylko bez kategorii.')) return;
          p.kategorie.splice(p.kategorie.indexOf(k), 1);
          p.zadania.forEach(function (t) { if (t.kategoria === k.id) t.kategoria = ''; });
          dirty(el); renderBoard(el, p, data);
        } else if (e.target.closest('.gk-kadd')) addKat();
      };
      var kn = kb.querySelector('.gk-knew');
      kn.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); addKat(); } };
      function addKat() {
        var n = kn.value.trim(); if (!n) { kn.focus(); return; }
        p.kategorie = p.kategorie || [];
        var base = slug(n), id = base, i = 2;
        while (p.kategorie.some(function (k) { return k.id === id; })) id = base + '-' + i++;
        p.kategorie.push({ id: id, nazwa: n, kolor: kb.querySelector('.gk-knew-k').value });
        dirty(el); renderBoard(el, p, data);
        var f = el.querySelector('.gk-knew'); if (f) f.focus();
      }
    }
    [].forEach.call(body.querySelectorAll('.gk-st:not(.gk-kat)'), function (s) {
      s.onchange = function () {
        var t = p.zadania.find(function (x) { return x.id === s.dataset.id; });
        var z = p.zadania; z.splice(z.indexOf(t), 1); t.status = s.value;
        var i = z.findIndex(function (x) { return x.status === t.status; }); z.splice(i < 0 ? z.length : i, 0, t);
        dirty(el); renderBoard(el, p, data);
      };
    });
    var tz = body.querySelector('.gk-teraz');
    tz.oninput = function () { p.teraz = tz.value.trim(); dirty(el); };
  }

  function slug(t) { return String(t).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kategoria'; }

  function dirty(el) {
    el.gk.dirty = true;
    var b = el.querySelector('.gk-save'); if (b) b.disabled = false;
    msg(el, 'Masz niezapisane zmiany.');
  }
  function msg(el, text, err) {
    var m = el.querySelector('.gk-msg'); if (!m) return;
    m.textContent = text; m.className = 'gk-msg' + (err ? ' err' : '');
  }

  function adminBar() {
    return '<div class="gk-admin"><b>🔧 Tryb administracyjny</b>' +
      '<button type="button" class="gk-save" disabled>💾 Zapisz zmiany</button>' +
      '<button type="button" class="gk-katbtn">🏷️ Kategorie</button>' +
      '<a href="' + editorUrl + '">Pełny edytor</a>' +
      '<button type="button" class="gk-exit">Zamknij tryb admina</button>' +
      '<button type="button" class="gk-out">Wyloguj</button>' +
      '<p class="gk-msg">Przy zadaniu zmienisz status i kategorię, a w „✏️ Treść” tytuł i opis (z linkami). Nowe kategorie: „🏷️ Kategorie”. Na koniec „Zapisz zmiany”. Nowe zadania i terminy dodasz w pełnym edytorze.</p></div>';
  }

  function mount(el, data) {
    var only = el.dataset.projekt;
    var list = only ? data.projekty.filter(function (p) { return p.id === only; }) : data.projekty;
    if (!list.length) { el.innerHTML = '<p class="gk-empty">Brak zadań dla tego projektu.</p>'; return; }
    var admin = el.gk && el.gk.admin;
    el.innerHTML = (admin ? adminBar() : '') +
      (list.length > 1 ? '<div class="gk-tabs" role="tablist">' + list.map(function (p) { return '<button type="button" class="gk-tab" role="tab">' + esc(p.nazwa) + '</button>'; }).join('') + '</div>' : '') +
      '<div class="gk-body"></div>' + (data.zaktualizowano ? '<p class="gk-info">Ostatnia aktualizacja: ' + esc(data.zaktualizowano) + '</p>' : '');
    var tabs = el.querySelectorAll('.gk-tab');
    function show(i) {
      [].forEach.call(tabs, function (b, j) { b.setAttribute('aria-selected', j === i); });
      renderBoard(el, list[i], data);
    }
    [].forEach.call(tabs, function (b, i) { b.onclick = function () { show(i); }; });
    el.gkShow = function (id) { var i = list.findIndex(function (p) { return p.id === id; }); if (i >= 0) show(i); };
    show(0);
    if (!admin) return;
    function leave(logout) {
      if (el.gk.dirty && !confirm('Masz niezapisane zmiany. Wyjść mimo to?')) return;
      if (logout) gh.logout();
      adminOn(false); el.gkKat = false; el.gkEdit = null;
      if (location.hash === '#admin') history.replaceState(null, '', location.pathname + location.search);
      start(el);
    }
    el.querySelector('.gk-out').onclick = function () { leave(true); };
    el.querySelector('.gk-exit').onclick = function () { leave(false); };
    el.querySelector('.gk-katbtn').onclick = function () {
      el.gkKat = !el.gkKat;
      if (el.gkCur) renderBoard(el, el.gkCur, data);
      var kb = el.querySelector('.gk-katbox'); if (kb) { kb.scrollIntoView({ block: 'nearest' }); kb.querySelector('.gk-knew').focus(); }
    };
    var save = el.querySelector('.gk-save');
    save.onclick = function () {
      save.disabled = true; msg(el, 'Zapisuję…');
      gh.save(el.gk.data, el.gk.sha, 'Zadania: ' + list.map(function (p) { return p.nazwa; }).join(', ') + ' (panel admina)').then(function (sha) {
        el.gk.sha = sha; el.gk.dirty = false;
        msg(el, '✅ Zapisano. Odwiedzający zobaczą zmiany za 1–2 minuty.');
      }).catch(function (e) { save.disabled = false; msg(el, e.message, true); });
    };
  }

  function loginBox(el) {
    var box = document.createElement('div');
    box.className = 'gk-login';
    box.innerHTML = '<p><b>🔧 Logowanie admina</b></p>' +
      '<p>Wklej token GitHuba z prawem zapisu do repozytorium <b>' + GH.repo + '</b>. Zostanie zapamiętany tylko w tej przeglądarce.</p>' +
      '<input type="password" class="gk-tok" autocomplete="off" spellcheck="false" placeholder="github_pat_…" aria-label="Token GitHuba">' +
      '<div class="gk-row"><button type="button" class="gk-save">Zaloguj</button><button type="button" class="gk-cancel">Anuluj</button></div>' +
      '<p class="gk-msg"></p>';
    el.appendChild(box);
    box.querySelector('.gk-cancel').onclick = function () { if (location.hash === '#admin') history.replaceState(null, '', location.pathname + location.search); box.remove(); };
    box.querySelector('.gk-tok').onkeydown = function (e) { if (e.key === 'Enter') box.querySelector('.gk-save').click(); };
    box.querySelector('.gk-save').onclick = function () {
      var t = box.querySelector('.gk-tok').value.trim(), m = box.querySelector('.gk-msg');
      if (!t) return;
      m.className = 'gk-msg'; m.textContent = 'Sprawdzam token…';
      gh.verify(t).then(function () { gh.setToken(t); adminOn(true); start(el); })
        .catch(function (e) { m.className = 'gk-msg err'; m.textContent = e.message; });
    };
  }

  function enterAdmin(el, quiet) {
    if (token()) { adminOn(true); start(el); return; }
    var box = el.querySelector('.gk-login');
    if (!box) { loginBox(el); box = el.querySelector('.gk-login'); }
    if (!quiet) { box.scrollIntoView({ block: 'center' }); box.querySelector('.gk-tok').focus(); }
  }

  var cache = {};
  function load(src) { return cache[src] || (cache[src] = fetch(src, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw r; return r.json(); })); }

  function start(el) {
    el.innerHTML = '<p class="gk-empty">Wczytuję zadania…</p>';
    if (token() && adminOn()) {
      gh.load().then(function (res) {
        if (!res.data) return load(el.dataset.zrodlo || defaultSrc).then(function (d) { return { data: JSON.parse(JSON.stringify(d)), sha: null }; });
        return res;
      }).then(function (res) {
        el.gk = { admin: true, data: res.data, sha: res.sha, dirty: false };
        mount(el, res.data);
        el.dispatchEvent(new CustomEvent('gk-ready', { detail: res.data, bubbles: true }));
      }).catch(function (e) {
        el.gk = null; adminOn(false);
        publicView(el, function () { var b = el.querySelector('.gk-body'); if (b) b.insertAdjacentHTML('beforebegin', '<p class="gk-msg err">Tryb admina niedostępny: ' + esc(e.message) + '</p>'); });
      });
    } else publicView(el);
  }
  function publicView(el, after) {
    load(el.dataset.zrodlo || defaultSrc).then(function (data) {
      el.gk = null;
      mount(el, data);
      el.insertAdjacentHTML('beforeend', '<p class="gk-foot"><button type="button" class="gk-adm" title="Dla zespołu Gildii">Przejdź do trybu administracyjnego</button></p>');
      el.querySelector('.gk-adm').onclick = function () { enterAdmin(el); };
      if (location.hash === '#admin' && !after) enterAdmin(el, true);
      if (after) after();
      el.dispatchEvent(new CustomEvent('gk-ready', { detail: data, bubbles: true }));
    }).catch(function () { el.innerHTML = '<p class="gk-empty">Nie udało się wczytać zadań.</p>'; });
  }

  function init() {
    if (!document.getElementById('gk-style')) {
      var s = document.createElement('style'); s.id = 'gk-style'; s.textContent = CSS; document.head.appendChild(s);
    }
    [].forEach.call(document.querySelectorAll('.gk-kanban'), start);
    window.addEventListener('beforeunload', function (e) {
      var any = [].some.call(document.querySelectorAll('.gk-kanban'), function (el) { return el.gk && el.gk.dirty; });
      if (any) { e.preventDefault(); e.returnValue = ''; }
    });
    window.addEventListener('hashchange', function () {
      if (location.hash === '#admin') [].forEach.call(document.querySelectorAll('.gk-kanban'), function (el) { if (!(el.gk && el.gk.admin)) { enterAdmin(el); el.scrollIntoView(); } });
    });
  }
  window.GildiaKanban = {
    plural: plural, gh: gh, cols: cols, DEFAULT_COLS: DEFAULT_COLS, PRIO: PRIO,
    fmtDate: fmtDate, isLate: isLate, initials: initials, avColor: avColor, rich: rich, helpUrl: helpUrl
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
