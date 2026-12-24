# Right dock and browser tabs — implementation checkpoint

## Implemented
- Chat-first canvas reserves a right mascot lane, including phone layouts. Chat opening expands the rail; deliberate double-click still huddles it. Fixed dock stays at right/top.
- Chat navigation uses a full-height 6px left edge, translating a drawer horizontally. Closed drawer is inert. Keyboard and touch trigger retained without visible hamburger.
- Each available agent panel now has Chat/Browser views, reusing AgentWorkSurface/EmbeddedLiveFeed. Chat remains mounted and sharing switches recipient back to chat. Ava has no browser control.
- Existing remote-browser tools wired into model protocol: open_tab, switch_tab by observed stable UUID, close_tab. Snapshot includes real context tab metadata; toolbar dispatches existing screenshot-bound input route after takeover.
- New remote sessions default to browser-native elements + AX outline + screenshots, preserving explicit visual mode. Tab mutations require result verification before model completion.
- site-preview excluded from concierge to avoid recursive embedded workspace.

## Verified this turn
- test_nextjs_project: TypeScript exit 0, build exit 0, dev HTTP 200.
- Generic marketing-page button scanner flags remain (same classes previously noted). Not fixed in this scoped change.

## NOT verified / next work
- MUST manually browser-test the reported right dock/maximize, actual drag into two/three panels, huddle, edge hover drawer, and phone widths before deployment. No manual acceptance ran after these edits.
- MUST run agent-chat-tabs and mascot-drop regressions plus remote-browser integration. remote-browser test updated to UUID tab switching but not run.
- Add tests for model protocol tab schemas, screenshot stale rejection after switching, takeover requirements, tab cap, cross-session isolation and synthetic DOM AX grounding.
- Check phone 320px composer with reserved 96px rail lane; may need responsive refinement.
- Inspect embedded feed reopening/selecting correct agent session. Sessions remain existing process-local runtime (15min/35steps, 5 sessions/5 tabs). No durable worker/60-minute guarantee implemented.
- Existing AX outline still emits names and values from CDP; audit private subtree filtering before stronger privacy claims. Do not claim full source-code access.
- Broader v3 roadmap/alternative-browser benchmark remains unfinished; no replacement installed.

No model/provider replacement, no live task submissions, no practice records altered this turn. Preserve unrelated backend/ledger work. Do not deploy until manual acceptance completes.
