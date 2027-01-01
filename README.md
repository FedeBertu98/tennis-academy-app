# Academy – Presenze e orari

Web app per la tennis academy: gli atleti segnano ogni giorno a quali sessioni partecipano,
l'amministratore vede la lista dei disponibili e (dal passo 2) compone e pubblica l'orario.

## Cosa c'è (passo 1)

- **Registrazione e login** con email e password (Supabase Auth).
- **Profilo**: nome, cognome, data di nascita, telefono, classifica italiana FITP (menu 1 → 4.NC)
  e internazionale (testo libero, es. "ATP 450"): entrambe, una sola o nessuna (migration 19). In più l'UTR,
  da 1.00 a 16.50, facoltativo (migration 23).
- **Presenze** (atleti): prossimi 14 giorni, per ognuno "Mattina" e/o "Pomeriggio",
  con conto alla rovescia fino alla scadenza (default: ore 20:00 del giorno prima).
  Dopo la scadenza la giornata si blocca (controllo anche nel database).
- **Preferenze** per ogni presenza: superficie del giorno (quelle dei campi attivi o indifferente),
  esigenze di orario (dopo le / prima delle / dalle-alle) e una nota. Sono indicative:
  l'admin le vede e decide.
- **Disponibili** (admin e allenatori): per ogni giorno, lista mattina e pomeriggio in
  ordine alfabetico per cognome (ospiti in cima, come in Orario), filtro per livello, evidenza di chi fa entrambe le sessioni,
  pulsante "Copia nomi" per incollare nel foglio Google finché l'orario in app non è pronto.
- **Admin**: scadenza modificabile per singolo giorno, aggiunta o rimozione di un atleta
  da una sessione anche dopo la scadenza.
- **Impostazioni** (admin): regola generale della scadenza (orario e giorni prima).
- **Utenti** (admin): elenco atleti/allenatori, cambio ruolo.
- Permessi garantiti dal database (Row Level Security): un atleta vede e modifica solo i propri dati
  e non può cambiarsi il ruolo.

## Passo 2: orario

- **Campi** (admin): nome, superficie, ordine, attivo/non attivo. **Superfici utilizzabili**: l'admin spunta quelle
  tra cui scegliere per i nuovi campi e ne può aggiungere altre, con nome e colore; una superficie già usata non si
  elimina. Gli atleti possono preferire solo le superfici dei campi attivi. Serve la migration 21, da eseguire prima
  di mettere online l'app.
- **Atleti per campo** (Campi): minimo e massimo di atleti per sessione, diversi per ogni campo o copiati su tutti; vuoto =
  nessun limite. Sotto il minimo Orario avvisa soltanto (le sessioni vuote non contano); sopra il massimo non si pubblica. Serve la migration 27, da eseguire
  prima di mettere online l'app.
- **Orario** (admin): per ogni giorno crei le sessioni per campo (orari liberi, diversi da campo a campo),
  tocchi uno o più atleti nella lista dei disponibili e poi "＋ Aggiungi" sulla sessione, che li inserisce insieme.
  Gli allenatori stanno nella scheda accanto: ne selezioni uno e resta selezionato, così con "＋" lo inserisci in più sessioni di fila.
  Avvisi (non bloccanti) se una preferenza non è rispettata o l'atleta non aveva dato disponibilità;
  blocchi se manca l'allenatore, se un atleta è in due sessioni sovrapposte o se due sessioni
  si sovrappongono sullo stesso campo. Si può copiare la struttura da un altro giorno.
  Le sessioni prima delle 14:00 contano come "mattina". L'atleta si deseleziona da solo quando è in tutte le fasce
  che ha prenotato. I nomi dei campi restano in alto mentre si scorre.
- **Grandezza dei campi** (Orario): − e + rimpiccioliscono o ingrandiscono i campi, dal 50% al 150%. La scelta è salvata nel
  browser (`localStorage`), quindi vale per dispositivo; PDF e orario pubblicato non cambiano.
