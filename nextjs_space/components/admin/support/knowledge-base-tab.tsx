'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ExternalLink, FlaskConical, Globe, Loader2, Plus, Sparkles, ThumbsDown, ThumbsUp, Trash2, UploadCloud, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { ageLabel } from '@/components/support/support-inbox-client';
import { SourcesPanel, type SourcesPanelHandle } from './sources-panel';
import { ChatnodePanel } from './chatnode-panel';

const API = '/api/admin/support/articles';

type Article = { id: string; slug: string; title: string; category: string; body: string; keywords: string[]; relatedPath: string | null; audience: string; published: boolean; source: string; helpfulCount: number; notHelpfulCount: number; updatedAt: string };
type Gap = { id: string; question: string; answer: string; confidence: string; feedback: string | null; pageUrl: string | null; createdAt: string; member: string };
type Data = { categories: { id: string; label: string }[]; articles: Article[]; gaps: Gap[] };
type Coverage = { coverage: 'high' | 'low' | 'none'; passage: { sourceId: string; title: string; url: string | null; kind: string; snippet: string } | null };
type Draft = { id?: string; title: string; category: string; body: string; keywords: string; relatedPath: string; audience: string; published: boolean };

const SOURCES_API = '/api/admin/support/sources';
/** How many of the newest unanswered questions are checked against sources automatically. */
const AUTO_CHECK = 30;

const EMPTY: Draft = { title: '', category: 'troubleshooting', body: '', keywords: '', relatedPath: '', audience: 'all', published: true };

