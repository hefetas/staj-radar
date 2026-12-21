(function () {
  "use strict";
  var C = window.SRCore, D = window.SRData;
  var SB_URL = "https://plaoulgdbgtpqhemfqix.supabase.co";
  var SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYW91bGdkYmd0cHFoZW1mcWl4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5OTQxMTgsImV4cCI6MjEwOTU3MDExOH0.M8qGu503nnnHGEvIwJN1a2tBcfXVDAvvVVxviB2vVF8";
  var sb = window.supabase.createClient(SB_URL, SB_KEY);

  var STATUS = { saved: "Kaydedildi", applied: "Başvuruldu", interview: "Mülakat", offer: "Kabul", rejected: "Olumsuz" };
  var LEVEL = { 3: "Güçlü eşleşme", 2: "İyi eşleşme", 1: "Zayıf eşleşme" };
  var COUNTRY = { DE: "Almanya", GB: "Birleşik Krallık", UK: "Birleşik Krallık", NL: "Hollanda", AT: "Avusturya", CH: "İsviçre", FR: "Fransa" };
  var ICON = {
    bugun: '<path d="M20.5 9A9 9 0 1 1 15 3.5M16 10a4.5 4.5 0 1 1-2-2M12 12l7-7"/>',
    ilanlar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    takip: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 4V3h6v1M8.5 13l2.5 2.5 4.5-5"/>',
    profil: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a8 8 0 0 1 16 0v1"/>',
    save: '<path d="M6 3h12v18l-6-4.5L6 21z"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    go: '<path d="m9 6 6 6-6 6"/>'
  };
  var TABS = [["bugun", "Bugün"], ["ilanlar", "İlanlar"], ["takip", "Takip"], ["profil", "Profil"]];

  /* ---------------- yardımcılar ---------------- */
  function $(id) { return document.getElementById(id); }
  function h(tag, props) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v == null || v === false) return;
      if (k === "class") n.className = v;
      else if (k.slice(0, 2) === "on") n[k] = v;
      else if (k === "value" || k === "checked") n[k] = v;
      else n.setAttribute(k, v === true ? "" : v);
    });
    [].slice.call(arguments, 2).forEach(function add(c) {
      if (c == null || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else n.appendChild(typeof c === "object" ? c : document.createTextNode(c));
    });
    return n;
  }
  function icon(name) {
    var s = h("span", { class: "ic", "aria-hidden": "true" });
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICON[name] + "</svg>";
    return s;
  }
  function btn(text, fn, cls) { return h("button", { type: "button", class: "btn " + (cls || ""), onclick: fn }, text); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function drop(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function safeUrl(u) { return /^(https?:\/\/|mailto:)/i.test(u || "") ? u : null; }
  function today() { return C.iso(new Date()); }
  function dateTr(s, o) { return C.parse(s).toLocaleDateString("tr-TR", o || { day: "numeric", month: "long" }); }
  function ago(ts) {
    var m = Math.round((Date.now() - new Date(ts)) / 6e4);
    return m < 2 ? "az önce" : m < 60 ? m + " dk önce" : m < 1440 ? Math.round(m / 60) + " saat önce" : Math.round(m / 1440) + " gün önce";
  }
  var toastT;
  function toast(msg, undo) {
    var t = $("toast"); t.textContent = ""; t.appendChild(h("span", {}, msg));
    if (undo) t.appendChild(h("button", { type: "button", onclick: function () { t.hidden = true; undo(); } }, "Geri al"));
    t.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, undo ? 6000 : 3000);
  }
  function copy(text) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { toast("Kopyalandı"); }, function () { toast("Kopyalanamadı. Metni seçip elle kopyala."); });
  }
  function download(name, text, type) {
    var a = h("a", { href: URL.createObjectURL(new Blob([text], { type: type })), download: name });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }

  /* ---------------- durum ---------------- */
  var user = null, doc = C.merge(load("sra.doc", null), null), feed = load("sra.feed", { jobs: [] });
  var feedState = "loading", syncState = "", jobsById = {}, matches = {};
  var tab = "bugun", view = { q: "", chip: "hepsi", city: "", sort: "match", weak: false, n: 30, seg: "applied" };
  function prof() { return doc.profile || {}; }
  function track(id) { var t = doc.tracks[id]; return t && t.s ? t : null; }
  function live() { var o = {}; Object.keys(doc.tracks).forEach(function (k) { if (doc.tracks[k].s) o[k] = doc.tracks[k]; }); return o; }
  function indexFeed() { jobsById = {}; matches = {}; (feed.jobs || []).forEach(function (j) { jobsById[j.id] = j; }); }
  function matchOf(j) { return matches[j.id] || (matches[j.id] = C.match(j, prof())); }
  function jobOf(id) { return jobsById[id] || (doc.tracks[id] && doc.tracks[id].job) || null; }

  function save() { if (!store("sra.doc", doc)) toast("Cihazda yer kalmadı, değişiklik kaydedilemedi."); queuePush(); }
  function setTrack(id, fields) {
    var old = doc.tracks[id] || {}, j = jobOf(id) || {};
    doc.tracks[id] = Object.assign({}, old, { job: { title: j.title, company: j.company, location: j.location, url: j.url, deadline: j.deadline, source: j.source, snippet: jobsById[id] ? undefined : j.snippet, tags: j.tags } }, fields, { u: Date.now() });
    save();
  }
  function setStatus(id, s, quiet) {
    var before = doc.tracks[id] ? Object.assign({}, doc.tracks[id]) : null, f = { s: s };
    if (s === "applied" && !(before && before.applied)) f.applied = today();
    setTrack(id, f); render();
    if (!quiet) toast(s === "hidden" ? "İlan gizlendi" : s ? STATUS[s] + " olarak işaretlendi" : "Listeden çıkarıldı", function () {
      doc.tracks[id] = Object.assign({}, before || { s: "" }, { u: Date.now() }); save(); render();
    });
  }
  function setProfile(f) { doc.profile = Object.assign({}, prof(), f, { u: Date.now() }); matches = {}; save(); }

  /* ---------------- hesap ve eşitleme ---------------- */
  var pushT, syncing = null;
  function queuePush() { if (!user) return; clearTimeout(pushT); pushT = setTimeout(sync, 1200); }
  function sync() {
    if (!user) return Promise.resolve(false);
    if (syncing) return syncing.then(sync);
    clearTimeout(pushT);
    syncing = sb.from("staj_app_users").select("doc").maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      var first = !r.data;
      if (first && feedState !== "ok") throw new Error("ilanlar gelmeden eski işaretler alınamaz");
      return (first && feed.full ? importOld() : Promise.resolve()).then(function () {
        doc = C.merge(doc, r.data && r.data.doc); matches = {}; store("sra.doc", doc);
        return sb.from("staj_app_users").upsert({ user_id: user.id, doc: doc, updated_at: new Date().toISOString() });
      });
    }).then(function (r) { if (r.error) throw r.error; syncState = "ok"; return true; })
      .catch(function () { syncState = "error"; return false; })
      .then(function (ok) { syncing = null; return ok; });
    return syncing;
  }
  // Eski sitedeki işaretler ilk girişte bir kez alınır
  function importOld() {
    return sb.from("staj_marks").select("job_id,status,note,contact,applied_at").then(function (r) {
      (r.data || []).forEach(function (m) {
        if (doc.tracks[m.job_id] || (!STATUS[m.status] && m.status !== "hidden")) return;
        var j = jobsById[m.job_id], name = m.job_id.replace(/^(firma|prog):/, "").replace(/-/g, " ");
        doc.tracks[m.job_id] = {
          s: m.status, note: m.note || "", contact: m.contact || "", applied: m.applied_at || null, u: 1,
          job: j ? { title: j.title, company: j.company, location: j.location, url: j.url, deadline: j.deadline, source: j.source }
            : { title: name === m.job_id ? "Yayından kalkmış ilan" : name, company: "", source: "Eski site" }
        };
      });
    });
  }
  function login() {
    if (window.Capacitor) { toast("Giriş bu sürümde henüz yok. Misafir olarak kullanabilirsin."); return; }
    // Dönüş adresi izinli olan ana sayfadır; ana sayfa bu işareti görünce uygulamaya yönlendirir
    store("sra.return", 1);
    sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: new URL("../", location.href).href.split(/[?#]/)[0] } })
      .then(function (r) { if (r.error) { drop("sra.return"); toast("Giriş başlatılamadı. Bağlantını kontrol et."); } });
  }
  function resetLocal() { clearTimeout(pushT); ["sra.doc", "sra.owner", "sra.feed", "sra.pending"].forEach(drop); doc = C.merge(null, null); feed = { jobs: [] }; indexFeed(); }
  function logout() {
    sync().then(function (ok) {
      if (!ok && !confirm("Son değişiklikler hesabına kaydedilemedi. Çıkarsan bu cihazdaki kopya silinir. Yine de çıkılsın mı?")) return;
      return sb.auth.signOut().then(function () { resetLocal(); location.reload(); });
    });
  }
  function deleteData() {
    if (!confirm("Profilin, takip listen, ilanların ve bildirimlerin kalıcı olarak silinecek. Bu işlem geri alınamaz. Devam edilsin mi?")) return;
    (user ? sb.rpc("staj_app_delete_me") : Promise.resolve({})).then(function (r) {
      if (r.error) { toast("Silinemedi. Bağlantını kontrol edip tekrar dene."); return; }
      var me = user; user = null; resetLocal();
      return (me ? sb.auth.signOut() : Promise.resolve()).then(function () { location.reload(); });
    });
  }
  function loadFeed() {
    if (!feed.jobs.length) feedState = "loading";
    return sb.rpc("staj_app_feed").then(function (r) {
      if (r.error || !r.data) throw r.error;
      feed = r.data; feed.at = Date.now(); feedState = "ok"; indexFeed(); store("sra.feed", feed);
    }).catch(function () { feedState = feed.jobs.length ? "stale" : "error"; });
  }

  /* ---------------- pencere ---------------- */
  var sheet = $("sheet"), sheetDraw = null;
  function openSheet(draw) { sheetDraw = draw; drawSheet(); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
  function drawSheet() {
    var box = $("sheetBody"); box.textContent = "";
    box.appendChild(h("button", { type: "button", class: "x", "aria-label": "Kapat", onclick: closeSheet }, icon("close")));
    sheetDraw(box);
  }
  function closeSheet() { sheet.close(); }
  sheet.addEventListener("close", function () { sheetDraw = null; render(); });
  sheet.addEventListener("click", function (e) { if (e.target === sheet) closeSheet(); });

  /* ---------------- ortak parçalar ---------------- */
  function place(j) { return [j.company, j.location || COUNTRY[j.country]].filter(Boolean).join(" · "); }
  function signal(level) { return h("span", { class: "sig l" + level }, h("i"), h("i"), h("i"), h("b", {}, LEVEL[level])); }
  function tags(j) {
    var t = [], d = C.daysTo(j.deadline, today());
    if (d !== null && d >= 0) t.push(h("span", { class: "tag" + (d <= 7 ? " hot" : "") }, d === 0 ? "Son gün" : d <= 30 ? d + " gün kaldı" : "Son: " + dateTr(j.deadline)));
    if (isFresh(j)) t.push(h("span", { class: "tag new" }, "Yeni"));
    if (C.isRemote(j)) t.push(h("span", { class: "tag" }, "Uzaktan"));
    if (j.paid === true) t.push(h("span", { class: "tag" }, "Ücretli"));
    if (j.direct) t.push(h("span", { class: "tag" }, "Doğrudan işverenden"));
    return t;
  }
  function isFresh(j) { return j.first_seen && Date.now() - new Date(j.first_seen) < 3 * 864e5; }
  function card(j) {
    var t = track(j.id), saved = !!t;
    return h("article", { class: "card" },
      h("button", { type: "button", class: "open", onclick: function () { openJob(j.id); } },
        signal(matchOf(j).level), h("h3", {}, j.title), h("p", {}, place(j)),
        h("span", { class: "tags" }, t && t.s !== "saved" ? h("span", { class: "tag new" }, STATUS[t.s]) : null, tags(j))),
      h("button", { type: "button", class: "mark", "aria-pressed": String(saved), "aria-label": saved ? "Takip listesinde, detayı aç" : "Kaydet: " + j.title,
        onclick: function () { if (t && t.s !== "saved") openJob(j.id); else setStatus(j.id, saved ? "" : "saved"); } }, icon("save")));
  }
  function empty(title, text, action) { return h("div", { class: "empty" }, h("h3", {}, title), h("p", {}, text), action); }
  function field(label, input, hint) {
    return h("label", { class: "field" }, h("span", {}, label), input, hint ? h("small", {}, hint) : null);
  }
  function select(opts, val, fn) {
    var s = h("select", { onchange: function () { fn(s.value); } }, opts.map(function (o) { return h("option", { value: o[0] }, o[1]); }));
    s.value = val == null ? "" : val; return s;
  }
  function text(val, fn, props) { var i = h("input", Object.assign({ type: "text", value: val || "" }, props)); i.onchange = function () { fn(i.value.trim()); }; return i; }
  function toggle(label, val, fn) { var i = h("input", { type: "checkbox", checked: !!val, onchange: function () { fn(i.checked); } }); return h("label", { class: "check" }, i, h("span", {}, label)); }
  function cityOpts(first) { return [["", first]].concat(Object.keys(D.CITIES).map(function (c) { return [c, c]; })); }
  function deptOpts() { return [["", "Bölümünü seç"]].concat(Object.keys(D.DEPTS).map(function (k) { return [k, D.DEPTS[k][0]]; })); }

  /* ---------------- Bugün ---------------- */
  function candidates() {
    var p = prof();
    return (feed.jobs || []).filter(function (j) {
      var d = C.daysTo(j.deadline, today());
      return !(d !== null && d < 0) && (p.abroad || !C.isAbroad(j)) && !(track(j.id) && track(j.id).s === "hidden");
    });
  }
  function byMatch(a, b) { return matchOf(b).score - matchOf(a).score || (b.first_seen || "").localeCompare(a.first_seen || ""); }
  function doneFollow(id) { setTrack(id, { fu: today(), fun: ((doc.tracks[id] || {}).fun || 0) + 1 }); render(); toast("Takip kaydedildi"); }
  function viewToday(box) {
    var p = prof(), st = C.stats(live(), today()), goal = +p.goal || 5, left = Math.max(0, goal - st.week);
    var segs = []; for (var i = 0; i < goal; i++) segs.push(h("i", { class: i < st.week ? "on" : "" }));
    box.appendChild(h("section", { class: "goal" },
      h("h2", {}, left ? "Bu hafta " + left + " başvuru daha" : "Haftalık hedef tamam"),
      h("p", {}, st.week + " / " + goal + " başvuru yaptın" + (st.applied ? ", toplam " + st.applied + "." : ".")),
      h("div", { class: "segs", role: "img", "aria-label": st.week + " / " + goal }, segs)));

    var todos = C.todo(live(), today());
    box.appendChild(h("h2", { class: "sec" }, "Sıradaki işler"));
    if (!todos.length) box.appendChild(h("p", { class: "quiet" }, st.saved || st.applied ? "Bugün bekleyen iş yok." : "İlan kaydettikçe son tarihler, takip günleri ve mülakatlar burada sıralanır."));
    todos.slice(0, 8).forEach(function (t) {
      var j = jobOf(t.id) || {};
      box.appendChild(h("div", { class: "todo" + (t.k <= 3 ? " hot" : "") },
        h("button", { type: "button", class: "open", onclick: function () { openJob(t.id); } }, h("b", {}, t.text), h("span", {}, [j.company, j.title].filter(Boolean).join(" · "))),
        t.kind === "follow" ? h("div", { class: "acts" }, btn("E-posta yaz", function () { openMail(t.id, "takip"); }), btn("Takip ettim", function () { doneFollow(t.id); })) : null));
    });

    var picks = candidates().filter(function (j) { return !track(j.id) && matchOf(j).level >= 2; }).sort(byMatch);
    box.appendChild(h("div", { class: "sec" }, h("h2", {}, "Sana uygun ilanlar"), picks.length > 5 ? h("button", { type: "button", class: "link", onclick: function () { go("ilanlar"); } }, "Tümü (" + picks.length + ")") : null));
    feedNote(box);
    if (feedState === "ok" && !picks.length) box.appendChild(noMatch());
    picks.slice(0, 5).forEach(function (j) { box.appendChild(card(j)); });
  }
  function noMatch() {
    return empty("Şu an güçlü bir eşleşme yok", feed.full || user ? "Profilinde şehir veya konu ekleyerek alanı genişletebilirsin." : "Genel listede Türkiye'den ilan henüz az. Başka yerde bulduğun ilanları Takip'e elle ekleyebilirsin.",
      btn("Tercihleri düzenle", function () { go("profil"); }));
  }
  function feedNote(box) {
    if (feedState === "loading") box.appendChild(h("p", { class: "quiet" }, "İlanlar yükleniyor…"));
    else if (feedState === "error") box.appendChild(empty("İlanlar yüklenemedi", "İnternet bağlantını kontrol edip tekrar dene. Takip listen cihazında duruyor.", btn("Tekrar dene", refresh)));
    else if (feedState === "stale") box.appendChild(h("p", { class: "note" }, "Çevrimdışı: son kaydedilen ilanlar gösteriliyor."));
    else if (feed.updated && Date.now() - new Date(feed.updated) > 2.5 * 864e5) box.appendChild(h("p", { class: "note" }, "İlanlar " + ago(feed.updated) + " güncellendi. Tarama gecikmiş olabilir."));
  }

  /* ---------------- İlanlar ---------------- */
  var CHIPS = [["hepsi", "Hepsi"], ["yeni", "Yeni"], ["yakin", "Son tarihi yakın"], ["uzaktan", "Uzaktan"], ["yurtdisi", "Yurt dışı"]];
  function viewJobs(box) {
    var p = prof(), list = h("div");
    var q = h("input", { type: "search", id: "q", placeholder: "Firma, pozisyon veya şehir ara", "aria-label": "İlan ara", value: view.q });
    q.oninput = function () { view.q = q.value; view.n = 30; drawJobs(list); };
    var cities = {}; candidates().forEach(function (j) { var c = C.cityOf(j); if (c) cities[c] = (cities[c] || 0) + 1; });
    if (view.city && !cities[view.city]) view.city = "";
    var names = Object.keys(cities).sort(function (a, b) { return (b === p.city) - (a === p.city) || a.localeCompare(b, "tr"); });
    box.appendChild(q);
    box.appendChild(h("div", { class: "chips", role: "group", "aria-label": "Filtre" }, CHIPS.filter(function (c) { return c[0] !== "yurtdisi" || p.abroad; }).map(function (c) {
      return h("button", { type: "button", "aria-pressed": String(view.chip === c[0]), onclick: function () { view.chip = c[0]; view.n = 30; render(); } }, c[1]);
    })));
    var cs = select([["", "Tüm şehirler"]].concat(names.map(function (c) { return [c, c + " (" + cities[c] + ")"]; })), view.city, function (v) { view.city = v; view.n = 30; drawJobs(list); });
    cs.setAttribute("aria-label", "Şehir");
    var ss = select([["match", "Eşleşmeye göre"], ["new", "En yeni"], ["due", "Son tarihe göre"]], view.sort, function (v) { view.sort = v; drawJobs(list); });
    ss.setAttribute("aria-label", "Sıralama");
    box.appendChild(h("div", { class: "pair" }, cs, ss));
    box.appendChild(btn("Instagram ve LinkedIn ilanları", openSocial, "wide"));
    feedNote(box); box.appendChild(list); drawJobs(list);
  }
  function drawJobs(box) {
    box.textContent = "";
    if (feedState === "loading" || feedState === "error") return;
    var q = C.fold(view.q).trim();
    var rows = candidates().filter(function (j) {
      var d = C.daysTo(j.deadline, today());
      if (view.chip === "yeni" && !isFresh(j)) return false;
      if (view.chip === "yakin" && !(d !== null && d <= 14)) return false;
      if (view.chip === "uzaktan" && !C.isRemote(j)) return false;
      if (view.chip === "yurtdisi" && !C.isAbroad(j)) return false;
      if (view.city && C.cityOf(j) !== view.city) return false;
      return !q || C.fold([j.title, j.company, j.location].join(" ")).indexOf(q) >= 0;
    });
    var weak = rows.filter(function (j) { return matchOf(j).level === 1; }).length;
    if (!view.weak && !q) rows = rows.filter(function (j) { return matchOf(j).level > 1; }); else weak = 0;
    rows.sort(view.sort === "new" ? function (a, b) { return (b.first_seen || "").localeCompare(a.first_seen || ""); }
      : view.sort === "due" ? function (a, b) { return (a.deadline || "9").localeCompare(b.deadline || "9") || byMatch(a, b); } : byMatch);
    box.appendChild(h("p", { class: "count", role: "status" }, rows.length + " ilan"));
    rows.slice(0, view.n).forEach(function (j) { box.appendChild(card(j)); });
    if (!rows.length && !weak) box.appendChild(empty("Bu filtreyle ilan yok", "Filtreyi veya aramayı değiştir.", btn("Filtreleri temizle", function () { view.q = ""; view.chip = "hepsi"; view.city = ""; render(); })));
    if (rows.length > view.n) box.appendChild(btn("Daha fazla göster", function () { view.n += 30; drawJobs(box); }, "wide"));
    else if (weak) box.appendChild(btn("Zayıf eşleşmeleri de göster (" + weak + ")", function () { view.weak = true; drawJobs(box); }, "wide"));
  }

  /* ---------------- ilan detayı ---------------- */
  function openLink(id) {
    var j = jobOf(id), u = safeUrl(j && j.url); if (!u) return;
    if (!track(id) || track(id).s === "saved") store("sra.pending", { id: id, at: Date.now() });
    if (u.indexOf("mailto:") === 0) location.href = u; else window.open(u, "_blank", "noopener");
  }
  function openJob(id) {
    openSheet(function (box) {
      var j = jobOf(id); if (!j) { box.appendChild(h("p", {}, "Bu ilan artık yayında değil.")); return; }
      var t = track(id), m = jobsById[id] ? matchOf(jobsById[id]) : null;
      function st(s) { return function () { setStatus(id, s, true); drawSheet(); }; }
      box.appendChild(h("h2", {}, j.title)); box.appendChild(h("p", { class: "lead" }, place(j)));
      box.appendChild(h("div", { class: "tags" }, tags(j)));
      box.appendChild(h("div", { class: "acts main" },
        safeUrl(j.url) ? btn(j.direct ? "Başvur" : "İlana git", function () { openLink(id); }, "pri") : null,
        !t ? btn("Kaydet", st("saved")) : null,
        !t || t.s === "saved" ? btn("Başvurdum", st("applied")) : null));
      if (t && t.s !== "hidden") {
        box.appendChild(field("Durum", select(Object.keys(STATUS).map(function (k) { return [k, STATUS[k]]; }).concat([["", "Listeden çıkar"]]), t.s, function (v) { st(v)(); })));
        if (t.s !== "saved") box.appendChild(field("Başvuru tarihi", text(t.applied, function (v) { setTrack(id, { applied: v || null }); }, { type: "date", max: today() })));
        if (t.s === "interview" || t.interview) box.appendChild(field("Mülakat zamanı", text(t.interview, function (v) { setTrack(id, { interview: v || null }); }, { type: "datetime-local" })));
        box.appendChild(field("İletişim", text(t.contact, function (v) { setTrack(id, { contact: v }); }, { placeholder: "Yetkili, e-posta veya telefon", maxlength: 200 })));
        var ta = h("textarea", { rows: 3, maxlength: 2000, placeholder: "Görüşme notu, istenen belgeler…" }); ta.value = t.note || ""; ta.onchange = function () { setTrack(id, { note: ta.value }); };
        box.appendChild(field("Not", ta));
        if (t.s === "interview") box.appendChild(prep());
      }
      if (m) box.appendChild(h("section", { class: "why" }, signal(m.level),
        h("ul", {}, m.plus.map(function (x) { return h("li", { class: "p" }, x); }), m.minus.map(function (x) { return h("li", { class: "m" }, x); })),
        !m.plus.length && !m.minus.length ? h("p", {}, "Profilinle karşılaştıracak yeterli bilgi yok.") : null));
      if (j.snippet) { box.appendChild(h("h3", {}, "İlandan")); box.appendChild(h("p", { class: "body" }, j.snippet + (jobsById[id] && !j.direct && j.snippet.length >= 320 ? "…" : ""))); }
      if (j.source) box.appendChild(h("p", { class: "src" }, "Kaynak: " + j.source + (j.first_seen ? ", " + ago(j.first_seen) + " bulundu" : "")));
      box.appendChild(h("div", { class: "acts" },
        btn("E-posta taslağı", function () { openMail(id, t && t.s === "applied" ? "takip" : t && t.s === "interview" ? "tesekkur" : "ilk"); }),
        feed.full && jobsById[id] ? btn("CV'mi uyarla", function () { openCv(id); }) : null,
        navigator.share && /^http/.test(j.url || "") ? btn("Paylaş", function () { navigator.share({ title: j.title, text: place(j), url: j.url }).catch(function () {}); }) : null,
        t && t.s === "hidden" ? btn("Gizlemeyi kaldır", st("")) : !t || t.s === "saved" ? btn("Gizle", function () { closeSheet(); setStatus(id, "hidden"); }) : null,
        jobsById[id] ? btn("İlanı bildir", function () { openReport(id); }) : null));
    });
  }
  function prep() {
    return h("details", {}, h("summary", {}, "Mülakata hazırlan"), h("ul", {}, [
      "Kendini 60 saniyede anlat: bölüm, ilgi alanı, neden bu staj",
      "Firmanın ne ürettiğini ve son haberini bir cümleyle söyleyebil",
      "Bir ders projesini anlat: sorun, senin yaptığın, sonuç",
      "Zorlandığın bir durumu ve ne öğrendiğini hazırla",
      "Staj tarihlerini, süresini ve sigortayı okulun karşıladığını netleştir",
      "Sor: Stajyerin günlük işi ne olacak, kim yönlendirecek?"].map(function (x) { return h("li", {}, x); })));
  }
  function openMail(id, kind) {
    openSheet(function (box) {
      var j = jobOf(id), t = track(id) || {}, m = C.mail(kind, j, t, prof());
      var to = /@/.test(t.contact || "") ? (t.contact.match(/[^\s,;<>]+@[^\s,;<>]+/) || [""])[0] : /^mailto:/.test(j.url || "") ? j.url.slice(7) : "";
      var toI = h("input", { type: "email", value: to, placeholder: "ik@firma.com" }), su = h("input", { type: "text", value: m.subject }), bo = h("textarea", { rows: 12 }); bo.value = m.body;
      box.appendChild(h("h2", {}, "E-posta taslağı"));
      box.appendChild(h("div", { class: "chips" }, [["ilk", "Başvuru"], ["takip", "Takip"], ["tesekkur", "Teşekkür"]].map(function (k) {
        return h("button", { type: "button", "aria-pressed": String(k[0] === kind), onclick: function () { kind = k[0]; drawSheet(); } }, k[1]);
      })));
      box.appendChild(field("Alıcı", toI)); box.appendChild(field("Konu", su)); box.appendChild(field("Metin", bo, /\[/.test(m.body) ? "Köşeli parantezli yerleri doldur. Profiline ad ve üniversite eklersen otomatik gelir." : null));
      box.appendChild(h("div", { class: "acts main" },
        btn("E-posta uygulamasında aç", function () { location.href = "mailto:" + encodeURIComponent(toI.value.trim()).replace(/%40/g, "@") + "?subject=" + encodeURIComponent(su.value) + "&body=" + encodeURIComponent(bo.value.replace(/\n/g, "\r\n")); }, "pri"),
        btn("Metni kopyala", function () { copy(bo.value); }), btn("İlana dön", function () { openJob(id); })));
    });
  }
  function openReport(id) {
    if (!user) { askLogin("İlan bildirmek için giriş yap."); return; }
    openSheet(function (box) {
      box.appendChild(h("h2", {}, "İlanı bildir"));
      ["Yayından kalkmış", "Staj ilanı değil", "Yanıltıcı veya dolandırıcılık şüphesi", "Benden para istediler", "Uygunsuz içerik"].forEach(function (r) {
        box.appendChild(btn(r, function () {
          sb.rpc("staj_app_report", { p_job: id, p_title: (jobOf(id).title || "").slice(0, 300), p_reason: r }).then(function (x) {
            if (x.error) { toast("Gönderilemedi. Tekrar dene."); return; }
            closeSheet(); setStatus(id, "hidden", true); toast("Bildirimin alındı, ilanı gizledik");
          });
        }, "wide"));
      });
    });
  }
  function askLogin(why) {
    openSheet(function (box) {
      box.appendChild(h("h2", {}, "Giriş gerekli")); box.appendChild(h("p", { class: "lead" }, why));
      box.appendChild(btn("Google ile giriş yap", login, "pri wide"));
    });
  }

  /* ---------------- CV uyarlama (yalnızca izinli hesaplar) ---------------- */
  function openCv(id) {
    var j = jobOf(id), res = null, err = "", t0 = Date.now(), who = [prof().uni, (D.DEPTS[prof().dept] || [""])[0], prof().year ? prof().year + ". sınıf" : "", prof().words].filter(Boolean).join(", ");
    function here() { return sheetDraw === draw; }
    function draw(box) {
      box.appendChild(h("h2", {}, "CV'ni bu ilana uyarla"));
      if (err) box.appendChild(h("p", { class: "note" }, err));
      else if (!res) box.appendChild(h("p", { class: "quiet" }, "Hazırlanıyor, genelde 1-2 dakika sürer. Pencereyi kapatabilirsin, sonuç saklanır."));
      else [["CV", res.cv], ["Ön yazı", res.cover_letter], ["CV'nde eksik kalanlar", (res.missing || []).join("\n")]].forEach(function (x) {
        if (!x[1]) return;
        box.appendChild(h("h3", {}, x[0])); box.appendChild(h("pre", {}, x[1])); box.appendChild(btn("Kopyala", function () { copy(x[1]); }));
      });
      if (res || err) box.appendChild(h("div", { class: "acts" }, btn("Yeniden hazırla", start), btn("İlana dön", function () { openJob(id); })));
      if (res) box.appendChild(h("p", { class: "src" }, "Yapay zekâ hazırladı. Göndermeden önce her satırı kontrol et."));
    }
    function poll() {
      if (!here()) return;
      sb.from("staj_cvs").select("status,data,error").eq("job_id", id).maybeSingle().then(function (r) {
        if (!here()) return;
        var d = r.data;
        if (d && d.status === "done") { res = d.data; drawSheet(); }
        else if (d && d.status === "error") { err = d.error || "Hazırlanamadı."; drawSheet(); }
        else if (Date.now() - t0 > 170000) { err = "Yanıt gecikti. Biraz sonra tekrar dene."; drawSheet(); }
        else setTimeout(poll, 4000);
      });
    }
    function start() {
      res = null; err = ""; t0 = Date.now(); drawSheet();
      sb.functions.invoke("tailor-cv", { body: { job: j, who: who } }).then(function (r) {
        if (!r.error) { poll(); return; }
        var c = r.error.context; (c && c.json ? c.json() : Promise.resolve({})).catch(function () { return {}; }).then(function (b) { err = b.error || "CV servisine ulaşılamadı."; if (here()) drawSheet(); });
      });
    }
    openSheet(draw);
    sb.from("staj_cvs").select("status,data").eq("job_id", id).maybeSingle().then(function (r) {
      if (!here()) return;
      if (r.data && r.data.status === "done") { res = r.data.data; drawSheet(); } else start();
    });
  }

  /* ---------------- Takip ---------------- */
  function viewTrack(box) {
    var all = live(), st = C.stats(all, today()), by = {};
    Object.keys(all).forEach(function (id) { (by[all[id].s] = by[all[id].s] || []).push(id); });
    if (st.applied) {
      var bar = function (label, n) { return h("div", { class: "fun" }, h("span", {}, label), h("i", {}, h("b")), h("strong", {}, String(n))); };
      var f = h("section", { class: "funnel", "aria-label": "Başvuru özeti" });
      [["Başvuru", st.applied], ["Mülakat", st.interview], ["Kabul", st.offer]].forEach(function (x) { var r = bar(x[0], x[1]); r.querySelector("b").style.width = Math.round(x[1] / st.applied * 100) + "%"; f.appendChild(r); });
      box.appendChild(f);
    }
    var segs = Object.keys(STATUS).map(function (k) { return [k, STATUS[k]]; });
    if ((by.hidden || []).length) segs.push(["hidden", "Gizlenen"]);
    if (!by[view.seg]) { var firstFull = segs.filter(function (s) { return by[s[0]]; })[0]; if (firstFull && !view.segPicked) view.seg = firstFull[0]; }
    box.appendChild(h("div", { class: "chips", role: "group", "aria-label": "Durum" }, segs.map(function (s) {
      return h("button", { type: "button", "aria-pressed": String(view.seg === s[0]), onclick: function () { view.seg = s[0]; view.segPicked = true; render(); } }, s[1] + " " + (by[s[0]] || []).length);
    })));
    var ids = (by[view.seg] || []).sort(function (a, b) { return (all[b].u || 0) - (all[a].u || 0); });
    if (!ids.length) box.appendChild(empty("Burada ilan yok", "Beğendiğin ilanı kaydet ya da başka yerde yaptığın başvuruyu ekle."));
    ids.forEach(function (id) {
      var t = all[id], j = jobOf(id) || {}, d = t.s === "saved" ? C.daysTo(j.deadline, today()) : null;
      box.appendChild(h("article", { class: "card" }, h("button", { type: "button", class: "open", onclick: function () { openJob(id); } },
        h("h3", {}, j.title || "İsimsiz ilan"), h("p", {}, place(j)),
        h("span", { class: "tags" },
          d !== null ? h("span", { class: "tag" + (d <= 7 ? " hot" : "") }, d < 0 ? "Süresi doldu" : d === 0 ? "Son gün" : d + " gün kaldı") : null,
          t.applied && t.s !== "saved" ? h("span", { class: "tag" }, "Başvuru: " + dateTr(t.applied)) : null,
          t.interview ? h("span", { class: "tag new" }, "Mülakat: " + dateTr(t.interview) + (t.interview.length > 10 ? " " + t.interview.slice(11, 16) : "")) : null,
          t.note ? h("span", { class: "tag" }, "Not var") : null))));
    });
    box.appendChild(h("div", { class: "acts" }, btn("Başvuru ekle", function () { openAdd(); }, "pri"), btn("Takvime aktar", function () {
      var r = C.ics(all, today(), new Date().toISOString().replace(/[-:]|\.\d+/g, ""));
      if (!r.count) { toast("Takvime eklenecek tarih yok"); return; }
      download("staj-radar.ics", r.text, "text/calendar"); toast(r.count + " tarih hazırlandı");
    })));
  }
  /* ---------------- Instagram ve LinkedIn ---------------- */
  var ACCOUNTS = ["ulusalstajprg", "mtstajprogramlari", "buukariyermerkezi", "bukagem.btu"];
  function takePost(raw) {
    var p = C.readPost(raw, today());
    var old = p.url && Object.keys(live()).filter(function (id) { return (jobOf(id) || {}).url === p.url; })[0];
    if (old) { toast("Bu ilan zaten takibinde"); openJob(old); return; }
    openAdd(p);
  }
  function openSocial() {
    var p = prof(), dept = p.dept && p.dept !== "diger" ? D.DEPTS[p.dept][0] : "", city = p.city || "Türkiye", enc = encodeURIComponent;
    var link = function (label, url) { return h("a", { class: "btn", href: url, target: "_blank", rel: "noopener noreferrer" }, label); };
    openSheet(function (box) {
      var ta = h("textarea", { rows: 5, placeholder: "Gönderinin metnini veya bağlantısını yapıştır" });
      box.appendChild(h("h2", {}, "Instagram ve LinkedIn"));
      box.appendChild(h("p", { class: "lead" }, "Bu siteler otomatik taramaya izin vermiyor. Gördüğün ilanı buraya yapıştır, bilgilerini biz ayıklayıp takibine ekleyelim."));
      box.appendChild(field("Gönderi", ta, "Instagram metni kopyalatmıyorsa ekran görüntüsü al, fotoğraftaki yazıya basılı tutup kopyala."));
      box.appendChild(h("div", { class: "acts" }, btn("İlanı ekle", function () { if (!ta.value.trim()) { toast("Önce gönderiyi yapıştır"); return; } takePost(ta.value); }, "pri"),
        navigator.clipboard && navigator.clipboard.readText ? btn("Panodan yapıştır", function () { navigator.clipboard.readText().then(function (v) { ta.value = v; }, function () { toast("Pano okunamadı, elle yapıştır"); }); }) : null));
      box.appendChild(h("h3", {}, "Yeni ilanları ara"));
      box.appendChild(h("p", { class: "lead" }, "Son bir hafta, " + (dept ? dept + " ve " : "") + city + " için."));
      box.appendChild(h("div", { class: "acts" },
        link("LinkedIn ilanları", "https://www.linkedin.com/jobs/search/?keywords=" + enc((dept + " staj").trim()) + "&location=" + enc(city) + "&f_TPR=r604800&sortBy=DD"),
        link("LinkedIn gönderileri", "https://www.linkedin.com/search/results/content/?keywords=" + enc("stajyer arıyoruz " + city) + "&sortBy=%22date_posted%22&datePosted=%22past-week%22"),
        link("Instagram gönderileri", "https://www.google.com/search?q=" + enc('site:instagram.com "stajyer" ' + city) + "&tbs=qdr:w")));
      box.appendChild(h("h3", {}, "Takip edilecek Instagram hesapları"));
      box.appendChild(h("div", { class: "acts" }, ACCOUNTS.map(function (a) { return link("@" + a, "https://www.instagram.com/" + a + "/"); })));
    });
  }
  function openAdd(post) {
    openSheet(function (box) {
      var t = h("input", { type: "text", required: true, maxlength: 140, placeholder: "Üretim Stajyeri" }), c = h("input", { type: "text", required: true, maxlength: 120 }), l = h("input", { type: "text", maxlength: 60 }),
        u = h("input", { type: "url", placeholder: "https://" }), dl = h("input", { type: "date" }), s = select([["saved", "Kaydet, sonra başvuracağım"], ["applied", "Başvurdum"]], post ? "saved" : "applied", function () {});
      var got = post || {};
      t.value = got.title || ""; c.value = got.company || ""; l.value = got.city || ""; u.value = got.url || ""; dl.value = got.deadline || "";
      box.appendChild(h("h2", {}, post ? "Bilgileri kontrol et" : "Başvuru ekle"));
      box.appendChild(h("p", { class: "lead" }, post ? "Gönderiden bulduklarımız dolu geldi. Yanlış veya boş olanı düzelt." : "LinkedIn, okul panosu veya tanıdık üzerinden bulduğun stajı da buradan takip et."));
      box.appendChild(h("form", { onsubmit: function (e) {
        e.preventDefault();
        var id = "elle:" + Date.now().toString(36);
        doc.tracks[id] = { job: { title: t.value.trim(), company: c.value.trim(), location: l.value.trim(), url: safeUrl(u.value.trim()) || "", deadline: dl.value || null, source: got.source || "Kendi eklediğin", snippet: got.snippet || "", tags: got.remote ? ["uzaktan"] : [] }, contact: got.email || "", u: Date.now() };
        setStatus(id, s.value, true); view.seg = s.value; closeSheet(); toast("Eklendi");
      } }, field("Pozisyon", t), field("Firma", c), field("Şehir", l), field("Bağlantı", u), field("Son başvuru", dl), field("Durum", s), h("button", { class: "btn pri wide" }, "Ekle")));
    });
  }

  /* ---------------- Profil ---------------- */
  function profileFields(part) {
    var p = prof(), up = function (k) { return function (v) { var f = {}; f[k] = v; setProfile(f); }; };
    var others = h("div", { class: "picked" });
    function drawOthers() {
      others.textContent = ""; (prof().cities || []).forEach(function (c) {
        others.appendChild(h("button", { type: "button", "aria-label": c + " şehrini çıkar", onclick: function () { setProfile({ cities: prof().cities.filter(function (x) { return x !== c; }) }); drawOthers(); } }, c + " ×"));
      });
    }
    drawOthers();
    var add = select(cityOpts("Şehir ekle"), "", function (v) { if (v && (prof().cities || []).indexOf(v) < 0) setProfile({ cities: (prof().cities || []).concat(v) }); add.value = ""; drawOthers(); });
    var A = [
      field("Bölüm", select(deptOpts(), p.dept, up("dept"))),
      field("Sınıf", select([["", "Seç"], ["1", "1. sınıf"], ["2", "2. sınıf"], ["3", "3. sınıf"], ["4", "4. sınıf"], ["5", "5. sınıf ve üzeri"]], p.year, up("year")))];
    var B = [
      field("Yaşadığın şehir", select(cityOpts("Şehrini seç"), p.city, up("city"))),
      h("div", { class: "field" }, h("span", {}, "Staj için gidebileceğin diğer şehirler"), others, add),
      toggle("Uzaktan stajları göster", p.remote !== false, up("remote")),
      toggle("Yurt dışı ilanlarını göster", p.abroad, up("abroad")),
      toggle("Almanca biliyorum", p.german, up("german"))];
    var E = [
      field("Staj türü", select([["", "Fark etmez"], ["yaz", "Kısa dönem yaz stajı"], ["uzun", "Uzun dönem veya yarı zamanlı"]], p.type, up("type"))),
      field("Aradığın konular", text(p.words, up("words"), { placeholder: "kalite, veri analizi", maxlength: 200 }), "Virgülle ayır. Bu konular geçen ilanlar öne çıkar."),
      field("İstemediğin konular", text(p.avoid, up("avoid"), { placeholder: "satış, çağrı merkezi", maxlength: 200 }))];
    return part === 1 ? A : part === 2 ? B : part === 3 ? E : A.concat(B, E);
  }
  function group(title, open, kids) { return h("details", { class: "group", open: open }, h("summary", {}, title), kids); }
  function viewProfile(box) {
    var p = prof(), up = function (k) { return function (v) { var f = {}; f[k] = v; setProfile(f); }; };
    box.appendChild(h("section", { class: "acct" }, user
      ? [h("div", {}, h("b", {}, (user.user_metadata && user.user_metadata.full_name) || user.email), h("p", { role: "status" }, syncState === "error" ? "Eşitlenemedi. Değişiklikler bu cihazda duruyor." : "Cihazların arasında eşitleniyor.")), syncState === "error" ? btn("Tekrar dene", function () { sync().then(render); }) : btn("Çıkış yap", logout)]
      : [h("div", {}, h("b", {}, "Misafir olarak kullanıyorsun"), h("p", {}, "Bilgilerin yalnızca bu cihazda. Giriş yaparsan yedeklenir ve diğer cihazlarında açılır.")), btn("Google ile giriş yap", login, "pri")]));
    box.appendChild(group("Eşleşme tercihleri", true, profileFields()));
    box.appendChild(group("E-posta taslakları için bilgiler", false, [
      field("Ad soyad", text(p.name, up("name"), { autocomplete: "name", maxlength: 80 })), field("Üniversite", text(p.uni, up("uni"), { maxlength: 120 })),
      field("Staj dönemin", text(p.when, up("when"), { placeholder: "1 Temmuz - 31 Temmuz 2027", maxlength: 80 })),
      field("Haftalık başvuru hedefi", select(["1", "2", "3", "5", "7", "10"].map(function (n) { return [n, n + " başvuru"]; }), String(p.goal || 5), up("goal")))]));
    box.appendChild(checklist());
    box.appendChild(h("nav", { class: "menu", "aria-label": "Diğer" },
      row("İşverenler için: staj ilanı ver", openPost),
      feed.admin ? row("Yönetim: onay ve bildirimler", openAdmin) : null,
      row("Verilerimi indir", function () { download("staj-radar-verilerim.json", JSON.stringify(doc, null, 2), "application/json"); }),
      h("a", { href: "gizlilik.html" }, "Gizlilik politikası", icon("go")), h("a", { href: "kosullar.html" }, "Kullanım koşulları", icon("go")),
      row(user ? "Hesap verilerimi sil" : "Bu cihazdaki verilerimi sil", deleteData, "danger")));
  }
  function row(label, fn, cls) { return h("button", { type: "button", class: cls, onclick: fn }, label, icon("go")); }
  function checklist() {
    var items = (doc.checks && doc.checks.items) || D.CHECKLIST.map(function (t) { return { t: t, d: false }; });
    function put() { doc.checks = { items: items, u: Date.now() }; save(); }
    var body = h("div"), sum = h("summary");
    function draw() {
      sum.textContent = "Staj belgeleri (" + items.filter(function (x) { return x.d; }).length + "/" + items.length + ")"; body.textContent = "";
      items.forEach(function (it, i) {
        body.appendChild(h("div", { class: "ck" }, toggle(it.t, it.d, function (v) { it.d = v; put(); draw(); }), it.own ? h("button", { type: "button", class: "link", "aria-label": "Sil: " + it.t, onclick: function () { items.splice(i, 1); put(); draw(); } }, "Sil") : null));
      });
      var n = h("input", { type: "text", placeholder: "Kendi maddeni ekle", "aria-label": "Yeni madde", maxlength: 160 });
      body.appendChild(h("form", { class: "pair", onsubmit: function (e) { e.preventDefault(); if (!n.value.trim()) return; items.push({ t: n.value.trim(), d: false, own: true }); put(); draw(); } }, n, h("button", { class: "btn" }, "Ekle")));
      body.appendChild(h("small", {}, "Genel bir listedir. Kesin şartlar için bölümünün staj yönergesine bak."));
    }
    draw(); return h("details", { class: "group" }, sum, body);
  }

  /* ---------------- işveren ilanı ve yönetim ---------------- */
  function openPost() {
    if (!user) { askLogin("Staj ilanı vermek için giriş yap. İlanlar onaydan sonra yayımlanır."); return; }
    openSheet(function (box) {
      var mine = h("div"), f = {
        company: h("input", { type: "text", required: true, minlength: 2, maxlength: 120, autocomplete: "organization" }), title: h("input", { type: "text", required: true, minlength: 5, maxlength: 140 }),
        city: select(cityOpts("Şehir seç"), "", function () {}), deadline: h("input", { type: "date", required: true, min: today(), max: C.addDays(today(), 180) }),
        apply: h("input", { type: "text", required: true, maxlength: 400, placeholder: "https://… veya ik@firma.com" }), body: h("textarea", { rows: 6, required: true, minlength: 40, maxlength: 3000 })
      }, paid = select([["", "Belirtmek istemiyorum"], ["true", "Ücretli"], ["false", "Ücretsiz"]], "", function () {}), rem = h("input", { type: "checkbox" }), send = h("button", { class: "btn pri wide" }, "Onaya gönder");
      f.city.required = true;
      box.appendChild(h("h2", {}, "Staj ilanı ver")); box.appendChild(h("p", { class: "lead" }, "İlanın incelendikten sonra, bölümü ve şehri uyan öğrencilere öne çıkarılarak gösterilir. Deneme döneminde ücretsizdir."));
      box.appendChild(h("form", { onsubmit: function (e) {
        e.preventDefault(); send.disabled = true;
        var p = { remote: rem.checked, paid: paid.value === "" ? null : paid.value === "true" }; Object.keys(f).forEach(function (k) { p[k] = f[k].value.trim(); });
        if (!/^https:\/\/\S+$/.test(p.apply) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.apply)) { send.disabled = false; f.apply.focus(); toast("Başvuru adresi https:// ile başlamalı ya da e-posta olmalı"); return; }
        sb.rpc("staj_app_post", { p: p }).then(function (r) {
          if (r.error) { send.disabled = false; toast(r.error.code === "P0001" ? r.error.message : "Gönderilemedi. Alanları kontrol edip tekrar dene."); return; }
          toast("İlan onaya gönderildi"); drawSheet();
        });
      } }, field("Firma", f.company), field("Pozisyon", f.title), field("Şehir", f.city), h("label", { class: "check" }, rem, h("span", {}, "Tamamen uzaktan")), field("Ücret", paid), field("Son başvuru", f.deadline), field("Başvuru adresi", f.apply), field("Açıklama", f.body, "Yapılacak iş, aranan bölüm ve staj dönemi. Adaydan para talep eden ilanlar yayımlanmaz."), send));
      box.appendChild(mine);
      sb.from("staj_app_posts").select("id,title,status,deadline").order("created_at", { ascending: false }).then(function (r) {
        if (!(r.data || []).length) return;
        mine.appendChild(h("h3", {}, "İlanların"));
        r.data.forEach(function (x) {
          mine.appendChild(h("div", { class: "line" }, h("span", {}, x.title + " · " + ({ bekliyor: "Onay bekliyor", yayinda: "Yayında", reddedildi: "Reddedildi" })[x.status]), btn("Sil", function () {
            if (confirm("Bu ilan kalıcı olarak silinsin mi?")) sb.from("staj_app_posts").delete().eq("id", x.id).then(function (d) { if (d.error) toast("Silinemedi"); else drawSheet(); });
          })));
        });
      });
    });
  }
  function openAdmin() {
    openSheet(function (box) {
      box.appendChild(h("h2", {}, "Yönetim")); var b = h("div", {}, h("p", { class: "quiet" }, "Yükleniyor…")); box.appendChild(b);
      sb.rpc("staj_app_admin").then(function (r) {
        b.textContent = ""; if (r.error) { b.appendChild(h("p", { class: "note" }, "Yüklenemedi.")); return; }
        b.appendChild(h("p", { class: "lead" }, r.data.users + " hesap uygulamayı kullanıyor."));
        b.appendChild(h("h3", {}, "Onay bekleyen ilanlar (" + r.data.posts.length + ")"));
        r.data.posts.forEach(function (x) {
          var dec = function (ok) { return function () { sb.rpc("staj_app_admin_decide", { p_id: x.id, p_ok: ok }).then(function (d) { if (d.error) toast("Kaydedilemedi"); else { drawSheet(); if (ok) loadFeed(); } }); }; };
          b.appendChild(h("section", { class: "post" }, h("b", {}, x.title), h("p", {}, [x.company, x.city, "son " + dateTr(x.deadline), x.apply].join(" · ")), h("p", { class: "body" }, x.body), h("div", { class: "acts" }, btn("Yayımla", dec(true), "pri"), btn("Reddet", dec(false)))));
        });
        b.appendChild(h("h3", {}, "İlan bildirimleri (" + r.data.reports.length + ")"));
        r.data.reports.forEach(function (x) { b.appendChild(h("div", { class: "line" }, h("span", {}, x.reason + " · " + x.title))); });
      });
    });
  }

  /* ---------------- ilk açılış ---------------- */
  var step = 0;
  function onboarding(box) {
    if (step === 0) {
      box.appendChild(h("div", { class: "intro" }, h("div", { class: "dish", "aria-hidden": "true" }, icon("bugun")),
        h("h1", {}, "Stajını bul, başvurunu unutma"), h("p", {}, "Bölümüne ve şehrine uyan ilanları öne çıkarır. Son tarihleri, yanıt bekleyen başvuruları ve mülakatları tek ekranda toplar."),
        btn("Başla", function () { step = 1; render(); }, "pri wide"), user ? null : btn("Hesabım var, giriş yap", login, "wide"),
        h("p", { class: "src" }, "Hesap açmadan da kullanabilirsin. ", h("a", { href: "gizlilik.html" }, "Gizlilik politikası"))));
      return;
    }
    var T = [null, "Ne okuyorsun?", "Nerede staj yapabilirsin?", "Nasıl bir staj arıyorsun?"];
    box.appendChild(h("div", { class: "steps", role: "img", "aria-label": "Adım " + step + " / 3" }, [1, 2, 3].map(function (i) { return h("i", { class: i <= step ? "on" : "" }); })));
    box.appendChild(h("h1", {}, T[step])); profileFields(step).forEach(function (x) { box.appendChild(x); });
    box.appendChild(btn(step === 3 ? "İlanları göster" : "Devam", function () {
      if (step === 1 && !prof().dept) { toast("Bölümünü seç"); return; }
      if (step === 2 && !prof().city) { toast("Yaşadığın şehri seç"); return; }
      if (step === 3) { setProfile({ ready: true }); tab = "bugun"; } else step++;
      window.scrollTo(0, 0); render();
    }, "pri wide"));
    box.appendChild(btn("Geri", function () { step--; render(); }, "wide"));
  }

  /* ---------------- çizim ---------------- */
  function go(t) { tab = t; try { history.replaceState(null, "", "#" + t); } catch (e) {} render(); window.scrollTo(0, 0); }
  function render() {
    var ready = !!prof().ready, box = $("view"); box.textContent = "";
    document.body.classList.toggle("onboard", !ready);
    $("nav").hidden = $("top").hidden = !ready;
    if (!ready) { onboarding(box); return; }
    var n = C.todo(live(), today()).length, nav = $("nav"); nav.textContent = "";
    TABS.forEach(function (t) {
      nav.appendChild(h("button", { type: "button", "aria-current": tab === t[0] ? "page" : null, onclick: function () { go(t[0]); } }, icon(t[0]), h("span", {}, t[1]), t[0] === "bugun" && n ? h("em", { "aria-label": n + " iş" }, String(n)) : null));
    });
    $("title").textContent = TABS.filter(function (t) { return t[0] === tab; })[0][1];
    $("when").textContent = tab === "bugun" ? new Date().toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" }) : tab === "ilanlar" && feed.updated ? "Son tarama " + ago(feed.updated) : "";
    ({ bugun: viewToday, ilanlar: viewJobs, takip: viewTrack, profil: viewProfile })[tab](box);
  }
  function refresh() { return loadFeed().then(sync).then(soft); }
  // Arka planda gelen veri, yazmakta olan kullanıcının alanını silmesin
  function soft() { var a = document.activeElement; if (!sheet.open && !(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName))) render(); }
  function askApplied() {
    var p = load("sra.pending", null); if (!p || Date.now() - p.at < 4000) return;
    drop("sra.pending"); var j = jobOf(p.id), t = track(p.id);
    if (!j || Date.now() - p.at > 864e5 || (t && t.s !== "saved")) return;
    openSheet(function (box) {
      box.appendChild(h("h2", {}, "Bu ilana başvurdun mu?")); box.appendChild(h("p", { class: "lead" }, [j.title, j.company].filter(Boolean).join(" · ")));
      box.appendChild(btn("Evet, başvurdum", function () { setStatus(p.id, "applied", true); closeSheet(); toast("Takibe alındı. 7 gün sonra Bugün ekranında çıkar."); }, "pri wide"));
      box.appendChild(btn("Sonra başvuracağım, kaydet", function () { setStatus(p.id, "saved", true); closeSheet(); }, "wide"));
      box.appendChild(btn("Hayır", closeSheet, "wide"));
    });
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { if (user && pushT) sync(); return; }
    askApplied();
    if (Date.now() - (feed.at || 0) > 30 * 6e4) refresh(); else if (user) sync().then(soft);
  });

  // Android paylaş menüsünden gelen gönderi (manifest share_target)
  var qs = new URLSearchParams(location.search), shared = ["title", "text", "url"].map(function (k) { return qs.get(k); }).filter(Boolean).join("\n");
  if (shared) try { history.replaceState(null, "", location.pathname + "#takip"); } catch (e) {}
  var hash = location.hash.slice(1); if (TABS.some(function (t) { return t[0] === hash; })) tab = hash;
  indexFeed(); if (feed.jobs.length) feedState = "ok";
  render();
  sb.auth.getSession().then(function (r) {
    user = (r.data && r.data.session && r.data.session.user) || null;
    if (user) {
      var owner = load("sra.owner", null);
      if (owner && owner !== user.id) resetLocal(); // başka hesabın kopyası bu hesaba karışmasın
      store("sra.owner", user.id);
    }
    return refresh();
  }).then(function () { if (!sheet.open) { if (prof().ready || step === 0) soft(); if (!shared) askApplied(); } });
  if (shared && prof().ready) takePost(shared);
  if (!window.Capacitor && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js");
})();
