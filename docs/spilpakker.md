# Spilpakker på Android TV · testversion 19

TV’et kan installere egne, gennemgåede webspil separat fra basispakken.
Brug test-APK’en én gang. Den private udgave indeholder to signerede eksempler.
Den almindelige kildekode bygger uden dem, medmindre TV_DEMO_DIR er sat.

## Prøv uden USB

1. Vælg tandhjulet på forsiden, Opdater, Spilpakker og Installér demo.
2. Åbn Matematik og Skriv svaret. Version 1.0.0 har en blå baggrund.
3. Gå tilbage og vælg Opdater, Spilpakker og Opdatér demo.
4. Åbn spillet igen. Version 1.1.0 har grøn baggrund og en stjerne i overskriften.
5. Luk appen helt og åbn igen. Kontrollér versionen under Spilpakker og Mine spil.
6. Vælg Skriv svaret og Gendan. Kontrollér den blå baggrund.
7. Vælg samme spil igen og Fjern for at fjerne det fra kataloget.

Vælg fil bruger Androids dokumentvælger. Pak zip-filen ud på computeren først.
Nogle TV har ingen filvælger. Brug i så fald demoen. Test med TV’ets fysiske
fjernbetjening i de native dialoger. Connect og den offentlige PWA opdateres separat.

## Arkitektur og grænser

GameStore modtager en strøm. Fire ASCII-byte KPG1 efterfølges af 384 byte
RSA-3072-signatur (SHA256withRSA) over den efterfølgende uændrede ZIP.
En rå udviklingspakke fra game_package.py kan kun bruges i udviklingsværktøjerne.
Signaturen kontrolleres før udpakning. Komprimeret indhold må fylde 32 MiB,
udpakket 64 MiB i alt, 16 MiB pr. fil og højst 2048 filer.
Brug SDK 1, index.html, manifest.json, cover.svg og unikke spil-id’er.
Basisappens id’er og regneliv er reserveret. Nye pakker skal have en højere
numerisk treleddet version end den aktive. Versioner må højst have otte cifre pr. led.

Appen klargør pakken under files/games-v1 og skifter current atomisk.
Kun én tidligere version beholdes. Gendan forbruger denne historik.
Kataloget suppleres ved læsning. Spillets filer får en lokal rute, mens SDK’et
leveres af APK’en. Spillerdata i WebView rulles ikke tilbage. Sørg for kompatible
dataændringer. En afbrudt proces kan efterlade ubrugte filer. Der er ingen
automatisk kontrol af, om spillet kører korrekt efter installation.

## Byg med egen nøgle

Den indbyggede offentlige nøgle gælder testpakken. Gem din private nøgle
uden for Git. Brug en separat nøgle til produktion. Udskift PUBLIC_KEY i
android-tv/src/GameStore.java med resultatet af anden kommando og byg en ny
værtsapp, før du bruger pakker med din egen nøgle.

```bash
openssl genrsa -out ../spil.pem 3072
openssl pkey -in ../spil.pem -pubout -outform DER | openssl base64 -A
python3 tools/game_package.py examples/skriv-svaret --out dist
python3 tools/sign_game.py dist/skriv-svaret-1.0.0.kpg ../spil.pem demo1.kpg
```

Gentag for 1.1.0 med demo2.kpg som output. Sæt TV_DEMO_DIR til mappen
med begge filer før android-tv/build.sh køres. Signeringsværktøjet overskriver
aldrig en eksisterende fil.

## Gentag lagertesten

Brug de to signerede demoer med tilsvarende offentlig nøgle og samme org.json
som Android-buildet.

```bash
work=$(mktemp -d)
javac -cp "$TV_JSON_JAR" -d "$work" android-tv/src/GameStore.java tests/services/GameStoreTest.java
java -cp "$TV_JSON_JAR:$work" dk.kidsgames.tv.preview.GameStoreTest "$work/store" demo1.kpg demo2.kpg
```

Testen dækker installation, filadgang, versionskontrol, ændrede og afbrudte
pakker, genstart, gendannelse og fjernelse. Den simulerer ikke en fysisk Android-enhed.

## Før distribution

Signer kun betroet kode. Spillene deler WebView-origin og har adgang til
platformens JavaScript-bro. Manifestets services beskriver afhængigheder og
håndhæver ingen særskilt isolation. Nye controllerdesign kræver fortsat en
kompatibel fjernbetjening. Planlæg særskilt isolation, nøgleskift, valideret
onlinekatalog, pladsstyring og migrering af indbyggede spil før ekstern udgivelse.
