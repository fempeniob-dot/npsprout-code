import React from 'react';
import {createRoot} from 'react-dom/client';
import VisualBuilder from '../../nextjs_space/components/WebsiteBuilder/VisualBuilder';
import {builderTools} from '../../nextjs_space/lib/visual-builder/agent-tools';
import {runBrowserTask} from '../../nextjs_space/lib/browser-vision/runtime';
Object.assign(window,{acceptanceTools:builderTools,acceptanceRun:runBrowserTask});
createRoot(document.getElementById('root')!).render(<VisualBuilder websiteId="cmu94c3im0027q88nfb7oi0po"/>);
