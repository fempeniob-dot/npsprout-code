import type {Node} from './types';
/** Drawn artwork for each style. Plain shapes in the website's own colors, so it changes when the colors change.
 *  Kept small (a few thousand characters) because it is saved with the page. */
export type ArtSlot='panel'|'wide'|'edge';
type Shape={c:string;d:string;line?:boolean};
const r0=(v:number)=>Math.round(v);
const rng=(seed:number)=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export const ART_SIZE:Record<ArtSlot,[number,number]>={panel:[800,1000],wide:[1600,900],edge:[1600,240]};
/** A soft line through points, using one curve per point. */
function curve(p:[number,number][],close=false){const m=(a:[number,number],b:[number,number])=>`${r0((a[0]+b[0])/2)} ${r0((a[1]+b[1])/2)}`;if(close){let d=`M${m(p[p.length-1],p[0])}`;p.forEach((q,i)=>{d+=`Q${r0(q[0])} ${r0(q[1])} ${m(q,p[(i+1)%p.length])}`;});return d+'Z';}let d=`M${r0(p[0][0])} ${r0(p[0][1])}`;for(let i=1;i<p.length-1;i++)d+=`Q${r0(p[i][0])} ${r0(p[i][1])} ${m(p[i],p[i+1])}`;const z=p[p.length-1];return d+`L${r0(z[0])} ${r0(z[1])}`;}
/** Joins shapes of one color that sit on the same level, so the page keeps few items. */
class Sheet{shapes:Shape[]=[];add(c:string,d:string,line=false){const last=this.shapes[this.shapes.length-1];if(last&&last.c===c&&!!last.line===line)last.d+=d;else this.shapes.push({c,d,line});}
 level(list:Shape[]){const by=new Map<string,string>();for(const s of list)by.set(s.c,(by.get(s.c)||'')+s.d);for(const [c,d] of by)this.shapes.push({c,d});}}
const circle=(x:number,y:number,r:number)=>{const q=r0(r);return `M${r0(x)-q} ${r0(y)}a${q} ${q} 0 1 0 ${2*q} 0a${q} ${q} 0 1 0 ${-2*q} 0Z`;};

