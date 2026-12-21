"""Collect the frozen rules and test results beside the original SVG sheets.
Run after replay.sh and verify-motion.mts. No network dependencies.
"""
import json
from html import escape
from pathlib import Path
from hashlib import sha256
from sys import argv

if len(argv)!=4:raise SystemExit('Usage: evidence.py <run directory> <motion.json> <output book>')
src=Path(__file__).resolve().parent
root=Path(argv[1])
out=Path(argv[3])/'Evidence'
out.mkdir(exist_ok=True,parents=True)
def read(p):return json.loads(p.read_text())
def archive(p,loc):
    data=p.read_bytes()
    if b'/Users/' in data or b'/private/var/' in data:raise RuntimeError('Local path in '+str(p))
    dest=out/loc
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_bytes(data)
archive(Path(argv[2]),'Motion.json')
archive(src/'Sources.md','Sources.md')
m=read(Path(argv[2]))
steps=0
data={}
for k in ['shoulder','jaw','sweep','turns','heads','ears','profiles','depth','action','ink','cues']:
    path=root/k
    fr=read(path/'freeze.json')
    for name,digest in fr['files'].items():
        p=path/name
        assert p.resolve().is_relative_to(path.resolve())
        if sha256(p.read_bytes()).hexdigest()!=digest:raise ValueError(k+' mismatch in '+name)
    r=read(path/'results.json')
    assert r['policy']==fr['policy']
    n=len(fr.get('trainingSteps',fr.get('trials')))
    steps+=n
    data[k]=r
    print(k,n,'proposals',r['test'].get('n',r['test'].get('count')),'test cases')
    for f in ('freeze.json','results.json','run/best_skill.md'):
        archive(path/f,Path(k)/f)
archive(root/'profiles/assembled.json','profiles/assembled.json')
b=m['blade']
j=m['joins']
v=m['motion']
sec=m['transverse']
sweep=m['sweep']
assert b['seated']==b['tested'] and j['contacts']==2*j['junctions']
assert min(sec['minRibs'],sec['minSkin'])>0

def fact(n,what):
    return f'<div><b>{n}</b>{what}</div>'
def result(k,label,unit,note,old,new,goal=-1,extra=''):
    a=data[k]
    test=a['test']
    yes=(new-old)*goal>0
    if k=='profiles':yes=False
    style='rise' if yes else 'check'
    tag='Lower is better' if goal<0 else 'Higher is better'
    n=' / '.join(str(a[t].get('n',a[t].get('count'))) for t in ('train','validation','test'))
    values=(str(old),str(new)) if isinstance(old,int) else (f'{old*100:.2f}',f'{new*100:.2f}')
    return f"""<article><div><h3>{label}</h3><p class="label">{escape(unit)} · {tag}</p></div>
    <div class="num {style}">{values[0]} <span>→</span> {values[1]}</div>
    <p>{note}</p><div class="links"><small>Train / validation / test &nbsp; {n}</small>
    <a href="{k}/results.json">Measurements</a><a href="{k}/freeze.json">Frozen rule</a>
    <a href="{k}/run/best_skill.md">Trial text</a>{extra}</div></article>"""

def measure(k,name,unit,explain):
    t=data[k]['test']['mean']
    return result(k,name,unit,explain,t['seed'],t['selected'])
def score(k,name,explain):
    t=data[k]['test']
    return result(k,name,'Weighted score out of 100',explain,t['first']['soft'],t['selected']['soft'],1)
