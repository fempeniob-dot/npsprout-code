# Abacus Delivery Checklist

Use this checklist before marking the task complete.

- [ ] Read the complete build prompt and every specification file.
- [ ] Inspected the existing NP Sprout repository and identified actual architecture.
- [ ] Kept the existing LLM provider; did not add Abacus LLM API integration.
- [ ] Added Agent Browser with a pinned compatible version and lockfile update.
- [ ] Installed Chromium using the supported Agent Browser installer.
- [ ] Confirmed a visible headed Chromium window opens for an interactive task.
- [ ] Confirmed the same session is streamed into NP Sprout Browser Monitor.
- [ ] Implemented backend stream bridge; no raw stream port exposed to frontend/network.
- [ ] Implemented remote mouse, keyboard and scrolling with correct coordinate mapping.
- [ ] Implemented AI/Human ownership state machine and safe queue pause.
- [ ] Implemented fresh screenshot/snapshot and stale-ref invalidation on resume.
- [ ] Connected Browser Monitor, AI Workspace and Activity Timeline to shared verified events.
- [ ] Implemented per-task session isolation and per-session action serialization.
- [ ] Added failure handling, reconnect, cleanup and user-visible errors.
- [ ] Added security/redaction and sensitive-action approval checks.
- [ ] Ran the complete acceptance test matrix and documented actual results.
- [ ] Updated setup, development and production deployment documentation.
- [ ] Provided changed-file summary, test report and known limitations.

A mockup, an unconnected iframe, a screenshot-only viewer, a headless-only worker, or a plan without a working implementation does not satisfy this task.
