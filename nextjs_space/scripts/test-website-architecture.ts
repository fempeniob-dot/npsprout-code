import assert from 'node:assert/strict';
import { ArchitectureSchema, buildWebsiteArchitecture, parseArchitecture, publishedArchitecture, visiblePages } from '../lib/website-architecture';
import { contentSnapshot, publicationSnapshot, websiteChecks } from '../lib/website-experience';
import { GALLERY_TEMPLATES } from '../lib/website-template-gallery';
import { buildPreviewSettings } from '../lib/template-preview-settings';
import { REFERENCE_DESIGNS } from '../lib/website-reference-designs';
let checks=0;
function ok(value:unknown,message:string){assert.ok(value,message);checks++;}
for(const template of GALLERY_TEMPLATES){
 const settings=buildPreviewSettings(template); const doc=settings.siteArchitecture;
 ok(ArchitectureSchema.safeParse(doc).success,`${template.id}: valid architecture`);
 for(const kind of ['home','about','services','admissions','insurance','resources','contact']) ok(doc.pages.some(p=>p.kind===kind),`${template.id}: ${kind}`);
 ok(new Set(doc.pages.map(p=>p.slug)).size===doc.pages.length,`${template.id}: unique URLs`);
 ok(doc.pages.every(p=>p.kind==='home'||p.blocks.some(b=>b.body.trim())),`${template.id}: filled pages`);
}
ok(REFERENCE_DESIGNS.length===5,'Five original designs');
ok(new Set(GALLERY_TEMPLATES.map(t=>t.id)).size===GALLERY_TEMPLATES.length,'Gallery template IDs remain unique');
ok(REFERENCE_DESIGNS.every(d=>GALLERY_TEMPLATES.filter(t=>t.designStyle===`premium-${d.id}`).length===1),'New premium styles do not override existing designs');
for(const design of REFERENCE_DESIGNS)ok(GALLERY_TEMPLATES.some(t=>t.id===design.id&&t.designStyle===`premium-${design.id}`&&t.premium),`${design.id}: premium gallery entry`);
const settings={heroTitle:'Care with clarity',aboutContent:'Our approach, supplied by the owner.',servicesList:[{name:'Consultation',description:'A'.repeat(1200)},{name:'Consultation',description:'A second format.'}],contactEmail:'example@example.invalid'};
const doc=buildWebsiteArchitecture(settings,{practiceName:'Fixture Practice',specialties:['Anxiety','Anxiety'],insurances:[]});
ok(!!parseArchitecture(doc),'Long content and duplicate names are valid');
ok(doc.pages.find(p=>p.kind==='about')?.blocks[0].body===settings.aboutContent,'Owner-provided copy retained');
ok(!JSON.stringify(doc).includes('accept most insurance'),'No unconfirmed insurance claims');
const hidden={...doc,pages:doc.pages.map(p=>p.id==='services'?{...p,enabled:false}:p)};
ok(!visiblePages(hidden).some(p=>p.parentId==='services'||p.id==='services'),'Hidden menu hides children');
const snapshot=publicationSnapshot({siteArchitecture:hidden});
ok(!!parseArchitecture(snapshot.siteArchitecture),'Filtered publication remains valid');
ok(!snapshot.siteArchitecture.pages.some((p:any)=>p.parentId==='services'),'Hidden child content not in public snapshot');
ok(contentSnapshot({siteArchitecture:hidden}).siteArchitecture.pages.length===doc.pages.length,'Draft versions preserve hidden pages');
ok(publishedArchitecture({siteArchitecture:doc,publishedContent:{heroTitle:'Legacy'}})===null,'Old published snapshot never exposes newer draft architecture');
ok(!parseArchitecture({...doc,pages:[...doc.pages,doc.pages[1]]}),'Duplicate addresses rejected');
ok(!parseArchitecture({...doc,pages:doc.pages.map(p=>p.id==='services'?{...p,parentId:p.id}:p)}),'Cycles rejected');
const broken={...doc,pages:doc.pages.map(p=>p.id==='about'?{...p,headline:'',blocks:[]}:p)};
ok(websiteChecks({...settings,siteArchitecture:broken}).some(i=>i.id==='page-about-empty'&&i.severity==='error'),'Empty published pages blocked');
ok(!buildWebsiteArchitecture({heroTitle:'Small practice'}).pages.some(p=>p.kind==='condition'||p.kind==='service'),'Unknown specialties/services never fabricated');
console.log(`PASS: ${checks} assertions across ${GALLERY_TEMPLATES.length} template maps, five premium designs, page validation, hidden-page filtering, and publication isolation.`);
