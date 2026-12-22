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
// The PS5's Explore (Welcome Hub) backgrounds, when this copy has them:
// scripts/ps5-backgrounds.js makes media/ps5/ from a PS5 firmware dump (Sony's
// pictures: they stay on the PC they were made on, out of git).

let list = null;
let loaded = [];

/** The backgrounds ({ id, label, image | video, poster, thumb }), [] without them. */
export function exploreBackgrounds() {
  if (!list) {
    list = fetch('media/ps5/manifest.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => (loaded = (m && m.explore) || []))
      .catch(() => []);
  }
  return list;
}
exploreBackgrounds();

/** Those loaded so far (Settings builds its list from them). */
export function exploreBackgroundList() {
  return loaded;
}

/** The chosen background's files ({ url, video, poster }), or null for the theme's own. */
export function exploreBackground(id) {
  const b = id && loaded.find((x) => x.id === id);
  if (!b) return null;
  if (b.video) return { url: `media/ps5/${b.video}`, video: true, poster: b.poster ? `media/ps5/${b.poster}` : null };
  return { url: `media/ps5/${b.image}`, video: false, poster: null };
}
