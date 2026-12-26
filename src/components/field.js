import { h } from './dom.js';

// ---------- Campos de formulário ----------
export function field(label, input, hint) {
  return h(
    'label',
    { class: 'field' },
    h('span', { class: 'field-label' }, label),
    input,
    hint ? h('span', { class: 'field-hint' }, hint) : null
  );
}

export function selectEl(attrs, options, selected) {
  const select = h('select', attrs);
  for (const opt of options) {
    const option = h('option', { value: opt.value }, opt.label);
    if (String(opt.value) === String(selected ?? '')) option.selected = true;
    select.append(option);
  }
  return select;
}
