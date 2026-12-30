import type { GuideSection, Localized, Topic } from "./types";

/** Argomenti uguali per più ruoli. */

export const SECTION: Record<"start" | "info" | "help", Localized> = {
  start: { it: "Per iniziare", en: "Getting started" },
  info: { it: "Avvisi e profilo", en: "Announcements and profile" },
  help: { it: "Se qualcosa non funziona", en: "If something doesn't work" },
};

export const installApp: Topic = {
  id: "app-sul-telefono",
  title: { it: "Mettere l'app sul telefono", en: "Put the app on your phone" },
  body: {
    it: (l) => `
**iPhone**
1. Apri l'app con Safari.
1. Tocca ${l("Condividi")}, il quadrato con la freccia. Se non lo vedi, tocca prima il pulsante accanto all'indirizzo: le tre linee a sinistra o i tre puntini a destra, a seconda dell'iPhone.
1. Scegli ${l("Aggiungi alla schermata Home")}. Se non c'è, scorri in basso o tocca **Visualizza altro**.
1. Tocca **Aggiungi**. Se vedi **Apri come app web**, lascialo acceso.

Da quel momento apri l'app dalla sua icona. La prima volta può chiederti di accedere di nuovo.

**Android**
1. Apri l'app con Chrome.
1. Tocca il menu con i tre puntini.
1. Scegli **Aggiungi a schermata Home** o **Installa app**.

**Se vedi ancora la vecchia icona con la pallina:** su iPhone togli l'app dalla schermata Home e aggiungila di nuovo, poi accedi e riattiva le notifiche dal ${l("Profilo")}. Su Android di solito si aggiorna da sola dopo qualche giorno.`,
    en: (l) => `
**iPhone**
1. Open the app in Safari.
1. Tap ${l("Condividi")}, the square with the arrow. If you can't see it, first tap the button next to the address: the three lines on the left or the three dots on the right, depending on your iPhone.
1. Choose ${l("Aggiungi alla schermata Home")}. If it isn't there, scroll down or tap **View More**.
1. Tap **Add**. If you see **Open as Web App**, leave it on.

From then on, open the app from its icon. The first time, it may ask you to log in again.

**Android**
1. Open the app in Chrome.
1. Tap the menu with three dots.
1. Choose **Add to Home screen** or **Install app**.

**If you still see the old tennis ball icon:** on iPhone, remove the app from the Home Screen and add it again, then log in and turn notifications back on from ${l("Profilo")}. On Android it usually updates by itself after a few days.`,
  },
};

/**
 * Il numero sull'icona dell'app. `extra` sono i casi in più di chi gestisce richieste e registrazioni.
 */
export function iconBadge(extra?: Localized): Topic {
  return {
    id: "numero-sull-icona",
    title: { it: "Il numero rosso sull'icona", en: "The red number on the icon" },
    body: {
      it: (l) => `
Con le notifiche attive, l'icona dell'app nella schermata Home mostra quante novità ti aspettano:
- comunicazioni ancora da leggere;
- giorni con un orario che ti riguarda, uscito o cambiato, che non hai ancora aperto.${extra ? `\n${extra.it}` : ""}

Il numero scende quando apri ${l("Comunicazioni")} o quel giorno in ${l("Orario")}, dove un pallino rosso indica i giorni ancora da vedere. Lo stesso numero è anche nel menu dell'app.

**Su iPhone non lo vedi?** Apri le Impostazioni dell'iPhone, tocca **Notifiche**, scegli l'app dell'academy e attiva **Badge**. **Su Android** di solito compare un pallino al posto del numero. Se usi più dispositivi, sugli altri il numero si aggiorna quando apri l'app o arriva una nuova notifica.`,
      en: (l) => `
With notifications on, the app icon on your Home Screen shows how many new items are waiting for you:
- announcements you have not read yet;
- days with a schedule that concerns you, new or changed, that you have not opened yet.${extra ? `\n${extra.en}` : ""}

The number goes down when you open ${l("Comunicazioni")} or that day in ${l("Orario")}, where a red dot marks the days you have not seen yet. The same number is also in the app menu.

**Can't see it on iPhone?** Open iPhone Settings, tap **Notifications**, choose the academy's app and turn on **Badges**. **On Android** you usually see a dot instead of the number. If you use more than one device, the number on the others updates when you open the app or get a new notification.`,
    },
  };
}

