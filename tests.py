import io,os,base64
from PIL import Image
from api.export import authenticate,generate
import fitz,docx
assert authenticate("Bearer "+os.environ["TEST_TOKEN"])
assert not authenticate("Bearer wrong")
d=dict(example=True,title='Sample trial',blocks=[],images={},prefs={'Page size':'A4'})
for i in range(2):
    b=io.BytesIO()
    Image.new('RGB',(500,200+i*200),('navy','turquoise')[i]).save(b,format='PNG')
    d['images'][str(i)]=base64.b64encode(b.getvalue()).decode()
    d['blocks'].append(dict(kind='Image',text=str(i),heading='Sample '+str(i)))
d['blocks'].extend([dict(kind='Paragraph',heading='Records',text='Pilot records show a steady reading. '*800+'LASTLINE'),dict(kind='Table',heading='Comparison',text='',rows=[['Label','Target','Actual']]+[[str(i),'12 °Bx','13 °Bx'] for i in range(210)]+[['TAIL','18','20']])])
pdf=fitz.open(stream=generate(d,'pdf')[1],filetype='pdf')
text=''.join(p.get_text() for p in pdf)
assert len(pdf)>8 and all(t in text for t in ['LASTLINE','TAIL','Sample 0','Sample 1'])
assert sum(len(p.get_images()) for p in pdf)==2
for pg in pdf:
    assert 'Page '+str(pg.number+1) in pg.get_text()
    for x,y,x2,y2,*_ in pg.get_text('blocks'):
        assert 0<x<x2<pg.rect.width and 0<y<y2<pg.rect.height
doc=docx.Document(io.BytesIO(generate(d,'docx')[1]))
assert len(doc.tables[0].rows)==212 and len(doc.inline_shapes)==2
assert any('LASTLINE' in p.text for p in doc.paragraphs)
print(len(pdf),'pages and editable Word verified')
