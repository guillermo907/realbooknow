import registry from '../../public/harmony-insights-sources.json' with {type:'json'};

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
