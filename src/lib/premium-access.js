import {samples} from './samples.js';
// Server session identifies the account; the server song grant enforces daily allowances.
function activeAccount(account){
 return account?.loading!==true&&account?.offline!==true&&account?.available===true&&account?.user?.status==='active';
}
// Existing paid controls and Insights are available when Lifetime Core
// launches. New premium features must pass their own UTC release date to
// canUseReleasedFeature instead of inheriting the current-controls gate.
export const CORE_FEATURE_RELEASED_AT=Date.parse('2026-12-20T00:00:00Z')/1000;
export function userHasReleasedFeature(user,releasedAt){
 if(user?.status!=='active')return false;
 if(user.masterAdmin===true||['pro','premium','unlimited'].includes(user.plan))return true;
 return user.plan==='lifetime_core'&&Number.isFinite(releasedAt)&&releasedAt>0
  &&releasedAt<=Number(user.lifetime?.featuresSnapshot||0);
}
export function canUseReleasedFeature(account,releasedAt){
 return activeAccount(account)&&userHasReleasedFeature(account.user,releasedAt);
}
export function canUseProSettings(account){
 return canUseReleasedFeature(account,CORE_FEATURE_RELEASED_AT);
}
export const canUsePalette=canUseProSettings;
const proSettings=new Set([
 ...['bass','piano','drums'].flatMap(role=>['Activity','Variation','Expression'].map(key=>role+key)),
 'pianoAttack','bassGhosts','bassGhostVariety','bassGhostLevel','drumsCrashes','drumsBreaks',
 'rhythmSectionOnly','takeSeed','phraseSeeds','performanceMode','bandVersion','aliveness','looseness','intensity',
 'bassFeel','swingOverride','countIn','click','practiceTempo','practiceTranspose','endBehavior','tuning','latency',
 'font','lineHeight','sheetRadius','grid','spelling','showSongPlaylists','showSections','showNumbers',
 'background','radius','density','sidebarWidth','listWidth','showToolbar','bandTuning',
]);
export function settingsForPlan(saved,defaults,paid){
 if(paid)return saved;
 const effective={...saved};
 for(const key of proSettings)effective[key]=defaults[key];
 if(saved.customThemes.some(theme=>theme.id===saved.theme))effective.theme=defaults.theme;
 effective.customThemes=[];
 return effective;
}
export function settingsPatchForPlan(patch,paid){
 if(paid)return patch;
 return Object.fromEntries(Object.entries(patch).filter(([key])=>!proSettings.has(key)&&key!=='customThemes'));
}
export function canRequestInsights(account){return activeAccount(account);}
export function canUseInsights(account,grant){
 return canRequestInsights(account)&&grant?.allowed===true&&grant.userId===account.user.id&&(grant.opened===true||grant.expiresAt>Date.now());
}
export function insightSettings(settings,account,grant,song){
 if(canPreviewInsights(account,song)){const enabled=settings.guestInsightDemo===true;return {...settings,harmonyInsights:enabled,harmonyFollow:enabled&&settings.harmonyFollow===true};}
 if(!canUseInsights(account,grant))return {...settings,harmonyInsights:false,harmonyFollow:false};
 const levels=['simple','beginner','intermediate','advanced'];
 const max=levels.indexOf(grant.level);
 if(max<0)return settings;
 const chosen=levels.indexOf(settings.harmonyLearningLevel);
 return {...settings,harmonyFollow:grant.follow!==false&&settings.harmonyFollow,harmonyFollowAllowed:grant.follow!==false,harmonyMaxLevel:grant.level,harmonyLearningLevel:levels[Math.min(chosen<0?1:chosen,max)]};
}
export async function insightSongKey(song){
 const bytes=new TextEncoder().encode(JSON.stringify([String(song?.chart||'').trim().replace(/\s+/g,' '),song?.key||'',song?.meter||[4,4]]));
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(value=>value.toString(16).padStart(2,'0')).join('');
}
// Public preview is one original musical work, never an account entitlement.
// Snapshot the canonical content so editing a library copy cannot extend it.
export const INSIGHTS_DEMO=Object.freeze({...samples[0],meter:Object.freeze([...samples[0].meter])});
export function isInsightDemoSong(song){
 return !!song&&!song.trashed&&song.chart===INSIGHTS_DEMO.chart&&song.key===INSIGHTS_DEMO.key&&JSON.stringify(song.meter||[4,4])===JSON.stringify(INSIGHTS_DEMO.meter);
}
export function canPreviewInsights(account,song){
 return !!account&&account.loading!==true&&!account.user&&isInsightDemoSong(song);
}
