// Çalıştır: node --test tests/app.test.js
const test = require("node:test"), assert = require("node:assert");
const C = require("../docs/app/core.js"), D = require("../docs/app/data.js");
const P = { dept: "endustri", city: "Bursa", cities: [], type: "yaz" };
const J = (o) => Object.assign({ id: "1", title: "Üretim Planlama Stajyeri", company: "Örnek", location: "Bursa", country: "TR", tags: [], snippet: "" }, o);

test("bölüm ve şehir eşleşmesi güçlü, başka bölüm zayıf çıkar", () => {
  assert.equal(C.match(J(), P).level, 3);
  assert.equal(C.match(J({ title: "Sosyal Medya Stajyeri", location: "Ankara" }), P).level, 1);
  assert.equal(C.match(J({ title: "Sosyal Medya Stajyeri", location: "Bursa" }), { dept: "pazarlama", city: "Bursa" }).level, 3);
});
test("istenmeyen konu, Almanca ve uzun dönem puanı düşürür", () => {
  const base = C.match(J(), P).score;
  assert.ok(C.match(J({ snippet: "çağrı merkezi" }), { ...P, avoid: "çağrı merkezi" }).score < base);
  assert.ok(C.match(J({ tags: ["almanca"] }), P).score < base);
  assert.ok(C.match(J({ title: "Uzun Dönem Üretim Stajyeri" }), P).score < base);
});
test("kısa anahtar kelime kelime ortasında eşleşmez", () => {
  assert.ok(C.has("hr intern", "hr")); assert.ok(!C.has("three interns", "hr")); assert.ok(!C.has("build team", "ui"));
});
test("ilçe ile bağlanır, büyük İ doğru okunur", () => {
  assert.equal(C.cityOf(J({ location: "Gebze" })), "Kocaeli");
  assert.equal(C.cityOf(J({ location: "İSTANBUL (Avr.)" })), "İstanbul");
  assert.equal(C.cityOf(J({ location: "Berlin", country: "DE" })), null);
  Object.keys(D.DISTRICTS).concat("Iğdır").forEach((c) => assert.ok(D.CITIES[c], c));
  assert.equal(Object.keys(D.CITIES).length, 81);
});
test("sıradaki işler: son tarih, takip ve mülakat", () => {
  const t = "2026-12-21";
  const T = { a: { s: "saved", job: { deadline: "2026-12-23" } }, b: { s: "applied", applied: "2026-12-14" }, c: { s: "applied", applied: "2026-12-15" }, d: { s: "interview", interview: "2026-12-20T10:00" }, e: { s: "applied", applied: "2026-12-07", fu: "2026-12-15", fun: 1 }, f: { s: "applied", applied: "2026-12-01", fu: "2026-12-14", fun: 1 }, g: { s: "saved", job: { deadline: "2026-12-20" } } };
  assert.deepEqual(C.todo(T, t).map((x) => x.id + x.kind).sort(), ["adeadline", "bfollow", "dresult", "ffollow"]);
});
test("haftalık sayım pazartesi başlar", () => {
  const T = { a: { s: "applied", applied: "2026-12-21" }, b: { s: "applied", applied: "2026-12-20" }, c: { s: "offer", applied: "2026-11-01" } };
  assert.deepEqual([C.stats(T, "2026-12-21").week, C.stats(T, "2026-12-20").week, C.stats(T, "2026-12-21").applied], [1, 1, 3]);
});
test("birleştirmede yeni kayıt kazanır, silinen geri gelmez", () => {
  const m = C.merge({ tracks: { a: { s: "", u: 5 }, b: { s: "saved", u: 1 } } }, { profile: { dept: "x", u: 1 }, tracks: { a: { s: "saved", u: 2 }, b: { s: "applied", u: 3 } } });
  assert.equal(m.tracks.a.s, ""); assert.equal(m.tracks.b.s, "applied"); assert.equal(m.profile.dept, "x");
});
test("takvim dosyası", () => {
  const r = C.ics({ a: { s: "saved", job: { title: "Staj; A, B", company: "X", deadline: "2026-12-31", url: "https://e.com" } }, b: { s: "interview", interview: "2027-01-05T14:30", job: { title: "T" } } }, "2026-12-21", "20261221T080000Z");
  assert.equal(r.count, 2); assert.match(r.text, /DTEND;VALUE=DATE:20270101/); assert.match(r.text, /DTSTART:20270105T143000/); assert.match(r.text, /Staj\\; A\\, B/);
});
test("e-posta taslağı profil bilgisini kullanır", () => {
  const m = C.mail("ilk", J(), {}, { name: "Ada", uni: "Örnek Üniversitesi", dept: "endustri", year: "2" });
  assert.match(m.body, /Örnek Üniversitesi, Endüstri Mühendisliği 2\. sınıf öğrencisiyim/); assert.ok(!/\[/.test(m.body));
});
