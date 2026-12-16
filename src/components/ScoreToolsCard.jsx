import React from 'react';

// A portable visual card. Side columns own placement, never its appearance.
export default function ScoreToolsCard({children,label,heading}){
 return <section id="song-tools-card" className="song-tools-card" aria-label={label} data-heading={heading}>{children}</section>;
}
