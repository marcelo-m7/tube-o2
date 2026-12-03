import { describe, expect, it, vi } from 'vitest';
import { observeWaitingUpdate } from '@/shared/lib/pwaLifecycle';

function worker(state: ServiceWorkerState) {
  return Object.assign(new EventTarget(), { state, postMessage: vi.fn() });
}

function fixture() {
  const registration = Object.assign(new EventTarget(), {
    active: null as ReturnType<typeof worker> | null,
    waiting: null as ReturnType<typeof worker> | null,
    installing: null as ReturnType<typeof worker> | null,
  });
  const container = new EventTarget();
  const onChange = vi.fn();
  const observe = () => observeWaitingUpdate(
    registration as unknown as ServiceWorkerRegistration,
    container as unknown as ServiceWorkerContainer,
    onChange,
  );
  return { registration, container, onChange, observe };
}

describe('safe service worker lifecycle', () => {
  it('does not announce an initial installation as an update', () => {
    const { registration, onChange, observe } = fixture();
    const installing = worker('installing');
    registration.installing = installing;
    const dispose = observe();
    installing.state = 'installed';
    registration.waiting = installing;
    installing.dispatchEvent(new Event('statechange'));
    expect(onChange.mock.calls).toEqual([[false]]);
    expect(installing.postMessage).not.toHaveBeenCalled();
    dispose();
  });

  it('detects an already waiting update without triggering activation', () => {
    const { registration, onChange, observe } = fixture();
    registration.active = worker('activated');
    const waiting = worker('installed');
    registration.waiting = waiting;
    const dispose = observe();
    expect(onChange.mock.calls).toEqual([[true]]);
    expect(waiting.postMessage).not.toHaveBeenCalled();
    dispose();
  });

  it('announces new waiting versions once and clears the notice on controller change', () => {
    const { registration, container, onChange, observe } = fixture();
    registration.active = worker('activated');
    const dispose = observe();
    const next = worker('installing');
    registration.installing = next;
    registration.dispatchEvent(new Event('updatefound'));
    next.state = 'installed';
    registration.waiting = next;
    next.dispatchEvent(new Event('statechange'));
    next.dispatchEvent(new Event('statechange'));
    expect(onChange.mock.calls).toEqual([[false], [true]]);
    expect(next.postMessage).not.toHaveBeenCalled();
    registration.waiting = null;
    container.dispatchEvent(new Event('controllerchange'));
    expect(onChange.mock.calls).toEqual([[false], [true], [false]]);
    dispose();
    registration.waiting = next;
    next.dispatchEvent(new Event('statechange'));
    container.dispatchEvent(new Event('controllerchange'));
    expect(onChange).toHaveBeenCalledTimes(3);
  });
});