top=data['shoulder']
train=top['train']['mean']
val=top['validation']['mean']
test=top['test']
def pc(v):return f'{v*100:.2f}'
def compared(r):return pc(r['seed'])+' to '+pc(r['selected'])
ear=data['ears']['test']
head=data['heads']['test']
profile=read(root/'profiles/assembled.json')['errors']
extra=data['turns']['extra']
cue=data['cues']['test']
old=data['cues']['foundations']
parts=[
  f"""<nav><a href="../Start Here.html">← Action and Ink</a><a href="Sources.md">Sources and credits</a></nav>
  <header><div class="label">SVG Agent &nbsp; / &nbsp; Drawing evidence</div><h1>What changed?</h1>
  <p>Compare the drawings first. These checks answer narrow questions about construction, shape and legibility. They cannot measure overall drawing quality.</p></header>
  <section><h2>How the arm joins the torso</h2>
  <p>The collarbone turns about the sternum. The blade slides around the modeled rib cage. Two ridges form the front and back of the armpit. The space between them remains hollow. In <a href="../Figure Studio.html">Figure Studio</a>, turn the figure and switch between <strong>Armpit</strong>, <strong>Ribs</strong> and <strong>Ink</strong>.</p>
  <a href="../Studies/11D Where the arm meets the torso.svg"><img src="../Studies/11D Where the arm meets the torso.png" alt="Four pairs of raised-arm drawings at fixed camera angles"></a>
  <div class="facts">
   {fact(str(b['free'])+' → '+str(b['seated']),'Blade landmarks inside the trunk out of '+str(b['tested']))}
   {fact(j['contacts'],'Ends of the connecting surfaces inside the torso or upper arm')}
   {fact(f"{sec['cuts']:,}",'Sections with the lower tip between ribs and skin')}
   {fact(f"{v['raises']:,}",'Arm lifts checked, including '+str(v['targets'])+' matched wrist targets')}
  </div>
  <p>The blade comparison holds the collarbone fixed. It tests the root of the scapular spine, upper inner corner and lower tip in each of {j['junctions']} shoulder positions. The same three points move with a rigid blade. The old free blade put {b['freeByLandmark']['spine']}, {b['freeByLandmark']['inner']} and {b['freeByLandmark']['blade']} points inside the torso, respectively. The new placement put all three inside in each case.</p>
  <p>A second sweep sampled {sweep['poses']:,} positions. It used three body templates, seven directions and four shrug levels. The lift ran from 0° to 180° in 2° steps. All three blade landmarks stayed within the continuous approximation of the back. The largest step of the tested landmarks was {sweep['maxStep']:.4f} head units. This sweep uses the modeled surface. The separate {b['tested']} point test above checks the actual triangles.</p>
  <p>These are geometric checks on the engine. They do not compare a figure to a medical scan. The section check samples the lower tip. It does not test every point on the blade. The twelve earlier drawings use older shoulder construction and differ in more than blade placement. <a href="Motion.json">Inspect the measurements</a>.</p></section>
  <section><h2>What SkillOpt changed</h2>
  <p>The local ReflACT trainer tested {steps} proposed rule edits across {len(data)} runs. It compared instructions with fixed candidate settings. Each run froze its selected rule before the test step. The work changed drawing instructions and engine controls. Model weights stayed fixed.</p>
  <p>Measurements come from the supplied books, David Revoy’s <em>Pepper &amp; Carrot</em>, original poses and labeled requests. Oru provides a drawing to test. The artist’s references supply the shape targets. Each run reserves its own examples. Some pages appeared in other exercises. The counts exclude repeated renderings of the same example.</p>""",
  measure('shoulder','Neck to shoulder','Error as % of shoulder run',
    f"Mark the horizontal distance from the neck to the shoulder at seven heights. The selected curve reduced error on {test['n']-len(test['losses'])} of {test['n']} reserved contours. It missed both rough H107 contours and H113. Training error rose from {compared(train)}. Validation error fell from {compared(val)}. This measures the slope of the shoulder. It does not score overhead poses."),
  measure('jaw','Corner of the jaw','Error as % of ear-to-chin distance',
    'Five of six reserved jaw angles improved. The skull and jaw remain separate forms. The corner stays below the hinge and the ear canal stays fixed. The H86 skull missed.'),
  measure('sweep','Lower jaw contour','Error as % of ear-to-chin distance',
    'The proposed change improved validation but lost on five of eight test contours. The engine keeps the earlier curve.'),
  measure('turns','Mouth in a turn','Error as % of eye separation',
    f"Compare mouth center, width and opening. The selected rule improved 11 of 17 cases. Nine more drawings from episode 13 changed from {compared(extra['mean'])}. Credit goes to David Revoy for the reference artwork."),
  result('heads','First mouth mark','Error as % of outer eye span',
    f"The simple one-third guide did better than the fitted side correction. The equilateral triangle scored {pc(head['triangle']['mean'])}. Keep the one-third guide for the first mark, then wrap the mouth around the teeth.",head['third']['mean'],head['selected']['mean']),
  measure('ears','Ear landmarks','Error as % of ear height',
    'Six landmarks per side view. Five cases improved. The three misses all come from H73. The fitted ear is an option.'),
  result('profiles','Whole side profile','Error as % of head height',
    f"The isolated target reached {pc(profile['nominal'])}. After joining the volumes, the error rose to {pc(profile['actual'])}. The figures above compare actual profiles. The present head preserves the skull arc, eye globe, ear seat and the approved jaw construction. This test remains a weakness.",profile['original'],profile['actual'],-1,'<a href="profiles/assembled.json">Joined profile</a>'),
  score('action','Action pilot','The fitted rule lost to the fixed action rule on the held-out set. This prompted a separate experiment with new poses and stronger depth checks.'),
  score('depth','Action and depth','This test weighs action, visibility and shape on synthetic poses. Against the fixed rule the selected one won 43, tied 90 and lost 11. Compare poses before selecting the final camera.'),
  score('ink','Ink at two sizes','Compare the first ink recipe with the selected recipe. The selected rule won 18 of 20 comparisons. The outline-only score was '+pc(data['ink']['test']['original']['soft'])+'. Line coverage and readability after reduction contribute to this score.'),
  result('cues','Drawing method search','Matches in top three out of '+str(cue['n']),
    f"The first result matched {cue['top1'][1]} labels, up from {cue['top1'][0]}. On the earlier books alone, first-place matches fell from {old['top1'][0]} to {old['top1'][1]}. Use the method ID when exact retrieval matters.",*cue['top3'],1),
  """</section><footer><a href="../Start Here.html">Back to the sketchbook</a> · <a href="Sources.md">Sources, editions and credits</a></footer>"""
]
css="""
*{box-sizing:border-box}
body{background:#f6f4ec;color:#211d2a;font:17px/1.55 "Helvetica Neue",Arial,sans-serif;margin:0 auto;width:min(92%,915px)}
h1,h2,h3{font:400 48px/1.08 Georgia,serif;letter-spacing:-.03em;margin:12px 0}
h2{font-size:36px}h3{font-size:26px;margin:0 0 9px}
nav,.links{display:flex;align-items:center;gap:14px;flex-wrap:wrap;font-size:14px}
nav{justify-content:space-between;padding:20px 0;border-bottom:1px solid #cecac0}
a{color:#096972;text-underline-offset:4px}
header{margin:46px 0 30px;max-width:70ch}
.label,small{font:600 12px/1.5 Menlo,Consolas,monospace;letter-spacing:.035em;color:#ac4124;text-transform:uppercase}
section{padding:28px 0;border-top:1px solid #cecac0}
img{width:100%;height:auto;display:block;margin:30px 0 24px;background:white}
.facts{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;font-size:15px}
.facts>div{padding:11px 13px;border-top:2px solid #096972}
.facts b{display:block;color:#096972;font:30px Georgia;margin-bottom:6px}
article{display:grid;grid-template-columns:1fr auto;align-items:center;gap:14px 25px;padding:22px 25px;margin:20px 0;background:#fffef9;border:1px solid #d7d2c6;break-inside:avoid}
article>p,.links{grid-column:1/-1;margin:0}
article .label,small{color:#535763;margin:0}
small{margin-right:auto;font-size:11px}
.num{font:400 27px Georgia;white-space:nowrap}
.num span{font-size:21px}
.rise{color:#096972}.check{color:#a13d23}
footer{padding-bottom:47px}
@media(max-width:760px){body{font-size:16px}article{grid-template-columns:1fr;padding:19px 16px}.facts{grid-template-columns:1fr 1fr}.facts b{font-size:24px}.facts>div{padding:9px 4px}small{width:100%}h1{font-size:39px}nav,.links{font-size:13px;gap:11px}h2{font-size:32px}}
"""
doc=f"""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>What changed? · Action and Ink</title><style>{css}</style>
<body>{''.join(parts)}</body></html>"""
(out/'Results.html').write_text(doc)
print('Recorded',len(data),'runs,',steps,'proposals')
