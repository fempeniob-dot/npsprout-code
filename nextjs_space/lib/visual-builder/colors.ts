/** Colors by name, code or number, and what a member calls each color setting. */
const NAMES=new Map("aliceblue:f0f8ff antiquewhite:faebd7 aqua:00ffff aquamarine:7fffd4 azure:f0ffff beige:f5f5dc bisque:ffe4c4 black:000000 blanchedalmond:ffebcd blue:0000ff blueviolet:8a2be2 brown:a52a2a burlywood:deb887 cadetblue:5f9ea0 chartreuse:7fff00 chocolate:d2691e coral:ff7f50 cornflowerblue:6495ed cornsilk:fff8dc crimson:dc143c cyan:00ffff darkblue:00008b darkcyan:008b8b darkgoldenrod:b8860b darkgray:a9a9a9 darkgreen:006400 darkgrey:a9a9a9 darkkhaki:bdb76b darkmagenta:8b008b darkolivegreen:556b2f darkorange:ff8c00 darkorchid:9932cc darkred:8b0000 darksalmon:e9967a darkseagreen:8fbc8f darkslateblue:483d8b darkslategray:2f4f4f darkslategrey:2f4f4f darkturquoise:00ced1 darkviolet:9400d3 deeppink:ff1493 deepskyblue:00bfff dimgray:696969 dimgrey:696969 dodgerblue:1e90ff firebrick:b22222 floralwhite:fffaf0 forestgreen:228b22 fuchsia:ff00ff gainsboro:dcdcdc ghostwhite:f8f8ff gold:ffd700 goldenrod:daa520 gray:808080 green:008000 greenyellow:adff2f grey:808080 honeydew:f0fff0 hotpink:ff69b4 indianred:cd5c5c indigo:4b0082 ivory:fffff0 khaki:f0e68c lavender:e6e6fa lavenderblush:fff0f5 lawngreen:7cfc00 lemonchiffon:fffacd lightblue:add8e6 lightcoral:f08080 lightcyan:e0ffff lightgoldenrodyellow:fafad2 lightgray:d3d3d3 lightgreen:90ee90 lightgrey:d3d3d3 lightpink:ffb6c1 lightsalmon:ffa07a lightseagreen:20b2aa lightskyblue:87cefa lightslategray:778899 lightslategrey:778899 lightsteelblue:b0c4de lightyellow:ffffe0 lime:00ff00 limegreen:32cd32 linen:faf0e6 magenta:ff00ff maroon:800000 mediumaquamarine:66cdaa mediumblue:0000cd mediumorchid:ba55d3 mediumpurple:9370db mediumseagreen:3cb371 mediumslateblue:7b68ee mediumspringgreen:00fa9a mediumturquoise:48d1cc mediumvioletred:c71585 midnightblue:191970 mintcream:f5fffa mistyrose:ffe4e1 moccasin:ffe4b5 navajowhite:ffdead navy:000080 oldlace:fdf5e6 olive:808000 olivedrab:6b8e23 orange:ffa500 orangered:ff4500 orchid:da70d6 palegoldenrod:eee8aa palegreen:98fb98 paleturquoise:afeeee palevioletred:db7093 papayawhip:ffefd5 peachpuff:ffdab9 peru:cd853f pink:ffc0cb plum:dda0dd powderblue:b0e0e6 purple:800080 rebeccapurple:663399 red:ff0000 rosybrown:bc8f8f royalblue:4169e1 saddlebrown:8b4513 salmon:fa8072 sandybrown:f4a460 seagreen:2e8b57 seashell:fff5ee sienna:a0522d silver:c0c0c0 skyblue:87ceeb slateblue:6a5acd slategray:708090 slategrey:708090 snow:fffafa springgreen:00ff7f steelblue:4682b4 tan:d2b48c teal:008080 thistle:d8bfd8 tomato:ff6347 turquoise:40e0d0 violet:ee82ee wheat:f5deb3 white:ffffff whitesmoke:f5f5f5 yellow:ffff00 yellowgreen:9acd32".split(" ").map(x=>x.split(":") as [string,string]));
const two=(v:number)=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,"0");
/** Any solid CSS color as a six-sign code, or undefined. "Light blue" works like "lightblue". */
export function colorCode(value:string):string|undefined{
 const v=value.trim().toLowerCase(),short=/^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(v),named=NAMES.get(v.replace(/[\s-]+/g,""));
 if(/^#[0-9a-f]{6}$/.test(v))return v.toUpperCase();
 if(short)return ("#"+short.slice(1).map(x=>x+x).join("")).toUpperCase();
 if(named)return ("#"+named).toUpperCase();
 const call=/^(rgb|hsl)a?\(([^()]*)\)$/.exec(v),parts=call?.[2].split(/[\s,\/]+/).filter(Boolean)||[];
 // A see-through color has no fixed contrast, so only solid ones count.
 if(!call||parts.length<3||parts.length>4||parts.some(p=>!/^-?\d*\.?\d+(%|deg)?$/.test(p))||(parts[3]!==undefined&&!/^(1(\.0+)?|100%)$/.test(parts[3])))return undefined;
 const num=parts.map(parseFloat);
 if(call[1]==="rgb")return ("#"+num.slice(0,3).map((x,i)=>two(parts[i].endsWith("%")?x*2.55:x)).join("")).toUpperCase();
 const h=((num[0]%360)+360)%360,s=Math.min(100,Math.max(0,num[1]))/100,l=Math.min(100,Math.max(0,num[2]))/100,f=(n:number)=>{const k=(n+h/30)%12;return 255*(l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1)));};
 return ("#"+[f(0),f(8),f(4)].map(two).join("")).toUpperCase();
}
const GRADIENT=/^(linear|radial|conic)-gradient\((.*)\)$/i;
/** A color, or for the large areas also a gradient made of colors. Every color in it becomes a code, so its contrast can be measured. */
export function colorValue(value:string,gradient=false):string|undefined{
 const solid=colorCode(value);if(solid||!gradient)return solid;
 const found=GRADIENT.exec(value.trim());if(!found)return undefined;
 let good=true,colors=0;
 const parts=found[2].split(/,(?![^(]*\))/).map((part,i)=>{const p=part.trim(),m=/^(.*?)((?:\s+-?[\d.]+(?:%|deg))*)$/.exec(p)!,c=colorCode(m[1]);if(c){colors++;return c+m[2];}if(i===0&&/^[a-z\d.%\s-]+$/i.test(p))return p.toLowerCase();good=false;return "";});
 return good&&colors>=2?found[1].toLowerCase()+"-gradient("+parts.join(", ")+")":undefined;
}
/** Settings that take a color. The last two may also be a gradient. */
export const COLOR_SETTINGS=["primary","secondary","accent","background","surface","tint","text","muted","border","on-primary","on-dark","soft-dark","button-deep","on-button-deep","art-a","art-b","art-c","art-d","art-e","wash","wash-deep"] as const;
const WORDS:Record<string,string>={main:"colors",primary:"button color",secondary:"color of the dark areas",accent:"color of the small details",background:"page background",surface:"color of the soft areas",tint:"color of the large tinted areas",text:"text color",muted:"color of the small text",border:"line color","on-primary":"color of the button words","on-dark":"text color on dark areas","soft-dark":"small text color on dark areas","button-deep":"button color on dark areas","on-button-deep":"color of the button words on dark areas",wash:"light gradient","wash-deep":"dark gradient"};
const OTHER:[RegExp,string][]=[[/^(heading-font|body-font)$/,"fonts"],[/size$/,"text size"],[/radius$/,"corners"],[/^section-spacing$/,"spacing"]];
/** What a member calls a setting. The names in the code never reach the screen. */
export const settingName=(key:string)=>WORDS[key]||(key.startsWith("art-")?"colors of the artwork":OTHER.find(([test])=>test.test(key))?.[1]||"style");
export const isColor=(key:string)=>key==="main"||(COLOR_SETTINGS as readonly string[]).includes(key);
export const sentence=(names:string[])=>names.length>1?names.slice(0,-1).join(", ")+" and "+names.at(-1):names[0]||"";
