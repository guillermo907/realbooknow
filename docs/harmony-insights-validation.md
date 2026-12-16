# Harmony Insights validation — 2026-12-05

## Completed checks

| Check | Actual result |
| --- | --- |
| `npm test` | **325 passed, 0 failed**, including the existing playback, audio, transposition, account, playlist, theme, language, foldable and navigation checks. |
| New harmony tests | **69 tests** across musical references and interaction/component checks. Twelve-key assertions run within the transposition test. |
| `npm run build` | Passed with one static-generation worker and webpack memory optimizations, under a 512 MB Node heap cap, with Next.js 16.3.5 / webpack; static root, 404, EN/ES/FR/DE entry points and web manifest generated. |
| Reference-case validation | The requested B♭ turnaround, major/minor/local cadences, dominant chains, tritone/backdoor motion, borrowing, modal minor, blues, diminished, sus, slash/pedal, ambiguous, altered and minor-major sonorities checked against explicit expected results. |
| Form traversal | Compared occurrence bar IDs with real `createPerformanceSession` bars, including endings; independently checked range/seek, holds, N.C., copied bars and multiple chord timings against `buildPlan`. |
| Interaction | Real React card rendered to HTML in all four languages. Actual handlers exercised for Escape, detail count, chord navigation and following; reader cards have no event/occurrence dropdowns and place harmonic materials first. Hook harness exercised the real layer: manual focus, cue restoration, stable reading, dismissal during following, current-pass preference and no analysis on repeated tick updates. |
| Viewport geometry | Pure placement checks for 360×640 phone, 768×1024 tablet, 1440×900 desktop, 1114×720 book fold and 800×1114 tabletop fold; segment bounds, edge placement and scroll-height constraints. These are geometry checks, not browser emulation or physical-device tests. |
| Provenance/localization | Rule/source cross-references resolve; all emitted explanatory messages in exercised cases have ES/FR/DE entries; existing catalog parity/interpolation and literal UI coverage tests pass. |
| Large-form behavior | Explicit 16,000-event limit diagnostic tested rather than silently truncating the analyzed form. |

The production HostGator packaging script includes the source registry in the web archive and the implementation/validation handover in the setup archive. `python3 -m unittest discover -s tests -p test_hostgator_package.py` checks the generated archives for these files, localized entry points, API dependencies, public permissions and complete existing audio-manifest assets. **All four archive checks passed** after regeneration, including the source registry and handover documents.

## Memory controls and measurements

The local Mac has 8 GB of RAM. Activity Monitor showed approximately 7 GB in use, around 1.4 GB of swap, and a Jazzbook `next-server` process using about 623 MB. Its open-files inspector confirmed this workspace and localhost port 5173. The process was stopped normally and disappeared from Activity Monitor. This was a development compiler process, not a measurement of the deployed static application's footprint. Other Codex, editor, browser and Ollama processes also occupied memory; they were left alone.

A separate capped Node probe of the updated progression engine analyzed 128 written bars / 384 events over three choruses: approximately 22 ms, 2.51 MB additional retained JavaScript heap, and 75.17 MB total process RSS. This is one local workload, not the complete app or an all-device performance claim. Analysis history is now bounded by event/progression weight as well as entry count. Reader scrolls avoid score rescans, and unchanged geometry avoids React state updates.

Tests now run serially. The complete 322-test suite passed under a 384 MB per-process Node heap cap. Production generation uses one worker instead of six, and the development watcher ignores generated archives/images and recorded-audio directories. These choices trade some development speed for lower peak memory; audio playback and its generation engine were not changed.

## Earlier local analysis timing

A manually run Node benchmark used 512 written bars / 1,536 chord occurrences over three choruses. Fresh analysis took approximately **29.0 ms**, and a cache lookup approximately **0.032 ms**, returning the same immutable result object. These are measurements on this execution computer, not a cross-device performance claim or a timing threshold in the tests. Audio generation was not changed.

## Browser verification and remaining device checks

The earlier development preview failed with **EMFILE: too many open files** and connection errors. The completed production export was subsequently served using Python's local static server, without the Next development compiler, and successfully reviewed in native Chrome on this Mac. The bundled 1,669-song catalog loaded. The check opened the G7b9 chord card and its Phrygian-dominant expansion, confirmed B→C / F→Eb / Ab→G, materials before context, separate melodic suggestions, no reader dropdowns, a contrasting panel, simple information cues and finite brackets below the icons. Escape dismissed the reader and restored focus to its originating cue. The ii–V–I progression card for bars 6–7 also opened with materials first and chord navigation. The temporary preview tab and server were closed afterward.

