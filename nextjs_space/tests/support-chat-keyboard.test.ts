import assert from 'node:assert/strict';
import type { KeyboardEvent } from 'react';
import { handleTeamMessageKeyDown } from '../components/support/member-support-panel';

type Event = KeyboardEvent<HTMLTextAreaElement>;
function check(overrides: Partial<Event>, expectedSends: number, expectedPrevented: boolean) {
  let sends = 0;
  let prevented = false;
  const event = {
    key: 'Enter', shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, repeat: false,
    nativeEvent: { isComposing: false, keyCode: 13 },
    preventDefault() { prevented = true; },
    ...overrides,
  } as Event;
  handleTeamMessageKeyDown(event, async () => { sends += 1; });
  assert.equal(sends, expectedSends);
  assert.equal(prevented, expectedPrevented);
}

check({}, 1, true);
check({ shiftKey: true }, 0, false); // Preserve the textarea's native newline.
check({ key: 'a' }, 0, false);
check({ ctrlKey: true }, 0, false);
check({ altKey: true }, 0, false);
check({ metaKey: true }, 0, false);
check({ repeat: true }, 0, true); // Holding Enter must not send again.
check({ nativeEvent: { isComposing: true, keyCode: 13 } as globalThis.KeyboardEvent }, 0, false);
check({ nativeEvent: { isComposing: false, keyCode: 229 } as globalThis.KeyboardEvent }, 0, false);
console.log('PASS: team-chat Enter dispatches send; Shift+Enter preserves newlines; other keys, modifiers, held keys and IME composition do not send.');
