# ClearBrief

A single-person document workspace built with React, TypeScript, Vite and server-side Node and Python functions. It needs no database service.

## Vercel setup

Import the repository as a Vite project using the root directory and main branch. In **Settings → Environment Variables**, set the following server-side values, then redeploy. Never prefix them with VITE_ or put them in Git.

| Variable | Value |
| --- | --- |
| APP_PASSWORD | A unique, long random password with at least 12 characters. Store it in a password manager. |
| GEMINI_API_KEY | Your Google Gemini key. Leave blank for demo mode only. |
| GEMINI_MODEL | Defaults to gemini-2.5-flash-lite. Choose a Gemini model with JSON output available to your project. |

Sign in with the app password. Check the Gemini box only if you have permission to send the supplied text to Google. Leaving it unchecked uses rule-based demo mode. Missing keys also leave the app in demo mode. Sign out to switch modes. Test a fictional report before using business data. Require approval of the host and AI service before processing company data. Review all drafts before sharing. ClearBrief cannot validate food safety or approve manufacturing records.

### Privacy and storage

- The library, drafts, settings, templates, history, photos and attachments live in this browser profile, on this device and domain. Use a stable production URL. Different preview URLs have separate libraries. There is no sync or server backup. Clearing site data, private browsing, browser eviction or losing the device can erase the library. Export important work regularly.
- IndexedDB stores encrypted content using AES-GCM and a PBKDF2 key derived from the app password with a random browser salt. Changing APP_PASSWORD prevents opening existing data with the new password. Export first. Restore the original password to regain access if the browser data still exists.
- The tab keeps the derived key and a signed eight-hour access token in session storage. Sign out on each tab when finished. Use a trusted device. This single-password design does not isolate different people using the same browser. Use HTTPS and configure gateway login throttling. In-memory request limits apply per Node instance.
- The host processes drafting requests even in demo mode. Preview and export send visible content and resized photos to the renderer. Supporting PDF bytes remain local. The server has no document database. With consent, Gemini processes relevant text such as notes, fields, preferences, captions and revision requests. The API key stays on the server. Do not enable request body logging. Review provider retention and licensing before distribution.
- The UI accepts PNG, JPEG or PDF up to 4 MiB each. Vercel also limits complete request and response bodies. Use smaller photos or shorter reports if a preview or download exceeds 4.4 MB.
- Upgrading from the older deployment does not migrate or delete any old PostgreSQL or SQLite records. Export those separately. DATABASE_URL, USERS and APPROVED are no longer used.

## Run locally

Copy .env.example to .env and set APP_PASSWORD before starting. Tested on Linux with Node 24.22, Python 3.12, Chromium and Liberation Sans. On Debian install python3-venv and chromium. Liberation Sans is bundled under assets with its license. Use an activated virtual environment so the server finds the correct python executable.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run build
npm start
```

Visit http://127.0.0.1:3000. Rebuild after UI changes and restart after server or environment changes. Run from the repository root.

### Try the workflow

Open the fictional trial report on Home for an immediate preview. Or choose Start with your notes and paste these synthetic lines.

```text
Trial objective: Compare texture in a fictional berry pilot.
Observations: Even color. No separation visible in the sample.
Conclusions: Additional review needed.
```

Review the suggested template, extracted fields and optional gaps. Add data or photos and select Generate document. For a custom form, go to Templates → Custom Document, describe the purpose, edit the questions, then save it. Reuse it from Templates.

Select a heading in the outline to edit text, tables, image captions or layout. Select Whole document to target the entire report. Review revision differences before accepting. Accepted revisions, structural changes and regeneration create history snapshots. Direct typing autosaves without capturing each keystroke. Undo restores a snapshot. Regenerate after changing source inputs. Last preview shows the previous generation. Export offers PDF, Word, formatted clipboard text and editable email. Clipboard access requires localhost or HTTPS. Email is never sent.

Demo mode works without a model. It uses the three fictional records, keyword matching, matching field labels, a generic custom form, structured formatting and simple revision rules. It does not infer facts or provide full natural-language rewriting. The shortener keeps the first sentence and may remove qualifications. Always check the comparison.

## Templates, presentation and branding

- model.ts defines Zod schemas and the template registry. Add a make() entry before Custom Document. Each section string starts with a heading, then pipe-separated questions. Append a colon and the field type. Tables and choices accept another colon followed by comma-separated labels. Use unique labels and keep the registry's existing positions stable, or update the demo matcher, example references and icon mapping alongside it. fields.tsx renders all types. Both model-generated and predefined templates use the same validation.
- engine.ts owns prompts, demo transformations, literal number checks and USD calculations. Annual savings equals current annual cost less future annual cost. Simple payback requires a positive difference and investment input. It assumes constant savings and ignores financing and tax. User estimates are separate. Warnings are advisory. Demo contradiction checks cover explicit conflicting approval statements only.
- render.py consumes the same block tree for PDF, preview and Word. The preview is rasterized directly from the PDF. Word reflows with the installed fonts, printer and page size. Chart mode is for reviewed two-column nonnegative data in one unit. The renderer displays relative bars and original figures. PDF page numbering, repeating table headers, and embedded Liberation Sans are server generated.
- Place the official approved CCFF logo at assets/ccff.png, preserving its original proportions. The renderer checks the path on every export and fits the image proportionally. Without it the report says [CCFF logo placeholder]. The blue theme is proposed styling. No official branding or customer data is bundled.

## Verification

Run npm run build followed by npm test with Chromium at /usr/bin/chromium and the Python environment active. The suite starts an isolated server on port 3757 with a temporary password and no live Gemini key. It checks authentication, consent, simulated provider responses, private browser persistence, uploads, editing, templates, email and PDF and Word exports. Live Gemini and hosted deployments require separate testing.
