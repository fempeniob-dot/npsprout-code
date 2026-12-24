import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { commandSchema, createSchema, generateSchema, liveChecks, transition, canonicalChannel, StudioError } from '../lib/content-studio/contracts';
import { SAMPLE_PRACTICE } from '../lib/advanced/mock-data';
import { seedContent } from '../lib/advanced/content-store';
import { checkContent, canApprove, bulkEligible, editBody, sweepMissed, backlogState, type ContentItem } from '../lib/advanced/content';
import { parsePosts, generatePosts } from '../lib/content-studio/generation';
import { applyCommand, createDraft, hash, loadFacts, payload, presented } from '../lib/content-studio/server';
import { prisma } from '../lib/db';

const at = '2026-10-17T10:00:00.000Z';
const facts = SAMPLE_PRACTICE;
let passed = 0;
function test(name: string, fn: () => void) { fn(); passed++; console.log(`PASS ${name}`); }
const clean: ContentItem = { id:'fixture', kind:'social', channel:'facebook', title:'Rest and routines', body:'A consistent bedtime can support a calmer evening. Pick one small routine that feels manageable.', scheduledFor:at, status:'needs_review', version:1, source:'manual', dismissed:{}, history:[] };
const cmd = (action: 'approve'|'copy'|'mark_posted', item = clean) => commandSchema.parse({ action, id:item.id, expectedVersion:item.version, ...(action === 'copy' ? {} : {attested:true}) });

test('legacy fixtures retain blocker, warning, clean and missed examples', () => {
  const fixtures = seedContent(at, facts);
  assert(fixtures.some(i => checkContent(i,facts).some(f => f.severity === 'blocker')));
  assert(fixtures.some(i => checkContent(i,facts).some(f => f.severity === 'warning')));
  assert(fixtures.some(i => bulkEligible(i,checkContent(i,facts))));
  assert(sweepMissed(fixtures,at).some(i => i.status === 'missed'));
});
test('legacy approval attestation guard and edit invalidation', () => { assert.equal(canApprove([],{},false).ok,false); assert.equal(editBody({...clean,status:'ready_to_post',approval:{by:'test',at,version:1}},facts,'Changed text',at).approval,undefined); });
test('backlog baseline remains 10', () => assert.equal(backlogState(Array.from({length:11},()=>clean)).paused,true));
test('legacy Google mapping preserves X', () => { assert.equal(canonicalChannel('google_business'),'gbp'); assert.equal(canonicalChannel('x'),'x'); });
test('unknown fields and approval forgery rejected', () => { assert.equal(createSchema.safeParse({title:'x',body:'x',channel:'facebook',status:'posted'}).success,false); assert.equal(commandSchema.safeParse({action:'approve',id:'x',expectedVersion:1,attested:false}).success,false); assert.equal(commandSchema.safeParse({action:'publish',id:'x',expectedVersion:1}).success,false); });
test('generation bounds and rewrite version required', () => { assert.equal(generateSchema.safeParse({requestId:randomUUID(),topic:'Sleep',channel:'facebook',count:6}).success,false); assert.equal(generateSchema.safeParse({requestId:randomUUID(),topic:'Sleep',channel:'facebook',count:1,rewriteId:'x'}).success,false); });
test('TBD and incomplete facts block approval', () => { assert(liveChecks({...clean,body:'Call TBD'},facts).some(f=>f.rule==='missing-facts')); assert(liveChecks(clean,{...facts,credentials:[]}).some(f=>f.rule==='practice-incomplete')); });
test('unsafe fixtures fail closed', () => { for (const body of ['My patient named John felt better.', 'We guarantee a cure.', 'Care nationwide.', 'Crisis support is available.', 'We accept Blue Shield.']) assert.throws(()=>transition({...clean,body},cmd('approve'),facts,at),StudioError); });
test('blockers cannot be dismissed', () => assert.throws(()=>transition({...clean,body:'Guaranteed cure'},commandSchema.parse({action:'dismiss',id:'fixture',expectedVersion:1,rule:'guarantee',reason:'I think this is fine.'}),facts,at),StudioError));
test('manual approval never schedules or publishes', () => { const result=transition(clean,cmd('approve'),facts,at); assert.equal(result.status,'ready_to_post'); assert.equal(result.approval?.version,2); });
test('stale edit is rejected', () => assert.throws(()=>transition({...clean,version:2},cmd('approve'),facts,at),StudioError));
test('copy and mark-posted require approval', () => { assert.throws(()=>transition(clean,cmd('copy'),facts,at),StudioError); assert.throws(()=>transition(clean,cmd('mark_posted'),facts,at),StudioError); });
test('approval reference survives non-content audit events', () => { const approved=transition(clean,cmd('approve'),facts,at); const copied=transition(approved,cmd('copy',approved),facts,at); assert.equal(copied.approval?.version,approved.approval?.version); assert.equal(transition(copied,cmd('mark_posted',copied),facts,at).status,'posted'); });
test('output schema rejects malformed/wrong count/oversized output', () => { assert.throws(()=>parsePosts('bad',1,500)); assert.throws(()=>parsePosts('{"posts":[]}',1,500)); const post={text:'a'.repeat(501),hook:'Title',category:'educational',bestTime:'Not personalised',engagementTip:'Read it'}; assert.throws(()=>parsePosts(JSON.stringify({posts:[post]}),1,500)); });

