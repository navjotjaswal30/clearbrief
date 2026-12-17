# ClearBrief

A private drafting workspace for manufacturing communication. React, Vite and TypeScript run the interface. Express and Node SQLite own the API and storage. Python creates editable Word files and paginated PDFs. No cloud storage account is needed.

**Use fictional data only until the organization has approved the deployment, access controls, storage, retention and AI provider.** These are drafts for human review. They are not approved records, operating instructions or safety validations.

## Run locally

Tested on Linux with Node 24.22, Python 3.12, Chromium and Liberation Sans. On Debian install fonts-liberation, python3-venv and chromium. The renderer expects LiberationSans-Regular.ttf and LiberationSans-Bold.ttf under /usr/share/fonts/truetype/liberation. Adjust the font path in render.py on other distributions. Use an activated virtual environment so the server finds the correct python executable.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run build
npm start
```

Visit http://127.0.0.1:3000. Rebuild after UI changes and restart after server or environment changes. Run from the repository root. The optional .env file follows .env.example. The local demo is restricted to loopback. A random HttpOnly cookie identifies the browser's separate demo workspace. Clearing the cookie loses access. Never make this unauthenticated configuration available through a public proxy.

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

## Deployment and approval

1. Use a single Linux server with a persistent encrypted volume outside dist. Restrict the service account and backup access. Set DB_PATH to an absolute path on that volume. Keep the app and dependencies read-only where possible. Run the commands above as a non-root user. Use a process supervisor with the virtual environment on PATH.
2. Serve only through an approved private HTTPS gateway. Preserve Authorization, restrict network access and enforce login throttling. Keep HOST=127.0.0.1 for a same-host proxy. Set NODE_ENV=production. No anonymous API access is allowed there. USERS maps unique usernames to salted scrypt hashes for HTTP Basic authentication. Generate each separately in Bash.

```sh
read -rsp 'Password (16+ characters) ' secret
printf '%s' "$secret" | node password.mjs
unset secret
```

Set USERS to a JSON object such as '{"manager":"salt:hash"}' using the actual output. Store secrets in a secret manager. Never use a VITE_ prefix for secrets. Basic authentication is suitable only behind approved TLS and private access controls. Browsers cache credentials. Use managed individual browser profiles and close them to sign out. Integrate the organization's identity gateway before a wider rollout. Never recycle a username because it owns saved records.

3. Leave APPROVED=no for synthetic testing. After formal approval only, set APPROVED=yes, AI_URL to the full approved HTTPS chat completions endpoint, AI_MODEL to the approved model, and AI_KEY to its server token. Restart. Verify the provider hostname under Settings. The adapter in engine.ts expects bearer authentication, JSON object mode, and choices[0].message.content. Change ask() for a different protocol. No service is called in demo mode. The app does not require Supabase. No approved speech service was supplied, so dictation is omitted.
4. For live use, text inputs, preferences, schema, notes, relevant document blocks and revision requests can be processed by that endpoint. File bytes stay on the application server. Captions included in revisions may be transmitted. Supporting PDFs are private downloads only. There is no OCR or file-content analysis. Confirm retention, regional restrictions, incident handling and backups with the organization. Disable request body logging at proxies. Use malware scanning for untrusted attachments. Review third-party licensing including PyMuPDF before distribution.
5. Test with synthetic records through the actual gateway, AI endpoint and desktop Word installation. Verify essential numbers, owners, tables, page breaks, calculations and missing-information warnings. The automated checks cannot establish factual accuracy. A reviewer should reconcile every draft with original evidence.

## Storage and limits

schema.sql is applied idempotently at startup. records uses owner and document UUID as a composite key. Its JSON body holds the template snapshot, fields, preferences, result and version history. The settings row holds personal templates and defaults. assets stores private file bytes by owner and UUID. uploads tracks time for cleanup of abandoned files. Delete from the document menu removes a record, history and unreferenced files. Duplicate documents share file references. Replacement photos are retained for restoration. Removing an attachment explicitly can remove versions containing it. Backups require a separate retention policy.

Use PNG/JPEG photos up to 25 megapixels and PDF attachments, each up to 6 MiB, with 30 assets including previous replacements. The JSON limit is 16 MiB including history. The schema limits each source text to 120,000 characters and tables to 600 rows and eight columns. Provider context limits may be lower. Exports time out after 60 seconds, with three concurrent jobs per process. Large previews use memory proportional to page count. Use one active editor per document. Saves are last-write-wins. In-process rate limits apply per connection address, including a shared proxy's address. For scale, use distributed limits and storage, optimistic locking and a dedicated render queue.

## Templates, presentation and branding

- model.ts defines Zod schemas and the template registry. Add a make() entry before Custom Document. Each section string starts with a heading, then pipe-separated questions. Append a colon and the field type. Tables and choices accept another colon followed by comma-separated labels. Use unique labels and keep the registry's existing positions stable, or update the demo matcher, example references and icon mapping alongside it. fields.tsx renders all types. Both model-generated and predefined templates use the same validation.
- engine.ts owns prompts, demo transformations, literal number checks and USD calculations. Annual savings equals current annual cost less future annual cost. Simple payback requires a positive difference and investment input. It assumes constant savings and ignores financing and tax. User estimates are separate. Warnings are advisory. Demo contradiction checks cover explicit conflicting approval statements only.
- render.py consumes the same block tree for PDF, preview and Word. The preview is rasterized directly from the PDF. Word reflows with the installed fonts, printer and page size. Chart mode is for reviewed two-column nonnegative data in one unit. The renderer displays relative bars and original figures. PDF page numbering, repeating table headers, and embedded Liberation Sans are server generated.
- Place the official approved CCFF logo at assets/ccff.png, preserving its original proportions. The renderer checks the path on every export and fits the image proportionally. Without it the report says [CCFF logo placeholder]. The blue theme is proposed styling. No official branding or customer data is bundled.

## Verification

With the local demo running on port 3000 and the virtual environment active, run npm test in a second terminal. The suite creates isolated fictional demo sessions. provider.test.ts mocks only the provider transport. auth.test.mjs starts a separate in-memory server on port 3757. tests.py checks short input, conflicting approval status, financial assumptions, cross-session denial, a long A4 document, two images, a large table, PDF bounds, editable DOCX structure and deletion. check.mjs drives Chromium through the library, export downloads, email, notes, reopening, revision, undo, custom template creation and mobile layout. It stores synthetic artifacts under /tmp. The tests do not require live AI credentials. For local visual regression review inspect the captured preview and downloaded files.
