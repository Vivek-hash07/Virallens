# ViralLens Docs: chat with your documents

Sign up, upload PDFs, Word files or text files, and ask questions in plain
language. Every answer quotes the passages it came from, and the app would
rather say "I couldn't find this" than guess.

- **Demo video:** _TODO: add link_
- **Stack:** Next.js 16 + Tailwind CSS v4 (frontend), Express 5 (backend),
  TypeScript throughout, PostgreSQL, Chroma, Redis, OpenRouter.

---

## How to run it

**You need:** Node.js 20.9+, Docker (running) and an
[OpenRouter](https://openrouter.ai) API key.

```bash
cp .env.example .env      # then set OPENROUTER_API_KEY in .env
npm install
npm run dev               # open http://localhost:3000
```

`npm run dev` starts everything:

| Piece                | How                                              | Where            |
| -------------------- | ------------------------------------------------ | ---------------- |
| PostgreSQL 17        | `docker compose` (data in a Docker volume)       | `localhost:5433` |
| Redis 7              | `docker compose` (cache only, no persistence)    | `localhost:6380` |
| Chroma vector store  | `chroma run` from the `chromadb` npm package      | `localhost:8000` |
| App (Express + Next) | `tsx` (one process); migrations run on startup   | `localhost:3000` |

Optional settings are documented in [.env.example](.env.example): Google
sign-in, a cheaper model for the guardrail checks (`GUARDRAIL_MODEL`) and
LangSmith tracing.

Production: `npm run build && npm start`.

---

## How it works

```
Upload ─► parse ─► chunk ─► embed + store ─► summarize ─► promote to "current"
           │                    (Chroma)        (overview,      (Postgres, in a
           │                                     questions)      transaction)
           └─ PDF: rebuild lines, tables, headings, columns from text positions

Question ─► input guardrail ─► agent ─► search_documents tool ─► draft + quotes
                                 ▲            (userId + current-version filter)
                                 └──── up to 4 searches ────┘
         ─► output guardrail: quotes must exist in the retrieved passages,
            then an LLM judge checks the answer follows from them
         ─► answer with numbered citations, streamed over SSE
```

### Ingestion

A LangGraph pipeline runs in the background for each upload:
`parse → chunk → embed_and_store → summarize → finalize`. The database row is
the job record, so interrupted jobs resume when the server restarts. A failure
at any step deletes that version's partial chunks and shows the user a plain
reason ("This PDF has no selectable text…").

**PDFs full of tables.** PDFs have no tables, only positioned text. The
parser rebuilds the structure from those positions:

- Text items are grouped into lines. Wide horizontal gaps become cell breaks,
  so a table row becomes one Markdown row: `| North | 1,240 | 12% |`.
- Each table gets a header separator, and rows stay together even when the
  rows are padded far apart.
- **Tables that run across pages:** page 2 usually doesn't repeat the header.
  The parser recognizes the continuation, and the chunker re-attaches the
  original header row, so "1,240" still knows it is "Q2 revenue".
- Running headers and footers ("Annual Report 2025", "Page 3 of 40") are
  removed, because they would otherwise hide the fact that a table continues
  on the next page.
- Two-column pages are read left column first, not line by line across.
- Lines set clearly larger than body text become headings, so each chunk
  knows its section ("Quarterly Revenue by Region, page 3").

Chunks are about 1,500 characters. Each chunk is embedded with its document
title, section and page, so a bare table row still has context. A chunk that
starts mid-table gets the table's header row.

**Unfamiliar documents.** Each document gets a short summary, key topics and
suggested questions (shown on the document and in the chat). Suggested
questions are sent with one click.

### Answering

A LangChain agent per question, with one tool (`search_documents`) and
guardrails as middleware:

1. **Input guardrail.** Pattern check, then a small classifier (question,
   small talk, prompt injection, harmful, out of scope). Anything other than
   a question gets a fixed reply. It deliberately lets factual questions
   through: an honest "not found" is better than over-blocking.
2. **Retrieval** always filters by the user's id **and** by the current
   version ids of the documents in scope, read from Postgres at question
   time. Results are re-checked against that filter in code.
3. **Structured draft** (zod): outcome (`answered`, `not_found`, `clarify`),
   answer text with `[S1]` markers and, for each marker, a verbatim quote.
4. **Output guardrail.** Each quote must actually appear in the passage it
   cites. Quotes that don't are dropped. No verified quote means no answer.
   An LLM judge then checks that the answer follows from the cited passages.
   If it doesn't, the user gets "I couldn't verify an answer" plus the
   closest passages.
5. Card numbers, SSNs, IBANs and API keys are masked in questions, passages
   and answers.

Citations show document, page or section, version and the quote. "Open
document" opens a reader that scrolls to and highlights the quoted text.

### Privacy, versions and deletion

- **Private:** every Postgres query on user data filters by `userId`. Every
  Chroma read and delete filters on `userId` metadata. Files are stored per
  user. Sessions are server-side, with httpOnly cookies and CSRF origin
  checks.
- **Newer versions:** uploading a file with an existing document's name asks
  whether it's a new version. The new version becomes "current" only once it
  is fully processed; the old version's chunks and file are then deleted.
  Until then, the card says "v2 is processing. Answers use v1."
- **Delete means gone:** deleting a document removes its Chroma chunks first
  (if that fails, the whole delete fails and can be retried), then its
  database rows, its stored files and every answer that quoted it. Those
  answers are replaced with "this source was deleted", and their chat
  caches are cleared.

---

## Decisions and trade-offs

| Decision | Why | Cost |
| --- | --- | --- |
| **Verify every quote, in code, before showing an answer** | Users said a wrong answer is worse than none. A model can claim a source; a string match can't. | Some correct answers come back as "unverified". |
| **LLM groundedness judge on top** | Catches answers whose quotes are real but whose claims go beyond them. | One more model call per answer. |
| Retrieval filter is built from Postgres at question time | A stale or other-user chunk can't surface even if a cleanup failed. | One extra query per question. |
| New version replaces the old one only after it's fully processed | Users always get answers from a complete document, never from a half-indexed one. | For a minute or two after an upload, answers still come from the old version (the UI says so). |
| Only earlier **questions** go into chat context, never earlier answers | Old answers can contain facts from deleted or replaced documents. | Follow-ups like "explain that more simply" work less well. |
| Layout-aware PDF parsing, written in-house | Tables are the norm in these documents, and plain text extraction scrambles them. | Heuristics: unusual layouts can still parse imperfectly. |
| Express backend with Next.js in one process | Matches the brief, one thing to run, no CORS. | Can't run on serverless hosts like Vercel as is (see below). |
| Chroma, local disk and an in-process queue | One command, no cloud accounts needed to try it. | One server instance. Scaling needs S3, a hosted vector store and a real queue. |
| Hand-written auth (scrypt, DB sessions, Google PKCE) | Small surface that I understand fully. | More code to maintain than a library. |

## What I chose not to build

- **OCR for scanned PDFs.** Scans are rejected with a clear message. OCR
  quality on tables is poor enough that it would undermine "grounded or
  silent". It's the first thing I would add.
- **Spreadsheets, PowerPoint, images.** PDF, DOCX and TXT cover the stated
  use cases (contracts, policies, manuals, reports).
- **Sharing and teams.** Everything is private to one user. Sharing changes
  the privacy model and deserves its own design.
- **Version history and diffs.** Only the latest version is searchable, as
  users asked. Old versions are deleted, not archived.
- **Hybrid (keyword + vector) search and re-ranking.** Worth adding for exact
  codes and IDs. I prioritized citation verification first.
- **Horizontal scaling.** See the trade-offs table.

## Biggest risks

1. **A wrong answer that passes every check.** Quotes are verified, and the
   judge checks the claims, but a model can still misread a table column. The
   quotes are always shown so users can check, but some users won't.
2. **PDF layouts I haven't seen.** Merged cells, cells that wrap onto several
   lines, rotated tables and complex multi-column layouts can still parse
   imperfectly. Those failures are silent: the document looks "ready".
3. **Retrieval misses.** If the right passage isn't in the top results, the
   answer is "not found" even though the document contains it. That is safe,
   but frustrating.
4. **Privacy relies on every query filtering by user.** A single collection
   holds every user's chunks. One missing filter in new code would leak data.
   Per-user collections or row-level security would make that structural
   instead of a convention.
5. **Third parties see document text.** Passages go to OpenRouter and the
   model provider, and to LangSmith if tracing is on. Traces are not deleted
   when a document is.
6. **Prompt injection inside documents.** Passages are flagged and treated
   as data, and answers must be backed by quotes, but this is an open problem.

## Deploying (Railway)

The app is one long-running Node process (Express for the API, Next.js for
pages) plus Chroma. It keeps uploaded originals and the Chroma index on disk.
The [Dockerfile](Dockerfile) packages it all into one image, and
[railway.json](railway.json) tells Railway to build that image, check
`/api/health` before switching traffic to a new deploy, and restart on crash.

Run **one instance**: the ingestion queue runs inside the process, and files
live on the attached volume.

### Steps

1. **Push the repo to GitHub.** It must include `Dockerfile`,
   `docker/entrypoint.sh`, `.dockerignore` and `railway.json`.
2. **Create the project.** At [railway.com](https://railway.com), sign in with
   GitHub, then *New Project → Deploy from GitHub repo* and pick the repo.
   Railway builds the Dockerfile. This first deploy fails its health check:
   there's no database yet.
3. **Add Postgres.** On the project canvas: *Create → Database → PostgreSQL*.
   Optionally add *Redis* the same way. The app works without it.
4. **Attach a volume to the app service.** Right-click the service → *Attach
   volume*, mount path **`/app/data`**.
5. **Make it public.** App service → *Settings → Networking → Generate
   Domain*. When asked for the port, enter **3000**.
6. **Set the variables.** App service → *Variables*. Railway fills in the
   `${{…}}` references for you.

   | Variable | Value |
   | --- | --- |
   | `PORT` | `3000` |
   | `APP_URL` | `https://${{RAILWAY_PUBLIC_DOMAIN}}` |
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` |
   | `OPENROUTER_API_KEY` | your key |
   | `REDIS_URL` (optional) | `${{Redis.REDIS_URL}}` |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (optional) | from Google Cloud Console |

7. **Deploy.** Apply the staged changes (Railway shows a *Deploy* button).
   The build takes a few minutes. On start, the app runs the database
   migrations. The deploy goes live once `/api/health` returns 200.
8. **Check it.** Open `https://<your-domain>/api/health`. You should see
   `{"ok":true,"database":true,"vectorStore":true,…}`. Then open the domain,
   sign up and upload a document.

For Google sign-in, add `https://<your-domain>/api/auth/google/callback` to
the OAuth client's authorized redirect URIs.

**Updating:** every push to the default branch redeploys. Data in Postgres
and on the volume is kept. With a volume attached, Railway stops the old
container before starting the new one, so a deploy means a short downtime.

### Troubleshooting

- **The health check fails:** open the deployment's logs.
  `"database": false` means `DATABASE_URL` is missing or wrong.
- **"Cross-origin request blocked" on every upload or message:** `APP_URL`
  doesn't exactly match the address in the browser (including `https://`).
- **The service restarts on very large PDFs:** the container ran out of
  memory. Raise its memory limit in the service settings.

### Other hosts

The same image runs anywhere that offers a container and a persistent volume
at `/app/data` (Render, Fly.io, or a VM: `docker build -t virallens .` and
`docker run -p 3000:3000 --env-file .env.production -v virallens-data:/app/data virallens`
behind an HTTPS proxy).

**Not Vercel:** Vercel runs only the Next.js part and never starts the
Express server in [server/index.ts](server/index.ts), so the `/api` backend
would be missing. It also has no persistent disk, and its functions stop when
a response ends, which would halt background ingestion.

---

## AI setup

I built this with Claude Code.

- [AGENTS.md](AGENTS.md) (loaded through [CLAUDE.md](CLAUDE.md)) is the main
  prompt. It holds the product invariants taken from the user research
  ("grounded or silent", "private by default", "latest version only", …),
  the architecture, the folder conventions, logging rules and agent rules
  (no commits, no secrets, typecheck and lint before finishing). Every
  change is checked against those invariants.
- I reviewed and committed every change by hand.

### Where the AI was wrong

_TODO: write this in your own words. One real example from this project:_

> _The first chunker re-attached a table's header row only within a single
> page. Reviewing the code against the brief ("long PDFs full of tables")
> showed that rows continuing on page 2 lost their column names, so the
> model saw `| North 6 | 1050 | 1150 |` without knowing which quarter each
> number was. I caught it by generating test PDFs with a table that spans
> pages and reading the chunks that came out._
