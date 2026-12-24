from pathlib import Path
root=Path('/home/ubuntu/worktrees/106cee05f0/marketing_app/nextjs_space')
p=root/'lib/browser-vision/remote-execution.ts';s=p.read_text()
s=s.replace("import { provider, textModel, imageModel }", "import { provider, imageModel }")
s=s.replace("import { REMOTE_ACTIONS } from './remote-tools';", "import { REMOTE_ACTIONS } from './remote-tools';\nimport { ScreenshotConflict } from './screenshot-contract';")
s=s.replace("text:z.string().max(1000).optional()", "text:z.string().max(1000).optional(), x:z.number().finite().min(0).max(4096).optional(), y:z.number().finite().min(0).max(4096).optional(), endX:z.number().finite().min(0).max(4096).optional(), endY:z.number().finite().min(0).max(4096).optional(), deltaX:z.number().finite().min(-2000).max(2000).optional(), deltaY:z.number().finite().min(-2000).max(2000).optional(), width:z.number().int().positive().max(4096).optional(), height:z.number().int().positive().max(4096).optional(), duration:z.number().int().min(0).max(2000).optional()")
s=s.replace("['click_element','type_text','select_option'].includes(a.tool)", "['click_element','type_text','select_option','click','double_click','right_click','drag','press_key'].includes(a.tool)")
s=s.replace('const model = await textModel();','const model = await imageModel();')
s=s.replace('let observation;','let observation, frame;')
s=s.replace('observation = await withRemotePage(s,()=>inspectRemote(s));','({observation, frame} = await withRemotePage(s,async()=>({observation:await inspectRemote(s),frame:await remoteFrame(s)})));')
s=s.replace("catch { if(s.status", "catch (error) { if(error instanceof ScreenshotConflict){s.steps++;continue;} if(s.status",1)
s=s.replace('Operate a separate Chromium browser through the trusted adapter.', 'Operate this real Chromium session using the supplied current screenshot and discrete actions. Coordinates x/y/endX/endY are screenshot pixels, not normalized units. Use click, double_click, right_click, move_mouse, drag, scroll(deltaX/deltaY), type_text(value into focused field), press_key(value such as Enter or Control+A), navigate_browser(url), back, forward, wait(duration <=2000 ms), screenshot, zoom(x,y,width,height), get_page_state. DOM selectors are optional helpers. Every decision is bound by the server to this screenshot. Use one action per response, example {"tool":"click","x":120,"y":80}.')
s=s.replace("{role:'user',content:JSON.stringify({task:s.goal,step:s.steps,lastResult:s.lastResult,observation})}", "{role:'user',content:[{type:'text',text:JSON.stringify({task:s.goal,step:s.steps,lastResult:s.lastResult,userChanges:s.userChanges||[],observation,screenshot:{id:frame.screenshot_id,sequence:frame.sequence_number,width:frame.width,height:frame.height,tab:frame.tab_id}})},{type:'image_url',image_url:{url:frame.image}},...(s.zoomImage?[{type:'text',text:'Zoom detail: '+s.zoomImage.region},{type:'image_url',image_url:{url:s.zoomImage.image}}]:[])]}")
s=s.replace("const a: RemoteAction = RemoteActionSchema.parse(JSON.parse(reply.choices?.[0]?.message?.content || '{}')); s.steps++;", "const a: RemoteAction = {...RemoteActionSchema.parse(JSON.parse(reply.choices?.[0]?.message?.content || '{}')),screenshotId:frame.screenshot_id,sequence:frame.sequence_number}; s.steps++; s.zoomImage=undefined;\n        try { assertSnapshot(s,frame.screenshot_id,frame.sequence_number); } catch { s.lastResult='Screenshot changed while deciding. Reinspect; no action executed.'; continue; }")
a=s.index("        if(a.tool==='look_at_screen'){");b=s.index('        if(needsApproval',a)
s=s[:a]+"        if(a.tool==='look_at_screen'||a.tool==='screenshot'){await withRemotePage(s,()=>remoteFrame(s,true));s.lastResult='Fresh screenshot captured.';continue;}\n"+s[b:]
s=s.replace('s.pending={id:crypto.randomUUID(),action:a,', 's.pending={id:crypto.randomUUID(),screenshotId:frame.screenshot_id,sequence:frame.sequence_number,action:a,')
s=s.replace('recordResult(s,a,await actRemote(s,a));return true;', "assertSnapshot(s,frame.screenshot_id,frame.sequence_number);s.lastActionId=crypto.randomUUID();recordResult(s,a,await actRemote(s,a));invalidateSnapshot(s);await remoteFrame(s).catch(()=>{});return true;")
s=s.replace("await withRemotePage(s,async()=>{await releaseRemoteInput(s);});", "await withRemotePage(s,async()=>{await releaseRemoteInput(s);await remoteFrame(s,true);});")
s=s.replace("await releaseRemoteInput(s);await inspectRemote(s);", "await releaseRemoteInput(s);await inspectRemote(s);await remoteFrame(s,true);")
s=s.replace("if(pending.url!==s.page.url()", "if(pending.screenshotId)assertSnapshot(s,pending.screenshotId,pending.sequence!);\n        if(pending.url!==s.page.url()")
s=s.replace("try {recordResult(s,pending.action,await actRemote(s,pending.action));}", "try {s.lastActionId=crypto.randomUUID();recordResult(s,pending.action,await actRemote(s,pending.action));invalidateSnapshot(s);await remoteFrame(s).catch(()=>{});}")
p.write_text(s)
p=root/'lib/browser-vision/remote-browser.ts';s=p.read_text()
s=s.replace('  inputReceipts?:', "  zoomImage?: {image:string;region:string};\n  inputReceipts?:")
s=s.replace("import { ScreenshotConflict,", "import { BrowserInputSchema, ScreenshotConflict,")
needle="export async function actRemote(s: RemoteBrowser, a: RemoteAction) {\n  await safePage(s);"
s=s.replace(needle,needle+'''
  if (a.screenshotId) assertSnapshot(s,a.screenshotId,a.sequence!);
  if (a.tool === 'zoom') {
    const f = s.snapshot!, x = a.x || 0, y = a.y || 0, width = a.width || 0, height = a.height || 0;
    if (!width || !height || x+width>f.width || y+height>f.height) throw new Error('Invalid zoom region');
    const { default: sharp } = await import('sharp');
    const image = await sharp(Buffer.from(f.image.split(',')[1],'base64')).extract({left:Math.floor(x),top:Math.floor(y),width,height}).resize({width:Math.min(width*2,1280)}).jpeg().toBuffer();
    s.zoomImage={image:'data:image/jpeg;base64,'+image.toString('base64'),region:JSON.stringify({x,y,width,height,screenshotId:f.screenshot_id,coordinates:'Use original full-viewport coordinates for subsequent actions'})};
    return 'Zoomed the masked screenshot region';
  }
  if (a.tool === 'get_page_state') return JSON.stringify({url:s.snapshot?.url,title:s.snapshot?.page_title,tab:s.snapshot?.tab_id});
  if (a.tool === 'wait') { await s.page.waitForTimeout(a.duration ?? 300); return 'Bounded wait completed'; }
  if (['click','double_click','right_click','move_mouse','drag','press_key','scroll','back','forward'].includes(a.tool) || (a.tool==='type_text'&&!a.target)) {
    const kind = ['double_click','right_click'].includes(a.tool)?'click':a.tool;
    const event=BrowserInputSchema.parse({kind,x:a.x,y:a.y,endX:a.endX,endY:a.endY,deltaX:a.deltaX||0,deltaY:a.deltaY||0,key:a.value,text:a.value,button:a.tool==='right_click'?'right':'left',clickCount:a.tool==='double_click'?2:1});
    await executeHumanAction(s,event,'agent'); return 'Browser action executed; inspect the updated screenshot and verify the result';
  }''')
p.write_text(s)
