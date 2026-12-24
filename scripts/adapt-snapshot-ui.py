from pathlib import Path
root=Path('/home/ubuntu/worktrees/106cee05f0/marketing_app/nextjs_space')
p=root/'components/ai-team/embedded-live-feed.tsx';s=p.read_text()
s=s.replace("import { HumanIdleResume }", "import { BrowserSnapshotControls, SnapshotPointer } from './browser-snapshot-controls';\nimport RemoteBrowserLauncher from './remote-browser-launcher';\nimport { panelToImage, type BrowserSnapshot, type BrowserInput } from '@/lib/browser-vision/screenshot-contract';\nimport { HumanIdleResume }")
s=s.replace("type StreamFrame = { image: string; at: number; width?: number; height?: number; cursor?: FeedCursor };", "type StreamFrame = BrowserSnapshot;")
s=s.replace('useInteractiveStream','useSnapshotUpdates').replace('/** Streams privacy-masked captures; capture throughput varies with the page. */','/** Discrete screenshot updates, not a continuous video stream. */')
s=s.replace("const [frame, setFrame] = useState<{ image: string; at: number; width?:number; height?:number } | null>(null);", "const [frame, setFrame] = useState<(Partial<BrowserSnapshot> & {image:string;at:number}) | null>(null);\n  const currentFrame = useRef<Partial<BrowserSnapshot>|null>(null);\n  const acceptFrame = (f: BrowserSnapshot) => { currentFrame.current=f; setFrame(f); setCursor(f.cursor||null); };\n  const [inputBusy,setInputBusy]=useState(false);\n  const pointerStart=useRef<{x:number;y:number;screenshotId:string;sequence:number;panelPoint:{x:number;y:number}}|null>(null);")
s=s.replace("setCursor(null); setConnection(null);", "currentFrame.current=null; setCursor(null); setConnection(null);")
s=s.replace("if(Date.now()-streamAt.current<4000)return; // real-time stream is delivering frames", "// Polling retrieves the cached current screenshot; it does not schedule captures.")
s=s.replace("setFrame({image:f.image,at:f.at,width:f.width,height:f.height});setCursor(f.cursor||null);", "acceptFrame(f);")
s=s.replace("setFrame({ image: f.image, at: f.at, width: f.width, height: f.height }); setCursor(f.cursor || null);", "acceptFrame(f);")
s=s.replace("const live = !!frame && now - frame.at < LIVE_FEED_STALE_MS;", "const live = !!frame && (session?.adapter==='headless' ? !!connection : now - frame.at < LIVE_FEED_STALE_MS);")
a=s.index('  function sendInput(');b=s.index('  async function toggleTakeover()',a)
s=s[:a]+'''  async function refreshScreenshot() {
    if(!session)return;
    try { const f=await postJson('/api/agent/browser',{action:'frame',refresh:true,executionId:session.executionId,agentId:copilotId,viewerPage:location.pathname}); if(f.image){acceptFrame(f);setNotice('');} }
    catch {setNotice('Screenshot could not refresh. No browser action was repeated.');}
  }
  function sendInput(event: BrowserInput, basis?: {screenshotId:string;sequence:number;panelPoint?:{x:number;y:number}}) {
    if(!session||!interactive||!live||shown!==null)return;
    if(inputCount.current>=20){setNotice('Wait for the current browser action to finish.');return;}
    idleResume.current?.touch();
    const epoch=inputEpoch.current, original=currentFrame.current;
    inputCount.current++;setInputBusy(true);
    inputQueue.current=inputQueue.current.then(async()=>{
      if(epoch!==inputEpoch.current)return;
      // Coordinates stay bound to the image actually clicked; predictable keyboard actions
      // run serially against the acknowledged result of the preceding key.
      const f=['type_text','press_key'].includes(event.kind)?currentFrame.current:original;
      if(!f?.screenshot_id)return;
      const r=await postJson('/api/agent/browser-input',{executionId:session.executionId,agentId:copilotId,viewerPage:location.pathname,actionId:crypto.randomUUID(),screenshotId:basis?.screenshotId||f.screenshot_id,sequence:basis?.sequence||f.sequence_number,panelPoint:basis?.panelPoint,event},AbortSignal.timeout(15000));
      if(r.frame)acceptFrame(r.frame);else await refreshScreenshot();
      window.dispatchEvent(new CustomEvent('np:browser-activity'));
    }).catch(error=>{console.error('[browser/action]',error);inputEpoch.current++;idleResume.current?.disarm();setNotice('Action was not confirmed or the screenshot changed. Refresh before trying a new action; no retry was sent.');void refreshScreenshot();}).finally(()=>{inputCount.current--;if(!inputCount.current)setInputBusy(false);});
  }
'''+s[b:]
s=s.replace("setState(result.state); setInteractive(!returning);", "if(result.frame)acceptFrame(result.frame); setState(result.state); setInteractive(!returning);")
a=s.index('  const point = ');b=s.index('  const takeoverButton',a)
s=s[:a]+'''  const point = (e: {clientX:number;clientY:number;currentTarget:EventTarget}) => {
    const r=(e.currentTarget as HTMLElement).getBoundingClientRect();
    return panelToImage(e.clientX-r.left,e.clientY-r.top,{width:r.width,height:r.height},{width:frame?.width||1280,height:frame?.height||800});
  };
  const inputHandlers = interactive && live && shown===null ? {
    tabIndex:0,
    onPointerDown:(e:React.PointerEvent<HTMLDivElement>)=>{const p=point(e),f=currentFrame.current;if(!p||!f?.screenshot_id||inputCount.current)return;e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);const r=e.currentTarget.getBoundingClientRect();pointerStart.current={...p,screenshotId:f.screenshot_id,sequence:f.sequence_number!,panelPoint:{x:e.clientX-r.left,y:e.clientY-r.top}};idleResume.current?.hold('pointer');},
    onPointerUp:(e:React.PointerEvent<HTMLDivElement>)=>{const start=pointerStart.current,end=point(e);pointerStart.current=null;idleResume.current?.release('pointer');if(!start||!end)return;const drag=Math.hypot(start.x-end.x,start.y-end.y)>8;sendInput(drag?{kind:'drag',x:start.x,y:start.y,endX:end.x,endY:end.y}:{kind:'click',x:end.x,y:end.y,button:e.button===2?'right':e.button===1?'middle':'left',clickCount:1},start);},
    onPointerCancel:()=>{pointerStart.current=null;idleResume.current?.release('pointer');},
    onContextMenu:(e:React.MouseEvent<HTMLDivElement>)=>e.preventDefault(),
    onWheel:(e:React.WheelEvent<HTMLDivElement>)=>{const p=point(e);if(p&&!inputCount.current)sendInput({kind:'scroll',...p,deltaX:Math.max(-2000,Math.min(2000,e.deltaX)),deltaY:Math.max(-2000,Math.min(2000,e.deltaY))});},
    onKeyDown:(e:React.KeyboardEvent<HTMLDivElement>)=>{if(e.key==='F5'||e.key==='F12'||['Shift','Control','Meta','Alt'].includes(e.key))return;if((e.ctrlKey||e.metaKey)&&['r','w','t','l'].includes(e.key.toLowerCase()))return;e.preventDefault();idleResume.current?.hold(e.code);if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey)sendInput({kind:'type_text',text:e.key});else sendInput({kind:'press_key',key:(e.ctrlKey?'Control+':'')+(e.metaKey?'Meta+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'')+e.key});},
    onKeyUp:(e:React.KeyboardEvent<HTMLDivElement>)=>idleResume.current?.release(e.code),
  } : {tabIndex:-1};
  const toolbar=session?.adapter==='headless'&&<BrowserSnapshotControls frame={frame} enabled={interactive&&live} busy={inputBusy||!!pending} onAction={sendInput} onRefresh={()=>void refreshScreenshot()}/>;
'''+s[b:]
s=s.replace("'Hand back to agent' : 'Take over'", "'Return to Agent' : 'Take Control'")
s=s.replace("const strip = frames.length > 1", "const strip = session?.adapter!=='headless' && frames.length > 1")
s=s.replace('      <div data-feed-preview', '      {toolbar}\n      <div data-feed-preview',1)
s=s.replace('    <div data-feed-preview', '    {toolbar}\n    <div data-feed-preview',1) if False else s
# Insert full-size toolbar at the correct non-compact position.
needle='    <div data-feed-preview {...inputHandlers} style={{ ...(frame?.width'
s=s.replace(needle,'    {toolbar}\n'+needle)
# Replace both pointer overlays with letterbox-aware reusable component.
a=s.index('        {!replay && live && cursor');b=s.index('\n      </div>',a)
s=s[:a]+"        {!replay&&live&&cursor&&<SnapshotPointer cursor={cursor} width={frame?.width||1280} height={frame?.height||800}/>}"+s[b:]
a=s.index('      {live && cursor');b=s.index('\n      <span className=',a)
s=s[:a]+"      {!replay&&live&&cursor&&<SnapshotPointer cursor={cursor} width={frame?.width||1280} height={frame?.height||800}/>}"+s[b:]
s=s.replace("{streaming ? 'Live stream' : 'Images every few seconds'}", "{session.adapter==='headless'?'Screenshots after actions':'Periodic app screenshots'}")
s=s.replace("streaming ? 'LIVE · STREAM' : live ? 'LIVE · PERIODIC IMAGES' : 'NO LIVE IMAGE'", "live ? 'CURRENT SCREENSHOT' : 'NO SCREENSHOT'")
s=s.replace("streaming ? 'Masked live captures · Use Take over to click or type. Frame rate varies.' : 'Read-only view · Images refresh about every 3–8 seconds, not video.'", "session?.adapter==='headless' ? 'Still screenshots update after browser actions or page changes. No video stream.' : 'Signed-in app screenshots · No video stream.'")
s=s.replace('Live Feed','Browser Workspace').replace('live feed','browser workspace').replace('Waiting for a live frame','Waiting for a screenshot').replace("'● LIVE'", "'SCREENSHOT'")
s=s.replace('Real-time agent activity','Screenshots & verified actions')
s=s.replace('    {strip}\n    <div data-feed-current-action', "    {strip}\n    {!session&&team?.available&&<RemoteBrowserLauncher agents={[{id:copilotId,name}]} manual/>}\n    <div data-feed-current-action")
p.write_text(s)
p=root/'components/ai-team/workspace-client.tsx';s=p.read_text().replace('Live Feed','Browser Workspace');p.write_text(s)
p=root/'components/ai-team/remote-browser-launcher.tsx';s=p.read_text()
s=s.replace("({agents}:{agents:Array<{id:string;name:string}>})", "({agents,manual=false}:{agents:Array<{id:string;name:string}>;manual?:boolean})")
s=s.replace("useState('general')", "useState(agents[0]?.id||'general')")
s=s.replace('goal,origins:', 'goal,origins:')
s=s.replace('agentId,url,goal,edit,approved:true','agentId,url,goal,edit,approved:true,manual')
s=s.replace('Live Feed','Browser Workspace').replace('requested screenshots','screenshots after each browser action')
p.write_text(s)
p=root/'app/api/agent/browser/route.ts';s=p.read_text().replace("after(()=>runRemote(launched.session));", "if(b.manual===true) {launched.session.status='paused';} else after(()=>runRemote(launched.session));")
s=s.replace('return Response.json({ok:true,state:s.status}', 'return Response.json({ok:true,state:s.status,frame:s.snapshot}')
p.write_text(s)
