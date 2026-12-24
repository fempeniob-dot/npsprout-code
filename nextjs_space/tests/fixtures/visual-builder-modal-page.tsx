import {notFound} from 'next/navigation';
import VisualBuilder from '@/components/WebsiteBuilder/VisualBuilder';
export const dynamic='force-dynamic';
export default function Page(){if(process.env.NODE_ENV!=='development')notFound();return <VisualBuilder websiteId="modal-qa"/>;}
