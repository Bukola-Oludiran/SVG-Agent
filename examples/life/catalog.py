"""Pack the 64 held-out inputs and their separate answer keys."""
from pathlib import Path
import sys,json
here=Path(__file__).resolve().parent
def read(file):return json.loads(file.read_text())
def write(file,data):file.write_text(json.dumps(data,separators=(',',':'),allow_nan=False)+'\n')
first=read(here/'split.json')['splits']['test']
second=read(here/'transfer.json')
assert first['bodies']==second['bodies']
names="""Guard / Mid-stride / Hand on hip / Signal / Explain / Open palms / Knees to chest / Perch / Disbelief / Tea break / Archer in motion / Archer at rest / Triangle / Toss / Volley / Wind-up / Backhand / Shift weight / Fold hands / Look back / Consider / Salute / Attention / At ease / Shy / Arms akimbo / Hold a line / Hip turn / Peace sign / Rest / Lean in / Raise a glass / Reach across / Tap a shoulder / Shield the eyes / Step aside / Carry / Departure / Lift the collar / Reach out / Skip / Reach high / Wave / Embarrassed / Pause / Tumble / Free fall / Straight reach / Beckon / Turn and point / Swing / Low bow / Push / Play / Overhead / Call / Archer’s leap / Feint / Aim / Balance / Lift / Boxing / Double push / Concentrate""".split(' / ')
order=first['poses']+second['poses']
assert len(order)==len(names)
actions={}
for i,(p,n) in enumerate(zip(order,names)):
    action={'name':n}
    if i in [0,1,10,11,12,13,14,15,16,21,45,46,47,48,50,52,56,57,58,59,60,61,62,63]:action.update(expression='focus')
    elif i in [4,8,26,30,35,54,55]:action.update(expression='listen')
    elif i in [3,7,17,28,32,37,39,40,42]:action.update(expression='happy')
    elif i in [2,9,18,23,25,27,31,34,38]:action.update(expression='wry')
    elif i in [5,6,20,24,43,51,53]:action.update(expression='pensive')
    if i in [4,5]:action.update(seat='stool')
    if i in [7,53]:action.update(seat='bench')
    if i==9:action.update(seat='chair',prop='cup')
    if i==1:action.update(scarf='sail',gaze=[.69,-.46])
    if i==20:action.update(gaze=[.53,-.46])
    if i==4:action.update(gaze=[-.563,-.12])
    if i==9:action.update(gaze=[-.62,.123])
    action.update(slot={1:2,2:4,3:2,4:4,5:1,7:2,9:4,10:2,11:2,12:3,15:4,17:2,18:4,20:2,30:2,34:2,36:3,40:2,45:2,46:2,52:2,54:3,56:1,61:2}.get(i,4))
    actions[p]=action
inputs={};truth={}
for d,group in zip(sys.argv[1:3],[first,second]):
    for actor in group['bodies']:
        for p in group['poses']:
            key=actor+'--'+p
            inputs[key]=read(Path(d)/'inputs'/(key+'.json'))
            truth[key]=read(Path(d)/'truth'/(key+'.json'))
assert len(inputs)==4*len(actions)
write(here/'measurements.json',truth)
write(here/'inputs.json',inputs)
(here/'actions.json').write_text(json.dumps(actions,ensure_ascii=False,indent=1)+'\n')
print(len(actions),'actions,',len(inputs),'pose files')