- **Spostare e scambiare** (Orario): "Sposta" su una sessione, poi un posto libero o un'altra sessione con cui scambiare
  campo e orario. Atleti, note e allenatori seguono la sessione.
- **Spostare un atleta** (Orario): ⇄ accanto al nome, poi "Sposta qui" su un'altra sessione dello stesso giorno. La nota lo segue;
  vale anche per gli ospiti.
- **Ospiti**: "＋ Ospite" in Disponibili (o sotto la lista dei giocatori in Orario) aggiunge a una mattina o a un pomeriggio
  chi viene per un solo allenamento, con nome e, facoltativi, livello, superficie preferita, esigenze di orario e nota (migration 39), senza account. In Orario è in cima alla lista e si
  inserisce come un atleta. Conta nel minimo e nel massimo di atleti del campo; niente notifiche né statistiche, perché
  nella fotografia pubblicata sta in `guests`, separato da `athletes`. Serve la migration 28, da eseguire prima di mettere
  online l'app.
- **Pubblica**: salva una "fotografia" dell'orario che atleti e allenatori vedono in **Orario**
  (con "I miei allenamenti" e "Anteprima PDF", che mostra il PDF nell'app con pdf.js e da lì lo condivide o lo scarica). Le modifiche successive restano in bozza
  finché non premi "Pubblica aggiornamento".
- **Annulla per pioggia** (Orario, solo a orario pubblicato): l'admin sceglie giornata, mattina o pomeriggio, una superficie o i
  singoli allenamenti, con un messaggio facoltativo. Restano nell'orario e nel PDF come "Annullato", non contano "in orario" nelle
  statistiche e si possono ripristinare. A ogni passo ricevono una notifica gli atleti e gli allenatori coinvolti, ognuno con i
  propri allenamenti, e i preparatori; l'app elenca chi non è stato raggiunto. La funzione `set_sessions_cancelled` aggiorna
  insieme bozza e fotografia pubblicata, senza pubblicare le altre modifiche in bozza. Serve la migration 31, da eseguire prima di
  mettere online l'app.
- **Admin che allena**: se è assegnato come allenatore ad almeno una sessione, nel menu ha anche **I miei allenamenti**, che apre
  la stessa pagina degli allenatori (`/orario`).

- **Giornate passate**: sola lettura; l'admin può però eliminarne l'orario con "Elimina orario"
  (sparisce per tutti e dalle statistiche, le presenze segnate restano).
- **Campo occupato**: blocco viola su un campo in un orario (nessun allenatore richiesto).
- **Nota per atleta** nella sessione (es. "h.10", "1H", "30min"), visibile nell'orario pubblicato.
- **Fasce standard** (Impostazioni): uno o più gruppi, ognuno con il nome scelto dall'admin; in Orario ogni gruppo ha un
  pulsante che crea le sue fasce su tutti i campi attivi, saltando gli orari già occupati da una sessione.
  "Elimina sessioni vuote" toglie quelle rimaste senza atleti né ospiti; restano quelle con un allenatore o un titolo.
- **Stampa**: tabella campi × orari divisa in mattina/pomeriggio, A4 orizzontale.
- **Notifiche push**: atleti e allenatori attivano le notifiche da Presenze/Orario; alla pubblicazione
  (o all'aggiornamento) ricevono un avviso quelli inseriti e tutti i preparatori fisici attivi (migration 29). Su iPhone serve aggiungere l'app alla schermata Home.
  Variabili d'ambiente su Vercel: `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (Config), `VAPID_PRIVATE_KEY`
  (Sensitive), `VAPID_SUBJECT` (es. `mailto:tua-email`). Chiavi: `npx web-push generate-vapid-keys`.

## Proponi orario

- **Orario → ✨ Proponi orario** (solo admin): inserisce in una bozza chi è disponibile e non è ancora in orario, con campo, ora e
  allenatore. Calcolo a regole fisse in `src/lib/propose.ts`, senza servizi esterni; a parità di dati il risultato è lo stesso.
- Non pubblica e non manda notifiche, e non cambia ciò che è già inserito. Le regole e le preferenze sono descritte in cima al file,
  i pesi in `W`.
- "Scarta la bozza" usa l'elenco di ciò che è stato inserito, salvato nel `localStorage` del dispositivo (`src/lib/propose-draft.ts`).
- Solo admin perché legge `preferred_coaches`, `coach_groups` e le date di nascita. Nessuna migration.

## Numero sull'icona (badge)

- L'icona dell'app nella schermata Home mostra quante novità ha la persona: comunicazioni non lette, giorni con un orario uscito o
  cambiato non ancora aperto, richieste in attesa (admin e chi ha il permesso *Disponibili e orario*), registrazioni da approvare
  (admin). È la somma dei numeri nel menu: i conti sono nella funzione `badge_counts`, usata sia dal menu (`my_badges`) sia dalle
  notifiche (`push_badges`).
- Ad app chiusa il numero arriva con ogni notifica e lo scrive `public/sw.js`; ad app aperta lo aggiorna `AppBadge`. Chi invia
  notifiche deve passare i dispositivi da `withBadges`.
- Un orario è "da vedere" finché c'è la riga in `schedule_news`: la crea un trigger su `training_days` per chi riceve la notifica e la
  toglie l'app aprendo quel giorno in **Orario**.
- iPhone: da iOS 16.4, app nella schermata Home, notifiche attive e *Badge* acceso nelle Impostazioni. Android mostra di solito un pallino.
- Serve la migration 35, da eseguire prima di mettere online l'app.

## Utenti e password

- **Admin → Utenti**: "＋ Nuovo utente" crea atleti, allenatori o admin con password temporanea
  (account subito attivo). Toccando un utente: dati, sesso, classifica, ruolo, password temporanea,
  eliminazione. Serve la variabile `SUPABASE_SECRET_KEY` su Vercel (tipo Sensitive).
- **Registrazione di allenatori e preparatori**: in Registrati si sceglie Atleta, Allenatore o Preparatore fisico. Gli
  ultimi due restano in attesa (ruolo `pending`) e vedono solo la pagina di attesa e il profilo. Dopo la conferma
  dell'email gli admin ricevono una notifica e rispondono da **Utenti**; rifiutare elimina l'account. Per approvare con un
  altro ruolo si apre la scheda della persona. Serve la migration 20, da eseguire prima di mettere online l'app.
- **Password dimenticata?** dal login: link via email per sceglierne una nuova (`/nuova-password`).
  In Supabase → Authentication → URL Configuration aggiungi `https://TUO-INDIRIZZO/**` ai Redirect URLs.
- **Profilo**: ogni utente può cambiare la propria password. Il sesso è obbligatorio per gli atleti.
- **Fasce standard** (Impostazioni): formato `09:00-11:00, 11:00-13:00, 14:00-15:30, …` (durate libere).
  I gruppi sono in `settings.slot_sets`, il principale per primo; i suoi orari sono copiati in `settings.standard_slots`,
  da cui il database calcola i termini di richieste in ritardo e assenze. Serve la migration 26, da eseguire prima di
  mettere online l'app.

## Allenatori preferiti

- **Utenti → scheda di un atleta → Allenatori preferiti**: l'admin spunta uno o più allenatori (gli stessi assegnabili in Orario).
  Ne tiene conto solo "Proponi orario"; non hanno altri effetti.
- Li leggono e li cambiano solo gli admin, anche a livello di database: tabella `preferred_coaches`, separata da `profiles`
  perché un atleta legge il proprio profilo. Non vanno mostrati ad atleti e staff, nemmeno a chi ha dei permessi.
- Serve la migration 33, da eseguire prima di mettere online l'app; senza, la scelta non compare.

## Età e classifiche preferite degli allenatori

- **Utenti → scheda di un allenatore o admin → Età e classifiche preferite**: l'admin spunta le categorie di età
  e di classifica indicate da Federico (`src/lib/coach-group-options.ts`; non sono i `RANKING_GROUPS` dei filtri). Niente spunte = nessuna preferenza.
  Ne tiene conto solo "Proponi orario"; non hanno altri effetti.
- Li leggono e li cambiano solo gli admin, anche a livello di database: tabella `coach_groups`. Come i preferiti, non vanno
  mostrati ad atleti e staff. Una categoria nuova va aggiunta anche ai `check` della tabella.
- Serve la migration 34, da eseguire prima di mettere online l'app; senza, la scelta non compare.

## Contratti di allenamento

- **Utenti → scheda di un atleta → Contratto di allenamento**: l'admin inserisce inizio e fine. L'atleta legge le proprie date nel
  Profilo; allenatori e preparatori non le vedono, nemmeno con dei permessi (tabella `contracts`).
- Nell'ultimo mese l'atleta vede un avviso in ogni pagina (`ContractNotice`) e riceve una notifica 30 e 7 giorni prima della fine; dopo la
  fine l'avviso resta finché l'admin non rinnova. **Un contratto scaduto non blocca nessuna funzione.**
- Le notifiche partono da `POST /api/promemoria`, dalle 9 alle 20, anche con il promemoria disattivato: serve la configurazione del
  **Promemoria automatico**. Chi non viene raggiunto resta da avvisare e la riceve quando attiva le notifiche.
- Serve la migration 36, da eseguire prima di mettere online l'app; senza, il contratto non compare.

## Massimo di sessioni settimanali

- **Utenti → scheda di un atleta → Massimo di sessioni settimanali**: lo imposta l'admin; vuoto = nessun massimo. Superarlo **non blocca
  nulla**: compare solo un avviso, a chi vede **Orario** e ha il permesso (admin e *Disponibili e orario*). L'atleta non lo vede.
- **Orario** conta le sessioni in cui l'atleta è inserito da lunedì a domenica, bozze comprese, senza quelle annullate e quelle da cui è
  assente. **Disponibili** segnala chi si è segnato per più mattine e pomeriggi del massimo. La preparazione fisica non conta.
- Tabella `weekly_limits`, conteggi nella funzione `weekly_sessions(giorno)`. Serve la migration 43, da eseguire prima di mettere online
  l'app; senza, il massimo e gli avvisi non compaiono.

## Permessi per lo staff

- **Utenti → scheda di un allenatore o preparatore → Permessi**: l'admin accende, una per una, alcune funzioni da admin
  (`src/lib/permissions.ts`). La persona tiene le sue pagine e trova le nuove nel menu.
  - *Disponibili e orario*: disponibili, richieste, ospiti, comporre, pubblicare e annullare per pioggia, da oggi in avanti. Dei
    colleghi assenti vede chi manca, non il motivo. Riceve le notifiche di richieste e assenze degli atleti.
  - *Inviare comunicazioni*: modifica ed elimina solo le proprie; l'admin vede chi le ha inviate.
  - *Assenze di tutto lo staff*: con il motivo; riceve le notifiche.
  - *Statistiche* (tennis e preparazione fisica, con le note); *Campi e fasce standard* (delle Impostazioni vede solo le fasce).
- Restano solo agli admin: utenti, ruoli, permessi, impostazioni generali, giorni passati e contatti delle persone.
- Il controllo è nel database: `has_permission('…')` e, per ciò che riguarda un giorno, `can_edit_schedule(giorno)`. Nell'app si usano
  `can()` e `requirePermission()`. Chi riscrive una funzione SQL della migration 32 deve usare questi controlli, non `is_admin()`.
- Diventando atleta o admin i permessi si azzerano. Serve la migration 32, da eseguire prima di mettere online l'app.

## Email (conferma account e nuova password)

- Le invia Supabase Auth dalla casella Gmail dell'academy (Authentication → SMTP: `smtp.gmail.com`, porta `465`,
  password per le app di Google). Senza SMTP Supabase scrive solo ai membri del progetto, 2 email l'ora.
- Limiti: Gmail 500 email al giorno; Supabase 30 l'ora appena attivato l'SMTP (Authentication → Rate Limits).
- I modelli sono in `supabase/email/` e vanno incollati in Authentication → Emails: *Confirm signup*, *Reset password* e
  *Change email address*.
  Portano a `/auth/conferma`, che usa il codice solo quando si tocca il pulsante: il *Site URL* deve essere
  l'indirizzo dell'app.
- Cambiando la password dell'account Google la password per le app viene annullata: va creata di nuovo.

## Stage

- **Atleta in stage** (Utenti → Nuovo utente → Ruolo, oppure "Metti in stage" nella scheda di un atleta): ha un giorno di
  arrivo e uno di partenza e si allena mattina e pomeriggio o solo una delle due fasce (`stage_slots`). Il ruolo resta `athlete`; è in stage chi ha `profiles.stage_from` e `stage_to`.
- La funzione `set_stage` segna le presenze dei giorni di allenamento tra le due date; se cambiano i giorni di allenamento
  (regola settimanale o eccezione) un trigger le adegua. Fuori da quei giorni e fasce l'atleta non può segnarsi.
- L'accesso si chiude da solo 7 giorni dopo la partenza: lo fa `POST /api/promemoria`, chiamato ogni 5 minuti, anche con il
  promemoria disattivato. Serve quindi la configurazione del **Promemoria automatico** qui sotto.
- **Converti in atleta** toglie le date e riapre l'account se era chiuso; storico e presenze già segnate restano.
- Serve la migration 24, da eseguire prima di mettere online l'app.

## Cambio email

- **Profilo → Cambia email**: arriva un link al nuovo indirizzo; fino alla conferma si accede con quello vecchio.
  In Supabase, *Secure email change* (Authentication → Sign In / Providers → Email) deve essere disattivato, altrimenti
  serve la conferma anche dal vecchio indirizzo.
- **Admin → Utenti → utente → Cambia email**: vale subito, senza conferma (`SUPABASE_SECRET_KEY`).
- Presenze, orari e password restano gli stessi. Serve la migration 18, che aggiorna l'email anche nel profilo.

## Giorni di allenamento

- **Impostazioni → Giorni di allenamento**: per ogni giorno della settimana, mattina e/o pomeriggio.
- **Disponibili**: eccezione per un singolo giorno (chiuso, solo mattina, solo pomeriggio).
- Nei giorni/fasce senza allenamento gli atleti non vedono il giorno (niente conto alla rovescia)
  e il database non accetta presenze.

## Richieste in ritardo

- Dopo la scadenza l'atleta trova in **Presenze** il pulsante "Chiedi di essere inserito" (una richiesta per
  fascia, con il motivo, obbligatorio). Gli admin ricevono una notifica e accettano o rifiutano da **Disponibili**;
  l'atleta riceve la risposta. Se accettata, entra tra i disponibili con l'etichetta "in ritardo".
