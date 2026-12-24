from pathlib import Path
root=Path(__file__).resolve().parents[1]
p=root/'lib/browser-vision/computer-use-engine.ts'
s=p.read_text()
a=s.index('// Provider-neutral tools.');b=s.index('export function completeComputerTool')
protocol=s[a:b].replace("RemoteAction", "ComputerAction")
protocol=protocol.replace("// Provider-neutral tools. The configured gateway uses the OpenAI-compatible envelope;\n// native Anthropic/Gemini envelopes normalize at this boundary, never in the driver.","// Provider-neutral actions and provider-envelope conversion. No execution-driver imports.")
protocol=protocol.replace("const empty=z.object({}).strict();", "const empty=z.object({}).strict();\nconst target=z.string().regex(/^\\[data-np-browser-id=\"\\d+\"\\]$/);")
protocol=protocol.replace("  screenshot:empty,", "  browser_inspect:empty,browser_click:z.object({target}).strict(),browser_type:z.object({target,text:z.string().min(1).max(3000)}).strict(),browser_select:z.object({target,label:z.string().min(1).max(3000)}).strict(),\n  screenshot:empty,")
protocol=protocol.replace("  screenshot:{},", "  browser_inspect:{},browser_click:{target:{type:'string',pattern:'^\\\\[data-np-browser-id=\"[0-9]+\"\\\\]$'}},browser_type:{target:string(100),text:string(3000)},browser_select:{target:string(100),label:string(3000)},\n  screenshot:{},")
protocol=protocol.replace("{left_click:'click'", "{browser_inspect:'inspect_page',browser_click:'click_element',browser_type:'type_text',browser_select:'select_option',left_click:'click'")
protocol=protocol.replace("value:i.text||i.key||i.expected_text", "target:i.target,value:i.text||i.key||i.expected_text||i.label")
protocol += "\nexport function toolsForMode(mode:ComputerMode='visual') {\n const native=new Set(['browser_inspect','browser_click','browser_type','browser_select','navigate','back','forward','screenshot','get_viewport','wait','verify','finish','ask_user']);\n return computerToolDefinitions.filter(t=>mode==='browser'?native.has(t.function.name):!t.function.name.startsWith('browser_'));\n}\n"
(root/'lib/browser-vision/computer-protocol.ts').write_text("import { z } from 'zod';\nimport type { BrowserSnapshot } from './screenshot-contract';\nimport type { ComputerAction, ComputerMode } from './computer-driver';\n\n"+protocol)
s="import { provider } from './provider';\nimport { calibratedObservation, COMPUTER_CALIBRATION_GUIDANCE } from './computer-calibration';\nimport type { ComputerAction, ComputerSessionState } from './computer-driver';\nimport type { BrowserSnapshot } from './screenshot-contract';\nimport { normalizeToolCalls, toolResult, toBrowserAction, toolsForMode } from './computer-protocol';\nexport { computerTools, computerToolDefinitions, normalizeToolCalls, toolResult, toBrowserAction } from './computer-protocol';\nexport type { ToolCall } from './computer-protocol';\n\n"+s[b:]
s=s.replace('s:RemoteBrowser','s:ComputerSessionState').replace('Promise<RemoteAction>','Promise<ComputerAction>')
s=s.replace("  // Drop complete call/result pairs only. Keep the current screenshot in each new request.\n  if(s.toolHistory.length>20)s.toolHistory=s.toolHistory.slice(-20);", "  // Preserve every completed call/result pair for the bounded task (maximum 25 steps).")
s=s.replace('tools:computerToolDefinitions','tools:toolsForMode(s.mode)')
s=s.replace('Use computer-use tools on the supplied real browser screenshot.', "${s.mode==='browser'?'Use the browser-native tools on observed element targets, with the screenshot as complementary evidence. Never invent an element target; inspect first.':'Use visual computer-use tools on the supplied real browser screenshot. The protocol is independent of the execution driver.'}")
s=s.replace('observation:calibratedObservation(observation,frame)',"observation:s.mode==='browser'?observation:calibratedObservation(observation,frame)")
p.write_text(s)
p=root/'lib/browser-vision/remote-browser.ts';s=p.read_text();start=s.index('export type RemoteAction =');end=s.index('\nexport type PendingAction',start)
s=s[:start]+"export type RemoteAction = import('./computer-driver').ComputerAction;"+s[end:]
s=s.replace("goal: string; steps:","mode?: import('./computer-driver').ComputerMode; goal: string; steps:")
s=s.replace("if (a.tool === 'inspect_page') { await inspectRemote(s); return 'Fresh page inspection completed'; }","if (a.tool === 'inspect_page') return JSON.stringify(await inspectRemote(s));")
p.write_text(s)
p=root/'lib/browser-vision/remote-execution.ts';s=p.read_text();s="import { chromiumComputerDriver } from './chromium-computer-driver';\n"+s
s=s.replace("  s.loop = (async()=>{", "  const driver=chromiumComputerDriver(s);\n  s.loop = (async()=>{")
s=s.replace("  await authorizeRemote(s);\n  if(command", "  await authorizeRemote(s);\n  const driver=chromiumComputerDriver(s);\n  if(command")
s=s.replace('await inspectRemote(s)','await driver.inspect()').replace('await remoteFrame(s,true)','await driver.screenshot(true)').replace('await remoteFrame(s)','await driver.screenshot()')
s=s.replace('()=>remoteFrame(s,true)','()=>driver.screenshot(true)').replace('s.page.url()','driver.currentUrl()')
s=s.replace('assertSnapshot(s,','driver.assertSnapshot(').replace('needsApproval(s,a)','driver.requiresApproval(a)').replace('targetIdentity(s,a.target)','driver.targetIdentity(a.target)').replace('targetIdentity(s,pending.action.target)','driver.targetIdentity(pending.action.target)').replace('actRemote(s,a)','driver.execute(a)').replace('actRemote(s,pending.action)','driver.execute(pending.action)')
p.write_text(s)
p=root/'app/api/agent/browser-input/route.ts';s=p.read_text();s=s.replace("import { getRemote, executeHumanAction, assertSnapshot, remoteFrame, withRemotePage }", "import { getRemote, withRemotePage }")
s=s.replace("import { BoundInputSchema", "import { chromiumComputerDriver } from '@/lib/browser-vision/chromium-computer-driver';\nimport { BoundInputSchema")
s=s.replace("    await authorizeRemote(s);", "    await authorizeRemote(s);\n    const driver=chromiumComputerDriver(s);",1).replace('assertSnapshot(s,screenshotId,sequence)','driver.assertSnapshot(screenshotId,sequence)').replace('executeHumanAction(s,event)','driver.input(event)').replace('remoteFrame(s)','driver.screenshot()')
p.write_text(s)
