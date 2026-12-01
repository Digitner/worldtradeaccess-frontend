import { describe, it, expect, beforeAll } from 'vitest';

let scoreLocal;
beforeAll(async () => {
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  globalThis.matchMedia = window.matchMedia;
  ({ scoreLocal } = await import('../src/utils/recommend.js'));
});

const cctv = { company_name: 'Haroon CCTV Solutions', goal: 'sell', sector: 'Trade', seek: 'We seek international distributors, wholesalers, and business partners to expand our CCTV camera and security surveillance products across global markets.' };
const perfume = { company_name: 'kamra', goal: 'sell', sector: 'Trade', seek: 'perfumes', country: 'IN' };
const buyer = { company_name: 'SafeCity Retail', goal: 'buy', sector: 'Trade', seek: 'Looking for CCTV cameras for retail stores' };

describe('scoreLocal', () => {
  it('shows nothing for a different product in the same sector', () => { expect(scoreLocal(cctv, perfume, null)).toBeNull(); });
  it('matches a business that talks about the same product', () => {
    const r = scoreLocal(cctv, buyer, null);
    expect(r).not.toBeNull();
    expect(r.reasons[0]).toMatch(/cctv|camera/i);
    expect(r.score).toBeGreaterThan(60);
  });
  it('shows nothing when the user has not said what they seek', () => { expect(scoreLocal({ company_name: '' }, buyer, null)).toBeNull(); });
});