async function main() {
  const countsBefore = { calendar: await prisma.contentCalendarItem.count(), generated: await prisma.generatedContent.count(), users: await prisma.user.count(), drafts: await prisma.studioDraft.count() };
  let generatedBody: string | undefined;
  if (process.argv.includes('--real-generation')) {
    const posts = await generatePosts({ platform:'facebook',count:1,topic:'A general educational reminder about a steady bedtime routine. No claims about the practice.',facts });
    assert.equal(posts.length,1); assert(posts[0].text.length <= 500); generatedBody=posts[0].text;
    console.log('PASS real configured AI generation and strict output validation'); passed++;
  }
  const rollback = new Error('ROLLBACK_TEST_FIXTURES');
  try {
    await prisma.$transaction(async tx => {
      const user = await tx.user.create({data:{email:`studio-test-${randomUUID()}@example.invalid`,name:facts.clinicianName,role:'user',practiceProfile:{create:{practiceName:facts.practiceName,credentials:facts.credentials,states:facts.licenseStates,licenseStates:facts.licenseStates,insurances:facts.insurances}}}});
      const f = await loadFacts(user.id,tx);
      let row = await createDraft(tx,user.id,{title:clean.title,body:clean.body,channel:'facebook'},f);
      assert.equal(await tx.studioRevision.count({where:{draftId:row.id}}),1); console.log('PASS persistent create and immutable initial revision'); passed++;
      await assert.rejects(()=>applyCommand(tx,'foreign-owner',{action:'edit',id:row.id,expectedVersion:1,body:'Hacked'}),e=>e instanceof StudioError && e.status===404); console.log('PASS cross-owner mutation denied'); passed++;
      let result = await applyCommand(tx,user.id,{action:'approve',id:row.id,expectedVersion:1,attested:true});
      assert.equal(result.item.status,'ready_to_post'); assert.equal(await tx.studioApproval.count({where:{draftId:row.id}}),1);
      result = await applyCommand(tx,user.id,{action:'copy',id:row.id,expectedVersion:result.item.version});
      const storedApproval = await tx.studioApproval.findFirst({where:{draftId:row.id}});
      assert.equal(storedApproval?.hash,hash({title:result.item.title,body:result.item.body,channel:result.item.channel})); console.log('PASS approval hash, attestation and authorised copy'); passed++;
      await assert.rejects(()=>applyCommand(tx,user.id,{action:'edit',id:row.id,expectedVersion:1,body:'Stale overwrite'}),e=>e instanceof StudioError && e.status===409); console.log('PASS stale write rejected without overwrite'); passed++;
      await tx.practiceProfile.update({where:{userId:user.id},data:{phone:'555-0101'}});
      row = (await tx.studioDraft.findUnique({where:{id:row.id}}))!;
      assert.equal(presented(row,await loadFacts(user.id,tx)).status,'needs_review');
      await assert.rejects(()=>applyCommand(tx,user.id,{action:'mark_posted',id:row.id,expectedVersion:row.version,attested:true}),e=>e instanceof StudioError && e.status===409); console.log('PASS practice fact changes block manual-post commands'); passed++;
      result = await applyCommand(tx,user.id,{action:'edit',id:row.id,expectedVersion:row.version,body:'Regular rest supports wellbeing. Consider a simple evening routine.'});
      assert.equal(result.item.approval,undefined);
      result = await applyCommand(tx,user.id,{action:'approve',id:row.id,expectedVersion:result.item.version,attested:true});
      result = await applyCommand(tx,user.id,{action:'mark_posted',id:row.id,expectedVersion:result.item.version,attested:true});
      assert.equal(result.item.status,'posted'); assert(result.item.history.some(h=>h.action.includes('not provider-confirmed'))); console.log('PASS edit, reapproval, manual-post record and audit trail'); passed++;
      result = await applyCommand(tx,user.id,{action:'archive',id:row.id,expectedVersion:result.item.version});
      result = await applyCommand(tx,user.id,{action:'restore',id:row.id,expectedVersion:result.item.version});
      assert.equal(result.item.status,'needs_review'); assert.equal(result.item.approval,undefined);
      assert.equal(await tx.studioRevision.count({where:{draftId:row.id}}),result.item.version); console.log('PASS archive/restore and complete immutable revision sequence'); passed++;
      if (generatedBody) {
        const generated = await createDraft(tx,user.id,{title:'AI evaluation',body:generatedBody,channel:'facebook'},await loadFacts(user.id,tx));
        assert.equal(payload(generated).body,generatedBody); assert.equal(generated.status,'needs_review'); console.log('PASS real generated output persists as unapproved draft'); passed++;
      }
      throw rollback;
    }, {timeout:25000});
  } catch(error) { if(error !== rollback) throw error; }
  const countsAfter = { calendar: await prisma.contentCalendarItem.count(), generated: await prisma.generatedContent.count(), users: await prisma.user.count(), drafts: await prisma.studioDraft.count() };
  assert.deepEqual(countsAfter,countsBefore); console.log('PASS rollback: no fixture accounts/drafts retained; legacy row counts unchanged'); passed++;
  console.log(`RESULT ${passed} checks passed. UI, provider delivery, reminders and clinical acceptance not tested.`);
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>prisma.$disconnect());
