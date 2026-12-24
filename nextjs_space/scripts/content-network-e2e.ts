// End-to-end check of the Content Network real data flow (no HTTP/auth):
// create a network + campaign in the real DB, enable a channel, run the REAL
// AI generation + HIPAA guardrail, store the draft, read it back, then clean up.
import { prisma } from '../lib/db';
import { CHANNEL_MAP } from '../lib/content-network/channels';
import { generateChannelDraft } from '../lib/content-network/generate';
import { SAMPLE_PRACTICE } from '../lib/advanced/mock-data';

async function main() {
  const net = await prisma.cnNetwork.create({
    data: {
      name: `__e2e_${Date.now()}`,
      createdBy: 'e2e-script',
      destinations: { create: [{ channel: 'linkedin', enabled: true }, { channel: 'gbp', enabled: true }] },
    },
  });
  const camp = await prisma.cnCampaign.create({
    data: {
      networkId: net.id,
      name: 'E2E campaign',
      title: 'Three ways telehealth therapy fits a busy schedule',
      bodyHtml: '<p>Telehealth lets people meet a licensed clinician from home. It removes commute time, widens access in rural areas, and makes consistent weekly sessions easier to keep. Appointments are secure and private.</p>',
      author: 'Jane Doe, PMHNP-BC',
      sourceUrl: 'https://example.com/telehealth',
    },
  });

  let okCount = 0;
  for (const ch of ['linkedin', 'gbp']) {
    const def = CHANNEL_MAP[ch];
    const { body, compliance } = await generateChannelDraft({
      channel: def, title: camp.title, articleHtml: camp.bodyHtml, author: camp.author, sourceUrl: camp.sourceUrl, facts: SAMPLE_PRACTICE,
    });
    await prisma.cnDraft.upsert({
      where: { campaignId_channel: { campaignId: camp.id, channel: ch } },
      update: { body, status: 'needs_review', complianceFlags: compliance.flags as any },
      create: { campaignId: camp.id, channel: ch, body, status: 'needs_review', complianceFlags: compliance.flags as any },
    });
    console.log(`\n=== ${def.label} (pass=${compliance.pass}, flags=${compliance.flags.length}) ===`);
    console.log(body.slice(0, 280));
    if (body.length > 20) okCount++;
  }

  const readback = await prisma.cnCampaign.findUnique({ where: { id: camp.id }, include: { drafts: true } });
  console.log(`\nStored drafts in DB: ${readback?.drafts.length}`);

  // cleanup
  await prisma.cnNetwork.delete({ where: { id: net.id } });
  console.log(`Cleaned up. Result: ${okCount === 2 && readback?.drafts.length === 2 ? 'PASS' : 'FAIL'}`);
  await prisma.$disconnect();
}
main().catch(async (e) => { console.error('E2E ERROR:', e?.message || e); await prisma.$disconnect(); process.exit(1); });
