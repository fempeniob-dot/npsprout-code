/** Styles for the designed sections. Every rule starts with .vbd, so nothing else on a website changes.
 *  Sizes, spacing and phone layouts live here: the page agent only picks a section and writes the words. */
const FILLS=['a','b','c','d','e'].map(c=>`.vbd-art-${c}{fill:var(--art-${c},var(--${({a:'secondary',b:'accent',c:'accent',d:'tint',e:'primary'} as Record<string,string>)[c]}))}`).join('');
export const DESIGN_CSS=`
.vbd{--v-bg:var(--background);--v-ink:var(--text);--v-soft:var(--muted);--v-head:var(--secondary);--v-line:var(--border);--v-btn:var(--primary);--v-on:var(--on-primary,#fff);--v-lap:var(--section-radius,44px);--v-gap:clamp(76px,9vw,var(--section-spacing));position:relative;overflow:hidden;background:var(--v-bg);color:var(--v-ink);padding:var(--v-gap) 32px calc(var(--v-gap) + var(--v-lap));font-family:var(--body-font);font-size:18px;line-height:1.6;text-align:left}
.vbd.vbd-soft{--v-bg:var(--surface)}
.vbd.vbd-tint{--v-bg:var(--tint,var(--surface));--v-soft:var(--text);--v-line:color-mix(in srgb,var(--text) 28%,var(--tint,var(--surface)))}
.vbd.vbd-deep{--v-bg:var(--secondary);--v-ink:var(--on-dark,#fff);--v-head:var(--on-dark,#fff);--v-soft:var(--soft-dark,#fff);--v-line:color-mix(in srgb,var(--on-dark,#fff) 28%,var(--secondary));--v-btn:var(--button-deep,#fff);--v-on:var(--on-button-deep,var(--secondary))}
.vbd.vbd-wash.vbd-tint{background:var(--wash,var(--v-bg))}
.vbd.vbd-wash.vbd-deep{background:var(--wash-deep,var(--v-bg))}
.vbd+.vbd,main+.vbd{margin-top:calc(var(--v-lap)*-1);border-radius:var(--v-lap) var(--v-lap) 0 0}
.vbd-header+.vbd{margin-top:0;border-radius:0}
.vbd *{box-sizing:border-box}
body:has(>.vbd),body:has(>main>.vbd){margin:0}
.vbd-skip{position:absolute;left:16px;top:-120px;z-index:60;padding:14px 20px;background:var(--secondary);color:var(--on-dark,#fff);font-weight:650}
.vbd-skip:focus{top:12px}
.vbd-in{max-width:var(--content-width);margin:0 auto;position:relative}
.vbd h1,.vbd h2,.vbd h3,.vbd .vbd-type{font-family:var(--heading-font);font-weight:var(--heading-weight,700);letter-spacing:var(--heading-tracking,-.02em);color:var(--v-head);margin:0;text-wrap:balance;overflow-wrap:break-word}
.vbd h1{font-size:clamp(42px,5.3vw,78px);line-height:1.02}
.vbd h2{font-size:clamp(34px,4.3vw,var(--heading-size));line-height:1.07}
.vbd h3{font-size:24px;line-height:1.22}
.vbd p{margin:0;font-size:18px;line-height:1.6;color:var(--v-ink);max-width:66ch;text-wrap:pretty}
.vbd p+p{margin-top:18px}
.vbd p.vbd-lead{font-size:21px;line-height:1.55}
.vbd h1+p,.vbd h2+p{margin-top:24px}
.vbd h3+p{margin-top:8px}
.vbd p.vbd-note{font-size:16px;color:var(--v-soft)}
.vbd ul,.vbd ol{list-style:none;margin:0;padding:0}
.vbd-acts{display:flex;flex-wrap:wrap;gap:14px;margin-top:36px}
.vbd a.vbd-btn,.vbd a.vbd-btn2{display:inline-flex;align-items:center;justify-content:center;min-height:56px;max-width:100%;padding:8px 28px;border:2px solid transparent;border-radius:var(--button-radius);font-family:var(--body-font);font-size:18px;font-weight:650;line-height:1.2;text-decoration:none;text-align:center;transition:background-color .15s,border-color .15s}
.vbd a.vbd-btn{background:var(--v-btn);color:var(--v-on)}
.vbd a.vbd-btn:hover{background:color-mix(in srgb,var(--v-btn) 86%,#000)}
.vbd a.vbd-btn2{color:var(--v-head);border-color:color-mix(in srgb,var(--v-head) 42%,var(--v-bg))}
.vbd a.vbd-btn2:hover{border-color:var(--v-head)}
.vbd a.vbd-link{display:inline-flex;align-items:center;min-height:44px;color:var(--v-head);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:5px}
.vbd a.vbd-link:hover{text-decoration-thickness:2px}
.vbd a:focus-visible,.vbd button:focus-visible,.vbd summary:focus-visible{outline:3px solid var(--v-head);outline-offset:4px;border-radius:4px}
.vbd-pic{position:relative;overflow:hidden;background:var(--tint,var(--surface));border-radius:var(--radius)}
.vbd-portrait .vbd-pic,.vbd-h-letter .vbd-pic,.vbd-story .vbd-pic{border-radius:var(--photo-radius,var(--radius))}
.vbd .vbd-pic img{position:absolute;inset:0;display:block;width:100%;height:100%;min-height:0;object-fit:cover;object-position:50% 22%;background:none;border-radius:0}
.vbd .vbd-pic img:not([src]),.vbd .vbd-pic img[src=""],.vbd .vbd-pic img[src^="data:image/svg"]{opacity:0}
.vbd .vbd-pic img:not([src]):not([data-gjs-type]){display:none}
.vbd-art{position:absolute;inset:0;background:var(--tint,var(--surface));pointer-events:none}
.vbd-art svg{display:block;width:100%;height:100%}
.vbd-art--edge{top:auto;height:calc(clamp(120px,15vw,240px) + var(--v-lap));background:none}
${FILLS}
.vbd-art-b2{fill:color-mix(in srgb,var(--art-b,var(--accent)),var(--art-a,var(--secondary)))}.vbd-art-b3{fill:color-mix(in srgb,var(--art-b,var(--accent)),var(--art-c,var(--accent)))}.vbd-art-b4{fill:color-mix(in srgb,var(--art-b,var(--accent)) 45%,var(--art-a,var(--secondary)))}.vbd-art-d2{fill:color-mix(in srgb,var(--art-d,var(--surface)),var(--art-c,var(--accent)))}
.vbd-art-d3{fill:color-mix(in srgb,var(--art-c,var(--accent)) 55%,var(--art-d,var(--surface)))}.vbd-art-c2{fill:color-mix(in srgb,var(--art-c,var(--accent)) 80%,var(--art-a,var(--secondary)))}.vbd-art-paper{fill:var(--background)}.vbd-art-sun{fill:var(--on-dark,#fff)}.vbd-art-fold{fill:#04201c;opacity:.17}
.vbd-art path.vbd-art-foam,.vbd-art path.vbd-art-string,.vbd-art path.vbd-art-line,.vbd-art path.vbd-art-line-strong{fill:none;stroke:var(--art-c,var(--accent));stroke-width:2.4}
.vbd-art path.vbd-art-foam{stroke:var(--on-dark,#fff);opacity:.24;stroke-width:4}.vbd-art path.vbd-art-vein{fill:none;stroke:var(--on-dark,#fff);opacity:.34;stroke-width:5;stroke-linecap:round}.vbd-art path.vbd-art-stem{fill:none;stroke:var(--art-e,var(--accent));stroke-width:9;stroke-linecap:round}${['b','c','d','e'].map(c=>`.vbd-art path.vbd-art-seg-${c}{fill:var(--art-${c},var(--accent));stroke:var(--art-${c},var(--accent));stroke-width:12;stroke-linejoin:round}`).join('')}.vbd-art path.vbd-art-string{stroke:var(--art-e,var(--secondary));stroke-width:4}.vbd-art path.vbd-art-line-strong{stroke:var(--art-b,var(--accent));stroke-width:4}
.vbd-look-first-light.vbd-art--panel,.vbd-look-first-light.vbd-art--wide{background:var(--art-a,var(--secondary))}
.vbd-deep .vbd-look-quiet-page.vbd-art--edge path{stroke:var(--art-c)}
.vbd-deep .vbd-look-soft-stone .vbd-art-a{fill:color-mix(in srgb,var(--art-b,var(--accent)) 60%,var(--art-a,var(--secondary)))}
.vbd-deep .vbd-look-living-green .vbd-art-a,.vbd-deep .vbd-look-open-water .vbd-art-a{fill:color-mix(in srgb,var(--secondary) 84%,#000)}

.vbd.vbd-header{padding:0 32px;overflow:visible;z-index:30;border-bottom:1px solid var(--v-line)}
.vbd.vbd-header:has(.is-open){z-index:40}
.vbd-bar{display:flex;align-items:center;justify-content:space-between;gap:28px;min-height:84px}
.vbd a.vbd-brand{display:inline-flex;align-items:center;min-height:48px;font-size:22px;line-height:1.15;text-decoration:none}
.vbd-nav{display:flex;align-items:center;gap:30px}
.vbd-nav a.vbd-item{display:inline-flex;align-items:center;min-height:44px;color:var(--v-ink);font-size:17px;text-decoration:none;white-space:nowrap}
.vbd-nav a.vbd-item:hover{text-decoration:underline;text-underline-offset:6px}
.vbd .vbd-nav a.vbd-btn{min-height:48px;padding:6px 22px;font-size:17px}
.vbd button.vbd-menu{display:none;min-height:48px;padding:0 20px;border:2px solid color-mix(in srgb,var(--v-head) 42%,var(--v-bg));border-radius:var(--button-radius);background:transparent;color:var(--v-head);font-family:var(--body-font);font-size:17px;font-weight:650}

.vbd.vbd-h-split{padding:0}
.vbd-h-split .vbd-grid{display:grid;grid-template-columns:minmax(32px,1fr) minmax(0,calc(var(--content-width)*.52)) minmax(0,calc(var(--content-width)*.48)) minmax(32px,1fr);min-height:clamp(620px,80vh,820px)}
.vbd-h-split .vbd-words{grid-column:2;align-self:center;padding:72px 56px calc(clamp(120px,15vw,240px) + 24px + var(--v-lap)) 0}
.vbd-h-split .vbd-pic{grid-column:3/5;border-radius:0}
.vbd-h-poster .vbd-pic,.vbd-h-poster .vbd-pic .vbd-art:not(.vbd-look-first-light),.vbd-h-split .vbd-pic,.vbd-h-split .vbd-pic .vbd-art:not(.vbd-look-first-light),.vbd-poster .vbd-pic,.vbd-poster .vbd-pic .vbd-art:not(.vbd-look-first-light){background:none}
.vbd-h-split:has(.vbd-pic img:not([src])) > .vbd-art--edge,.vbd-h-split:has(.vbd-pic img[src^="data:image/svg"]) > .vbd-art--edge{display:none}
.vbd.vbd-h-words{padding-top:clamp(64px,8vw,112px);padding-bottom:calc(clamp(190px,24vw,390px) + var(--v-lap))}
.vbd-h-words h1{font-size:clamp(52px,9.6vw,148px);line-height:.95;letter-spacing:calc(var(--heading-tracking,-.02em) - .014em);max-width:12ch}
.vbd-h-words.vbd-longword h1{font-size:clamp(38px,8.4vw,128px)}
.vbd-h-words .vbd-row{display:grid;grid-template-columns:minmax(0,6fr) minmax(0,5fr);gap:32px 72px;align-items:end;margin-top:44px}
.vbd-h-words .vbd-acts{margin-top:0;justify-content:flex-end}
.vbd-h-words .vbd-art--edge{height:calc(clamp(150px,20vw,340px) + var(--v-lap))}
.vbd.vbd-h-arch{padding-top:0;padding-bottom:0}
.vbd-h-arch .vbd-in{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:80px;min-height:clamp(640px,82vh,840px)}
.vbd-h-arch .vbd-words{align-self:center;padding:88px 0 calc(88px + var(--v-lap))}
.vbd-h-arch .vbd-pic{align-self:end;height:calc(100% - 72px);min-height:560px;border-radius:999px 999px 0 0}
.vbd.vbd-h-poster{display:grid;align-items:end;min-height:clamp(660px,86vh,880px);padding:0}
.vbd-h-poster .vbd-pic{position:absolute;inset:0;border-radius:0}
.vbd-h-poster .vbd-in{width:100%;padding:180px 32px 0;max-width:calc(var(--content-width) + 64px)}
.vbd-h-poster .vbd-card{max-width:680px;padding:52px 56px calc(44px + var(--v-lap));background:var(--background);border-radius:var(--radius) var(--radius) 0 0}
.vbd-h-poster h1{font-size:clamp(40px,4.7vw,68px)}
.vbd-h-letter .vbd-in{display:grid;grid-template-columns:minmax(0,380px) minmax(0,1fr);gap:88px;align-items:center}
.vbd-h-letter .vbd-pic{aspect-ratio:4/5}
.vbd-h-letter h1{font-size:clamp(40px,4.8vw,70px);max-width:15ch}
.vbd-h-letter .vbd-words p{font-size:21px;max-width:58ch}
.vbd-h-letter .vbd-type.vbd-sign{margin-top:30px;font-size:27px;line-height:1.2}
.vbd-h-letter .vbd-sign+p.vbd-note{margin-top:4px;font-size:16px}

.vbd.vbd-facts{padding-top:48px;padding-bottom:calc(48px + var(--v-lap))}
.vbd-facts ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:28px 44px}
.vbd-facts .vbd-type{font-size:21px;line-height:1.25;letter-spacing:-.01em}
.vbd-facts li p+p{margin-top:4px;font-size:17px;line-height:1.45;color:var(--v-soft)}
.vbd-signs .vbd-in{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:48px 88px;align-items:start}
.vbd-signs li{padding:26px 0;border-top:1px solid var(--v-line)}
.vbd-signs li:last-child{border-bottom:1px solid var(--v-line)}
.vbd-signs h3{font-size:clamp(23px,2.5vw,33px);line-height:1.2}
.vbd-signs li p{color:var(--v-soft)}
.vbd-signs p.vbd-note{margin-top:28px}
.vbd-mosaic ul{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:18px;margin-top:56px}
.vbd-mosaic li{position:relative;grid-column:span 2;display:flex;flex-direction:column;justify-content:flex-end;min-height:216px;padding:28px 30px 30px;overflow:hidden;border-radius:var(--radius);background:var(--surface)}
.vbd-mosaic.vbd-soft li{background:var(--background)}
.vbd-mosaic li:nth-child(1){grid-column:span 4;grid-row:span 2;min-height:490px;padding:0;background:var(--secondary);--v-head:var(--on-dark,#fff);--v-ink:var(--soft-dark,#fff)}
.vbd-mosaic li:nth-child(1) .vbd-words{position:relative;padding:34px 40px 38px;background:var(--secondary)}
.vbd-mosaic li:nth-child(1) h3{font-size:clamp(28px,3.2vw,42px)}
.vbd-mosaic li:nth-child(1) p{font-size:19px}
.vbd-mosaic li:nth-child(2),.vbd .vbd-mosaic-turn{background:var(--tint,var(--surface));--v-head:var(--secondary)}
.vbd-mosaic li:nth-child(4):last-child{grid-column:1/-1;min-height:0;padding:34px 40px}
.vbd-mosaic li:nth-child(4):nth-last-child(2),.vbd-mosaic li:nth-child(5):last-child{grid-column:span 3}
.vbd-mosaic li:nth-child(5):last-child{background:var(--tint,var(--surface))}
.vbd-mosaic li:nth-child(5):nth-last-child(2){grid-column:span 4;background:var(--tint,var(--surface))}
.vbd-mosaic li:nth-child(6){grid-column:1/-1;min-height:0;padding:34px 40px}
.vbd-mosaic p.vbd-note{margin-top:28px}
.vbd-index ul{margin-top:60px}
.vbd-index li{display:grid;grid-template-columns:minmax(0,6fr) minmax(0,6fr);gap:12px 72px;align-items:baseline;padding:30px 0;border-top:1px solid var(--v-line)}
.vbd-index h3{font-size:clamp(28px,3.7vw,48px);line-height:1.08}
.vbd-index li p{margin-top:0;color:var(--v-soft)}
.vbd-index li a.vbd-link{grid-column:2;justify-self:start}
.vbd.vbd-layers{padding-left:0;padding-right:0;padding-bottom:0}
.vbd-layers .vbd-in{padding:0 32px;max-width:calc(var(--content-width) + 64px)}
.vbd-layers ul{margin-top:64px}
.vbd-layers li{--r:clamp(34px,4.4vw,64px);padding:46px 0 calc(40px + var(--r));margin-top:calc(var(--r)*-1);border-radius:var(--r) var(--r) 0 0}
.vbd-layers li:first-child{margin-top:0}
.vbd-layers li:last-child{padding-bottom:calc(64px + var(--v-lap))}
.vbd-layers li .vbd-in{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:10px 72px;align-items:baseline}
.vbd-layers h3{font-size:clamp(25px,2.9vw,38px)}
.vbd-layers li p{margin-top:0;font-size:19px}
.vbd-layers .vbd-l1{background:var(--surface)}
.vbd-layers.vbd-soft .vbd-l1{background:var(--background)}
.vbd-layers .vbd-l2{background:var(--tint,var(--surface))}
.vbd-layers .vbd-l3{background:color-mix(in srgb,var(--tint,var(--surface)) 80%,var(--art-c,var(--accent)))}
.vbd-layers .vbd-l4,.vbd-layers .vbd-l5{--v-head:var(--on-dark,#fff);--v-ink:var(--on-dark,#fff);background:color-mix(in srgb,var(--secondary) 88%,var(--accent))}
.vbd-layers .vbd-l5{background:var(--secondary)}
.vbd-portrait .vbd-in{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:88px;align-items:center}
.vbd-portrait .vbd-pic{align-self:stretch;min-height:620px;margin:0 0 26px 26px;overflow:visible;background:none}
.vbd-portrait .vbd-pic::before{content:"";position:absolute;inset:26px 26px -26px -26px;border-radius:inherit;background:var(--tint,var(--surface))}
.vbd-portrait.vbd-tint .vbd-pic::before{background:var(--background)}
.vbd .vbd-portrait .vbd-pic img,.vbd-portrait .vbd-pic img,.vbd-portrait .vbd-pic .vbd-art{border-radius:inherit!important;overflow:hidden}
.vbd-portrait ul{margin-top:36px;border-bottom:1px solid var(--v-line)}
.vbd-portrait li{display:grid;grid-template-columns:minmax(0,150px) minmax(0,1fr);gap:4px 24px;padding:15px 0;border-top:1px solid var(--v-line)}
.vbd-portrait li p{margin:0;font-size:17px;line-height:1.5}
.vbd p.vbd-strong{font-weight:650;color:var(--v-head)}
.vbd-overlap .vbd-in{display:grid;grid-template-columns:repeat(12,minmax(0,1fr))}
.vbd-overlap .vbd-pic{grid-column:5/13;grid-row:1;min-height:620px;margin-bottom:72px}
.vbd-overlap .vbd-card{position:relative;grid-column:1/8;grid-row:1;align-self:end;padding:52px 56px;background:var(--background);border-radius:var(--radius);--v-line:var(--border);--v-soft:var(--muted)}
.vbd-story .vbd-in{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,8fr);gap:40px 72px}
.vbd-story h2{grid-column:1/-1;max-width:16ch;font-size:clamp(38px,5.6vw,80px)}
.vbd-story .vbd-who{display:flex;flex-direction:column;gap:18px}
.vbd-story .vbd-pic{width:100%;max-width:260px;aspect-ratio:1}
.vbd-story .vbd-who .vbd-type{font-size:22px;line-height:1.2}
.vbd-story .vbd-who p.vbd-note{margin-top:-12px}
.vbd-story .vbd-words p:first-child{font-family:var(--heading-font);font-size:clamp(23px,2.5vw,31px);line-height:1.36;letter-spacing:-.01em;color:var(--v-head)}
.vbd-story .vbd-words p+p{font-size:19px;margin-top:24px}

.vbd-steps ol{counter-reset:step;margin-top:60px}
.vbd-steps li{counter-increment:step;position:relative}
.vbd-row3 ol{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:44px 40px}
.vbd-row3 li::before{content:counter(step);display:flex;align-items:center;justify-content:center;width:68px;height:68px;margin-bottom:26px;border-radius:50%;background:var(--secondary);color:var(--on-dark,#fff);font-family:var(--heading-font);font-size:29px;font-weight:var(--heading-weight,700)}
.vbd-row3.vbd-deep li::before{background:var(--v-btn);color:var(--v-on)}
.vbd-row3 li:not(:last-child)::after{content:"";position:absolute;top:33px;left:84px;right:-24px;border-top:2px solid var(--v-line)}
.vbd-row3 li p{color:var(--v-soft)}
.vbd-path li{display:grid;grid-template-columns:minmax(0,110px) minmax(0,5fr) minmax(0,6fr);gap:8px 32px;align-items:baseline;padding:44px 96px;margin-top:-3px;border:3px solid var(--accent)}
.vbd-path li::before{content:counter(step);font-family:var(--heading-font);font-size:clamp(52px,6vw,88px);line-height:.9;font-weight:var(--heading-weight,700);letter-spacing:-.03em;color:var(--accent)}
.vbd-path.vbd-deep li,.vbd-path.vbd-deep li::before{border-color:var(--v-btn);color:var(--v-btn)}
.vbd-path li:nth-child(odd){border-left:0;border-radius:0 999px 999px 0;padding-left:0}
.vbd-path li:nth-child(even){border-right:0;border-radius:999px 0 0 999px;padding-right:0}
.vbd-path li:last-child{border-bottom:0}
.vbd-path li:last-child::after{content:"";position:absolute;bottom:-9px;width:19px;height:19px;border-radius:50%;background:currentcolor;color:var(--accent)}
.vbd-path.vbd-deep li:last-child::after{color:var(--v-btn)}
.vbd-path li:last-child:nth-child(odd)::after{right:-11px}
.vbd-path li:last-child:nth-child(even)::after{left:-11px}
.vbd-path li:last-child:nth-child(odd){border-radius:0 160px 0 0}
.vbd-path li:last-child:nth-child(even){border-radius:160px 0 0 0}
.vbd-path h3{font-size:clamp(23px,2.3vw,30px)}
.vbd-path li p{margin-top:0;color:var(--v-soft)}
.vbd-board ol{border:1px solid var(--v-line);border-radius:var(--radius);overflow:hidden;background:var(--background)}
.vbd-board li{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,8fr)}
.vbd-board li+li{border-top:1px solid var(--v-line)}
.vbd-board h3{padding:32px 36px;background:var(--tint,var(--surface));color:var(--secondary)}
.vbd-board li p{margin:0;padding:32px 40px;color:var(--text)}
.vbd-steps .vbd-acts{margin-top:52px}
.vbd-quote blockquote{margin:0;max-width:18ch;font-size:clamp(36px,6vw,86px);line-height:1.04}
.vbd-quote.vbd-long blockquote{max-width:26ch;font-size:clamp(29px,3.9vw,54px);line-height:1.14}
.vbd-quote p{margin-top:30px;color:var(--v-soft)}
.vbd.vbd-proof{padding:0}
.vbd-proof .vbd-grid{display:grid;grid-template-columns:minmax(32px,1fr) minmax(0,calc(var(--content-width)*.44)) minmax(0,calc(var(--content-width)*.56)) minmax(32px,1fr)}
.vbd-proof .vbd-side{grid-column:1/3;padding:var(--v-gap) 72px calc(var(--v-gap) + var(--v-lap)) max(32px,calc((100vw - var(--content-width))/2));background:var(--secondary);--v-head:var(--on-dark,#fff);--v-ink:var(--soft-dark,#fff);--v-btn:var(--button-deep,#fff);--v-on:var(--on-button-deep,var(--secondary))}
.vbd-proof ul{grid-column:3;align-self:center;padding:56px 0 calc(56px + var(--v-lap)) 72px}
.vbd-proof li{padding:22px 0}
.vbd-proof li+li{border-top:1px solid var(--v-line)}
.vbd-qs .vbd-in{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,7fr);gap:44px 88px;align-items:start}
.vbd-qs details{border-top:1px solid var(--v-line)}
.vbd-qs details:last-child{border-bottom:1px solid var(--v-line)}
.vbd-qs summary{position:relative;display:block;padding:24px 56px 24px 0;list-style:none;cursor:pointer;font-family:var(--heading-font);font-size:22px;font-weight:var(--heading-weight,700);line-height:1.3;letter-spacing:-.01em;color:var(--v-head)}
.vbd-qs summary::-webkit-details-marker{display:none}
.vbd-qs summary::before,.vbd-qs summary::after{content:"";position:absolute;top:50%;right:8px;width:18px;border-top:3px solid var(--v-head);transform:translateY(-50%)}
.vbd-qs summary::after{transform:translateY(-50%) rotate(90deg);transition:transform .15s}
.vbd-qs details[open]>summary{margin:0}
.vbd-qs details[open]>summary::after{transform:translateY(-50%) rotate(0)}
.vbd-qs details>p{padding:0 56px 28px 0}
.vbd-qo ul{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:52px 88px;margin-top:60px}
.vbd-qo li:nth-child(1):nth-last-child(odd){grid-column:1/-1;max-width:none}
.vbd-qo li:nth-child(1):nth-last-child(odd) h3{font-size:clamp(26px,3vw,38px)}
.vbd-qo li:nth-child(1):nth-last-child(odd) p{font-size:21px}
.vbd.vbd-band{padding-bottom:calc(clamp(120px,15vw,240px) + 44px + var(--v-lap))}
.vbd-band .vbd-in{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:36px 72px;align-items:end}
.vbd-band h2{font-size:clamp(40px,6.2vw,90px);line-height:1}
.vbd-band .vbd-acts{margin-top:0;justify-content:flex-end}
.vbd.vbd-poster{padding:0}
.vbd-poster .vbd-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);min-height:640px}
.vbd-poster .vbd-pic{border-radius:0;min-height:420px}
.vbd-poster .vbd-words{align-self:center;max-width:calc(var(--content-width)/2);padding:88px 32px calc(88px + var(--v-lap)) 80px}
.vbd .vbd-poster a.vbd-tel,.vbd-poster a.vbd-tel{display:inline-block;margin-top:26px;padding:6px 0;font-size:clamp(30px,4vw,56px);line-height:1.1;text-decoration:underline;text-decoration-thickness:3px;text-underline-offset:9px;white-space:nowrap}
.vbd-details .vbd-in{display:grid;grid-template-columns:minmax(0,6fr) minmax(0,6fr);gap:56px 88px;align-items:start}
.vbd-details ul{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:34px 40px;padding-top:8px}
.vbd-details li h3{font-size:20px}
.vbd-details li p{font-size:17px;line-height:1.5;color:var(--v-soft)}
.vbd.vbd-foot{padding-top:76px;padding-bottom:40px;--v-bg:color-mix(in srgb,var(--secondary) 84%,#000)}
.vbd-foot .vbd-type.vbd-name{font-size:clamp(34px,5.4vw,76px);line-height:1.02}
.vbd-foot .vbd-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:36px 64px;margin-top:56px}
.vbd-foot .vbd-cols p{font-size:17px;color:var(--v-soft)}
.vbd-foot .vbd-cols p+p{margin-top:8px}
.vbd-foot .vbd-links{display:flex;flex-direction:column;align-items:flex-start}
.vbd-foot p.vbd-legal{max-width:none;margin-top:52px;padding-top:24px;border-top:1px solid var(--v-line);font-size:16px;color:var(--v-soft)}

.vbd-fin-lifted .vbd-btn,.vbd-fin-soft .vbd-btn,.vbd-fin-glass .vbd-btn{box-shadow:0 12px 24px -10px color-mix(in srgb,var(--v-btn) 70%,transparent)}
.vbd-fin-lifted.vbd-mosaic li:nth-child(n),.vbd-fin-lifted.vbd-board ol,.vbd-fin-lifted.vbd-details li,.vbd-fin-lifted.vbd-facts li,.vbd-fin-lifted.vbd-qs details,.vbd-fin-lifted.vbd-qo li,.vbd-fin-lifted.vbd-overlap .vbd-card{box-shadow:0 1px 2px color-mix(in srgb,var(--secondary) 14%,transparent),0 22px 44px -18px color-mix(in srgb,var(--secondary) 34%,transparent)}
.vbd-fin-lifted.vbd-mosaic li:nth-child(n+2),.vbd-fin-lifted.vbd-details li,.vbd-fin-lifted.vbd-facts li,.vbd-fin-lifted.vbd-qs details,.vbd-fin-lifted.vbd-qo li{background:var(--background);--v-ink:var(--text);--v-soft:var(--muted);--v-head:var(--secondary)}
.vbd-fin-lifted.vbd-page{--v-bg:var(--surface)}

.vbd-fin-glass.vbd-page,.vbd-fin-glass.vbd-soft{background:radial-gradient(38% 58% at 8% 12%,color-mix(in srgb,var(--art-d,var(--tint)) 62%,transparent),transparent 100%),radial-gradient(42% 60% at 96% 26%,color-mix(in srgb,var(--art-c,var(--accent)) 34%,transparent),transparent 100%),radial-gradient(50% 56% at 62% 104%,color-mix(in srgb,var(--art-b,var(--tint)) 24%,transparent),transparent 100%),var(--v-bg)}
.vbd-fin-glass.vbd-soft{background:radial-gradient(40% 58% at 94% 6%,color-mix(in srgb,var(--art-d,var(--tint)) 58%,transparent),transparent 100%),radial-gradient(44% 62% at 2% 92%,color-mix(in srgb,var(--art-c,var(--accent)) 32%,transparent),transparent 100%),radial-gradient(40% 46% at 44% -6%,color-mix(in srgb,var(--tint) 70%,transparent),transparent 100%),var(--v-bg)}
.vbd-fin-glass.vbd-page,.vbd-fin-glass.vbd-soft{--v-soft:color-mix(in srgb,var(--text) 88%,var(--background))}
.vbd-fin-glass.vbd-header.vbd-page{background:color-mix(in srgb,var(--background) 86%,var(--tint,var(--surface)))}
.vbd-fin-glass.vbd-mosaic li:nth-child(n+2),.vbd-fin-glass.vbd-details li,.vbd-fin-glass.vbd-facts li,.vbd-fin-glass.vbd-qs details,.vbd-fin-glass.vbd-qo li,.vbd-fin-glass.vbd-signs li,.vbd-fin-glass.vbd-board ol,.vbd-fin-glass .vbd-card{border:1px solid color-mix(in srgb,#fff 78%,transparent);background:color-mix(in srgb,var(--background) 66%,transparent);-webkit-backdrop-filter:blur(20px) saturate(1.5);backdrop-filter:blur(20px) saturate(1.5);box-shadow:0 18px 40px -20px color-mix(in srgb,var(--secondary) 40%,transparent);--v-ink:var(--text);--v-soft:var(--text);--v-head:var(--secondary)}
.vbd-fin-glass .vbd-card{background:color-mix(in srgb,var(--background) 74%,transparent)}
.vbd-fin-glass.vbd-h-poster .vbd-in{padding-bottom:calc(var(--v-lap) + 36px)}
.vbd-fin-glass.vbd-h-poster .vbd-card{border-radius:var(--radius);padding-bottom:46px}
.vbd-fin-glass.vbd-board h3{background:color-mix(in srgb,var(--tint,var(--surface)) 60%,transparent)}
.vbd-fin-glass.vbd-mosaic li:nth-child(1) .vbd-words{margin:16px;padding:26px 28px;border:1px solid color-mix(in srgb,#fff 60%,transparent);border-radius:calc(var(--radius) - 10px);background:color-mix(in srgb,var(--background) 74%,transparent);-webkit-backdrop-filter:blur(20px) saturate(1.5);backdrop-filter:blur(20px) saturate(1.5);--v-head:var(--secondary);--v-ink:var(--text)}
.vbd-fin-glass.vbd-mosaic li:nth-child(1) .vbd-pic{position:absolute;inset:0}
.vbd-fin-glass a.vbd-btn2{background:color-mix(in srgb,var(--v-bg) 46%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}

.vbd-fin-soft.vbd-page,.vbd-fin-soft.vbd-soft{--v-bg:color-mix(in srgb,var(--surface) 72%,var(--tint,var(--surface)))}
.vbd-fin-soft.vbd-header.vbd-page{--v-bg:var(--surface)}
.vbd-fin-soft{--v-up:9px 9px 22px color-mix(in srgb,var(--text) 20%,var(--v-bg)),-9px -9px 22px color-mix(in srgb,#fff 82%,var(--v-bg));--v-in:inset 6px 6px 14px color-mix(in srgb,var(--text) 18%,var(--v-bg)),inset -6px -6px 14px color-mix(in srgb,#fff 82%,var(--v-bg))}
.vbd-fin-soft.vbd-mosaic li:nth-child(n+2),.vbd-fin-soft.vbd-details li,.vbd-fin-soft.vbd-facts li,.vbd-fin-soft.vbd-qs details,.vbd-fin-soft.vbd-qo li,.vbd-fin-soft.vbd-board ol{background:var(--v-bg);border:1px solid color-mix(in srgb,var(--text) 9%,var(--v-bg));box-shadow:var(--v-up);--v-soft:color-mix(in srgb,var(--text) 86%,var(--v-bg))}
.vbd-fin-soft.vbd-board h3{background:none}
.vbd-fin-soft.vbd-board li p{color:var(--v-ink)}
.vbd-fin-soft.vbd-qs details[open]{box-shadow:var(--v-in)}
.vbd-fin-soft.vbd-row3 li::before{background:var(--v-bg);color:var(--v-head);box-shadow:var(--v-up)}
.vbd-fin-soft.vbd-portrait .vbd-pic::before{background:var(--v-bg);box-shadow:var(--v-up)}

.vbd-fin-clay{--v-puff:0 26px 36px -20px color-mix(in srgb,var(--secondary) 46%,transparent),inset 0 -9px 16px color-mix(in srgb,var(--secondary) 13%,transparent),inset 0 9px 14px rgba(255,255,255,.72)}
.vbd-fin-clay a.vbd-btn,.vbd-fin-clay a.vbd-btn2{border:0;border-radius:999px}
.vbd-fin-clay a.vbd-btn{box-shadow:0 16px 22px -10px color-mix(in srgb,var(--v-btn) 72%,transparent),inset 0 -6px 9px rgba(0,0,0,.2),inset 0 5px 8px rgba(255,255,255,.34)}
.vbd-fin-clay a.vbd-btn2{background:var(--background);color:var(--secondary);box-shadow:0 16px 22px -12px color-mix(in srgb,var(--secondary) 44%,transparent),inset 0 -6px 9px color-mix(in srgb,var(--secondary) 13%,transparent)}
.vbd-fin-clay.vbd-mosaic li:nth-child(n+2),.vbd-fin-clay.vbd-details li,.vbd-fin-clay.vbd-facts li,.vbd-fin-clay.vbd-qs details,.vbd-fin-clay.vbd-qo li{border:0;border-radius:calc(var(--radius) + 8px);background:var(--tint,var(--surface));box-shadow:var(--v-puff);--v-ink:var(--text);--v-soft:var(--text);--v-head:var(--secondary)}
.vbd-fin-clay li:nth-child(3n+2),.vbd-fin-clay.vbd-mosaic li:nth-child(3n),.vbd-fin-clay.vbd-qs details:nth-child(even){background:color-mix(in srgb,var(--art-d,var(--surface)) 46%,var(--background))}
.vbd-fin-clay li:nth-child(3n),.vbd-fin-clay.vbd-mosaic li:nth-child(3n+1):nth-child(n+2){background:color-mix(in srgb,var(--art-c,var(--surface)) 30%,var(--background))}
.vbd-fin-clay.vbd-mosaic li:nth-child(1),.vbd-fin-clay.vbd-overlap .vbd-card,.vbd-fin-clay.vbd-board ol{border-radius:calc(var(--radius) + 8px);box-shadow:0 30px 44px -24px color-mix(in srgb,var(--secondary) 60%,transparent)}
.vbd-fin-clay.vbd-row3 li::before,.vbd-fin-clay.vbd-path li::after{box-shadow:0 14px 18px -8px color-mix(in srgb,var(--secondary) 60%,transparent),inset 0 -6px 9px rgba(0,0,0,.24),inset 0 5px 8px rgba(255,255,255,.3)}
.vbd-fin-clay.vbd-row3 li,.vbd-fin-clay.vbd-path li,.vbd-fin-clay.vbd-signs li,.vbd-fin-clay.vbd-index li,.vbd-fin-clay.vbd-portrait li,.vbd-fin-clay.vbd-proof li,.vbd-fin-clay.vbd-board li{background:none}

.vbd-fin-bold{--v-edge:var(--secondary)}
.vbd-fin-bold.vbd-deep{--v-edge:var(--on-dark,#fff)}
.vbd-fin-bold.vbd-header{border-bottom:3px solid var(--secondary)}
.vbd-fin-bold+.vbd-fin-bold:not(.vbd-header){border-top:3px solid var(--secondary)}
.vbd-fin-bold a.vbd-btn,.vbd-fin-bold a.vbd-btn2{border:3px solid var(--v-edge);box-shadow:5px 5px 0 var(--v-edge);transition:transform .12s,box-shadow .12s}
.vbd-fin-bold a.vbd-btn2{background:var(--background);color:var(--secondary)}
.vbd-fin-bold a.vbd-btn:hover,.vbd-fin-bold a.vbd-btn2:hover{transform:translate(3px,3px);box-shadow:2px 2px 0 var(--v-edge)}
.vbd-fin-bold.vbd-mosaic li:nth-child(n),.vbd-fin-bold.vbd-details li,.vbd-fin-bold.vbd-facts li,.vbd-fin-bold.vbd-qs details,.vbd-fin-bold.vbd-qo li,.vbd-fin-bold.vbd-board ol,.vbd-fin-bold.vbd-overlap .vbd-card,.vbd-fin-bold.vbd-row3 li::before{border:3px solid var(--secondary);box-shadow:7px 7px 0 var(--secondary)}
.vbd-fin-bold.vbd-details li,.vbd-fin-bold.vbd-facts li,.vbd-fin-bold.vbd-qs details,.vbd-fin-bold.vbd-qo li{background:var(--background);--v-ink:var(--text);--v-soft:var(--muted);--v-head:var(--secondary)}
.vbd-fin-bold.vbd-row3 li::before{background:var(--tint,var(--surface));color:var(--secondary);box-shadow:4px 4px 0 var(--secondary)}
.vbd-fin-bold.vbd-board li+li{border-top:3px solid var(--secondary)}
.vbd-fin-bold.vbd-h-poster .vbd-card{border:3px solid var(--secondary);border-bottom:0}
.vbd-fin-bold.vbd-portrait .vbd-pic img,.vbd-fin-bold.vbd-portrait .vbd-pic .vbd-art,.vbd-fin-bold.vbd-h-letter .vbd-pic,.vbd-fin-bold.vbd-overlap .vbd-pic,.vbd-fin-bold.vbd-h-arch .vbd-pic{border:3px solid var(--v-edge)}

.vbd-fin-lifted.vbd-details li,.vbd-fin-glass.vbd-details li,.vbd-fin-soft.vbd-details li,.vbd-fin-clay.vbd-details li,.vbd-fin-bold.vbd-details li,.vbd-fin-lifted.vbd-facts li,.vbd-fin-glass.vbd-facts li,.vbd-fin-soft.vbd-facts li,.vbd-fin-clay.vbd-facts li,.vbd-fin-bold.vbd-facts li,.vbd-fin-lifted.vbd-qo li:nth-child(n),.vbd-fin-glass.vbd-qo li:nth-child(n),.vbd-fin-soft.vbd-qo li:nth-child(n),.vbd-fin-clay.vbd-qo li:nth-child(n),.vbd-fin-bold.vbd-qo li:nth-child(n){padding:26px 28px;border-radius:min(var(--radius),30px)}
.vbd-fin-lifted.vbd-details ul,.vbd-fin-glass.vbd-details ul,.vbd-fin-soft.vbd-details ul,.vbd-fin-clay.vbd-details ul,.vbd-fin-bold.vbd-details ul,.vbd-fin-lifted.vbd-facts ul,.vbd-fin-glass.vbd-facts ul,.vbd-fin-soft.vbd-facts ul,.vbd-fin-clay.vbd-facts ul,.vbd-fin-bold.vbd-facts ul{gap:20px;align-items:stretch}
.vbd-fin-lifted.vbd-qo ul,.vbd-fin-glass.vbd-qo ul,.vbd-fin-soft.vbd-qo ul,.vbd-fin-clay.vbd-qo ul,.vbd-fin-bold.vbd-qo ul{gap:24px}
.vbd-fin-lifted.vbd-qs details,.vbd-fin-glass.vbd-qs details,.vbd-fin-soft.vbd-qs details,.vbd-fin-clay.vbd-qs details,.vbd-fin-bold.vbd-qs details{margin-bottom:16px;padding:0 26px;border-radius:min(var(--radius),30px)}
.vbd-fin-lifted.vbd-qs details{border:0}
.vbd-fin-glass.vbd-signs ul{display:grid;gap:14px}
.vbd-fin-glass.vbd-signs li{padding:22px 26px;border-radius:min(var(--radius),30px)}

.vbd-fin-minimal.vbd-tint{--v-bg:var(--surface);--v-line:var(--border);--v-soft:var(--muted)}
.vbd.vbd-wash.vbd-fin-minimal{background:var(--v-bg)}
.vbd-fin-minimal .vbd-art--edge{display:none}
.vbd-fin-minimal h1,.vbd-fin-minimal h2,.vbd-fin-minimal h3,.vbd-fin-minimal .vbd-type{font-weight:min(var(--heading-weight,600),600)}
.vbd.vbd-fin-minimal.vbd-h-words,.vbd.vbd-fin-minimal.vbd-band{padding-bottom:calc(var(--v-gap) + var(--v-lap))}
.vbd-fin-minimal.vbd-h-split .vbd-words{padding-bottom:calc(72px + var(--v-lap))}
.vbd-fin-minimal.vbd-mosaic li:nth-child(n+2){min-height:0;justify-content:flex-start;padding:24px 0 14px;border-top:1px solid var(--v-line);border-radius:0;background:none}
.vbd-fin-minimal.vbd-mosaic li:nth-child(1){background:none;overflow:visible;--v-head:var(--secondary);--v-ink:var(--text)}
.vbd-fin-minimal.vbd-mosaic li:nth-child(1) .vbd-pic{border-radius:var(--radius)!important}
.vbd-fin-minimal.vbd-mosaic li:nth-child(1) .vbd-words{padding:24px 0 0;background:none}
.vbd-fin-minimal.vbd-mosaic ul{gap:30px 44px}
.vbd-fin-minimal.vbd-portrait .vbd-pic::before{display:none}
.vbd-fin-minimal.vbd-portrait .vbd-pic{margin:0}
.vbd-fin-minimal.vbd-layers li:nth-child(n){margin:0;padding:34px 0;border-top:1px solid var(--v-line);border-radius:0;background:none;--v-head:var(--secondary);--v-ink:var(--text)}
.vbd-fin-minimal.vbd-layers li:last-child{padding-bottom:calc(var(--v-gap) + var(--v-lap))}
.vbd-fin-minimal.vbd-row3 li::before{background:none;border:1px solid var(--v-head);color:var(--v-head);font-weight:500}
.vbd-fin-minimal.vbd-path li{border-width:1px}
.vbd-fin-minimal.vbd-board ol{background:none;border-width:1px 0 0;border-radius:0}
.vbd-fin-minimal.vbd-board h3{padding-left:0;background:none;color:var(--v-head)}
.vbd-fin-minimal.vbd-board li p{color:var(--v-ink)}

@media(max-width:1080px){.vbd-details .vbd-in{grid-template-columns:minmax(0,1fr)}.vbd button.vbd-menu{display:inline-flex;align-items:center}.vbd-nav{display:none;position:absolute;top:100%;left:-32px;right:-32px;flex-direction:column;align-items:stretch;gap:0;padding:12px 32px 28px;background:var(--v-bg);border-bottom:1px solid var(--v-line);box-shadow:0 26px 34px rgba(0,0,0,.12)}.vbd-nav.is-open{display:flex}.vbd-nav a.vbd-item{min-height:52px;font-size:20px}.vbd .vbd-nav a.vbd-btn{min-height:56px;margin-top:14px;font-size:18px}.vbd-h-arch .vbd-in,.vbd-portrait .vbd-in{gap:52px}.vbd-path li{padding:36px 64px;grid-template-columns:minmax(0,72px) minmax(0,1fr)}.vbd-path li p{grid-column:2}.vbd-h-letter .vbd-in{gap:56px;grid-template-columns:minmax(0,230px) minmax(0,1fr)}.vbd-poster .vbd-words{padding-left:48px}}
@media(max-width:767px){.vbd{--v-gap:68px;--v-lap:min(var(--section-radius,44px),34px);padding-left:20px;padding-right:20px}.vbd p.vbd-lead,.vbd-h-letter .vbd-words p{font-size:19px}.vbd h1+p,.vbd h2+p{margin-top:18px}.vbd-acts{margin-top:28px;gap:12px}.vbd a.vbd-btn,.vbd a.vbd-btn2{flex:1 1 auto;padding:8px 20px}
.vbd.vbd-header{padding:0 20px}.vbd-bar{min-height:70px;gap:14px}.vbd a.vbd-brand{font-size:19px}.vbd-nav{left:-20px;right:-20px;padding:8px 20px 24px}
.vbd-h-split .vbd-grid,.vbd-h-arch .vbd-in,.vbd-h-letter .vbd-in,.vbd-signs .vbd-in,.vbd-portrait .vbd-in,.vbd-story .vbd-in,.vbd-qs .vbd-in,.vbd-band .vbd-in,.vbd-poster .vbd-grid,.vbd-details .vbd-in,.vbd-proof .vbd-grid,.vbd-h-words .vbd-row,.vbd-index li,.vbd-layers li .vbd-in,.vbd-board li,.vbd-qo ul{grid-template-columns:minmax(0,1fr)}
.vbd-h-split .vbd-grid{min-height:0}.vbd-h-split .vbd-words{grid-column:1;padding:48px 20px 40px}.vbd-h-split .vbd-pic{grid-column:1;height:440px}.vbd-art--edge{height:calc(104px + var(--v-lap))}
.vbd.vbd-h-words{padding-top:48px;padding-bottom:calc(190px + var(--v-lap))}.vbd-h-words h1{font-size:clamp(50px,15.4vw,76px)}.vbd-h-words.vbd-longword h1{font-size:clamp(34px,11.4vw,60px)}.vbd-h-words .vbd-row{margin-top:26px;gap:4px}.vbd-h-words .vbd-acts,.vbd-band .vbd-acts{justify-content:flex-start}.vbd-h-words .vbd-acts{margin-top:24px}.vbd-h-words .vbd-art--edge{height:calc(150px + var(--v-lap))}
.vbd.vbd-h-arch{padding-bottom:0}.vbd-h-arch .vbd-in{min-height:0;gap:0}.vbd-h-arch .vbd-words{padding:52px 0 44px}.vbd-h-arch .vbd-pic{height:430px;min-height:0;margin:0 14px}
.vbd.vbd-h-poster{display:block;min-height:0}.vbd-h-poster .vbd-pic{position:relative;height:380px}.vbd-h-poster .vbd-in{padding:0}.vbd-h-poster .vbd-card{margin-top:-44px;padding:34px 20px calc(48px + var(--v-lap));position:relative}
.vbd-h-letter .vbd-in{gap:28px}.vbd-h-letter .vbd-pic{width:150px}
.vbd.vbd-facts{padding-top:38px;padding-bottom:calc(38px + var(--v-lap))}.vbd-facts ul{grid-template-columns:repeat(2,minmax(0,1fr));gap:26px 20px}.vbd-facts .vbd-type{font-size:19px}.vbd-facts p{font-size:16px}
.vbd-signs .vbd-in,.vbd-qs .vbd-in,.vbd-details .vbd-in{gap:34px}.vbd-signs li{padding:22px 0}
.vbd-mosaic ul{display:flex;flex-direction:column;gap:12px;margin-top:36px}.vbd-mosaic li:nth-child(n):nth-last-child(n){min-height:0;padding:26px 24px}.vbd-mosaic li:nth-child(1):nth-last-child(n){padding:0;min-height:430px}.vbd-mosaic li:nth-child(1) .vbd-words{padding:26px 24px 30px}
.vbd-index ul,.vbd-steps ol,.vbd-qo ul{margin-top:36px}.vbd-index li{padding:24px 0;gap:6px}.vbd-index li a.vbd-link{grid-column:auto}
.vbd.vbd-layers{padding-left:0;padding-right:0;padding-bottom:0}.vbd-layers .vbd-in{padding:0 20px}.vbd-layers ul{margin-top:40px}.vbd-layers li{padding:34px 0 calc(34px + var(--r))}.vbd-layers li:last-child{padding-bottom:calc(48px + var(--v-lap))}.vbd-layers li p{font-size:18px}
.vbd-portrait .vbd-in{gap:52px}.vbd-portrait .vbd-pic{min-height:0;height:400px;margin:0 0 0 16px}.vbd-portrait .vbd-pic::before{inset:16px 16px -16px -16px}.vbd-portrait li{grid-template-columns:minmax(0,1fr);gap:0}
.vbd-overlap .vbd-in{display:block}.vbd-overlap .vbd-pic{min-height:0;height:380px;margin:0}.vbd-overlap .vbd-card{margin:-56px 0 0;padding:32px 22px}
.vbd-story .vbd-in{gap:30px}.vbd-story .vbd-who{flex-flow:row wrap;align-items:center;gap:4px 18px;order:3}.vbd-story .vbd-pic{width:92px}.vbd-story .vbd-who p.vbd-note{margin:0;width:100%}
.vbd-row3 ol{grid-template-columns:minmax(0,1fr);gap:0}.vbd-row3 li{padding:0 0 34px 78px;min-height:92px}.vbd-row3 li::before{position:absolute;top:0;left:0;width:54px;height:54px;font-size:24px;margin:0}.vbd-row3 li:not(:last-child)::after{top:62px;bottom:8px;left:26px;right:auto;border-top:0;border-left:2px solid var(--v-line)}
.vbd-path li,.vbd-path li:nth-child(n){grid-template-columns:minmax(0,1fr);gap:8px;padding:28px 34px}.vbd-path li p{grid-column:1}.vbd-path li:nth-child(odd){padding-left:0;border-radius:0 72px 72px 0}.vbd-path li:nth-child(even){padding-right:0;border-radius:72px 0 0 72px}.vbd-path li:last-child:nth-child(odd){border-radius:0 72px 0 0}.vbd-path li:last-child:nth-child(even){border-radius:72px 0 0 0}
.vbd-board h3{padding:20px 22px}.vbd-board li p{padding:18px 22px 24px}
.vbd-proof .vbd-side{grid-column:1;padding:64px 20px}.vbd-proof ul{grid-column:1;padding:28px 20px calc(48px + var(--v-lap))}
.vbd-qs summary{font-size:20px;padding:20px 44px 20px 0}.vbd-qs details>p{padding:0 0 24px}.vbd-qo ul{gap:34px}
.vbd.vbd-band{padding-bottom:calc(142px + var(--v-lap))}.vbd-band .vbd-in{gap:28px}
.vbd-poster .vbd-grid{min-height:0}.vbd-poster .vbd-pic{min-height:0;height:320px}.vbd-poster .vbd-words{padding:52px 20px calc(56px + var(--v-lap))}.vbd-details ul{gap:26px 20px}
.vbd.vbd-foot{padding-top:56px;padding-bottom:32px}.vbd-foot .vbd-cols{grid-template-columns:minmax(0,1fr);gap:26px;margin-top:34px}.vbd-foot p.vbd-legal{margin-top:34px}}
@media(max-width:767px){.vbd-fin-glass.vbd-h-poster .vbd-in{padding:0 14px calc(var(--v-lap) + 18px)}.vbd-fin-glass.vbd-h-poster .vbd-pic{position:absolute;height:auto;inset:0}.vbd-fin-glass.vbd-h-poster .vbd-card{margin-top:0;padding:30px 22px}.vbd-fin-glass.vbd-h-poster{padding-top:260px!important}.vbd-fin-glass.vbd-mosaic li:nth-child(1) .vbd-words{margin:12px;padding:20px 22px}.vbd-fin-minimal.vbd-mosaic li:nth-child(n+2):nth-last-child(n){padding:20px 0 10px}.vbd-fin-minimal.vbd-board h3{padding:22px 0 0}.vbd-fin-minimal.vbd-board li p{padding:6px 0 22px}.vbd-fin-lifted.vbd-details ul,.vbd-fin-glass.vbd-details ul,.vbd-fin-soft.vbd-details ul,.vbd-fin-clay.vbd-details ul,.vbd-fin-bold.vbd-details ul{grid-template-columns:minmax(0,1fr);gap:14px}.vbd-fin-lifted.vbd-facts ul,.vbd-fin-glass.vbd-facts ul,.vbd-fin-soft.vbd-facts ul,.vbd-fin-clay.vbd-facts ul,.vbd-fin-bold.vbd-facts ul{gap:14px}.vbd-fin-lifted.vbd-facts li,.vbd-fin-glass.vbd-facts li,.vbd-fin-soft.vbd-facts li,.vbd-fin-clay.vbd-facts li,.vbd-fin-bold.vbd-facts li{padding:18px 18px;border-radius:min(var(--radius),24px)}.vbd-fin-lifted.vbd-qs details,.vbd-fin-glass.vbd-qs details,.vbd-fin-soft.vbd-qs details,.vbd-fin-clay.vbd-qs details,.vbd-fin-bold.vbd-qs details{padding:0 20px;margin-bottom:12px}}
@media(max-width:420px){.vbd-details ul{grid-template-columns:minmax(0,1fr)}}
@media(prefers-reduced-motion:reduce){.vbd *{transition:none!important}}
`.replace(/\n+/g,'\n').trim();
