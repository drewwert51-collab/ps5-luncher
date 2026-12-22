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
// PS5-style slider: a thin light track with a round knob.

export function sliderHtml(value, cls = '') {
  const p = Math.max(0, Math.min(100, Number(value) || 0)) / 100;
  return `<span class="ps-slider ${cls}" style="--p:${p}"><span class="pss-track"><i></i></span><b class="pss-knob"></b></span>`;
}

export function setSlider(el, value) {
  if (!el) return;
  const s = el.classList.contains('ps-slider') ? el : el.querySelector('.ps-slider');
  if (s) s.style.setProperty('--p', String(Math.max(0, Math.min(100, Number(value) || 0)) / 100));
}

/**
 * Let the mouse drag a slider; calls onChange(0..100). `el` may be the slider
 * itself or a container whose slider gets re-rendered (looked up on press).
 */
export function dragSlider(el, onChange) {
  el.addEventListener('pointerdown', (e) => {
    const s = el.classList.contains('ps-slider') ? el : e.target.closest('.ps-slider');
    if (!s || !el.contains(s)) return;
    e.preventDefault();
    e.stopPropagation();
    const r = s.getBoundingClientRect();
    const knob = s.querySelector('.pss-knob');
    const pad = knob && knob.offsetWidth ? knob.offsetWidth / 2 : 0;
    const move = (ev) => {
      const p = (ev.clientX - r.left - pad) / Math.max(1, r.width - pad * 2);
      onChange(Math.round(Math.max(0, Math.min(1, p)) * 100));
    };
    move(e);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
}
