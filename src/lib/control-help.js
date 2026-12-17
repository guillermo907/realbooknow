import spanish from './locales/control-help-es.json' with {type:'json'};
import french from './locales/control-help-fr.json' with {type:'json'};
import german from './locales/control-help-de.json' with {type:'json'};
import japanese from './locales/control-help-ja.json' with {type:'json'};
const translations={es:spanish,fr:french,de:german,ja:japanese};
export const CONTROL_HELP={
 pianoAttack:'50% is normal touch, with occasional firmer accents when the band intensifies. Lower values soften the pianist; higher values make short stabs and rhythmic pushes more aggressive. Held support, inner voices and ornaments stay softer. Changes enter on the next unscheduled bar.',
 pianoReverb:'Adds room ambience to the selected piano only. At 0%, no extra piano reverb is added. It is independent of Drum room reverb in Levels, preserves the dry attack, and changes live without replanning the music.',
 pianoChorus:'Adds gentle stereo width using two slowly modulated, short delays mixed behind the dry piano. Start low for a subtle effect; high settings sound more obviously processed. At 0% chorus is off. Notes, phrasing and the original dry pitch are preserved.',
 drumKit:'Selects a separately recorded acoustic drum kit. Virtuosity keeps the original jazz studio sound; Big Rusty uses overhead recordings of a larger acoustic kit. Rhythm, ghosts, accents and breaks still follow the style. Changes preload and enter on a bar boundary.',
 pianoVolume:'Balances the comping instrument against bass and drums. This does not change how many notes it plays.',
 pianoSound:'Selects the recorded acoustic grand: Yamaha C5, Steinway B or the Acoustic grand library. The tone knob changes its color while preserving the selected recordings.',
 tone:'Piano tone is adjusted with the amp-style knob: center is the standard sound, left darker and fuller, right brighter and leaner.',
 bassTone:'Selects the recorded instrument: Jazz Bass fingerstyle, upright bass, Black hollowbody fingerstyle or Blue solidbody picked. The separate Bass tone dial moves from warm to bright.',
 bassColor:'Amp-style bass tone. Center (5) is the normal sound. Turn left for softer treble and a little more low end; right for brighter treble and less low end. Changes are immediate. Drag up or right to increase, use arrow keys, or double-click to reset.',
 pianoColor:'Amp-style piano tone. Center (5) is the normal sound of the selected piano. Left is darker and fuller; right is brighter and leaner. Changes are immediate. Drag, use arrow keys, or double-click to reset.',
 drumsColor:'Amp-style drum tone. Center (5) keeps the normal kit sound. Left softens cymbals and adds a little body; right adds brightness and reduces low end. The selected kit and its recorded dynamics stay the same. Drag, use arrow keys, or double-click to reset.',
 bassActivity:'Changes the density of the bass part. Lower favors space and two-feel; higher allows pickups. Forced Walk keeps its quarter-note foundation.',
 pianoActivity:'Changes how often the piano answers and fills space. Lower leaves room for your solo; higher adds more comping attacks.',
 drumsActivity:'Changes the amount of drum support, skips and conversation. The main groove remains recognizable.',
 bassVariation:'Controls how often bass phrase ideas change. Lower repeats ideas for longer; higher develops them more often.',
 pianoVariation:'Controls how often comping phrase rhythms change. Voicing variation in Advanced separately controls chord-color and inversion changes.',
 drumsVariation:'Controls how often the drummer changes phrase ideas, independently of volume and busyness.',
 bassExpression:'Shapes bass accents over a phrase. It changes strike dynamics, not mixer volume or the number of ghost notes.',
 pianoExpression:'Shapes the piano’s phrase dynamics; individual upper-voice accents and short/held touch remain part of the performance.',
 drumsExpression:'Shapes rises and releases across the drum phrase. Ghosts remain softer than full strokes and backbeats.',
 bassGhosts:'How often the bassist adds a muted phrase in a suitable gap: single pickups, subdivided doubles, triplet bursts or syncopated replies. The style and available space shape each phrase. Ghost level changes their loudness.',
 bassGhostVariety:'How often an eligible ghost phrase uses doubles or a short subdivided burst instead of a single muted note. 0% keeps singles; the default favors singles with occasional doubles. Higher values use more subdivisions when the tempo and available space allow them. Ghost frequency and level remain independent.',
 bassGhostLevel:'Changes only the loudness of bass ghost plucks. It does not change their frequency or the normal bass level.',
 drumsCrashes:'How often the drummer uses crash cymbals (platillazos). Zero removes crashes. The default keeps sparse section accents; higher settings add phrase lifts and fill resolutions, favoring more intense passages. The groove and mixer level stay the same.',
 drumsBreaks:'Zero keeps time continuously. Higher values permit deliberate one- or two-bar breaks, with a cooldown between them.',
 keepBandInstruments:'Locks the selected bass source, piano instrument and tone colors across style changes. Rhythm, swing and arrangement still follow the style. Turning it off applies the current style’s band once.',
 rhythmSectionOnly:'Mutes rhythmic piano and the held chord guide while retaining their saved levels for later.',
 aliveness:'Widens the planner’s choices among musically close alternatives. Higher is less predictable; it does not increase volume.',
 looseness:'Adds small coordinated timing and velocity differences. Lower is tighter; the scheduler and song tempo stay fixed.',
 intensity:'Shifts the band’s overall musical energy and support. Mixer levels remain independent.',
 bassFeel:'Auto follows the arrangement; Two-feel emphasizes longer spaced notes; Walk retains quarter-note motion.',
 swingOverride:'Follow tempo uses the swing curve. A manual ratio changes the long/short eighth relationship in swung styles; 1:1 is even eighths.',
 takeMode:'Fixed repeats the same seeded take. Live chooses new phrase seeds as it plans. Keep this take saves those choices.',
 bandVersion:'Original take recalls the first saved comparison take; New band uses your current musical settings. Both use the same instrument renderer.',
 'piano.density':'Scales comping density in addition to Piano Busyness. Higher adds answers; lower leaves more space.',
 'piano.pushProbability':'How often piano anticipates an upcoming harmonic change by an eighth note. It voices the actual next chord.',
 'piano.holdProbability':'How often an eligible statement becomes a held chord instead of a sequence of shorter answers.',
 'piano.voicingVariation':'Encourages new inversions, register and compatible colors while retaining harmonic guides and voice leading.',
 'walking.deviationProbability':'Allows occasional departures from the regular bass idea in non-modal Ballad passages. Swing and Waltz use their own phrase-route variations.',
 'walking.contourVariety':'Varies the bass contour vocabulary in Ballad, Bossa, Latin, Funk, Rock and Shuffle. Swing and Waltz use their own harmonic phrase routes.',
 'walking.approachControl':'Changes approach-note choices in Ballad, Bossa, Latin, Funk, Rock and Shuffle. Swing and Waltz constrain approaches through their harmonic phrase routes.',
 'drumFeel.dynamicDepth':'Scales planned drum dynamic contrasts across roles, bars and phrases. Higher gives stronger rises and releases, not a louder mixer.',
 'drumFeel.supportDensity':'Scales extra drum support in the non-jazz groove planner. Swing has its own conversation control below.',
 'drumConversation.density':'How often Swing/Waltz two-bar snare and kick conversations join the timekeeping pattern.',
 'drumConversation.fillFrequency':'How often eligible Swing/Waltz transitions receive a short fill. Structural placement and cooldown still apply.',
 'drums.fillFrequency':'Fill chance at eligible structural boundaries in the other groove families. It does not permit arbitrary drum dropouts.',
 'drums.rideMain':'Base strike strength of ride quarters where the active pattern uses this setting. It remains separate from drum mixer volume.',
 'drums.rideSkip':'Base strength of added ride skips. These should stay below quarter anchors.',
 'drums.ghost':'Base ghost strike strength in the generic drum planner. Drum Ghost level adjusts the audible gain of ghosts across all styles.',
 'drums.backbeat':'Strike strength of the main snare backbeat in rock, funk and shuffle. Ghost strokes remain below it.',
 'render.reverb':'Amount of the short room mixed into keys and drums. More creates space but can soften rhythmic detail.',
 'render.compressorThreshold':'Level where master compression begins. A lower threshold compresses more of the band’s peaks.',
 'render.compressorRatio':'How strongly the master compressor reduces peaks above its threshold. Higher is denser and less dynamic.'
};
export function controlHelp(key,locale='en'){
 const localized=translations[locale];
 if(localized){if(localized[key])return localized[key];if(key.startsWith('swingCurve.'))return localized.swingCurve;if(/^human\.(bass|comp|drums)Ms$/.test(key))return localized.humanTiming;}
 if(CONTROL_HELP[key])return CONTROL_HELP[key];
 if(key.startsWith('swingCurve.'))return 'Long/short eighth-note ratio at this tempo. Values between curve points interpolate smoothly; straight styles remain straight.';
 if(/^human\.(bass|comp|drums)Ms$/.test(key))return 'Maximum small timing variation for this instrument, scaled by Looseness. It does not alter tempo or scheduler stability.';
 return '';
}
