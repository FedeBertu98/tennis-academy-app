import { SECTION, account, forgotPassword, iconBadge, installApp, noNotifications, notifications, privacyNotice } from "./common";
import { fitnessTopics } from "./trainer";
import type { GuideSection } from "./types";

export const adminGuide: GuideSection[] = [
  {
    title: SECTION.start,
    topics: [
      {
        id: "giornata-tipo",
        title: { it: "La giornata tipo", en: "A typical day" },
        body: {
          it: (l) => `
1. **Aspetta la scadenza.** Fino a quel momento gli atleti possono cambiare le presenze.
1. **Controlla chi c'è.** In ${l("Disponibili")} rispondi alle richieste, guarda le assenze e aggiungi chi ti ha avvisato a voce.
1. **Componi l'orario.** Crea le sessioni, assegna atleti e allenatori.
1. **Pubblica.** Atleti e allenatori inseriti e tutti i preparatori fisici ricevono la notifica, se l'hanno attivata.
1. **Se cambia qualcosa**, modifica l'orario e tocca ${l("Pubblica aggiornamento")}. Finché non lo fai, gli altri vedono la versione precedente.

Comporre l'orario è più comodo dal computer; il resto si fa bene anche dal telefono.`,
          en: (l) => `
1. **Wait for the deadline.** Until then, athletes can change their attendance.
1. **Check who is coming.** In ${l("Disponibili")}, answer requests, look at absences and add anyone who told you in person.
1. **Build the schedule.** Create the sessions, assign athletes and coaches.
1. **Publish.** The athletes and coaches in it and all fitness trainers get a notification, if they turned it on.
1. **If something changes**, edit the schedule and tap ${l("Pubblica aggiornamento")}. Until you do, everyone else sees the previous version.

Building the schedule is easier on a computer; everything else works well on a phone.`,
        },
      },
      installApp,
      notifications({
        it: `Ricevi una notifica quando arriva:
- una richiesta in ritardo o di cambio;
- un'assenza di un atleta, di un allenatore o di un preparatore;
- la registrazione di un nuovo atleta, o una da approvare.`,
        en: `You get a notification when there is:
- a late request or a change request;
- an absence of an athlete, a coach or a fitness trainer;
- a new athlete's registration, or one to approve.`,
      }),
      iconBadge({
        it: `- richieste in ritardo e di cambio a cui rispondere, e registrazioni da approvare: queste spariscono quando le hai gestite.`,
        en: `- late and change requests to answer, and registrations to approve: these go away once you have dealt with them.`,
      }),
      {
        id: "pagine-per-ruolo",
        title: { it: "Che cosa vede ogni ruolo", en: "What each role can see" },
        body: {
          it: (l) => `
- **Atleta:** ${l("Presenze")}, ${l("Orario")}, ${l("Comunicazioni")}, ${l("Profilo")}.
- **Allenatore:** ${l("Orario")} con i propri allenamenti, ${l("Programma di allenamento")}, ${l("Assenze")}, ${l("Comunicazioni")}, ${l("Profilo")}.
- **Preparatore fisico:** ${l("Preparazione")}, ${l("Orario")}, ${l("Programma di allenamento")}, ${l("Assenze")}, ${l("Comunicazioni")}, ${l("Profilo")}.
- **Amministratore:** tutto, tranne le presenze da atleta.

Ad allenatori e preparatori puoi dare anche alcune funzioni da amministratore: vedi «Dare permessi a un allenatore o preparatore».

In cima a questa pagina puoi scegliere quale guida leggere: trovi anche quelle che vedono atleti, allenatori e preparatori.`,
          en: (l) => `
- **Athlete:** ${l("Presenze")}, ${l("Orario")}, ${l("Comunicazioni")}, ${l("Profilo")}.
- **Coach:** ${l("Orario")} with their own sessions, ${l("Programma di allenamento")}, ${l("Assenze")}, ${l("Comunicazioni")}, ${l("Profilo")}.
- **Fitness trainer:** ${l("Preparazione")}, ${l("Orario")}, ${l("Programma di allenamento")}, ${l("Assenze")}, ${l("Comunicazioni")}, ${l("Profilo")}.
- **Administrator:** everything, except marking attendance as an athlete.

You can also give coaches and fitness trainers some administrator features: see “Give permissions to a coach or fitness trainer”.

At the top of this page you can choose which guide to read, including the ones athletes, coaches and fitness trainers see.`,
        },
      },
    ],
  },
  {
    title: { it: "Preparare l'app", en: "Set up the app" },
    topics: [
      {
        id: "campi",
        title: { it: "Campi e superfici", en: "Courts and surfaces" },
        body: {
          it: (l) => `
Nella pagina ${l("Campi")} aggiungi ogni campo con nome e superficie. Il numero a sinistra decide l'ordine nella griglia. Se un campo non si usa per un periodo, togli la spunta ${l("attivo")} e tocca ${l("Salva")}.

In ${l("Atleti per campo")} imposti il minimo e il massimo di atleti per sessione, campo per campo. Per usare gli stessi numeri ovunque scrivili in ${l("Tutti i campi")} e tocca ${l("Copia su tutti")}. Alla fine tocca ${l("Salva limiti")}. Una casella vuota vuol dire nessun limite. Sotto il minimo l'orario ti avvisa soltanto; sopra il massimo non si può pubblicare.

In fondo, ${l("Superfici utilizzabili")} decide quali superfici puoi scegliere per un campo nuovo:

- la spunta si salva da sola e non cambia i campi che ci sono già;
- con ${l("Aggiungi")} ne crei un'altra, con nome e colore;
- una superficie già usata non si può eliminare.

Gli atleti possono preferire solo le superfici dei campi attivi.`,
          en: (l) => `
On the ${l("Campi")} page, add each court with its name and surface. The number on the left sets the order in the grid. If a court is not in use for a while, untick ${l("attivo")} and tap ${l("Salva")}.

Under ${l("Atleti per campo")} you set the minimum and maximum number of athletes per session, court by court. To use the same numbers everywhere, enter them under ${l("Tutti i campi")} and tap ${l("Copia su tutti")}. When you are done, tap ${l("Salva limiti")}. An empty box means no limit. Below the minimum the schedule only warns you; above the maximum it can't be published.

At the bottom, ${l("Superfici utilizzabili")} sets which surfaces you can choose for a new court:

- ticks save by themselves and do not change existing courts;
- ${l("Aggiungi")} creates another one, with a name and colour;
- a surface that has already been used can't be deleted.

Athletes can only prefer the surfaces of active courts.`,
        },
      },
      {
        id: "impostazioni",
        title: { it: "Impostazioni", en: "Settings" },
        body: {
          it: (l) => `
Si fanno una volta e si ritoccano solo quando serve. Ogni riquadro ha il suo pulsante per salvare.

- ${l("Giorni di allenamento")}: le mattine e i pomeriggi in cui ci si allena ogni settimana. Nelle fasce senza spunta gli atleti non possono segnarsi.
- ${l("Scadenza per comunicare la presenza")}: l'ora e il giorno entro cui segnarsi, validi per tutti i giorni.
- ${l("Richieste in ritardo")}: se accettarle e fino a quanto tempo prima dell'allenamento. Vale anche per le richieste di cambio, non per le assenze.
- ${l("Promemoria automatico")}: una notifica agli atleti prima della scadenza, a tutti o solo a chi non si è ancora segnato.
- ${l("Fasce standard dell'orario")}: gli orari abituali, spiegati nell'argomento qui sotto.

Le sessioni che iniziano prima delle 14:00 contano come mattina, le altre come pomeriggio.`,
          en: (l) => `
You set these once and change them only when needed. Each box has its own save button.

- ${l("Giorni di allenamento")}: the mornings and afternoons with training every week. Athletes can't sign up for slots that are not ticked.
- ${l("Scadenza per comunicare la presenza")}: the time and day by which athletes must sign up, the same for every day.
- ${l("Richieste in ritardo")}: whether to accept them and how long before training. This also applies to change requests, but not to absences.
- ${l("Promemoria automatico")}: a notification to athletes before the deadline, to all of them or only to those who have not signed up yet.
- ${l("Fasce standard dell'orario")}: your usual times, explained in the topic below.

Sessions that start before 14:00 count as morning, the others as afternoon.`,
        },
      },
      {
        id: "fasce-standard",
        title: { it: "Fasce standard dell'orario", en: "Standard time slots" },
        body: {
          it: (l) => `
Sono gli orari abituali, che in ${l("Orario")} crei su tutti i campi con un tocco. Li trovi in fondo a ${l("Impostazioni")}; chi ha solo il permesso ${l("Campi e fasce standard")} li trova nella pagina ${l("Fasce standard")}.

- Scrivili come inizio-fine e separati da virgola, per esempio 09:00-11:00, 14:00-15:30.
- Con ${l("Aggiungi gruppo")} ne salvi altri, per esempio uno per l'estate, e a ognuno dai il nome che vuoi.
- Il ${l("Gruppo principale")} conta anche per i termini di richieste in ritardo e assenze.`,
          en: (l) => `
These are your usual times, which you can create on all courts with one tap in ${l("Orario")}. They are at the bottom of ${l("Impostazioni")}; people who only have the ${l("Campi e fasce standard")} permission find them on the ${l("Fasce standard")} page.

- Write them as start-end, separated by commas, for example 09:00-11:00, 14:00-15:30.
- Use ${l("Aggiungi gruppo")} to save more of them, for example one for summer, and give each the name you like.
- The ${l("Gruppo principale")} also counts for the late request and absence deadlines.`,
        },
      },
      {
        id: "eccezioni",
        title: { it: "Cambiare un solo giorno", en: "Change a single day" },
        body: {
          it: (l) => `
Apri quel giorno in ${l("Disponibili")}.

- **Festività o evento:** cambia le spunte ${l("Mattina")} e ${l("Pomeriggio")} e tocca ${l("Salva per questo giorno")}. Senza spunte il giorno è libero.
- **Spostare la scadenza:** scegli data e ora e tocca ${l("Cambia")}.
- **Tornare alla regola abituale:** tocca ${l("Ripristina regola")} o ${l("Ripristina regola generale")}.`,
          en: (l) => `
Open that day in ${l("Disponibili")}.

- **Holiday or event:** change the ${l("Mattina")} and ${l("Pomeriggio")} ticks and tap ${l("Salva per questo giorno")}. With no ticks, the day is off.
- **Move the deadline:** choose the date and time and tap ${l("Cambia")}.
- **Go back to the usual rule:** tap ${l("Ripristina regola")} or ${l("Ripristina regola generale")}.`,
        },
      },
    ],
  },
  {
    title: { it: "Disponibili, richieste e assenze", en: "Availability, requests and absences" },
    topics: [
      {
        id: "disponibili",
        title: { it: "Gestire i disponibili", en: "Manage availability" },
        body: {
          it: (l) => `
La pagina ${l("Disponibili")} si apre sul prossimo giorno di allenamento e mostra chi c'è la mattina e il pomeriggio, con superficie, orari e note. Gli atleti sono in ordine alfabetico per cognome, con gli ospiti in cima; anche in ${l("Orario")}.

- **Filtrare:** usa i pulsanti per livello e sesso.
- **Aggiungere un atleta:** sceglilo in fondo all'elenco della fascia e tocca ${l("Aggiungi")}. Funziona anche dopo la scadenza.
- **Correggere le preferenze:** tocca ✎ sotto il nome.
- **Togliere un atleta:** tocca × accanto al nome. L'app non chiede conferma.

Le giornate passate si possono solo consultare.`,
          en: (l) => `
The ${l("Disponibili")} page opens on the next training day and shows who is there in the morning and afternoon, with surface, times and notes. Athletes are in alphabetical order by last name, with guests at the top; the same goes for ${l("Orario")}.

- **Filter:** use the buttons for level and sex.
- **Add an athlete:** choose them at the bottom of the session list and tap ${l("Aggiungi")}. This also works after the deadline.
- **Correct preferences:** tap ✎ under the name.
- **Remove an athlete:** tap × next to the name. The app does not ask you to confirm.

Past days are read only.`,
        },
      },
      {
        id: "ospiti",
        title: { it: "Aggiungere un ospite per un solo allenamento", en: "Add a guest for a single session" },
        body: {
          it: (l) => `
Serve per chi viene una volta sola e non ha un account.

1. In ${l("Disponibili")} apri il giorno giusto e, sotto la mattina o il pomeriggio, tocca ＋ ${l("Ospite")}.
1. Scrivi il nome e, se vuoi, il livello, la superficie preferita, le esigenze di orario e una nota. Poi tocca ${l("Aggiungi")}.
1. In ${l("Orario")} lo trovi in cima alla lista dei giocatori: inseriscilo in una sessione come un atleta. Finché non ha ✓ è ancora da assegnare.

Il pulsante ＋ ${l("Ospite")} c'è anche in ${l("Orario")}, sotto la lista dei giocatori.

- Nell'orario, nel PDF e negli allenamenti dell'allenatore compare con la scritta ${l("ospite")}. L'allenatore vede anche il livello.
- Preferenze e nota si vedono sotto il nome, in ${l("Disponibili")} e nella lista dei giocatori, e non entrano nell'orario pubblicato. Come per gli atleti, in ${l("Orario")} un avviso ti segnala se una preferenza non è rispettata. Per cambiarle, togli l'ospite con × e aggiungilo di nuovo.
- Conta nel minimo e nel massimo di atleti del campo, ma non nelle statistiche.
- Non riceve notifiche: ora e campo comunicaglieli tu.
- Se viene mattina e pomeriggio, aggiungilo in tutte e due le fasce.
- Con × in ${l("Disponibili")} lo togli anche dalle sessioni in cui era inserito. Se l'orario è già pubblicato, tocca poi ${l("Pubblica aggiornamento")}.

Se resta più giorni conviene un account in stage, da ${l("Utenti")}.`,
          en: (l) => `
Use this for someone who comes only once and has no account.

1. In ${l("Disponibili")}, open the right day and, under the morning or afternoon, tap ＋ ${l("Ospite")}.
1. Enter the name and, if you like, the level, preferred surface, time constraints and a note. Then tap ${l("Aggiungi")}.
1. In ${l("Orario")} you find them at the top of the player list: put them in a session like an athlete. Until they have a ✓, they still need to be assigned.

The ＋ ${l("Ospite")} button is also in ${l("Orario")}, below the player list.

- In the schedule, in the PDF and in the coach's sessions they appear with the label ${l("ospite")}. The coach also sees the level.
- Preferences and note appear under the name, in ${l("Disponibili")} and in the player list, and are not part of the published schedule. As with athletes, a warning in ${l("Orario")} tells you when a preference is not met. To change them, remove the guest with × and add them again.
- They count towards the court's minimum and maximum number of athletes, but not in the statistics.
- They get no notifications: tell them the time and court yourself.
- If they come in the morning and in the afternoon, add them to both.
- × in ${l("Disponibili")} also removes them from the sessions they were in. If the schedule is already published, then tap ${l("Pubblica aggiornamento")}.

If they stay for several days, a camp account from ${l("Utenti")} is a better choice.`,
        },
      },
      {
        id: "classifiche-nc",
        title: { it: "Cosa vuol dire «NC»", en: "What “NC” means" },
        body: {
          it: (l) => `
**«NC»** può voler dire non classificato, oppure che l'atleta si è dimenticato di inserire la classifica: l'app non lo avvisa. Nel dubbio chiedi, e inseriscila tu da ${l("Utenti")}.

Il filtro NC mostra anche chi ha solo l'UTR e chi è 4.NC. Chi ha sia la FITP sia l'internazionale compare in entrambi i filtri.`,
          en: (l) => `
**“NC”** can mean unranked, or that the athlete forgot to enter their ranking: the app does not warn them. If in doubt, ask, and enter it yourself from ${l("Utenti")}.

The NC filter also shows those with only a UTR and those ranked 4.NC. Anyone with both FITP and international rankings appears under both filters.`,
        },
      },
      {
        id: "richieste",
        title: { it: "Rispondere a richieste in ritardo e di cambio", en: "Answer late and change requests" },
        body: {
          it: (l) => `
Le trovi in cima a ${l("Disponibili")} con il motivo, anche quelle dei giorni successivi.

- **Richiesta in ritardo:** con ${l("Accetta")} l'atleta entra tra i disponibili con l'etichetta ${l("in ritardo")}. Devi comunque inserirlo nell'orario. Con ${l("Rifiuta")}, dopo una conferma, non viene inserito; se ci ripensi, tocca ${l("Accetta comunque")}.
- **Richiesta di cambio:** vedi com'è la presenza ora e che cosa chiede l'atleta. Con ${l("Accetta")} cambia, con ${l("Rifiuta")}, dopo una conferma, resta com'era.

L'atleta riceve la risposta con una notifica, se l'ha attivata.`,
          en: (l) => `
You find them at the top of ${l("Disponibili")} with the reason, including those for the following days.

- **Late request:** with ${l("Accetta")} the athlete joins the availability list with the label ${l("in ritardo")}. You still have to put them in the schedule. With ${l("Rifiuta")}, after you confirm, they are not added; if you change your mind, tap ${l("Accetta comunque")}.
- **Change request:** you see the attendance as it is now and what the athlete asks for. ${l("Accetta")} changes it, ${l("Rifiuta")}, after you confirm, leaves it as it was.

The athlete gets the answer in a notification, if they turned it on.`,
        },
      },
      {
        id: "assenze-atleti",
        title: { it: "Quando un atleta comunica un'assenza", en: "When an athlete reports an absence" },
        body: {
          it: (l) => `
Vale subito, senza approvazione: l'atleta esce dai disponibili. Ricevono la notifica gli amministratori e gli allenatori dei suoi allenamenti già pubblicati.

**L'orario non cambia da solo.** Correggi le sessioni in ${l("Orario")}, dove un avviso elenca chi è assente ma ancora inserito, poi tocca ${l("Pubblica aggiornamento")}.`,
          en: (l) => `
It takes effect right away, with no approval: the athlete leaves the availability list. Administrators and the coaches of their published sessions get a notification.

**The schedule does not change by itself.** Fix the sessions in ${l("Orario")}, where a warning lists who is absent but still included, then tap ${l("Pubblica aggiornamento")}.`,
        },
      },
      {
        id: "assenze-staff",
        title: { it: "Assenze di allenatori e preparatori", en: "Absences of coaches and fitness trainers" },
        body: {
          it: (l) => `
Sono considerati disponibili, salvo quando segnano un'assenza. Il motivo lo leggono solo la persona assente, gli amministratori e chi ha il permesso ${l("Assenze di tutto lo staff")}.

- **Vedere chi manca:** la pagina ${l("Assenze")} elenca le prossime assenze di tutti.
- **Rivedere quelle passate:** sotto ${l("Assenze passate")} tocca il nome di una persona per vedere le sue, dalla più recente. Accanto c'è il totale dei giorni di assenza: contano solo i giorni di allenamento, e una mattina o un pomeriggio valgono mezza giornata. I giorni per torneo hanno un totale a parte, che comprende anche sabato e domenica.
- **Correggere quelle passate:** sotto il nome della persona tocca ${l("Modifica")} per cambiare giorni, mattina o pomeriggio, motivo o torneo, poi ${l("Salva")}. Con ${l("Togli")} la elimini. I totali si aggiornano da soli. Puoi farlo solo da amministratore, e non parte nessuna notifica.
- **Aggiungere una dimenticata:** segnala come le altre (punto qui sotto), scegliendo un giorno passato. Anche questo lo può fare solo un amministratore.
- **Segnarla al posto loro:** scegli la persona, il giorno o il periodo, scrivi il motivo e tocca ${l("Segna assenza")}. Se è per un torneo, spunta ${l("È per un torneo (contata a parte)")}.
- **Annullarla:** tocca ${l("Togli")} accanto al periodo.

Se un allenatore era in allenamenti già pubblicati, la notifica te li indica: scegli un sostituto in ${l("Orario")} e tocca ${l("Pubblica aggiornamento")}.`,
          en: (l) => `
They are considered available unless they mark an absence. Only the absent person, administrators and people with the ${l("Assenze di tutto lo staff")} permission can read the reason.

- **See who is missing:** the ${l("Assenze")} page lists everyone's upcoming absences.
- **Look back at past ones:** under ${l("Assenze passate")}, tap a person's name to see theirs, most recent first. Next to it is the total number of days absent: only training days count, and a morning or an afternoon counts as half a day. Tournament days have their own total, which includes Saturdays and Sundays.
- **Correct past ones:** under the person's name, tap ${l("Modifica")} to change the days, morning or afternoon, reason or tournament, then ${l("Salva")}. ${l("Togli")} deletes it. The totals update by themselves. Only administrators can do this, and no notification is sent.
- **Add a forgotten one:** mark it like any other (next point), choosing a past day. Only administrators can do this too.
- **Mark it for them:** choose the person, the day or period, write the reason and tap ${l("Segna assenza")}. If it is for a tournament, tick ${l("È per un torneo (contata a parte)")}.
- **Cancel it:** tap ${l("Togli")} next to the period.

If a coach was in sessions already published, the notification tells you which: choose a replacement in ${l("Orario")} and tap ${l("Pubblica aggiornamento")}.`,
        },
      },
    ],
  },
  {
    title: { it: "Orario", en: "Schedule" },
    topics: [
      {
        id: "comporre-orario",
        title: { it: "Comporre l'orario", en: "Build the schedule" },
        body: {
          it: (l) => `
1. Apri ${l("Orario")} e controlla la data in alto.
1. Crea le sessioni con uno dei tre modi qui sotto.
1. Tocca uno o più atleti nell'elenco, poi ${l("Aggiungi")} sulla sessione giusta: entrano tutti insieme. Per togliere qualcuno dalla selezione toccalo di nuovo.
1. Passa alla scheda ${l("Allenatori")}, accanto a ${l("Atleti")}, e tocca un allenatore: poi tocca **＋** con il suo nome in tutte le sessioni che segue. Resta selezionato finché non tocchi ${l("Fine")} o un altro allenatore. Ne serve almeno uno per ogni sessione.
1. Tocca ${l("Elimina sessioni vuote")} per togliere quelle senza atleti. Restano quelle con un allenatore o un titolo.

**Tre modi per creare le sessioni**

- Il pulsante con il nome di un gruppo di fasce, per esempio **＋ Estate**, crea le sue fasce su tutti i campi attivi. Dove un campo ha già una sessione in quell'orario, la fascia viene saltata. I gruppi si preparano in ${l("Impostazioni")}.
- ${l("Copia campi e orari da")} riprende un altro giorno, con o senza allenatori. Gli atleti non vengono copiati.
- ${l("Sessione / occupato")}, sotto un campo, ne crea una sola. Se il campo non è utilizzabile scegli ${l("Campo occupato")}: se vuoi, scrivi anche il motivo, che comparirà nell'orario pubblicato e nel PDF. Per aggiungerlo o cambiarlo dopo tocca ${l("Modifica")}.

**Tenere un campo per un allenatore, senza atleti**

1. Sotto il campo tocca ${l("Sessione / occupato")}, scegli ${l("Sessione")} e metti l'orario.
1. Inserisci l'allenatore.
1. Se vuoi, con ${l("Modifica")} scrivi un titolo, per esempio «Lezione privata»: si vede nell'orario pubblicato e nel PDF.

**Spostare o scambiare una sessione**

1. Tocca ${l("Sposta")} sulla sessione.
1. Tocca ${l("Sposta qui")} su un posto libero, oppure ${l("Scambia con questa")} su un'altra sessione: le due si scambiano campo e orario.

Atleti, note, titolo e allenatori seguono la loro sessione. Poi controlla gli avvisi: a un'altra ora o su un altro campo le preferenze degli atleti possono non essere rispettate. Per un orario diverso da quelli proposti usa ${l("Modifica")}.

**Spostare un atleta in un'altra sessione**

1. Tocca ⇄ accanto al suo nome.
1. Tocca ${l("Sposta qui")} sulla sessione giusta, su un altro campo o a un'altra ora.

La sua nota lo segue, gli altri atleti restano dove sono. Funziona anche con gli ospiti. Se l'orario è già pubblicato, tocca poi ${l("Pubblica aggiornamento")}.

**Altre cose utili**

- Con − e + accanto a ${l("Grandezza dei campi")} rimpicciolisci i campi per vederne di più insieme, o li ingrandisci per leggerli meglio. Tocca la percentuale per tornare alla grandezza normale. La scelta resta salvata sul dispositivo che stai usando e non cambia l'orario che vedono gli altri.
- Chi è già assegnato ha ✓. Quando è in tutte le fasce che ha prenotato, l'atleta si deseleziona da solo: per inserirlo ancora toccalo di nuovo.
- Chi ha prenotato anche l'altra fascia resta selezionato dopo l'inserimento, così puoi metterlo subito anche lì. Se invece tocchi un altro atleta, inizia una selezione nuova.
- Il pulsante dell'allenatore è giallo se a quell'ora è già in un'altra sessione e rosso se è assente. Puoi inserirlo lo stesso.
- Per inserire chi non si è segnato, cercalo in ${l("Altri atleti")}.
- Con ✎ accanto al nome aggiungi una nota breve, per esempio «h.10» o «30min».
- Con ${l("Modifica")} cambi orario e titolo di una sessione, o la elimini.`,
          en: (l) => `
1. Open ${l("Orario")} and check the date at the top.
1. Create the sessions in one of the three ways below.
1. Tap one or more athletes in the list, then ${l("Aggiungi")} on the right session: they are all added together. To take someone out of the selection, tap them again.
1. Switch to the ${l("Allenatori")} tab, next to ${l("Atleti")}, and tap a coach: then tap **＋** with their name in every session they take. They stay selected until you tap ${l("Fine")} or another coach. Each session needs at least one.
1. Tap ${l("Elimina sessioni vuote")} to remove those without athletes. Those with a coach or a title stay.

**Three ways to create sessions**

- The button with the name of a group of slots, for example **＋ Summer**, creates its slots on all active courts. If a court already has a session at that time, the slot is skipped. You set up the groups in ${l("Impostazioni")}.
- ${l("Copia campi e orari da")} reuses another day, with or without coaches. Athletes are not copied.
- ${l("Sessione / occupato")}, under a court, creates just one. If the court can't be used, choose ${l("Campo occupato")}: you can also write the reason, which will appear in the published schedule and in the PDF. To add or change it later, tap ${l("Modifica")}.

**Keep a court for a coach, without athletes**

1. Under the court tap ${l("Sessione / occupato")}, choose ${l("Sessione")} and set the time.
1. Add the coach.
1. If you like, use ${l("Modifica")} to write a title, for example “Private lesson”: it appears in the published schedule and in the PDF.

**Move or swap a session**

1. Tap ${l("Sposta")} on the session.
1. Tap ${l("Sposta qui")} on a free place, or ${l("Scambia con questa")} on another session: the two swap court and time.

Athletes, notes, title and coaches stay with their session. Then check the warnings: at another time or on another court, athletes' preferences may not be met. For a time that is not offered, use ${l("Modifica")}.

**Move an athlete to another session**

1. Tap ⇄ next to their name.
1. Tap ${l("Sposta qui")} on the right session, on another court or at another time.

Their note goes with them and the other athletes stay where they are. It works for guests too. If the schedule is already published, then tap ${l("Pubblica aggiornamento")}.

**Also useful**

- Use − and + next to ${l("Grandezza dei campi")} to make the courts smaller and see more of them at once, or larger and easier to read. Tap the percentage to go back to normal size. The choice is saved on the device you are using and does not change the schedule other people see.
- Athletes already assigned have a ✓. Once they are in every slot they signed up for, they are deselected automatically: to add them again, tap them again.
- Athletes who also signed up for the other slot stay selected after being added, so you can place them there straight away. If you tap another athlete instead, a new selection starts.
- The coach's button is yellow if they are already in another session at that time and red if they are absent. You can still add them.
- To add someone who did not sign up, search for them under ${l("Altri atleti")}.
- Use ✎ next to a name to add a short note, for example “h.10” (from 10:00) or “30min”.
- Use ${l("Modifica")} to change a session's time and title, or to delete it.`,
        },
      },
      {
        id: "proporre-orario",
        title: { it: "Far preparare una bozza dall'app", en: "Let the app prepare a draft" },
        body: {
          it: (l) => `
${l("Proponi orario")} inserisce tutti i disponibili che non sono ancora in orario, con campo, ora e allenatore. È solo una bozza: nessuno la vede e nessuno riceve notifiche finché non pubblichi. Il pulsante lo vedono solo gli amministratori.

1. In ${l("Orario")} segna prima i campi occupati e, se vuoi, inserisci a mano le sessioni a cui tieni: l'app non le cambia.
1. Tocca ${l("Proponi orario")} e controlla gli allenatori spuntati. Partono già spuntati quelli che hanno allenato nelle ultime quattro settimane e non sono assenti.
1. Tocca ${l("Prepara la bozza")}.
1. Leggi il riquadro giallo: dice chi è rimasto fuori e perché, chi non ha la classifica e quali note devi valutare tu.
1. Correggi come sempre, poi pubblica. Con ${l("Scarta la bozza")} torni a com'era prima; con ${l("Va bene, tienila")} togli solo il riquadro.

**Rispetta sempre** presenze, esigenze di orario, massimo di atleti per campo, massimo settimanale, campi occupati e assenze. Chi non ci sta resta fuori e lo leggi nel riquadro.

**Rispetta se può** la superficie preferita, il minimo per campo e le note come «Possibilmente alle 11».

**Come sceglie**

- Mette insieme atleti di livello simile, di solito in due; dalla 3.4 in giù anche in tre o quattro. Tiene conto anche di sesso ed età.
- Usa le fasce dopo le prime due del pomeriggio solo se i campi non bastano, e prima per i livelli più bassi.
- Sceglie gli allenatori in base a ${l("Età e classifiche preferite")} e ${l("Allenatori preferiti")}, e divide il lavoro tra tutti. Un allenatore può avere due campi vicini alla stessa ora.
- Se in una mezza giornata hai già creato sessioni vuote, riempie solo quelle. Altrimenti crea le fasce standard che servono. Non tocca le sessioni con un titolo, per esempio «Scuola Tennis».

La bozza è tanto migliore quanto più sono complete le classifiche. Si può scartare solo dal dispositivo con cui l'hai preparata, e solo l'ultima.`,
          en: (l) => `
${l("Proponi orario")} places everyone who is available and not in the schedule yet, with court, time and coach. It is only a draft: nobody sees it and nobody gets a notification until you publish. Only administrators see the button.

1. In ${l("Orario")}, first mark the courts that are not available and, if you like, enter the sessions you care about by hand: the app does not change them.
1. Tap ${l("Proponi orario")} and check which coaches are ticked. Those who coached in the last four weeks and are not absent are ticked already.
1. Tap ${l("Prepara la bozza")}.
1. Read the yellow box: it says who was left out and why, who has no ranking and which notes you need to consider yourself.
1. Make corrections as usual, then publish. ${l("Scarta la bozza")} takes you back to how it was before; ${l("Va bene, tienila")} only removes the box.

**It always respects** attendance, time constraints, the maximum number of athletes per court, the weekly maximum, unavailable courts and absences. Anyone who does not fit is left out and listed in the box.

**It respects when it can** the preferred surface, the minimum per court and notes such as “Possibilmente alle 11” (preferably at 11).

**How it chooses**

- It puts athletes of a similar level together, usually in twos; from 3.4 down also in threes or fours. It also considers sex and age.
- It uses afternoon slots after the first two only if there are not enough courts, and for lower levels first.
- It chooses coaches using ${l("Età e classifiche preferite")} and ${l("Allenatori preferiti")}, and shares the work among them. A coach can have two neighbouring courts at the same time.
- If you have already created empty sessions in a half-day, it fills only those. Otherwise it creates the standard slots it needs. It does not touch sessions with a title, for example “Scuola Tennis”.

The more complete the rankings, the better the draft. You can only discard it from the device you prepared it on, and only the latest one.`,
        },
      },
      {
        id: "avvisi-orario",
        title: { it: "Avvisi rossi e gialli nell'orario", en: "Red and yellow warnings in the schedule" },
        body: {
          it: () => `
**Bloccano la pubblicazione**

- Manca l'allenatore.
- Due sessioni si sovrappongono sullo stesso campo, o il campo è occupato.
- Un atleta è in due sessioni alla stessa ora.
- Una sessione ha più atleti del massimo del campo.

In alto vedi quanti sono: tocca la riga rossa per leggere quali. Sono segnati in rosso anche sulle sessioni.

**Non la bloccano**

- Un allenatore è su due campi alla stessa ora.
- Una sessione ha meno atleti del minimo del campo. In alto una riga gialla dice quante sono: toccala per leggere quali. Le sessioni ancora vuote non contano.
- Superficie, orario o disponibilità dell'atleta non sono rispettati.
- Un atleta o un allenatore inserito ha comunicato l'assenza.
- Un atleta ha più sessioni in settimana del suo massimo. In alto una riga gialla dice quanti sono: toccala per leggere chi. Il massimo si imposta nella scheda dell'atleta.`,
          en: () => `
**These block publishing**

- A coach is missing.
- Two sessions overlap on the same court, or the court is not available.
- An athlete is in two sessions at the same time.
- A session has more athletes than the court's maximum.

At the top you see how many there are: tap the red line to read which ones. They are also marked in red on the sessions.

**These do not**

- A coach is on two courts at the same time.
- A session has fewer athletes than the court's minimum. A yellow line at the top says how many: tap it to read which ones. Sessions that are still empty do not count.
- An athlete's surface, time or availability is not respected.
- An athlete or coach in the schedule has reported an absence.
- An athlete has more sessions in the week than their maximum. A yellow line at the top says how many athletes: tap it to read who. You set the maximum on the athlete's page.`,
        },
      },
      {
        id: "pubblicare",
        title: { it: "Pubblicare e condividere", en: "Publish and share" },
        body: {
          it: (l) => `
- ${l("Pubblica orario")} lo rende visibile a tutti e avvisa chi è inserito e tutti i preparatori fisici.
- ${l("Pubblica aggiornamento")} serve dopo ogni modifica. La scritta «Pubblicato, con modifiche non ancora pubblicate» ti ricorda che manca.
- ${l("Ritira")} nasconde l'orario ad atleti e allenatori. La bozza resta.
- ${l("Vedi / stampa")} apre l'orario pubblicato. Da lì **📄 Anteprima PDF** lo mostra come pagina da stampare; con il pulsante in alto a destra lo scarichi o, dal telefono, lo condividi, per esempio su WhatsApp.`,
          en: (l) => `
- ${l("Pubblica orario")} makes it visible to everyone and notifies those included and all fitness trainers.
- ${l("Pubblica aggiornamento")} is needed after every change. The text “Published, with changes not yet published” reminds you.
- ${l("Ritira")} hides the schedule from athletes and coaches. The draft stays.
- ${l("Vedi / stampa")} opens the published schedule. From there, **📄 PDF preview** shows it as a printable page; the button at the top right downloads it or, on a phone, shares it, for example on WhatsApp.`,
        },
      },
      {
        id: "annullare-pioggia",
        title: { it: "Annullare gli allenamenti per pioggia", en: "Cancel sessions for rain" },
        body: {
          it: (l) => `
1. Apri quel giorno in ${l("Orario")} e tocca ${l("Annulla per pioggia")}. L'orario deve essere già pubblicato.
1. Scegli ${l("Tutto il giorno")}, ${l("Mattina")} o ${l("Pomeriggio")}, ed eventualmente una sola superficie. Oppure tocca i singoli allenamenti. Quelli già finiti non vengono scelti da soli.
1. Se vuoi scrivi un messaggio, per esempio quando si recupera, e conferma.

Gli allenamenti restano nell'orario e nel PDF con la scritta ${l("Annullato")}, e non contano tra quelli in orario nelle statistiche. Ricevono la notifica gli atleti e gli allenatori coinvolti e tutti i preparatori. **Alla fine l'app ti elenca chi non l'ha ricevuta**, ospiti compresi: avvisali tu.

- **Smette di piovere:** ${l("Ripristina e avvisa")} su un allenamento, o ${l("Ripristina tutti e avvisa")} in alto, manda una nuova notifica.
- **Vuoi spostare qualcuno su un altro campo:** atleti e allenatori degli allenamenti annullati tornano liberi. Inseriscili in un'altra sessione e tocca ${l("Pubblica aggiornamento")}.
- Le altre modifiche in bozza non vengono pubblicate insieme all'annullamento.`,
          en: (l) => `
1. Open that day in ${l("Orario")} and tap ${l("Annulla per pioggia")}. The schedule must already be published.
1. Choose ${l("Tutto il giorno")}, ${l("Mattina")} or ${l("Pomeriggio")}, and a single surface if you want. Or tap single sessions. Those already over are not selected automatically.
1. If you like, write a message, for example when you will make up for it, and confirm.

The sessions stay in the schedule and in the PDF marked ${l("Annullato")}, and do not count as scheduled in the statistics. The athletes and coaches involved and all fitness trainers get a notification. **At the end the app lists who did not receive it**, guests included: tell them yourself.

- **It stops raining:** ${l("Ripristina e avvisa")} on a session, or ${l("Ripristina tutti e avvisa")} at the top, sends a new notification.
- **You want to move someone to another court:** athletes and coaches of cancelled sessions become free again. Add them to another session and tap ${l("Pubblica aggiornamento")}.
- Other draft changes are not published along with the cancellation.`,
        },
      },
      {
        id: "allenare-da-admin",
        title: { it: "Vedere i tuoi allenamenti, se alleni anche tu", en: "See your own sessions, if you coach too" },
        body: {
          it: (l) => `
Quando ti assegni come allenatore a una sessione, nel menu compare ${l("I miei allenamenti")}, dal computer ${l("Allenamenti")}. Si apre sul prossimo giorno pubblicato e mostra per ogni tua sessione ora, campo, giocatori ed eventuali altri allenatori, in ordine di ora. Sotto c'è l'orario completo.

Vedi solo gli orari pubblicati: dopo una modifica tocca ${l("Pubblica aggiornamento")}. Quando pubblichi ricevi anche tu la notifica, se l'hai attivata.

Se non puoi esserci, segna la tua assenza in ${l("Assenze")} e scegli un sostituto in ${l("Orario")}.`,
          en: (l) => `
When you assign yourself as a coach to a session, ${l("I miei allenamenti")} (${l("Allenamenti")} on a computer) appears in the menu. It opens on the next published day and shows the time, court, players and any other coaches for each of your sessions, in time order. The full schedule is below.

You only see published schedules: after a change, tap ${l("Pubblica aggiornamento")}. When you publish, you get the notification too, if you turned it on.

If you can't be there, mark your absence in ${l("Assenze")} and choose a replacement in ${l("Orario")}.`,
        },
      },
      {
        id: "eliminare-orario",
        title: { it: "Eliminare l'orario di un giorno passato", en: "Delete the schedule of a past day" },
        body: {
          it: (l) => `
Apri quel giorno in ${l("Orario")} e tocca ${l("Elimina orario")}. Sparisce per tutti **in modo definitivo** e i suoi allenamenti escono dalle statistiche. Le presenze segnate dagli atleti restano.`,
          en: (l) => `
Open that day in ${l("Orario")} and tap ${l("Elimina orario")}. It disappears for everyone **permanently** and its sessions drop out of the statistics. The attendance marked by athletes stays.`,
        },
      },
    ],
  },
  {
    title: { it: "Comunicazioni", en: "Announcements" },
    topics: [
      {
        id: "inviare-comunicazione",
        title: { it: "Inviare una comunicazione", en: "Send an announcement" },
        body: {
          it: (l) => `
1. In ${l("Comunicazioni")} tocca ${l("Nuova comunicazione")}.
1. Scegli i destinatari: tutti, solo atleti, solo allenatori, solo preparatori o persone scelte. Gli altri non vedono né l'avviso né gli allegati.
1. Scrivi titolo e messaggio. Puoi allegare fino a 10 file da 20 MB l'uno.
1. Lascia la spunta ${l("Invia una notifica ai destinatari")} se vuoi avvisarli, poi tocca ${l("Pubblica")}.

Puoi modificarla o eliminarla in seguito. Quando la modifichi, la notifica parte solo se rimetti la spunta. L'app non mostra chi ha letto e non permette di rispondere.`,
          en: (l) => `
1. In ${l("Comunicazioni")}, tap ${l("Nuova comunicazione")}.
1. Choose the recipients: everyone, athletes only, coaches only, fitness trainers only or selected people. Nobody else sees the announcement or its attachments.
1. Write a title and message. You can attach up to 10 files of 20 MB each.
1. Leave ${l("Invia una notifica ai destinatari")} ticked if you want to notify them, then tap ${l("Pubblica")}.

You can edit or delete it later. When you edit it, a notification is sent only if you tick the box again. The app does not show who has read it and does not allow replies.`,
        },
      },
    ],
  },
  {
    title: { it: "Utenti", en: "Users" },
    topics: [
      {
        id: "approvare-staff",
        title: { it: "Approvare allenatori e preparatori", en: "Approve coaches and fitness trainers" },
        body: {
          it: (l) => `
Chi si registra sceglie Atleta, Allenatore o Preparatore fisico. Gli atleti entrano subito, e la notifica apre la loro scheda; gli altri aspettano la tua approvazione e intanto non vedono orari e comunicazioni. Trovi le richieste in cima a ${l("Utenti")}.

- ${l("Approva")}: la persona entra con il ruolo che ha chiesto.
- ${l("Rifiuta")}: dopo una conferma l'account viene eliminato. La persona può registrarsi di nuovo.
- **Ha scelto il ruolo sbagliato:** tocca il suo nome, cambia il ruolo e tocca ${l("Approva con questo ruolo")}.

La notifica ti arriva quando la persona conferma l'email: solo da quel momento puoi approvare. Conviene poi avvisarla: riceve una notifica solo se l'ha attivata.`,
          en: (l) => `
People who sign up choose Athlete, Coach or Fitness trainer. Athletes get in right away, and the notification opens their page; the others wait for your approval and meanwhile can't see schedules or announcements. Requests are at the top of ${l("Utenti")}.

- ${l("Approva")}: the person gets in with the role they asked for.
- ${l("Rifiuta")}: after you confirm, the account is deleted. The person can sign up again.
- **They chose the wrong role:** tap their name, change the role and tap ${l("Approva con questo ruolo")}.

You get the notification when the person confirms their email: only then can you approve. It is a good idea to tell them: they get a notification only if they turned it on.`,
        },
      },
      {
        id: "nuovo-utente",
        title: { it: "Creare un account", en: "Create an account" },
        body: {
          it: (l) => `
Atleti, allenatori e preparatori possono registrarsi da soli. Se preferisci farlo tu:

1. In ${l("Utenti")} tocca ${l("Nuovo utente")}, compila i dati e scegli il ruolo.
1. Tocca ${l("Crea account")} e comunica alla persona email e password temporanea.

L'account è subito attivo.`,
          en: (l) => `
Athletes, coaches and fitness trainers can sign up by themselves. If you prefer to do it:

1. In ${l("Utenti")}, tap ${l("Nuovo utente")}, fill in the details and choose the role.
1. Tap ${l("Crea account")} and give the person their email and temporary password.

The account is active right away.`,
        },
      },
      {
        id: "stage",
        title: { it: "Accogliere chi viene per uno stage", en: "Welcome someone coming for a camp" },
        body: {
          it: (l) => `
1. In ${l("Utenti")} tocca ${l("Nuovo utente")}, compila i dati e come ruolo scegli ${l("Atleta in stage")}.
1. Inserisci ${l("Arrivo")} e ${l("Partenza")}, scegli se si allena mattina e pomeriggio o solo una delle due, poi tocca ${l("Crea account")}.
1. Manda alla persona email e password temporanea. Può entrare già prima di arrivare.

- **Presenze:** nei giorni di allenamento tra le due date è già tra i disponibili, nelle fasce scelte. Se cambi i giorni di allenamento, le sue presenze si adeguano.
- **Che cosa può fare:** usa l'app come un atleta. Può togliere una presenza, comunicare un'assenza e indicare le preferenze, ma non segnarsi in altri giorni o fasce. Se serve, la aggiungi tu da ${l("Disponibili")}.
- **Fine dello stage:** l'accesso si chiude da solo una settimana dopo la partenza. Dati e storico restano.

Nell'elenco ${l("Utenti")} li trovi sotto ${l("Stage")}. Dalla scheda puoi:

- cambiare date e fasce con ${l("Salva stage")}: si aggiornano anche le presenze. Se la persona torna, basta inserire quelle nuove e l'account si riapre;
- toccare ${l("Converti in atleta")} se resta in academy: l'accesso non scade più. Avvisala che da quel momento le presenze le segna da sola.

Per un atleta che ha già un account usa ${l("Metti in stage")}, nella sua scheda.`,
          en: (l) => `
1. In ${l("Utenti")}, tap ${l("Nuovo utente")}, fill in the details and choose ${l("Atleta in stage")} as the role.
1. Enter ${l("Arrivo")} and ${l("Partenza")}, choose whether they train morning and afternoon or just one of them, then tap ${l("Crea account")}.
1. Send the person their email and temporary password. They can log in even before they arrive.

- **Attendance:** on training days between the two dates they are already on the availability list, in the sessions you chose. If you change the training days, their attendance follows.
- **What they can do:** they use the app like an athlete. They can remove an attendance, report an absence and state preferences, but not sign up on other days or sessions. If needed, you add them from ${l("Disponibili")}.
- **End of the camp:** access closes by itself one week after departure. Data and history stay.

In the ${l("Utenti")} list you find them under ${l("Stage")}. From their page you can:

- change dates and sessions with ${l("Salva stage")}: attendance is updated too. If the person comes back, just enter the new dates and the account reopens;
- tap ${l("Converti in atleta")} if they stay at the academy: access no longer expires. Tell them that from then on they mark their own attendance.

For an athlete who already has an account, use ${l("Metti in stage")} on their page.`,
        },
      },
      {
        id: "scheda-utente",
        title: { it: "Trovare e modificare un utente", en: "Find and edit a user" },
        body: {
          it: (l) => `
In ${l("Utenti")} scrivi il nome in ${l("Cerca per nome")}, oppure scegli il ruolo e scorri l'elenco. 🔔 indica chi ha le notifiche attive, 🔕 chi non le ha. Tocca un nome per aprire la scheda. Da lì puoi:

- correggere dati e classifiche;
- cambiare il ruolo con ${l("Salva ruolo")}. Un amministratore può fare tutto quello che fai tu: se a un allenatore o preparatore serve solo qualche funzione, dagli invece dei permessi;
- impostare una password temporanea;
- cambiare l'email con cui accede: vale subito, senza conferma.`,
          en: (l) => `
In ${l("Utenti")}, type the name in ${l("Cerca per nome")}, or choose a role and browse the list. 🔔 marks people with notifications on, 🔕 those without. Tap a name to open their page. There you can:

- correct details and rankings;
- change the role with ${l("Salva ruolo")}. An administrator can do everything you can: if a coach or fitness trainer only needs a few features, give them permissions instead;
- set a temporary password;
- change the email they log in with: it takes effect right away, with no confirmation.`,
        },
      },
      {
        id: "contratti",
        title: { it: "Inserire il contratto di un atleta", en: "Enter an athlete's contract" },
        body: {
          it: (l) => `
1. In ${l("Utenti")} tocca il nome dell'atleta.
1. In ${l("Contratto di allenamento")} scegli inizio e fine.
1. Tocca ${l("Salva contratto")}.

- **Prima della fine:** nell'ultimo mese l'atleta vede un avviso in tutte le pagine. Riceve anche una notifica 30 giorni prima e una 7 giorni prima, se le ha attivate.
- **Dopo la fine:** vede un avviso fisso, che non può chiudere. **Non viene bloccato nulla**: continua a segnare le presenze e a vedere l'orario.
- **Rinnovo:** inserisci le nuove date e salva. L'avviso sparisce.

Nell'elenco ${l("Utenti")} vedi chi ha il contratto in scadenza o scaduto. Le date le vedono solo gli amministratori e l'atleta, nel suo ${l("Profilo")}: allenatori e preparatori no. Se non inserisci un contratto, l'atleta non riceve avvisi.`,
          en: (l) => `
1. In ${l("Utenti")}, tap the athlete's name.
1. Under ${l("Contratto di allenamento")}, choose the start and the end.
1. Tap ${l("Salva contratto")}.

- **Before it ends:** during the last month the athlete sees a notice on every page. They also get a notification 30 days before and one 7 days before, if they turned them on.
- **After it ends:** they see a permanent notice, which they can't close. **Nothing is blocked**: they keep marking attendance and seeing the schedule.
- **Renewal:** enter the new dates and save. The notice goes away.

The ${l("Utenti")} list shows whose contract is about to expire or has expired. Only administrators and the athlete, on their ${l("Profilo")} page, can see the dates: coaches and fitness trainers can't. If you don't enter a contract, the athlete gets no notices.`,
        },
      },
      {
        id: "massimo-settimanale",
        title: { it: "Impostare il massimo di sessioni settimanali di un atleta", en: "Set an athlete's maximum weekly sessions" },
        body: {
          it: (l) => `
1. In ${l("Utenti")} tocca il nome dell'atleta.
1. In ${l("Massimo di sessioni settimanali")} scrivi il numero. Per toglierlo svuota la casella.
1. Tocca ${l("Salva massimo")}.

La settimana va da lunedì a domenica. Quando un atleta supera il massimo vedi un avviso, ma **non si blocca nulla**:

- **In ${l("Orario")}:** accanto a chi ha un massimo leggi a quante sessioni è, per esempio «3 su 4 in settimana». Contano quelle in cui è inserito, anche se l'orario non è ancora pubblicato. Non contano gli allenamenti annullati e quelli da cui è assente.
- **In ${l("Disponibili")}:** un avviso sotto il nome segnala chi si è prenotato per più mattine e pomeriggi del suo massimo.

Mattina e pomeriggio dello stesso giorno contano come due sessioni. La preparazione fisica non conta.

Il numero lo impostano solo gli amministratori. Gli avvisi li vede anche chi ha il permesso ${l("Disponibili e orario")}; l'atleta no.`,
          en: (l) => `
1. In ${l("Utenti")}, tap the athlete's name.
1. Under ${l("Massimo di sessioni settimanali")}, enter the number. To remove it, empty the box.
1. Tap ${l("Salva massimo")}.

The week runs from Monday to Sunday. When an athlete goes over the maximum you see a warning, but **nothing is blocked**:

- **In ${l("Orario")}:** next to anyone with a maximum you read how many sessions they have, for example “3 of 4 this week”. It counts the ones they are in, even if the schedule is not published yet. Cancelled sessions and those they are absent from do not count.
- **In ${l("Disponibili")}:** a warning under the name marks anyone who booked more mornings and afternoons than their maximum.

Morning and afternoon on the same day count as two sessions. Fitness training does not count.

Only administrators set the number. People with the ${l("Disponibili e orario")} permission see the warnings too; the athlete does not.`,
        },
      },
      {
        id: "allenatori-preferiti",
        title: { it: "Scegliere gli allenatori preferiti di un atleta", en: "Choose an athlete's preferred coaches" },
        body: {
          it: (l) => `
1. In ${l("Utenti")} tocca il nome dell'atleta.
1. In ${l("Allenatori preferiti")} spunta uno o più allenatori.
1. Tocca ${l("Salva preferiti")}.

Li vedono solo gli amministratori: né l'atleta né gli allenatori, nemmeno chi ha dei permessi.

L'app ne tiene conto quando usi ${l("Proponi orario")}. Non compaiono in ${l("Orario")}.`,
          en: (l) => `
1. In ${l("Utenti")}, tap the athlete's name.
1. Under ${l("Allenatori preferiti")}, tick one or more coaches.
1. Tap ${l("Salva preferiti")}.

Only administrators see them: neither the athlete nor the coaches do, not even those with permissions.

The app takes them into account when you use ${l("Proponi orario")}. They do not appear in ${l("Orario")}.`,
        },
      },
      {
        id: "eta-classifiche-allenatore",
        title: { it: "Scegliere età e classifiche preferite di un allenatore", en: "Choose a coach's preferred ages and rankings" },
        body: {
          it: (l) => `
1. In ${l("Utenti")} tocca il nome dell'allenatore.
1. In ${l("Età e classifiche preferite")} spunta una o più ${l("Categorie di età")} e una o più ${l("Categorie di classifica")}.
1. Tocca ${l("Salva età e classifiche")}.

Se non spunti niente, vuol dire che non hai preferenze. La scelta c'è anche nella scheda degli amministratori, perché possono allenare.

La vedono solo gli amministratori: né l'allenatore né gli atleti, nemmeno chi ha dei permessi.

L'app ne tiene conto quando usi ${l("Proponi orario")}. Non compare in ${l("Orario")}.`,
          en: (l) => `
1. In ${l("Utenti")}, tap the coach's name.
1. Under ${l("Età e classifiche preferite")}, tick one or more ${l("Categorie di età")} and one or more ${l("Categorie di classifica")}.
1. Tap ${l("Salva età e classifiche")}.

If you tick nothing, it means you have no preference. Administrators have this choice on their page too, because they can coach.

Only administrators see it: neither the coach nor the athletes do, not even those with permissions.

The app takes it into account when you use ${l("Proponi orario")}. It does not appear in ${l("Orario")}.`,
        },
      },
      {
        id: "permessi",
        title: { it: "Dare permessi a un allenatore o preparatore", en: "Give permissions to a coach or fitness trainer" },
        body: {
          it: (l) => `
Così una persona dello staff può aiutarti senza diventare amministratore. Le sue pagine di sempre restano.

1. In ${l("Utenti")} tocca il nome della persona.
1. In ${l("Permessi")} spunta le funzioni che vuoi darle.
1. Tocca ${l("Salva permessi")}. Vale da subito: se ha già l'app aperta, deve ricaricarla per vedere le nuove voci nel menu.

- ${l("Disponibili e orario")}: gestisce i disponibili, risponde alle richieste, compone e pubblica l'orario, annulla per pioggia. Riceve le notifiche di richieste e assenze degli atleti, e le richieste in attesa contano nel numero sull'icona. Non può modificare i giorni passati.
- ${l("Inviare comunicazioni")}: scrive avvisi, e può modificare o eliminare solo i propri. Tu vedi chi li ha inviati.
- ${l("Assenze di tutto lo staff")}: vede le assenze di tutti con il motivo, le segna e le toglie. Riceve le notifiche. Non può aggiungere o modificare quelle passate.
- ${l("Statistiche")}: consulta le presenze di tutti gli atleti, nel tennis e nella preparazione fisica, con le note dei preparatori.
- ${l("Campi e fasce standard")}: modifica campi, superfici, atleti per campo e fasce standard.

Utenti, ruoli, permessi, impostazioni generali e programma di allenamento restano solo agli amministratori. Nemmeno chi ha tutti i permessi vede email, telefono e data di nascita degli altri.

Per toglierli, togli la spunta e salva. In ${l("Utenti")} chi ne ha è segnato con ${l("con permessi")}. Se cambi il ruolo in atleta o amministratore, i permessi si azzerano.`,
          en: (l) => `
This lets a member of staff help you without becoming an administrator. They keep their usual pages.

1. In ${l("Utenti")}, tap the person's name.
1. Under ${l("Permessi")}, tick the features you want to give them.
1. Tap ${l("Salva permessi")}. It takes effect right away: if they already have the app open, they need to reload it to see the new menu items.

- ${l("Disponibili e orario")}: manages availability, answers requests, builds and publishes the schedule, cancels for rain. They get notifications of athletes' requests and absences, and waiting requests count in the number on the icon. They can't change past days.
- ${l("Inviare comunicazioni")}: writes announcements, and can edit or delete only their own. You can see who sent them.
- ${l("Assenze di tutto lo staff")}: sees everyone's absences with the reason, marks and removes them. They get the notifications. They can't add or edit past ones.
- ${l("Statistiche")}: views the attendance of all athletes, in tennis and fitness training, with the fitness trainers' notes.
- ${l("Campi e fasce standard")}: edits courts, surfaces, athletes per court and standard time slots.

Users, roles, permissions, general settings and the training programme stay with administrators only. Not even someone with every permission can see other people's email, phone number or date of birth.

To take them away, untick and save. In ${l("Utenti")}, people who have any are marked ${l("con permessi")}. If you change the role to athlete or administrator, permissions are cleared.`,
        },
      },
      {
        id: "disattivare",
        title: { it: "Disattivare o eliminare un account", en: "Deactivate or delete an account" },
        body: {
          it: (l) => `
Si fa dalla scheda della persona, in ${l("Utenti")}.

- ${l("Disattiva account")}: per chi smette o si ferma. Non può accedere, ma dati e storico restano e puoi riattivarlo.
- ${l("Elimina account")}: cancella anche le presenze e **non si può annullare**.

Nel dubbio, disattiva.`,
          en: (l) => `
You do this from the person's page, in ${l("Utenti")}.

- ${l("Disattiva account")}: for people who stop or take a break. They can't log in, but their data and history stay and you can reactivate them.
- ${l("Elimina account")}: also deletes their attendance and **can't be undone**.

If in doubt, deactivate.`,
        },
      },
      {
        id: "giocatore-prova",
        title: { it: "Trasformare un giocatore di prova in un account vero", en: "Turn a test player into a real account" },
        body: {
          it: (l) => `
1. Apri la sua scheda in ${l("Utenti")} e in ${l("Cambia email")} inserisci il suo indirizzo reale.
1. Digli di toccare ${l("Password dimenticata?")} nella pagina di accesso, **senza registrarsi di nuovo**.

Così sceglie la password e poi completa il profilo.`,
          en: (l) => `
1. Open their page in ${l("Utenti")} and enter their real address under ${l("Cambia email")}.
1. Tell them to tap ${l("Password dimenticata?")} on the login page, **without signing up again**.

They choose a password and then complete their profile.`,
        },
      },
    ],
  },
  {
    title: { it: "Programma di allenamento", en: "Training programme" },
    topics: [
      {
        id: "programma-allenamento",
        title: { it: "Scrivere il programma della settimana", en: "Write the programme for the week" },
        body: {
          it: (l) => `
La pagina ${l("Programma di allenamento")}, nel menu dal computer ${l("Programma")}, dice agli allenatori che cosa fare in campo, giorno per giorno. Solo gli amministratori possono scriverlo; allenatori e preparatori lo leggono, gli atleti non lo vedono.

1. Scegli la settimana con le frecce. Nel fine settimana la pagina si apre già su quella dopo.
1. Tocca ${l("Scrivi il programma")}, o ${l("Modifica programma")} se c'è già.
1. Compila ${l("Obiettivo della settimana")} e gli allenamenti di mattina e pomeriggio. Puoi lasciare caselle vuote: lo staff non le vede.
1. Tocca ${l("Salva programma")}. Lo staff lo vede subito.

- **Programmi per gruppi diversi:** tocca ＋ ${l("Nuovo gruppo")} e dagli il nome che vuoi, per esempio «Under 14» o «Agonisti». Ogni gruppo ha i suoi programmi: tocca il nome per leggerli o scriverli; ✓ indica chi ne ha già uno in quella settimana. ${l("Generale")} è il programma senza gruppo. Lo staff vede solo i gruppi con un programma.
- **Cambiare un gruppo:** toccalo, poi ${l("Rinomina gruppo")} o ${l("Elimina gruppo")}. Eliminandolo spariscono anche tutti i suoi programmi.
- **Stesso programma per più settimane:** prima di salvare scrivi il numero in ${l("Per quante settimane vale")}: puoi metterne quante vuoi. Se una di quelle settimane ha già un programma, l'app chiede se sostituirlo. Dopo, ogni settimana si modifica da sola: per cambiarle tutte scrivi di nuovo il numero di settimane.
- **Ripartire da un programma già fatto:** il pulsante **Copia dalla settimana del…** riprende l'ultimo dello stesso gruppo prima di quella settimana; **Copia da…** riprende quello di un altro gruppo nella stessa settimana. Poi lo correggi e lo salvi.
- **Avvisare lo staff:** lascia la spunta su ${l("Invia una notifica ad allenatori e preparatori")}. È già attiva per un programma nuovo, non quando ne modifichi uno.
- **Togliere un programma:** svuota tutte le caselle e salva.

Trovi solo i giorni e le fasce di allenamento di quella settimana, scelti in ${l("Impostazioni")} o in ${l("Disponibili")} per un singolo giorno.`,
          en: (l) => `
The ${l("Programma di allenamento")} page (${l("Programma")} in the menu on a computer) tells coaches what to do on court, day by day. Only administrators can write it; coaches and fitness trainers read it, athletes do not see it.

1. Choose the week with the arrows. At the weekend the page already opens on the following one.
1. Tap ${l("Scrivi il programma")}, or ${l("Modifica programma")} if there is one already.
1. Fill in ${l("Obiettivo della settimana")} and the morning and afternoon training. You can leave boxes empty: the staff does not see them.
1. Tap ${l("Salva programma")}. The staff sees it right away.

- **Programmes for different groups:** tap ＋ ${l("Nuovo gruppo")} and give it any name you like, for example “Under 14” or “Competitive”. Each group has its own programmes: tap the name to read or write them; ✓ marks those that already have one that week. ${l("Generale")} is the programme without a group. The staff only sees groups that have a programme.
- **Change a group:** tap it, then ${l("Rinomina gruppo")} or ${l("Elimina gruppo")}. Deleting it also removes all its programmes.
- **Same programme for several weeks:** before saving, enter the number under ${l("Per quante settimane vale")}: as many as you like. If one of those weeks already has a programme, the app asks whether to replace it. Afterwards each week is edited on its own: to change them all, enter the number of weeks again.
- **Start from an earlier programme:** the **Copy from the week of…** button reuses the same group's last one before that week; **Copy from…** reuses another group's programme for the same week. Then edit and save it.
- **Notify the staff:** leave ${l("Invia una notifica ad allenatori e preparatori")} ticked. It is already on for a new programme, but not when you edit one.
- **Remove a programme:** empty all the boxes and save.

You only find that week's training days and sessions, set in ${l("Impostazioni")} or, for a single day, in ${l("Disponibili")}.`,
        },
      },
    ],
  },
  { title: { it: "Preparazione fisica", en: "Fitness training" }, topics: fitnessTopics.filter((topic) => topic.id !== "riepilogo-mese") }, // l'admin usa Statistiche
  {
    title: { it: "Statistiche", en: "Statistics" },
    topics: [
      {
        id: "statistiche",
        title: { it: "Leggere le statistiche", en: "Read the statistics" },
        body: {
          it: (l) => `
In ${l("Statistiche")} scegli un periodo e vedi atleti al giorno, frequenza media e andamento. Tocca un atleta per il suo dettaglio.

**I numeri dicono chi si è segnato, non chi è venuto.**

- ${l("Presenza")}: l'atleta era tra i disponibili.
- ${l("In orario")}: era inserito in un orario pubblicato. Gli allenamenti annullati per pioggia non contano.

Per chi è in stage la frequenza conta solo i giorni dello stage.

Chi comunica l'assenza dall'app non viene contato; chi non viene senza avvisare risulta presente. Per numeri più precisi, togli dai disponibili chi ti avvisa a voce, prima della fine della giornata.`,
          en: (l) => `
In ${l("Statistiche")}, choose a period to see athletes per day, average attendance rate and trend. Tap an athlete for their details.

**The numbers show who signed up, not who came.**

- ${l("Presenza")}: the athlete was on the availability list.
- ${l("In orario")}: they were in a published schedule. Sessions cancelled for rain do not count.

For camp athletes, the attendance rate counts only the days of the camp.

Anyone who reports an absence in the app is not counted; anyone who does not come without saying so counts as present. For more accurate numbers, remove those who tell you in person from the availability list before the end of the day.`,
        },
      },
      {
        id: "statistiche-compagni",
        title: { it: "Vedere con chi si allena un atleta", en: "See who an athlete trains with" },
        body: {
          it: (l) => `
In ${l("Statistiche")} tocca un atleta.

- ${l("Con chi si è allenato")}: i compagni di campo nel periodo scelto, con quante volte e quando l'ultima.
- ${l("Livello simile, mai insieme")}: gli atleti con cui non è mai stato in campo, qualunque periodo tu scelga. Ti serve per variare le coppie.

Contano gli orari pubblicati fino a oggi, senza allenamenti annullati, assenti e ospiti. **Se in campo sono in quattro risultano tutti compagni tra loro:** l'app non sa chi ha palleggiato con chi.

Il livello è simile entro due classifiche FITP, per esempio 3.2 con 2.8 e 3.4. Se la FITP manca a uno dei due conta l'UTR, entro un punto, poi la classifica internazionale. Chi non ha classifiche si confronta con chi non ne ha. Sono sempre atleti dello stesso sesso.`,
          en: (l) => `
In ${l("Statistiche")}, tap an athlete.

- ${l("Con chi si è allenato")}: who was on court with them in the chosen period, how many times and when they last were.
- ${l("Livello simile, mai insieme")}: athletes who have never been on court with them, whichever period you choose. Use it to vary the pairs.

Published schedules up to today count, without cancelled sessions, absent athletes and guests. **If four are on court, they all count as having trained together:** the app does not know who hit with whom.

A level is similar within two FITP rankings, for example 3.2 with 2.8 and 3.4. If either has no FITP ranking, UTR counts, within one point, then the international ranking. Athletes with no ranking are compared with others who have none. They are always athletes of the same sex.`,
        },
      },
      {
        id: "statistiche-preparazione",
        title: { it: "Confrontare tennis e preparazione", en: "Compare tennis and fitness training" },
        body: {
          it: (l) => `
In ${l("Statistiche")} la preparazione fisica è accanto al tennis, per lo stesso periodo: in oro il tennis, in nero la preparazione. Trovi le presenze, i tipi di allenamento e le sessioni negative.

- Nell'elenco degli atleti vedi per ognuno la frequenza nel tennis e le presenze in preparazione. Con ${l("Meno preparazione")} trovi per primi quelli che vengono meno, compreso chi non è mai venuto.
- Tocca un atleta per i suoi numeri e, giorno per giorno, che cosa ha svolto in campo e in preparazione, con le note.

**I due numeri non si sommano.** Il tennis conta chi ha dato la disponibilità, la preparazione chi è venuto davvero. Mattina e pomeriggio dello stesso giorno contano come due presenze in preparazione. Le sessioni negative non contano e sono indicate a parte.

La pagina ${l("Statistiche")} la vedono gli amministratori e chi nello staff ha il permesso ${l("Statistiche")}. Gli altri preparatori hanno solo il ${l("Riepilogo del mese")}, senza i dati del tennis.`,
          en: (l) => `
In ${l("Statistiche")}, fitness training is next to tennis for the same period: tennis in gold, fitness training in black. You find attendances, types of training and poor sessions.

- In the list of athletes you see each one's tennis attendance rate and fitness attendances. ${l("Meno preparazione")} puts those who come least first, including those who never came.
- Tap an athlete for their numbers and, day by day, what they did on court and in fitness training, with the notes.

**The two numbers are not added together.** Tennis counts who signed up, fitness training counts who actually came. Morning and afternoon on the same day count as two fitness attendances. Poor sessions do not count and are shown separately.

The ${l("Statistiche")} page is for administrators and for staff with the ${l("Statistiche")} permission. Other fitness trainers only have the ${l("Riepilogo del mese")}, without the tennis data.`,
        },
      },
    ],
  },
  { title: { it: "Profilo", en: "Profile" }, topics: [account, privacyNotice] },
  {
    title: SECTION.help,
    topics: [
      {
        id: "non-riesco-a-pubblicare",
        title: { it: "Non riesco a pubblicare l'orario", en: "I can't publish the schedule" },
        body: {
          it: (l) => `
Risolvi prima i problemi in rosso. Spesso è una sessione vuota senza allenatore: usa ${l("Elimina sessioni vuote")}.

Se invece gli atleti vedono un orario vecchio, tocca ${l("Pubblica aggiornamento")}.`,
          en: (l) => `
Fix the problems in red first. Often it is an empty session without a coach: use ${l("Elimina sessioni vuote")}.

If athletes see an old schedule instead, tap ${l("Pubblica aggiornamento")}.`,
        },
      },
      {
        id: "problemi-atleta",
        title: { it: "Un atleta ha un problema", en: "An athlete has a problem" },
        body: {
          it: (l) => `
- **Non riceve notifiche:** se in ${l("Utenti")} ha 🔕, deve attivarle dal suo telefono. Su iPhone solo dopo aver aggiunto l'app alla schermata Home.
- **Non riceve l'email di conferma:** fagli controllare lo spam. I messaggi arrivano da noreply@galimbertitennis.it.
- **Ha dimenticato la password e l'email non arriva:** dalla sua scheda imposta una password temporanea.
- **Non riesce a segnare le presenze:** se nell'elenco ha ${l("profilo incompleto")}, deve completarlo. Altrimenti controlla la scadenza e i giorni di allenamento.
- **Non compare tra quelli da assegnare:** controlla che non sia disattivato e che il ruolo sia ${l("Atleta")}.`,
          en: (l) => `
- **Gets no notifications:** if they have 🔕 in ${l("Utenti")}, they must turn them on from their phone. On iPhone, only after adding the app to the Home Screen.
- **Does not get the confirmation email:** have them check their spam folder. Messages come from noreply@galimbertitennis.it.
- **Forgot the password and the email does not arrive:** set a temporary password from their page.
- **Can't mark attendance:** if the list says ${l("profilo incompleto")}, they must complete it. Otherwise check the deadline and the training days.
- **Is not among those to assign:** check that they are not deactivated and that their role is ${l("Atleta")}.`,
        },
      },
      noNotifications,
      forgotPassword,
    ],
  },
];
