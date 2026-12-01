// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/utils/APIRequest.js', () => ({ default: { request: vi.fn() } }));
vi.mock('../src/config/ConfigAPIURL.js', () => ({ default: new Proxy({}, { get: (_, k) => `/api/${String(k)}` }) }));
vi.mock('../src/config/LocalStorage.js', () => ({ default: { isLoggedIn: () => true } }));
vi.mock('../src/utils/router.js', () => ({ go: vi.fn() }));
vi.mock('../src/components/Toasts/toast.js', () => ({ toast: vi.fn() }));
vi.mock('../src/utils/state.js', () => ({ state: { USER: { _id: 'u1' } } }));

import APIRequest from '../src/utils/APIRequest.js';
import { go } from '../src/utils/router.js';
import { toast } from '../src/components/Toasts/toast.js';
import { bellHTML, paintBell, refreshNotifs, openNotif, markAllNotifs, stopNotifs, toggleNotifs, closeNotifs } from '../src/utils/notifications.js';

const list = (items) => ({ data: { responseCode: 100, notifications: items, unread: items.filter(n => !n.read).length } });
const n = (id, over = {}) => ({ _id: id, title: 'T' + id, message: 'm', read: false, tone: 'info', link: '#/dashboard', createdAt: new Date().toISOString(), ...over });

beforeEach(() => {
  stopNotifs(); closeNotifs();
  vi.clearAllMocks();
  document.body.innerHTML = `<div id="authbox"></div>`;
});

describe('notification bell', () => {
  it('blinks (has-new) with a count when something is unread, and is calm when all read', async () => {
    APIRequest.request.mockResolvedValueOnce(list([n('a'), n('b', { read: true })]));
    await refreshNotifs();
    document.querySelector('#authbox').innerHTML = bellHTML();
    expect(document.querySelector('#bell').classList.contains('has-new')).toBe(true);
    expect(document.querySelector('#bellN').textContent).toBe('1');
    APIRequest.request.mockResolvedValueOnce(list([n('a', { read: true })]));
    await refreshNotifs(); paintBell();
    expect(document.querySelector('#bell').classList.contains('has-new')).toBe(false);
    expect(document.querySelector('#bellN').hidden).toBe(true);
  });

  it('shows a toast only for notifications that arrive after the first load', async () => {
    APIRequest.request.mockResolvedValueOnce(list([n('a')]));
    await refreshNotifs();
    expect(toast).not.toHaveBeenCalled();
    APIRequest.request.mockResolvedValueOnce(list([n('b', { title: 'Approved' }), n('a')]));
    await refreshNotifs();
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast.mock.calls[0][0]).toBe('Approved');
  });

  it('opening one marks it read on the server and follows its link', async () => {
    APIRequest.request.mockResolvedValueOnce(list([n('a', { link: '#/admin' })]));
    await refreshNotifs();
    document.querySelector('#authbox').innerHTML = bellHTML();
    APIRequest.request.mockResolvedValue({ data: { responseCode: 100, unread: 0 } });
    await openNotif('a', '#/admin');
    const call = APIRequest.request.mock.calls.find(c => c[1].includes('Read'));
    expect(JSON.parse(call[2])).toEqual({ ids: ['a'] });
    expect(go).toHaveBeenCalledWith('#/admin');
    expect(document.querySelector('#bell').classList.contains('has-new')).toBe(false);
  });

  it('mark all as read clears the count', async () => {
    APIRequest.request.mockResolvedValueOnce(list([n('a'), n('b')]));
    await refreshNotifs();
    document.querySelector('#authbox').innerHTML = bellHTML();
    APIRequest.request.mockResolvedValue({ data: { responseCode: 100, unread: 0 } });
    await markAllNotifs();
    expect(document.querySelector('#bellN').hidden).toBe(true);
  });

  it('the panel opens under the bell and lists the items', async () => {
    APIRequest.request.mockResolvedValue(list([n('a'), n('b', { read: true })]));
    await refreshNotifs();
    document.querySelector('#authbox').innerHTML = bellHTML();
    toggleNotifs();
    expect(document.querySelectorAll('#notifPop .notif').length).toBe(2);
    expect(document.querySelectorAll('#notifPop .notif.unread').length).toBe(1);
    toggleNotifs();
    expect(document.querySelector('#notifPop')).toBeNull();
  });
});
