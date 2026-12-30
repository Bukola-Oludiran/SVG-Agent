"""Assemble the eight HD levels without changing the vector masters.
Use two projects so each camera travels with its own artwork."""
import argparse, json, hashlib, csv, struct, sys
from pathlib import Path
from xml.etree import ElementTree as ET

LEVELS=['Sky','Spires','Bridge','Gate','Shadows','Rear','Front','Light']
ROWS=range(1,241)

def digest(path):
    if not path.is_file() or path.is_symlink():raise ValueError(path)
    return hashlib.sha256(path.read_bytes()).hexdigest()

def save(path,data):
    if path.exists():
        if path.is_symlink() or json.loads(path.read_bytes())!=data:raise FileExistsError(path)
        return
    with path.open('x',encoding='utf8') as f:
        json.dump(data,f,indent=2)
        f.write('\n')

def project(working,agent):
    sys.path.insert(0,str(agent))
    import acting
    reports={}
    worlds={}
    for angle in ['river','tower']:
        root=working/angle
        sheet_rows=[]
        if root.is_symlink() or (root/'inputs').is_symlink():raise ValueError('Choose a local project root')
        with (root/'inputs'/'Sky.0001.png').open('rb') as stream:w,h=struct.unpack('>II',stream.read(24)[-8:])
        if w*9!=h*16:raise ValueError('Use a 16 by 9 image')
        for t in ROWS:
            q=json.loads((root/'records'/f'{t:04}.json').read_bytes())
            if (q['t'],q['view'],q['quality'],q['pass'],q['pixel'])!=(t,angle,'detailed','color',w):
                raise ValueError('Check row '+str(t))
            if worlds.setdefault(t,q['world'])!=q['world']:raise ValueError('Different actions at '+str(t))
            for part in LEVELS:
                if digest(root/'inputs'/f'{part}.{t:04}.png')!=q['layers'][part]['png']:
                    raise ValueError('Changed drawing '+part+' '+str(t))
            a,b=q['cast']
            if {a['who'],b['who']}!={'ama','oru'}:raise ValueError('Cast')
            sheet_rows.append([t,a['who'],b['who'],q['state'],round(q['share'],8)])
        sheet=dict(version=1,width=w,height=h,fps=30,frames=len(ROWS),paper=[19,20,46,255],
                   columns={k:list(ROWS) for k in LEVELS},lessons=list(range(1,13)))
        name='The Return Trip - '+angle.capitalize()
        path=root/'scenes'/(name+'.tnz')
        acting.validate_sources(sheet,root)
        acting.audit(ET.fromstring(acting.scene_text(sheet)),sheet)
        if not path.exists():acting.create(sheet,path)
        audit=acting.audit(ET.parse(path).getroot(),sheet)
        reports[angle]=dict(name=name,sha256=digest(path),width=w,height=h,audit=audit)
        save(root/'extras'/'Xsheet.json',sheet)
        save(root/'extras'/'Audit.json',reports[angle])
        cast=root/'extras'/'Cast.csv'
        if not cast.exists():
            with cast.open('x',newline='') as stream:
                writer=csv.writer(stream)
                writer.writerow(['Frame','Rear','Front','State','Incoming load share'])
                writer.writerows(sheet_rows)
    return reports

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('folder',type=Path)
    p.add_argument('agent',type=Path)
    args=p.parse_args()
    print(json.dumps(project(args.folder.resolve(),args.agent.resolve()),indent=2))
