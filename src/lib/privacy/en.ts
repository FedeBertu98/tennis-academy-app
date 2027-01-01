import { list, p, table, type PrivacyText } from "./types";

const MAIL = "[info@galimbertitennis.academy](mailto:info@galimbertitennis.academy)";

/** Traduzione di it.ts, sezione per sezione. In caso di differenze vale il testo italiano, come dice l'introduzione. */
export const privacyEn: PrivacyText = {
  intro:
    "This notice explains how Galimberti Tennis Team SSD a RL uses the data of people who use the app app.galimbertitennis.it: athletes, including those on a camp, parents, coaches, fitness trainers and administrators. It also covers guests, who join a training session without an account. It is given under Articles 13 and 14 of Regulation (EU) 2016/679 (GDPR). This is a translation: if the two versions differ, the Italian text applies.",
  sections: [
    {
      id: "in-breve",
      title: "In short, for younger readers too",
      blocks: [
        list(
          "We use your data to know when you are coming to train, prepare the court schedule and keep you informed.",
          "Everyone with an account in the app can see your name in the published schedule. They can't see your phone number or date of birth.",
          "We don't sell your data and we don't use it for advertising.",
          "When you give the reason for an absence, keep it general: there is no need to describe health problems.",
          "If something isn't clear, ask us or get help from your parents.",
        ),
      ],
    },
    {
      id: "titolare",
      title: "Who is the data controller",
      blocks: [
        p(`The controller is Galimberti Tennis Team SSD a RL, registered at via Ruggero Leoncavallo 16, 47841 Cattolica (RN), Italy, tax code 91176100401, VAT number 04524700400. For any request about your data, write to ${MAIL}.`),
        p("The controller has not appointed a data protection officer (DPO)."),
      ],
    },
    {
      id: "dati",
      title: "What data we collect",
      blocks: [
        table(
          ["Data", "Whose", "Required?"],
          ["First name, last name, email, password (stored only in encrypted form)", "Everyone", "Yes, to have an account"],
          ["Date of birth, sex", "Athletes", "Yes, to complete the profile"],
          ["FITP and international ranking, UTR", "Athletes", "No"],
          ["Phone number", "Everyone", "No"],
          ["Attendance, surface and time preferences, notes", "Athletes", "Attendance yes, to be included in the schedule; the rest no"],
          ["Absences, late requests and change requests, with the reason", "Athletes; for absences, coaches and fitness trainers too", "Yes, when you send one"],
          ["Assigned training sessions: day, time, court, coach, any note", "Athletes and coaches", "Entered by the staff"],
          ["Attendance at fitness training, type of training, any poor session (done badly or not completed), any note", "Athletes", "Entered by the staff"],
          ["Training contract: start and end date", "Athletes", "Entered by administrators"],
          ["Maximum number of weekly sessions", "Athletes", "Entered by administrators"],
          ["Camp: arrival and departure day, morning or afternoon", "Athletes on a camp", "Entered by administrators"],
          ["Preferences for preparing the schedule: preferred coaches for an athlete, ages and rankings best suited to a coach", "Athletes and coaches", "Entered by administrators"],
          ["Name, training day, level, surface and time preferences, any note", "Guests without an account", "Name and day yes; the rest no"],
          ["Role requested when signing up, additional features assigned", "Coaches and fitness trainers", "The role yes; the features are assigned by administrators"],
          ["Chosen language, device codes for notifications", "Anyone who chooses a language or turns on notifications", "No"],
          ["Technical connection data, such as IP address and login date", "Everyone", "Needed for the app to work"],
        ),
        p("Without the required data we can't create your account or include you in the schedule through the app."),
        p("You give us the data, or a parent does. If the staff create your account, they use the data you have already given the academy. The staff can also mark attendance on your behalf, for example from your replies on WhatsApp. Guests' data is entered by the staff, based on what they tell the academy."),
        p("**Health data.** The app does not ask for it. Do not write diagnoses, injuries or treatments in reasons and notes: “personal reasons” or “unwell” is enough. Tell the staff in person anything they need to know about your health."),
      ],
    },
    {
      id: "finalita",
      title: "Why we use it and on what legal basis",
      blocks: [
        table(
          ["Purpose", "Legal basis (Art. 6 GDPR)"],
          ["Creating and managing the account, including staff sign-up requests", "Performance of the enrolment, camp or collaboration contract, or of the steps before it, point (b)"],
          ["Collecting attendance, preparing and publishing the schedule, checking the number of weekly sessions, handling absences and changes", "Performance of the contract, point (b)"],
          ["Organising a guest's training session", "Performance of the agreement with the guest, point (b)"],
          ["Recording the fitness training done", "Performance of the contract, point (b)"],
          ["Sending academy announcements, reminders and service emails", "Performance of the contract, point (b)"],
          ["Telling the athlete when the training contract is about to expire or has expired", "Performance of the contract, point (b)"],
          ["Forming balanced groups by sex and ranking; using the date of birth to know who is a minor", "Legitimate interest in organising suitable training and involving the parents of minors, point (f)"],
          ["Matching athletes and coaches, taking into account the preferences set by administrators", "Legitimate interest in organising suitable training, point (f)"],
          ["Calculating attendance statistics and seeing which athletes have trained together", "Legitimate interest in planning courts and staff and in varying the groups, point (f)"],
          ["Protecting the app and solving technical problems", "Legitimate interest in the security of the service, point (f)"],
          ["Complying with legal obligations and defending our rights", "Legal obligation, point (c), and legitimate interest, point (f)"],
        ),
        p("You only get notifications on your phone if you turn them on. You can turn them off at any time, from the app or your phone settings."),
        p("The staff decide the schedule. The app can suggest a draft based on attendance, preferences, notes about times, ranking, sex, age and weekly maximum: an administrator checks and corrects it before publishing. The app makes no automated decisions about you and creates no commercial profiles."),
      ],
    },
    {
      id: "minorenni",
      title: "Athletes under 18",
      blocks: [
        p("For athletes under 18, enrolment in the academy is signed by a parent or whoever has parental responsibility, who receives this notice."),
        list(
          "**Under 14:** the account is created by a parent, or by the staff at the parent's request, with the parent's email.",
          "**From 14 to 17:** the athlete can use their own account, with the parent informed.",
        ),
        p("The parent can ask at any time to see, correct or delete their child's data."),
      ],
    },
    {
      id: "chi-vede",
      title: "Who sees the data in the app",
      blocks: [
        table(
          ["Who", "What they see"],
          ["All users", "The published schedule: names of athletes, guests and coaches, guests' level, court, times and any notes next to the name"],
          ["Coaches", "Also athletes' ranking, UTR, sex, camp dates, attendance, preferences, requests and absences with the reasons, and each day's guests with their preferences"],
          ["Fitness trainers", "Athletes' names, attendance days and fitness training records"],
          ["Coaches and fitness trainers with additional features", "Also the data needed for the feature given to them by administrators: available athletes and schedule, attendance statistics for tennis and fitness training (with types of training, poor sessions and notes), training partners, staff absences, sending announcements"],
          ["Administrators", "All data, including contact details, date of birth and statistics"],
        ),
        p("Contact details and date of birth are visible only to the person concerned and to administrators, whatever features the staff have."),
        p("The reason for a coach's or fitness trainer's absence is visible only to them, to administrators and to whoever manages staff absences."),
        p("Training contract dates are visible only to the athlete and to administrators. The maximum number of weekly sessions is visible to administrators and to staff who prepare the schedule. Preferences for preparing the schedule are visible only to administrators."),
        p("Anyone who signs up as a coach or fitness trainer sees only their own profile until an administrator approves the request."),
      ],
    },
    {
      id: "fornitori",
      title: "Who handles the data outside the academy",
      blocks: [
        p("We use technical providers that process data on our behalf. Some also operate outside the European Union, with the safeguards required by the GDPR."),
        table(
          ["Provider", "What it is for", "Where", "Safeguards"],
          ["Supabase", "Data storage and login", "Stored in Ireland, in the European Union; support possible from Singapore and the United States", "[Standard contractual clauses](https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq)"],
          ["Vercel", "Running the app online", "Also the United States", "[Data Privacy Framework](https://vercel.com/guides/is-vercel-certified-under-dpf) and [standard contractual clauses](https://vercel.com/legal/dpa.md)"],
          ["Resend", "Confirmation, new password and email change messages", "Sent from Ireland, stored in the United States", "[Data Privacy Framework and standard contractual clauses](https://resend.com/security/gdpr)"],
        ),
        p("To deliver notifications we rely on Apple, Google or the maker of your browser. They receive the device code and the message in encrypted form."),
        p("The app's fonts are loaded from Google Fonts: this means Google receives the device's IP address."),
        p(`We may disclose data to public authorities when the law requires it. For a copy of the transfer safeguards, write to ${MAIL}.`),
      ],
    },
    {
      id: "durata",
      title: "How long we keep it",
      blocks: [
        table(
          ["Data", "How long"],
          ["Profile, contract and camp dates, maximum weekly sessions, preferences, attendance, absences, schedules, fitness training", "For the whole enrolment, camp or collaboration and up to 12 months after it ends"],
          ["Guests' data", "Up to 12 months after the training session"],
          ["Staff sign-up requests", "Until we reply; if the answer is no, the account is deleted"],
          ["Notification codes", "As long as notifications stay on, or until the account is deactivated"],
          ["Academy announcements", "Up to 12 months after publication"],
          ["Emails sent by the app", "30 days at Resend"],
        ),
        p("The account of an athlete on a camp closes by itself a week after departure: the data follows the times in the table."),
        p("We may keep for longer only the data required by law or needed for a dispute."),
      ],
    },
    {
      id: "diritti",
      title: "Your rights",
      blocks: [
        p("You can ask us at any time to:"),
        list(
          "tell you what data we have about you and give you a copy;",
          "correct wrong data, most of which you can do yourself in **Profile**;",
          "delete the data or restrict its use;",
          "give you the data you provided in a machine-readable format;",
          "stop processing based on legitimate interest, for reasons related to your situation.",
        ),
        p(`Write to ${MAIL}: we reply within one month. A parent can write on behalf of a minor.`),
        p("If you think your data is being handled improperly, you can lodge a complaint with the [Italian Data Protection Authority](https://www.garanteprivacy.it)."),
      ],
    },
    {
      id: "sicurezza",
      title: "How we protect it",
      blocks: [
        p("The connection to the app is encrypted and you can only get in with an email and password. Each role has different permissions, also checked by the database. Once an account is deactivated, it can no longer be used to log in."),
      ],
    },
    {
      id: "cookie",
      title: "Cookies",
      blocks: [
        p("The app uses only technical cookies, which don't require consent:"),
        list(
          "login cookies, which keep you signed in;",
          "the language cookie, which remembers Italian or English for one year.",
        ),
        p("On the device of whoever prepares the schedule, the chosen court size is saved too, along with a coded list of what the latest draft suggested by the app entered, so that it can be discarded. We don't use advertising cookies or visitor analytics."),
      ],
    },
    {
      id: "modifiche",
      title: "Changes to this notice",
      blocks: [
        p("If we change how we use data, we update this page and the date at the top. We announce important changes in **Announcements**."),
      ],
    },
  ],
};
