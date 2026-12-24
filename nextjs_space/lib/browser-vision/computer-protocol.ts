import { z } from 'zod';
import type { BrowserSnapshot } from './screenshot-contract';
import type { ComputerAction, ComputerMode } from './computer-driver';

// Provider-neutral actions and provider-envelope conversion. No execution-driver imports.
const coordinate=z.tuple([z.number().finite().min(0).max(4096),z.number().finite().min(0).max(4096)]);
const empty=z.object({}).strict();
const target=z.string().regex(/^\[data-np-browser-id="\d+"\]$/);
export const computerTools={
  browser_inspect:empty,browser_click:z.object({target}).strict(),browser_type:z.object({target,text:z.string().min(1).max(3000)}).strict(),browser_select:z.object({target,label:z.string().min(1).max(3000)}).strict(),
  screenshot:empty,left_click:z.object({coordinate}).strict(),right_click:z.object({coordinate}).strict(),middle_click:z.object({coordinate}).strict(),double_click:z.object({coordinate}).strict(),mouse_move:z.object({coordinate}).strict(),
  left_click_drag:z.object({start:coordinate,end:coordinate}).strict(),
  type:z.object({text:z.string().min(1).max(3000)}).strict(),
  keypress:z.object({key:z.string().min(1).max(60)}).strict(),
  scroll:z.object({coordinate,delta_x:z.number().finite().min(-2000).max(2000),delta_y:z.number().finite().min(-2000).max(2000)}).strict(),
  wait:z.object({duration:z.number().int().min(0).max(2000)}).strict(),
  zoom:z.object({coordinate,width:z.number().int().min(1).max(4096),height:z.number().int().min(1).max(4096)}).strict(),
  open_tab:z.object({url:z.string().url().max(2000)}).strict(),switch_tab:z.object({tab_id:z.string().uuid()}).strict(),close_tab:empty,
  get_viewport:empty,navigate:z.object({url:z.string().url().max(2000)}).strict(),back:empty,forward:empty,
  verify:z.object({expected_text:z.string().min(1).max(500)}).strict(),
  finish:z.object({summary:z.string().min(1).max(1000)}).strict(),ask_user:z.object({question:z.string().min(1).max(1000)}).strict(),
};
export type ToolCall={id:string;name:keyof typeof computerTools;input:Record<string,any>};
const xy={type:'array',items:{type:'number',minimum:0,maximum:4096},minItems:2,maxItems:2};
const string=(maxLength:number)=>({type:'string',maxLength});
const integer=(maximum:number,minimum=0)=>({type:'integer',minimum,maximum});
const properties:Record<string,Record<string,unknown>>={
  open_tab:{url:string(2000)},switch_tab:{tab_id:{type:'string',format:'uuid'}},close_tab:{},
  browser_inspect:{},browser_click:{target:{type:'string',pattern:'^\\[data-np-browser-id="[0-9]+"\\]$'}},browser_type:{target:string(100),text:string(3000)},browser_select:{target:string(100),label:string(3000)},
  screenshot:{},left_click:{coordinate:xy},right_click:{coordinate:xy},middle_click:{coordinate:xy},double_click:{coordinate:xy},mouse_move:{coordinate:xy},left_click_drag:{start:xy,end:xy},type:{text:string(3000)},keypress:{key:string(60)},scroll:{coordinate:xy,delta_x:{type:'number',minimum:-2000,maximum:2000},delta_y:{type:'number',minimum:-2000,maximum:2000}},wait:{duration:integer(2000)},zoom:{coordinate:xy,width:integer(4096,1),height:integer(4096,1)},get_viewport:{},navigate:{url:string(2000)},back:{},forward:{},verify:{expected_text:string(500)},finish:{summary:string(1000)},ask_user:{question:string(1000)},
};
export const computerToolDefinitions=Object.entries(properties).map(([name,p])=>({type:'function',function:{name,description:name==='verify'?'Verify an expected visible result before finish':name==='finish'?'Finish only after observing and verifying the intended result':`${name.replace(/_/g,' ')} in the current Chromium viewport; coordinates are full screenshot pixels`,parameters:{type:'object',properties:p,required:Object.keys(p),additionalProperties:false}}}));
export function normalizeToolCalls(response:any,format:'openai'|'anthropic'|'gemini'='openai'):ToolCall[]{
  const raw=format==='anthropic'?response.content?.filter((b:any)=>b.type==='tool_use').map((b:any)=>({id:b.id,name:b.name,input:b.input})):format==='gemini'?response.candidates?.[0]?.content?.parts?.filter((b:any)=>b.functionCall).map((b:any)=>({id:b.functionCall.id||crypto.randomUUID(),name:b.functionCall.name,input:b.functionCall.args})):response.choices?.[0]?.message?.tool_calls?.map((c:any)=>({id:c.id,name:c.function?.name,input:JSON.parse(c.function?.arguments||'{}')}));
  if(!Array.isArray(raw)||!raw.length||raw.length>4)throw new Error('The model did not return valid computer-use tool calls');
  return raw.map(c=>{if(typeof c.id!=='string'||c.id.length>150||!Object.prototype.hasOwnProperty.call(computerTools,c.name))throw new Error('Unknown computer-use tool');return {...c,input:computerTools[c.name as keyof typeof computerTools].parse(c.input)};});
}
export function toolResult(call:ToolCall,result:unknown,format:'openai'|'anthropic'|'gemini'='openai'){
  if(format==='anthropic')return {type:'tool_result',tool_use_id:call.id,content:JSON.stringify(result)};
  if(format==='gemini')return {functionResponse:{id:call.id,name:call.name,response:result}};
  return {role:'tool',tool_call_id:call.id,content:JSON.stringify(result)};
}
export function toBrowserAction(call:ToolCall,frame:BrowserSnapshot):ComputerAction{
  const i=call.input,aliases:Record<string,ComputerAction['tool']>={browser_inspect:'inspect_page',browser_click:'click_element',browser_type:'type_text',browser_select:'select_option',left_click:'click',middle_click:'middle_click',mouse_move:'move_mouse',left_click_drag:'drag',type:'type_text',keypress:'press_key',get_viewport:'get_page_state',navigate:'navigate_browser',verify:'verify_action',finish:'done'};
  return {tool:aliases[call.name]||call.name as ComputerAction['tool'],x:(i.coordinate||i.start)?.[0],y:(i.coordinate||i.start)?.[1],endX:i.end?.[0],endY:i.end?.[1],target:i.target,value:i.text||i.key||i.expected_text||i.label||i.tab_id,deltaX:i.delta_x,deltaY:i.delta_y,width:i.width,height:i.height,duration:i.duration,url:i.url,text:i.summary||i.question,screenshotId:frame.screenshot_id,sequence:frame.sequence_number};
}

export function toolsForMode(mode:ComputerMode='visual') {
 const native=new Set(['open_tab','switch_tab','close_tab','browser_inspect','browser_click','browser_type','browser_select','navigate','back','forward','screenshot','get_viewport','wait','verify','finish','ask_user']);
 return computerToolDefinitions.filter(t=>mode==='browser'?native.has(t.function.name):!t.function.name.startsWith('browser_'));
}
