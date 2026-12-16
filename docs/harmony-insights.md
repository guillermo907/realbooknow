# Harmony Insights

## Shared key and progression panel

During playback the panel shows the current and upcoming shared keys and progressions. Selecting a chord opens its original reader without pausing the band. The Follow setting lets the reader track the current occurrence. Guests can try the Copper After Midnight demo without signing in.

## Temporary notes in Simple

A pitch marker sits on the dotted home-scale line above a chord that calls for a note outside that scale. On E7♭9 in G major, **+G♯** means to substitute G♯ for G during that chord. Hover or focus the marker to see why. Click or tap it to open the chord reader, which also shows F♯ changing to F for the flat ninth. When the next harmony is Am7 the guide suggests resolving G♯ to A.

The marker uses the written chord tones and prioritizes a changed third. The same note appears in the panel and its playback preview. The scale visibility setting controls these markers independently of chord dots. Other levels retain their regular scale suggestions.

## Original analysis and annotation design

Implemented 2026-12-04; progression, presentation and memory update 2026-12-05. Enable **Harmony insights** in General settings → Chart, or with the main navbar’s musical-notes-and-spark button (also available in the chart toolbar). The navbar control remains available when song controls are hidden, shares the saved setting, and highlights when enabled. Premium access enforcement is intentionally deferred. It is off initially. Clicking a cue opens one reading card. The card provides function, evidence confidence, chord/guide tones, voice-leading targets and ranked options. Each option expands independently. “More scale and arpeggio options” reveals additional harmonic materials. Chromatic devices appear separately under Melodic suggestions. Scales and arpeggios are first in the card. Follow harmony during playback is optional and initially off. Dismissing a following card suspends automatic reopening until a cue is opened or following is enabled again.

Every chart uses a small solid theme-colored dot with a 44×24 px interactive target, including scaled and short measures. These are native buttons with descriptive accessible labels, keyboard focus and a ring around the selected dot. A separate unscaled bar control provides an alternative way to select chords. Annotation rows reserve space; bracket collision checks protect chord glyphs, section labels and bar numbers. With Harmony insights enabled, loading any song computes its content-based analysis automatically. Native measure buttons and chart gestures remain independent. The four-bar paper grid is preserved. Cards have a contrasting, theme-derived surface with foreground contrast checked at 4.5:1 in all stock themes. The redundant chord-event and form-occurrence dropdowns have been removed from both readers.

## Architecture and identity

- `src/lib/harmony-theory.js`: independently authored educational chord parsing, degree spelling and collections. Reuses the existing lexical parser/canonical qualities, not the audio voicing or scale recommendation helpers.
- `src/lib/harmony-insights.js`: deterministic local analysis using `buildPlan`, keyed by chart content, declared key, meter, style, traversal settings and displayed transposition. No audio generation, network calls, runtime model, paid service or added dependency.
- `src/components/HarmonyInsights.jsx`: unscaled cues and a nonmodal portaled card; chart and audio generation remain independent.
- `public/harmony-insights-sources.json`: readable source registry, selected reviewed sections, access status and rule provenance. The card links to it. Publisher scans/PDFs are not shipped.
- `tests/fixtures/harmony-insights.json`: explicit musical expectations with review status. Tests also compare traversal IDs against real performance-session bars.

Written identities are `m<measure>:e<event>` within a chart-content revision. Occurrences are `<playback bar index>:<written bar>:<chorus>:e<event>`, matching playback bar IDs. They remain stable across display transposition and changes of title/theme/language. Editing or reordering measures creates a new content revision; these are not persistent editor UUIDs.

Analysis of the complete form supplies cues even after selecting a seek/loop start. Playback following uses a separate cached traversal with the engine’s actual `range` and `start`, including inherited pre-seek harmony. Each occurrence has its own successor and confidence. Opening a cue during playback prefers the current pass; following selects the actual played occurrence without moving keyboard focus. A repeated-measure sign can represent several expanded chord events, accessible through the unscaled chord controls.

Concert transposition, practice-chorus transposition and reading-instrument transposition are projected into the teaching view; they do not change written identities. Explanations use current note names and keys through message parameters. Educational spelling follows diatonic letter function and supports double accidentals (C♯ major contains E♯ and B♯; G♭ major contains C♭). Some existing chart spelling preferences use a chromatic flat/sharp table: an educational G♯ may be the same sounding root the chart displays as A♭. This existing display limitation is disclosed rather than altering the established chart transposition implementation.

