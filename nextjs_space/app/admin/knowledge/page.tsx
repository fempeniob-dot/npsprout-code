export const dynamic = 'force-dynamic';
import { KnowledgeBaseTab } from '@/components/admin/support/knowledge-base-tab';

export default function AdminKnowledgePage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#181e25]">Knowledge Base</h1>
        <p className="mt-1 max-w-2xl text-sm text-[#181e25]/60">
          Manage ChatNode knowledge answers and the existing help articles and sources. Human support stays in NP Sprout. Admins only.
        </p>
      </div>
      <KnowledgeBaseTab />
    </div>
  );
}
