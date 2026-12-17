"""Run against a local demo process. Uses a fresh cookie jar and fictional inputs."""
import json,io,urllib.request,http.cookiejar,os,zipfile
from PIL import Image
import fitz,docx
base=os.getenv('TEST_URL','http://127.0.0.1:3000')+'/api/'
def session():
    return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
client=session()
def call(url,d=None,mime='application/json',method=None):
    payload=d if isinstance(d,bytes) else None if d is None else json.dumps(d).encode()
    with client.open(urllib.request.Request(base+url,payload,{'Content-Type':mime,'X-ClearBrief':'1'},method=method)) as response:
        return json.load(response) if 'json' in response.headers['Content-Type'] else response.read()
home=call('home')
assert not home['live']
d=call('doc/'+home['docs'][0]['id'])
try:session().open(base+'doc/'+d['id'])
except urllib.error.HTTPError:pass
else:raise AssertionError('Private record leaked')
def generate(values):
    d['values']=values
    d['result']=call('task',dict(task='generate',d=d,prompt='',index=-1))
    return d['result']['blocks']
assert generate({'Observations':'OK'})[0]['text']=='OK'
assert generate({'Observations':'Approved. Not approved.'})[0]['kind']=='Warning'
d['t']['name']='Cost Savings Proposal'
blocks=generate({'Current annual cost':'14000','Future annual cost':'12000','One-time investment':'500'})
assert '$2000.00' in str(blocks) and '3.0 months' in str(blocks)
assert 'payback' not in str(generate({'One-time investment':'3500'}))
for i in range(2):
    b=io.BytesIO()
    Image.new('RGB',(500,200+i*200),('navy','turquoise')[i]).save(b,format='PNG')
    asset=call('file',b.getvalue(),'image/png')
    d['assets'].append(dict(**asset,name='example.png',caption='Sample '+str(i),image=True))
d['prefs']={'Page size':'A4'}
generate({'Observations':'Pilot records show a steady reading. '*800+'LASTLINE','Comparison':[['Label','Target','Actual']]+[[str(i),'12 °Bx','13 °Bx'] for i in range(210)]+[['TAIL','18','20']]})
call('save',d)
pdf=fitz.open(stream=call('export/pdf',d),filetype='pdf')
text=''.join(p.get_text() for p in pdf)
assert len(pdf)>8 and all(t in text for t in ['LASTLINE','TAIL','Sample 0','Sample 1'])
assert sum(len(p.get_images()) for p in pdf)==2
for pg in pdf:
    assert 'Page '+str(pg.number+1) in pg.get_text()
    for x,y,x2,y2,*_ in pg.get_text('blocks'):
        assert 0<x<x2<pg.rect.width and 0<y<y2<pg.rect.height
doc=docx.Document(io.BytesIO(call('export/docx',d)))
assert len(doc.tables[0].rows)==212 and len(doc.inline_shapes)==2
assert any('LASTLINE' in p.text for p in doc.paragraphs)
print(len(pdf),'pages and editable Word verified')
call('doc/'+d['id'],method='DELETE')
assert len(call('home')['docs'])==2
