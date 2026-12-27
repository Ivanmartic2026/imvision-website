# IM Vision — Design-, a11y- och CRO-granskning
**Datum:** 2026-12-08
**Underlag:** lokal dev-build (Next 16.2.10), 5 sidor: hem (desktop 1440 + mobil 390), sales, contact, sv.
**Metod:** Playwright-rendering, DOM-inspektion, WCAG-kontrastberäkning, kodbasmatchning mot designsystem.

---

## 1. Tillgänglighet (WCAG 2.2 AA) — Betyg: STARK

### Godkänt (verifierat)
| Kontroll | Resultat |
|---|---|
| Kontrast hero H1 `#f2f1ec` på `#070807` | **17.74:1** ✅ (krav 4.5) |
| Kontrast underrubrik `#c7d2ce` | **12.93:1** ✅ |
| Kontrast brödtext/nav `#a3aaa6` | **8.46:1** ✅ (på kort `#0b0d0c`: 8.22) |
| Alt-texter | **19/19 bilder har alt**, 0 utan ✅ |
| Landmarks | header, main, nav, footer ✅ |
| Skip-link | finns ✅ |
| Knappar utan text/aria-label | **0** ✅ |
| Rubrikstruktur | 1x H1, logisk H2→H3 ✅ |
| aria-labels | 10 st, genomtänkta ✅ |
| lang-attribut | `en` på EN-sidan ✅ |

### Att åtgärda
1. **lang på SV-sidan** — sätts idag via inline-JS (`document.documentElement.lang`), vilket körs EFTER första rendering. Skärmläsare och Google läser initial HTML. → Sätt `lang` server-side per route.
2. **Fokusringar** — verifiera synligt tangentbordsfokus på alla interaktiva element (header-telefonknapp, karusellknappar, formulärfält).
3. **Formulärfel** — obligatoriska fält har `*` men ingen `aria-invalid`/`aria-describedby`/lyannonsering (`role="alert"` eller `aria-live`). Fel som bara syns visuellt når inte skärmläsaranvändare.
4. **Bildkarusell** — "Previous/Next project" ✓, men säkerställ ingen autoplay utan paus (WCAG 2.2.2).

---

## 2. Visuell design — Betyg: MYCKET STARK

### Vad som fungerar
- **Konsekvent premiummörk identitet**: `#070807` botten, varm sage-accent, fotorealistiska LED-miljöer. Känns dyrt och branschspecifikt.
- **Typografi**: stor självsäker display (96px H1), tydlig hierarki, bra radlängd.
- **Bildspråk**: starkt — "photon material"-bilderna säljer produkten utan text.
- **CTA-hierarki**: primär (fylld sage) + sekundär (textlänk med pil) — korrekt prioritering.
- **Mobil**: håller ihop, H1 skalar till 2 rader, CTA blir full bredd.
- **Sidkonsekvens**: sales, contact, sv delar exakt samma system. Inget trasigt.

### Förbättringspunkter
1. **Mobil hero tomrum** — nedre ~40% av viewport är tom bildyta. Kan kännas "ofärdig". Överväg scrollindikator eller komprimera höjd.
2. **"See projects" på mobil** blir en tunn textlänk — överväg likvärdig knapp (44px klickyta).
3. **"CONCEPT ENVIRONMENT · PHOTON MATERIAL STUDY"** — bra ärlighet (det är renderingar), men visuellt försumbar. Gör tydligare eller flytta till bild-caption.
4. **Aktiv nav-länk** = understrykning på dark-on-dark, låg kontrast. Överväg accentfärg.
5. **Rubrikens avslutande punkt** — kontrollera att den inte radbryts fult på 768–1024px.

---

## 3. Konvertering/SEO (CRO) — Betyg: BRA, med luckor

### Starkt
- Tydligt värdeerbjudande på alla sidor.
- CTA i header på alla sidor + i hero.
- **Kontaktformulär välkonstruerat**: typval (Buy/Rent/Service) som stora kort, filuppladdning, tydliga obligatoriska fält, "svar inom 24h".
- Trust-signaler: svarstid, geografisk räckvidd, telefon i header.
- Teknisk SEO på plats: `robots.ts` + `sitemap.ts` som metadata-routes (korrekt), canonical, hreflang EN/SV, `llms.txt`.

### Luckor
1. **Ingen social proof högt upp** — inga kundlogotyper, "X installationer" eller omnämnanden förrän långt ned. Största konverteringshämmaren för premium B2B.
2. **Samma "Get a quote" överallt** — överväg kontextuell CTA per sida.
3. **Telefonnummer inkonsekvent** — visas "010 330 46 36" men `tel:`-länken är `+46850520480` (08-nummer). **Kontrollera vilket som är rätt** — detta kan kosta samtal.
4. **Ingen pris-/processtransparens** — "How we work" finns men inga indikativa intervall. B2B-köpare vill veta skalan.
5. **Hreflang** — verifiera att EN↔SV pekar korrekt på varandra.
6. **Tunga hero-bilder** — kör Lighthouse för LCP; hero är sannolikt LCP-elementet.

---

## Prioriterad åtgärdslista

| Prio | Åtgärd | Område |
|---|---|---|
| **1** | Sätt `lang` server-side per route | a11y/SEO |
| **2** | Verifiera tel-nummer 010 vs 08 | CRO |
| **3** | Social proof/kundlogotyper högre upp | CRO |
| **4** | Formulärfel: `aria-invalid` + `aria-live` | a11y |
| **5** | Kör Lighthouse (LCP/CLS), åtgärda hero-bild | Perf/SEO |
| **6** | Mobil hero: fyll tomrummet | Design |
| **7** | Aktiv nav-länk: högre kontrast | Design |
| **8** | Kontextuella CTA per sida | CRO |

---

### Kommentar: dokumentationskonflikt
`PROJECT.md` beskriver **Vercel static export**, medan `next.config.ts` uttryckligen säger **"NOT static export"** (API-routes krävs för `/api/contact`). Live-sajten kör server-runtime, så `next.config.ts` är sanningen. Uppdatera `PROJECT.md` så ingen återinför `output: "export"` och bryter kontaktformuläret.
