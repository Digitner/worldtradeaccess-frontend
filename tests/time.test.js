import { describe, it, expect } from 'vitest';
import { toMs, fmtShort } from '../src/utils/helpers.js';

describe('toMs', () => {
  it('turns API seconds into milliseconds', () => { expect(toMs(1790000000)).toBe(1790000000000); });
  it('leaves milliseconds alone', () => { expect(toMs(1790000000000)).toBe(1790000000000); });
  it('reads ISO strings', () => { expect(toMs('2026-11-27T10:00:00Z')).toBe(Date.parse('2026-11-27T10:00:00Z')); });
  it('shows a real date for a seconds timestamp, not 1970', () => { expect(fmtShort(1790000000)).not.toMatch(/1970/); expect(fmtShort(1790000000)).toMatch(/\d/); });
});

import { linkNames } from '../src/utils/helpers.js';
describe('linkNames', () => {
  it('links a company name to its listing and escapes the rest', () => {
    const h = linkNames('1 seller lists something similar: kamra. <b>x</b>', [{ id: 'abc1', name: 'kamra' }]);
    expect(h).toContain('<a class="alink" href="#/member/abc1"');
    expect(h).toContain('>kamra</a>');
    expect(h).toContain('&lt;b&gt;');
  });
  it('links only the first mention and prefers the longer name', () => {
    const h = linkNames('Kamra Oils and Kamra', [{ id: '1', name: 'Kamra' }, { id: '2', name: 'Kamra Oils' }]);
    expect(h).toContain('href="#/member/2"');
    expect(h).toContain('href="#/member/1"');
  });
  it('leaves text alone when nothing matches', () => { expect(linkNames('hello', [{ id: '1', name: 'zzz' }])).toBe('hello'); });
});
