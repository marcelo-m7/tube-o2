import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { ConnectivityNotice } from '@/components/ConnectivityNotice';

const mocks = vi.hoisted(() => ({ warning: vi.fn(), info: vi.fn(), dismiss: vi.fn() }));
vi.mock('@/shared/lib/notify', () => ({ notify: mocks }));

let online = true;
function changeNetwork(next: boolean) {
  act(() => {
    online = next;
    window.dispatchEvent(new Event(next ? 'online' : 'offline'));
  });
}

beforeEach(() => {
  online = true;
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
  vi.clearAllMocks();
});
afterEach(() => vi.restoreAllMocks());

describe('browser connectivity notices', () => {
  it('does not announce success on initial online load and deduplicates network events', () => {
    renderWithProviders(<ConnectivityNotice />);
    expect(mocks.info).not.toHaveBeenCalled();
    expect(mocks.warning).not.toHaveBeenCalled();
    changeNetwork(false);
    changeNetwork(false);
    expect(mocks.warning).toHaveBeenCalledTimes(1);
    expect(mocks.warning).toHaveBeenCalledWith("You're offline", expect.objectContaining({ id: 'o2-connectivity-offline', duration: Infinity }));
    changeNetwork(true);
    changeNetwork(true);
    expect(mocks.dismiss).toHaveBeenCalledWith('o2-connectivity-offline');
    expect(mocks.info).toHaveBeenCalledTimes(1);
    expect(mocks.info).toHaveBeenCalledWith('Network connection restored', expect.objectContaining({ id: 'o2-connectivity-restored' }));
  });

  it('handles an initially offline browser and removes notices and listeners on unmount', () => {
    online = false;
    const view = renderWithProviders(<ConnectivityNotice />);
    expect(mocks.warning).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(mocks.dismiss).toHaveBeenCalledWith('o2-connectivity-offline');
    expect(mocks.dismiss).toHaveBeenCalledWith('o2-connectivity-restored');
    changeNetwork(true);
    expect(mocks.info).not.toHaveBeenCalled();
  });
});
