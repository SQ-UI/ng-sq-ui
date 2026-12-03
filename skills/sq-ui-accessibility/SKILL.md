---
name: sq-ui-accessibility
description: Check ng-sq-ui labels, contrast, keyboard interaction and focus management.
---

Use the exact component contracts and the generated theme's contrast diagnostics. `preview_ui` runs axe alongside runtime and overflow checks. Fix the reported targets and rerun the affected scenario.

Manually exercise Tab/Shift+Tab, arrow keys, Enter, Space and Escape for the controls being used. Check visible focus, unique label targets, meaningful button names, invalid-submit feedback and dialog focus return.

`sq-button` forwards host `aria-*` attributes to its native button. Inspect the native element for expanded/pressed state and controls/label relationships. Use the component's public `focus()` for focus return. Check open dropdown selected/active/hover states and each filled button tone in light and dark themes; closed-screen axe results do not cover those states.

Automated checks establish only their observed scope. Report separate browser, keyboard and assistive-technology results, and keep unrun checks visible.
