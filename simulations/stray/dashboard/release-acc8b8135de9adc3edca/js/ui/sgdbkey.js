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
// A SteamGridDB API key going into the launcher (the setup picks it up from
// SteamGridDB's page; Settings › Library › Artwork takes one typed or pasted).

import { state, api, setSetting, pushNotification } from '../state.js';

/**
 * Does SteamGridDB take the key in the settings? true, false (it turned the
 * key down) or null (no answer: offline, SteamGridDB down), with its message.
 */
export async function checkSgdbKey() {
  if (!state.settings.sgdbKey) return { ok: false, error: null };
  try {
    await api.sgdbSearch('Portal');
    return { ok: true, error: null };
  } catch (err) {
    const error = String((err && err.message) || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
    return { ok: /rejected/i.test(error) ? false : null, error };
  }
}

/**
 * A key SteamGridDB took is in: SteamGridDB becomes the preferred source of
 * artwork, and a notification (top right) says so, during the setup too.
 */
export async function sgdbKeyAdded() {
  if (state.settings.artSource !== 'sgdb') await setSetting('artSource', 'sgdb');
  pushNotification({
    title: 'SteamGridDB API Key Added',
    body: 'Artwork now comes from SteamGridDB first.',
    icon: 'image',
    kind: 'system',
    template: 'A',
    duringSetup: document.body.classList.contains('in-setup'),
  });
}

/** After a key was typed or pasted in: check it, then the same as above (or say it was turned down). */
export async function sgdbKeyEntered(value) {
  if (!value) return;
  const { ok, error } = await checkSgdbKey();
  if (ok) await sgdbKeyAdded();
  else if (ok === false) pushNotification({ error: true, title: 'SteamGridDB Didn’t Accept This Key', body: error || 'Check the key on SteamGridDB’s API page.', icon: 'image', kind: 'system', template: 'A', duringSetup: document.body.classList.contains('in-setup') });
}
