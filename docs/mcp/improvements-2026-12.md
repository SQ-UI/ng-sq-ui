# December 2026 improvements review

Reviewed `SQ_UI_MCP_REVIEW_AND_IMPROVEMENTS.md` from the playground consumer on 2026-12-03 against this repository. Historical browser measurements in that plan were treated as reproduction leads. Implementation belongs in the libraries and generator; the consumer's custom authentication, icons and other source were preserved.

| Finding | Decision and implementation |
| --- | --- |
| F1: interactive theme contrast | Accepted. Dropdown states use semantic surface/text pairs; filled tones have independent foreground tokens. Theme checks cover the pairs used by these states. The generated browser harness audits open, hovered, keyboard-highlighted and selected dropdowns and deletion dialogs. |
| F2: artifact/export drift | Accepted. `inspect_artifact` diagnoses hashes, missing imports, theme references and installed versions, including nested umbrella dependencies. `adopt_artifact` creates a metadata-only changeset with stale-plan checks and protects accepted custom files from regeneration. Exports reject drift and missing local dependencies. Existing-project exports explicitly contain workspace-relative overlays and route/style integrations. |
| F3: immutable row identity/focus | Accepted. Tracking derives the key from the supplied old/new row, while uniqueness validation remains separate. Surviving controls retain focus after row movement; removed controls are not restored. Unit and browser fixtures cover immutable edits, refresh, reordering and filtering. |
| F4: native accessibility/form hints | Accepted as an extension of existing ARIA forwarding. Added native button focus and input hints/constraints. The generated mobile trigger uses `sq-button`, expanded state and a real navigation target. A second native-button directive would duplicate the current wrapper API, so it was not added. |
| F5: existing-project preview | Accepted. Discovery reads Angular application targets, configurations, output paths and base href. Preview supports nested hash/path routes and explicit demo storage fixtures; it records URL/heading mismatches instead of accepting login redirects as successful page checks. |
| F6: repeatable browser workflow | Accepted. Application/page projects include a standalone Playwright/axe harness and config, direct test dependencies and setup instructions. Existing integrations include the harness and host setup instructions. CI exercises it and retains reports/screenshots. |
| F7: skill metadata | Accepted. Overview reads `frontmatter.name` and `frontmatter.description` from the installed SDK contract. Protocol tests read every advertised skill resource. |
| F8: generator consistency | Accepted. CRUD actions and the mobile menu use SQ buttons; user filters use SQ dropdowns. Navigation remains anchors. Native theme selection remains a supported platform control. |
| F9: demo authentication | Accepted as opt-in `auth: "demo"`, requiring the current input API. Login/register, validation, password confirmation, sign out, session state and route guards compose together. The UI states that credentials are not verified and accounts are not created. Only name/email are stored; passwords remain transient form values. Production authentication remains an explicit integration. |

## Versions and migration

The new source versions are umbrella **3.2.0**, forms/common **3.1.0**, datatable **3.1.1**, and MCP **1.2.0**. Other library versions remain unchanged. Version manifests describe source builds, not npm publication. Both **3.0.2** and **3.1.0** API snapshots and their recipes remain available.

Existing consumers should install the matching packages, review their local color overrides in rendered states, and use `inspect_artifact` before adoption/export. Adoption does not regenerate or migrate application code. A mismatched theme must be updated explicitly before adoption. An existing-project export needs a compatible Angular host; a successful build of the original workspace is not evidence that the exported overlay compiles.

Dependency discovery follows literal TypeScript imports (including configured path aliases), Angular template/style resources, relative Sass imports and literal URL resources. Dynamic import/resource expressions return explicit diagnostics. Assets not referenced by those mechanisms can be listed with `additionalFiles`. Directory exports list workspace-relative files with an explicit `baseDirectory`.

## Reproduction

```sh
npm run build:libs
npm run mcp:build
npm run mcp:test
npm run mcp:check:examples
npm exec --prefix tools/mcp-server -- playwright install chromium
npm run mcp:test:browser
npm run mcp:test:workflow
npm run mcp:test:cross-browser
```

The main browser suite runs initial page checks and the generated project's own state harness. The workflow suite checks existing-project previews under a base href with path routing, guard redirect diagnostics, opt-in demo authentication, row identity/focus, and production compilation of an exported overlay in a fresh Angular consumer. Reports and screenshots persist under `.sq-ui-mcp/reports` and `.sq-ui-mcp/screenshots`; generated projects also keep `test-results/sq-ui`.

## Observed verification on 2026-12-03

- All seven production libraries and the gallery application build; repository/MCP typecheck and lint, package exports and isolated Sass checks pass.
- 432 unit tests pass across 49 files. 25 MCP protocol/core/configuration tests pass, including adoption, import closure, hash conflicts, historical snapshots and installed-package resolution.
- All 102 catalog variants compile with strict Angular templates. Existing-project recipes and negative cell/body/header typing checks pass.
- Chromium passes 24 initial page checks and 120 generated-harness state checks. A further 30 checks verify installed-version reporting and effective dark/system themes. Open dropdown and critical confirmation screenshots were visually inspected.
- Existing-project preview passes 12 nested route/base-href checks. Demo auth, row identity/focus and production compilation of an exported overlay in a fresh Angular host pass.
- Firefox and WebKit each pass 12 Bulgarian/RTL page/theme/viewport checks. The earlier WebKit launch limitation is resolved in this environment.
- The MCP 1.2.0 tarball installs in a clean temporary consumer, reports matching CLI/plugin versions and serves current plus historical APIs over a real MCP connection. Updated skills pass validation.

Read-only inspection of the original playground confirms its artifact still records 3.0.2 while installed umbrella/theme metadata use 3.1.0, all 17 tracked hashes differ, and four auth/icon dependencies are absent from its manifest. This review does not change that separate consumer's files or manifest; use the reviewed adoption workflow when migrating it.
