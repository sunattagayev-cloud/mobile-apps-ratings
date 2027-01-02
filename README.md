# Mobil ilovalar reytingi

Banklar, to'lov tashkilotlari, marketpleyslar va sug'urta kompaniyalarining jismoniy shaxslar uchun ilovalarini har kuni Google Play va App Store ma'lumotlari asosida baholaydi. Natija brauzerda ochiladigan dashboardda kunlik, haftalik, oylik va yillik reyting ko'rinishida chiqadi.

```
har kuni 00:01 (Toshkent) — tugagan kun uchun
  Google Play ─┐
               ├─► data/snapshots/2027/2027-01-01.csv ─► reyting ─► docs/index.html
  App Store ───┘         (har kun uchun bitta fayl)     (metodika)     (dashboard)
```

## Ishga tushirish

**GitHub'da (avtomatik).** Hech narsa o'rnatish shart emas: `Kunlik reyting` jarayoni jadval bo'yicha o'zi ishlaydi.

- Hozir ishga tushirish: **Actions → Kunlik reyting → Run workflow**.
- Dashboardni sayt qilib ochish: **Settings → Pages → Source: GitHub Actions**, so'ng jarayonni bir marta ishga tushiring. Manzil: `https://<foydalanuvchi>.github.io/mobile-apps-ratings/`.

**O'z kompyuteringizda** (Python 3.11+):

```bash
pip install -r requirements.txt
python -m reyting collect      # kechagi kun ma'lumotini yig'ish (taxminan 3 daqiqa)
python -m reyting build        # reytinglarni hisoblash
```

So'ng `docs/index.html` faylini brauzerda oching. Bitta mustaqil HTML fayl kerak bo'lsa: `python -m reyting build --standalone chiqish/dashboard.html`.

## Kundalik boshqaruv

