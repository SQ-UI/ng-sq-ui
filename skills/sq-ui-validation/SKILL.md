---
name: sq-ui-validation
description: Validate generated ng-sq-ui applications and repair concrete build or browser diagnostics.
---

Run `validate_ui` on the applied artifact. Dependency installation is explicit through its install option. Poll `get_job` until complete or failed; inspect both the job and report statuses.

After manual edits, use `inspect_artifact` to check hashes, local imports, installed package versions and the theme. `adopt_artifact` prepares a metadata-only changeset for review; applying it accepts current files without rewriting them. Custom files remain protected from regeneration. Resolve missing imports and version/theme mismatches before export.

Repair errors using the exact registry API, then repeat the affected checks. A template syntax parse does not replace strict Angular compilation. Run `preview_ui` for requested routes, widths and themes, and examine screenshots as well as diagnostics.

Existing projects use `output.project`, `buildTarget` and `configuration` when discovery is ambiguous. Preview supports nested route paths, hash/path routing and base href. Supply a local JSON `setup` fixture containing only localStorage/sessionStorage maps for protected demo routes. Verify the reported URL and heading; a redirected login page is a failed route check.

New application/page projects include `test:ui` and a durable Playwright harness with declared dependencies. Existing integrations include the harness and host setup instructions. Exercise open dropdowns and dialogs as well as initial screens. Exported existing-project files are a workspace overlay; validate the route/style integrations in a fresh host.

Use `cancel_job` to stop an obsolete run and `stop_preview` when a live preview is no longer needed. Handover includes artifact paths, commands and the actual passed/failed/not-run checks.