## Musical coverage and safeguards

The engine considers the declared key, actual preceding/next different harmony, cadence targets, section/pass starts, event duration and recurring harmony. It recognizes major/minor ii–V–I, I–VI–ii–V turnaround roots, secondary dominants, dominant chains, local tonic arrivals, subV and backdoor candidates, selected parallel-minor borrowing, recurring/declared modal-minor contexts, declared blues contexts, leading-tone/common-tone diminished candidates, suspensions and slash-bass pedals. Local cadences identify plausible centers; they do not assert a lasting modulation.

Confidence is **supported**, **plausible**, **tentative** or **unsupported**. Supported means a defining pattern is present, not that the interpretation is uniquely correct or expert-certified. Alternative readings and missing melody/voicing are exposed. Unknown chord suffixes do not receive guesses. A bad form produces a visible diagnostic rather than an invented linear traversal.

Every supported event has chord tones, guide tones, defining/required tones, an optional natural fifth, available colors, target-chord motion, assumptions and rule references. “Required” describes the notated sonority; it does not require a soloist to play every defining tone. Useful pentatonic/arpeggio subsets can omit chord tones. Full scale collections must retain defining tones and explicit alterations. The altered collection over an otherwise natural-fifth G7♭9 is conditional on fifth omission/revoicing, never a claim about the actual accompaniment.

Options are ordered by contextual fit: direct, alternative, conditional, advanced, outside. Tension and technique difficulty are separate attributes. An advanced tense option is not automatically outside. A chord-tone arpeggio is first; a short event explicitly favors guide-tone arrival over running a whole scale. Chromatic enclosures show a target and actual upper/lower neighbors. Intentional semitone displacement is last and includes a specific return note on the next chord. No outside option is offered without a supported following target.

