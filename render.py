import sys,json,base64,os,io,re
from xml.sax.saxutils import escape
from PIL import Image as Photo,ImageOps
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,Image,LongTable
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.pagesizes import letter,A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from docx import Document
from docx.shared import Pt,RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
import fitz

def render(data,fmt):

    p=data['prefs']
    W,H=A4 if p.get('Page size')=='A4' else letter
    width=W-112
    blue='163D76'
    ink='253549'
    gray='53677C'
    light='EDF4FD'
    logo='assets/ccff.png'
    brand='[CCFF logo placeholder]'
    draft='FICTIONAL EXAMPLE   /   DRAFT' if data['example'] else 'DRAFT   /   FOR REVIEW'
    for name,style in [('Normal','Regular'),('Bold','Bold')]:
        pdfmetrics.registerFont(TTFont(name,'assets/LiberationSans-'+style+'.ttf'))
    out=io.BytesIO()
    story=[]
    doc=Document()
    s=doc.sections[0]
    s.page_width=Pt(W)
    s.page_height=Pt(H)
    s.left_margin=s.right_margin=Pt(56)
    s.top_margin=Pt(76)
    s.bottom_margin=Pt(60)
    s.header_distance=Pt(26)
    doc.styles['Normal'].font.name='Arial'
    doc.styles['Normal'].font.size=Pt(11)
    def run(a,text,size=10,color=gray,bold=False):
        r=a.add_run(text)
        r.font.size=Pt(size)
        r.font.color.rgb=RGBColor.from_string(color)
        r.bold=bold
        return r
    def photo(raw):
        im=Photo.open(io.BytesIO(raw))
        if im.width*im.height>25000000: raise ValueError()
        im=ImageOps.exif_transpose(im)
        im.thumbnail((1600,1400))
        buf=io.BytesIO()
        im.save(buf,'PNG')
        buf.seek(0)
        return buf,im.width/im.height
    header=s.header.paragraphs[0]
    if os.path.isfile(logo):
        logo_buf,ratio=photo(open(logo,'rb').read())
        logo_w=min(135,ratio*35)
        header.add_run().add_picture(logo_buf,width=Pt(logo_w))
    else:run(header,brand)
    run(header,'      '+draft,9,blue,True)
    footer=s.footer.paragraphs[0]
    run(footer,'ClearBrief     /     '+draft+'      •      Page ',9)
    field=OxmlElement('w:fldSimple')
    field.set(qn('w:instr'),'PAGE')
    footer._p.append(field)
    def page(c,d):
        c.setFillColor('#'+gray)
        c.setFont('Normal',10)
        if os.path.isfile(logo):
            from reportlab.lib.utils import ImageReader
            c.drawImage(ImageReader(logo_buf),56,H-60,logo_w,logo_w/ratio,mask='auto')
        else:c.drawString(56,H-47,brand)
        c.setFont('Bold',9)
        c.setFillColor('#'+blue)
        c.drawRightString(W-56,H-47,draft)
        c.setStrokeColor('#C2D3E6')
        c.line(56,H-67,W-56,H-67)
        c.line(56,48,W-56,48)
        c.setFont('Normal',9)
        c.drawString(56,30,'ClearBrief    /    '+draft)
        c.drawRightString(W-56,30,'Page '+str(d.page))
    def para(text,size=11,color=ink,bold=False,bg=None,keep=False):
        return Paragraph(escape(text).replace('\n','<br/>'),ParagraphStyle('body',fontName='Bold' if bold else 'Normal',fontSize=size,leading=size*1.32,textColor='#'+color,spaceAfter=7,spaceBefore=6 if bold else 0,keepWithNext=keep,backColor='#'+bg if bg else None,borderPadding=4 if bg else 0))
    def line(text,size=11,color=ink,bold=False,style=None,bg=None,keep=False):
        story.append(para(text,size,color,bold,bg,keep))
        a=doc.add_paragraph(style=style)
        a.paragraph_format.keep_with_next=keep
        run(a,text,size,color,bold)
    line(data['title'],24,blue,True,'Title')
    meta='   •   '.join(k+'  '+p[k] for k in ['Prepared by','Department','Date','Revision'] if p.get(k))
    if meta:line(meta,10,gray)
    def attr(node,tag,**args):
        el=OxmlElement('w:'+tag)
        for k,v in args.items():el.set(qn('w:'+k),v)
        node.append(el)
    def table(rows):
        n=max(map(len,rows))
        if not n:return
        cells=[]
        tab=doc.add_table(rows=0,cols=n)
        tab.style='Table Grid'
        for i,row in enumerate(rows):
            tr=tab.add_row()
            if not i:attr(tr._tr.get_or_add_trPr(),'tblHeader')
            cells.append([])
            for j in range(n):
                v=row[j] if j<len(row) else ''
                col=ink if i else 'FFFFFF'
                cells[-1].append(para(v,10,col,not i))
                cell=tr.cells[j]
                attr(cell._tc.get_or_add_tcPr(),'shd',fill=blue if not i else light if i%2 else 'FFFFFF')
                run(cell.paragraphs[0],v,10,col,not i)
        story.extend([LongTable(cells,colWidths=[width/n]*n,repeatRows=1,splitInRow=1,style=[('BACKGROUND',(0,0),(-1,0),'#'+blue),('ROWBACKGROUNDS',(0,1),(-1,-1),['#'+light,'#FFFFFF']),('VALIGN',(0,0),(-1,-1),'TOP'),('TOPPADDING',(0,0),(-1,-1),6)]),Spacer(1,9)])
    for b in data['blocks']:
        if b.get('hidden'):continue
        k,t,h=b['kind'],b['text'],b['heading']
        if k=='Image':
            if t not in data['images']:continue
            buf,r=photo(base64.b64decode(data['images'][t]))
            w=min(width,280*r)
            pic=Image(buf,w,w/r)
            pic.keepWithNext=True
            story.append(pic)
            a=doc.add_paragraph()
            a.paragraph_format.keep_with_next=True
            a.add_run().add_picture(buf,width=Pt(w))
            line(h,10,gray)
            continue
        if h:line(('Appendix — ' if k=='Appendix' else '')+h,14,blue,True,'Heading 1',keep=len(h)<160)
        if k=='Steps' and 1<len(t.splitlines())<=12 and max(map(len,t.splitlines()))<120:
            steps=[step for step in t.splitlines() if step.strip()]
            if steps:
                for i,v in enumerate(steps):
                    line('Step '+str(i+1)+'     '+v,11,blue,True,bg=light)
                    if i+1<len(steps):line('    ↓',10,blue,keep=True)
        elif k in ['Bullets','Steps','Numbered','Findings']:
            ordered=k in ['Steps','Numbered']
            for i,v in enumerate(t.splitlines()):
                if not v.strip():continue
                line(v,style='List Number' if ordered else 'List Bullet')
                story[-1]=para((str(i+1)+'.  ' if ordered else '•  ')+v)
        elif t:
            strong=k in ['Decision','Metric','Recommendation','Warning']
            line(t,14 if k=='Metric' else 11,blue if strong else ink,strong,bg=light if strong else None)
        if b.get('rows'):
            rows=b['rows']
            # Only render bar lengths from reviewed, same-unit, two-column values.
            if k=='Chart' and 3<=len(rows)<=13 and all(len(row)==2 and re.fullmatch(r'\d{1,12}(?:\.\d+)?',row[1]) for row in rows[1:]):
                high=max(float(row[1]) for row in rows[1:])
                if high:
                    rows=[rows[0]+['Relative value']]+[row+['█'*round(14*float(row[1])/high)] for row in rows[1:]]
            table(rows)
    if fmt=='docx':doc.save(out)
    else:
        SimpleDocTemplate(out,pagesize=(W,H),leftMargin=50,rightMargin=50,topMargin=76,bottomMargin=60,title=data['title']).build(story,onFirstPage=page,onLaterPages=page)
    if fmt=='preview':
        pdf=fitz.open(stream=out.getvalue(),filetype='pdf')
        return json.dumps([base64.b64encode(pg.get_pixmap(matrix=fitz.Matrix(1.5,1.5)).tobytes('png')).decode() for pg in pdf]).encode()
    return out.getvalue()

if __name__=="__main__":
    sys.stdout.buffer.write(render(json.load(sys.stdin),sys.argv[1]))
