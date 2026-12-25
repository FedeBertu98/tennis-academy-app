import type { Translate } from "@/lib/i18n";

/** Messaggio per l'utente a partire da un errore di Supabase Auth. */
export function authError({ message: msg, code }: { message: string; code?: string }, t: Translate) {
  if (/invalid login credentials/i.test(msg)) return t("Email o password non corretti.");
  if (/email not confirmed/i.test(msg))
    return t("Devi prima confermare l'email: controlla la tua casella di posta.");
  if (code === "email_exists" || /already registered|duplicate key/i.test(msg)) return t("Esiste già un account con questa email.");
  if (/password should be at least/i.test(msg))
    return t("La password deve avere almeno 6 caratteri.");
  if (code === "email_address_invalid") return t("Email non valida.");
  if (/banned/i.test(msg)) return t("Il tuo account è stato disattivato. Contatta l'academy.");
  if (code === "over_email_send_rate_limit" || /rate limit|for security purposes/i.test(msg))
    return t("Troppe richieste in poco tempo: riprova tra qualche minuto o chiedi allo staff.");
  if (code === "email_address_not_authorized" || /error sending/i.test(msg)) {
    console.error("Invio email non riuscito:", code, msg);
    return t("In questo momento non riusciamo a inviare l'email: riprova più tardi o chiedi allo staff.");
  }
  return msg;
}
