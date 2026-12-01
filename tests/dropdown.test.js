// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { initDropdowns, closeDropdown } from '../src/utils/dropdown.js';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('styled dropdown', () => {
  beforeEach(() => {
    closeDropdown();
    document.body.innerHTML = '<div class="field"><label for="c">Country</label><select id="c"><option value="">Pick one</option><option value="in">India</option><option value="my">Malaysia</option></select></div>';
    window.__ddInit = false;
    initDropdowns();
  });

  it('wraps the select and shows the selected label', () => {
    const btn = document.querySelector('.dd-btn');
    expect(btn).toBeTruthy();
    expect(btn.textContent).toContain('Pick one');
    expect(document.querySelector('select').classList.contains('dd-native')).toBe(true);
    expect(btn.getAttribute('aria-label')).toBe('Country');
  });

  it('opens, picks an option, updates the select and fires change', () => {
    const sel = document.querySelector('select');
    let changed = 0;
    sel.addEventListener('change', () => changed++);
    document.querySelector('.dd-btn').click();
    const opts = document.querySelectorAll('.dd-pop .dd-opt');
    expect(opts.length).toBe(3);
    opts[2].click();
    expect(sel.value).toBe('my');
    expect(changed).toBe(1);
    expect(document.querySelector('.dd-btn').textContent).toContain('Malaysia');
    expect(document.querySelector('.dd-pop')).toBeNull();
  });

  it('follows value set from code', () => {
    const sel = document.querySelector('select');
    sel.value = 'in';
    expect(document.querySelector('.dd-btn').textContent).toContain('India');
  });

  it('enhances selects added later and respects disabled', async () => {
    const d = document.createElement('div');
    d.innerHTML = '<select id="x" disabled><option>A</option></select>';
    document.body.appendChild(d);
    await flush();
    const btns = document.querySelectorAll('.dd-btn');
    expect(btns.length).toBe(2);
    expect(btns[1].disabled).toBe(true);
  });

  it('adds a search box for long lists and filters', () => {
    const sel = document.createElement('select');
    sel.innerHTML = Array.from({ length: 14 }, (_, i) => `<option value="${i}">Item ${i}</option>`).join('');
    document.body.appendChild(sel);
    return flush().then(() => {
      document.querySelectorAll('.dd-btn')[1].click();
      const input = document.querySelector('.dd-pop input');
      expect(input).toBeTruthy();
      input.value = 'Item 13';
      input.dispatchEvent(new Event('input'));
      const shown = [...document.querySelectorAll('.dd-pop .dd-opt')].filter((o) => o.style.display !== 'none');
      expect(shown.length).toBe(1);
    });
  });
});
