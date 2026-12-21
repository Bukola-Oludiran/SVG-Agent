"""Independent reference measurements for the line exercise.
Run after SkillOpt has selected the rule. Only the three pages with
separate character and ink layers qualify. Page 2 has a flat selection
layer. Use its edges, never its paint as a reference for shadows.
"""
from pathlib import Path
import io,sys,json
from zipfile import ZipFile
from xml.etree import ElementTree as ET
from pepper import digest,measure,plane

EXPECTED='d7b3a0abe43170e62d73f003357110ba9da02b642cb69205abdad0282b7cbb66'
def transfer(archive,folder):
    if not __debug__ or digest(archive)!=EXPECTED:
        raise ValueError('Supply the original episode 5 art pack from Pepper & Carrot.')
    dst=Path(folder)
    dst.mkdir(parents=True,exist_ok=True)
    with ZipFile(archive) as book:
        for n,layer in enumerate(('paint','col-sel','col-paint'),1):
            with ZipFile(io.BytesIO(book.read(f'E05P{n:02d}.kra'))) as a:
                root=ET.fromstring(a.read('maindoc.xml'))
                assert (root[0].get('width'),root[0].get('height'))==('2481','3503')
                names={elem.get('name'):elem.attrib for elem in root.iter() if elem.get('nodetype')=='paintlayer'}
                stroke=names['ink']
                alpha=int(stroke['opacity'])/255
                ink=plane(a,stroke)[:,:,3].copy()
                paint=plane(a,names[layer])
                measurements=measure(ink,alpha,paint)
                for key in ('outside','turn','fine'):
                    if not measurements[key] or measurements[key]['count']<250:
                        raise ValueError(f'Too few points in {key}. Review the layer before proceeding.')
                result=dict(episode=5,page=n,source=EXPECTED,layer=layer,opacity=alpha,lines=measurements)
                with (dst/f'winter-{n:02d}.json').open('x') as f:
                    f.write(json.dumps(result,indent=2,allow_nan=False)+'\n')
                print(n,layer,[(k,v['count']) for k,v in measurements.items() if v])
if __name__=='__main__':
    transfer(*sys.argv[1:])
