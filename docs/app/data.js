(function (root) {
  "use strict";
  // Bölüm anahtar kelimeleri: ilan başlığında ve açıklamasında aranır (TR, EN, DE)
  var DEPTS = {
    endustri: ["Endüstri Mühendisliği", "endüstri mühendis, industrial engineer, wirtschaftsingenieur, üretim, production, produktion, manufacturing, planlama, planning, kalite, quality, qualität, yalın, lean, tedarik zinciri, supply chain, lojistik, logistics, logistik, süreç, process, proses, prozess, operasyon, operations, iyileştirme, improvement, verimlilik, kaizen, sigma, satın alma, purchasing, procurement, einkauf, stok, inventory, iş etüdü, veri analiz, data analy, iş analiz, business analy"],
    makine: ["Makine Mühendisliği", "makine, mechanical, maschinenbau, imalat, manufacturing, fertigung, bakım, maintenance, instandhaltung, konstrüksiyon, konstruktion, cad, solidworks, catia, autocad, ar-ge, r&d, üretim, production, produktion, montaj, assembly, kalıp, hvac, iklimlendirme, termal, thermal, cnc"],
    otomotiv: ["Otomotiv Mühendisliği", "otomotiv, automotive, araç, vehicle, fahrzeug, motor, powertrain, şasi, chassis, homologasyon, mechanical, makine, ar-ge, r&d, test mühendis, test engineer, cad, catia, üretim, production"],
    mekatronik: ["Mekatronik Mühendisliği", "mekatronik, mechatronic, robot, otomasyon, automation, automatisierung, plc, gömülü, embedded, kontrol sistem, control engineer, sensör, sensor, bakım, maintenance, cad, scada"],
    bilgisayar: ["Bilgisayar / Yazılım Mühendisliği", "yazılım, software, developer, geliştirici, entwickl, programmer, backend, frontend, full stack, fullstack, mobil, mobile, android, ios, web, python, java, javascript, react, devops, cloud, bilgi teknoloji, information technology, informatik, siber, cyber, security engineer, veri, data, yapay zeka, machine learning, artificial intelligence, qa engineer, test otomasyon"],
    elektrik: ["Elektrik-Elektronik Mühendisliği", "elektrik, elektronik, electric, electronic, elektrotechnik, gömülü, embedded, donanım, hardware, fpga, pcb, güç, power systems, enerji, energy, energie, otomasyon, automation, plc, haberleşme, telecom, sinyal, signal"],
    insaat: ["İnşaat Mühendisliği", "inşaat, civil engineer, construction, bauingenieur, bauleit, şantiye, statik, structural, altyapı, infrastructure, yapı, hakediş, metraj, geoteknik, geotechn, revit, bim"],
    mimarlik: ["Mimarlık / İç Mimarlık", "mimar, architect, architekt, interior, revit, sketchup, autocad, bim, peyzaj, landscape, şehir plan, urban plan, 3d görsel"],
    kimya: ["Kimya Mühendisliği", "kimya, chemical, chemie, chemist, laboratuvar, laboratory, labor, proses, process engineer, verfahrenstechnik, petrokimya, polimer, polymer, ilaç, pharma, boya, formülasyon, kalite kontrol, quality control, ar-ge, r&d"],
    gida: ["Gıda Mühendisliği", "gıda, food, lebensmittel, haccp, laboratuvar, laboratory, kalite kontrol, quality control, ürün geliştirme, product development, üretim, production, içecek, beverage, ar-ge, r&d"],
    tekstil: ["Tekstil Mühendisliği / Moda", "tekstil, textile, textil, konfeksiyon, apparel, garment, kumaş, fabric, iplik, yarn, moda, fashion, dokuma, örme, boya, merchandis, numune, koleksiyon"],
    cevre: ["Çevre Mühendisliği", "çevre, environment, umwelt, sürdürülebilir, sustainab, nachhaltig, atık, waste, arıtma, water treatment, karbon, carbon, iklim, climate, iso 14001, esg, isg, iş güvenliği, hse, ehs"],
    isletme: ["İşletme", "işletme, business, betriebswirt, yönetim, management, satış, sales, vertrieb, pazarlama, marketing, finans, finance, muhasebe, accounting, buchhaltung, insan kaynakları, human resources, operasyon, operations, danışman, consulting, proje yönet, müşteri, customer"],
    iktisat: ["İktisat / Maliye / Finans", "finans, finance, finanz, financial, ekonomi, econom, muhasebe, accounting, buchhaltung, denetim, audit, bütçe, budget, controlling, banka, bank, hazine, treasury, yatırım, investment, risk, vergi, tax, steuer, sigorta, insurance, maliye"],
    pazarlama: ["Pazarlama / İletişim", "pazarlama, marketing, marka, brand, sosyal medya, social media, dijital, digital, içerik, content, iletişim, communication, kommunikation, reklam, advertis, halkla ilişkiler, public relations, pr, seo, growth, etkinlik, event, gazetecilik, editör"],
    ik: ["Psikoloji / İnsan Kaynakları", "insan kaynakları, human resources, personal, hr, işe alım, recruit, talent, people, learning and development, psikoloji, psycholog, organizasyonel, employer brand"],
    tasarim: ["Grafik / UI-UX Tasarım", "tasarım, design, grafik, graphic, ui, ux, figma, illustrator, photoshop, motion, video, kreatif, creative, görsel, art director"],
    ticaret: ["Uluslararası Ticaret / Lojistik", "dış ticaret, foreign trade, ihracat, export, ithalat, import, gümrük, customs, zoll, lojistik, logistics, logistik, tedarik, supply chain, satın alma, procurement, purchasing, depo, warehouse, freight, nakliye, uluslararası"],
    istatistik: ["İstatistik / Matematik / Veri", "veri, data, istatistik, statistic, statistik, analitik, analytics, analist, analyst, matematik, mathemat, iş zekası, business intelligence, power bi, sql, python, machine learning, yapay zeka, aktüer, actuar, risk, modelleme"],
    hukuk: ["Hukuk", "hukuk, yasal stajyer, legal, law, avukat, attorney, recht, sözleşme, contract, uyum, compliance, kvkk, gdpr, fikri mülkiyet"],
    saglik: ["Sağlık Bilimleri", "sağlık, health, gesundheit, hemşire, nurs, klinik, clinical, klinisch, hastane, hospital, eczacı, pharma, ilaç, medikal, medical, medizin, fizyoterapi, diyetisyen, beslenme, nutrition, biyomedikal, biomedical, ruhsatlandırma, regulatory"],
    diger: ["Diğer (listede yok)", ""]
  };
  // İl merkezleri (yaklaşık enlem, boylam): kuş uçuşu uzaklık için
  var CITIES = {
    "Adana": [37.0, 35.32], "Adıyaman": [37.76, 38.28], "Afyonkarahisar": [38.76, 30.54], "Ağrı": [39.72, 43.05], "Aksaray": [38.37, 34.03], "Amasya": [40.65, 35.83], "Ankara": [39.93, 32.86], "Antalya": [36.9, 30.7], "Ardahan": [41.11, 42.7], "Artvin": [41.18, 41.82], "Aydın": [37.85, 27.85],
    "Balıkesir": [39.65, 27.89], "Bartın": [41.63, 32.34], "Batman": [37.89, 41.13], "Bayburt": [40.26, 40.22], "Bilecik": [40.14, 29.98], "Bingöl": [38.88, 40.5], "Bitlis": [38.4, 42.11], "Bolu": [40.73, 31.61], "Burdur": [37.72, 30.29], "Bursa": [40.19, 29.06], "Çanakkale": [40.15, 26.41], "Çankırı": [40.6, 33.61], "Çorum": [40.55, 34.95],
    "Denizli": [37.77, 29.09], "Diyarbakır": [37.91, 40.24], "Düzce": [40.84, 31.16], "Edirne": [41.68, 26.56], "Elazığ": [38.68, 39.22], "Erzincan": [39.75, 39.5], "Erzurum": [39.9, 41.27], "Eskişehir": [39.78, 30.52], "Gaziantep": [37.07, 37.38], "Giresun": [40.91, 38.39], "Gümüşhane": [40.46, 39.48], "Hakkari": [37.58, 43.74], "Hatay": [36.2, 36.16],
    "Iğdır": [39.92, 44.05], "Isparta": [37.76, 30.55], "İstanbul": [41.01, 28.98], "İzmir": [38.42, 27.14], "Kahramanmaraş": [37.58, 36.94], "Karabük": [41.2, 32.63], "Karaman": [37.18, 33.22], "Kars": [40.6, 43.1], "Kastamonu": [41.39, 33.78], "Kayseri": [38.73, 35.48], "Kilis": [36.72, 37.12], "Kırıkkale": [39.85, 33.52], "Kırklareli": [41.74, 27.22], "Kırşehir": [39.15, 34.16], "Kocaeli": [40.77, 29.94], "Konya": [37.87, 32.48], "Kütahya": [39.42, 29.98],
    "Malatya": [38.35, 38.31], "Manisa": [38.61, 27.43], "Mardin": [37.31, 40.74], "Mersin": [36.81, 34.64], "Muğla": [37.22, 28.36], "Muş": [38.73, 41.49], "Nevşehir": [38.62, 34.71], "Niğde": [37.97, 34.68], "Ordu": [40.98, 37.88], "Osmaniye": [37.07, 36.25], "Rize": [41.02, 40.52], "Sakarya": [40.77, 30.4], "Samsun": [41.29, 36.33], "Siirt": [37.93, 41.94], "Sinop": [42.03, 35.15], "Sivas": [39.75, 37.02],
    "Şanlıurfa": [37.16, 38.79], "Şırnak": [37.52, 42.46], "Tekirdağ": [40.98, 27.51], "Tokat": [40.31, 36.55], "Trabzon": [41.0, 39.72], "Tunceli": [39.11, 39.55], "Uşak": [38.67, 29.41], "Van": [38.49, 43.38], "Yalova": [40.65, 29.27], "Yozgat": [39.82, 34.81], "Zonguldak": [41.45, 31.79]
  };
  // İlanlarda il yerine geçen ilçe ve bölge adları
  var DISTRICTS = {
    "Bursa": "nilufer osmangazi yildirim gemlik inegol mudanya orhangazi karacabey mustafakemalpasa kestel gursu iznik yenisehir",
    "Kocaeli": "gebze izmit golcuk derince korfez kartepe darica dilovasi", "Sakarya": "adapazari arifiye hendek",
    "İstanbul": "tuzla pendik kartal maltepe atasehir umraniye uskudar kadikoy sancaktepe cekmekoy sultanbeyli ikitelli esenyurt beylikduzu sisli besiktas levent maslak sariyer basaksehir bagcilar avcilar",
    "Tekirdağ": "corlu cerkezkoy kapakli", "Kırklareli": "luleburgaz", "Manisa": "akhisar turgutlu", "Çanakkale": "biga", "Balıkesir": "bandirma gonen", "Afyonkarahisar": "afyon", "İzmir": "aliaga kemalpasa torbali bornova cigli", "Ankara": "cankaya sincan kahramankazan", "Hatay": "iskenderun", "Mersin": "tarsus"
  };
  var CHECKLIST = [
    "Bölümünün staj yönergesini oku: süre, sınıf ve GANO şartı",
    "Staj yerinin bölüm şartlarına uyduğunu staj komisyonundan teyit et",
    "Staj tarihlerini işletmeyle yazılı olarak netleştir",
    "Okulun başvuru ve kabul formunu işletmeye onaylat",
    "Zorunlu staj sigortası için belgeleri okula süresinde teslim et",
    "Staj defterini ve değerlendirme formunu temin et",
    "Staj boyunca her gün rapor için kısa not tut",
    "Defteri ve imzalı belgeleri teslim tarihinden önce ver"
  ];
  var api = { DEPTS: DEPTS, CITIES: CITIES, DISTRICTS: DISTRICTS, CHECKLIST: CHECKLIST };
  if (typeof module !== "undefined") module.exports = api; else root.SRData = api;
})(typeof self !== "undefined" ? self : this);
