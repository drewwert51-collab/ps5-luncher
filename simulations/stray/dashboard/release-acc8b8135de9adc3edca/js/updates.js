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
// Launcher updates for the UI (main/updater.js does the work).

import { api, emit, pushNotification } from './state.js';
import { t } from './i18n.js';

export const update = { state: null };

function clean(err) {
  return String((err && err.message) || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
}

api.on('update:state', (s) => {
  update.state = s;
  emit('update');
});

export async function loadUpdate() {
  try {
    update.state = await api.updateState();
  } catch {
    update.state = null;
  }
  emit('update');
  return update.state;
}

export async function checkUpdate() {
  try {
    update.state = await api.updateCheck();
  } catch (err) {
    pushNotification({ title: 'Software Update', body: clean(err), icon: 'download', kind: 'system' });
  }
  emit('update');
}

export async function downloadUpdate() {
  try {
    update.state = await api.updateDownload();
  } catch (err) {
    pushNotification({ title: 'Software Update', body: clean(err), icon: 'download', kind: 'system' });
  }
  emit('update');
}

export async function installUpdate() {
  try {
    await api.updateInstall();
  } catch (err) {
    pushNotification({ title: 'Software Update', body: clean(err), icon: 'download', kind: 'system' });
  }
}

/** The status line under "Software Update". */
export function updateStatus(s = update.state) {
  if (!s) return '';
  const v = s.latest && s.latest.version;
  switch (s.status) {
    case 'checking':
      return t('Checking for updates…');
    case 'none':
      return t('Up to date');
    case 'available':
      return t('Version {v} is available', { v });
    case 'downloading':
      return t('Downloading {v}… {p}%', { v, p: Math.round((s.progress || 0) * 100) });
    case 'ready':
      return t('Version {v} is ready to install', { v });
    case 'installing':
      return t('Installing…');
    case 'error':
      return s.error || t('Couldn’t check for updates');
  }
  return '';
}
