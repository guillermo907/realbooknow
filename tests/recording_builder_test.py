"""Exercise conversion and failed-download behavior using small WAV fixtures."""
from pathlib import Path
import contextlib, hashlib, importlib.util, io, json, math, shutil, struct
import tempfile, unittest, wave
from unittest import mock

spec=importlib.util.spec_from_file_location('builder',Path(__file__).resolve().parents[1]/'scripts/expand-recorded-dynamics.py')
builder=importlib.util.module_from_spec(spec);spec.loader.exec_module(builder)


class RecordingBuilderTest(unittest.TestCase):
    def setUp(self):
        self.directory=tempfile.TemporaryDirectory();self.root=Path(self.directory.name)
        self.cache=self.root/'cache';self.cache.mkdir();self.jobs=[]
        for bank in ['studio-v1','studio-v2']:
            directory=self.root/'public/audio'/bank;directory.mkdir(parents=True)
            (directory/'manifest.json').write_text(json.dumps({'version':2,'instruments':{},'sources':[]}))
        for i in range(3):
            path=self.root/('source'+str(i)+'.wav')
            with wave.open(str(path),'wb') as audio:
                audio.setnchannels(1);audio.setsampwidth(2);audio.setframerate(22050)
                audio.writeframes(b''.join(struct.pack('<h',round(1000*math.sin(n*(i+1)*.04)))for n in range(5000)))
            digest=builder.blob_sha(path.read_bytes());shutil.copy2(path,self.cache/(digest+'.wav'))
            self.jobs.append({'bank':'studio-v2','part':'testSnare','group':'drums','repository':'test/recordings','revision':'a'*40,
                              'path':path.name,'sourceSha1':digest,'seconds':.2,
                              'region':{'root':0,'velocity':[20,60,100][i],'rr':0,'gain':1,'unpitched':True}})
        self.recipe={'jobs':self.jobs}

    def tearDown(self):
        self.directory.cleanup()

    def run_builder(self):
        with contextlib.redirect_stdout(io.StringIO()):
            return builder.expand(self.root,self.recipe,self.cache,offline=True,groups=['drums'],skip_virtuosity=True)

    def test_real_conversion_and_repeat_are_verified(self):
        result=self.run_builder();self.assertEqual(result['testSnare']['layers'],3)
        path=self.root/'public/audio/studio-v2/manifest.json';before=path.read_bytes()
        manifest=json.loads(before)
        for row in manifest['instruments']['testSnare']:
            data=(path.parent/row['file']).read_bytes()
            self.assertEqual(hashlib.sha256(data).hexdigest(),row['sha256'])
            self.assertEqual(len(data),row['bytes'])
        self.run_builder();self.assertEqual(before,path.read_bytes())

    def test_missing_original_does_not_publish_incomplete_bank(self):
        paths=[self.root/'public/audio'/bank/'manifest.json'for bank in ['studio-v1','studio-v2']]
        before=[p.read_bytes()for p in paths]
        (self.cache/(self.jobs[-1]['sourceSha1']+'.wav')).unlink()
        with self.assertRaisesRegex(RuntimeError,'not cached'):
            self.run_builder()
        self.assertEqual(before,[p.read_bytes()for p in paths])
        self.assertEqual(list(paths[1].parent.glob('*.m4a')),[])

    def test_corrupted_original_is_rejected(self):
        (self.cache/(self.jobs[0]['sourceSha1']+'.wav')).write_bytes(b'invalid')
        with self.assertRaisesRegex(RuntimeError,'hash mismatch'):
            self.run_builder()

    def test_downloads_convert_without_retaining_originals_on_small_disk(self):
        sources={job['path']:(self.cache/(job['sourceSha1']+'.wav')).read_bytes() for job in self.jobs}
        for path in self.cache.iterdir():path.unlink()
        # A large original-source inventory used to fail the preflight even
        # though only four originals and the small encoded bank are needed.
        for job in self.jobs:job['sourceBytes']=20*1024*1024
        usage=shutil.disk_usage(self.root)._replace(free=150*1024*1024)
        with mock.patch.object(builder.shutil,'disk_usage',return_value=usage), \
             mock.patch.object(builder,'fetch',side_effect=lambda url:sources[url.rsplit('/',1)[-1]]), \
             contextlib.redirect_stdout(io.StringIO()):
            result=builder.expand(self.root,self.recipe,self.cache,groups=['drums'],skip_virtuosity=True)
        self.assertEqual(result['testSnare']['layers'],3)
        self.assertEqual(list(self.cache.iterdir()),[])
        self.assertEqual(list((self.root/'public/audio').glob('.recording-expansion-*')),[])

    def test_failed_download_keeps_existing_bank_and_releases_temporary_sources(self):
        paths=[self.root/'public/audio'/bank/'manifest.json'for bank in ['studio-v1','studio-v2']]
        before=[p.read_bytes()for p in paths]
        for path in self.cache.iterdir():path.unlink()
        with mock.patch.object(builder,'fetch',side_effect=OSError('network unavailable')), \
             contextlib.redirect_stdout(io.StringIO()),self.assertRaisesRegex(OSError,'network unavailable'):
            builder.expand(self.root,self.recipe,self.cache,groups=['drums'],skip_virtuosity=True)
        self.assertEqual(before,[p.read_bytes()for p in paths])
        self.assertEqual(list(self.cache.iterdir()),[])
        self.assertEqual(list(paths[1].parent.glob('*.m4a')),[])


if __name__=='__main__':
    unittest.main()
