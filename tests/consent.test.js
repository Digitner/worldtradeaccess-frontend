import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';

let act, state, APIRequest;
beforeAll(async () => {
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  globalThis.matchMedia = window.matchMedia;
  APIRequest = (await import('../src/utils/APIRequest.js')).default;
  state = (await import('../src/utils/state.js')).state;
  act = await import('../src/utils/activity.js');
});

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('wta_token', 't');
  state.USER = { email: 'k@x.co' };
});

describe('syncConsent', () => {
  it('copies a saved server choice into a fresh browser so the question is not asked again', async () => {
    vi.spyOn(APIRequest, 'request').mockResolvedValue({ data: { responseCode: 100, consent: { status: 'granted', at: '2026-11-01T10:00:00Z', version: act.NOTICE_VERSION } } });
    expect(act.consentState()).toBe('unset');
    expect(await act.syncConsent()).toBe('granted');
  });
  it('stays unset when the server has no choice yet', async () => {
    vi.spyOn(APIRequest, 'request').mockResolvedValue({ data: { responseCode: 100, consent: null } });
    expect(await act.syncConsent()).toBe('unset');
  });
});