function leaves(slot:ArtSlot,W:number,H:number,r:()=>number,s:Sheet){
 const w=slot==='edge'?100:200,tip=slot==='edge'?92:166,pitch=slot==='edge'?52:112,colors=['a','b','c','d'];
 const leaf=(x:number,y:number,dx:number,h:number)=>{const m=w/2,t=r0(m+dx),k=r0(w*0.1);return {whole:`M${r0(x+t)} ${r0(y)}c${k} ${r0(tip*0.26)} ${w-t} ${r0(tip*0.46)} ${w-t} ${tip}v${r0(h-tip)}h${-w}v${-r0(h-tip)}c0 ${-r0(tip*0.54)} ${t-k} ${-r0(tip*0.74)} ${t} ${-tip}Z`,fold:`M${r0(x+t)} ${r0(y)}c${k} ${r0(tip*0.26)} ${w-t} ${r0(tip*0.46)} ${w-t} ${tip}v${r0(h-tip)}h${-m}v${-r0(h-tip)}Q${r0(x+m)} ${r0(y+tip*0.5)} ${r0(x+t)} ${r0(y)}Z`};};
 const rows=slot==='edge'?3:Math.ceil(H/pitch)+1,cols=Math.ceil(W/w)+2;let berry=slot==='edge'?1:2;
 for(let row=rows-1;row>=0;row--){const whole:Shape[]=[],fold:Shape[]=[];
  for(let c=-1;c<cols;c++){const x=c*w+(row%2?w/2:0),mid=x+w/2;const top=slot==='edge'&&row?0.75+smooth(W*0.62,W*0.94,mid)*1.8+smooth(W*0.34,0,mid)*0.8+(r()-0.5)*0.9:99;const dx=(r()-0.5)*w*0.13,dy=(r()-0.5)*12,j=r();if(row>top)continue;
   const y=slot==='edge'?H-126-row*pitch+dy:H-74-row*pitch+dy;const depth=slot==='edge'?row/2.6:row/rows*1.02;let color=colors[Math.max(0,Math.min(3,Math.floor((depth+(j-0.5)*0.2)*4)))];
   if(berry&&row===(slot==='edge'?1:Math.round(rows*0.42)-berry)&&mid>W*(berry===2?0.58:0.3)&&mid<W*(berry===2?0.86:0.62)){color='e';berry--;}
   const l=leaf(x,y,dx,H-y+2);whole.push({c:color,d:l.whole});fold.push({c:'fold',d:l.fold});}
  s.level(whole);s.level(fold);}
}
function waves(slot:ArtSlot,W:number,H:number,r:()=>number,s:Sheet){
 const n=slot==='edge'?3:6,from=slot==='edge'?H*0.22:H*0.4;if(slot!=='edge')s.add('e',circle(W*(slot==='wide'?0.72:0.66),H*(slot==='wide'?0.36:0.335),slot==='wide'?150:128));
 const colors=slot==='edge'?['d','c','a']:['d','d2','c','b','b2','a'];
 for(let i=0;i<n;i++){const y=from+(H-from)*(i/n)*(slot==='edge'?0.72:0.94),amp=(slot==='edge'?13:16)+i*(slot==='edge'?7:8),len=(slot==='edge'?430:380)+i*70,shift=r()*len;const pts:[number,number][]=[];
  for(let x=-len;x<=W+len;x+=len/2){const up=Math.round((x+len)/(len/2))%2;pts.push([x-shift*0.5,y+(up?-amp:amp)*(0.75+r()*0.5)]);}
  s.add(colors[i],curve(pts)+`V${H+4}H${r0(pts[0][0])}Z`);if(slot!=='edge'&&i>0)s.add('foam',curve(pts.map(([x,yy])=>[x,yy+26+i*4] as [number,number])),true);}
}
function paper(slot:ArtSlot,W:number,H:number,r:()=>number,s:Sheet){
 const hill=(x:number,w:number,h:number)=>{const y=H+2;return `M${r0(x)} ${y}L${r0(x+w*0.1)} ${r0(y-h*0.52)}L${r0(x+w*0.3)} ${r0(y-h*0.9)}L${r0(x+w*0.52)} ${r0(y-h)}L${r0(x+w*0.76)} ${r0(y-h*0.8)}L${r0(x+w*0.93)} ${r0(y-h*0.38)}L${r0(x+w)} ${y}Z`;};
 const tree=(x:number,y:number,w:number,h:number)=>`M${r0(x)} ${r0(y)}l${r0(w*0.5)} ${-r0(h)}l${r0(w*0.52)} ${r0(h*0.98)}Z`;
 if(slot==='edge'){s.add('b',hill(W*0.7,430,190));s.add('d',hill(-90,560,150));s.add('c',hill(W*0.22,520,118)+hill(W*0.82,420,104));s.add('e',tree(150,H,86,170)+tree(228,H,72,128)+tree(W*0.62,H,80,150));s.add('a',tree(300,H,58,92)+tree(W*0.575,H,64,104)+hill(W*0.42,260,56));return;}
 const wide=slot==='wide',X=(v:number)=>W*v,Y=(v:number)=>H*v,u=wide?1.12:1;
 s.add('b',circle(X(wide?0.65:0.6),Y(0.37),190*u));
 const cloud=(x:number,y:number,k:number)=>`M${r0(x)} ${r0(y)}l${r0(26*k)} ${-r0(44*k)}l${r0(56*k)} ${-r0(20*k)}l${r0(46*k)} ${r0(14*k)}l${r0(58*k)} ${-r0(10*k)}l${r0(44*k)} ${r0(34*k)}l${r0(18*k)} ${r0(26*k)}Z`;
 s.add('paper',cloud(X(wide?0.44:0.08),Y(0.24),1.15*u)+cloud(X(wide?0.82:0.63),Y(wide?0.3:0.5),0.95*u));
 s.add('c',hill(X(wide?0.36:-0.12),X(wide?0.42:0.78),Y(0.36)));s.add('d2',hill(X(wide?0.66:0.4),X(wide?0.44:0.78),Y(0.3)));s.add('e',hill(X(wide?0.5:-0.2),X(wide?0.4:0.7),Y(0.17))+tree(X(wide?0.84:0.68),Y(0.97),124*u,330*u));s.add('a',tree(X(wide?0.9:0.8),Y(1),98*u,250*u)+hill(X(wide?0.72:0.36),X(wide?0.4:0.86),Y(0.1)));
 // The kite: four paper pieces, a string and three bows.
 const kx=X(wide?0.74:0.3),ky=Y(wide?0.3:0.36),k=1.25*u;s.add('string',curve([[kx,ky+110*k],[kx+30*k,ky+190*k],[kx-34*k,ky+260*k],[kx+8*k,ky+350*k],[kx-20*k,ky+410*k]]),true);
 s.add('a',`M${r0(kx)} ${r0(ky-110*k)}L${r0(kx+76*k)} ${r0(ky-20*k)}L${r0(kx)} ${r0(ky-20*k)}ZM${r0(kx)} ${r0(ky+110*k)}L${r0(kx-76*k)} ${r0(ky-20*k)}L${r0(kx)} ${r0(ky-20*k)}Z`);s.add('e',`M${r0(kx)} ${r0(ky-110*k)}L${r0(kx-76*k)} ${r0(ky-20*k)}L${r0(kx)} ${r0(ky-20*k)}ZM${r0(kx)} ${r0(ky+110*k)}L${r0(kx+76*k)} ${r0(ky-20*k)}L${r0(kx)} ${r0(ky-20*k)}Z`);
 const bow=(x:number,y:number)=>`M${r0(x)} ${r0(y)}l${r0(-26*k)} ${r0(-13*k)}v${r0(26*k)}ZM${r0(x)} ${r0(y)}l${r0(26*k)} ${r0(-13*k)}v${r0(26*k)}Z`;s.add('a',bow(kx+14*k,ky+180*k)+bow(kx-18*k,ky+262*k)+bow(kx+2*k,ky+345*k));void r;
}
function dawn(slot:ArtSlot,W:number,H:number,r:()=>number,s:Sheet){
 const cx=W*(slot==='edge'?0.74:slot==='wide'?0.7:0.56),cy=slot==='edge'?H+30:H*0.72,R=slot==='edge'?560:slot==='wide'?620:570,colors=slot==='edge'?['b','c','d','e','sun']:['b','b3','c','d','e','sun'];
 const arc=(q:number)=>`M${r0(cx-q)} ${r0(cy)}a${r0(q)} ${r0(q)} 0 0 1 ${r0(2*q)} 0Z`;const wideArc=(q:number)=>`M${r0(cx-q*1.45)} ${r0(cy)}a${r0(q*1.45)} ${r0(q*0.42)} 0 0 1 ${r0(2*q*1.45)} 0Z`;
 colors.forEach((c,i)=>s.add(c,(slot==='edge'?wideArc:arc)(R*(1-i/(colors.length+0.35)))));
 if(slot==='edge')return;let stars='';for(let i=0;i<16;i++){const x=r()*W,y=r()*H*0.3;if(Math.hypot(x-cx,y-cy)>R+30)stars+=circle(x,y,r()>0.7?5:3);}s.add('e',stars);
 const ridge=(y:number,a:number,step:number)=>{const p:[number,number][]=[];for(let x=-step;x<=W+step;x+=step/2)p.push([x,y+Math.sin(x/step*2.4+a)*a*7+(r()-0.5)*18]);return curve(p)+`V${H+4}H${-step}Z`;};
 s.add('b',ridge(cy+8,3,W*0.5));s.add('b4',ridge(cy+H*0.09,2.2,W*0.42));s.add('a',ridge(cy+H*0.17,1.6,W*0.36));
}
/** Real contour lines: heights on a small grid, one closed or open line per level. */
function contours(slot:ArtSlot,W:number,H:number,r:()=>number,s:Sheet){
 const nx=slot==='panel'?40:72,ny=slot==='panel'?50:slot==='edge'?12:40,dx=W/nx,dy=H/ny;
 const hills=(slot==='panel'?[[0.63,0.34,0.36,1],[0.2,0.8,0.33,0.72],[0.98,0.95,0.3,0.5]]:slot==='wide'?[[0.72,0.4,0.2,1],[0.43,0.92,0.17,0.7],[1,1,0.17,0.72],[0.36,0.02,0.16,0.42]]:[[0.76,1,0.24,0.9],[0.24,1.15,0.24,0.62]]).map(h=>[h[0]*W,h[1]*H,h[2]*W,h[3]+(r()-0.5)*0.05]);
 const f=(x:number,y:number)=>hills.reduce((v,[hx,hy,q,a])=>v+a*Math.exp(-(((x-hx)/q)**2+((y-hy)/(q*(slot==='edge'?0.55:0.86)))**2)),0)+Math.sin(x/W*7+1)*0.03+Math.cos(y/H*6)*0.03;
 const g=Array.from({length:ny+1},(_,j)=>Array.from({length:nx+1},(_,i)=>f(i*dx,j*dy)));const levels=slot==='edge'?6:11;
 for(let l=1;l<=levels;l++){const v=l*(slot==='edge'?0.145:0.088),seg:[string,string,[number,number],[number,number]][]=[];
  const at=(i:number,j:number,k:number,m:number):[number,number]=>{const t=(v-g[j][i])/(g[m][k]-g[j][i]);return [(i+(k-i)*t)*dx,(j+(m-j)*t)*dy];};
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const e:[string,[number,number]][]=[];if((g[j][i]<v)!==(g[j][i+1]<v))e.push([`h${i},${j}`,at(i,j,i+1,j)]);if((g[j][i+1]<v)!==(g[j+1][i+1]<v))e.push([`v${i+1},${j}`,at(i+1,j,i+1,j+1)]);if((g[j+1][i]<v)!==(g[j+1][i+1]<v))e.push([`h${i},${j+1}`,at(i,j+1,i+1,j+1)]);if((g[j][i]<v)!==(g[j+1][i]<v))e.push([`v${i},${j}`,at(i,j,i,j+1)]);for(let q=0;q+1<e.length;q+=2)seg.push([e[q][0],e[q+1][0],e[q][1],e[q+1][1]]);}
  const ends=new Map<string,number[]>();seg.forEach((x,i)=>[x[0],x[1]].forEach(k=>ends.set(k,[...(ends.get(k)||[]),i])));const used=new Set<number>();let d='';
  const thin=(p:[number,number][])=>p.filter((_,i)=>i%3===0||i===p.length-1);const walk=(i:number,key:string)=>{const pts:[number,number][]=[];let cur=i,k=key;while(true){used.add(cur);const x=seg[cur];const fwd=x[0]===k;if(!pts.length)pts.push(fwd?x[2]:x[3]);pts.push(fwd?x[3]:x[2]);k=fwd?x[1]:x[0];const next=(ends.get(k)||[]).find(q=>!used.has(q));if(next===undefined)return {pts,closed:k===key};cur=next;}};
  const starts=[...ends].filter(([,v2])=>v2.length===1);for(const [k,[i]] of starts)if(!used.has(i)){const p=thin(walk(i,k).pts);if(p.length>2)d+=curve(p);}seg.forEach((x,i)=>{if(used.has(i))return;const w=walk(i,x[0]);const p=thin(w.closed?w.pts.slice(1):w.pts);if(p.length>5)d+=curve(p,w.closed);});
  if(d)s.add(l%4===0?'line-strong':'line',d,true);}
 if(slot!=='edge')s.add('e',circle(hills[0][0],hills[0][1],13));
}
function tiles(slot:ArtSlot,W:number,H:number,r:()=>number,s:Sheet){
 const q=slot==='panel'?200:slot==='wide'?225:120,nx=Math.ceil(W/q),ny=Math.ceil(H/q),colors=['a','b','c','d','e'],back:Shape[]=[],front:Shape[]=[];const seen:string[][]=[];
 for(let j=0;j<ny;j++){seen[j]=[];for(let i=0;i<nx;i++){let c='',k=0;do{c=colors[Math.floor(r()*5)];k++;}while(k<20&&(c===seen[j][i-1]||c===seen[j-1]?.[i]));seen[j][i]=c;
  const gap=slot==='edge'?'d':'paper',pair:Record<string,string[]>={a:['c','d',gap],b:['e','c',gap],c:['a','b','e'],d:['e','b','a'],e:['c','d','b']};const o=pair[c][Math.floor(r()*3)],x=i*q,y=j*q,kind=Math.floor(r()*6);
  back.push({c,d:`M${x} ${y}h${q}v${q}h${-q}Z`});const h=q/2;
  front.push({c:o,d:[`M${x} ${y}a${q} ${q} 0 0 1 ${q} ${q}h${-q}Z`,`M${x+q} ${y}a${q} ${q} 0 0 1 ${-q} ${q}v${-q}Z`,`M${x+q} ${y+q}a${q} ${q} 0 0 1 ${-q} ${-q}h${q}Z`,`M${x} ${y+q}a${q} ${q} 0 0 1 ${q} ${-q}v${q}Z`,`M${x} ${y+h}a${h} ${h} 0 0 1 ${q} 0Z`+`M${x} ${y+q}a${h} ${h} 0 0 1 ${q} 0Z`,circle(x+h,y+h,h*0.62)][kind]});}}
 s.level(back);s.level(front);
}
const round=(x:number,y:number,rx:number,ry:number,deg:number)=>{const q=deg*Math.PI/180,dx=Math.cos(q)*rx,dy=Math.sin(q)*rx,o=`${r0(rx*0.96)} ${r0(ry*0.96)} ${r0(deg)} 1 0`;return `M${r0(x-dx)} ${r0(y-dy)}a${o} ${r0(2*dx)} ${r0(2*dy)}a${o} ${-r0(2*dx)} ${-r0(2*dy)}Z`;};
function stones(slot:ArtSlot,W:number,H:number,r:()=>number,s:Sheet){
 const pebble=(x:number,y:number,w:number,h:number)=>{const p:[number,number][]=[],turn=r()*6;for(let i=0;i<10;i++){const q=i/10*Math.PI*2,k=1.07+Math.sin(q*2+turn)*0.045+Math.cos(q*3+turn)*0.03;p.push([x+Math.cos(q)*w/2*k,y+Math.sin(q)*h/2*k*(Math.sin(q)>0?0.94:1.04)]);}return curve(p,true);};
 const vein=(x:number,y:number,w:number,h:number)=>curve([[x-w*0.4,y-h*0.08],[x-w*0.16,y-h*0.2],[x+w*0.12,y+h*0.02],[x+w*0.42,y-h*0.1]]);
 if(slot==='edge'){const list:[number,number,number,string][]=[[60,300,190,'c'],[330,210,132,'b'],[196,170,92,'e'],[560,340,150,'d2'],[452,150,86,'a'],[800,230,176,'b'],[715,140,74,'c'],[1010,300,140,'c'],[930,120,66,'e'],[1240,360,206,'a'],[1110,170,104,'d2'],[1500,320,170,'b'],[1395,190,108,'e']];for(const [x,w,h,c] of list){s.add(c,pebble(x,H-h*0.42,w,h));if(w>220)s.add('vein',vein(x,H-h*0.5,w,h),true);}return;}
 const wide=slot==='wide',cx=W*(wide?0.71:0.5),u=wide?0.92:1;s.add('d',circle(cx+W*(wide?0.05:0.1),H*0.36,250*u));
 const dune=(y:number,a:number,k:number)=>{const p:[number,number][]=[];for(let x=-200;x<=W+200;x+=W/3.2)p.push([x,y+Math.sin(x/W*3.4+k)*a]);return curve(p)+`V${H+4}H-200Z`;};s.add('d3',dune(H*0.8,34,0.6));s.add('c',dune(H*0.9,26,2.4));
 const pile:[number,number,string][]=[[470,158,'a'],[372,132,'b'],[300,112,'e'],[214,92,'c2'],[136,74,'a'],[78,50,'e']];let y=H*0.925;pile.forEach(([w,h,c],i)=>{const x=cx+[0,-26,20,-14,16,-4][i]*u;y-=h*u*0.5;s.add(c,pebble(x,y,w*u,h*u));if(i<4)s.add('vein',vein(x,y,w*u,h*u),true);y-=h*u*0.45;});
}
function petals(slot:ArtSlot,W:number,H:number,r:()=>number,s:Sheet){
 const flower=(x:number,y:number,R:number,n:number,c:string,eye:string)=>{const turn=r()*60;let d='';for(let i=0;i<n;i++){const q=turn+i*360/n,k=q*Math.PI/180;d+=round(x+Math.cos(k)*R*0.56,y+Math.sin(k)*R*0.56,R*0.46,R*(n>7?0.235:n>5?0.29:0.36),q);}s.add(c,d);s.add(eye,circle(x,y,R*0.2));};
 const leaf=(x:number,y:number,k:number,deg:number)=>round(x,y,78*k,32*k,deg);
 if(slot==='edge'){const stems:[number,number,number,number,string,string][]=[[70,96,92,8,'d','c'],[250,58,74,6,'a','c'],[420,122,66,5,'b','paper'],[590,72,96,8,'c','a'],[770,132,62,6,'d','a'],[930,64,84,5,'a','d'],[1100,112,76,8,'b','c'],[1270,56,98,6,'d','a'],[1430,126,68,5,'c','b'],[1560,74,86,8,'a','c']];
  let line='',leaves2='';for(const [x,y] of stems){line+=curve([[x,y],[x+14,(y+H)/2],[x-6,H+6]]);leaves2+=leaf(x+42,H-26,0.6,-34)+leaf(x-38,H-10,0.55,214);}s.add('stem',line,true);s.add('e',leaves2);for(const [x,y,R,n,c,e] of stems)flower(x,Math.max(y,R*0.82+8),R*0.78,n,c,e);return;}
 const wide=slot==='wide',at=(x:number,y:number):[number,number]=>[W*x,H*y],k=wide?0.92:1;
 const spots:[[number,number],number,number,string,string][]=wide?[[at(0.72,0.4),270,8,'a','c'],[at(0.93,0.78),240,6,'b','paper'],[at(0.54,0.86),200,5,'d','a'],[at(0.97,0.14),180,5,'c','a'],[at(0.5,0.16),130,8,'b','c'],[at(0.77,0.93),110,6,'paper','c']]:[[at(0.56,0.36),290,8,'a','c'],[at(0.12,0.7),250,6,'b','paper'],[at(0.86,0.8),260,5,'d','a'],[at(0.06,0.14),190,5,'c','a'],[at(0.96,0.1),150,6,'paper','b'],[at(0.46,0.95),150,8,'c','a']];
 s.add('e',spots.map(([[x,y],R],i)=>leaf(x+R*0.86*k,y+R*0.72,1.5,40+i*18)+leaf(x-R*0.8*k,y+R*0.8,1.3,140-i*12)).join(''));for(const [[x,y],R,n,c,e] of spots)flower(x,y,R*k,n,c,e);
}
function slices(slot:ArtSlot,W:number,H:number,r:()=>number,s:Sheet){
 const slice=(x:number,y:number,R:number,c:string,n=9)=>{s.add(c,circle(x,y,R));s.add('paper',circle(x,y,R*0.9));const turn=r()*40;let d='';for(let i=0;i<n;i++){const a0=(turn+i*360/n)*Math.PI/180,a1=a0+Math.PI*2/n,m=(a0+a1)/2,gap=0.075,R1=R*0.78,p=(q:number,z:number)=>`${r0(x+Math.cos(q)*z)} ${r0(y+Math.sin(q)*z)}`;d+=`M${p(m,R*0.15)}L${p(a0+gap,R1)}A${r0(R1)} ${r0(R1)} 0 0 1 ${p(a1-gap,R1)}Z`;}s.add('seg-'+c,d);};
 const leaf=(x:number,y:number,k:number,deg:number)=>{const q=deg*Math.PI/180,ux=Math.cos(q),uy=Math.sin(q),L=190*k,B=62*k;const p=(a:number,b:number)=>`${r0(x+ux*a-uy*b)} ${r0(y+uy*a+ux*b)}`;return `M${p(0,0)}C${p(L*0.25,-B)} ${p(L*0.7,-B)} ${p(L,0)}C${p(L*0.7,B)} ${p(L*0.25,B)} ${p(0,0)}Z`;};
 if(slot==='edge'){const row:[number,number,string][]=[[90,150,'b'],[350,112,'c'],[580,176,'d'],[815,100,'e'],[1030,156,'c'],[1290,196,'b'],[1540,130,'d']];s.add('a',[230,465,700,925,1130,1450].map((x,i)=>leaf(x,H+6,0.72,i%2?-62:-116)).join(''));for(const [x,R,c] of row)slice(x,H+R*0.06,R,c,R>140?10:8);return;}
 const wide=slot==='wide';if(wide){s.add('a',leaf(W*0.62,H*0.2,1.5,-150)+leaf(W*0.64,H*0.22,1.3,170)+leaf(W*0.9,H*0.66,1.3,28));slice(W*0.76,H*0.42,330,'b',10);slice(W*0.55,H*0.8,190,'d');slice(W*0.95,H*0.9,210,'c');slice(W*0.99,H*0.12,150,'e',8);return;}
 s.add('a',leaf(W*0.34,H*0.2,1.5,-158)+leaf(W*0.36,H*0.23,1.35,172)+leaf(W*0.72,H*0.72,1.4,-20)+leaf(W*0.7,H*0.75,1.2,14));slice(W*0.62,H*0.36,330,'b',10);slice(W*0.2,H*0.74,230,'d');slice(W*0.84,H*0.92,200,'c');slice(W*0.06,H*0.36,120,'e',8);
}
const DRAW:Record<string,(slot:ArtSlot,W:number,H:number,r:()=>number,s:Sheet)=>void>={'living-green':leaves,'open-water':waves,'cut-paper':paper,'first-light':dawn,'quiet-page':contours,'city-grid':tiles,'soft-stone':stones,'full-bloom':petals,'fresh-citrus':slices};
const quiet={selectable:false,hoverable:false,layerable:false,draggable:false,droppable:false,copyable:false,removable:false};
/** The drawing as page items. data-vb-art remembers which drawing it is, so a new style can redraw it. */
export function art(style:string,slot:ArtSlot,seed=1):Node{
 const [W,H]=ART_SIZE[slot],s=new Sheet();(DRAW[style]||leaves)(slot,W,H,rng(seed*37+11),s);
 const svg:Node={type:'svg',tagName:'svg',...quiet,attributes:{viewBox:`0 0 ${W} ${H}`,preserveAspectRatio:slot==='edge'?'xMidYMax slice':slot==='wide'?'xMaxYMid slice':'xMidYMid slice','aria-hidden':'true'},components:s.shapes.map(x=>({type:'svg-in',tagName:'path',...quiet,classes:[`vbd-art-${x.c}`],attributes:{d:x.d}}))};
 return {tagName:'div',name:'Artwork',classes:['vbd-art',`vbd-art--${slot}`,`vbd-look-${style}`],attributes:{'aria-hidden':'true','data-vb-art':`${slot}:${seed}`},components:[svg]};
}
const isArt=(n:Node)=>typeof n.attributes?.['data-vb-art']==='string';
const inner=(n:Node,fn:(c:Node)=>Node):Node=>Array.isArray(n.components)?{...n,components:n.components.map(fn)}:n;
/** Artwork is long and never changes in a suggestion, so it stays out of AI requests and is drawn again afterwards. */
export const withoutArt=(n:Node):Node=>isArt(n)?{...n,components:[]}:inner(n,withoutArt);
export const withArt=(n:Node,style:string):Node=>{if(!isArt(n))return inner(n,c=>withArt(c,style));const [slot,seed]=String(n.attributes!['data-vb-art']).split(':');if(!(slot in ART_SIZE)||Array.isArray(n.components)&&n.components.length)return n;const fresh=art(style,slot as ArtSlot,Number(seed)||1);return {...fresh,attributes:{...n.attributes,...fresh.attributes}};};
