(function (root) {
  "use strict";
  var D = typeof module !== "undefined" ? require("./data.js") : root.SRData;
  var MAP = { "ı": "i", "ş": "s", "ğ": "g", "ü": "u", "ö": "o", "ç": "c", "â": "a", "î": "i", "û": "u", "ä": "a", "ß": "ss" };
  function fold(s) { return String(s || "").toLocaleLowerCase("tr").replace(/[ışğüöçâîûäß]/g, function (c) { return MAP[c]; }).replace(/\u0307/g, ""); }
  function list(s) { return String(s || "").split(",").map(function (x) { return fold(x).trim(); }).filter(Boolean); }

  // Kelime başından eşleşir; kısa kelimeler (hr, ui, cad) tam kelime olmalı
  var RX = {};
  function has(text, kw) {
    var r = RX[kw] || (RX[kw] = new RegExp("(^|[^a-z0-9])" + kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + (kw.length <= 4 ? "(?![a-z0-9])" : "")));
    return r.test(text);
  }
  var KW = {};
  Object.keys(D.DEPTS).forEach(function (k) { KW[k] = list(D.DEPTS[k][1]); });

  /* ---- konum ---- */
  var PLACES = [];
  Object.keys(D.CITIES).forEach(function (c) { PLACES.push([fold(c), c]); });
  Object.keys(D.DISTRICTS).forEach(function (c) { D.DISTRICTS[c].split(" ").forEach(function (d) { PLACES.push([d, c]); }); });
  function cityOf(job) {
    if (isAbroad(job)) return null;
    var t = " " + fold([job.location, job.city].join(" ")).replace(/[^a-z]+/g, " ") + " ", best = null, at = 1e9;
    PLACES.forEach(function (p) { var i = t.indexOf(" " + p[0] + " "); if (i >= 0 && i < at) { at = i; best = p[1]; } });
    return best;
  }
  function km(a, b) {
    var x = D.CITIES[a], y = D.CITIES[b]; if (!x || !y) return null;
    var r = Math.PI / 180, dl = (y[0] - x[0]) * r, dn = (y[1] - x[1]) * r;
    var h = Math.pow(Math.sin(dl / 2), 2) + Math.cos(x[0] * r) * Math.cos(y[0] * r) * Math.pow(Math.sin(dn / 2), 2);
    return Math.round(12742 * Math.asin(Math.sqrt(h)));
  }
  function isAbroad(j) { return (j.country || "TR") !== "TR"; }
  function isRemote(j) { return (j.tags || []).indexOf("uzaktan") >= 0; }

  /* ---- eşleştirme ---- */
  var LONG = ["uzun donem", "long term", "long-term", "part time", "part-time", "yari zamanli", "werkstudent"];
  var SENIOR = ["senior", "mudur", "yeni mezun", "management trainee", "mt programi", "phd", "doktora", "yuksek lisans", "tecrubeli"];
  function match(job, p) {
    var title = fold(job.title), text = title + " " + fold(job.company) + " " + fold(job.snippet);
    var s = 25, plus = [], minus = [], kws = KW[p.dept] || [];
    var inTitle = kws.filter(function (k) { return has(title, k); }), inText = kws.filter(function (k) { return has(text, k); });
    if (inTitle.length) { s += 30 + Math.min(10, (inTitle.length - 1) * 5); plus.push("Başlık bölümünle örtüşüyor"); }
    else if (inText.length) { s += Math.min(18, inText.length * 6); if (inText.length > 1) plus.push("Açıklamada bölümünle ilgili konular var"); }
    if (kws.length && !inTitle.length && Object.keys(KW).some(function (d) { return KW[d].some(function (k) { return has(title, k); }); })) { s -= 12; minus.push("Başka bir bölüme daha yakın görünüyor"); }
    var want = list(p.words), hitT = want.filter(function (w) { return has(title, w); }), hit = want.filter(function (w) { return has(text, w); });
    if (hit.length) { s += Math.min(25, hitT.length * 15 + (hit.length - hitT.length) * 8); plus.push("Aradığın konu geçiyor"); }
    if (list(p.avoid).some(function (w) { return has(text, w); })) { s -= 40; minus.push("İstemediğin bir konu geçiyor"); }
    if (isRemote(job)) { if (p.remote !== false) { s += 12; plus.push("Tamamen uzaktan"); } }
    else if (!isAbroad(job)) {
      var c = cityOf(job), d = c && p.city ? km(p.city, c) : null;
      if (c && c === p.city) { s += 22; plus.push("Yaşadığın şehirde"); }
      else if (c && (p.cities || []).indexOf(c) >= 0) { s += 18; plus.push("Gidebileceğin bir şehirde"); }
      else if (d !== null && d <= 120) { s += 8; plus.push("Yakın şehir, kuş uçuşu " + d + " km"); }
      else if (d !== null && d > 300) { s -= 8; minus.push("Uzak, kuş uçuşu " + d + " km"); }
    }
    if ((job.tags || []).indexOf("almanca") >= 0 && !p.german) { s -= 25; minus.push("Almanca isteyebilir"); }
    if (SENIOR.some(function (w) { return has(title, w); })) { s -= 25; minus.push("Mezun veya deneyimli arıyor olabilir"); }
    if (/kariyer etkinlik|kariyer zirve|mulakat 101|webinar/.test(text)) { s -= 40; minus.push("Staj değil, etkinlik olabilir"); }
    if (p.type === "yaz" && LONG.some(function (w) { return has(text, w); })) { s -= 15; minus.push("Uzun dönem ya da yarı zamanlı olabilir"); }
    s = Math.max(0, Math.min(100, Math.round(s)));
    return { score: s, level: s >= 65 ? 3 : s >= 45 ? 2 : 1, plus: plus, minus: minus };
  }

  /* ---- tarih (yerel gün) ---- */
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function parse(s) { var a = String(s).slice(0, 10).split("-"); return new Date(+a[0], a[1] - 1, +a[2], 12); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
  function daysTo(s, today) { return s ? Math.round((parse(s) - parse(today)) / 864e5) : null; }

  /* ---- sıradaki işler ---- */
  function todo(tracks, today) {
    var out = [];
    Object.keys(tracks).forEach(function (id) {
      var t = tracks[id], j = t.job || {}, d;
      if (t.s === "saved" && j.deadline) {
        d = daysTo(j.deadline, today);
        if (d >= 0 && d <= 14) out.push({ id: id, k: d, kind: "deadline", text: d === 0 ? "Son başvuru bugün" : "Son başvuruya " + d + " gün" });
      }
      // İlk takip 7. günde, ikincisi en erken 14. günde ve ilkinden 7 gün sonra
      if (t.s === "applied" && t.applied && (t.fun || 0) < 2) {
        d = -daysTo(t.applied, today);
        if (d >= (t.fun ? 14 : 7) && (!t.fu || -daysTo(t.fu, today) >= 7)) out.push({ id: id, k: 3, kind: "follow", text: d + " gündür yanıt yok" });
      }
      if (t.s === "interview") {
        if (!t.interview) out.push({ id: id, k: 2, kind: "date", text: "Mülakat tarihini ekle" });
        else {
          d = daysTo(t.interview, today);
          if (d < 0) out.push({ id: id, k: 1, kind: "result", text: "Mülakat nasıl geçti?" });
          else if (d <= 21) out.push({ id: id, k: d, kind: "interview", text: d === 0 ? "Mülakat bugün" : d === 1 ? "Mülakat yarın" : "Mülakata " + d + " gün" });
        }
      }
    });
    return out.sort(function (a, b) { return a.k - b.k; });
  }
  function weekStart(today) { return addDays(today, -((parse(today).getDay() + 6) % 7)); }
  function stats(tracks, today) {
    var r = { applied: 0, interview: 0, offer: 0, rejected: 0, saved: 0, week: 0 }, ws = weekStart(today);
    Object.keys(tracks).forEach(function (id) {
      var t = tracks[id];
      if (t.s === "saved") r.saved++;
      if (["applied", "interview", "offer", "rejected"].indexOf(t.s) < 0) return;
      r.applied++;
      if (t.interview || t.s === "interview" || t.s === "offer") r.interview++;
      if (t.s === "offer") r.offer++;
      if (t.s === "rejected") r.rejected++;
      if (t.applied && t.applied >= ws && t.applied <= today) r.week++;
    });
    return r;
  }

  /* ---- cihazlar arası birleştirme: her kayıtta en son değişen kazanır ---- */
  function newer(a, b) { if (!a) return b; if (!b) return a; return (b.u || 0) > (a.u || 0) ? b : a; }
  function merge(a, b) {
    a = a || {}; b = b || {};
    var out = { v: 1, profile: newer(a.profile, b.profile), checks: newer(a.checks, b.checks), tracks: {} };
    [a.tracks || {}, b.tracks || {}].forEach(function (m) { Object.keys(m).forEach(function (k) { out.tracks[k] = newer(out.tracks[k], m[k]); }); });
    return out;
  }

  /* ---- takvim dosyası ---- */
  function icsText(s) { return String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
  function ics(tracks, today, stamp) {
    var L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Staj Radar//TR", "CALSCALE:GREGORIAN"], n = 0;
    function ev(id, date, title, url) {
      n++;
      var day = date.slice(0, 10).replace(/-/g, "");
      L.push("BEGIN:VEVENT", "UID:" + id.replace(/[^a-z0-9]/gi, "-") + "@stajradar", "DTSTAMP:" + stamp);
      if (date.length > 10) L.push("DTSTART:" + day + "T" + date.slice(11, 16).replace(":", "") + "00", "DURATION:PT1H");
      else L.push("DTSTART;VALUE=DATE:" + day, "DTEND;VALUE=DATE:" + addDays(date, 1).replace(/-/g, ""));
      L.push("SUMMARY:" + icsText(title)); if (/^https?:/.test(url || "")) L.push("URL:" + url);
      L.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsText(title), "TRIGGER:-P1D", "END:VALARM", "END:VEVENT");
    }
    Object.keys(tracks).forEach(function (id) {
      var t = tracks[id], j = t.job || {}, nm = [j.company, j.title].filter(Boolean).join(" · ");
      if (t.s === "saved" && j.deadline && j.deadline >= today) ev(id + "-son", j.deadline, "Son başvuru: " + nm, j.url);
      if (t.s === "interview" && t.interview && t.interview.slice(0, 10) >= today) ev(id + "-mulakat", t.interview, "Mülakat: " + nm, j.url);
      if (t.s === "applied" && t.applied && addDays(t.applied, 7) >= today) ev(id + "-takip", addDays(t.applied, 7), "Başvurunu takip et: " + nm, j.url);
    });
    L.push("END:VCALENDAR");
    var out = L.map(function (l) { var o = []; while (l.length > 60) { o.push(l.slice(0, 60)); l = " " + l.slice(60); } o.push(l); return o.join("\r\n"); });
    return { count: n, text: out.join("\r\n") + "\r\n" };
  }

  /* ---- e-posta taslakları ---- */
  function mail(kind, job, t, p) {
    var name = p.name || "[Ad Soyad]", dept = !p.dept || p.dept === "diger" ? "[bölümün]" : D.DEPTS[p.dept][0];
    var who = (p.uni || "[üniversiten]") + ", " + dept + (p.year ? " " + p.year + ". sınıf" : "") + " öğrencisiyim. ";
    var foot = "\n\nZaman ayırdığınız için teşekkür ederim.\n\nSaygılarımla,\n" + name;
    var pos = (job.company ? job.company + " bünyesindeki " : "") + "“" + job.title + "” ";
    if (kind === "takip") return { subject: "Staj başvurum hakkında: " + name, body: "Merhaba,\n\n" + who + pos + "pozisyonuna " + (t && t.applied ? parse(t.applied).toLocaleDateString("tr-TR", { day: "numeric", month: "long" }) + " tarihinde " : "") + "başvurmuştum. Başvurumun durumu hakkında bilgi alabilir miyim?" + foot };
    if (kind === "tesekkur") return { subject: "Görüşme için teşekkürler: " + name, body: "Merhaba,\n\n" + pos + "pozisyonu için yaptığımız görüşmeye zaman ayırdığınız için teşekkür ederim. Ekibi ve işi daha yakından tanımak ilgimi artırdı. İletmemi istediğiniz ek bir bilgi olursa memnuniyetle paylaşırım.\n\nSaygılarımla,\n" + name };
    var words = String(p.words || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 3);
    return { subject: "Staj başvurusu: " + name, body: "Merhaba,\n\n" + who + pos + "ilanınıza başvurmak istiyorum." + (words.length ? " Özellikle şu konularda kendimi geliştirmek istiyorum: " + words.join(", ") + "." : "") + (p.when ? " Uygun olduğum dönem: " + p.when + "." : "") + "\n\nÖzgeçmişim ektedir. Uygun görürseniz kısa bir görüşmeden memnuniyet duyarım." + foot };
  }

  /* ---- Instagram / LinkedIn gönderisinden ilan bilgisi ---- */
  var MONTHS = ["ocak", "subat", "mart", "nisan", "mayis", "haziran", "temmuz", "agustos", "eylul", "ekim", "kasim", "aralik"];
  var INTERN = /(^|[^a-z])(staj|intern|trainee)/;
  function dates(text, today) {
    var out = [], m, rx = /(\d{1,2})[.\/-](\d{1,2})[.\/-](20\d\d)|(\d{1,2}) (ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)(?: (20\d\d))?/g;
    while ((m = rx.exec(text))) {
      var d = +(m[1] || m[4]), mo = m[2] ? +m[2] : MONTHS.indexOf(m[5]) + 1, y = m[3] || m[6];
      if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
      var md = "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0");
      if (!y) { y = +today.slice(0, 4); if (y + md < today) y++; }
      out.push({ at: m.index, end: rx.lastIndex, day: y + md });
    }
    return out;
  }
  function readPost(raw, today) {
    var text = String(raw || "").normalize("NFKC").trim(), url = (text.match(/https?:\/\/[^\s<>"]+/i) || [""])[0].replace(/[.,;:!?)]+$/, "");
    if (/^https?:\/\/([a-z]+\.)?(instagram|linkedin)\.com\//i.test(url)) url = url.replace(/[?#].*$/, "");
    var plain = text.replace(/https?:\/\/\S+/gi, " "), slug = "", company = "", m;
    try { slug = decodeURIComponent(url); } catch (e) { slug = url; }
    if ((m = slug.match(/linkedin\.com\/jobs\/view\/(.+?)-\d{6,}/i))) { m = m[1].split("-at-"); slug = m[0]; company = (m[1] || "").replace(/-/g, " "); }
    else if ((m = slug.match(/linkedin\.com\/posts\/[^_\/]+_(.+?)-(?:activity|share|ugcpost)-/i))) slug = m[1];
    else slug = "";
    slug = slug.replace(/-/g, " ").trim();
    var lines = plain.split(/\n+/).map(function (l) { return l.replace(/#[^\s#]+/g, " ").replace(/[^\p{L}\p{N}\s.,&'’()\/@:+-]/gu, " ").replace(/\s+/g, " ").replace(/^[\s.,:+-]+/, "").trim(); }).filter(Boolean);
    var hits = lines.filter(function (l) { return INTERN.test(fold(l)); });
    var title = hits.filter(function (l) { return l.length <= 90; })[0] || hits[0] || (INTERN.test(fold(slug)) ? slug : "") || "";
    if (title.length > 90) title = title.slice(0, 90).replace(/\s+\S*$/, "") + "…";
    if (!company && (m = plain.match(/(?:^|\s)@([\w.]{3,30})/))) company = m[1].replace(/[._]+/g, " ").trim();
    // fold tek harfi iki harfe çevirebilir (ß); konumlar bu yüzden yalnızca katlanmış metinde karşılaştırılır
    var f = fold(plain), all = dates(f, today), key = [], k = /son (basvuru|gun|tarih)|deadline|tarihine kadar|kadar basvur|apply by/g;
    while ((m = k.exec(f))) key.push(m.index);
    var due = all.filter(function (d) { return d.day >= today && key.some(function (i) { return i > d.at ? i - d.end < 25 : d.at - i < 60; }); })[0];
    return {
      url: url, title: title, company: company, city: cityOf({ location: plain + " " + slug }) || "", deadline: due ? due.day : "",
      email: (plain.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) || [""])[0], remote: /tamamen uzaktan|%100 uzaktan|fully remote|100% remote/.test(f),
      source: /instagram\.com/i.test(url) ? "Instagram" : /linkedin\.com|lnkd\.in/i.test(url) ? "LinkedIn" : "", snippet: plain.trim().slice(0, 1500)
    };
  }

  var api = { readPost: readPost, fold: fold, has: has, cityOf: cityOf, km: km, isAbroad: isAbroad, isRemote: isRemote, match: match, iso: iso, parse: parse, addDays: addDays, daysTo: daysTo, todo: todo, stats: stats, merge: merge, ics: ics, mail: mail };
  if (typeof module !== "undefined") module.exports = api; else root.SRCore = api;
})(typeof self !== "undefined" ? self : this);
