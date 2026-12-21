"""An independent contrast check on rasterized SVGs, with no feedback to SkillOpt."""
from pathlib import Path
from statistics import mean, median
from zipfile import ZipFile
import io, json, sys, xml.etree.ElementTree as ET
import cv2
import numpy as np
from pepper import digest, plane, shadows
from holiday import EXPECTED

def references(archive):
    if not __debug__ or digest(archive) != EXPECTED:
        raise ValueError('Use the original episode 5 art pack.')
    result = []
    with ZipFile(archive) as book:
        for n, layer in [(1, 'paint'), (3, 'col-paint')]:
            with ZipFile(io.BytesIO(book.read(f'E05P{n:02d}.kra'))) as art:
                root = ET.fromstring(art.read('maindoc.xml'))
                tables = {x.get('name'):x.attrib for x in root.iter() if x.get('nodetype')=='paintlayer'}
                ink = plane(art,tables['ink'])[:,:,3].copy()
                surface = plane(art,tables[layer])
                data = shadows(ink, surface)
                if not data:
                    raise ValueError(f'No qualifying edge on page {n}.')
                result.append(dict(page=n, layer=layer, **data))
    return result

def get(path):
    return json.loads(path.read_text())

def analyse(folder, ref, target):
    printed = get(folder/'readings.json')
    if len(printed['notes']) != 12 or printed['sizes'] != [1240,2200]:
        raise ValueError('Missing samples')
    summary = []
    observations = []
    for width in printed['sizes']:
        for index,item in enumerate(printed['notes']):
            def load(name):
                img = cv2.imread(str(folder/f'{index}-{width}-{name}.png'),cv2.IMREAD_UNCHANGED)
                if img is None or img.shape != (3503,2481,4):
                    raise ValueError(f'Expected a four-channel raster for {name}')
                return img
            # Alpha is the mask from a separate silhouette render. Colour
            # samples come from the original printed shadow paths. The mask
            # only excludes the page. No sample is recoloured or reweighted.
            ink = load('ink')[:,:,3].copy()
            mask = load('inside')[:,:,3].copy()
            if not (0 < np.mean(mask) < 170 and 0 < np.mean(ink) < np.mean(mask)):
                raise ValueError('Expected isolated ink and a character silhouette.')
            values = {}
            for name in printed['choices']:
                surface = load(name)
                measurements = shadows(ink, np.dstack((surface[:,:,:3],mask)))
                if measurements is not None:
                    measurements['error'] = mean(abs(a-b) for a,b in zip(measurements['q'],target,strict=True))
                values[name] = measurements
            valid = all(s and s['count'] >= 12 for s in values.values())
            observations.append(dict(width=width, id=item['id'],family=item['family'], scores=values, paired=valid))
            print(width,item['id'],[s['count'] if s else 0 for s in values.values()],valid,flush=True)
        keep = [s['scores'] for s in observations if s['width']==width and s['paired']]
        result = {'size':width,'pairs':len(keep),'unpaired':len(printed['notes'])-len(keep)}
        if keep:
            for name in printed['choices']:
                errors = [r[name]['error'] for r in keep]
                result[name]=dict(mean=mean(errors),median=median(errors),
                    improved=sum(q < r['single']['error'] for q,r in zip(errors,keep,strict=True)),
                    meanQuantiles=[mean(row[name]['q'][i] for row in keep) for i in range(5)])
        summary.append(result)
    return dict(metadata=printed, reference=ref, target=target, summary=summary,observations=observations)

def compare_cast(settings):
    """Exploratory pairs only. Keep the original three-way comparison intact."""
    rows = []
    for width in settings['metadata']['sizes']:
        candidates = [r for r in settings['observations'] if r['width']==width]
        eligible = [r for r in candidates if all(
            r['scores'][key] and r['scores'][key]['count'] >= 12 for key in ('trained','deep'))]
        row = dict(width=width,pairs=len(eligible),
                   excluded=[r['id'] for r in candidates if r not in eligible])
        if eligible:
            err = lambda k: [r['scores'][k]['error'] for r in eligible]
            a,b = err('trained'),err('deep')
            row.update(selected=mean(a),darker=mean(b),improved=sum(i>j for i,j in zip(a,b,strict=True)),
                       equal=sum(i==j for i,j in zip(a,b,strict=True)))
        rows.append(row)
    return rows

def run(archive,folder,out):
    ref = references(archive)
    target = [mean(s['q'][i] for s in ref) for i in range(5)]
    # This measures a different quantity from the area-based grade in shadow.mts.
    # Never substitute these measurements for the original trial.
    result = analyse(Path(folder),ref,target)
    result['scope'] = ('Post-selection check. Use episode 5 pages 1 and 3 with equal page weight. '
        'Exclude the flat selection on page 2. Compare contrast over visible transitions away from ink. '
        'Use five quantiles and the mean absolute difference for each view. Require at least 12 samples '
        'in all three alternatives. Deep is a manual contrast study, outside the training results.')
    result['castComparison'] = compare_cast(result)
    result['castComparisonNote'] = ('Exploratory paired comparison added after checking sample counts. '
       'Keep the minimum of 12 qualifying transitions for each of the two settings. '
       'Both viewport sizes show the same subjects. These are not 24 independent samples.')
    path = Path(out)
    with path.open('x') as stream:
        stream.write(json.dumps(result,indent=2,allow_nan=False)+'\n')
    print('Reference',ref,'Summary',result['summary'])

if __name__=='__main__':
    run(*sys.argv[1:])
