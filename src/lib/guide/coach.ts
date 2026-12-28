import { SECTION, absenceTooLate, forgotPassword, iconBadge, infoSection, installApp, noNotifications, notifications, readProgram, staffAbsence, undoAbsence } from "./common";
import type { GuideSection } from "./types";

export const coachGuide: GuideSection[] = [
  {
    title: SECTION.start,
    topics: [
      installApp,
      notifications({
        it: `Ricevi una notifica quando:
- esce o cambia un orario in cui sei assegnato;
- un tuo allenamento viene annullato per pioggia, o confermato di nuovo;
- un atleta di un tuo allenamento già pubblicato comunica un'assenza;
- c'è un nuovo programma di allenamento, o cambia, se l'amministratore sceglie di avvisare;
- c'è una nuova comunicazione per te, se l'amministratore sceglie di avvisare.`,
        en: `You get a notification when:
- a schedule you are assigned to comes out or changes;
- one of your sessions is cancelled for rain, or is back on;
- an athlete in one of your published sessions reports an absence;
- there is a new training programme, or it changes, if the administrator chooses to notify you;
- there is a new announcement for you, if the administrator chooses to notify you.`,
      }),
      iconBadge(),
    ],
  },
  {
    title: { it: "Allenamenti e assenze", en: "Training and absences" },
    topics: [
      {
        id: "vedere-allenamenti",
        title: { it: "Vedere i tuoi allenamenti", en: "See your training sessions" },
        body: {
          it: (l) => `
La pagina ${l("Orario")} si apre sul prossimo giorno pubblicato. Con le frecce, o toccando una data, cambi giorno.

- ${l("I miei allenamenti")}, in alto, mostra per ogni sessione ora, campo, giocatori ed eventuali altri allenatori, in ordine di ora.
- La nota accanto a un nome indica una presenza parziale, per esempio «h.10» o «30min».
- L'etichetta ${l("assente")} indica un atleta che ha comunicato di non venire.
- L'etichetta ${l("ospite")} indica chi viene solo per quell'allenamento; accanto trovi il livello, se l'amministratore l'ha scritto.
- La scritta ${l("Annullato")} indica un allenamento che non si fa per pioggia.
- «Oggi non sei in programma» vuol dire che in quel giorno non hai allenamenti assegnati.
- Sotto trovi l'orario completo di tutti i campi. Con **📄 Anteprima PDF** lo vedi come pagina da stampare: con + e − lo ingrandisci, con il pulsante in alto a destra lo condividi o lo scarichi.

L'orario lo compone lo staff: da questa pagina non puoi modificarlo. **Può cambiare anche dopo la pubblicazione**, quindi ricontrollalo prima di andare in campo.`,
          en: (l) => `
The ${l("Orario")} page opens on the next published day. Use the arrows, or tap a date, to change day.

- ${l("I miei allenamenti")}, at the top, shows the time, court, players and any other coaches for each session, in time order.
- A note next to a name means partial attendance, for example “h.10” (from 10:00) or “30min”.
- The label ${l("assente")} marks an athlete who said they are not coming.
- The label ${l("ospite")} marks someone who comes only for that session; next to it is their level, if the administrator entered it.
- ${l("Annullato")} marks a session called off for rain.
- “You are not on the schedule for this day” means you have no sessions assigned that day.
- Below it you find the full schedule for all courts. Use **📄 PDF preview** to see it as a printable page: + and − zoom, and the button at the top right shares or downloads it.

The staff builds the schedule: you can't change it from this page. **It can change even after it is published**, so check it again before going on court.`,
        },
      },
      readProgram,
      staffAbsence({
        it: "Se eri già in un orario pubblicato, l'app ti mostra gli allenamenti da coprire. Il tuo nome resta nell'orario finché l'amministratore non ti sostituisce.",
        en: "If you were already in a published schedule, the app shows you the sessions to cover. Your name stays in the schedule until the administrator replaces you.",
      }),
      undoAbsence,
    ],
  },
  infoSection,
  { title: SECTION.help, topics: [absenceTooLate, noNotifications, forgotPassword] },
];
