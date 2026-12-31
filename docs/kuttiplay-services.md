# KuttiPlay Services v1

Dette er en udviklingsgren til egne, gennemgåede webspil. Den bygger videre på TV-kataloget i schema 1 og Connect-protokollen i version 1. Den private TV-udgave 18 bygger videre på Regneliv 17 og udgives separat.

## 1. Hvem ejer hvad?

| Del | Ansvar | Kode |
|---|---|---|
| TV-platform | Menu, katalog, installation og Android | android-tv/src, tv/home |
| Connect | Parring, transport, tilsluttede pladser, farver og master | android-tv/connect, ConnectServer |
| TV-SDK | Spilsession, validering af input, layout, matematik, lyd, lager og ture | shared/kuttiplay.js |
| Mobil | Berøring, mikrofon og lokal genkendelse | android-tv/connect/services/handwriting.js, local-word.js |
| Spil | Mål, regler, indhold, visning og afgørelse af svar | games og examples |
| Pakkeværktøjer | Byg, kontrollér, vis og klargør egne pakker | tools/game_package.py, preview.py, stage_games.py |

Spillets runde og platformens menuvært har forskellige formål. Connect tildeler en fysisk plads. Spillet bestemmer, hvornår den plads skal have turen. En plads er ingen varig børneprofil.

## 2. Prøv den lokale simulator

Brug Python 3.10+ fra projektets rod. Simulatoren lytter kun på 127.0.0.1. Åbn http://127.0.0.1:8765 i en browser. Den viser et TV og én mobil. Ingen Supabase-konto er nødvendig.

```sh
python3 tools/preview.py
```

Skift mellem Skriv svaret, Skriv og gæt og Vanakkam. Skriv svaret er eksemplet på tværs af services. Det beder om et tal, viser regnestykket på TV, genbruger håndskriften, spiller en lydeffekt og gemmer antal rigtige svar lokalt under demoprofilen. Spillet findes i examples, uden automatisk placering på den nuværende forside.

Simulatoren bruger den genererede mobilside med en lokal erstatning for netværksforbindelsen. Ved ændringer af Connects opstart skal simulatorens indkobling i preview.py og testen simulator.py kontrolleres. Den simulerer ikke WebRTC, flere fysiske mobiler eller Androids livscyklus.

## 3. Udvikl et spil

Kopiér examples/skriv-svaret til en selvstændig mappe. Brug samme unikke id i mappenavnet, manifestet og connect-kaldet. Brug små bogstaver, cifre og bindestreg. Inkludér en cover.svg til TV-kataloget. Indlæs SDK'et før spillet med den viste relative sti. Den lokale simulator genkender præcis dette script-tag.

```html
<script src="../../shared/kuttiplay.js"></script>
<script>
const session = KuttiPlay.connect('mit-spil');
session.input.onPress((code, player) => {
  if (code <= 9 || code === 42) {
    const value = Number(KuttiPlay.symbols[code]);
    console.log(player, value);
  }
});
session.controller.layout({layout:'ink', inkMode:'numbers', title:'Mit spil'});
</script>
```

Kald connect én gang pr. spildokument. Registrér input før layoutet sendes. Hvert layout giver et nyt rundenummer. Den aktuelle controller sender p efterfulgt af rundenummer, kolon og en heltalskode. SDK'et ignorerer beskeder fra tidligere runder. Brug ét aktivt inputkald ad gangen. Ved lukning kaldes session.dispose() automatisk på pagehide.

| API | Kontrakt |
|---|---|
| session.players.list(), host() | Læser pladser 1–4 fra Android, 0 betegner ingen vært |
| session.players.watch(fn, 400) | Første status og derefter ændringer. Returnerer stopfunktion. Én aktiv overvågning |
| session.controller.layout(profile, items, seat) | Udeladt plads betyder alle. Ved valgt plads filtreres input. Individuelle layouts kræver players-understøttelse i broen |
| session.input.onPress(fn) | Modtager kode og plads. Spillet validerer de tilladte valg |
| KuttiPlay.multiplayer.turns([4,2]) | current, accepts(id) og advance() følger rækkefølgen. Spillet bestemmer pause og turskift |
| KuttiPlay.math.question(table) | 0 giver plus og minus til 10. 1–12 giver en tabel. Returnerer text, answer og tre choices |
| KuttiPlay.audio.feedback(win) | Korte Web Audio-effekter. Browseren kan kræve en brugerhandling |
| session.storage(profile) | get(key, fallback), set(key, data), remove(key). Højst 65.536 JSON-tegn pr. værdi. Kontrollér returværdien ved skrivning |
| KuttiHandwriting.recognize(strokes, mode) | På mobilen. Hver streg er en liste af [x,y]. Op til 30 streger og 1.600 punkter. numbers eller letters giver et tegn eller null |
| KuttiSpeechModel.create(examples, threshold) | På mobilen. Sammenligner lydmønstre lokalt med matches(sample). capture(level, done) returnerer en stopfunktion |