- **Impostazioni → Richieste in ritardo**: attive o no, e fino a quanto tempo prima dell'inizio
  dell'allenamento (prima fascia standard della mattina o del pomeriggio). Il termine è controllato dal database.
- Le notifiche usano `SUPABASE_SECRET_KEY` e le chiavi VAPID.

## Modifiche e assenze dopo la scadenza

- **Cambio**: in **Presenze** l'atleta chiede di cambiare superficie, orari, nota o fascia di una presenza già data, con motivo obbligatorio,
  entro lo stesso termine delle richieste in ritardo. L'admin riceve una notifica e accetta o rifiuta da
  **Disponibili**; fino ad allora la presenza resta com'era. L'atleta riceve la risposta.
- **Assenza**: vale subito, senza approvazione, con motivo obbligatorio. Si può comunicare fino all'inizio dell'ultima
  fascia standard della mattina o del pomeriggio, anche a orario pubblicato e anche se le richieste in ritardo sono
  disattivate. L'atleta esce dai disponibili; vengono avvisati gli admin e gli allenatori dei suoi allenamenti
  pubblicati. In **Orario** compare "assente" allo staff.
- L'orario non cambia da solo: l'admin toglie l'atleta dalla sessione e pubblica l'aggiornamento.
- Chi ha comunicato l'assenza non conta nelle statistiche, né come presenza né "in orario" (migration 12).

