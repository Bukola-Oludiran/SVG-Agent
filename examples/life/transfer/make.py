"""Use prepare.py with a second, independent pose list. Keep the locked
files and the original partitions intact. No change to the solver."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json,sys
here=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(here))
import prepare
if __name__=='__main__':
    src,target=map(Path,sys.argv[1:3])
    policy=json.loads((here/'transfer.json').read_text())
    for part in json.loads((here/'split.json').read_text())['splits'].values():
        assert not set(part['poses'])&set(policy['poses'])
        assert not set(c[0] for c in part['cameras'])&set(c[0] for c in policy['cameras'])
    assert json.loads((here/'sources-extra.json').read_text())==json.loads((src/'extra.json').read_text())
    with TemporaryDirectory() as name:
        prepare.here=Path(name)
        (prepare.here/'split.json').write_text(json.dumps({'splits':{'transfer':policy}}))
        prepare.prepare(src,target,'transfer')
