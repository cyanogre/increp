/**
 * Renders the privacy policy (src/content/legal/privacy.ts) as one static,
 * bilingual HTML page: store/privacy-policy/index.html. Publish that file
 * anywhere public (Google Sites, Notion, a separate GitHub Pages repo) and
 * paste its URL into Play Console. Run: npm run store:privacy
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { PRIVACY_INTRO, PRIVACY_SECTIONS, PRIVACY_UPDATED, PUBLISHER } from '../../src/content/legal/privacy';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function block(lang: 'es' | 'en') {
  const h = lang === 'es' ? { title: 'Política de privacidad', updated: 'Última actualización', contact: 'Contacto' } : { title: 'Privacy policy', updated: 'Last updated', contact: 'Contact' };
  const contact = [PUBLISHER.name && esc(PUBLISHER.name), PUBLISHER.email && `<a href="mailto:${esc(PUBLISHER.email)}">${esc(PUBLISHER.email)}</a>`].filter(Boolean).join('<br>');
  return `<section lang="${lang}" id="${lang}">
<h1>INCREP · ${h.title}</h1>
<p class="muted">${h.updated}: ${PRIVACY_UPDATED}</p>
<p>${esc(PRIVACY_INTRO[lang])}</p>
${PRIVACY_SECTIONS.map((s) => `<h2>${esc(s.title[lang])}</h2>\n${s.body.map((p) => `<p>${esc(p[lang])}</p>`).join('\n')}`).join('\n')}
<h2>${h.contact}</h2>
<p>${contact || '<mark>FILL IN: PUBLISHER in src/content/legal/privacy.ts</mark>'}</p>
</section>`;
}

const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>INCREP · Política de privacidad / Privacy policy</title>
<style>
:root{color-scheme:light dark;--bg:#f7f1e6;--ink:#2b2622;--muted:#6b6058;--accent:#8a6a3c}
@media (prefers-color-scheme:dark){:root{--bg:#1c1815;--ink:#efe7da;--muted:#b3a698;--accent:#d2b07c}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:44rem;margin:0 auto;padding:2rem 1.25rem 4rem}
h1{font-size:1.6rem;margin:.2rem 0}h2{font-size:1.1rem;margin-top:1.8rem}
a{color:var(--accent)}.muted{color:var(--muted);margin-top:0}
nav{display:flex;gap:1rem;margin-bottom:1rem}hr{border:0;border-top:1px solid var(--muted);opacity:.4;margin:3rem 0}
</style>
</head>
<body><main>
<nav><a href="#es">Español</a><a href="#en">English</a></nav>
${block('es')}
<hr>
${block('en')}
</main></body>
</html>
`;

mkdirSync('store/privacy-policy', { recursive: true });
writeFileSync('store/privacy-policy/index.html', html);
console.log(`store/privacy-policy/index.html (${html.length} bytes)${PUBLISHER.email ? '' : ' · WARNING: PUBLISHER is empty'}`);
