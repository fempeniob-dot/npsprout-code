import assert from 'node:assert/strict';
import { normalizeToolCalls, toolResult, toBrowserAction } from '../lib/browser-vision/computer-use-engine';
import { panelToImage, imageToViewport, containRect, BrowserInputSchema } from '../lib/browser-vision/screenshot-contract';
import { calibratedObservation, coordinateError } from '../lib/browser-vision/computer-calibration';
const call={id:'test-action',name:'left_click' as const,input:{coordinate:[80,50]}};
for(const format of ['openai','anthropic','gemini'] as const){
 const response=format==='openai'?{choices:[{message:{tool_calls:[{id:call.id,function:{name:call.name,arguments:JSON.stringify(call.input)}}]}}]}:format==='anthropic'?{content:[{type:'tool_use',...call}]}:{candidates:[{content:{parts:[{functionCall:{id:call.id,name:call.name,args:call.input}}]}}]};
 assert.deepEqual(normalizeToolCalls(response,format),[call]); assert(JSON.stringify(toolResult(call,{status:'succeeded'},format)).includes(call.id));
}
assert.throws(()=>normalizeToolCalls({content:[{type:'tool_use',id:'bad',name:'shell',input:{command:'pwd'}}]},'anthropic'));
assert.throws(()=>normalizeToolCalls({content:[{type:'tool_use',id:'bad',name:'left_click',input:{coordinate:[-1,0]}}]},'anthropic'));
assert.deepEqual(panelToImage(250,250,{width:500,height:500},{width:1280,height:800}),{x:640,y:400});
assert.equal(panelToImage(100,10,{width:500,height:500},{width:1280,height:800}),null);
assert.deepEqual(imageToViewport(1280,800,{width:2560,height:1600},{width:1280,height:800}),{x:640,y:400});
assert.throws(()=>imageToViewport(NaN,0,{width:1280,height:800},{width:1280,height:800}));
assert(!BrowserInputSchema.safeParse({kind:'press_key',key:'F12'}).success);
const action=toBrowserAction(call as any,{screenshot_id:'frame-a',sequence_number:7} as any);assert.equal(action.tool,'click');assert.equal(action.screenshotId,'frame-a');assert.equal(action.sequence,7);
let transforms=0;
for(const viewport of [{width:1280,height:800},{width:960,height:720},{width:1440,height:900}])for(const panel of [{width:320,height:500},{width:700,height:250},{width:900,height:700}])for(const dpr of [1,2]){
 const image={width:viewport.width*dpr,height:viewport.height*dpr},rect=containRect(panel,image);
 for(const q of [.05,.5,.95]){const pixel=panelToImage(rect.left+rect.width*q,rect.top+rect.height*q,panel,image)!;const css=imageToViewport(pixel.x,pixel.y,image,viewport);assert(coordinateError(css,{x:viewport.width*q,y:viewport.height*q})<0.000001);transforms++;}
}
const grounded=calibratedObservation({text:'Safe observation',elements:[
 {role:'button',name:'Clipped',focused:true,bounds:{x:-10,y:10,width:30,height:20}},
 {role:'button',name:'Outside',bounds:{x:1300,y:10,width:30,height:20}},
 {role:'button',name:'Invalid',bounds:{x:NaN,y:10,width:30,height:20}},
]}, {viewport_width:1280,viewport_height:800,image_width:2560,image_height:1600} as any);
assert.equal(grounded.landmarks.length,1);assert.deepEqual(grounded.landmarks[0].center,[20,40]);assert.equal(grounded.landmarks[0].focused,true);
assert.deepEqual(grounded.landmarks[0].bounds,{x:0,y:20,width:40,height:40});
console.log(JSON.stringify({passed:true,transforms,coverage:'provider envelopes, correlation, validation, letterboxing, scaling, bounds, snapshot binding, clipped landmarks and focus feedback',liveModelCalls:0}));
