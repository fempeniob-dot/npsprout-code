from pathlib import Path
p=Path(__file__).resolve().parents[1]/'nextjs_space/components/ai-team/knowledge-base.tsx'
s=p.read_text()
s=s.replace("const card='rounded", "const card='min-w-0 rounded")
s=s.replace("const [flow,setFlow]", "const [showAllActivity,setShowAllActivity]=useState(false);\n const [flow,setFlow]")
s=s.replace('grid items-start gap-4 xl:grid-cols-', 'grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-')
s=s.replace('<aside className={`${card} !p-3`} aria-label="Knowledge by agent">', '<label className="block text-sm font-semibold xl:hidden">Selected agent<select className={`${input} mt-2`} value={selectedId} disabled={busy} onChange={e=>onSelect(e.target.value as AiAgent[\'id\'])}>{AI_AGENTS.map(a=><option key={a.id} value={a.id}>{a.name} — {a.role}</option>)}</select></label><aside className={`${card} hidden !p-3 xl:block`} aria-label="Knowledge by agent">')
source_start=s.index('    <section className={card}><div className="flex items-center gap-2"><BookOpen')
source_end=s.index('\n    <section className={card}><h2 className="flex',source_start)
sources=s[source_start:source_end]
s=s[:source_start]+s[source_end:]
skills_start=s.index('    <section className={card}><h2 className="flex items-center gap-2 font-semibold"><Layers')
tools_end=s.index('<p className="flex gap-2 px-2',skills_start)
capabilities=s[skills_start:tools_end]
s=s[:skills_start]+sources+s[tools_end:]
activity=s.index('    <section className={card}><h2 className="flex')
s=s[:activity]+'    <div className="grid gap-4 2xl:grid-cols-2">'+capabilities+'</div>\n'+s[activity:]
s=s.replace('data.events.map(e=>', '(showAllActivity?data.events:data.events.slice(0,4)).map(e=>')
s=s.replace('</ol>:<p className="mt-4 text-sm', '</ol>:<p className="mt-4 text-sm')
s=s.replace('Source imports and review decisions will appear here.</p>}</section>', 'Source imports and review decisions will appear here.</p>}{(data?.events.length||0)>4&&<button className={`${button} mt-4`} onClick={()=>setShowAllActivity(v=>!v)}>{showAllActivity?\'Show recent activity\':\'View more activity\'}</button>}</section>')
s=s.replace('text-[11px]', 'text-xs')
p.write_text(s)
print('Knowledge layout updated: centered capability panels, right-side sources, compact mobile selector.')
