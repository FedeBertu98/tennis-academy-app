import { SECTION, account, forgotPassword, iconBadge, installApp, noNotifications, notifications, privacyNotice, readAnnouncements } from "./common";
import type { GuideSection } from "./types";

export const athleteGuide: GuideSection[] = [
  {
    title: SECTION.start,
    topics: [
      {
        id: "come-funziona",
        title: { it: "Come funziona l'app", en: "How the app works" },
        body: {
          it: (l) => `
1. Segni quando vieni ad allenarti, nella pagina ${l("Presenze")}, prima della scadenza.
1. Lo staff compone l'orario e lo pubblica.
1. Nella pagina ${l("Orario")} trovi campo, ora e allenatore.

Prima di segnare le presenze completa il ${l("Profilo")}: data di nascita e sesso sono obbligatori.`,
          en: (l) => `
1. You mark when you are coming to train, on the ${l("Presenze")} page, before the deadline.
1. The staff builds the schedule and publishes it.
1. The ${l("Orario")} page shows your court, time and coach.

Before marking your attendance, complete your ${l("Profilo")}: date of birth and sex are required.`,
        },
      },
      installApp,
      notifications({
        it: `Ricevi una notifica quando:
- esce o cambia un orario in cui sei inserito;
- un tuo allenamento viene annullato per pioggia, o confermato di nuovo;
- sta per scadere il tempo per segnare la presenza, se lo staff ha attivato il promemoria;
- lo staff risponde a una tua richiesta;
- il tuo contratto di allenamento sta per scadere, 30 e 7 giorni prima;
- c'è una nuova comunicazione per te, se lo staff sceglie di avvisare.`,
        en: `You get a notification when:
- a schedule you are in comes out or changes;
- one of your sessions is cancelled for rain, or is back on;
- the time to mark your attendance is running out, if the staff has turned on the reminder;
- the staff answers one of your requests;
- your training contract is about to expire, 30 and 7 days before;
- there is a new announcement for you, if the staff chooses to notify you.`,
      }),
      iconBadge(),
    ],
  },
  {
    title: { it: "Presenze", en: "Attendance" },
    topics: [
      {
        id: "segnare-presenza",
        title: { it: "Segnare la presenza", en: "Mark your attendance" },
        body: {
          it: (l) => `
Nella pagina ${l("Presenze")} trovi i giorni di allenamento delle prossime due settimane, ognuno con la sua scadenza.

1. Tocca ${l("Mattina")}, ${l("Pomeriggio")} o entrambi. Quando compare ✓ la presenza è salvata.
1. Scegli la superficie che preferisci quel giorno, oppure lascia ${l("Indifferente")}.
1. Se hai vincoli, tocca ${l("Orario e note")}: puoi indicare da che ora o fino a che ora ci sei e aggiungere una nota. Poi tocca ${l("Salva")}.

Le preferenze aiutano lo staff, ma non sempre si possono rispettare.`,
          en: (l) => `
The ${l("Presenze")} page shows the training days of the next two weeks, each with its own deadline.

1. Tap ${l("Mattina")}, ${l("Pomeriggio")} or both. When ✓ appears, your attendance is saved.
1. Choose the surface you prefer that day, or leave ${l("Indifferente")}.
1. If you have time limits, tap ${l("Orario e note")}: you can say from or until what time you are free and add a note. Then tap ${l("Salva")}.

Your preferences help the staff, but it isn't always possible to follow them.`,
        },
      },
      {
        id: "stage",
        title: { it: "Sono qui per uno stage", en: "I'm here for a camp" },
        body: {
          it: (l) => `
Nella pagina ${l("Presenze")} i giorni del tuo stage sono **già segnati**, nelle fasce previste (mattina, pomeriggio o entrambe): non devi fare altro.

- Se una volta non vieni, togli la presenza prima della scadenza. Dopo, usa ${l("Comunica assenza")}.
- Puoi indicare superficie, orari e note come tutti gli altri.
- Campo e ora li trovi in ${l("Orario")}, quando lo staff lo pubblica.

Puoi usare l'app fino a una settimana dopo la partenza.`,
          en: (l) => `
On the ${l("Presenze")} page the days of your camp are **already marked**, for the sessions you booked (morning, afternoon or both): you don't have to do anything.

- If you are not coming to a session, remove your attendance before the deadline. After it, use ${l("Comunica assenza")}.
- You can state your surface, times and notes like everyone else.
- Your court and time are on the ${l("Orario")} page, once the staff publishes it.

You can use the app until one week after you leave.`,
        },
      },
      {
        id: "cambiare-idea",
        title: { it: "Cambiare idea prima della scadenza", en: "Change your mind before the deadline" },
        body: {
          it: () => `
Tocca di nuovo la sessione per togliere la presenza. Puoi segnarla e toglierla quante volte vuoi, fino alla scadenza.`,
          en: () => `
Tap the session again to remove your attendance. You can add and remove it as often as you like until the deadline.`,
        },
      },
      {
        id: "richiesta-in-ritardo",
        title: { it: "Ho dimenticato di segnarmi", en: "I forgot to sign up" },
        body: {
          it: (l) => `
Se lo staff accetta richieste in ritardo, puoi ancora chiedere di essere inserito.

1. Nella pagina ${l("Presenze")}, sul giorno che ti interessa, tocca ${l("Chiedi di essere inserito")}. Accanto è scritto fino a quando puoi farlo.
1. Scrivi il motivo del ritardo e tocca ${l("Invia richiesta")}.
1. Aspetta la risposta: **finché non arriva non sei tra i disponibili**.

Puoi mandare una sola richiesta per sessione. Finché lo staff non risponde puoi annullarla con ${l("Ritira")}.`,
          en: (l) => `
If the staff accepts late requests, you can still ask to be added.

1. On the ${l("Presenze")} page, on the day you want, tap ${l("Chiedi di essere inserito")}. Next to it you can see how long you have.
1. Write why you are late and tap ${l("Invia richiesta")}.
1. Wait for the answer: **until it arrives you are not on the availability list**.

You can send only one request per session. Until the staff answers, you can cancel it with ${l("Ritira")}.`,
        },
      },
      {
        id: "comunicare-assenza",
        title: { it: "Non posso più venire", en: "I can't come any more" },
        body: {
          it: (l) => `
Prima della scadenza basta togliere la presenza. Dopo:

1. Nella pagina ${l("Presenze")} tocca ${l("Comunica assenza")}.
1. Scrivi il motivo e tocca ${l("Conferma assenza")}.

Vale subito e lo staff viene avvisato. Puoi farlo anche a orario pubblicato, fino all'inizio dell'ultima fascia della mattina o del pomeriggio. Più tardi avvisa lo staff su WhatsApp o per telefono.

Se poi riesci a venire, devi chiedere di essere inserito.`,
          en: (l) => `
Before the deadline, just remove your attendance. After it:

1. On the ${l("Presenze")} page, tap ${l("Comunica assenza")}.
1. Write the reason and tap ${l("Conferma assenza")}.

It takes effect right away and the staff is notified. You can do this even after the schedule is published, until the last morning or afternoon slot starts. Later than that, tell the staff on WhatsApp or by phone.

If you can come after all, you have to ask to be added.`,
        },
      },
      {
        id: "chiedere-cambio",
        title: { it: "Chiedere un cambio dopo la scadenza", en: "Ask for a change after the deadline" },
        body: {
          it: (l) => `
1. Sulla presenza già segnata tocca ${l("Chiedi un cambio")}.
1. Cambia quello che ti serve: sessione, superficie, orario o note.
1. Scrivi il motivo e tocca ${l("Invia richiesta")}.

Il cambio vale **solo se lo staff lo accetta**: fino ad allora la tua presenza resta com'era. Finché non ricevi risposta puoi annullare con ${l("Ritira")}.

Il termine è lo stesso delle richieste in ritardo.`,
          en: (l) => `
1. On the attendance you already marked, tap ${l("Chiedi un cambio")}.
1. Change what you need: session, surface, time or notes.
1. Write the reason and tap ${l("Invia richiesta")}.

The change applies **only if the staff accepts it**: until then your attendance stays as it was. Until you get an answer you can cancel with ${l("Ritira")}.

The time limit is the same as for late requests.`,
        },
      },
    ],
  },
  {
    title: { it: "Orario", en: "Schedule" },
    topics: [
      {
        id: "vedere-orario",
        title: { it: "Sapere quando e dove giochi", en: "Find out when and where you play" },
        body: {
          it: (l) => `
Segnare la presenza non basta: campo e ora li trovi nella pagina ${l("Orario")}, dopo la pubblicazione.

- ${l("I miei allenamenti")}, in alto, mostra ora, campo, compagni e allenatore, in ordine di ora. Con ${l("ospite")} è segnato chi viene solo per quell'allenamento. Se leggi «Oggi non sei in programma», in quel giorno non sei inserito.
- La scritta ${l("Annullato")} indica un allenamento che non si fa per pioggia; accanto può esserci un messaggio dello staff.
- Sotto trovi l'orario completo di tutti i campi.
- Con le frecce, o toccando una data, cambi giorno.
- Con **📄 Anteprima PDF** vedi l'orario come pagina da stampare: con + e − lo ingrandisci, con il pulsante in alto a destra lo condividi o lo scarichi.

**L'orario può cambiare anche dopo la pubblicazione:** ricontrollalo prima di venire.`,
          en: (l) => `
Marking your attendance is not enough: your court and time are on the ${l("Orario")} page, once it is published.

- ${l("I miei allenamenti")}, at the top, shows time, court, partners and coach, in time order. ${l("ospite")} marks someone who comes only for that session. If you read “You are not on the schedule for this day”, you have no training that day.
- ${l("Annullato")} marks a session called off for rain; there may be a message from the staff next to it.
- Below it you find the full schedule for all courts.
- Use the arrows, or tap a date, to change day.
- Use **📄 PDF preview** to see the schedule as a printable page: + and − zoom, and the button at the top right shares or downloads it.

**The schedule can change even after it is published:** check it again before you come.`,
        },
      },
    ],
  },
  {
    title: SECTION.info,
    topics: [
      readAnnouncements,
      {
        id: "classifiche",
        title: { it: "Inserire o aggiornare la classifica", en: "Add or update your ranking" },
        body: {
          it: (l) => `
Lo staff usa la classifica per comporre i gruppi: **aggiornala quando cambia**, dalla pagina ${l("Profilo")}. Le classifiche sono tre, tutte facoltative:

- **Italiana (FITP):** scegli la tua dal menu, per esempio 3.2.
- **Internazionale:** scrivi circuito e posizione, per esempio «ATP 450», «WTA 300» o «ITF Junior 120».
- **UTR:** scrivi il tuo valore, da 1.00 a 16.50, per esempio 8.25.

Se non ne inserisci nessuna, lo staff ti vede come «NC» (non classificato). L'app non ti avvisa se te ne dimentichi.`,
          en: (l) => `
The staff uses rankings to put groups together: **update yours when it changes**, on the ${l("Profilo")} page. There are three rankings, all optional:

- **Italian (FITP):** choose yours from the menu, for example 3.2.
- **International:** write the tour and position, for example “ATP 450”, “WTA 300” or “ITF Junior 120”.
- **UTR:** write your rating, from 1.00 to 16.50, for example 8.25.

If you enter none, the staff sees you as “NC” (unranked). The app does not warn you if you forget.`,
        },
      },
      {
        id: "contratto",
        title: { it: "Il contratto di allenamento", en: "Your training contract" },
        body: {
          it: (l) => `
Se lo staff ha inserito il tuo contratto, nel ${l("Profilo")} trovi le date di inizio e fine. Le vedi solo tu e gli amministratori.

Nell'ultimo mese compare un avviso in tutte le pagine. Dopo la scadenza l'avviso resta fisso finché lo staff non inserisce il rinnovo, ma **puoi continuare a usare tutta l'app**. Per rinnovare contatta lo staff su WhatsApp o per telefono.`,
          en: (l) => `
If the staff has entered your contract, your ${l("Profilo")} page shows its start and end dates. Only you and the administrators can see them.

During the last month a notice appears on every page. After the contract expires the notice stays until the staff enters the renewal, but **you can keep using the whole app**. To renew, contact the staff on WhatsApp or by phone.`,
        },
      },
      account,
      privacyNotice,
    ],
  },
  {
    title: SECTION.help,
    topics: [
      {
        id: "giorno-mancante",
        title: { it: "Un giorno non compare in Presenze", en: "A day is missing from Attendance" },
        body: {
          it: () => `
Quel giorno, o quella mezza giornata, non sono previsti allenamenti. Se pensi che sia un errore, chiedi allo staff.`,
          en: () => `
There is no training planned for that day or half day. If you think it is a mistake, ask the staff.`,
        },
      },
      noNotifications,
      forgotPassword,
    ],
  },
];
