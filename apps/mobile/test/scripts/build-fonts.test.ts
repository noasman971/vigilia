// Police des signes et table des chasses : les fichiers versionnés sont ceux que rendent les scripts.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

test.each(['build-signs-font.mjs', 'build-font-metrics.mjs'])(
  '%s --check',
  (name) => {
    const script = fileURLToPath(new URL(`../../scripts/${name}`, import.meta.url));
    const { status, stderr } = spawnSync(process.execPath, [script, '--check'], { encoding: 'utf8' });
    expect(status, stderr).toBe(0);
  },
  60_000,
);