| Nima kerak | Qayerda |
|---|---|
| Ilova qo'shish, havolani yangilash | `config/ilovalar.xlsx` |
| Ilovani vaqtincha yashirish yoki butunlay chiqarish | `config/ilovalar.xlsx`, `Faol` ustuni (pastga qarang) |
| Yig'ish vaqtini o'zgartirish | `.github/workflows/kunlik.yml` dagi `cron` qatorlari |
| Metodika salmoqlari va chegaralar | `config/sozlamalar.toml` |
| Ro'yxatni tekshirish | `python -m reyting check` |
| Sloganlar, ogohlantirish matni, sayt va Telegram havolalari, tarjimalar (uz, ru, en) | `docs/assets/matn.js` |
| Logotip | `docs/assets/logo.svg` (sarlavha, karta va pastki qismda), `belgi.svg` (brauzer yorlig'i) |

`Faol` ustuni qiymatlari:

| Qiymat | Yig'iladi | Hisobda qatnashadi | Dashboardda ko'rinadi |
|---|---|---|---|
| `ha` | ha | ha | ha |
| `yashirin` | ha | ha, shuning uchun boshqalarning bali o'zgarmaydi | yo'q, o'rinlar usiz beriladi |
| `yo'q` | yo'q | yo'q | yo'q |

O'zgarish `main` ga tushishi bilan reytinglar qayta hisoblanadi. Diqqat: salmoq yoki ro'yxat o'zgarsa, **o'tgan kunlar reytingi ham** yangi qoida bilan qayta hisoblanadi.

## O'tgan oylar tarixini yuklash

Avvalgi skriptlar natijasi yoki tayyor reyting kitobi mos keladi:

```bash
python -m reyting import --sana 2026-11-30 --gplay google_play_ilovalar_statistikasi_30_11_2026.xlsx \
       --appstore appstore_2026-11-30.xlsx --appbrain app_downloads_c.xlsx
python -m reyting import --sana 2026-10-31 --workbook Bank_mobile_apps_2026_10.xlsx
python -m reyting build
```

`data/nashr/oylik.csv` — agentlik avval [Bank-apps-rating](https://github.com/sunattagayev-cloud/Bank-apps-rating) saytida e'lon qilgan oylik natijalar. Ular qayta hisoblanmaydi va faqat oylik hamda yillik reytingda ko'rinadi. Xuddi shu sana uchun xom ma'lumot yuklansa, u ustun turadi. Arxivni yangilash: `python -m reyting import --arxiv bank_apps_database.json`.

## Metodika

Hisob `reyting/scoring.py` da, `Bank_mobile_apps_*.xlsx` formulalariga mos. Har bir sektor alohida baholanadi.

1. **Vertikal ball.** Har yulduz bo'yicha: o'rin 80% + baholar sonidagi ulush 20%; yulduzlar salmog'i 25, 16, 9, 4, 1.
2. **Gorizontal ball.** O'rtacha yulduz / 5 × 100.
3. **Do'kon balli.** Ikkalasining o'rtachasi, Google Play va App Store uchun alohida.
4. **Faollik.** Ilova yoshi 40%, kunlik yuklashlar 30%, kunlik baholar 20%, baholar/yuklashlar 10%.
5. **Yakuniy ball.** Do'kon ballari (baholar soniga mutanosib) 90% + faollik 10%. Shkala milliy, har doim `(uz)` belgisi bilan yoziladi: (uz) AAA (94–100) … (uz) D (0–46).

Excel'da javobi yo'q holatlar uchun qoidalar:

- Hech qaysi do'konda bahosi yo'q ilova reytingga kirmaydi va `n` soniga qo'shilmaydi.
- 40 dan past ball ham `D` bo'ladi (Excel formulasi bu yerda `#N/A` beradi).
- Ilova faqat App Store'da bo'lsa, yuklashlar ko'rsatkichi 0 deb olinadi.

Hisobni Excel bilan solishtirish:

```bash
pip install -r requirements-dev.txt
REYTING_ETALON=/yo'l/Bank_mobile_apps_2026_12.xlsx python -m pytest
```

## Davrlar

Reyting davr ichida ma'lumot yig'ilgan **oxirgi sana** holatiga olinadi: oylik uchun oyning oxirgi kuni, haftalik uchun yakshanba, yillik uchun 31-dekabr. Tugamagan davr «joriy» deb belgilanadi.

Har bir kunning ma'lumoti kun tugagach yig'iladi: 01-yanvar ma'lumoti 02-yanvar 00:01 da, 31-yanvar ma'lumoti 01-fevral 00:01 da. Hisobot kuni har doim **kecha** deb olinadi, shuning uchun GitHub ishni bir necha soat kechiktirsa ham sana adashmaydi. Excel'dan yuklangan kunlar ustidan avtomatik yig'ish yozmaydi.

## Ma'lumot ishonchliligi

- Har so'rov 3 martagacha takrorlanadi, asosiy yig'ishdan keyin yana uch marta (00:31, 01:41 va 05:11) yig'ilmay qolganlari so'raladi. Asosiy yig'ish umuman ishlamagan bo'lsa, shu urinishlar to'liq yig'adi.
- Ilova bir kun yig'ilmasa, oxirgi yaxshi qiymat 7 kungacha ishlatiladi va dashboardda sanasi ko'rsatiladi. Aks holda bitta uzilish butun sektor ballarini siljitib yuborardi.
- Avval bahosi bor ilovada birdan baho ko'rinmay qolsa, bu xato deb qaraladi.
- Muvaffaqiyat 80% dan past bo'lsa, jarayon qizil bo'ladi va GitHub xat yuboradi.
- Yuklashlar soni Google Play sahifasining o'zidan olinadi, AppBrain kerak emas.

## Tuzilishi

```
config/      ilovalar ro'yxati va sozlamalar
reyting/     collect (yig'ish) · scoring (metodika) · build (hisoblash) · importer (tarix)
data/        kunlik suratlar (CSV), e'lon qilingan oylik arxiv, yig'ish jurnali
docs/        dashboard
tests/       testlar
```

Shrift: Sofia Sans (SIL Open Font License, `docs/assets/shrift/LICENSE`).