For **B♭maj7–G7♭9–Cm7–F7 in B♭**, the fixture expects **Imaj7–V7♭9/ii–ii7–V7**. B♭ Ionian is direct; Lydian changes E♭ (4) to E (#4/#11), subject to melody/voicing. G Phrygian dominant includes A♭ and B; dominant half–whole also provides #9, #11 and 13. G altered is conditional on voicing. Plain G Mixolydian fails the explicit ♭9 constraint. Suggested connections include **B→C, F→E♭, A♭→G**.

## Progression insights

The engine additionally identifies bounded major/minor ii–V–I, incomplete ii–V, I–vi/VI7–ii–V turnarounds, tritone-substitute cadences and backdoor approaches. Applied cadences name their local destination and its degree in the declared key, including iii. Detection uses actual played order and chord qualities; N.C. and unsupported harmony break a candidate. Held harmony retains its membership, but a completed cadence stops at the tonic arrival rather than extending through later tonic holds.

Short cadences receive the default bracket. A larger turnaround remains available in the progression controls and is delimited when selected; it does not replace every smaller cadence with a page-wide ribbon. Each line stays below the info icons, above the chord glyphs, and ends at the detected event bounds. It splits at system/form jumps and leaves gaps around existing notation. The location label explicitly marks form returns (for example, 1–4 followed by a return to 1).

The progression reader provides concrete scales/arpeggios first, then harmonic context and a separate melodic-suggestions section. A common tonal map is direct only when its notes contain every written defining tone. A secondary VI7 or altered dominant receives explicit local additions/omissions; a minor tonic's written seventh is not silently replaced. Guide-tone phrase lines and chromatic devices are melodic suggestions rather than extra scale choices. Individual chord insights remain available alongside progression insights, with distinct theme colors for tonic, predominant, dominant and chromatic functions.

## Differences among teaching approaches

These are substantive pedagogical differences, not interchangeable rule sets:

1. **Function versus quality shortcuts.** Open Music Theory explicitly warns that a minor-seventh quality does not always mean Dorian: ii, iii and vi have different diatonic collections. Burton’s public lesson emphasizes immediate scale recognition while also qualifying choices by melody and context. Jazzbook analyzes function first and keeps a chord-tone foundation.
2. **Scale syllabus versus melodic foundations.** Aebersold’s syllabus deliberately orders sounds by increasing dissonance. Crook emphasizes developing melody by ear from chord tones before relying on scale mobility. Jazzbook separates fit from tension/difficulty and gives arpeggios and guide-tone arrivals priority, rather than treating the longest or most altered collection as the best answer.
3. **Chord-symbol shorthand is not universal.** The authorized Aebersold chart’s note below the syllabus interprets its C7♭9 shorthand as dominant diminished and C7+9 as altered. That is the author’s stated notation convention. A written ♭9 alone does not establish every other alteration for this app. Jazzbook evaluates Phrygian dominant, half–whole and conditional altered material against context and explicit chord tones.
4. **Inside/outside is contextual.** Levine’s authorized outside chapter discusses displaced tonalities and subjective boundaries. His terminology also includes tritone playing among ways of going outside. The Berklee sample connects functional subV with Lydian dominant; familiar functional altered/substitute colors are not automatically outside here. The label is reserved for deliberate displacement with re-entry.
5. **Voicing is not root identity.** Baker’s reviewed Lesson 19 shows the same voicing under different harmonic names, including root omission. Jazzbook retains the written root and slash bass separately; it cannot infer the performer’s sounding voicing.

The registry distinguishes publisher catalogs from the actual authorized instructional samples reviewed. No exhaustive-book-review or access to unprovided pages is claimed. Rule thresholds such as recurring-event counts and qualitative confidence tiers are implementation heuristics, not quotations or algorithms attributed to an author.

## Parser and traversal audit

| Existing facility | Reused behavior | Educational limitation / response |
| --- | --- | --- |
| `parseChart` | Chord events, alternate chords, meter, section marks, endings, repeats, navigation | Root/quality tokenization is permissive; teacher validates suffix grammar separately. W/bass-only and unrecognized suffixes are unsupported. |
| `parseChord` / `canonicalQuality` | Lexical root, quality aliases and slash bass | Does not infer tonal function. Dedicated teaching degrees preserve suspensions, diminished bb7 and minor-major seventh. |
| `intervals` / `chordScale` | Remain untouched in accompaniment/diagrams | Audio helpers simplify `alt` and ♭9/#9 scales; their output is not educational ground truth. |
| `measureTiming` | Same beat and duration fractions as playback | Written cell spacing is timing, not melody or performed articulation. |
| `buildPlan` | Actual repeats, alternate endings, DC/DS/Coda rules, chorus/loop/seek visits | Inherits existing form semantics, including its guard and accepted ending syntax. Invalid/unsupported navigation stays a diagnostic; it is not independently reinterpreted. |
| Performance span carry | Hold and repeated-bar events carry sounding harmony; N.C. clears it | No claim that a performer articulates a hold, plays a suggested melody, or voices all written extensions. |
| Existing spelling / estimated key | Declared key used; automatic estimate is not treated as fact | No probabilistic key certainty or full modulation segmentation. Teacher notes are spelled by scale degree; existing chart aliases may differ enharmonically. |

Empty bars that the existing planner omits are not silently supplied with new chords. Written parenthesized alternate chords are disclosed; the teacher follows the main symbol actually used in playback. Do not mistake this for reharmonization or change the accompaniment to match the suggestions.

## UI, accessibility and performance

Native buttons/selects/details support keyboard use and independently expanded explanations. A cue manually focuses the card; Escape/close restores its trigger where present. Playback selection never moves focus. Pointer dismissal does not steal focus from the clicked control. Descriptive accessible labels and keyboard focus accompany the theme-colored dots. Cards use current visual-viewport size, including keyboard changes, and select one physical viewport segment to avoid hinges. There is no focus trap for this nonmodal reading card.

EN/ES/FR/DE use the existing translation provider, including explanatory prose, option names and uncertainty notices. Authored song/chord names are not translated. The rule registry is a technical reference in English.

Results are immutable, with a weighted LRU of at most three content/view combinations and a total weight budget of 2,000 (events plus six per progression). Oversized results remain with the active reader rather than being retained in transposition history. Parsed educational chords and repeated option sets are shared within a result. Neighbor runs and frequency evidence are precomputed. Subscribers only select an occurrence on audio updates; analysis is not run on ticks. Identical full-form playback reuses the active result directly. Unchanged annotation geometry does not allocate new React state, and scrolling inside a reader or its controls does not rescan the score. There is a 16,000-occurrence ceiling to bound first-version work; exceeding it produces an explicit limit diagnostic. The existing planner still constructs its own form; very large imported charts remain an advanced performance case.

## Validation status and remaining work

The checked-in fixtures are source-cross-checked implementation references, **not an independently reviewed human-expert corpus**. Their metadata states this explicitly. Automated checks cover function, ambiguity, alteration filtering, pentatonic subsets, spelling, all twelve transpositions, form/pass identity against performance bars, holds, N.C., repeats, multiple chords per bar, caching, pure card geometry and component behavior. The validation report records actual commands and any unavailable browser/device checks.

Remaining advanced work: independent jazz-educator review; richer multi-phrase modulation inference, ambiguous diminished enharmonics and alternate analytical schools; polychords and less common suffixes; broader modal/nonfunctional languages and automatic blues-form recognition beyond declared style; user-supplied melody constraints; register/rhythm-specific examples and audio demonstrations; full automated browser and physical foldable/touch/screen-reader evaluation. This first version gives explicit limitations rather than confidently assigning functions to these cases.

No public deployment was performed. HostGator archives include the built static app, source registry and setup documentation.

## Shared key approach

The chord-control space now offers **Shared key approach**, grouping consecutive compatible events into a parent-scale map (for example, **Play C major** across Em7–Am–Dm7–Gsus4). Clicking a chord keeps the detailed mode/arpeggio options and adds a parent-key explanation above them. Exact pitch-set equivalence is stated only when the full scale collections match; chord tones, emphasis, available colors and harmonic function still change. No arbitrary parent key is invented by searching every scale.

Candidates come from the declared key and an evidence-supported local center. Major uses its major collection; minor checks natural, harmonic and melodic minor separately; a modal-minor reading can retain its Dorian map. Every written chord tone, explicit alteration and slash bass must fit. N.C., unsupported/unresolved symbols, altered families and dominant chains do not receive a blanket parent-scale claim. Incompatible chords break the span, as do chorus/form returns and skipped written bars. Unchanged tonic-minor and dominant-minor collections are not conflated. A sus parent map expressly preserves the suspension: a third in the scale is not an instruction to replace it. Missing melody/voicing remains a limitation.

Shared maps are computed with the existing cached analysis, not on playback ticks. They use transposed, correctly spelled teaching notes and existing H02/H09/H11/H15/H17 principles. This is an additional simplified lens, not a replacement of the contextual ranking or independent expert validation.

## Clickable shared-key and cadence spans

Each distinct parent collection has a consistent theme-derived color throughout a song. Returning to C major returns to its color; C natural minor and F major are separate identities. Colors, key labels, dotted lines and an information badge identify shared maps. Cadences use solid lines with their own labels. Both are native keyboard-accessible buttons, with tooltips, hover/focus feedback, one nonmodal reading card, Escape dismissal and focus restoration. The full visible line opens the explanation, not just its label. Dense chart targets are at least 24 px high; the unscaled rail retains 44 px alternatives. Annotation lanes reserve extra room and avoid existing notation. Contained duplicate cadence brackets are suppressed unless selected explicitly.

Clicking a shared map opens its own passage card with the scale, cautions and links to each written chord. Supported local tonic arrivals prefer their local center. A borrowed minor iv in a major key can use the parallel natural-minor map when all written tones fit (Fm→C: C natural minor over Fm, C major over C). This is minor-subdominant/modal-interchange color, not a relabeling of Fm as a V dominant or a claim of a full modulation. Melody and voicing qualifications still apply.

## Compact navigation controls

The panel opens below the sheet. Select a bar on the chart, step between adjacent bars or jump directly by bar number and chord name. The scale, highlighted chord tones, chord functions and progression paths all reflect that bar. A split bar can show more than one scale. Selecting a scale, chord or progression opens its explanation. The panel stacks these readings in a narrow dock and places them side by side when space allows.

## Current playback in the controls

During playback or pause the control box shows only **Now playing** and **Up next** for shared scales and progressions. The full song catalog and chord browser are hidden until playback stops. The current item stays prominent; the next has quieter readable styling. The next shared scale means the next actual change of collection, skipping repeated chords in the same scale. N.C./incompatible harmony is an explicit chord-specific gap, not a continuation of the previous scale. The next progression begins after the current shortest active progression ends, avoiding a nested duplicate as the next item. Simple previews the next chord even if its home scale stays the same. Only available progressions are shown. Lookahead follows actual played occurrences, including repeats, endings, ranges and choruses.

This compact tracking is independent of optional explanation following: an open reading card stays stable unless the user enables following. Pausing retains the preview; stopping restores exploration. Dotted/solid sheet spans and chord dots also mark the current event. A traversal lookup and lookahead are precomputed from the cached analysis; tick updates only select an identity. No keyboard focus or page scroll moves during playback.

## Desktop position preference

Three controls at the top of the Insights box select Bottom (default), Left or Right. The saved setting is `harmonyPanelPosition`. Left or Right gathers the key card, Insights and song tools on the selected side. The unused column is returned to the sheet. Rows remain horizontal scrolling strips, not a long vertical catalog. The current/next playback previews use two short stacked tiles when docked for readability. Mobile, active fold layouts and side columns narrower than 120 px retain the bottom placement while remembering the desktop preference. The rail moves through a portal; the chart, player, analysis and reading state stay mounted.

## Unified desktop side stack

Choosing Left or Right now gathers the three panels on that side in this order: key card, Insights, then song tools. The opposite column is hidden and its space is returned to the sheet; no extra sidebar column is added. Bottom or disabling Insights restores the original separate key/tools columns. Mobile and fold layouts retain their normal arrangement. Position controls are small arrow buttons floating outside the Insights card's top edge, with translated tooltips, accessible labels and a selected underline; there is no full-width positioning toolbar.


## Independent cards and available-space sizing

`ScoreToolsCard` owns the song-tools frame and wave artwork independently of its parent column. Desktop actions use compact grids rather than a full-height list. The key card, Insights rail, toolbox and sheet each retain their own styles when moved.

Paper measurement exposes its height-fitted width to the workspace. In side mode, the tool column grows from a 260 px minimum to consume all remaining width, with an 8 px flex gap. The sheet panel reserves only its height-fitted paper width plus its existing 10 px horizontal padding, shrinking when necessary. The paper aligns to the outer edge opposite the controls. Workspaces under 600 px fall back to a single column. Position changes explicitly refresh annotation coordinates even when measure dimensions stay identical. No analysis or audio generation is added to layout updates.

Side docking uses a wrapping flex container with independently sized paper and tool panels. The player has its own full-width row. Its observed height reserves vertical space without remounting it; the existing grid remains the fallback for bottom placement and narrow score areas.


## Compact secondary cards and overlay fitting

In side mode the key and song-tools cards share a wrapping flex group above the full-width Insights rail. Both use a 280 px basis and 360 px maximum; they share the row height when adjacent, and stack when two cards no longer fit. Song actions use four equal cells, followed by five compact chart controls. Card appearance remains owned by each component. Bottom/mobile/fold placement remains unchanged.

Annotations observe the fitted paper frame and canvas style changes in addition to the unscaled chart and viewport. This refreshes coordinates after the final paper transform commits, rather than relying on an earlier viewport resize. Observation is event-driven; no tick analysis or animation-frame polling is added.


## Wide bottom-placement spacing

With Insights enabled and Bottom selected on desktop, score areas wider than 900 px use flexible outer gutters around the existing key → paper → song-tools arrangement. The paper column is bounded by its measured height-fitted width plus existing padding, keeping its adjacent controls close. The bottom Insights rail stays in that column and the player spans all grid tracks. Smaller score areas, disabled Insights, active fold layouts and side-placement rules retain their existing arrangement.

### Opening a chord directly

With Insights enabled and access granted, clicking a chord symbol opens the same occurrence-aware card as its dot. The selected symbol receives a theme-colored outline and subtle tint; closing the card clears it. Decoration uses outlines/shadows without changing chart dimensions. Shift/Alt/Ctrl/Meta clicks retain chart gestures, and the second click of a double-click still reaches playback. Measure buttons keep their structure (no nested buttons); keyboard users can use the existing chord dots. The daily/unlimited allowance notice is small muted text with no background or card.

### Bottom placement and scrolling

When Insights is below the chart, roomy viewports preserve the original compact spacing, height-derived center width and fitted sheet budget. Only when the measured controls leave less than the minimum readable paper budget does the sheet fit its own visible viewport and the rail/player flow below in the same score area. Playback following uses the visible score scrollport. Side placements retain height fitting, and segmented foldable layouts retain their independent-region sizing. The annotation layer uses the paper’s own coordinates, with separate dot, shared-key and progression lanes. Native scrolling/scaling moves them together; overlapping duplicate spans are removed without joining unrelated progressions.

## Major-key dominant review and source controls

Unaltered dominant scales start with Mixolydian. A plain V resolving to a major tonic no longer receives a generic Phrygian-dominant alternative with an incorrect minor-resolution explanation. A written b9 resolving to major first evaluates half–whole diminished; Phrygian dominant remains conditional because its b13 is a specific additional color, unless a written b13 or an actual minor arrival establishes it. Written alterations remain mandatory; plain Mixolydian is not offered over written b9. Minor cadences and G7b9→Cm retain their appropriate Phrygian-dominant vocabulary. If b9/b13 are not written, their optional character is explicit.

The simplified shared-key lens no longer automatically maps a secondary dominant in a declared major key to the target's harmonic minor. Its chord-specific scale choices remain available. During playback, when no parent map fits, the current-scale tile names the primary chord scale instead of inventing a parent tonality. A genuine minor-key harmonic-minor map remains available. This is contextual teaching/presentation policy H18, not a claim that harmonic-minor material is wrong or outside.

Each chord resource, progression strategy and shared-tonality explanation has a small source control, separate from the recommendation's own expander. It opens an inline source panel inside the existing card: author, work/edition, reviewed section/page, review status/date, an original summary and a direct reviewed-source link. It does not copy textbook paragraphs or claim an unreviewed chapter was consulted. Printed pages and PDF page indices are distinguished (Aebersold printed p.16 is PDF p.17). The Berklee book sample p.66 is used for the substitute-dominant/Lydian-dominant relationship; Levine's available outside-playing excerpt supports side-slip, not an invented citation for his unreviewed scale chapters.

The registry's `materialCitations` provides resource-specific locators; rule references provide a clearly qualified general fallback. Publisher listings alone cannot qualify. Source panels explicitly distinguish original implementation/ranking from a published author's teaching principles. Enter/Space use native details behavior; Escape closes the source panel and restores its trigger before closing the parent insight. Sources load locally with the Insights module; no runtime LLM, analytics or paid source API is added.

Reviewed for this change: Jamey Aebersold's authorized handbook, printed p.16 dominant tree (including Mixolydian, diminished and the minor-associated seventh choice), and Gary Burton's public Berklee lesson on modes, dominant alternatives and context. The source registry preserves earlier reviewed sample scope for other works; exhaustive book coverage is not asserted. Musical tests include major/minor destinations, secondary dominants and all 12 display transpositions.

Validation for this review: 367 JavaScript tests passed and the production static export succeeded. In the local exported app, the G7b9 source disclosure displayed its Aebersold locator and authorized PDF link; Escape closed only that disclosure, kept the insight open and restored focus to its source trigger. At a simulated 390×844 viewport, the expanded source panel and insight remained within the viewport. This is browser viewport testing, not physical Safari/tablet verification or independent expert certification.

## Master-admin recommendation counts

Administration → Harmony insights contains two global totals: “Fewer options” (initially 3) and “More options” (initially 5). Publish settings to save them for everyone. Each accepts 1–20; the expanded total cannot be smaller than the initial total. Raising the initial count also raises the expanded count when needed. An equal count hides the redundant expansion button. Available material is never duplicated to fill a quota.

The limits apply to ranked scales, arpeggios and pentatonics in chord cards, with melodic devices kept separate. They affect presentation only, without changing analysis, ranking, playback, access or daily allowances. Legacy/offline site snapshots fall back to 3/5. Configuration lives in the existing site JSON payload (`harmonyInsights.fewerOptions` / `moreOptions`); no database migration is required. The server validates integers and rejects changes by ordinary administrators, preserving saved totals when older clients omit the field.

## Continuous cadence annotations

A progression has one uninterrupted solid stroke per chart row, including the tonic arrival. Measure numbers below the stroke no longer break a line just because they fall inside its larger clickable target. Actual stroke obstacles move the whole segment within the reserved lane. Row wraps and form jumps retain separate physical segments, with a single label/info cue at the progression's beginning; every continuation remains clickable and keyboard accessible. Distinct cadences that share an arrival retain their entire arrival cells on parallel stroke tracks, rather than clipping either progression at the shared chord.

Compact display labels now explicitly show minor arrivals as `Im` and applied destinations as a Roman-numeral suffix: e.g. `ii–V–Im / II`, `iiø–V–Im / III`, or `ii–V–I / bIII`. Accidentals in the destination remain intact. The chart, rail, related-progression links, playback rail and progression card use the same label formatter. Internal functional numerals and musical analysis remain unchanged; an incomplete ii–V is still labeled ii–V, without inventing a tonic arrival.

Verified in the local static export at 1440×1000, 768×1024 and 390×844: Copper After Midnight has seven solid progression segments and seven initial info labels, with no duplicate resolution icons. Clicking the body of the applied minor cadence line opens its matching `ii–V–Im / II` card; Escape dismisses it. These are simulated browser viewports, not physical Safari/device certification.

## Personal harmonizer levels and dominant parent scales

A gear in the Shared key approach container and each insight reader opens the independent Harmonizer settings dialog. Its three levels save immediately on this device, using the normal personal settings store (`harmonyLearningLevel`): Beginner (default), Intermediate and Advanced. Follow-playback is available there too. General settings and master-admin suggestion totals remain independent.

Beginner keeps essential material and uses a familiar parent name where the exact verified dominant collection supports an actual minor arrival. In Copper After Midnight, G7b9→Cm7 therefore shows **Play C Harmonic minor**, both on its one-chord dotted chart map and in the chord card. The option expands to the original **G Phrygian dominant** mode and its G-relative degrees, while the parent spelling is C–D–Eb–F–G–Ab–B. It retains B→C, F→Eb and Ab→G, and explicitly warns that Cm7's written minor seventh needs Bb rather than carrying B across the arrival. The option's source icon retains Aebersold's authorized handbook printed p.16, dominant choice 7 (PDF p.17), whose parent-scale relationship was rechecked on 2026-12-10. This is a local note map over the dominant, not a claim that the whole song has modulated.

Intermediate uses chord-mode names, adds alternative/advanced inside colors and melodic connections. Advanced also exposes explicitly labeled outside melodic devices with their re-entry instructions. Beginner does not hide the primary compatible scale when a written alteration itself requires advanced material. Direct dominant scales precede other direct materials; conditional materials retain their fit ordering and qualifications. A pinned chord-scale summary remains visible even when the master admin allows just one recommendation. Melodic ideas remain separate from scales/arpeggios.

The beginner parent is derived only from a direct-fit Phrygian-dominant option with identical pitches and a following minor chord a fourth above the dominant. It is not inferred for G7b9→Cmaj7, ambiguous destinations, suspensions or incompatible explicit alterations. Intermediate/Advanced retain the unchanged detailed shared-key analysis. Beginner adds presentation-only parent maps while preserving written/occurrence identity, repeats/endings, transposed spelling, analysis caches and the accompaniment engine. Changing levels does not rerun musical analysis on audio ticks.

Validation: 384 JavaScript tests passed, including all 12 display transpositions, major-arrival exclusions, explicit alterations, repeat/ending identity, one-option visibility, the settings gear and keyboard ownership. The production static export succeeded. In the local exported app, Beginner displayed C harmonic minor over G7b9 and retained the detailed G mode, B→C/F→Eb/Ab→G and B→Bb arrival caution. Switching to Intermediate/Advanced updated the open reader without closing it; Escape closed only the settings dialog and restored its gear. Reload retained the selected level. The dialog fit a simulated 390×844 phone viewport; the chord map/gear were also checked at 768×1024. These were browser checks, not physical Safari/device certification.

A follow-up screenshot exposed the remaining midpoint clipping at shared cadence arrivals. Those midpoint trims and horizontal clipping have been removed for progression lines. Overlapping cadences now retain their full bounds on parallel solid stroke tracks; labels and chord notation keep their original positions. Shared-key maps still split when the collection actually changes. Plain G7→Cm now prioritizes its compatible harmonic-minor dominant color contextually, with b9/b13 explicitly described as optional when unwritten. This also supplies the missing beginner parent map over the plain G7 events in Copper; a major destination still starts from Mixolydian. A slash bass outside the parent collection prevents automatic parent naming.

The follow-up exported-app check confirmed the plain G7 in bar 7 displays C harmonic minor in Beginner. Shared-arrival progression bounds now cover the full chord cells (no midpoint trims), with two parallel stroke tracks where needed; seven progression spans still have exactly seven initial info labels on the phone viewport.

## Chart layers and suggestion reading size

Harmonizer settings now has independent personal checkboxes for Suggested scales (dotted labels/lines), Progressions (solid cadence lines) and Chord dots. Each has an inline information disclosure explaining the layer. Hiding a layer changes only the chart markings: the harmonizer rail, recommendations and direct chord clicks remain available. The settings gear is always accessible. Each explanation is keyboard accessible; Escape closes it first and restores its information trigger.

Suggestion text size provides A−/A+ buttons and a 75–200% slider, saved immediately with the other personal preferences. It sizes chart tags, recommendation titles and note lists while chord symbols retain their own separate control. Tags use a larger 12px paper-space base (previously 9px), and reading text uses a 14px base. The same layout helper reserves enough space between the dot, dotted-scale and solid-cadence lanes as type grows, keeping the markings attached to the paper and clear of chord notation. Native paper fitting still scales the sheet as a whole.

Long tag captions now have their own shrinkable text span and ellipsis, with extra end clearance and a non-shrinking information icon. Full names remain on the accessible name and tooltip. Personal keys are `harmonyShowScales`, `harmonyShowProgressions`, `harmonyShowChordDots` (all true by default) and `harmonySuggestionSize` (100 by default). These are display preferences, not changes to analysis, permissions, source rules, recommendation ranking or playback; changing visibility/type size does not recompute harmonic analysis.

Caption width is also bounded by the next caption's origin on the same annotation lane. This shortens the text rather than cutting a cadence stroke, including where two progressions share a tonic on parallel tracks.

Validation for these display controls: 387 JavaScript tests passed and the production build succeeded. In the exported app, all three chart layers could be hidden while the settings gear and direct chord explanations remained available. The inline help owned its first Escape dismissal. At a simulated 390×844 viewport and 200% suggestion size, DOM bounds showed zero tag/notation collisions, zero tag/tag collisions and zero overflowing info icons; eight long captions used their shortened text area. Reload preserved 200%, and the controls returned it to 100%. A truncated scale tag still opened its complete explanation at 768×1024. These are browser viewport checks, not physical Safari/device certification.

Chord hover now paints a subtle tint around the complete engraved symbol on fine
hover pointers, replacing fragmented text underlines across roots, superscripts
and SVG accidentals. Touch screens do not acquire this hover treatment. The
selected chord retains its whole-symbol outline and tint without changing chart
geometry. In the exported tablet viewport, clicking G7b9 opened the corresponding
reader and its chord/notation parts had no text decoration.

## Published Harmonizer background

Master Admin → Harmony insights includes an optional settings-gradient background for the Harmonizer panel, with a live preview. It defaults off, uses the same `insights-gradient` mixin as the Harmonizer settings dialog, and applies to all visitors after publishing. The public `harmonyInsights.panelGradient` value accepts only booleans and is protected by the server’s master-admin checks. Older clients that omit the flag preserve its published value. The global app background and the settings dialog retain their existing styles.

## Bottom panel width and selected bars

On a regular desktop, bottom placement uses a dedicated workspace-wide slot after the sheet/tools row and before the player. It spans all workspace columns. The bar selector provides access to the entire form without nested scroll areas. Mobile and foldable layouts keep their inline rail, while left/right docking retains its existing side slots. The bottom panel remains visible when desktop Tools is hidden.

Choosing a bar in the Insights selector highlights every shared-key group and progression containing an actual chord event in that bar. Selecting a chord or a new starting bar updates the same context. Live playback continues to highlight its actual occurrence. No dialog is opened automatically by changing bars.
