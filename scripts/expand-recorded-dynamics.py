#!/usr/bin/env python3
"""Expand genuine recordings, in drums/bass/piano order. No app dependencies.

Originals are pinned to repository commits and checked against Git blob hashes.
Existing manifests remain playable until every requested recording is ready.
"""
from pathlib import Path
import argparse, array, collections, concurrent.futures, hashlib, json, math, os, re, statistics
import shutil, subprocess, tempfile, urllib.parse, urllib.request


def blob_sha(data):
    return hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()


def fetch(url):
    request=urllib.request.Request(url,headers={'User-Agent':'Jazzbook-recording-builder/1.0'})
    with urllib.request.urlopen(request,timeout=45) as response:
        return response.read()


def virtuosity_jobs(spec,cache,offline):
    repo,revision=spec['repository'],spec['revision']
    saved=cache/('virtuosity-'+revision+'.json')
    if saved.exists():
        tree=json.loads(saved.read_text())
    elif offline:
        raise RuntimeError('Virtuosity source inventory is not cached. Run once with network access.')
    else:
        tree=json.loads(fetch('https://api.github.com/repos/'+repo+'/git/trees/'+revision+'?recursive=1'))
        if tree.get('sha')!=revision or tree.get('truncated'):
            raise RuntimeError('Incomplete or incorrect Virtuosity source inventory')
        saved.write_text(json.dumps(tree))
    # Exact folder/articulation names are matched against the pinned inventory.
    # Missing additional techniques remain explicit fallbacks in the renderer.
    folders={'ride':('ride','ride'),'rideBell':('ride','bell'),'hat':('hh','closed'),
             'openHat':('hh','open'),'pedal':('hh','pedal'),'kick':('kick','center'),
             'snare':('snare','center'),'rim':('snare','sidestick'),'tom':('ltom','center'),
             'jazzSnareEdge':('snare','edge'),'jazzSnareRimshot':('snare','rimshot'),
             'jazzSnareBrush':('snare','brush'),'jazzLooseHat':('hh','loose'),
             'jazzTomHigh':('htom','center'),'jazzTomMid':('mtom','center'),
             'jazzTomLow':('ltom','center'),'jazzCrash':('crash','edge')}
    jobs=[]
    for part,(folder,art) in folders.items():
        rows=[]
        for item in tree['tree']:
            match=re.fullmatch(r'Samples/oh/'+folder+'/oh_'+folder+'_'+art+r'_vl(\d+)(?:_rr(\d+))?\.flac',item['path'])
            if match:
                rows.append((item,int(match[1]),int(match[2] or 1)))
        if not rows:
            continue
        layers=sorted({layer for _,layer,_ in rows})
        for item,layer,rr in rows:
            jobs.append({'part':part,'group':'drums','bank':'studio-v1','repository':repo,
                         'revision':revision,'path':item['path'],'sourceSha1':item['sha'],
                         'seconds':5 if part in ['ride','rideBell','openHat','jazzCrash'] else 2,
                         'region':{'root':0,'velocity':max(1,round(layer/max(layers)*127)),
                                   'rr':rr-1,'unpitched':True}})
    if not any(x['part']=='snare' for x in jobs):
        raise RuntimeError('Pinned Virtuosity inventory has no supported center snare mapping')
    return jobs


