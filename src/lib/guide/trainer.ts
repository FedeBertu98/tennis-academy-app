import { SECTION, absenceTooLate, forgotPassword, iconBadge, infoSection, installApp, noNotifications, notifications, readProgram, staffAbsence, undoAbsence } from "./common";
import type { GuideSection, Topic } from "./types";

/** Registro della preparazione: vale per i preparatori e per gli admin. */
export const fitnessTopics: Topic[] = [
  {
    id: "segnare-preparazione",
    title: { it: "Segnare chi si è presentato", en: "Mark who attended" },
    body: {
      it: (l) => `
La pagina ${l("Preparazione")} si apre su oggi. Puoi segnare anche i giorni passati, non quelli futuri.

1. Controlla il giorno e scegli ${l("Mattina")} o ${l("Pomeriggio")}.
1. Tocca il tipo di allenamento svolto. Puoi sceglierne più di uno.
1. Spunta chi si è presentato. Trovi prima chi si è dato disponibile in quella fascia; gli altri sono in ${l("Altri atleti")} o si trovano con la ricerca.
1. Se serve aggiungi una nota: vale per tutti gli atleti che stai segnando.
1. Tocca **Segna presenti**.

Se i gruppi hanno svolto lavori diversi, ripeti i passaggi per ogni gruppo.

Questo registro lo vedono solo i preparatori e gli amministratori.`,
      en: (l) => `
The ${l("Preparazione")} page opens on today. You can also mark past days, but not future ones.

1. Check the day and choose ${l("Mattina")} or ${l("Pomeriggio")}.
1. Tap the type of training done. You can choose more than one.
1. Tick who attended. Athletes who signed up for that session come first; the others are under ${l("Altri atleti")} or can be found with the search.
1. If needed, add a note: it applies to all the athletes you are marking.
1. Tap **Mark as present**.

If groups did different work, repeat the steps for each group.

Only fitness trainers and administrators can see this record.`,
    },
  },
  {
    id: "correggere-preparazione",
    title: { it: "Correggere una presenza in preparazione", en: "Correct a fitness attendance" },
    body: {
      it: (l) => `
Nell'elenco ${l("Presenti")}:

- ${l("Modifica")} cambia tipo e nota, o segna la sessione come negativa;
- ${l("Togli")} cancella la presenza.

Ogni atleta ha una sola riga per fascia: se ha svolto un altro lavoro nella stessa mattina, aggiungi il tipo con ${l("Modifica")}. Da lì puoi anche scrivere una nota solo per quell'atleta.`,
      en: (l) => `
In the ${l("Presenti")} list:

- ${l("Modifica")} changes the type and the note, or marks the session as poor;
- ${l("Togli")} deletes the attendance.

Each athlete has one line per session: if they did other work the same morning, add the type with ${l("Modifica")}. You can also use it to write a note for that athlete only.`,
    },
  },
  {
    id: "sessione-negativa",
    title: { it: "Segnare una sessione negativa", en: "Mark a poor session" },
    body: {
      it: (l) => `
Se un atleta svolge male l'allenamento o non lo completa, spunta ${l("Sessione negativa")}:

- mentre segni i presenti: vale per tutti gli atleti che stai segnando;
- dopo, con ${l("Modifica")} accanto al nome in ${l("Presenti")}: vale solo per quell'atleta.

Puoi scrivere il motivo nella nota. La sessione resta nel registro con l'etichetta rossa, ma nel riepilogo del mese non conta tra le presenze né tra i tipi di allenamento. Per farla contare di nuovo, togli la spunta.`,
      en: (l) => `
If an athlete does the training badly or does not complete it, tick ${l("Sessione negativa")}:

- while marking who attended: it applies to all the athletes you are marking;
- afterwards, with ${l("Modifica")} next to the name under ${l("Presenti")}: it applies to that athlete only.

You can write the reason in the note. The session stays in the record with a red label, but in the monthly summary it does not count as an attendance or towards the types of training. To make it count again, untick the box.`,
    },
  },
  {
    id: "tipi-allenamento",
    title: { it: "Cambiare i tipi di allenamento", en: "Change the types of training" },
    body: {
      it: (l) => `
In fondo alla pagina ${l("Preparazione")} apri ${l("Tipi di allenamento")} per aggiungerne o toglierne. L'elenco è lo stesso per tutti i preparatori. Togliere un tipo non cambia gli allenamenti già registrati.`,
      en: (l) => `
At the bottom of the ${l("Preparazione")} page, open ${l("Tipi di allenamento")} to add or remove types. All fitness trainers share the same list. Removing a type does not change training already recorded.`,
    },
  },
  {
    id: "riepilogo-mese",
    title: { it: "Leggere il riepilogo del mese", en: "Read the monthly summary" },
    body: {
      it: (l) => `
In ${l("Preparazione")} tocca ${l("Riepilogo del mese")}. Con le frecce cambi mese.

- In alto vedi quanti atleti sono venuti e le presenze per tipo di allenamento.
- Sotto trovi gli atleti, dal più presente. Tocca un nome per vedere i singoli allenamenti con le note.
- In fondo, ${l("Mai presenti in questo mese")} elenca chi non è mai venuto.

Mattina e pomeriggio dello stesso giorno contano come due presenze. Chi ha svolto più tipi nello stesso allenamento conta in ognuno. Le sessioni negative non contano: il loro numero è indicato a parte.`,
      en: (l) => `
In ${l("Preparazione")}, tap ${l("Riepilogo del mese")}. Use the arrows to change month.

- At the top you see how many athletes came and the attendance by type of training.
- Below are the athletes, starting with the most present. Tap a name to see each session with its notes.
- At the bottom, ${l("Mai presenti in questo mese")} lists those who never came.

Morning and afternoon on the same day count as two attendances. Anyone who did several types in one session counts in each. Poor sessions do not count: their number is shown separately.`,
    },
  },
];

