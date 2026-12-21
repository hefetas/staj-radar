# Staj Radar uygulaması: test yılı ve mağaza planı

Uygulama `docs/app` klasöründedir. Aynı dosyalar hem telefona kurulan web uygulaması hem de mağaza paketi (Capacitor) olarak çalışır.

## Kararlar

- **Kullanıcı:** Türkiye'de zorunlu veya gönüllü staj arayan üniversite öğrencisi. 21 bölüm ve 81 il desteklenir.
- **Fark:** İlan listesi başka yerde de var. Buradaki değer, bölüme göre eşleşme ve başvuru takibidir: son tarih, 7. ve 14. gün takibi, mülakat, e-posta taslağı.
- **Gelir:** Öğrenciye ücretsiz. Para ödeyen taraf işveren olur. Test yılında işveren ilanı da ücretsizdir; ücretlendirmeye ancak düzenli ilan gelirse geçilir.
- **Test yılı:** Mağaza ücreti ödenmez. Telefona web uygulaması olarak kurulur.

## Telefona kurma

- iPhone: Safari'de `https://hefetas.github.io/staj-radar/app/` → Paylaş → Ana Ekrana Ekle
- Android: Chrome'da aynı adres → menü → Uygulamayı yükle

## Yayından önce çözülmesi gerekenler

1. **İlan kaynaklarının izni.** Kariyer.net, Youthall ve üniversite sayfalarındaki ilanlar kişisel kullanım için taranıyor. Ticari uygulamada göstermek için yazılı izin gerekir. Bu yüzden `staj_app_feed()` bu kaynakları yalnızca `staj_allowed` listesindeki hesaplara verir. İzin alınan kaynak `staj_app_sources` tablosuna eklenir. Arbeitnow koşulları da yayından önce yeniden okunmalı.
2. **Ayrı Supabase projesi.** Şu anki proje başka sitelerle ortak. Apple hesabın tamamen silinebilmesini ister; ortak projede bu, diğer sitelerin hesabını da siler. Yeni projede `staj_app_delete_me()` işlevine `delete from auth.users where id = auth.uid()` eklenir.
3. **Mağaza sürümünde giriş.** Google, uygulama içi web görünümünde girişe izin vermez. `@capacitor/browser` ve derin bağlantıyla yapılmalı. Google ile giriş varsa Apple ile giriş de eklenmeli.
4. **Telefon bildirimleri.** Son tarih, takip ve mülakat hatırlatması için `@capacitor/local-notifications`. Apple'ın “yalnızca web sitesi” itirazına karşı da gereklidir.
5. **Hukuk.** KVKK aydınlatma metni, veri sorumlusunun adı ve destek e-postası gizlilik sayfasına eklenir. İşveren ilanı yayımlamanın İŞKUR özel istihdam bürosu izni gerektirip gerektirmediği bir hukukçuya sorulur.
6. **Ad.** “Staj Radar” için App Store, Google Play ve TÜRKPATENT araması yapılır. `appId` ilk yayından sonra değiştirilemez.

## Yıl sonunda bakılacak ölçütler

- Kendi kullanımın: haftada en az 3 gün açıldı mı, başvuruların çoğu buradan mı takip edildi?
- 10-20 öğrencilik deneme grubu: 4. haftada en az üçte biri hâlâ kullanıyor mu?
- En az 5 işveren kendi isteğiyle ilan verdi mi?

Üçü de olumluysa mağazaya çıkılır. İlk ikisi zayıfsa önce ürün düzeltilir.

## Mağaza paketi

Android için Android Studio, iOS için Mac ve Xcode (veya bulut derleme) gerekir.

```powershell
cd mobile
npm install
npx cap add android
npx cap add ios
npx cap sync
```

`npx cap add ios` Mac'te çalıştırılır; Windows'ta sembolik bağlantı izni olmadan yarıda kalır. Bu depoda Android iskeletinin oluştuğu denendi, uygulama paketi henüz derlenmedi.

Hesaplar: Apple Developer Program (yıllık ücretli), Google Play Console (tek seferlik ücretli). Yeni kişisel Play hesaplarında yayından önce kapalı test şartı vardır; güncel koşula hesap açarken bak.