## Assenze di allenatori e preparatori

- Un allenatore o un preparatore fisico è disponibile salvo i giorni, o le mattine e i pomeriggi, che segna in **Assenze** (anche un periodo,
  con motivo obbligatorio). Può farlo fino all'inizio dell'ultima fascia standard della mattina o del pomeriggio.
- L'admin vede le assenze di tutti in **Assenze**, può segnarle o toglierle al posto loro e riceve una notifica, che
  elenca gli allenamenti già pubblicati da coprire. Il motivo lo vedono solo la persona assente, gli admin e chi gestisce le assenze.
- In **Orario** (admin) si vede chi c'è e chi manca; selezionato un allenatore, il pulsante in ogni sessione dice se a quell'ora è già
  impegnato o assente. Assegnare un assente è possibile, con un avviso. L'orario pubblicato non cambia da solo.
- In **Assenze passate** solo gli admin (non chi ha il permesso) possono correggere o togliere un'assenza, con la funzione `edit_past_absence`,
  e segnarne una dimenticata dal modulo normale scegliendo un giorno passato (`add_past_absence`, anche se il periodo arriva oltre oggi):
  senza sovrapporsi ad altre assenze passate e senza notifiche. Serve la migration 44, da eseguire prima di mettere online l'app.
- Servono le migration 13 e 17 (la 17 per i preparatori).

