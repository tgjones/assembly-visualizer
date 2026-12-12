import { describe, expect, it } from 'vitest';
import { decodeShare, encodeCode, shareHash } from './share';

describe('share links', () => {
  it('keep the code and the step', async () => {
    expect(await decodeShare('#' + shareHash(await encodeCode('ret'), 12))).toEqual({ code: 'ret', step: 12 });
  });

  it('have no step at the start of the program', async () => {
    const link = shareHash(await encodeCode('ret'), 0);
    expect(link).not.toContain('step');
    expect(await decodeShare(link)).toEqual({ code: 'ret' });
  });
});
