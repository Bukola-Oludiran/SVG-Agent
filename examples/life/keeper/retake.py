"""Copy an existing OpenToonz project. Patch only the drawings that differ.
Never write to the source. Keep every Xsheet, exposure, mix and unrelated
file. Stop if a requested drawing already contains an artist's edit.
Inputs are two finished movie.py folders, a project or the default
base/OpenToonz, a new destination and the path of the acting module.
"""
import argparse, json, os, shutil, sys, tempfile
from pathlib import Path
from xml.etree import ElementTree as ET
import subprocess as sp
from movie import sha
from xsheet import LEVELS, SCENES, write_json

def read(path):
    if path.is_symlink() or not path.is_file():
        raise ValueError('Missing local record '+str(path))
    return json.loads(path.read_text())

def inventory(root):
    files={}
    for folder,subdirs,names in os.walk(root):
        for entry in subdirs+names:
            file=Path(folder)/entry
            if file.is_symlink():
                raise ValueError('No links in a standalone project '+str(file))
            if entry in names:
                if not file.is_file():
                    raise ValueError('Expected a regular file '+str(file))
                files[str(file.relative_to(root))]=sha(file)
    return files

def clone(source,destination):
    # Use copy-on-write where available. Never share a writable inode.
    if sys.platform=='darwin':
        sp.run(['cp','-cR',source,destination],check=True)
    else:
        shutil.copytree(source,destination,symlinks=True)

def plan(base,revision,before):
    parent=read(revision/'Parent.json')
    if sha(base/'Picture.mp4')!=parent['parent']:
        raise ValueError('Different parent picture')
    edits=parent['revision']
    if edits['source']!=read(base/'Take.json') or edits['chosen']!=read(revision/'Take.json'):
        raise ValueError('Take does not match the plan')
    sections={t:s['level'] for s in edits['spans'] for t in range(s['first'],s['last']+1)}
    if set(sections)!=set(range(1,1081)):
        raise ValueError('Incorrect sheet clock')
    change={}
    untouched_edits=[]
    counts={l:0 for l in LEVELS}
    for t,scope in sorted(sections.items()):
        n=f'{t:04}'
        a=read(base/'Records'/(n+'.json'))
        b=read(revision/'Records'/(n+'.json')) if scope!='none' else None
        if a['row']!=t or set(a['made'])!=set(LEVELS):
            raise ValueError('Expected all eleven original levels at '+n)
        if b:
            if b['row']!=t or b['pixel']!=a['pixel'] or b['width']!=a['width']:
                raise ValueError('Wrong drawing format at '+n)
            diff={l for l in LEVELS if a['layerHash'][l]!=b['layerHash'][l]}
            if diff!=set(b['made']) or scope!='all' and not diff.issubset({scope}):
                raise ValueError('Out of scope change at '+n)
        for name in LEVELS:
            rel='inputs/'+name+'.'+n+'.png'
            old=a['made'][name]
            item=b['made'].get(name,old) if b else old
            if rel not in before:raise ValueError('Missing existing drawing '+rel)
            if old==item:
                if old!=before[rel]:untouched_edits.append(rel)
                continue
            if old!=before[rel]:
                raise ValueError('Conflicting artist edit at '+rel+'. Reconcile the drawing first.')
            file=revision/'OpenToonz'/rel
            if file.is_symlink() or not file.is_file() or sha(file)!=item:
                raise ValueError('Different incoming drawing at '+rel)
            change[rel]=item
            counts[name]+=1
    return change,counts,untouched_edits,edits

def exposures(path):
    tree=ET.parse(path).getroot()
    rows={}
    refs={l.get('id'):l.text.strip() for l in tree.findall('levelSet/levels/level')}
    for column in tree.findall('xsheet/columns/levelColumn'):
        seq=[]
        for cell in column.findall('cells/cell'):
            start,n=map(int,cell.text.split())
            level=cell.find('level')
            name=refs[level.get('id')]
            drawing,step=map(int,level.tail.split())
            if start!=len(seq) or n<1 or n>1080:raise ValueError('Unsupported exposure range')
            seq.extend((name,drawing+step*i) for i in range(n))
        if not seq or len(seq)!=1080 or len(set(it[0] for it in seq))!=1:
            raise ValueError('Expected one 1080-row level per column')
        rows[seq[0][0]]=[d for _,d in seq]
    return tree,rows

def check(root,acting):
    result={}
    for key,title in SCENES.items():
        sheet=read(root/'extras'/(key+'.json'))
        tree,actual=exposures(root/'scenes'/(title+'.tnz'))
        if tuple(actual)!=LEVELS:raise ValueError('Unexpected column order')
        sheet['columns']=actual
        acting.validate_sources(sheet,root)
        result[key]=acting.audit(tree,sheet)
    return result

def patch(base,revision,source,destination,agent):
    sys.path.insert(0,str(agent))
    import acting
    if destination.exists() or destination.is_symlink():
        raise FileExistsError('Choose a new project directory')
    if destination.name!=source.name or not (source/(source.name+'_otprj.xml')).is_file():
        raise ValueError('Use the same project name in a different parent directory')
    if source in destination.parents or destination in source.parents:
        raise ValueError('Keep projects separate')
    if (source/'extras'/'Retake.json').exists():
        raise ValueError('Use the original as the base')
    scenes=check(source,acting)
    before=inventory(source)
    change,counts,other,edits=plan(base,revision,before)
    destination.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destination.parent,prefix='.proof-') as tmp:
        copy=Path(tmp)/destination.name
        clone(source,copy)
        if inventory(copy)!=before or any(os.path.samefile(copy/name,source/name) for name in before):
            raise RuntimeError('Project is not an independent, exact copy')
        for name in change:
            with tempfile.NamedTemporaryFile(dir=copy/'inputs',delete=False) as dst:
                with (revision/'OpenToonz'/name).open('rb') as src:shutil.copyfileobj(src,dst)
                os.fchmod(dst.fileno(),(copy/name).stat().st_mode&0o777)
            os.replace(dst.name,copy/name)
        if inventory(copy)!={**before,**change} or inventory(source)!=before:
            raise ValueError('Concurrent edit detected. Start with the latest saved project.')
        if check(copy,acting)!=scenes:raise ValueError('Exposure mismatch')
        report=dict(selection=edits,drawingsChanged=len(change),drawingsKept=len(LEVELS)*1080-len(change),
            perLevel=counts,existingEditsKept=other,originalUnchanged=True,independentFiles=True,
            unchangedScenes={name:h for name,h in before.items() if name.endswith('.tnz')},
            sameSound=before['inputs/Keeper.wav'],readback=scenes,files=change)
        write_json(copy/'extras'/'Retake.json',report)
        if destination.exists() or destination.is_symlink():raise FileExistsError(destination)
        copy.rename(destination)
    print(len(change),'revised drawings',counts,'| Sound and all scenes unchanged')
    return report

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('base','revision','destination','agent'):p.add_argument(k,type=Path)
    p.add_argument('--project',type=Path)
    args=p.parse_args()
    project=args.project or args.base/'OpenToonz'
    if not args.project and not project.exists() and args.base.name=='Performance':
        project=args.base.parent/'OpenToonz'
    if project.is_symlink() or args.destination.is_symlink():p.error('Use local folders')
    patch(args.base.resolve(),args.revision.resolve(),project.resolve(),args.destination.resolve(),args.agent.resolve())
