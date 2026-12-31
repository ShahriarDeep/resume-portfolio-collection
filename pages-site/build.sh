#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
site=.pages-build
mkdir -p "$site/app"
cp app/{layout.tsx,style.css,view.tsx,model.ts,scene.tsx} "$site/app/"
cp pages-site/page.tsx.in "$site/app/page.tsx"
cp pages-site/cv.tsx.in "$site/app/cv.tsx"
cp pages-site/employer.tsx.in "$site/app/employer.tsx"
# Only stage current public assets, never files left by an older build.
if [ -d "$site/public/assets" ]; then find "$site/public/assets" -maxdepth 1 -type f -delete; fi
mkdir -p "$site/public"
cp -R pages-site/assets "$site/public/"
cat pages-site/portfolio.css pages-site/cv.css >> "$site/app/style.css"
cp postcss.config.mjs tsconfig.json package.json "$site/"
# Never bundle the unfiltered source document or the editor database.
node --experimental-strip-types --input-type=module <<'JS'
import fs from 'node:fs';
import { schema, clean, attachments } from './app/model.ts';
const profile = clean(schema.parse(JSON.parse(fs.readFileSync('sample.json'))));
if (profile.phone || profile.email || attachments(profile).length)
  throw Error('Remove direct contact details and local files before publishing');
fs.writeFileSync('.pages-build/sample.json', JSON.stringify(profile));
JS
sed -i 's/Folio — Resume and portfolio studio/Shams Mohammad Nasif — Communication and Research/' "$site/app/layout.tsx"
sed -i 's/<body>/<body id="top">/' "$site/app/layout.tsx"
echo 'export default {output:"export",basePath:"/resume-portfolio-collection",experimental:{cpus:2}}' > "$site/next.config.mjs"
cd "$site"
../node_modules/.bin/next build --webpack
touch out/.nojekyll
node ../pages-site/print.mjs
