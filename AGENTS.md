# Betta Design Lab

Per tutti i nuovi generatori usare il logo ufficiale `public/betta-design-lab-logo.png` e la palette arancione #ff4b16, nero #111111, bianco #ffffff. Conservare il logo originale.
Lo stile deve essere fluido e professionale, con icone piatte coerenti e senza estetica CAD nella navigazione. Usare i componenti condivisi di @bdl/brand e @bdl/ui-kit.
Le geometrie e la palette degli oggetti da stampare sono indipendenti dal marchio. Ulteriori regole di progetto sono in CLAUDE.md.

## Direzione dell’esperienza (preferenze utente, 8 ottobre 2026)

- Aggiornare i generatori uno alla volta, iniziando da Natale; non estendere automaticamente il lavoro agli altri.
- Mostrare soltanto i controlli applicabili al modello, alla tecnica e al contenuto correnti. Nascondere i controlli incompatibili, conservandone i valori.
- Conservare testo, SVG, icone, colori, posizioni e disposizione sui piatti durante i cambi di modalità; adattare soltanto ciò che è necessario.
- Esperienza interattiva, fluida e premium: trascinamento diretto dell’oggetto completo, cambiamenti live senza bloccare la pagina, transizioni morbide con rispetto per il movimento ridotto.
- Direzione per gli anelli/fori dei portachiavi: spostamento manuale, aggancio automatico vicino alla base e separazione quando allontanati, con collegamento morbido “slime”. Da implementare nel relativo generatore quando affrontato; non è già disponibile in Natale.

## Collegamenti per stampa a pezzi (9 ottobre 2026)

In ogni generatore che permette parti separabili, mostrare il controllo Collegamento solo nella vista di stampa a pezzi. Automatico predefinito, soltanto tipologie compatibili con la geometria. Generare sedi/connettori in posizione adatta e includerli negli export. Conservare le scelte nascoste. Applicare la regola un tool alla volta, iniziando da Natale; non promettere tipologie non implementate.

Aggiornamento degli altri tool autorizzato il 9 ottobre 2026: coaster, keychain, keycap e box usano il selettore condiviso per decorazioni; i connettori strutturali restano quelli del modello (MX, guide, code di rondine Gridfinity). Vase è un pezzo unico e non espone Collegamento.

Precisazione utente: i collegamenti riguardano soltanto testi, SVG, icone e decorazioni separati da ricollocare sulla base. Escludere Fidget Clicker dal selettore e dai perni aggiuntivi; escludere la griglia Gridfinity, senza mostrare una sezione Collegamento per i suoi incastri nativi.

Nei sottobicchieri escludere i pattern incorporati (pois, anelli, onde, griglie ecc.) dai collegamenti aggiuntivi e nascondere il selettore. Applicare sedi/perni soltanto alle decorazioni SVG separabili, incluse scritte convertite in tracciati, se la geometria lo permette. SVG usato solo come sagoma non abilita collegamenti per il pattern.

## Coerenza tra generatori (15 dicembre 2026)

Le migliorie comuni richieste dall’utente vanno estese a tutti i generatori compatibili: icone della libreria piene per impostazione iniziale e occhielli decorativi spostabili direttamente nell’anteprima. Usare le implementazioni condivise. Conservare file, colori e personalizzazioni. I fori funzionali di switch, filetti, cerniere e chiusure restano vincolati ai rispettivi accoppiamenti.
