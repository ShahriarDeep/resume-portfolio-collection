# Folio

An invite-only resume studio for a household or small team. Each member can keep multiple drafts, publish a portfolio and generate application documents. Runs on one machine. No hosted database, storage provider or GPU required.

## Run locally

Install Node.js 22 LTS and Git. Open a terminal and run

```sh
git clone -b folio-studio https://github.com/ShahriarDeep/resume-portfolio-collection.git
cd resume-portfolio-collection
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste the generated value after BETTER_AUTH_SECRET= in .env. Generate another independent value for INVITE_CODE and share only that code with members. Set BETTER_AUTH_URL to the exact browser origin without a trailing slash. For local use keep http://localhost:3000. Leave optional variables empty. Never commit .env.

```sh
npm ci
npm run dev
```

Open http://localhost:3000 and choose Sign up. Use sample creates a private copy of Shams Mohammad Nasif’s profile, transcribed and condensed from the supplied LinkedIn PDF. The public sample excludes direct phone and email details. Import the private backup to populate those fields, then choose which to display. Orbit opens by default in the gallery. For a production build use npm run build followed by npm start. SQLite tables initialize automatically. If the native driver cannot install, use Docker or install Python 3, make and a C++ compiler.

## Deploy one container

Install Docker Engine or Docker Desktop. From the configured project folder run

```sh
docker build -t folio .
docker volume create folio-data
docker run -d --name folio --restart unless-stopped --env-file .env -p 127.0.0.1:3000:3000 -v folio-data:/app/data folio
docker logs folio
```

Keep the volume across upgrades. To update, back up, rebuild, stop and remove the old container with docker stop folio and docker rm folio, then repeat the run command. A volume created by Docker inherits the node user's ownership. Bind mounts need write access for UID 1000. For internet use configure an HTTPS reverse proxy to localhost port 3000, preserve Host and X-Forwarded-Proto, limit requests to 5 MiB and set BETTER_AUTH_URL to the external HTTPS origin before starting. Run one instance with a local disk. GitHub Pages can serve the exported ZIP contents only.

## Backup and restore

Stop writes before copying the complete volume. Keep the archive and .env separately in encrypted storage outside this repository.

```sh
docker stop folio
docker run --rm -v folio-data:/data:ro node:22-bookworm-slim tar czf - -C /data . > ../folio-backup.tar.gz
docker start folio
```

To restore into a new volume, run

```sh
docker volume create folio-restored
docker run --rm -i -v folio-restored:/data node:22-bookworm-slim tar xzf - -C /data < ../folio-backup.tar.gz
```

Stop and remove the old container and repeat the deployment command with folio-restored in place of folio-data. Verify login and file access before retiring the old volume. Without Docker stop Next.js and copy or restore the entire data directory, including WAL files. Back up before schema changes. Application SQL lives in migrations/001.sql. Better Auth runs its own SQLite migrations on first authentication access.

## Accounts and privacy

- Email/password works locally. Forgot password writes a sensitive one-time link to server logs unless SMTP_URL and MAIL_FROM are set. Restrict log access. Do not forward logs to public services.
- Optional Google sign-in uses GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Register BETTER_AUTH_URL followed by /api/auth/callback/google as the OAuth callback. First-time members choose Sign up, enter the invite and click Google. A short-lived signed HTTP-only cookie gates user creation, including direct sign-up requests. Rotate the invite by restarting with a new code.
- Drafts are private. In Share choose a unique lowercase slug of 3–64 letters, digits or hyphens. Public pages allow indexing. Unlisted pages ask crawlers to skip indexing. Anyone with either URL can read and copy it. Unpublish switches to private. Counts measure page renders and may include bots. Social previews may remain cached.
- Check the filtered preview before publishing. Enable individual contact fields, photo and attachments intentionally. Descriptions, URLs and free text can also reveal contact information. Strip image metadata yourself. JPEG, PNG and PDF uploads are limited to 5 MiB each and checked by signature. PDFs download as attachments. There is no malware scanner. Use trusted files.
- Duplicates share uploaded file references. Detaching or deleting a resume removes its public access. Account deletion removes owned resumes and files. Log in again first if the session is old. Administrator backups and already exported copies have their own retention.
- Wait for Saved before leaving. A conflict means another tab updated the resume. Download private JSON before reloading to preserve unsaved work.

## Migration and exports

The previous four static designs shared a fictional designer profile. The new sample lives in sample.json. The repository contained no member database. Studio v3 saved to localStorage on the original browser origin. Keep the original backup. Open the old dashboard in that browser, select Publish & backup and download portfolio-backup.json. On the new dashboard open Import backup. Same-origin users can also import browser data. Each import creates a private draft. Review visibility, section order, images and formatting before sharing. Custom pages become sections. Journal entries become text. Uploaded images retain captions as editable file descriptions. Embedded supported images upload privately. Replace remote image URLs with local images before import. Previous design settings do not all map to the new layouts. Private Folio JSON embeds the attached files for that resume. Store it securely. It does not contain accounts or replace a server backup.

The seven resume types choose a starting emphasis. Change headings and order independently. Use the Export panel to enable a section menu, compact printing or a public print button. Drag summaries or use move buttons. The eight templates read one validated data structure. Orbit and Sculpt load WebGL only on capable devices with motion enabled. Static decoration remains available for print. Browser print supports A4 and Letter. Enable background graphics, disable browser headers and check pagination. Publish first for live work links. ATS PDF uses built-in Helvetica for compact Latin text. For scripts outside its character set use browser print or DOCX. The ATS checklist and keyword overlap are heuristics. Website ZIP contains static HTML and included files. Extract and upload the contents to a static host. Keep private backups separate.

## Engineering and verification

Next.js App Router and Tailwind render the studio. Drizzle parameterizes application queries over better-sqlite3. Better Auth shares the database. Zod validates the document at the write boundary. JSX escapes text and work links accept HTTP(S). Ownership is checked again for referenced files. The single-process limiter is sized for a small group. React Three Fiber, QR codes and document generators are dynamically imported. Playwright is development-only.

Use a disposable checkout with an empty data folder and a dedicated .env for tests. Export INVITE_CODE in your terminal so Playwright sees the same value. Stop any running server on port 3000.

```sh
npm run check
npm run build
npx playwright install --with-deps chromium
npm test
```

The branch workflow runs ESLint, TypeScript, a production dependency audit, a production build, Playwright with the runner’s Chrome, and a Docker startup test. Test fixtures are fictional. Check focus order, contrast, screen-reader labels, reduced motion, mobile layouts and physical print output on target devices before release.

## Public portfolio on GitHub Pages

[Visit the public portfolio](https://shahriardeep.github.io/resume-portfolio-collection/). GitHub Pages serves the root of the separate gh-pages branch. It shows the published snapshot of sample.json, with Nordic plus the eight studio designs. Open View résumé → Display to choose a design. The browser remembers the choice when local storage is available. Copy fixed link includes the chosen design and initial theme in the URL and hides the picker. Visitors can still change contrast or reduce motion. The default fixed link is [Nordic](https://shahriardeep.github.io/resume-portfolio-collection/?resume=1&design=Nordic&theme=light). Changes saved in a private studio never sync automatically.

To rebuild, use Node 22.18 or newer, run `npm ci`, `npx playwright install --with-deps chromium` and then `bash pages-site/build.sh` on Linux. Or set CHROMIUM_PATH to a local Chromium binary. The build generates one light PDF from the public profile using the same print styles as the browser, regardless of screen theme. Chromium only runs during the build. Review .pages-build/out before publishing. Only the contents of out, including .nojekyll, belong at the root of gh-pages. The script filters hidden sections and entries and refuses direct contact fields and local attachments. Review free text and links for sensitive content too. Keep the studio and its data on the server.

The public landing page and résumé use the owner-supplied photographs and employer marks from Hridoy.zip. The University of Oulu photo opens the slideshow, and the bridge portrait appears on the résumé and PDF. Only optimized web copies are published. Newsreader and DM Sans are hosted locally under the font licenses in pages-site/assets. View résumé opens the template selector, theme and print controls. Update the narrative and project selection in pages-site/page.tsx.in when changing the person or project order in sample.json.
