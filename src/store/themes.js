import {harmonyLearningLevel,HARMONY_DISPLAY_DEFAULTS,harmonyDisplaySettings} from '../lib/harmony-settings.js';
import {FOLDABLE_DEFAULTS,FOLDABLE_OPTIONS} from '../lib/foldable-viewport.js';
import {languagePreference} from '../lib/i18n.js';
import {searchScope} from '../lib/search-scope.js';
import {chartNotation,chartFont} from '../lib/chart-notation.js';
import {defaultThemeId} from './palette.js';
export * from './palette.js';
import {DRUM_SOUNDS} from '../lib/drum-sounds.js';
import {PIANO_SOUNDS} from '../lib/piano-sounds.js';
import {BASS_SOUNDS,normalizeBassSound} from '../lib/bass-sounds.js';
import {bandConfig,BAND_DEFAULTS} from '../lib/band-config.js';
export const defaultSettings={...FOLDABLE_DEFAULTS,...HARMONY_DISPLAY_DEFAULTS,language:'auto',guestInsightDemo:false,harmonyInsights:false,harmonyLearningLevel:'beginner',harmonyFollow:false,harmonyPanelPosition:'bottom',theme:defaultThemeId,mobileToolsHidden:false,desktopToolsHidden:false,searchFirstLayout:false,navigationCollapsed:false,libraryCollapsed:true,collectionsCollapsed:false,publicPlaylistsCollapsed:true,personalPlaylistsCollapsed:true,playerCollapsed:false,customThemes:[],font:'sans',fontSize:27,lineHeight:1.3,grid:'lined',sheetRadius:24,radius:12,density:52,background:'theme',sidebarWidth:230,listWidth:310,searchAllPlaylists:true,searchPlaylistIds:[],showSongPlaylists:true,showSections:true,showNumbers:true,notation:'standard',spelling:'auto',minorSymbol:'m',instrument:0,marker:true,follow:'scroll',showMixer:true,showToolbar:true,master:.65,bass:.5,chords:.5,drums:.5,harmony:0,swing:.6,reverb:.15,embellish:true,countIn:'1',countVolume:.6,click:'Rim',metronome:false,practiceTempo:0,practiceTranspose:0,choruses:3,endBehavior:'stop',tuning:440,latency:0,tone:'warm',pianoSound:'grand',drumKit:'virtuosity',bassTone:'acoustic',bassColor:.5,pianoColor:.5,pianoReverb:.15,pianoChorus:0,pianoAttack:.5,drumsColor:.5,keepBandInstruments:false,bandStyleKey:'',bassGhostLevel:.75,drumsCrashes:.25,bassActivity:.5,pianoActivity:.5,drumsActivity:.5,drumsBreaks:0,bassGhosts:.3,bassGhostVariety:.3,bassExpression:.65,pianoExpression:.65,drumsExpression:.65,bassVariation:1,pianoVariation:1,drumsVariation:1,takeSeed:BAND_DEFAULTS.seed,looseness:BAND_DEFAULTS.human.looseness,intensity:BAND_DEFAULTS.variation.intensity,performanceMode:'fixed',phraseSeeds:{},aliveness:.7,rhythmSectionOnly:false,bassFeel:'auto',swingOverride:0,bandVersion:'new',bandTuning:{}};
export function normalizeSettings(input={}){const out={...defaultSettings};for(const key of Object.keys(defaultSettings)){const value=input[key];if(value===undefined)continue;if(typeof defaultSettings[key]==='boolean'){if(typeof value==='boolean')out[key]=value;}else if(typeof defaultSettings[key]==='number'){if(Number.isFinite(value))out[key]=value;}else if(typeof defaultSettings[key]==='string'){if(typeof value==='string'&&value.length<100)out[key]=value;}}
 out.harmonyLearningLevel=harmonyLearningLevel(out.harmonyLearningLevel);
 Object.assign(out,harmonyDisplaySettings(out));
 if(!['bottom','left','right'].includes(out.harmonyPanelPosition))out.harmonyPanelPosition='bottom';
 for(const [key,values] of Object.entries(FOLDABLE_OPTIONS))if(!values.includes(out[key]))out[key]=FOLDABLE_DEFAULTS[key];
 if(input.pianoReverb===undefined&&Number.isFinite(input.reverb))out.pianoReverb=input.reverb;
 const scope=searchScope(input);out.searchAllPlaylists=scope.all;out.searchPlaylistIds=scope.ids;
 out.language=languagePreference(out.language);out.notation=chartNotation(out.notation);out.font=chartFont(out.font);
 if(!Object.hasOwn(DRUM_SOUNDS,out.drumKit))out.drumKit='virtuosity';
 if(!Object.hasOwn(PIANO_SOUNDS,out.pianoSound))out.pianoSound='grand';
 if(!['warm','bright'].includes(out.tone))out.tone='warm';
 delete out.balladPrecision;delete out.balladSlaps;
 if(input.bassColor===undefined){const legacy={warm:.35,bright:.9,muted:0,sub:.35,jazzWarm:.25};if(Object.hasOwn(legacy,input.bassTone))out.bassColor=legacy[input.bassTone];}
 out.bassTone=normalizeBassSound(out.bassTone);
 if(!Object.hasOwn(BASS_SOUNDS,out.bassTone))out.bassTone='acoustic';
 out.bandTuning={};try{if(input.bandTuning){bandConfig(input.bandTuning);out.bandTuning=input.bandTuning;}}catch{}if(!['auto','twoFeel','walk'].includes(out.bassFeel))out.bassFeel='auto';if(!['new','original'].includes(out.bandVersion))out.bandVersion='new';
 if(!['fixed','live'].includes(out.performanceMode))out.performanceMode='fixed';out.phraseSeeds={};if(input.phraseSeeds&&typeof input.phraseSeeds==='object'&&!Array.isArray(input.phraseSeeds)){for(const [key,value] of Object.entries(input.phraseSeeds).slice(0,4096))if(/^\d+:\d+:\d+$/.test(key)&&Number.isInteger(value)&&value>=0&&value<=4294967295)out.phraseSeeds[key]=value;}
 const limits={pianoAttack:[0,1],pianoReverb:[0,1],pianoChorus:[0,1],pianoColor:[0,1],drumsColor:[0,1],bassColor:[0,1],bassGhostLevel:[0,1],drumsCrashes:[0,1],bassActivity:[0,1],pianoActivity:[0,1],drumsActivity:[0,1],drumsBreaks:[0,1],bassGhosts:[0,1],bassGhostVariety:[0,1],bassExpression:[0,1],pianoExpression:[0,1],drumsExpression:[0,1],bassVariation:[0,1],pianoVariation:[0,1],drumsVariation:[0,1],aliveness:[0,1],looseness:[0,1],intensity:[0,1],swingOverride:[0,3],takeSeed:[0,2147483647],fontSize:[18,44],lineHeight:[1,2],radius:[0,24],sheetRadius:[0,40],density:[46,78],sidebarWidth:[175,300],listWidth:[260,450],master:[0,1],bass:[0,1],chords:[0,1],drums:[0,1],harmony:[0,1],swing:[.5,.72],reverb:[0,1],countVolume:[0,1],practiceTempo:[0,20],practiceTranspose:[-11,11],choruses:[1,30],tuning:[415,466],latency:[0,2000]};for(const [key,[a,b]] of Object.entries(limits))out[key]=Math.max(a,Math.min(b,out[key]));out.customThemes=Array.isArray(input.customThemes)?input.customThemes.filter(t=>t&&typeof t.id==='string'&&typeof t.name==='string'&&['bg','surface','accent','chord','section','highlight'].every(k=>/^#[\da-f]{6}$/i.test(t[k]))).slice(0,100):[];return out;}