/** Come attivare le notifiche, seguito dai casi in cui quel ruolo le riceve. */
export function notifications(when: Localized): Topic {
  return {
    id: "notifiche",
    title: { it: "Attivare le notifiche", en: "Turn on notifications" },
    body: {
      it: (l) => `
**iPhone**
1. Aggiungi l'app alla schermata Home e aprila da quell'icona: da Safari non funziona.
1. Nella pagina ${l("Profilo")} tocca ${l("Attiva notifiche")}.
1. Quando l'iPhone chiede il permesso, tocca **Consenti**.

**Android**
1. Apri l'app con Chrome, oppure dalla sua icona se l'hai messa nella schermata Home.
1. Nella pagina ${l("Profilo")} tocca ${l("Attiva notifiche")}.
1. Quando il telefono chiede il permesso, tocca **Consenti**. Se il messaggio sparisce prima, tocca di nuovo ${l("Attiva notifiche")}.

Quando sono attive, nel ${l("Profilo")} leggi 🔔 ${l("Notifiche attive su questo dispositivo")}.

Se usi più dispositivi, attivale su ognuno.

${when.it}`,
      en: (l) => `
**iPhone**
1. Add the app to your Home Screen and open it from that icon: it does not work in Safari.
1. On the ${l("Profilo")} page, tap ${l("Attiva notifiche")}.
1. When your iPhone asks for permission, tap **Allow**.

**Android**
1. Open the app in Chrome, or from its icon if you added it to your Home screen.
1. On the ${l("Profilo")} page, tap ${l("Attiva notifiche")}.
1. When your phone asks for permission, tap **Allow**. If the message disappears first, tap ${l("Attiva notifiche")} again.

When they are on, your ${l("Profilo")} shows 🔔 ${l("Notifiche attive su questo dispositivo")}.

If you use more than one device, turn them on for each one.

${when.en}`,
    },
  };
}

export const readAnnouncements: Topic = {
  id: "comunicazioni",
  title: { it: "Leggere le comunicazioni", en: "Read announcements" },
  body: {
    it: (l) => `
Nella pagina ${l("Comunicazioni")} trovi gli avvisi dell'academy, con eventuali foto e documenti da aprire. Il numero nel menu indica quanti ne hai ancora da leggere.

Dall'app non si può rispondere: per domande contatta lo staff su WhatsApp o per telefono.`,
    en: (l) => `
The ${l("Comunicazioni")} page has the academy's announcements, with any photos and documents to open. The number in the menu shows how many you still have to read.

You can't reply in the app: if you have questions, contact the staff on WhatsApp or by phone.`,
  },
};

export const account: Topic = {
  id: "account",
  title: { it: "Cambiare password, email o lingua", en: "Change your password, email or language" },
  body: {
    it: (l) => `
Si fa tutto dalla pagina ${l("Profilo")}.

- **Password:** scrivi quella nuova due volte, almeno 8 caratteri. Se lo staff ti ha dato una password temporanea, cambiala qui.
- **Email:** scrivi quella nuova in ${l("Cambia email")} e apri il link che ricevi al nuovo indirizzo. Finché non lo confermi, accedi con l'email di prima. Il resto non cambia.
- **Lingua:** scegli italiano o inglese. Vale per l'app, il PDF dell'orario e le notifiche.`,
    en: (l) => `
You do all of this on the ${l("Profilo")} page.

- **Password:** type the new one twice, at least 8 characters. If the staff gave you a temporary password, change it here.
- **Email:** type the new one under ${l("Cambia email")} and open the link sent to the new address. Until you confirm it, keep logging in with your old email. Nothing else changes.
- **Language:** choose Italian or English. It applies to the app, the schedule PDF and notifications.`,
  },
};

export const privacyNotice: Topic = {
  id: "privacy",
  title: { it: "Leggere l'informativa privacy", en: "Read the privacy notice" },
  body: {
    it: (l) => `
In fondo alla pagina ${l("Profilo")} tocca ${l("Informativa privacy")}: spiega quali dati usa l'app, chi li vede, per quanto tempo restano e come chiedere di correggerli o cancellarli. Si può leggere anche dalla pagina di accesso, senza un account.`,
    en: (l) => `
At the bottom of the ${l("Profilo")} page, tap ${l("Informativa privacy")}: it explains what data the app uses, who sees it, how long it is kept and how to ask for it to be corrected or deleted. You can also read it from the login page, without an account.`,
  },
};

export const forgotPassword: Topic = {
  id: "password-dimenticata",
  title: { it: "Ho dimenticato la password", en: "I forgot my password" },
  body: {
    it: (l) => `
Nella pagina di accesso tocca ${l("Password dimenticata?")} e segui il link che ricevi. Guarda anche nello spam. Se l'email non arriva, chiedi allo staff una password temporanea.`,
    en: (l) => `
On the login page, tap ${l("Password dimenticata?")} and follow the link you receive. Check your spam folder too. If the email does not arrive, ask the staff for a temporary password.`,
  },
};

export const noNotifications: Topic = {
  id: "notifiche-non-arrivano",
  title: { it: "Non riesco ad attivare le notifiche", en: "I can't turn on notifications" },
  body: {
    it: (l) => `
- **Su iPhone manca il pulsante** (${l("Attiva notifiche")}): apri l'app dall'icona nella schermata Home, non da Safari.
- **Su Android l'app dice che sono bloccate:** apri l'app con Chrome, tocca i tre puntini, poi **Controlli sito**, **Autorizzazioni** e consenti le notifiche. Controlla anche che siano attive per Chrome nelle impostazioni del telefono.
- **Su iPhone l'app dice che sono bloccate:** apri le Impostazioni dell'iPhone, tocca **Notifiche**, scegli l'app dell'academy e attivale.
- **Hai cambiato telefono:** attivale di nuovo su quello nuovo.`,
    en: (l) => `
- **On iPhone the button is missing** (${l("Attiva notifiche")}): open the app from its icon on the Home Screen, not in Safari.
- **On Android the app says they are blocked:** open the app in Chrome, tap the three dots, then **Site controls**, **Permissions** and allow notifications. Also check that they are on for Chrome in your phone settings.
- **On iPhone the app says they are blocked:** open iPhone Settings, tap **Notifications**, choose the academy's app and turn them on.
- **You have a new phone:** turn them on again on the new one.`,
  },
};

