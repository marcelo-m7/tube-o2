import { beforeEach, describe, expect, it, vi } from 'vitest';
import { notify } from './notify';
const mocks = vi.hoisted(() => ({success:vi.fn(),error:vi.fn(),info:vi.fn(),warning:vi.fn(),loading:vi.fn(),dismiss:vi.fn(),promise:vi.fn()}));
vi.mock('sonner', () => ({toast:mocks}));
beforeEach(()=>vi.clearAllMocks());
describe('notification policy', () => {
  it('gives errors longer reading time than successes', () => {
    notify.success('Saved');
    notify.error('Could not save');
    expect(mocks.success).toHaveBeenCalledWith('Saved',expect.objectContaining({duration:4000}));
    expect(mocks.error).toHaveBeenCalledWith('Could not save',expect.objectContaining({duration:7000}));
  });
  it('allows actionable notices enough time and forwards stable IDs', () => {
    const action={label:'Retry',onClick:vi.fn()};
    notify.warning('Try again',{id:'collection-retry',action});
    expect(mocks.warning).toHaveBeenCalledWith('Try again',expect.objectContaining({id:'collection-retry',action,duration:8000}));
    notify.info('Custom',{duration:12000});
    expect(mocks.info).toHaveBeenCalledWith('Custom',expect.objectContaining({duration:12000}));
  });
  it('dismisses only the requested notification even when the ID is zero', () => {
    notify.dismiss(0);
    expect(mocks.dismiss).toHaveBeenCalledWith(0);
  });
  it('dismisses an individual loading notification', () => {
    mocks.loading.mockReturnValue('job');
    notify.loading('Working',{id:'job'})();
    expect(mocks.loading).toHaveBeenCalledWith('Working',expect.objectContaining({id:'job'}));
    expect(mocks.dismiss).toHaveBeenCalledWith('job');
  });
});
