import type { BrowserSnapshot } from './screenshot-contract';

/** Versioned inference guidance, not model-weight training or a guessed coordinate offset. */
export const COMPUTER_CALIBRATION_VERSION = 'viewport-centers-v1';
export const COMPUTER_CALIBRATION_GUIDANCE = `Coordinate calibration: use screenshot pixels, origin top-left. The screenshot and viewport metadata define the scale; never assume a 1000-unit normalized space. Use the screenshot to identify the intended visible target. The safe landmarks provide visible bounds and center coordinates as complementary grounding: when a label matches your intended target, choose its center, not a bullet, margin or surrounding text. Do not click a target that is not yet visible; wait for search results or request a fresh screenshot. Tool results name the actual hit target and focus without exposing field values. If the hit was not intended, reconsider using the new screenshot. A successful input dispatch does not verify task completion.`;
export function calibratedObservation(observation:any, frame:BrowserSnapshot) {
 const elements=(Array.isArray(observation?.elements)?observation.elements:[]).flatMap((e:any)=>{
  const b=e.bounds;if(!b||![b.x,b.y,b.width,b.height].every(Number.isFinite)||b.width<=0||b.height<=0)return [];
  const left=Math.max(0,b.x),top=Math.max(0,b.y),right=Math.min(frame.viewport_width,b.x+b.width),bottom=Math.min(frame.viewport_height,b.y+b.height);
  if(right<=left||bottom<=top)return [];
  const sx=frame.image_width/frame.viewport_width,sy=frame.image_height/frame.viewport_height;
  return [{role:e.role,name:e.name,type:e.type,focused:e.focused===true,bounds:{x:left*sx,y:top*sy,width:(right-left)*sx,height:(bottom-top)*sy},center:[(left+right)/2*sx,(top+bottom)/2*sy]}];
 }).slice(0,45);
 return {calibration:COMPUTER_CALIBRATION_VERSION,text:typeof observation?.text==='string'?observation.text.slice(0,1800):'',landmarks:elements};
}
export function coordinateError(actual:{x:number;y:number},expected:{x:number;y:number}) {return Math.hypot(actual.x-expected.x,actual.y-expected.y);}