The user's existing development tab displayed Chrome's **high memory usage: 1.7 GB** warning. It was left open. The isolated engine measurement above does not explain that total, and no complete browser heap/audio-cache diagnosis or before/after browser memory reduction is claimed. The development compiler was one contributor to system pressure, not an established sole cause.

No screen-reader session, physical phone/tablet/foldable test or cross-browser playback smoke test is claimed for this feature. The static Python preview cannot execute the PHP account/catalog API; it exercised the bundled catalog and local harmony interface, not backend authentication. Existing unit/component tests and geometry fixtures passed, but they do not replace device and full hosting checks. Public hosting was not used as a testing workaround and **nothing was deployed publicly**.

## Musical review status

The fixture answers were authored and source-cross-checked during implementation. They are **not independently certified by a human jazz educator**. Computed qualitative confidence describes the strength of chart evidence; it is separate from fixture/reference review status. The source registry records exactly which open lessons or authorized samples were consulted. Full copyrighted books, unprovided pages and exhaustive research are not claimed.

Remaining advanced work is listed in `docs/harmony-insights.md`, including independent pedagogical review, wider ambiguous/nonfunctional harmony, richer modulation segmentation, melody constraints and physical/browser evaluation.

## Scaled-chart cue regression — 2026-12-05

Short measures previously replaced the information button with a noninteractive decorative dot. This affected dense catalog charts such as 26-2, rather than indicating missing musical analysis. Every rendered event cue now remains an interactive native button. The visual uses the requested solid colored dot, with a 44 px target and an accessible chord label. The integration regression shrinks a measure to 40 px, opens its chord directly, switches from the sample turnaround to the actual bundled 26-2 chart, verifies automatic analysis with insights already enabled, and opens its Fmaj7 explanation without toggling the feature.

## Shared-key validation — 2026-12-05

Nine additional tests cover the parent-key lens and its localized UI. The full suite passes **317 tests** under the 384 MB heap cap; the production build passes under the 512 MB heap cap. Explicit references include C major over Em7–Am–Dm7–Gsus4, exact D Dorian / A Aeolian / E Phrygian pitch-set equivalence, preservation of sus tones, chromatic breaks, secondary-dominant local keys, harmonic versus natural minor, modal minor, N.C./unknown barriers, held harmony, repeats/choruses and 12 display transpositions in flat/sharp spelling. Component rendering checks all four languages, placement above detailed scales and the suspension caution. This update was verified with automated musical and component checks; the earlier desktop visual review predates the new shared-key row. No new physical-device review or independent human musical certification is claimed.

## Clickable span and palette validation — 2026-12-05

The complete suite now passes **320 tests**. New references check C major → F major → borrowed C natural minor → C major, a stable unique color for each collection across every stock theme (and duplicate monochrome accents), foreground contrast of at least 4.5:1 on the chart surface, and suppression of contained cadence duplicates. The real interaction harness clicks dotted and solid line buttons and checks their respective shared-key and ii–V–I cards. It also caught and verified the guard against stale bracket identities during song changes.

Native Chrome was reviewed on the existing local 32-bar Someday My Prince Will Come chart in a narrow browser window. Shared-key dotted lines, solid cadence lines, labels, information badges and matching colored rail entries were visible. Clicking a solid line opened the progression card; clicking a dotted line opened the shared-key passage card. Escape restored focus to the originating line in both cases. The review also identified a contained ii–V bracket overlapping its complete cadence, subsequently covered by the duplicate-suppression regression. Chart cue/line targets now use 24 px-high annotation lanes with 44 px alternatives in the rail. This was a desktop browser review, not a physical touch/foldable test. The final production build uses the same capped worker settings; nothing was deployed publicly.

## Compact side-card layout — 2026-12-05

The rail remains the same compact three-section card with horizontal key/progression rows. A CSS container query places a 280–340 px card beside the paper only when its score-center region is at least 880 px wide on desktop, excluding active fold layouts. Native Chrome was checked on Emily in both its original narrower window and a temporarily expanded window: the card appeared below the sheet in the narrower window and beside it in the expanded window, with horizontal scrolling rows in both. The original window size was restored. The production build passed. This was desktop resize verification, not a new physical-device test.

## Now/next playback controls — 2026-12-05

The complete suite passes **322 tests**, and the capped production build passes. The playback index is checked against actual repeat/ending/chorus occurrences. Lookahead tests verify that unchanged C-major material is skipped to the next F-major map, a borrowed minor map returns to the next major map, N.C. creates an explicit map gap, nested cadence overlaps are not presented as the next progression, and the last event has no fabricated next item.

