# Proposal: name `@lordos/apps` among a theme's allowed imports

The plan (docs/drafts/COMMUNITY-THEMES.md, part 2 item 2, and docs/THEMES-PLAN.md stage 2) says a community theme may
import "only `@lordos/sdk` and `react`". Every theme also imports `apps` from **`@lordos/apps`**, the build's virtual
module of LordOS's native apps (`tools/build-theme.mjs`), to pass it to `configureWindows({ apps })`. It is generated
by LordOS's own build, not third-party code.

Change both documents to: "only `react`, `@lordos/sdk`, `@lordos/apps` (the build's list of native apps) and the
theme's own files". The kit's check already allows exactly that set; `@lordos/runtime` is refused (themes reach the
runtime through the SDK).

Alternative: make `configureWindows` default to the build's apps when `apps` is omitted, and drop `@lordos/apps` from
community themes entirely. That's an SDK change with a test; the kit would then refuse `@lordos/apps` too.
