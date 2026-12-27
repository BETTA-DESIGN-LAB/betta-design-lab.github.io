# Targhe e targhette

Generatore browser con geometria in worker. Otto forme (rettangolo, cerchio, arco, cuore, scudo curvo, osso, cartellino da maniglia, SVG). I vuoti SVG sono conservati; sagome scollegate sono respinte con indicazione esplicita.

Il cartellino da maniglia usa un’apertura circolare regolabile, con varco laterale facoltativo. I supporti aggiuntivi rimangono memorizzati ma non si applicano a questa forma. Il testo si adatta alla zona inferiore libera.

Testo fino a cinque righe, logo SVG e icona indipendenti. Testo adattato alla sagoma effettiva; elementi trascinabili nella vista Frontale. Tre tecniche: rilievo, intarsio a filo e incisione. Sedi per decorazioni separate con gioco laterale e 0,1 mm sul fondo.

Supporti: nessuno; piedistallo verticale o inclinato di 15° dalla verticale; fori passanti da parete; due occhielli; sedi per magneti o adesivo. Linguetta e piedistallo sono dimensionati insieme. Le sedi posteriori vengono cercate in zone interamente contenute nel materiale. Lo spessore viene aumentato se serve mantenere 1 mm tra scavi anteriori e posteriori.

Il 3MF mantiene le decorazioni allineate quando la stampa separata è disattivata. Il piedistallo resta un oggetto indipendente. In stampa separata ogni inserto è appoggiato sul piatto; il ZIP contiene anche progetto e istruzioni di montaggio. Il progetto JSON conserva entrambi gli SVG e l’icona; il link conserva solo testo e parametri.

Collaudo geometrico in `scripts/test-plaque.ts`, incluso nella suite principale. Il montaggio fisico e la stabilità del piedistallo con forme particolari richiedono una stampa campione. Filetti, perni e supporti universali non collaudati non vengono aggiunti.