The real React layer harness simulates playing and paused snapshots with explanation following disabled. It verifies exactly two scale buttons (current/next), an active progression, absence of the full chord browser during playback, preserved reader selection/focus, pause retention, restoration of exploration on stop, and no analysis calls on repeated beat ticks. Only the current occurrence identity changes on audio updates. No new browser audio session or physical-device playback test is claimed for this update; previous browser visual checks predate this compact playback state. Archives are regenerated and no public deployment is performed.

## User-selected desktop placement — 2026-12-05

The complete suite passes **323 tests** and the production build passes. Settings validation checks the bottom default, all three valid persisted positions, JSON round trips and invalid-value fallback. The real React-layer harness invokes Left and Right buttons and confirms that the rail portal targets the matching existing side slot; Bottom and mobile restore the inline rail. Left is below the key card; Right is below the song/share tools. No grid column widths change. This update used automated interaction/layout-source validation; no new browser visual or physical-device check is claimed.

## Unified side stack and subtle controls — 2026-12-05

The complete 325-test suite passes under the capped test configuration. Two added App interaction tests check both desktop sides, the order key card → Insights slot → song tools, exactly one key card and one set of song actions, restoration on Bottom/Insights off, and unchanged mobile placement. CSS returns the unused side column to the sheet, caps the stack more tightly in reduced desktop workspaces, and falls below the sheet in very narrow score areas. The position controls are small accessible arrow buttons visually outside the card border, without a full-width toolbar. This update was verified through automated interaction tests, source layout checks and the production build; no new browser/device visual review is claimed.


## Independent cards and reduced gutter — 2026-12-05

The complete 325-test suite and production build pass with the existing memory caps. The real React integration harness now uses a stable translation callback and moves the chart origin without changing its dimensions or firing a resize event. Changing Left/Right still updates cue coordinates; both portal destinations and mobile fallback remain covered.

Native Chrome on the existing local Autumn Leaves tab was visually checked in Left mode: the widened Insights panel sits next to the paper with a small gutter, annotations remain aligned, and the framed wave toolbox is compact below Insights. Following the flex distribution update, both Left and Right were visually checked in native Chrome: the sheet remained adjacent, the toolbox retained its frame/waves, and cue/line coordinates followed the sheet. Shared component styling and both placement paths are also covered in interaction tests. No new physical mobile/foldable or browser audio check is claimed. HostGator archives were regenerated and checked locally; nothing was deployed publicly.


## Desktop player bounds — 2026-12-06

The side-mode flex basis now subtracts the deck's two 12 px margins, preventing a 100%-wide deck plus margins from overflowing its workspace. Minimum width is zero and the same maximum width bounds the deck. Paper height reservation includes the deck's vertical margins, including when controls wrap; a hidden player reserves zero height. Native Chrome on the existing desktop Autumn Leaves preview confirmed visible left/right outer spacing. The 17 targeted interface/navigation tests and production export passed. Archives were regenerated and all four packaging checks passed. No public deployment.


## Full-width side distribution — 2026-12-06

Removed the 620 px tool-column cap. The sheet panel now has a height-fitted flex basis (bounded by the width remaining after the controls' 260 px minimum), while the tools grow into all spare width. The sheet aligns right for left tools, and left for right tools. The player retains its separate full-width row with margin-aware bounds. Native Chrome on Autumn Leaves was checked in both positions after reload; no large unused outer strip remained. The user's Left preference was restored. Production export, 17 targeted interface/navigation tests and four archive checks passed; HostGator archives were regenerated without deploying publicly. No new physical-device check is claimed.


## Compact paired cards and transform synchronization — 2026-12-06

The full 325-test suite passes. The App regression now verifies that key and song tools share a wrapper above the full-width Insights slot on both desktop sides; mobile keeps its existing arrangement. The geometry harness explicitly changes chart coordinates without resizing unscaled measures or changing settings, fires the canvas-style observer, and verifies that cue coordinates refresh. This covers the delayed transform that previously left overlays at stale positions.

Native Chrome showed stacked cards in the narrower window and adjacent, equally sized cards in the widened window. The compact song controls occupy two aligned rows. Scale labels, progression lines and chord dots remained aligned in the final wide view. The user was interacting with the preview; their window and open-reader changes were left alone. No physical mobile/foldable verification or browser audio session is claimed. Production build and four archive checks passed; archives were regenerated locally without public deployment.


## Wide bottom-placement spacing — 2026-12-06

Native Chrome on Autumn Leaves was switched to Bottom and visually checked: the key and tool cards moved inward next to the paper, the Insights rail remained below it, the player retained its full-width row, and chart cues remained aligned. The 17 targeted interface/navigation tests pass, including the explicit desktop Bottom marker and its disabled-state exclusion. The production export and four archive checks pass. This is a spacing-only update for score areas over 900 px; the rejected compact-desktop rearrangement was not reintroduced. No public deployment.
