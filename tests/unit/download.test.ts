// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadText } from '../../src/lib/download';

describe('downloadText', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('saves the text through a temporary object URL', () => {
    const create = vi.fn(() => 'blob:brief');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    downloadText('project-brief.txt', 'hello');
    expect(create).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledWith('blob:brief');
  });
});
