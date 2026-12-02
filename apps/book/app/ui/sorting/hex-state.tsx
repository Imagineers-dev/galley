// Whether meetings can arrive on this computer: Galley listening to Hex, Hex not running or not installed, and whether
// the sorting agent has its key. What to do is said in a line, with the command.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { galleyHome } from '../../../bin/galley-config.mjs';
import { hexState } from '../../../lib/server/hex-listener';
import { Section } from '../parts/section';
import { Meta } from '../parts/text';

const SAID = {
  listening: 'Galley is listening to Hex: a meeting arrives here within seconds of Stop.',
  'not-running': 'Hex is not running on this computer, so no meeting can arrive. Open Hex; Galley connects by itself and catches up.',
  'not-installed': 'Hex is not installed on this computer. Run pnpm galley:hex in Galley\'s folder to set up meetings.',
  off: 'Galley is not listening for meetings (GALLEY_HEX=off).',
} as const;

export function HexState() {
  const state = hexState();
  const sorterKey = existsSync(join(galleyHome(), 'agents', 'sorter.token'));
  return (
    <Section title="On this computer" tone={state === 'listening' ? undefined : 'waiting'}>
      <Meta>{SAID[state]}</Meta>
      {state !== 'not-installed' && !sorterKey && <Meta>The sorting agent has no key on this computer yet. Run pnpm galley:hex in Galley&apos;s folder.</Meta>}
    </Section>
  );
}
