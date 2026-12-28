/* Formularfelder und Datei-Uploads */
import { DB } from './zustand.js';
import { el, esc } from './basis.js';

export const F = {
  text: (k, l, ph) => ({ k, l, t: 'text', ph }),
  area: (k, l, ph) => ({ k, l, t: 'area', ph }),
  date: (k, l) => ({ k, l, t: 'date' }),
  sel: (k, l, o) => ({ k, l, t: 'select', o }),
  num: (k, l) => ({ k, l, t: 'number' }),
  bool: (k, l) => ({ k, l, t: 'check' })
};

const UPLOADABLE = ['image', 'url', 'logo', 'logoUrl', 'photo', 'avatar_url'];
export const uploadRow = (key) => `<div class="uprow"><input type="file" data-up="${key}" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" aria-label="Datei hochladen" /><small>Bild oder PDF bis 10 MB, die Adresse wird automatisch eingetragen</small></div>`;

export function wireUploads(formId, folder) {
  const form = el(formId);
  if (!form) return;
  form.querySelectorAll('[data-up]').forEach((inp) => {
    inp.addEventListener('change', async () => {
      const file = inp.files[0];
      if (!file) return;
      const target = form.querySelector('[name="' + inp.dataset.up + '"]');
      const hint = inp.parentElement.querySelector('small');
      hint.textContent = 'Wird hochgeladen...';
      const privat = String(folder || '').indexOf('intern') === 0;
      const res = await DB.upload(file, folder, privat ? 'intern' : null);
      if (res.ok) { target.value = res.url; hint.textContent = 'Hochgeladen'; }
      else hint.textContent = 'Upload fehlgeschlagen: ' + res.error;
    });
  });
}

export function fieldHtml(f, v) {
  if (f.t === 'area') return `<div class="field"><label>${f.l}</label><textarea name="${f.k}" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea><small>Leerzeile = neuer Absatz</small></div>`;
  if (f.t === 'select') return `<div class="field"><label>${f.l}</label><select name="${f.k}">${f.o.map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`;
  if (f.t === 'check') return `<label class="check"><input type="checkbox" name="${f.k}"${v === false ? '' : ' checked'} /> ${f.l}</label>`;
  const up = UPLOADABLE.indexOf(f.k) >= 0 ? uploadRow(f.k) : '';
  return `<div class="field"><label>${f.l}</label><input name="${f.k}" type="${f.t === 'date' ? 'date' : f.t === 'number' ? 'number' : 'text'}" value="${esc(v)}" placeholder="${esc(f.ph || '')}" />${up}</div>`;
}