Håndskrift bruger kode 0–9 for cifre, 10–35 for A–Z, 36 og 37 for nulstilling, 38 for ukendt, 39–41 for Æ, Ø og Å, 42 for tallet 10. Udelad inkMode for at vise begge valg. Tamilsk håndskrift kræver nye skabeloner. Motoren giver ingen kalibreret sandsynlighed.

Vanakkam anvender det eksisterende referenceformat kp-vanakkam-v1 og grænseværdien 6,6. Mobilens vanakkam-visning og referencefil er stadig specifikke for dette spil. Andre ord kræver egne data, test og en tilpasset visning. En lighedsmåling kan ikke bedømme korrekt tamilsk udtale. Mobilens genkendelse kræver den fulde webcontroller og mikrofonadgang for lyd. Der sendes resultatkoder til TV'et.

## 4. Byg og kør pakker

```sh
python3 tools/game_package.py games/vanakkam games/skriv-og-gaet examples/skriv-svaret
python3 tools/preview.py dist/skriv-svaret-1.0.0.kpg dist/vanakkam-1.0.0.kpg dist/skriv-og-gaet-1.0.0.kpg
```

Kataloget i pakkemodus dannes ud fra de valgte filer. Pakkerne læses i hukommelsen. Et nyt spil med et understøttet layout kan vises uden ændringer i simulatorens liste. Vælg kun én version af hvert spil.

En .kpg er en ZIP med manifest.json, index.html og spillets egne filer. Manifestet angiver schema, id, titel, kategori, version, sdk, entry, layout og services. SDK, transport, genkendelsesmotorer og Vanakkams eksisterende model leveres med platformen. Understøttede layouts i værktøjet er ink, speech og numbers. En serviceangivelse er en kompatibilitetskontrol. Den giver ingen sikkerhedsisolation. Højst 2.048 filer, 16 MiB pr. fil og 64 MiB i alt. Brug små filendelser og enkle filnavne.

## 5. Klargør TV-indhold uden at ændre den aktive installation

```sh
python3 tools/stage_games.py --out build/release-001 dist/skriv-svaret-1.0.0.kpg
```

Vælg en ny tom destination, som endnu ikke findes. Værktøjet bygger et komplet katalog med shared, tv og de katalogførte spil. Det bevarer eksisterende spil, tilføjer eller erstatter egne SDK-spil, afviser dubletter og beskytter det fremhævede spil, gamle spil uden manifest og privat Regneliv. Først efter vellykket klargøring får mappen sit endelige navn. Den genererede mappe er et udgivelsesforslag. Den indeholder kun katalogets spil. Undgå at synkronisere med sletning af andre mapper i repositoryet.

Androids nuværende Pack og ContentStore arbejder med katalog og filer. TV'et installerer ikke en løs .kpg direkte. Webcontrolleren skal være kompatibel før et nyt layout aktiveres. TV-version 18 kan fortsat hente eksisterende indhold fra main, som kan erstatte webspil fra testudgaven. Behold derfor test og offentlig udgivelse adskilt.

## 6. Test og frigivelse

```sh
node --test tests/services/services.test.cjs
python3 tests/services/packages.py
python3 tests/services/browser.py
python3 tests/services/simulator.py
```

Browserprøverne kræver Python Playwright og Chromium. CHROMIUM kan angive en installeret browser. Brug Node 20+ til SDK-prøverne. Mobilens kildefiler ligger under android-tv/connect. Ved ændringer skal controller.py og webremote.py køres som i android-tv/build.sh. Kontrollér både remote/index.html og remote/version.txt. Redigér aldrig den genererede side direkte.

Kontrollér før udgivelse på en fysisk telefon og et TV med gammel og ny controller. Start et spil, skift mellem spil, forbind to telefoner, afbryd den passive og derefter den aktive, tjek afvisning af gamle input, afvis mikrofon og prøv igen, og genstart appen. Bevar en fungerende version af både PWA og TV-indhold. Ved fejl gendannes de kendte versioner samlet og buildnummeret på telefonen tjekkes. Bevar profilernes gemte data.

## 7. Kendte grænser og næste trin

- Brug kun gennemgået førstepartskode. Pakker er usignerede. SHA-256 fra bygningen er en kontrolsum. Simulatoren kører spil og controller på samme origin. LocalStorage har navneopdeling, ikke adgangskontrol.
- Næste udgivelsestrin er versionsforhandling med mobilen, underskrevet katalog, individuel installation med tilbageførsel og adskilt lagring. Aktivér først eksterne spil efter isolation og kontrol af rettigheder.
- Regneliv 18 benytter SDK'ets matematik, spillerfarver og turorden. Androids private emulator, gemmepunkter og særlige inputbro forbliver i den private udgave. GitHub-grenen indeholder ingen private spilfiler.
- Næste migrering er fælles layoutbeskeder for de ældre spil, fjernelse af DOM-afhængige adaptere samt adskillelse af spilspecifik mobilkode. Bevægelse, kamera, cloudprofiler, Premium og ekstern spilbutik er ikke med i v1.
