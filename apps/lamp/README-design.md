# Lampade · aggiornamento design, 27 dicembre 2026

Dodici silhouette indipendenti dalla lavorazione, sette finiture e sette basi. Dieci proposte iniziali, comprese Calice, Totem, Fungo e Lanterna, combinano i parametri senza bloccare la personalizzazione. Basi alte regolabili (25–120 mm sotto l'alloggiamento, larghezza 90–150 mm); disco Essenziale invariato. Parametri salvati nel link; quelli non applicabili rimangono memorizzati e i controlli si nascondono. L’importazione STL resta disponibile.

## Geometria

- `design.ts`: profili, fascia lavorata, raccordi e rilievi. Costole e intreccio modificano soltanto la superficie esterna; onde e spirale conservano il diffusore ondulato precedente.
- I trafori ovali e a rombo sono sottrazioni passanti, disposti a righe sfalsate. Numero e larghezza vengono limitati allo spazio disponibile per mantenere ponti fra le aperture. I primi 26 mm e gli ultimi 6 mm non vengono perforati.
- Il collare parametrico viene ricostruito dal medesimo solido `shadeNeck()` usato dal campione, così risoluzione e lavorazione non alterano la baionetta.
- `base-design.ts` costruisce involucri originali: disco, ciottolo ovale, doppio volume, colonna cannettata, tre archi, totem e calice. L'intero alloggiamento LED e l'attacco salgono insieme, mantenendo le stesse quote relative. I profili alti sono solidi destinati all'infill dello slicer; non sono gusci da stampare in modalità vaso. Il canale aperto del filo raggiunge il bordo; le basi alte hanno anche passaggi laterali per la ventilazione. Un raccordo interno di 0,1 mm evita un'unione solo complanare della baionetta.
- Il kit rimane il Bambu Lab Kit-001. Il PDF esistente resta incluso nei download: sequenza di montaggio e attacco non sono cambiati.

## Verifiche

`scripts/test-lamp-design.ts`: 84 abbinamenti forma/finitura, sette basi, dieci proposte iniziali, trafori effettivi, fasce, collare, LED, cavo ed export. `scripts/test-lamp-bases.ts`: 28 estremi dimensionali, accesso dall'alto del modulo già cablato, ventilazione e appoggio. `scripts/test-lamp.ts` e `scripts/test-lamp-attachment.ts`: modelli precedenti, STL e movimento della baionetta. Anteprima collaudata nel browser su desktop e vista compatta.

La verifica è software: nuovi profili e basi richiedono una stampa campione per valutare resa, sbalzi e stabilità. Le impostazioni dello slicer vanno controllate sul modello concreto. I trafori non sono compatibili con la stampa in modalità vaso.

Versioni precedenti conservate in `output/lamp-design-before-2026-12-27/` e `output/lamp-design-second-before/`. Il rilascio include esclusivamente forme, basi, interfaccia e controlli delle lampade. L’attacco e i campioni rimangono compatibili con il kit esistente.