export const trainerGuide: GuideSection[] = [
  {
    title: SECTION.start,
    topics: [
      installApp,
      notifications({
        it: `Ricevi una notifica quando:
- esce o cambia l'orario dei campi;
- si annullano allenamenti per pioggia, o si confermano di nuovo;
- c'è un nuovo programma di allenamento, o cambia, se l'amministratore sceglie di avvisare;
- c'è una nuova comunicazione per te, se l'amministratore sceglie di avvisare.`,
        en: `You get a notification when:
- the court schedule comes out or changes;
- sessions are cancelled for rain, or are back on;
- there is a new training programme, or it changes, if the administrator chooses to notify you;
- there is a new announcement for you, if the administrator chooses to notify you.`,
      }),
      iconBadge(),
    ],
  },
  { title: { it: "Preparazione", en: "Fitness" }, topics: fitnessTopics },
  {
    title: { it: "Orario e assenze", en: "Schedule and absences" },
    topics: [
      {
        id: "orario-campi",
        title: { it: "Vedere l'orario dei campi", en: "See the court schedule" },
        body: {
          it: (l) => `
Nella pagina ${l("Orario")} trovi gli allenamenti di tennis pubblicati, per sapere quando gli atleti sono in campo. Con le frecce, o toccando una data, cambi giorno. Con **📄 Anteprima PDF** lo vedi come pagina da stampare: con + e − lo ingrandisci, con il pulsante in alto a destra lo condividi o lo scarichi.

L'orario può cambiare anche dopo la pubblicazione. ${l("Annullato")} indica un allenamento che non si fa per pioggia. Le assenze comunicate dagli atleti qui non le vedi.`,
          en: (l) => `
The ${l("Orario")} page shows the published tennis sessions, so you know when athletes are on court. Use the arrows, or tap a date, to change day. Use **📄 PDF preview** to see it as a printable page: + and − zoom, and the button at the top right shares or downloads it.

The schedule can change even after it is published. ${l("Annullato")} marks a session called off for rain. Absences reported by athletes are not shown here.`,
        },
      },
      readProgram,
      staffAbsence(),
      undoAbsence,
    ],
  },
  infoSection,
  {
    title: SECTION.help,
    topics: [
      {
        id: "atleta-non-trovato",
        title: { it: "Non trovo un atleta da segnare", en: "I can't find an athlete to mark" },
        body: {
          it: (l) => `
- Cercalo per nome o apri ${l("Altri atleti")}: tra i primi c'è solo chi si è dato disponibile in quella fascia.
- Se è già segnato in quella fascia, lo trovi in ${l("Presenti")}.
- Se non c'è da nessuna parte, non ha un account attivo da atleta: avvisa un amministratore.`,
          en: (l) => `
- Search by name or open ${l("Altri atleti")}: only athletes who signed up for that session are listed first.
- If they are already marked for that session, you will find them under ${l("Presenti")}.
- If they are nowhere to be found, they have no active athlete account: tell an administrator.`,
        },
      },
      absenceTooLate,
      noNotifications,
      forgotPassword,
    ],
  },
];