/** Assenze di allenatori e preparatori. `published` è la parte che vale solo per chi è in orario. */
export function staffAbsence(published?: Localized): Topic {
  return {
    id: "assenza",
    title: { it: "Segnare un'assenza", en: "Mark an absence" },
    body: {
      it: (l) => `
**Sei considerato disponibile, salvo i giorni che segni come assenza.** Segnala appena lo sai, meglio se prima che esca l'orario.

1. Apri la pagina ${l("Assenze")}.
1. Scegli il giorno. Per più giorni di fila indica anche l'ultimo.
1. Tocca ${l("Tutto il giorno")}, ${l("Mattina")} o ${l("Pomeriggio")}.
1. Se è per un torneo spunta ${l("È per un torneo (contata a parte)")}: in quel caso puoi anche non scrivere altro.
1. Scrivi il motivo: è obbligatorio (tranne per i tornei) e, oltre a te, lo leggono solo gli amministratori e chi gestisce le assenze dello staff.
1. Tocca ${l("Segna assenza")}.

L'assenza vale subito e gli amministratori ricevono una notifica.${published ? ` ${published.it}` : ""}

Per il giorno stesso puoi segnarla fino all'inizio dell'ultima fascia della mattina o del pomeriggio. Dopo, avvisa un amministratore su WhatsApp o per telefono.`,
      en: (l) => `
**You are considered available, except on the days you mark as absent.** Mark them as soon as you know, ideally before the schedule is out.

1. Open the ${l("Assenze")} page.
1. Choose the day. For several days in a row, enter the last one too.
1. Tap ${l("Tutto il giorno")}, ${l("Mattina")} or ${l("Pomeriggio")}.
1. If it is for a tournament, tick ${l("È per un torneo (contata a parte)")}: you can then leave the rest blank.
1. Write the reason: it is required (except for tournaments) and, apart from you, only administrators and whoever manages staff absences can read it.
1. Tap ${l("Segna assenza")}.

The absence takes effect right away and administrators get a notification.${published ? ` ${published.en}` : ""}

For the same day, you can mark it until the last morning or afternoon slot starts. After that, tell an administrator on WhatsApp or by phone.`,
    },
  };
}

export const undoAbsence: Topic = {
  id: "togliere-assenza",
  title: { it: "Tornare disponibile", en: "Become available again" },
  body: {
    it: (l) => `
Nella pagina ${l("Assenze")}, sotto ${l("Prossime assenze")}, tocca ${l("Togli")}. Viene tolto l'intero periodo: se una parte ti serve ancora, segnala di nuovo.`,
    en: (l) => `
On the ${l("Assenze")} page, under ${l("Prossime assenze")}, tap ${l("Togli")}. This removes the whole period: if you still need part of it, mark that part again.`,
  },
};

export const absenceTooLate: Topic = {
  id: "assenza-in-ritardo",
  title: { it: "Non riesco più a segnare un'assenza", en: "I can no longer mark an absence" },
  body: {
    it: () => `
Il termine è passato: avvisa subito un amministratore su WhatsApp o per telefono.`,
    en: () => `
The time limit has passed: tell an administrator right away on WhatsApp or by phone.`,
  },
};

export const infoSection: GuideSection = { title: SECTION.info, topics: [readAnnouncements, account, privacyNotice] };

/** Programma settimanale, per chi lo legge soltanto. */
export const readProgram: Topic = {
  id: "leggere-programma",
  title: { it: "Leggere il programma della settimana", en: "Read the programme for the week" },
  body: {
    it: (l) => `
Nella pagina ${l("Programma di allenamento")} trovi l'obiettivo della settimana e gli allenamenti da svolgere, giorno per giorno, mattina e pomeriggio. Il giorno di oggi è evidenziato.

Se ci sono programmi per gruppi diversi, in alto tocchi il nome del gruppo che alleni; ${l("Generale")} è quello senza gruppo.

Con le frecce cambi settimana; nel fine settimana la pagina si apre già su quella dopo. In fondo leggi quando è stato aggiornato.

Il programma lo scrive l'amministratore: da qui non puoi modificarlo. Gli atleti non lo vedono.`,
    en: (l) => `
The ${l("Programma di allenamento")} page shows the goal of the week and the training to do, day by day, morning and afternoon. Today is highlighted.

If there are programmes for different groups, tap the name of the group you coach at the top; ${l("Generale")} is the one without a group.

Use the arrows to change week; at the weekend the page already opens on the following one. At the bottom you can read when it was last updated.

The administrator writes the programme: you can't edit it from here. Athletes do not see it.`,
  },
};
