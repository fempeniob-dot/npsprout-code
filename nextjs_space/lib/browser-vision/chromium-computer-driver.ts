import type { ComputerExecutionDriver } from './computer-driver';
import { actRemote, assertSnapshot, executeHumanAction, inspectRemote, needsApproval, remoteFrame, targetIdentity, type RemoteBrowser } from './remote-browser';

/** Initial driver for both visual input and browser-native operations.
 * A future desktop driver implements the same port; the planner/protocol stay unchanged.
 * This adapter owns no second session. All operations use the member's existing context.
 */
export function chromiumComputerDriver(session:RemoteBrowser):ComputerExecutionDriver {
  return {
    kind:'chromium',sessionId:session.id,
    screenshot:force=>remoteFrame(session,force),
    inspect:()=>inspectRemote(session),
    execute:action=>actRemote(session,action),
    input:event=>executeHumanAction(session,event,'user'),
    requiresApproval:action=>needsApproval(session,action),
    targetIdentity:target=>targetIdentity(session,target),
    assertSnapshot:(id,sequence)=>assertSnapshot(session,id,sequence),
    currentUrl:()=>session.page.url(),
  };
}
