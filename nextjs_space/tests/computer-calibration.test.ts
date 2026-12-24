import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { openRemote, closeRemote, remoteFrame, inspectRemote, actRemote, invalidateSnapshot } from '../lib/browser-vision/remote-browser';
import { decideComputerAction, completeComputerTool } from '../lib/browser-vision/computer-use-engine';
import { imageModel } from '../lib/browser-vision/provider';
import { containRect, panelToImage, imageToViewport } from '../lib/browser-vision/screenshot-contract';
import { COMPUTER_CALIBRATION_VERSION, coordinateError, calibratedObservation } from '../lib/browser-vision/computer-calibration';
const output='../reference/visible-browser-kit/calibration';mkdirSync(output,{recursive:true});
let s:any;const results:any[]=[];let transforms=0,maxTransformError=0;
const targets=[{name:'Cedar',x:42,y:96,width:100,height:34},{name:'Maple',x:594,y:364,width:180,height:42},{name:'Willow',x:1100,y:696,width:120,height:30}];
async function main(){
 for(const viewport of [{width:1280,height:800},{width:960,height:720},{width:1440,height:900}])for(const panel of [{width:320,height:500},{width:700,height:250},{width:900,height:700}])for(const dpr of [1,2]){
  const image={width:viewport.width*dpr,height:viewport.height*dpr};const rect=containRect(panel,image);
  for(const q of [{x:.05,y:.05},{x:.5,y:.5},{x:.95,y:.95}]){const pixel=panelToImage(rect.left+rect.width*q.x,rect.top+rect.height*q.y,panel,image)!;const css=imageToViewport(pixel.x,pixel.y,image,viewport);const error=coordinateError(css,{x:viewport.width*q.x,y:viewport.height*q.y});maxTransformError=Math.max(maxTransformError,error);assert(error<0.000001);transforms++;}
 }
 s=await openRemote({id:'calibration-fixture',userId:'calibration-only',agentId:'team-sage',url:'https://example.com',origins:[],edit:true,goal:''});
 await s.page.setContent(`<style>body{margin:0;background:#f9faf7;font:18px sans-serif}button{position:absolute;background:#174b38;color:white;border:0;border-radius:6px;font:16px sans-serif}h1{margin:24px}#result{position:absolute;top:755px;left:35px}</style><h1>Coordinate calibration — synthetic targets</h1>${targets.map(t=>`<button style="left:${t.x}px;top:${t.y}px;width:${t.width}px;height:${t.height}px" onclick="document.querySelector('#result').textContent='${t.name} selected'">${t.name}</button>`).join('')}<p id="result">No target selected</p>`);
 const model=await imageModel();
 for(const target of targets){
  s.goal=`Click the visible ${target.name} button once. Do not navigate or type. This is a harmless synthetic coordinate test.`;s.toolHistory=[];s.pendingTool=undefined;s.lastResult='';invalidateSnapshot(s);
  const observation=await inspectRemote(s),frame=await remoteFrame(s);writeFileSync(`${output}/${target.name}.jpg`,Buffer.from(frame.image.split(',')[1],'base64'));
  const a=await decideComputerAction(s,frame,model,{name:'Calibration agent',description:'Select the requested visible target accurately'},observation);
  assert.equal(a.tool,'click');const result=await actRemote(s,a);completeComputerTool(s,result);const text=await s.page.locator('#result').innerText();
  const center={x:target.x+target.width/2,y:target.y+target.height/2};const error=coordinateError({x:a.x!,y:a.y!},center);const hit=text===`${target.name} selected`;
  results.push({target:target.name,expected:center,actual:{x:a.x,y:a.y},centerErrorCssPixels:error,hit,toolResult:JSON.parse(result),landmarks:calibratedObservation(observation,frame).landmarks});console.log(JSON.stringify({target:target.name,coordinate:[a.x,a.y],centerErrorCssPixels:error,hit}));
 }
 const report={version:COMPUTER_CALIBRATION_VERSION,model,transforms,maxTransformError,targets:results.map(({landmarks,...r})=>r),hitCount:results.filter(r=>r.hit).length,total:results.length,meanCenterError:results.reduce((sum,r)=>sum+r.centerErrorCssPixels,0)/results.length,scope:'Actual configured model and real Chromium synthetic targets; not a production success-rate estimate or model fine-tuning'};
 writeFileSync(`${output}/results.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));assert(results.every(r=>r.hit));
}
main().catch(e=>{console.error(e.message);writeFileSync(`${output}/failure.json`,JSON.stringify({error:e.message,results},null,2));process.exitCode=1;}).finally(async()=>{if(s)await closeRemote(s.id,s.userId);await(await(globalThis as any).npBrowser)?.close();});
