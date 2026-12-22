/*! GameSimu upstream license preservation
PS5 Game Launcher 2.0.0-derived portions.
Source: https://github.com/arisqz/PS5-GameLauncher/tree/2.0.0
The original copyright and license notice applies to those portions.

MIT License

Copyright (c) 2026 Aris

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
// Interface language. Strings are written in English in the code and looked
// up here by their English text; anything without a translation stays in
// English. {name}-style placeholders are filled from `vars`.

import de from './locales/de.js';
import es from './locales/es.js';
import fr from './locales/fr.js';
import pt from './locales/pt.js';

const TABLES = { de, es, fr, pt };

export const LANGUAGES = [
  { value: 'auto', label: 'System Language' },
  { value: 'en', label: 'English' },
  { value: 'de', label: 'Deutsch' },
  { value: 'es', label: 'Español' },
  { value: 'pt', label: 'Português' },
  { value: 'fr', label: 'Français' },
];

let table = null;
let lang = 'en';

/** Pick the language from the setting ('auto' follows Windows). */
export function setLanguage(value) {
  let code = value && value !== 'auto' ? value : (navigator.language || 'en').slice(0, 2).toLowerCase();
  if (code !== 'en' && !TABLES[code]) code = 'en';
  lang = code;
  table = TABLES[code] || null;
  document.documentElement.lang = code;
}

export function language() {
  return lang;
}

export function t(text, vars) {
  if (text == null || text === '') return text;
  let out = String(text);
  if (table) {
    const hit = table[out];
    if (hit) out = hit;
  }
  // "context|Text": the same English in another sense, translated apart
  // ("price|Free" is a price, "Free" is free space); English shows just the text.
  if (out === text && /^[a-z]+\|./.test(out)) out = out.slice(out.indexOf('|') + 1);
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
  return out;
}
