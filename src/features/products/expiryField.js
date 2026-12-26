import { closeCalendar, openCalendar } from '../../components/calendar.js';
import { calendarIcon } from '../../components/dateInput.js';
import { h } from '../../components/dom.js';
import { fmtDay, lastDayOf, monthsFromToday, parseDayText } from '../../lib/dates.js';
import { EXPIRY_WARN_DAYS, daysUntil, distanceLabel } from './expiry.js';

// Campo de validade com máscara: a pessoa digita só os números e as barras entram sozinhas
// (21 → 21/0 → 21/03/2027). "Só mês/ano" troca para mm/aaaa, para embalagens que trazem só isso
// (vale o último dia do mês). Também tem calendário e atalhos de prazo.
export function validityField(value = '') {
  let mode = 'dia'; // 'dia' = dd/mm/aaaa · 'mes' = mm/aaaa
  let current = value || '';
  const text = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-label': 'Validade' });
  const readout = h('p', { class: 'validity-read', 'aria-live': 'polite' });
  const calBtn = h(
    'button',
    {
      type: 'button',
      class: 'validity-cal',
      'aria-label': 'Escolher no calendário',
      title: 'Escolher no calendário',
      'aria-haspopup': 'dialog',
      'aria-expanded': 'false'
    },
    calendarIcon()
  );
  const monthBtn = h(
    'button',
    {
      type: 'button',
      class: 'chip chip-sm validity-month',
      'aria-pressed': 'false',
      title: 'Para embalagens com só mês e ano'
    },
    'Só mês/ano'
  );
  const clearBtn = h('button', { type: 'button', class: 'chip chip-sm validity-clear' }, 'Sem validade');

  const maxDigits = () => (mode === 'dia' ? 8 : 6);
  const applyMode = () => {
    text.placeholder = mode === 'dia' ? 'dd/mm/aaaa' : 'mm/aaaa';
    text.maxLength = mode === 'dia' ? 10 : 7;
    monthBtn.setAttribute('aria-pressed', String(mode === 'mes'));
  };

  // Põe as barras: só depois que vem o próximo número (assim apagar não "trava" na barra)
  const mask = (digits) => {
    if (mode === 'dia') {
      if (digits.length <= 2) return digits;
      if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
      return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    }
    return digits.length <= 2 ? digits : `${digits.slice(0, 2)}/${digits.slice(2)}`;
  };

  // Lê o que está digitado. Incompleto não é erro: só pede para continuar.
  const evaluate = ({ final = false } = {}) => {
    const digits = text.value.replace(/\D/g, '');
    readout.className = 'validity-read';
    clearBtn.classList.toggle('hidden', !digits);
    if (!digits) {
      current = '';
      readout.textContent = 'Sem validade: o produto não vence.';
      return;
    }
    // dd/mm/aa (6 números) também vale quando a pessoa sai do campo
    const complete =
      mode === 'dia'
        ? digits.length === 8 || (final && digits.length === 6)
        : digits.length === 6 || (final && digits.length === 4);
    if (!complete) {
      current = null;
      readout.textContent = final
        ? `Data incompleta. Digite ${mode === 'dia' ? 'dia, mês e ano: 31/03/2027' : 'mês e ano: 03/2027'}.`
        : `Continue: ${mode === 'dia' ? 'dia/mês/ano' : 'mês/ano'}`;
      if (final) readout.classList.add('bad');
      return;
    }
    const parsed = parseDayText(mask(digits));
    if (!parsed) {
      current = null;
      readout.textContent = 'Essa data não existe. Confira o dia e o mês.';
      readout.classList.add('bad');
      return;
    }
    current = parsed.iso;
    const days = daysUntil(parsed.iso);
    readout.textContent = `Vence em ${fmtDay(parsed.iso)}${parsed.monthOnly ? ' (último dia do mês)' : ''} · ${distanceLabel(days)}`;
    readout.classList.add(days < 0 ? 'bad' : days <= EXPIRY_WARN_DAYS ? 'warn' : 'ok');
  };

  const showValue = (iso) => {
    if (!iso) {
      text.value = '';
      return;
    }
    const [y, m, d] = iso.split('-');
    text.value = mode === 'dia' ? `${d}/${m}/${y}` : `${m}/${y}`;
  };

  text.addEventListener('input', () => {
    // Mantém o cursor depois do mesmo número em que ele estava
    const caretDigits = text.value.slice(0, text.selectionStart ?? text.value.length).replace(/\D/g, '').length;
    const digits = text.value.replace(/\D/g, '').slice(0, maxDigits());
    text.value = mask(digits);
    let pos = 0;
    for (let seen = 0; pos < text.value.length && seen < caretDigits; pos++) if (/\d/.test(text.value[pos])) seen++;
    try {
      text.setSelectionRange(pos, pos);
    } catch {
      /* campo sem foco */
    }
    evaluate();
  });
  text.addEventListener('blur', () => {
    evaluate({ final: true });
    if (current) showValue(current); // completa o ano de 2 dígitos (27 → 2027)
  });

  const set = (iso) => {
    mode = 'dia';
    applyMode();
    current = iso || '';
    showValue(current);
    evaluate();
    text.dispatchEvent(new Event('change'));
  };

  monthBtn.addEventListener('click', () => {
    // Troca o formato aproveitando o que já foi digitado
    const keep = current;
    mode = mode === 'dia' ? 'mes' : 'dia';
    applyMode();
    if (keep) {
      const [y, m] = keep.split('-');
      showValue(mode === 'mes' ? keep : `${y}-${m}-${String(lastDayOf(+y, +m)).padStart(2, '0')}`);
    } else {
      text.value = mask(text.value.replace(/\D/g, '').slice(0, maxDigits()));
    }
    evaluate();
    text.focus();
    text.dispatchEvent(new Event('change'));
  });
  calBtn.addEventListener('click', (event) => {
    event.preventDefault();
    if (calBtn.getAttribute('aria-expanded') === 'true') {
      closeCalendar();
      return;
    }
    openCalendar(calBtn, { value: current || '', years: true, onPick: set, onClear: () => set('') });
  });
  clearBtn.addEventListener('click', () => {
    set('');
    text.focus();
  });
  const shortcuts = [
    [3, '+3 meses'],
    [6, '+6 meses'],
    [12, '+1 ano'],
    [24, '+2 anos']
  ].map(([n, label]) =>
    h(
      'button',
      {
        type: 'button',
        class: 'chip chip-sm',
        title: `Hoje ${label.replace('+', 'mais ')}`,
        onclick: () => set(monthsFromToday(n))
      },
      label
    )
  );

  applyMode();
  showValue(current);
  evaluate();
  return {
    wrap: h(
      'div',
      { class: 'validity-field' },
      h('div', { class: 'validity-row' }, text, calBtn),
      h('div', { class: 'validity-chips' }, ...shortcuts, monthBtn, clearBtn),
      readout
    ),
    text,
    // '' sem validade, null se incompleta ou inválida, ou AAAA-MM-DD
    read: () => {
      evaluate({ final: true });
      return current;
    },
    peek: () => current, // enquanto digita (sem marcar erro)
    set
  };
}