export function KnowledgeBaseTab() {
  const [data, setData] = useState<Data | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [question, setQuestion] = useState('');
  const [plan, setPlan] = useState('free');
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ answer: string; link: { path: string; label: string } | null; confidence: string; needsHuman: boolean; matches: { id: string; title: string; score: number }[]; citations?: { title: string; url: string | null }[]; sourceMatches?: { title: string; url: string | null; score: number }[] } | null>(null);

  const [coverage, setCoverage] = useState<Record<string, Coverage>>({});
  const [checkingIds, setCheckingIds] = useState<string[]>([]);
  const sourcesRef = useRef<SourcesPanelHandle>(null);
  const testRef = useRef<HTMLElement>(null);

  const checkCoverage = useCallback(async (items: Gap[]) => {
    if (!items.length) return;
    const ids = items.map((g) => g.id);
    setCheckingIds((c) => Array.from(new Set([...c, ...ids])));
    try {
      const res = await fetch(SOURCES_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'match_gaps', items: items.map((g) => ({ id: g.id, question: g.question })) }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error || 'Could not check sources');
      setCoverage((c) => ({ ...c, ...(j.matches as Record<string, Coverage>) }));
    } catch (e: any) {
      console.error('[admin support] gap coverage failed', e);
      toast.error(e?.message || 'Could not check sources');
    } finally {
      setCheckingIds((c) => c.filter((id) => !ids.includes(id)));
    }
  }, []);

  const load = useCallback(async (withCoverage = false) => {
    try {
      const res = await fetch(API, { cache: 'no-store' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error || 'Could not load articles');
      setData(j as Data);
      if (withCoverage) void checkCoverage((j as Data).gaps.slice(0, AUTO_CHECK));
    } catch (e: any) {
      console.error('[admin support] articles failed', e);
      toast.error(e?.message || 'Could not load articles');
    }
  }, [checkCoverage]);
  useEffect(() => { void load(true); }, [load]);

  /** Sources changed — re-check the questions already looked at (plus the newest ones). */
  const recheckCoverage = () => {
    if (!data) return;
    const seen = new Set(Object.keys(coverage));
    void checkCoverage(data.gaps.filter((g, i) => i < AUTO_CHECK || seen.has(g.id)).slice(0, 40));
  };

  const post = async (body: Record<string, unknown>) => {
    const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j?.error || 'That did not work');
    return j;
  };

  const saveDraft = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      await post({ action: draft.id ? 'update' : 'create', ...draft, relatedPath: draft.relatedPath.trim() || null });
      toast.success(draft.id ? 'Article updated' : 'Article added');
      setDraft(null);
      await load();
    } catch (e: any) { toast.error(e?.message || 'Could not save'); } finally { setSaving(false); }
  };

  const togglePublish = async (a: Article) => {
    try { await post({ action: 'publish', id: a.id, published: !a.published }); await load(); } catch (e: any) { toast.error(e?.message); }
  };
  const remove = async (a: Article) => {
    if (!confirm(`Delete “${a.title}”? Ava will stop using it right away.`)) return;
    try { await post({ action: 'delete', id: a.id }); toast.success('Deleted'); if (draft?.id === a.id) setDraft(null); await load(); } catch (e: any) { toast.error(e?.message); }
  };
  const generate = async () => {
    setGenerating(true);
    try { const j = await post({ action: 'generate_drafts' }); toast.success(j.created ? `${j.created} draft${j.created === 1 ? '' : 's'} added — review and publish them` : 'Every starter article already exists'); await load(); } catch (e: any) { toast.error(e?.message); } finally { setGenerating(false); }
  };
  const runTest = async (q: string) => {
    setTesting(true); setResult(null);
    try { setResult(await post({ action: 'test', question: q, plan })); } catch (e: any) { toast.error(e?.message); } finally { setTesting(false); }
  };
  const test = async () => { if (question.trim()) await runTest(question); };
  const testGap = (g: Gap) => {
    setQuestion(g.question);
    testRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    void runTest(g.question);
  };

  const edit = (a: Article) => setDraft({ id: a.id, title: a.title, category: a.category, body: a.body, keywords: a.keywords.join(', '), relatedPath: a.relatedPath ?? '', audience: a.audience, published: a.published });
  const fromGap = (g: Gap) => { setDraft({ ...EMPTY, title: g.question.slice(0, 120), body: '', keywords: '', published: false }); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const grouped = useMemo(() => {
    if (!data) return [];
    return data.categories
      .map((c) => ({ ...c, items: data.articles.filter((a) => a.category === c.id && (filter === 'all' || (filter === 'draft' ? !a.published : a.published))) }))
      .filter((c) => c.items.length);
  }, [data, filter]);

  if (!data) return <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>;
  const drafts = data.articles.filter((a) => !a.published).length;
  const coveredNow = data.gaps.filter((g) => coverage[g.id]?.coverage === 'high').length;
  const notCovered = data.gaps.filter((g) => coverage[g.id]?.coverage === 'none').length;

  return (
    <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
      <div className="min-w-0 space-y-4">
        <ChatnodePanel />
        <SourcesPanel ref={sourcesRef} onChange={recheckCoverage} />
        {draft ? (
          <section className="rounded-xl border border-[#23864f]/30 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#181e25]">{draft.id ? 'Edit article' : 'New article'}</h2>
              <button type="button" onClick={() => setDraft(null)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#181e25]/50 hover:bg-[#f6f3ee]" aria-label="Cancel"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-3 space-y-3">
              <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Title — phrase it like the question members ask" aria-label="Title" />
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs text-[#181e25]/70">Category
                  <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-[#181e25]/15 bg-white px-2 text-sm">
                    {data.categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                </label>
                <label className="text-xs text-[#181e25]/70">Who sees it
                  <select value={draft.audience} onChange={(e) => setDraft({ ...draft, audience: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-[#181e25]/15 bg-white px-2 text-sm">
                    <option value="all">Everyone</option><option value="free">Free plan</option><option value="starter">Starter plan</option><option value="pro">Pro plan</option>
                  </select>
                </label>
              </div>
              <Textarea value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} rows={8} placeholder="Plain-language answer. Short steps work best — Ava quotes from this." aria-label="Body" />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-[#181e25]/70">Keywords (comma separated)<Input value={draft.keywords} onChange={(e) => setDraft({ ...draft, keywords: e.target.value })} className="mt-1" placeholder="invoice, receipt, billing" /></label>
                <label className="text-xs text-[#181e25]/70">Related page<Input value={draft.relatedPath} onChange={(e) => setDraft({ ...draft, relatedPath: e.target.value })} className="mt-1" placeholder="/settings" /></label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-sm text-[#181e25]/80"><Switch checked={draft.published} onCheckedChange={(v) => setDraft({ ...draft, published: v })} /> Published (Ava can use it)</label>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>Cancel</Button>
                  <Button size="sm" onClick={saveDraft} disabled={saving || !draft.title.trim() || !draft.body.trim()} className="bg-[#23864f] text-white hover:bg-[#1c6d41]">{saving ? 'Saving…' : 'Save article'}</Button>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setDraft({ ...EMPTY })} className="bg-[#23864f] text-white hover:bg-[#1c6d41]"><Plus className="mr-1 h-3.5 w-3.5" /> New article</Button>
            <Button size="sm" variant="outline" onClick={generate} disabled={generating} className="border-[#181e25]/15"><Sparkles className="mr-1 h-3.5 w-3.5" /> {generating ? 'Generating…' : 'Generate drafts'}</Button>
            <div className="ml-auto inline-flex rounded-lg border border-[#181e25]/10 bg-white p-0.5 text-xs">
              {([['all', `All (${data.articles.length})`], ['published', 'Published'], ['draft', `Drafts${drafts ? ` (${drafts})` : ''}`]] as const).map(([k, l]) => (
                <button key={k} type="button" onClick={() => setFilter(k)} className={`rounded-md px-2.5 py-1.5 font-medium ${filter === k ? 'bg-[#23864f] text-white' : 'text-[#181e25]/65 hover:bg-[#f6f3ee]'}`}>{l}</button>
              ))}
            </div>
          </div>
        )}

        {grouped.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#181e25]/15 bg-white px-4 py-8 text-center text-sm text-[#181e25]/60">No articles here yet. Tap <strong>Generate drafts</strong> for a starter set, or write one.</div>
        ) : grouped.map((c) => (
          <section key={c.id}>
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#181e25]/55">{c.label} <span className="font-normal">({c.items.length})</span></h3>
            <ul className="divide-y divide-[#181e25]/5 overflow-hidden rounded-xl border border-[#181e25]/10 bg-white shadow-sm">
              {c.items.map((a) => (
                <li key={a.id} className={`flex items-center gap-3 px-3 py-2.5 ${draft?.id === a.id ? 'bg-[#f3faf6]' : ''}`}>
                  <button type="button" onClick={() => edit(a)} className="min-w-0 flex-1 text-left">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="truncate text-sm font-medium text-[#181e25]">{a.title}</span>
                      {!a.published && <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-medium text-amber-800">draft</span>}
                      {a.audience !== 'all' && <span className="rounded-full bg-[#f6f3ee] px-1.5 text-[10px] text-[#181e25]/60">{a.audience}</span>}
                    </div>
                    <div className="mt-0.5 flex items-center gap-3 text-[11px] text-[#181e25]/50">
                      <span className="inline-flex items-center gap-0.5"><ThumbsUp className="h-3 w-3" /> {a.helpfulCount}</span>
                      <span className="inline-flex items-center gap-0.5"><ThumbsDown className="h-3 w-3" /> {a.notHelpfulCount}</span>
                      <span>updated {ageLabel(a.updatedAt)} ago</span>
                    </div>
                  </button>
                  <Switch checked={a.published} onCheckedChange={() => togglePublish(a)} aria-label={`Publish ${a.title}`} />
                  <button type="button" onClick={() => remove(a)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#181e25]/40 hover:bg-red-50 hover:text-red-700" aria-label={`Delete ${a.title}`}><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <aside className="space-y-4">
        <section ref={testRef} className="scroll-mt-4 rounded-xl border border-[#181e25]/10 bg-white p-4 shadow-sm">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#181e25]"><FlaskConical className="h-4 w-4 text-[#23864f]" /> Test a question</h2>
          <p className="mt-0.5 text-xs text-[#181e25]/55">Test the built-in knowledge base and its sources. To test ChatNode, use the ChatNode panel.</p>
          <form onSubmit={(e) => { e.preventDefault(); void test(); }} className="mt-3 space-y-2">
            <Textarea value={question} onChange={(e) => setQuestion(e.target.value)} rows={2} placeholder="How do I change my plan?" aria-label="Question" />
            <div className="flex items-center gap-2">
              <select value={plan} onChange={(e) => setPlan(e.target.value)} className="h-8 rounded-md border border-[#181e25]/15 bg-white px-2 text-xs" aria-label="Member plan">
                <option value="free">as Free member</option><option value="starter">as Starter member</option><option value="pro">as Pro member</option>
              </select>
              <Button type="submit" size="sm" disabled={testing || !question.trim()} className="ml-auto bg-[#23864f] text-white hover:bg-[#1c6d41]">{testing ? 'Asking…' : 'Ask Ava'}</Button>
            </div>
          </form>
          {result && (
            <div className="mt-3 rounded-lg bg-[#f3faf6] p-3 text-sm">
              <p className="whitespace-pre-wrap text-[#181e25]">{result.answer}</p>
              {result.link && <p className="mt-1 text-xs text-[#23864f]">Link offered: {result.link.label} ({result.link.path})</p>}
              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                <span className={`rounded-full px-2 py-0.5 ${result.confidence === 'high' ? 'bg-emerald-100 text-emerald-800' : result.confidence === 'low' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'}`}>confidence: {result.confidence}</span>
                {result.needsHuman && <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-800">would offer a human</span>}
              </div>
              <div className="mt-2 text-[11px] text-[#181e25]/55">{result.matches.length ? `Articles used: ${result.matches.map((m) => m.title).join('; ')}` : 'No article matched — write one below.'}</div>
              <div className="mt-1 text-[11px] text-[#181e25]/55">
                {result.citations?.length ? (
                  <>
                    Sources cited:{' '}
                    {result.citations.map((c, i) => (
                      <span key={i}>
                        {i > 0 && '; '}
                        {c.url ? <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-[#23864f] underline">{c.title}</a> : c.title}
                      </span>
                    ))}
                  </>
                ) : result.sourceMatches?.length ? (
                  `Passages offered (not cited): ${result.sourceMatches.map((s) => `${s.title} (${s.score})`).join('; ')}`
                ) : (
                  'No source passage matched.'
                )}
              </div>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#181e25]/10 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-[#181e25]">Unanswered questions <span className="font-normal text-[#181e25]/50">({data.gaps.length})</span></h2>
          <p className="mt-0.5 text-xs text-[#181e25]/55">Members asked these and Ava had no good answer (thumbs-down or no match). Each one is checked against your sources — add a website or file that covers it, or write an article.</p>
          {coveredNow + notCovered > 0 && (
            <p className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
              {coveredNow > 0 && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800">{coveredNow} now covered by sources</span>}
              {notCovered > 0 && <span className="rounded-full bg-[#181e25]/5 px-2 py-0.5 text-[#181e25]/65">{notCovered} not covered yet</span>}
            </p>
          )}
          {data.gaps.length === 0 ? (
            <p className="mt-3 text-xs text-[#181e25]/55">Nothing yet — gaps show up here as members chat with Ava.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[#181e25]/5">
              {data.gaps.map((g) => {
                const cov = coverage[g.id];
                const checking = checkingIds.includes(g.id);
                return (
                  <li key={g.id} className="py-2.5">
                    <p className="text-sm text-[#181e25]">{g.question}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#181e25]/50">
                      <span>{g.member}</span><span>· {ageLabel(g.createdAt)} ago</span>
                      {g.feedback === 'down' && <span className="inline-flex items-center gap-0.5 text-red-700"><ThumbsDown className="h-3 w-3" /> not helpful</span>}
                      {g.confidence === 'none' && <span className="text-amber-700">no match</span>}
                    </div>
                    {checking && !cov ? (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-[#181e25]/45"><Loader2 className="h-3 w-3 animate-spin" /> Checking your sources…</p>
                    ) : cov && cov.passage && cov.coverage !== 'none' ? (
                      <div className={`mt-1.5 rounded-lg px-2.5 py-1.5 text-[11px] ${cov.coverage === 'high' ? 'bg-emerald-50' : 'bg-amber-50'}`}>
                        <p className={`font-medium ${cov.coverage === 'high' ? 'text-emerald-800' : 'text-amber-800'}`}>
                          {cov.coverage === 'high' ? 'Covered now by ' : 'Partly covered by '}
                          {cov.passage.url ? (
                            <a href={cov.passage.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 underline">{cov.passage.title}<ExternalLink className="h-3 w-3" /></a>
                          ) : (
                            <span>{cov.passage.title}</span>
                          )}
                        </p>
                        {cov.passage.snippet && <p className="mt-0.5 line-clamp-2 text-[#181e25]/65">{cov.passage.snippet}</p>}
                      </div>
                    ) : cov ? (
                      <p className="mt-1.5 text-[11px] text-[#181e25]/50">No source covers this yet.</p>
                    ) : null}
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium">
                      {!cov && !checking && <button type="button" onClick={() => checkCoverage([g])} className="text-[#181e25]/60 hover:text-[#23864f]">Check sources</button>}
                      {cov && cov.coverage !== 'none' && <button type="button" onClick={() => testGap(g)} className="inline-flex items-center gap-1 text-[#181e25]/60 hover:text-[#23864f]"><FlaskConical className="h-3 w-3" /> Test with Ava</button>}
                      <button type="button" onClick={() => sourcesRef.current?.focusWebsite()} className="inline-flex items-center gap-1 text-[#181e25]/60 hover:text-[#23864f]"><Globe className="h-3 w-3" /> Add a website</button>
                      <button type="button" onClick={() => sourcesRef.current?.openUpload()} className="inline-flex items-center gap-1 text-[#181e25]/60 hover:text-[#23864f]"><UploadCloud className="h-3 w-3" /> Upload a file</button>
                      <button type="button" onClick={() => fromGap(g)} className="ml-auto text-[#23864f] hover:underline">Write an article ›</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}
