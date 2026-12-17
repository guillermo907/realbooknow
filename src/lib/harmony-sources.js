import registry from '../../public/harmony-insights-sources.json' with {type:'json'};

const publicReadingIds = [
 'FISHER-INTERMEDIATE', 'BERKLEE-BURTON', 'BERKLEE-CROOK', 'AEB-HANDBOOK',
 'BERKLEE-BOOK', 'BAKER-BOOK', 'LEVINE-BOOK', 'OMT-CS', 'OMT-SUB',
];

export const harmonyReading = publicReadingIds.map(id => registry.sources.find(source => source.id === id));

// The book preview is relevant to chord-tone studies, but does not establish
// the ranking or note choices for a generated recommendation.
export function harmonyFurtherReading(materialId) {
 return ['arpeggio', 'connected-arpeggios', 'guide-lines'].includes(materialId)
  ? registry.sources.find(source => source.id === 'FISHER-INTERMEDIATE')
  : null;
}

// Reviewed sections are attached to a resource, not a fabricated quotation or
// a promise that a book endorsed this exact machine-generated ranking.
export function recommendationSources(materialId,ruleIds=[]){
 const specific=registry.materialCitations?.[materialId];
 const citations=specific||[...new Set(ruleIds.flatMap(id=>registry.rules.find(r=>r.id===id)?.sourceIds||[]))].slice(0,3).map(sourceId=>({sourceId,locator:registry.sources.find(s=>s.id===sourceId)?.reviewedSections?.join('; '),summary:null}));
 return citations.flatMap(c=>{
  const source=registry.sources.find(s=>s.id===c.sourceId);
  if(!source||!source.status.includes('instructional'))return [];
  return [{...source,locator:c.locator,summary:c.summary,url:c.url||source.url,catalogURL:source.url}];
 });
}