def expand(root,recipe,cache,offline=False,groups=('drums','bass','piano'),skip_virtuosity=False,source_caches=(),retain_sources=False):
    root=Path(root);cache=Path(cache);cache.mkdir(parents=True,exist_ok=True)
    banks={name:json.loads((root/'public/audio'/name/'manifest.json').read_text()) for name in ['studio-v1','studio-v2']}
    before={name:hashlib.sha256((root/'public/audio'/name/'manifest.json').read_bytes()).hexdigest() for name in banks}
    jobs=[job for job in recipe['jobs'] if job['group'] in groups]
    if 'drums' in groups and not skip_virtuosity:
        jobs+=virtuosity_jobs(recipe['discoverVirtuosity'],cache,offline)
    if not jobs:
        raise RuntimeError('No recording jobs selected')
    ffmpeg=shutil.which('ffmpeg') or ('/opt/homebrew/bin/ffmpeg' if Path('/opt/homebrew/bin/ffmpeg').is_file() else None)
    existing={}
    for bank,manifest in banks.items():
        for part,rows in manifest['instruments'].items():
            for row in rows:
                if row.get('sourceSha1'):
                    existing[(bank,part,row['sourceSha1'])]=row
    caches=[cache,*map(Path,source_caches)]
    missing_sources={}
    encoded_bytes=0
    for job in jobs:
        if (job['bank'],job['part'],job['sourceSha1']) in existing:
            continue
        extension=Path(job['path']).suffix
        key=hashlib.sha256((job['repository']+'/'+job['path']).encode()).hexdigest()
        available=any((directory/(job['sourceSha1']+extension)).is_file() or
                      (directory/'raw'/(key+extension)).is_file() for directory in caches)
        if not available:
            missing_sources[job['sourceSha1']]=job.get('sourceBytes',0)
        encoded_bytes+=int((job['seconds']+.15)*(20000 if job['group']=='bass' else 24000))+4096
    # By default only four original recordings are on disk at once. Keep room
    # for both staged AAC and the installed copy until publication completes.
    source_bytes=sum(missing_sources.values()) if retain_sources else 4*max(missing_sources.values(),default=0)
    needed=source_bytes+encoded_bytes*2+64*1024*1024
    if shutil.disk_usage(root).free<needed:
        raise RuntimeError('Insufficient free space: approximately '+str(round(needed/1024/1024))+' MiB required for verified sources and staged audio')
    results=[]
    # Staging is a sibling of the audio banks so final replacements stay local.
    with tempfile.TemporaryDirectory(prefix='.recording-expansion-',dir=root/'public/audio') as directory:
        staging=Path(directory)
        def convert(job):
            bank,part=job['bank'],job['part'];out=root/'public/audio'/bank
            previous=existing.get((bank,part,job['sourceSha1']))
            if previous and (out/previous['file']).is_file():
                data=(out/previous['file']).read_bytes()
                if hashlib.sha256(data).hexdigest()!=previous['sha256']:
                    raise RuntimeError('Modified bundled recording: '+previous['file'])
                return job,{**previous,**job['region']},None
            if not ffmpeg:
                raise RuntimeError('ffmpeg is required to convert the additional original recordings')
            digest=job['sourceSha1'];extension=Path(job['path']).suffix
            old_key=hashlib.sha256((job['repository']+'/'+job['path']).encode()).hexdigest()
            candidates=[p for directory in caches for p in [directory/(digest+extension),directory/'raw'/(old_key+extension)]]
            source=next((p for p in candidates if p.is_file()),None)
            transient=None
            if source is None:
                if offline:
                    raise RuntimeError('Original recording is not cached: '+job['path'])
                data=fetch('https://raw.githubusercontent.com/'+job['repository']+'/'+job['revision']+'/'+urllib.parse.quote(job['path']))
                if blob_sha(data)!=digest:
                    raise RuntimeError('Source hash mismatch: '+job['path'])
                with tempfile.NamedTemporaryFile(dir=cache if retain_sources else staging,suffix=extension,delete=False) as handle:
                    handle.write(data);temporary=Path(handle.name)
                if retain_sources:
                    source=cache/(digest+extension)
                    os.replace(temporary,source)
                else:
                    source=transient=temporary
            if blob_sha(source.read_bytes())!=digest:
                raise RuntimeError('Cached source hash mismatch: '+job['path'])
            name=part+'-dynamic-'+digest[:16]+'.m4a';dest=staging/name
            seconds=job['seconds'];bass=job['group']=='bass'
            command=[ffmpeg,'-v','error','-y','-i',str(source),'-t',str(seconds),'-af',f'afade=t=out:st={seconds-.08}:d=0.08',
                     '-c:a','aac','-b:a','160k' if bass else '192k','-ar','24000' if bass else '32000']
            if bass:
                command+=['-ac','1']
            try:
                subprocess.run(command+[str(dest)],check=True,capture_output=True)
            finally:
                if transient is not None:
                    transient.unlink(missing_ok=True)
            data=dest.read_bytes();region={**job['region'],'file':name,'bytes':len(data),
                         'sha256':hashlib.sha256(data).hexdigest(),'source':job['path'],'sourceSha1':digest}
            # Virtuosity uses its existing per-layer normalization. New source
            # layers share the median gain so soft strokes retain their timbre.
            if bank=='studio-v1':
                pcm=array.array('f',subprocess.run([ffmpeg,'-v','error','-i',str(dest),'-t','0.4','-ac','1','-ar','22050','-f','f32le','-'],capture_output=True,check=True).stdout)
                region['_rms']=math.sqrt(sum(v*v for v in pcm)/max(1,len(pcm)))
            return job,region,dest
        for group in ['drums','bass','piano']:
            selected=[job for job in jobs if job['group']==group]
            if not selected:
                continue
            print('Preparing',group,len(selected),'recording regions',flush=True)
            # Some articulations intentionally share an original (low tom).
            # Distinct parts receive distinct output names.
            unique={ (j['bank'],j['part'],j['sourceSha1']):j for j in selected }
            with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
                results.extend(pool.map(convert,unique.values()))
        # Validate the target again immediately before installing any assets.
        for bank,digest in before.items():
            if hashlib.sha256((root/'public/audio'/bank/'manifest.json').read_bytes()).hexdigest()!=digest:
                raise RuntimeError('Audio manifest changed during preparation; nothing installed')
        replacements=collections.defaultdict(list)
        for job,row,dest in results:
            replacements[(job['bank'],job['part'])].append(row)
        for (bank,part),rows in replacements.items():
            if bank=='studio-v1' and any('_rms' in row for row in rows):
                middle=min({r['velocity']for r in rows},key=lambda v:abs(v-75))
                reference=statistics.median(r['_rms']for r in rows if r['velocity']==middle)
                gain=min(32,.1/max(.00001,reference))
                for row in rows:
                    row.pop('_rms',None);row['gain']=gain;row['calibrated']=True
            rows.sort(key=lambda r:(r['root'],r['velocity'],r.get('rr',0)))
            banks[bank]['instruments'][part]=rows
        # Every file is complete before its manifest can reference it.
        for job,row,dest in results:
            if dest is not None:
                shutil.copy2(dest,root/'public/audio'/job['bank']/row['file'])
        reports={}
        for (bank,part),rows in replacements.items():
            reports[part]={'regions':len(rows),'layers':len({r['velocity'] for r in rows}),
                           'pitches':len({r['root'] for r in rows}),
                           'takes':max(collections.Counter((r['root'],r['velocity'])for r in rows).values())}
        for bank,manifest in banks.items():
            manifest['dynamicExpansion']={'version':1,'parts':{p:v for p,v in reports.items() if (bank,p) in replacements}}
            path=root/'public/audio'/bank/'manifest.json';temporary=path.with_suffix('.json.partial')
            temporary.write_text(json.dumps(manifest,indent=2)+'\n');os.replace(temporary,path)
        print(json.dumps(reports,indent=2),flush=True)
        return reports


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root',type=Path,default=Path(__file__).resolve().parent.parent)
    parser.add_argument('--cache',type=Path)
    parser.add_argument('--source-cache',type=Path,action='append',default=[])
    parser.add_argument('--only',choices=['drums','bass','piano'],action='append')
    parser.add_argument('--offline',action='store_true')
    parser.add_argument('--retain-sources',action='store_true',help='Keep downloaded originals; default converts and releases each original')
    parser.add_argument('--skip-virtuosity',action='store_true',help='Expand only Big Rusty in the drums stage')
    args=parser.parse_args();recipe=json.loads((Path(__file__).parent/'dynamic-sample-plan.json').read_text())
    try:
        expand(args.root,recipe,args.cache or args.root.parent/'recording-source-cache',args.offline,
               args.only or ['drums','bass','piano'],args.skip_virtuosity,args.source_cache,args.retain_sources)
    except Exception as error:
        raise SystemExit('Recording expansion stopped; existing manifests remain playable. '+str(error))


if __name__=='__main__':
    main()
