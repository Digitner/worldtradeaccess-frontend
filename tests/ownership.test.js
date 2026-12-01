import { describe, it, expect, beforeAll, beforeEach } from 'vitest';

let ownsListing, state;
beforeAll(async () => {
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  globalThis.matchMedia = window.matchMedia;
  state = (await import('../src/utils/state.js')).state;
  ({ ownsListing } = await import('../src/utils/ownership.js'));
});
beforeEach(() => localStorage.clear());

describe('ownsListing', () => {
  const listing = { owner_user_id: 'U1', member_id: 'M1' };
  it('matches by user id', () => { state.USER = { _id: 'U1' }; expect(ownsListing(listing)).toBe(true); });
  it('still matches after the member record was merged over the user (_id became the member id)', () => {
    localStorage.setItem('wta_user', JSON.stringify({ _id: 'U1' }));
    state.USER = { _id: 'M1', company_name: 'x' };
    expect(ownsListing(listing)).toBe(true);
  });
  it('is false for someone else and when signed out', () => {
    state.USER = { _id: 'U2' }; expect(ownsListing(listing)).toBe(false);
    state.USER = null; expect(ownsListing(listing)).toBe(false);
  });
});