## Preparazione fisica

- Ruolo **Preparatore fisico** (Utenti → Ruolo). In **Preparazione** segna, per giorno e fascia, chi si è presentato e
  che tipo di allenamento ha svolto (uno o più tipi, con nota facoltativa); più atleti insieme o uno alla volta.
  I disponibili di quella fascia sono in cima alla lista. Si possono segnare oggi e i giorni passati, non quelli futuri.
- L'elenco dei tipi si modifica dalla stessa pagina; togliere un tipo non cambia gli allenamenti già registrati.
- Vedono e modificano il registro i preparatori e gli admin; atleti e allenatori no. Dei profili degli atleti il
  preparatore vede solo il nome.
- **Riepilogo del mese** (per i preparatori; l'admin ha tutto in Statistiche): presenze per tipo di allenamento e, per ogni atleta, quante volte è venuto,
  che tipi ha svolto e l'elenco degli allenamenti. Mattina e pomeriggio dello stesso giorno contano come due presenze.
- **Sessione negativa** (svolta male o non completata): si spunta segnando i presenti o con "Modifica". Resta nel registro con
  un'etichetta rossa ma non conta nel riepilogo, che ne indica il numero a parte. Serve la migration 40, da eseguire prima di
  mettere online l'app.
- Servono le migration 14 e 15.

## Programma di allenamento

- **Programma di allenamento** (`/programma`): per ogni settimana l'admin scrive un obiettivo e il lavoro di mattina e pomeriggio nei
  giorni di allenamento, anche copiando l'ultimo programma scritto. Allenatori e preparatori lo leggono; gli atleti no. Nessun
  permesso dello staff permette di modificarlo.
- **Gruppi**: l'admin ne crea quanti vuole, con nome libero (`program_groups`); ognuno ha i suoi programmi, e senza gruppo
  (`group_id` nullo) è il programma generale. Sono solo etichette, non collegate agli atleti. Lo staff vede i gruppi con un programma in
  quella settimana. Eliminare un gruppo elimina i suoi programmi. Serve la migration 38, da eseguire prima di mettere online l'app.
- Salvando si può mandare una notifica ad allenatori e preparatori attivi. Salvare tutto vuoto toglie il programma.
- Lo stesso programma si può salvare per più settimane di fila, senza un massimo: diventano righe separate, poi modificabili una per una.
  Le fasce senza allenamento e le settimane di chiusura restano vuote.
- Tabella `training_programs`: una riga per settimana e gruppo (`week` è il lunedì), testi in `days` per giorno 1-7 e fascia.
- Serve la migration 37, da eseguire prima di mettere online l'app; senza, la pagina dice che la sezione non è ancora attiva.

## Comunicazioni

- L'admin pubblica avvisi da **Comunicazioni** (titolo, messaggio, allegati fino a 20 MB l'uno), li modifica o li elimina.
  Destinatari: tutti, solo atleti, solo allenatori, solo preparatori (serve la migration 22) o una o più persone
  scelte; gli altri non vedono né l'avviso né gli allegati (controllo nel database). I destinatari li leggono; nel
  menu compare il numero di quelli non ancora letti.
