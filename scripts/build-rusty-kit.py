"""Rebuild selected CC0 recordings. Requires ffmpeg and verified FLAC source cache."""
import argparse,json,hashlib,subprocess,array,math,statistics,concurrent.futures
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--sources',type=Path,required=True);a=p.parse_args();root=Path(__file__).resolve().parent.parent;spec=json.loads((root/'scripts/rusty-kit-sources.json').read_text());out=root/'public/audio/studio-v2';manifest=json.loads((out/'manifest.json').read_text())
def convert(x):
 src=a.sources/(x['sha1']+'.flac');raw=src.read_bytes();assert hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()==x['sha1']
 dest=out/(x['part']+'-'+Path(x['path']).stem+'.m4a');limit=4 if x['basePart'] in ['ride','rideBell','openHat'] else 2
 subprocess.run(['ffmpeg','-v','error','-y','-i',str(src),'-t',str(limit),'-af',f'afade=t=out:st={limit-.08}:d=0.08','-c:a','aac','-b:a','192k','-ar','44100',str(dest)],check=True)
 pcm=array.array('f',subprocess.run(['ffmpeg','-v','error','-i',str(dest),'-t','0.4','-ac','1','-ar','22050','-f','f32le','-'],capture_output=True,check=True).stdout);rms=math.sqrt(sum(v*v for v in pcm)/max(1,len(pcm)));b=dest.read_bytes();return x,{'file':dest.name,'root':0,'unpitched':True,'velocity':x['velocity'],'rr':x['rr'],'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'source':x['path'],'sourceSha1':x['sha1']},rms
with concurrent.futures.ThreadPoolExecutor(max_workers=6)as pool:rows=list(pool.map(convert,spec['jobs']))
for part in sorted(set(x['part']for x in spec['jobs'])):
 group=[(x,z,rms)for x,z,rms in rows if x['part']==part];middle=min({x['velocity'] for x,z,v in group},key=lambda n:abs(n-75));gain=min(8,.1/max(.001,statistics.median(v for x,z,v in group if x['velocity']==middle)));manifest['instruments'][part]=[{**z,'gain':gain}for x,z,v in group]
source={'name':'Big Rusty Drums — overhead kit subset','author':'D. Smolken / Karoryfer Samples','repository':'https://github.com/'+spec['repository'],'revision':spec['revision'],'license':'CC0-1.0'};manifest['sources']=[x for x in manifest['sources']if x.get('repository')!=source['repository']]+[source];(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');print('Kit assets:',len(rows),'bytes:',sum(z['bytes']for x,z,v in rows))
