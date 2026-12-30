"""Create a private MPFB extension tree for an optional source replay.

Only the six recorded CC0 BVH packs and the pinned MPFB archive are
accepted. No downloads, renders, .blend saves or editor preferences.
"""
import hashlib, json, os, subprocess, zipfile
from pathlib import Path
here=Path(__file__).resolve().parent

def read(p):return json.loads(p.read_text())
def verify(file,sha):
    if hashlib.sha256(file.read_bytes()).hexdigest()!=sha:
        raise ValueError('Source archive changed. '+str(file))

class Capture:
    def __init__(self,src,output,bpy):
        self.work=output
        self.inputs=output/'assets'
        self.raw=output/'surfaces'
        self.bpy=bpy.absolute()
        cfg=read(here/'sources-runtime.json')
        mpfb=cfg['mpfb']
        verify(src/'mpfb.zip',mpfb['sha256'])
        self.inputs.mkdir()
        for name,row in cfg['packs'].items():
            path=src/(name+'.zip')
            verify(path,row['sha256'])
            (self.inputs/path.name).symlink_to(path.resolve())
        home=output/'private'
        ext=home/'extensions/user_default/mpfb'
        prefix='mpfb2-'+mpfb['commit']+'/src/mpfb/'
        with zipfile.ZipFile(src/'mpfb.zip') as z:
            for item in z.infolist():
                if item.is_dir() or not item.filename.startswith(prefix):continue
                key=Path(item.filename[len(prefix):])
                if key.is_absolute() or '..' in key.parts:raise ValueError(item.filename)
                dest=ext/key
                dest.parent.mkdir(parents=True,exist_ok=True)
                with dest.open('xb') as f:f.write(z.read(item))
        if not (ext/'__init__.py').is_file():raise ValueError('No MPFB module')
        for folder in ['config','data','cache','mpl','scripts']:(home/folder).mkdir()
        self.env={**os.environ,'PYTHONDONTWRITEBYTECODE':'1','HOME':str(home),
            'XDG_CACHE_HOME':str(home/'cache'),'MPLCONFIGDIR':str(home/'mpl'),
            'OMP_NUM_THREADS':'4','OPENBLAS_NUM_THREADS':'1','BLENDER_USER_RESOURCES':str(home),
            'BLENDER_USER_CONFIG':str(home/'config'),'BLENDER_USER_SCRIPTS':str(home/'scripts'),
            'BLENDER_USER_EXTENSIONS':str(home/'extensions'),'BLENDER_USER_DATAFILES':str(home/'data')}
    def run(self,tool,target,*args):
        subprocess.run([str(self.bpy),'-u',str(here/tool),str(self.inputs),str(target),*map(str,args)],
            cwd=self.work,env=self.env,check=True)
    def partition(self,tags,run):
        specs=read(here/'split.json')['splits']
        roster={actor:specs[t]['poses'] for t in tags for actor in specs[t]['bodies']}
        plan=self.work/(tags[0]+'-plan.json')
        plan.write_text(json.dumps(roster))
        self.run('capture.py',self.raw,plan)
        if read(self.raw/'poses.json')!=read(here/'sources.json'):raise ValueError('First sources changed')
        run('prepare.py',self.raw,self.work/'motion',*tags)
        self.run('form/gather.py',self.work/'form',*tags)
        run('form/measure.py',self.work/'form',self.raw,*tags)
        if 'test' in tags:
            self.run('extra.py',self.work/'more','transfer')
            run('transfer/make.py',self.work/'more',self.work/'motion')
