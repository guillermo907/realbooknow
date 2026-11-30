# Recorded dynamics expansion

The playback changes are implemented and tested in this working copy. The
additional recordings have **not** been downloaded or installed in the main
project: original audio downloads still fail in this session. The installer now
converts and releases downloaded originals in small batches, removing the previous
requirement to retain the full source cache. Existing audio manifests remain
unchanged. Planned counts below become available after the installer completes.

## Drums first

| Big Rusty articulation | Current layers / takes | Expanded layers / takes |
| --- | --- | --- |
| Snare center | 5 / 3 | 10 / 4 |
| Snare edge | Unmapped | 7 / 4 |
| Snare rimshot | Unmapped | 6 / 4 |
| Snare brush tap | Unmapped | 8 / 4 |
| Sidestick | 4 / 3 | 4 / 4 |
| Kick | 5 / 3 | 14 / 4 |
| Ride | 5 / 3 | 10 / 3 |
| Closed hat | 5 / 3 | 6 / 4 |
| Loose hat | Unmapped | 6 / 4 |
| Open hat | 5 / 3 | 6 / 4 |
| Pedal hat | 4 / 3 | 5 / 4 |
| Ride bell | 4 / 3 | 4 / 4 |
| High / middle / low tom | One tom voice | 6 / 4, 7 / 4, 8 / 4 |
| Crash | Unmapped | 5 / 4 |

The installer also reads the pinned Virtuosity source inventory and imports all
available matching layers/takes. It omits unsupported techniques. No numerical
promise is made for that inventory before it has been fetched and verified.

Ghost notes can select edge hits, strong electric-style backbeats can select
rimshots, ballad ghosts can use recorded brush taps, and tom fills move from
high to low drums. Occasional loose hats and structural crash accents replace
existing time strokes. Authored rhythm, note density, and ghost/backbeat velocity
bounds remain intact. Technique choices are deterministic for a fixed take.
Brush taps do not implement a continuous brush sweep.

## Bass and piano next

The Yamaha C5 expands from eight to all sixteen recorded strike layers, using
the original instrument's velocity zones. It has one original recording per
pitch/layer; no fabricated alternate takes are added.

The hollowbody and picked basses expand to 33 recorded pitches from MIDI 28 to
60, with all available genuine takes and matching ghost/short/release sounds.
This reduces the need to transpose a recording from a neighboring pitch. Jazz
Bass coverage expands from ten to twelve recorded pitches, with its four true
intensity layers and four takes. The Steinway expands its boundary coverage to
23 recorded pitches and retains its three original layers.

Some libraries already expose their complete recorded dynamics: hollowbody and
Jazz Bass have four layers; the picked bass has two; the P-bass has one; the
Steinway has three. Those numbers cannot be doubled without a different source
instrument. Splendid and the electric pianos retain their existing source layers.

## Playback improvements

- Each recorded pitch and intensity layer has its own shuffled cycle of takes.
  Repeating a bass line no longer consumes a shared counter that can repeatedly
  select the same alternate for each pitch.
- Every unique take participates before its cycle repeats. Identical exported
  audio files count as one take.
- Only selected instruments and their available techniques load initially. A
  kit switch finishes loading before entering at a bar boundary; held notes keep
  their existing buffers. The count-in/metronome recording remains available.
- Old sample caches use a new namespace for this audio revision.
- All new playing probabilities and thresholds live in `band-config.json`.

## Installation

Run the accompanying guarded installer with Python 3. It prepares drums, bass,
then piano, verifies source hashes, backs up changed files, and installs only
after preparation succeeds. `--build` runs the application tests and static build
after installation. `--check` only checks compatibility. `--runtime-only`
installs the playback improvements using the existing recordings, without
claiming additional recorded layers.

Source audio requires network access and ffmpeg. The complete pinned source plan
contains approximately 1.46 GiB of originals before reusing cached files. By default,
at most four downloaded originals are retained during conversion, then removed.
Existing cached originals are never removed. The installer estimates space for
staged and installed AAC files plus four originals before conversion; the pinned
plan currently needs roughly 340 MiB excluding any additional Virtuosity inventory.
The standalone builder supports `--retain-sources` when a persistent original cache
is desired. Bass additions use mono
24 kHz AAC; new piano/drum conversions use 32 kHz AAC. Existing encoded files
are reused unchanged when their source and output hashes match.

Changed runtime files are checked against the installed project before writing.
Later edits cause a conflict rather than being overwritten. Missing downloads
or invalid source hashes leave the installed project untouched. Original audio
files are retained so rollback can restore the previous manifests.

## Verification

The JavaScript suite verifies take rotation, velocity zoning, articulation
routing and fallback, deterministic performances, kit switches and existing
application behavior. Loader tests confirm that unrelated instruments stay
unloaded and the click is retained. Python tests use tiny generated WAV fixtures
to verify conversion, hash checking, repeatability and failed-download behavior.
These fixtures are tests, not supplied instrument recordings.

Production source paths and blob hashes in the expansion plan were checked
against the locally retained pinned upstream inventories. Production audio
expansion and listening comparison remain pending the original downloads.