- La notifica push ai destinatari è facoltativa per ogni comunicazione (`SUPABASE_SECRET_KEY` e chiavi VAPID).
- Gli allegati stanno nell'archivio privato `comunicazioni` di Supabase Storage, creato dalla migration 10: il browser
  li carica direttamente lì e li apre con collegamenti temporanei (24 ore).

## Lingue

- Italiano o inglese: ognuno sceglie da **Profilo → Lingua** (o dalla pagina di accesso). Vale per l'app, il PDF
  dell'orario e le notifiche ricevute. Chi non ha scelto usa l'italiano.
- La scelta è in `profiles.language` (migration 09); prima dell'accesso vale quella salvata sul dispositivo.
- I testi si scrivono in italiano nel codice con `t("…")` (o `<T k="…" />` nelle parti statiche delle pagine) e la
  traduzione va in `src/lib/i18n/en.ts`: se manca, il progetto non compila.
- Nomi dei campi, note e motivi restano come li scrive lo staff.

## Guida

- **Profilo → Apri la guida**: istruzioni per argomento, diverse per atleti, allenatori, preparatori e admin, in italiano e
  inglese. L'admin può leggere anche quelle degli altri ruoli.
- I testi sono in `src/lib/guide/`, un file per ruolo (`common.ts` per gli argomenti condivisi). **Chi cambia una funzione
  dell'app aggiorna la guida nella stessa pull request.** I nomi di pulsanti e pagine si scrivono con `l("…")`: vengono
  dalle traduzioni dell'app, quindi se un testo cambia nome la guida non compila finché non si corregge.

