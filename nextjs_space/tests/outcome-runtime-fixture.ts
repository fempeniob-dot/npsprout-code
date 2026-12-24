import { runBrowserTask } from '../lib/browser-vision/runtime';
const w = window as any;
w.startOutcomeTest = (task: string) => {
  w.testHandle = runBrowserTask({ task, agentId:'team-maildred', maxSteps:12 });
  w.testHandle.done.then((result: unknown) => { w.testResult = result; });
};
w.fixtureReady = true;
