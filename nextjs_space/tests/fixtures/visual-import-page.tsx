'use client';
import {useEffect,useState} from 'react';
import VisualBuilder from '@/components/WebsiteBuilder/VisualBuilder';
import {WebsiteDraftPreview} from '@/components/website-draft-preview';
export default function ImportFixture(){
 const [settings,setSettings]=useState<any>(null),[source,setSource]=useState(false);
 useEffect(()=>{setSource(new URLSearchParams(location.search).has('source'));fetch('/api/visual-builder/import-qa').then(r=>r.json()).then(d=>setSettings(d.sourceSettings));},[]);
 return source?<div style={{width:1000}}>{settings&&<WebsiteDraftPreview settings={settings} mobile={false}/>}</div>:<VisualBuilder websiteId="import-qa"/>;
}