## Promemoria automatico

- **Impostazioni → Promemoria automatico**: quanto tempo prima della scadenza avvisare gli atleti
  (facoltativo: solo chi non ha ancora segnato la presenza).
- Funziona con `pg_cron` + `pg_net` di Supabase che chiamano ogni 5 minuti `POST /api/promemoria`
  con l'intestazione `Authorization: Bearer CRON_SECRET`. Variabili su Vercel: `CRON_SECRET`,
  `SUPABASE_SECRET_KEY` (entrambe Sensitive) e le chiavi VAPID.

## Statistiche

- **Admin → Statistiche**: presenze totali (andamento, giorno della settimana, mattina/pomeriggio) e per atleta
  (frequenza, ore in orario, dettaglio giorno per giorno), per il periodo scelto e fino a oggi.
- *Presenza* = disponibilità segnalata; *in orario* = inserito nell'orario pubblicato. L'app non registra chi si è
  poi presentato in campo. Un giorno conta come allenamento se c'è almeno un atleta disponibile o in orario.
- I calcoli sono nelle funzioni `attendance_stats` e `athlete_attendance` (migration 11), riservate agli admin e a chi ha il permesso.
- **Preparazione fisica** accanto al tennis, nei totali e per ogni atleta: presenze, tipi e sessioni negative. La vedono gli
  admin e chi ha il permesso *Statistiche*, allenatori compresi, in sola lettura. I due numeri non si sommano: il tennis conta le disponibilità, la preparazione chi è
  venuto. Funzioni `fitness_stats` e `athlete_fitness`: serve la migration 41, da eseguire prima di mettere online l'app; senza, le
  statistiche del tennis funzionano e un avviso indica il file da eseguire.
