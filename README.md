# Glasbreuk Oefenen

Oefen met gebroken ruiten: welke inslag was eerst, van welke kant kwam de kracht en waardoor brak het glas? Elk antwoord wordt meteen nagekeken, met uitleg.

*English: practise reading broken glass: the sequence of impacts, the side of the force and the cause, with an explanation for every answer. Use the English button at the top right.*

![Een ruit met vier inslagen, nagekeken](docs/volgorde.png)

**Alle ruiten zijn door het programma getekend. Er zit geen echt zaakmateriaal in.**

## Gebruiken

1. Download `Glass-Fracture-Practice.html` bij [Releases](../../releases/latest).
2. Dubbelklik op het bestand. Het opent in je browser.
3. Kies bovenaan *Volgorde*, *Breukrand* of *Oorzaak*.

Installeren is niet nodig.

## Wat het kan

- **Volgorde:** beoordeel elk paar inslagen in een ruit met 2, 3 of 4 inslagen. Daarna laat het programma zien waar breuken op elkaar stoppen.
- **Breukrand:** herken een radiale of concentrische breuk en lees de ribbellijnen (Wallnerlijnen) op het breukvlak.
- **Oorzaak:** onderscheid een snel projectiel, een langzame inslag en hitte. Bij een projectiel lees je de kant en de richting af aan een doorsnede van het gat.
- **Niet te bepalen** is ook een goed antwoord, bijvoorbeeld als breuken elkaar niet raken of bij gehard glas.
- **Drie niveaus:** hogere niveaus hebben meer inslagen, vagere lijnen, hackle, verspringende breuken en ontbrekende splinters.
- **Loep:** vergroot de plek onder de muis of je vinger. Met de pijltjestoetsen werkt het ook.
- **Codes:** een code zoals `S2-4821` geeft altijd dezelfde oefening, zodat je die kunt delen.

![De lijnen op een breukvlak](docs/breukrand.png)

## Waar je op moet letten

- Dit is oefenmateriaal. Gebruik het niet voor zaken.
- De breuken groeien volgens de regels hieronder. Het is geen natuurkundige simulatie, en echte ruiten zijn rommeliger.
- Hoe vaak *niet te bepalen* voorkomt, is een eigen keuze en zegt niets over echte zaken.
- De regel voor de lijnen op concentrische breuken komt uit collegedia's. De FBI-procedure bevestigt wel dat die breuken aan de kant van de kracht beginnen, maar noemt de stand van de lijnen niet.
- Getest in Chromium, op computerformaat en telefoonformaat. Niet getest in Firefox en Safari, en niet beoordeeld door een glasdeskundige.

## Internet en updates

Alles gebeurt op je eigen apparaat; ook je resultaten blijven daar. Het programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is; uitzetten kan bij *Uitleg*. Met *Bijwerken* vervangt het zichzelf in Chrome en Edge. In andere browsers download je zo het nieuwe bestand.

## Bronnen

- [SWGMAT: Glass Fractures (2004)](https://www.nist.gov/document/glassfracturespdf), voor de volgorde, de 4R-regel, de kegel en hittebreuken
- [FBI: Fractography of Brittle Materials, GEO-510-06 (2025)](https://fbilabqsd.fbi.gov/file-repository/trace-evidence/geo-510-06-fractography-of-brittle-materials.pdf), voor de beginkant van breuken, een schuin schot, verspringende breuken en de beperkingen
- [NFI: Vakbijlage Forensisch Glasonderzoek (2026)](https://www.forensischinstituut.nl/sites/default/files/bijlage/2026-03/Vakbijlage-Glasonderzoek_v2-mrt2026.pdf), voor de Nederlandse termen
- [Mahidol University: Glass Evidence (2020)](https://physics.sc.mahidol.ac.th/downloads/scpy451_2563/glass%20evidence_63.pdf), voor de lijnen op concentrische breuken

## Voor ontwikkelaars

JavaScript in één HTML-bestand, omdat je er dan zonder installatie mee kunt oefenen, ook op een telefoon. Er zijn geen dependencies. `fracture.js` laat de breuken groeien, `exercise.js` maakt de oefeningen en antwoorden, `draw.js` tekent en `app.js` doet de rest van het scherm. De bestanden die met `kit` beginnen komen uit [tool-starter](https://github.com/svgbml/tool-starter). Het lettertype is [Familjen Grotesk](https://github.com/Familjen-Sthlm/Familjen-Grotesk) (SIL Open Font License, zie `familjen-LICENSE.txt`).

```
node --test       # tests; ze lezen de antwoorden terug uit de getekende lijnen
node build.js     # maakt dist/Glass-Fracture-Practice.html
node look.js      # maakt oefeningen in een browser en bewaart schermafbeeldingen (heeft Playwright nodig)
```

Een wijziging in `fracture.js` of `exercise.js` kan bestaande codes een andere oefening geven.

Nieuwe versie uitbrengen: verhoog `version` in `tool.js`, pas `release-notes.md` aan en start bij *Actions* de workflow *Release*. Die maakt de release en zet het programma op de branch `program`, waar de updater kijkt.
