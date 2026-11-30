import {useI18n} from '../store/LanguageProvider.jsx';
import React from 'react';
export default function ChartCredits({song,playlists=[],showPlaylist=true}){const {tr}=useI18n();return <div className="chart-credits"><span className="chart-author" title={song.composer||tr("Unknown composer")}>{song.composer||tr("Unknown composer")}</span>{showPlaylist&&playlists.length>0&&<span className="chart-playlist" title={playlists.map(p=>p.name).join(' · ')}>{tr("Playlist · ")}{playlists[0].name}</span>}</div>;}