- **Compagni di campo**, nella scheda di un atleta: con chi si è allenato nel periodo (quante volte, l'ultima) e gli atleti di livello simile con cui non
  è mai stato in campo, da sempre. Conta chi è nella stessa sessione pubblicata, senza annullate, assenti e ospiti. "Livello simile" è
  in `src/lib/partners.ts`: stesso sesso ed entro due classifiche FITP (se manca, un punto UTR, poi l'internazionale). Funzione
  `athlete_partners`: serve la migration 42, da eseguire prima di mettere online l'app; senza, un avviso indica il file da eseguire.

## Privacy

- **Informativa** (`/privacy`): si legge anche senza accesso, dalla pagina di accesso e dal Profilo, in italiano e inglese. I testi sono
  in `src/lib/privacy/`. **Chi aggiunge o cambia un dato personale raccolto, o chi lo può vedere, aggiorna le due lingue e
  `PRIVACY_UPDATED` nella stessa pull request.** Fa fede il testo italiano.
- Email, telefono e data di nascita li leggono solo l'interessato e gli admin, anche a livello di database: la tabella
  `profiles` non li restituisce e l'app usa la funzione `full_profiles` (`src/lib/full-profiles.ts`).
- Eliminando un utente il suo nome sparisce anche dagli orari già pubblicati.
- Serve la migration 16, da eseguire dopo aver messo online la versione dell'app che la usa. Non rieseguire poi
  `schema.sql` o `fix-01-permessi.sql`: riaprirebbero la lettura dei contatti.

## Sicurezza del database

- Chi non ha fatto l'accesso non può leggere tabelle né chiamare funzioni (migration 25). Una funzione nuova in `public` è
  eseguibile da tutti finché non si toglie il permesso: `revoke execute on function … from public, anon;`.
- Il Security Advisor di Supabase continua a segnalare le funzioni `SECURITY DEFINER` eseguibili da chi ha fatto l'accesso:
  è voluto, le usano l'app e le regole RLS.

## Aggiornare il database

Su un'installazione esistente esegui nel SQL Editor, in ordine, i file in `supabase/migrations/`
non ancora applicati (es. `02-orario.sql`).

## Messa online (una volta sola)

1. **Supabase** – crea un account gratuito su supabase.com e un nuovo progetto (regione EU).
   - SQL Editor → incolla ed esegui `supabase/schema.sql`, poi i file in `supabase/migrations/` in ordine.
   - Authentication → URL Configuration: imposta *Site URL* con l'indirizzo dell'app
     e aggiungi `https://TUO-INDIRIZZO/auth/callback` tra i *Redirect URLs*.
   - Project Settings → API: copia *Project URL* e *anon public key*.
2. **GitHub** – carica questa cartella in un repository privato.
3. **Vercel** – importa il repository e aggiungi le variabili d'ambiente di `.env.example`.
4. Registrati dall'app con la tua email, poi nel SQL Editor di Supabase esegui:
   `update public.profiles set role = 'admin' where email = 'LA_TUA_EMAIL';`
5. Allenatori e preparatori si registrano scegliendo il loro ruolo; li approvi da **Utenti**.

## Sviluppo in locale

```bash
cp .env.example .env.local   # e inserisci i dati Supabase
npm install
npm run dev
```

Stack: Next.js 16 (App Router), Supabase (Postgres + Auth), Tailwind CSS 4.
