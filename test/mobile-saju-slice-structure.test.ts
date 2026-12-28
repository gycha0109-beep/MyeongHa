import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

async function readRepoFile(path: string) {
  return readFile(new URL(`../${path}`, import.meta.url), 'utf8');
}

describe('mobile M3-C Saju vertical slice structure', () => {
  it('keeps calculation behind services and does not invent interpretation in the screen', async () => {
    const screen = await readRepoFile('apps/mobile/src/app/(tabs)/reading/index.tsx');

    expect(screen).not.toContain('fetch(');
    expect(screen).not.toContain('SecureStore');
    expect(screen).toContain('mobileSajuServiceV1');
    expect(screen).toContain('loadMobileCurrentSajuV1');
    expect(screen).not.toContain('interpretationAuthorized: true');
  });

  it('renders birth date and four pillars first, with an opt-in element visualization', async () => {
    const screen = await readRepoFile('apps/mobile/src/app/(tabs)/reading/index.tsx');

    expect(screen).toContain('SajuPillarMorph');
    expect(screen).toContain('birthInput={viewModel.birthInput}');
    expect(screen).toContain('expanded={orbitOpen}');
    expect(screen).not.toContain('setExpanded');
    expect(screen).not.toContain('orbitOpen&&<ElementBalance');
    expect(screen).not.toContain('BirthSummaryCard');
  });

  it('keeps Face Reading nested under the same primary Saju tab', async () => {
    const tabs = await readRepoFile('apps/mobile/src/app/(tabs)/_layout.tsx');
    const face = await readRepoFile('apps/mobile/src/app/(tabs)/reading/face.tsx');

    expect(tabs).not.toContain('name="face"');
    expect(face).toContain('ReadingSubnav');
  });
});
