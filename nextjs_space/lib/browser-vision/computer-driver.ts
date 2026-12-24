import type { BrowserSnapshot, BrowserInput } from './screenshot-contract';
import type { REMOTE_ACTIONS } from './remote-tools';

/** Application protocol: no browser library or provider SDK types cross this port. */
export type ComputerMode = 'visual' | 'browser';
export type ComputerAction = {
  tool: typeof REMOTE_ACTIONS[number]; target?: string; value?: string; url?: string; text?: string;
  x?: number; y?: number; endX?: number; endY?: number; deltaX?: number; deltaY?: number;
  width?: number; height?: number; duration?: number; screenshotId?: string; sequence?: number;
};
export type ComputerObservation = {
  text: string;
  elements: Array<{target:string;role:string;name:string;type:string|null;focused:boolean;bounds:{x:number;y:number;width:number;height:number}}>;
};
export interface ComputerSessionState {
  goal:string; steps:number; lastResult:string; mode?:ComputerMode;
  snapshot?:BrowserSnapshot; toolHistory?:any[];
  pendingTool?:import('./computer-protocol').ToolCall;
  modelUsage?:{input:number;output:number;calls:number};
  userChanges?:string[]; zoomImage?:{image:string;region:string};
}
/** The host authenticates, serializes and leases actions before invoking this driver. */
export interface ComputerExecutionDriver {
  readonly kind:string;
  readonly sessionId:string;
  screenshot(force?:boolean):Promise<BrowserSnapshot>;
  inspect():Promise<ComputerObservation>;
  execute(action:ComputerAction):Promise<string>;
  input(event:BrowserInput):Promise<unknown>;
  requiresApproval(action:ComputerAction):boolean;
  targetIdentity(target?:string):Promise<string>;
  assertSnapshot(id:string,sequence:number):BrowserSnapshot;
  currentUrl():string;
}
