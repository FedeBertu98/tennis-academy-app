import { list, p, table, type PrivacyText } from "./types";

const MAIL = "[info@galimbertitennis.academy](mailto:info@galimbertitennis.academy)";

/** Stesso testo della scheda "Informativa" del documento per il consulente. Se cambia qui, cambia anche en.ts. */
export const privacyIt: PrivacyText = {
  intro:
    "Questa informativa spiega come Galimberti Tennis Team SSD a RL usa i dati di chi utilizza l'app app.galimbertitennis.it: atleti, anche in stage, genitori, allenatori, preparatori fisici e amministratori. Vale anche per gli ospiti, che partecipano a un allenamento senza avere un account. È resa ai sensi degli articoli 13 e 14 del Regolamento UE 2016/679 (GDPR).",
  sections: [
    {
      id: "in-breve",
      title: "In breve, anche per i più giovani",
      blocks: [
        list(
          "Usiamo i tuoi dati per sapere quando vieni ad allenarti, preparare l'orario dei campi e avvisarti.",
          "Il tuo nome nell'orario pubblicato lo vedono tutti quelli che hanno un account nell'app. Il telefono e la data di nascita no.",
          "Non vendiamo i tuoi dati e non li usiamo per la pubblicità.",
          "Quando scrivi il motivo di un'assenza, resta sul generico: non serve raccontare problemi di salute.",
          "Se qualcosa non ti è chiaro, chiedi a noi o fatti aiutare dai tuoi genitori.",
        ),
      ],
    },
    {
      id: "titolare",
      title: "Chi è il titolare del trattamento",
      blocks: [
        p(`Il titolare è Galimberti Tennis Team SSD a RL, con sede in via Ruggero Leoncavallo 16, 47841 Cattolica (RN), codice fiscale 91176100401, partita IVA 04524700400. Per qualsiasi richiesta sui tuoi dati scrivi a ${MAIL}.`),
        p("Il titolare non ha nominato un responsabile della protezione dei dati (DPO)."),
      ],
    },
    {
      id: "dati",
      title: "Quali dati raccogliamo",
      blocks: [
        table(
          ["Dati", "Di chi", "Obbligatori?"],
          ["Nome, cognome, email, password (conservata solo in forma cifrata)", "Tutti", "Sì, per avere un account"],
          ["Data di nascita, sesso", "Atleti", "Sì, per completare il profilo"],
          ["Classifica FITP e internazionale, UTR", "Atleti", "No"],
          ["Telefono", "Tutti", "No"],
          ["Presenze, preferenze di superficie e orario, note", "Atleti", "Le presenze sì, per essere inseriti nell'orario; il resto no"],
          ["Assenze, richieste in ritardo o di cambio, con il motivo", "Atleti; per le assenze anche allenatori e preparatori", "Sì, quando si invia la comunicazione"],
          ["Allenamenti assegnati: giorno, ora, campo, allenatore, eventuale nota", "Atleti e allenatori", "Li inserisce lo staff"],
          ["Presenze alla preparazione fisica, tipo di allenamento, eventuale sessione negativa (svolta male o non completata), eventuale nota", "Atleti", "Li inserisce lo staff"],
          ["Contratto di allenamento: data di inizio e di fine", "Atleti", "Le inseriscono gli amministratori"],
          ["Numero massimo di sessioni settimanali", "Atleti", "Lo inseriscono gli amministratori"],
          ["Stage: giorno di arrivo e di partenza, mattina o pomeriggio", "Atleti in stage", "Li inseriscono gli amministratori"],
          ["Preferenze per comporre l'orario: allenatori preferiti per un atleta, età e classifiche più adatte a un allenatore", "Atleti e allenatori", "Le inseriscono gli amministratori"],
          ["Nome, giorno dell'allenamento, livello, preferenze di superficie e orario, eventuale nota", "Ospiti senza account", "Nome e giorno sì; il resto no"],
          ["Ruolo richiesto alla registrazione, funzioni aggiuntive assegnate", "Allenatori e preparatori", "Il ruolo sì; le funzioni le assegnano gli amministratori"],
          ["Lingua scelta, codici del dispositivo per le notifiche", "Chi sceglie la lingua o attiva le notifiche", "No"],
          ["Dati tecnici di connessione, come indirizzo IP e data di accesso", "Tutti", "Necessari al funzionamento"],
        ),
        p("Senza i dati obbligatori non possiamo creare l'account o inserirti nell'orario dall'app."),
        p("I dati ce li dai tu, oppure un genitore. Se è lo staff a creare il tuo account, usa i dati che hai già fornito all'academy. Lo staff può anche segnare le presenze per tuo conto, per esempio dalle risposte che dai su WhatsApp. I dati degli ospiti li inserisce lo staff, in base a quello che comunicano all'academy."),
        p("**Dati sulla salute.** L'app non li richiede. Nei motivi e nelle note non scrivere diagnosi, infortuni o terapie: basta “motivi personali” o “indisposizione”. Quello che lo staff deve sapere sulla tua salute va comunicato di persona."),
      ],
    },
    {
      id: "finalita",
      title: "Perché li usiamo e su quale base",
      blocks: [
        table(
          ["Finalità", "Base giuridica (art. 6 GDPR)"],
          ["Creare e gestire l'account, comprese le richieste di registrazione dello staff", "Esecuzione del contratto di iscrizione, di stage o di collaborazione, o dei passi che lo precedono, lett. b"],
          ["Raccogliere le presenze, comporre e pubblicare l'orario, controllare il numero di sessioni settimanali, gestire assenze e cambi", "Esecuzione del contratto, lett. b"],
          ["Organizzare l'allenamento di un ospite", "Esecuzione dell'accordo con l'ospite, lett. b"],
          ["Registrare la preparazione fisica svolta", "Esecuzione del contratto, lett. b"],
          ["Inviare comunicazioni dell'academy, promemoria ed email di servizio", "Esecuzione del contratto, lett. b"],
          ["Avvisare l'atleta quando il contratto di allenamento sta per scadere o è scaduto", "Esecuzione del contratto, lett. b"],
          ["Formare gruppi omogenei per sesso e classifica; con la data di nascita, sapere chi è minorenne", "Legittimo interesse a organizzare allenamenti adatti e a coinvolgere i genitori dei minorenni, lett. f"],
          ["Abbinare atleti e allenatori tenendo conto delle preferenze indicate dagli amministratori", "Legittimo interesse a organizzare allenamenti adatti, lett. f"],
          ["Calcolare le statistiche di presenza e vedere quali atleti si sono allenati insieme", "Legittimo interesse a programmare campi e personale e a variare i gruppi, lett. f"],
          ["Proteggere l'app e risolvere i problemi tecnici", "Legittimo interesse alla sicurezza del servizio, lett. f"],
          ["Rispettare obblighi di legge e difendere i nostri diritti", "Obbligo legale, lett. c, e legittimo interesse, lett. f"],
        ),
        p("Le notifiche sul telefono arrivano solo se le attivi. Puoi disattivarle quando vuoi, dall'app o dalle impostazioni del telefono."),
        p("L'orario lo decide lo staff. L'app può proporre una bozza in base a presenze, preferenze, note sull'orario, classifica, sesso, età e massimo settimanale: un amministratore la controlla e la corregge prima di pubblicarla. L'app non prende decisioni automatiche su di te e non crea profili commerciali."),
      ],
    },
    {
      id: "minorenni",
      title: "Atleti minorenni",
      blocks: [
        p("Per gli atleti con meno di 18 anni l'iscrizione all'academy è firmata da un genitore o da chi ne ha la responsabilità, che riceve questa informativa."),
        list(
          "**Meno di 14 anni:** l'account lo crea un genitore, o lo staff su sua richiesta, con l'email del genitore.",
          "**Da 14 a 17 anni:** l'atleta può usare un proprio account, con il genitore informato.",
        ),
        p("Il genitore può chiedere in ogni momento di vedere, correggere o cancellare i dati del figlio."),
      ],
    },
    {
      id: "chi-vede",
      title: "Chi vede i dati nell'app",
      blocks: [
        table(
          ["Chi", "Cosa vede"],
          ["Tutti gli utenti", "L'orario pubblicato: nomi di atleti, ospiti e allenatori, livello degli ospiti, campo, orari ed eventuali note accanto al nome"],
          ["Allenatori", "Anche classifica, UTR, sesso, date dello stage, presenze, preferenze, richieste e assenze degli atleti con i motivi, e gli ospiti di ogni giorno con le loro preferenze"],
          ["Preparatori fisici", "Nome, giorni di presenza e registro della preparazione fisica degli atleti"],
          ["Allenatori e preparatori con funzioni aggiuntive", "Anche i dati che servono alla funzione ricevuta dagli amministratori: disponibili e orario, statistiche di presenza nel tennis e nella preparazione fisica (con tipi di allenamento, sessioni negative e note), compagni di allenamento, assenze dello staff, invio di comunicazioni"],
          ["Amministratori", "Tutti i dati, compresi contatti, data di nascita e statistiche"],
        ),
        p("Contatti e data di nascita li vedono solo l'interessato e gli amministratori, qualunque funzione abbia lo staff."),
        p("Il motivo dell'assenza di un allenatore o di un preparatore lo vedono solo lui, gli amministratori e chi gestisce le assenze dello staff."),
        p("Le date del contratto di allenamento le vedono solo l'atleta e gli amministratori. Il numero massimo di sessioni settimanali lo vedono gli amministratori e chi dello staff compone l'orario. Le preferenze per comporre l'orario le vedono solo gli amministratori."),
        p("Chi si registra come allenatore o preparatore vede solo il proprio profilo finché un amministratore non approva la richiesta."),
      ],
    },
    {
      id: "fornitori",
      title: "A chi affidiamo i dati fuori dall'academy",
      blocks: [
        p("Usiamo fornitori tecnici che trattano i dati per nostro conto. Alcuni operano anche fuori dall'Unione europea, con le garanzie previste dal GDPR."),
        table(
          ["Fornitore", "A cosa serve", "Dove", "Garanzie"],
          ["Supabase", "Archivio dei dati e accesso", "Archivio in Irlanda, nell'Unione europea; assistenza possibile da Singapore e Stati Uniti", "[Clausole contrattuali standard](https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq)"],
          ["Vercel", "Funzionamento dell'app online", "Anche Stati Uniti", "[Data Privacy Framework](https://vercel.com/guides/is-vercel-certified-under-dpf) e [clausole contrattuali standard](https://vercel.com/legal/dpa.md)"],
          ["Resend", "Email di conferma, nuova password e cambio email", "Invio dall'Irlanda, archivio negli Stati Uniti", "[Data Privacy Framework e clausole contrattuali standard](https://resend.com/security/gdpr)"],
        ),
        p("Per consegnare le notifiche ci serviamo di Apple, Google o del produttore del tuo browser. Ricevono il codice del dispositivo e il messaggio in forma cifrata."),
        p("I caratteri grafici dell'app sono caricati da Google Fonts: per questo Google riceve l'indirizzo IP del dispositivo."),
        p(`Possiamo comunicare i dati ad autorità pubbliche quando la legge lo impone. Per avere copia delle garanzie sui trasferimenti scrivi a ${MAIL}.`),
      ],
    },
    {
      id: "durata",
      title: "Per quanto tempo li conserviamo",
      blocks: [
        table(
          ["Dati", "Durata"],
          ["Profilo, date del contratto e dello stage, massimo di sessioni settimanali, preferenze, presenze, assenze, orari, preparazione fisica", "Per tutta l'iscrizione, lo stage o la collaborazione e fino a 12 mesi dopo la fine"],
          ["Dati degli ospiti", "Fino a 12 mesi dopo l'allenamento"],
          ["Richieste di registrazione dello staff", "Fino alla risposta; se è negativa, l'account viene eliminato"],
          ["Codici per le notifiche", "Finché le notifiche restano attive o l'account viene disattivato"],
          ["Comunicazioni dell'academy", "Fino a 12 mesi dalla pubblicazione"],
          ["Email inviate dall'app", "30 giorni presso Resend"],
        ),
        p("L'account di chi è in stage si chiude da solo una settimana dopo la partenza: i dati seguono i tempi della tabella."),
        p("Possiamo conservare più a lungo solo i dati richiesti dalla legge o necessari per una controversia."),
      ],
    },
    {
      id: "diritti",
      title: "I tuoi diritti",
      blocks: [
        p("Puoi chiederci in ogni momento di:"),
        list(
          "sapere quali dati abbiamo su di te e averne una copia;",
          "correggere i dati sbagliati, cosa che in gran parte puoi fare da solo in **Profilo**;",
          "cancellare i dati o limitarne l'uso;",
          "ricevere i dati che ci hai fornito in un formato leggibile da un computer;",
          "opporti ai trattamenti basati sul legittimo interesse, per motivi legati alla tua situazione.",
        ),
        p(`Scrivi a ${MAIL}: rispondiamo entro un mese. Per un minorenne può scrivere il genitore.`),
        p("Se pensi che i tuoi dati siano trattati in modo scorretto, puoi presentare reclamo al [Garante per la protezione dei dati personali](https://www.garanteprivacy.it)."),
      ],
    },
    {
      id: "sicurezza",
      title: "Come li proteggiamo",
      blocks: [
        p("La connessione all'app è cifrata e si entra solo con email e password. Ogni ruolo ha permessi diversi, controllati anche dal database. Quando un account viene disattivato, non permette più di accedere."),
      ],
    },
    {
      id: "cookie",
      title: "Cookie",
      blocks: [
        p("L'app usa solo cookie tecnici, per i quali non serve il consenso:"),
        list(
          "i cookie di accesso, che ti tengono collegato;",
          "il cookie della lingua, che ricorda italiano o inglese per un anno.",
        ),
        p("Sul dispositivo di chi compone l'orario restano salvati anche la grandezza scelta per i campi e l'elenco, in codice, di ciò che ha inserito l'ultima bozza proposta dall'app, per poterla scartare. Non usiamo cookie pubblicitari né strumenti di analisi delle visite."),
      ],
    },
    {
      id: "modifiche",
      title: "Modifiche a questa informativa",
      blocks: [
        p("Se cambiamo il modo in cui usiamo i dati, aggiorniamo questa pagina e la data in alto. Le modifiche importanti le annunciamo in **Comunicazioni**."),
      ],
    },
  ],
};
