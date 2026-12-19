# Academy – Presenze e orari

Web app per la tennis academy: gli atleti segnano ogni giorno a quali sessioni partecipano,
l'amministratore vede la lista dei disponibili e (dal passo 2) compone e pubblica l'orario.

## Cosa c'è (passo 1)

- **Registrazione e login** con email e password (Supabase Auth).
- **Profilo**: nome, cognome, data di nascita, telefono, classifica FITP (menu 1 → 4.NC),
  internazionale (testo libero, es. "ATP 450") o non classificato.
- **Presenze** (atleti): prossimi 14 giorni, per ognuno "Mattina" e/o "Pomeriggio".
  Non si possono modificare i giorni passati.
- **Disponibili** (admin e allenatori): per ogni giorno, lista mattina e pomeriggio ordinata
  per classifica, filtro per livello, evidenza di chi fa entrambe le sessioni,
  pulsante "Copia nomi" per incollare nel foglio Google finché l'orario in app non è pronto.
- **Utenti** (admin): elenco atleti/allenatori, cambio ruolo.
- Permessi garantiti dal database (Row Level Security): un atleta vede e modifica solo i propri dati
  e non può cambiarsi il ruolo.

## Messa online (una volta sola)

1. **Supabase** – crea un account gratuito su supabase.com e un nuovo progetto (regione EU).
   - SQL Editor → incolla ed esegui `supabase/schema.sql`.
   - Authentication → URL Configuration: imposta *Site URL* con l'indirizzo dell'app
     e aggiungi `https://TUO-INDIRIZZO/auth/callback` tra i *Redirect URLs*.
   - Project Settings → API: copia *Project URL* e *anon public key*.
2. **GitHub** – carica questa cartella in un repository privato.
3. **Vercel** – importa il repository e aggiungi le variabili d'ambiente di `.env.example`.
4. Registrati dall'app con la tua email, poi nel SQL Editor di Supabase esegui:
   `update public.profiles set role = 'admin' where email = 'LA_TUA_EMAIL';`
5. Gli allenatori si registrano come tutti; li promuovi da **Utenti**.

## Sviluppo in locale

```bash
cp .env.example .env.local   # e inserisci i dati Supabase
npm install
npm run dev
```

Stack: Next.js 16 (App Router), Supabase (Postgres + Auth), Tailwind CSS 4.
