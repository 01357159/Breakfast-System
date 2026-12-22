# -*- coding: utf-8 -*-
from pathlib import Path
from PIL import Image
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR, MSO_AUTO_SIZE
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml.ns import qn

BASE = Path(__file__).resolve().parent
ASSETS = BASE / "專題成果報告_assets"
OUT = BASE / "專題成果報告.pptx"

def C(h): return RGBColor.from_string(h)
NAVY=C("1F3864"); DARK=C("16294A"); ACC=C("ED7D31"); LOR=C("FBE3D2")
LBL=C("E8EEF7"); LGY=C("F2F2F2"); WARM=C("FBF6EF"); TXT=C("262626")
MUT=C("6B7280"); WHT=C("FFFFFF"); GREEN=C("2E7D5B"); BORDER=C("D9DEE8")
SOFTBLUE=C("B4CCF0"); PALE=C("C7D3E6")
FONT="微軟正黑體"; TOTAL=11
SW=13.333; SH=7.5

prs=Presentation()
prs.slide_width=Inches(SW); prs.slide_height=Inches(SH)
BLANK=prs.slide_layouts[6]

# ---------- helpers ----------
def _soft_shadow(sh):
    spPr=sh._element.spPr
    eff=spPr.find(qn('a:effectLst'))
    if eff is None:
        eff=spPr.makeelement(qn('a:effectLst'),{}); spPr.append(eff)
    shdw=eff.makeelement(qn('a:outerShdw'),{
        'blurRad':str(int(0.09*914400)),'dist':str(int(0.035*914400)),
        'dir':'5400000','algn':'tl','rotWithShape':'0'})
    clr=shdw.makeelement(qn('a:srgbClr'),{'val':'000000'})
    a=clr.makeelement(qn('a:alpha'),{'val':'18000'}); clr.append(a)
    shdw.append(clr); eff.append(shdw)

def shape(s,kind,l,t,w,h,fill,line=None,lw=1.0,rad=None,shadow=False):
    sh=s.shapes.add_shape(kind,Inches(l),Inches(t),Inches(w),Inches(h))
    if fill is None: sh.fill.background()
    else: sh.fill.solid(); sh.fill.fore_color.rgb=fill
    if line is None: sh.line.fill.background()
    else: sh.line.color.rgb=line; sh.line.width=Pt(lw)
    sh.shadow.inherit=False
    if rad is not None and kind==MSO_SHAPE.ROUNDED_RECTANGLE:
        sh.adjustments[0]=max(0.0,min(0.5,rad/min(w,h)))
    if shadow: _soft_shadow(sh)
    return sh

def rrect(s,l,t,w,h,fill,line=None,lw=1.0,rad=0.12,shadow=False):
    return shape(s,MSO_SHAPE.ROUNDED_RECTANGLE,l,t,w,h,fill,line,lw,rad,shadow)

def circle(s,l,t,d,fill,line=None,lw=1.0):
    return shape(s,MSO_SHAPE.OVAL,l,t,d,d,fill,line,lw)

def arrow(s,l,t,w,h,fill=ACC):
    return shape(s,MSO_SHAPE.RIGHT_ARROW,l,t,w,h,fill)

def text(s,l,t,w,h,anchor=MSO_ANCHOR.TOP,ml=0,mr=0,mt=0,mb=0):
    x=s.shapes.add_textbox(Inches(l),Inches(t),Inches(w),Inches(h))
    tf=x.text_frame; tf.word_wrap=True; tf.auto_size=MSO_AUTO_SIZE.NONE
    tf.vertical_anchor=anchor
    tf.margin_left=Inches(ml); tf.margin_right=Inches(mr)
    tf.margin_top=Inches(mt); tf.margin_bottom=Inches(mb)
    return tf

def _p(tf,first,align,after,before,line):
    if first and not tf.paragraphs[0].runs:
        p=tf.paragraphs[0]
    else:
        p=tf.add_paragraph()
    p.alignment=align; p.space_after=Pt(after); p.space_before=Pt(before); p.line_spacing=line
    return p

def add_run(p,text,size=11,bold=False,color=TXT):
    r=p.add_run(); r.text=text
    f=r.font; f.size=Pt(size); f.bold=bold; f.name=FONT; f.color.rgb=color
    rPr=r._r.get_or_add_rPr(); rf=rPr.find(qn('a:rFonts'))
    if rf is None:
        rf=rPr.makeelement(qn('a:rFonts'),{}); rPr.insert(0,rf)
    rf.set(qn('a:latin'),FONT); rf.set(qn('a:ea'),FONT); rf.set(qn('a:cs'),FONT)
    return r

def put(tf,txt,size=11,bold=False,color=TXT,first=False,align=PP_ALIGN.LEFT,after=0,before=0,line=1.0):
    p=_p(tf,first,align,after,before,line); add_run(p,txt,size,bold,color); return p

def put_runs(tf,parts,first=False,align=PP_ALIGN.LEFT,after=0,before=0,line=1.0):
    p=_p(tf,first,align,after,before,line)
    for t,sz,b,c in parts: add_run(p,t,sz,b,c)
    return p

def bullets(tf,items,size=10.5,color=TXT,bcolor=ACC,after=2.5,line=1.0,bc="• "):
    for i,it in enumerate(items):
        p=_p(tf,i==0,PP_ALIGN.LEFT,after,0,line)
        add_run(p,bc,size,True,bcolor)
        if isinstance(it,list):
            for t,sz,b,c in it: add_run(p,t,sz,b,c)
        else:
            add_run(p,it,size,False,color)

def tw(txt,size):
    em=0.0
    for ch in txt:
        if ch==' ': em+=0.3
        elif ord(ch)<0x2000: em+=0.55
        else: em+=1.0
    return em*size/72.0

def pill(s,l,t,w,h,label,fill=ACC,color=WHT,size=10.5,rad=None,line=None):
    rrect(s,l,t,w,h,fill,line=line,rad=(h/2 if rad is None else rad))
    tf=text(s,l,t,w,h,MSO_ANCHOR.MIDDLE)
    put(tf,label,size,True,color,first=True,align=PP_ALIGN.CENTER)
    return w

def num_badge(s,x,y,d,n,fill=ACC,size=13):
    circle(s,x,y,d,fill)
    tf=text(s,x,y,d,d,MSO_ANCHOR.MIDDLE)
    put(tf,str(n),size,True,WHT,first=True,align=PP_ALIGN.CENTER)

def chip_flow(s,items,x,y,maxw,h=0.32,size=10.5,gap=0.08,cgap=0.09,fill=WHT,line=BORDER,color=NAVY):
    cx=x; cy=y
    for it in items:
        w=tw(it,size)+0.26
        if cx+w>x+maxw+1e-6 and cx>x:
            cx=x; cy+=h+gap
        rrect(s,cx,cy,w,h,fill,line=line,lw=0.75,rad=0.08)
        tf=text(s,cx,cy,w,h,MSO_ANCHOR.MIDDLE)
        put(tf,it,size,False,color,first=True,align=PP_ALIGN.CENTER)
        cx+=w+cgap
    return cy+h

def header(s,num,title):
    rrect(s,0.6,0.5,0.56,0.56,ACC,rad=0.14)
    tf=text(s,0.6,0.5,0.56,0.56,MSO_ANCHOR.MIDDLE)
    put(tf,str(num),18,True,WHT,first=True,align=PP_ALIGN.CENTER)
    tf=text(s,1.34,0.46,11.2,0.64,MSO_ANCHOR.MIDDLE)
    put(tf,title,26,True,NAVY,first=True)
    tf=text(s,11.4,6.72,1.333,0.26,MSO_ANCHOR.MIDDLE)
    put(tf,f"{num} / {TOTAL}",10,False,MUT,first=True,align=PP_ALIGN.RIGHT)

def link_bar(s,x,y,w,label,url,h=0.48):
    rrect(s,x,y,w,h,LGY,rad=0.12)
    lw=tw(label,10.5)+0.36
    pill(s,x+0.14,y+(h-0.32)/2,lw,0.32,label)
    tf=text(s,x+0.14+lw+0.14,y,w-0.28-lw-0.14,h,MSO_ANCHOR.MIDDLE)
    put(tf,url,13,True,NAVY,first=True)

def fit_picture(s,path,x,y,maxw,maxh):
    with Image.open(path) as im: iw,ih=im.size
    ar=iw/ih; w=maxw; h=w/ar
    if h>maxh:
        h=maxh; w=h*ar
    px=x+(maxw-w)/2; py=y+(maxh-h)/2
    s.shapes.add_picture(str(path),Inches(px),Inches(py),Inches(w),Inches(h))
    return px,py,w,h

def notes(s,t): s.notes_slide.notes_text_frame.text=t

def new(bg=None):
    s=prs.slides.add_slide(BLANK)
    if bg is not None:
        shape(s,MSO_SHAPE.RECTANGLE,0,0,SW,SH,bg)
    return s

# ================= Slide 1: Cover =================
s=new(DARK)
pill(s,0.75,0.85,1.55,0.4,"期末成果報告",size=12)
tf=text(s,0.72,1.42,6.8,1.0)
put(tf,"北寧路早餐店系統",44,True,WHT,first=True)
tf=text(s,0.75,2.42,6.8,0.4)
put(tf,"Breakfast Ordering & Management System",16,False,SOFTBLUE,first=True)
rrect(s,0.75,3.02,0.9,0.05,ACC,rad=0.025)
tf=text(s,0.75,3.3,6.8,0.36)
put(tf,"組別／組員：林澤曦、黃騰慶、黃顔富、莊全桔、林顥軒",14,False,WHT,first=True)
tf=text(s,0.75,3.78,6.8,0.34)
put(tf,"指導老師：馬尚彬 ｜ 2026.12.23",13,False,PALE,first=True)
tf=text(s,0.75,4.5,6.8,0.32)
put(tf,"報告＋展示 9 分鐘　｜　Q&A 5 分鐘",12,False,SOFTBLUE,first=True)
pill(s,7.9,1.42,1.55,0.36,"線上系統實測",size=10.5)
rrect(s,7.55,1.9,5.0,3.61,WHT,rad=0.16,shadow=True)
fit_picture(s,ASSETS/"customer-home.jpg",7.73,2.08,4.64,3.25)
tf=text(s,7.55,5.62,5.0,0.3,MSO_ANCHOR.MIDDLE)
put(tf,"顧客端首頁（線上實測）",11,False,SOFTBLUE,first=True,align=PP_ALIGN.CENTER)
notes(s,"開場自我介紹，說明本次依 TronClass 公告六大項進行，重點放在「相較上次展示的改善」與「最終成果繳交」。\n提醒評審：報告＋展示 9 分鐘，另 5 分鐘 Q&A。")

# ================= Slide 2: TOC =================
s=new()
rrect(s,0.6,0.5,0.56,0.56,ACC,rad=0.14)
tf=text(s,0.6,0.5,0.56,0.56,MSO_ANCHOR.MIDDLE)
put(tf,"目",16,True,WHT,first=True,align=PP_ALIGN.CENTER)
tf=text(s,1.34,0.46,11.2,0.64,MSO_ANCHOR.MIDDLE)
put(tf,"目錄：六大項與時間配置",28,True,NAVY,first=True)
toc=[
    ("系統功能展示","SRD 操作概念＋相較上次改善","0:40–2:40"),
    ("測試報告說明","","2:40–3:40"),
    ("團隊分工與版本控制","Trello／GitHub","3:40–5:00"),
    ("開發流程與系統品質提升措施","","5:00–6:10"),
    ("AI 協作方式","","6:10–7:00"),
    ("最終成果繳交","","7:00–8:10"),
]
gx0=0.7; gy0=1.45; gw=(13.333-1.4-0.28)/2; gh=(6.0-1.45-0.44)/3
for i,(ttl,sub,tm) in enumerate(toc):
    col=i%2; row=i//2
    x=gx0+col*(gw+0.28); y=gy0+row*(gh+0.22)
    rrect(s,x,y,gw,gh,LGY,rad=0.14)
    num_badge(s,x+0.28,y+(gh-0.62)/2,0.62,i+1,size=20)
    tf=text(s,x+1.12,y+0.22,gw-2.5,0.4,MSO_ANCHOR.MIDDLE)
    put(tf,ttl,17,True,NAVY,first=True)
    tf=text(s,x+gw-1.27,y+0.22,1.05,0.4,MSO_ANCHOR.MIDDLE)
    put(tf,tm,13,True,ACC,first=True,align=PP_ALIGN.RIGHT)
    if sub:
        tf=text(s,x+1.12,y+0.68,gw-1.4,0.34)
        put(tf,sub,12,False,MUT,first=True)
tf=text(s,0.7,6.2,11.933,0.32,MSO_ANCHOR.MIDDLE)
put(tf,"總結與 Q&A　8:10–9:00（另 5 分鐘 Q&A）",11.5,False,MUT,first=True,align=PP_ALIGN.CENTER)
notes(s,"30 秒帶過六大項與時間配置，讓評審了解重點在功能展示改善、測試數據與最終繳交清單。")

# ================= Slide 3: ① SRD 操作概念情境 =================
s=new()
header(s,3,"① 系統功能展示｜SRD 操作概念情境")
steps=["老林後台 Google 白名單登入","設定店鋪與菜單","店小二掃桌邊 QR 點餐送出","老林接單並改為已完成"]
fx=0.6; fy=1.32; fgap=0.36; fw=(12.133-3*fgap)/4; fh=0.86
for i,txt in enumerate(steps):
    x=fx+i*(fw+fgap)
    rrect(s,x,fy,fw,fh,WHT,line=BORDER,lw=1,rad=0.12)
    num_badge(s,x+0.15,fy+0.22,0.42,i+1,size=13)
    tf=text(s,x+0.67,fy+0.07,fw-0.77,fh-0.14,MSO_ANCHOR.MIDDLE)
    put(tf,txt,11,True,NAVY,first=True,line=1.05)
    if i<3:
        arrow(s,x+fw+0.06,fy+fh/2-0.14,0.24,0.28)

bx=0.6; by=2.34; bw=(8.3-0.22)/2; bh=3.62
rrect(s,bx,by,bw,bh,WARM,rad=0.14)
pill(s,bx+0.2,by+0.18,1.0,0.34,"顧客端",size=11)
customer=[
    "QR 掃碼（內用／外帶）","菜單分類／我的最愛","標籤與今日售完","套餐",
    "客製化選項（飲料／加料／備註）","線上付款（模擬）","取餐排程與替代時段",
    "每日單號 D／T","狀態通知／提示音","多筆訂單頁籤","預估倒數",
    "pending 取消／修改","評論／按讚","Google 登入認領",
]
tf=text(s,bx+0.2,by+0.62,bw-0.4,bh-0.74)
bullets(tf,customer,size=10,after=2,line=1.0)

x2=bx+bw+0.22
rrect(s,x2,by,bw,bh,LBL,rad=0.14)
pill(s,x2+0.2,by+0.18,1.0,0.34,"店家端",size=11)
shop=[
    "Google 白名單登入","訂單看板雙欄","接受／婉拒／完成",
    "POS 收款頁（現金／電子支付／信用卡、找零）","菜單／圖片／今日售完",
    "月度統計","QR 產生器","評論回覆","批次操作","帳號管理與角色",
    "登入頁改版（email／Google／Facebook／GitHub）","隱藏後台入口","列印單改螢幕提示",
]
tf=text(s,x2+0.2,by+0.62,bw-0.4,bh-0.74)
bullets(tf,shop,size=10,after=2,line=1.0)

rx=9.13; rw=3.60; ry=2.42
rrect(s,rx,ry,rw,2.61,WHT,line=BORDER,lw=1,rad=0.14,shadow=True)
fit_picture(s,ASSETS/"customer-menu.jpg",rx+0.17,ry+0.17,rw-0.34,2.27)
tf=text(s,rx,ry+2.71,rw,0.28,MSO_ANCHOR.MIDDLE)
put(tf,"顧客端菜單（線上實測）",10,False,MUT,first=True,align=PP_ALIGN.CENTER)

bar_y=6.08
rrect(s,0.6,bar_y,12.133,0.5,LGY,rad=0.12)
pill(s,0.74,bar_y+0.09,0.95,0.32,"雲端系統",size=10.5)
tf=text(s,1.82,bar_y,4.2,0.5,MSO_ANCHOR.MIDDLE)
put(tf,"https://breakfast-system-red.vercel.app/",12.5,True,NAVY,first=True)
tf=text(s,5.95,bar_y,6.65,0.5,MSO_ANCHOR.MIDDLE)
put(tf,"展示：預錄影片（待確認含 Iteration 1/2/3）＋雲端可實測",10,False,MUT,first=True,align=PP_ALIGN.RIGHT)
notes(s,"依 SRD 操作概念角色（老林／店小二）逐步對照畫面。\n若現場播影片，確認含 Iteration 1/2/3 片段，並保留雲端系統可供即時實測。")

# ================= Slide 4: ① 相較上次展示的改善 =================
s=new()
header(s,4,"① 相較上次展示的改善")
imps=[
    ("介面","暖色早餐主題、桌面版菜單加寬、訂單看板雙欄、訂單狀態 modal 與響應式調整"),
    ("體驗","狀態通知改主動請求權限並解鎖提示音；新增首頁 Dashboard 按鈕；評論按鈕用內容式 accessible name"),
    ("無障礙／SEO","main landmarks、meta description、robots.txt、zh-Hant lang、icon aria-label；Lighthouse 三頁 a11y 1.0／BP 1.0／SEO 1.0"),
    ("後端","migrations 16 支至 20261222_workload_estimate.sql，含付款狀態、跨裝置訂單、按讚計數、每日單號 D／T、角色與帳號、菜單客製化選項、備餐工作量估算"),
]
cx=0.6; cw=6.55; ch=1.07; cg=0.10; cy0=1.32
for i,(ttl,body) in enumerate(imps):
    y=cy0+i*(ch+cg)
    rrect(s,cx,y,cw,ch,LGY,rad=0.12)
    rrect(s,cx+0.18,y+0.16,0.34,0.34,ACC,rad=0.08)
    tf=text(s,cx+0.18,y+0.16,0.34,0.34,MSO_ANCHOR.MIDDLE)
    put(tf,str(i+1),12,True,WHT,first=True,align=PP_ALIGN.CENTER)
    tf=text(s,cx+0.64,y+0.11,cw-0.8,0.3,MSO_ANCHOR.MIDDLE)
    put(tf,ttl,13,True,NAVY,first=True)
    tf=text(s,cx+0.64,y+0.42,cw-0.8,ch-0.5)
    put(tf,body,10.5,False,TXT,first=True,line=1.1)

px=7.38; pw=5.353; py=1.32; ph=2.46
rrect(s,px,py,pw,ph,LGY,rad=0.14)
pill(s,px+0.18,py+0.14,1.0,0.32,"本輪新增",size=10.5)
new_items=["每日單號 D／T","POS 收款頁","顧客線上付款（模擬）","菜單客製化選項","月度統計","店家套餐","QR 圖像","批次操作","帳號管理與角色","登入頁改版","隱藏後台入口","列印單改螢幕提示"]
chip_flow(s,new_items,px+0.18,py+0.60,pw-0.36,h=0.32,size=10.5,gap=0.08,cgap=0.09)

by2=3.92; bh2=1.98
rrect(s,px,by2,pw,bh2,WARM,rad=0.14)
pill(s,px+0.18,by2+0.14,1.35,0.32,"後續／未完成",size=10.5)
later1=["update_guest_order 前端未接","後端依菜單重新定價","LINE 通知／實體印表機未實作","NF-01 壓測未做"]
later2=["Owner OAuth 設定","owner1 舊檔清理","E2E 測試未做","CI workflow 未設定"]
tf=text(s,px+0.18,by2+0.58,(pw-0.5)/2,1.3)
bullets(tf,later1,size=10.5,after=4,line=1.0)
tf=text(s,px+0.30+(pw-0.5)/2,by2+0.58,(pw-0.5)/2,1.3)
bullets(tf,later2,size=10.5,after=4,line=1.0)

link_bar(s,0.6,6.05,12.133,"雲端演示","https://breakfast-system-red.vercel.app/")
notes(s,"聚焦上次到這次的差異，用 Lighthouse 數據佐證品質。\n誠實標示未完成項為後續，說明 update_guest_order 缺口、Owner OAuth 需協助。")

# ================= Slide 5: ② 測試報告說明 =================
s=new()
header(s,5,"② 測試報告說明")
nx=0.6; nw=(5.25-0.18)/2; nh=1.12
nums=[("30","測試檔"),("143","tests"),("143/143","通過"),("0","lint errors")]
for i,(num,lab) in enumerate(nums):
    col=i%2; row=i//2
    x=nx+col*(nw+0.18); y=1.32+row*(nh+0.16)
    rrect(s,x,y,nw,nh,LGY,rad=0.14)
    tf=text(s,x+0.22,y+0.1,nw-0.44,0.56)
    put(tf,num,30,True,ACC,first=True)
    tf=text(s,x+0.22,y+0.67,nw-0.44,0.32)
    put(tf,lab,11,False,TXT,first=True)

mini=[("build 成功（chunk >500 kB 警告）"),("Lighthouse 三頁 a11y／BP／SEO 1.0（2026-12-19）")]
for i,txt in enumerate(mini):
    y=3.9+i*(0.72+0.12)
    rrect(s,0.6,y,5.25,0.72,WHT,line=BORDER,lw=1,rad=0.12)
    tf=text(s,0.78,y,4.9,0.72,MSO_ANCHOR.MIDDLE)
    put_runs(tf,[("✓ ",11,True,GREEN),(txt,10.5,False,TXT)],first=True)
tf=text(s,0.6,5.62,5.25,0.3)
put(tf,"測試範圍：frontend/tests（node:test＋PGlite 真實 SQL）",10,False,MUT,first=True)

rx=6.08; rw=6.653
rrect(s,rx,1.32,rw,3.05,LGY,rad=0.14)
pill(s,rx+0.18,1.46,2.75,0.32,"具體測試案例（節錄，全數通過）",size=10.5)
cases=[
    ("checkout.test.js","：斷線重試沿用同一收據，不重複下單"),
    ("pickup-schedule.test.js","（PGlite）：時段額滿拒絕、同收據重試不占名額"),
    ("schema-migrations.test.js","（PGlite）：schema＋migrations 可重複套用；pay_guest_order 外帶補取餐序號 001、重複呼叫不重複補號、cancelled 拒絕"),
    ("monthly-report.test.js","（PGlite）：只計 completed 營收、依台北時區月份、僅店家可存取"),
    ("review-permissions.test.js","（PGlite）：訪客收據、Google 身分、評論所有權、店家回覆、private 表 RLS"),
]
tf=text(s,rx+0.18,1.88,rw-0.36,2.4)
for i,(fn,rest) in enumerate(cases):
    p=_p(tf,i==0,PP_ALIGN.LEFT,5,0,1.05)
    add_run(p,"✓ ",10.5,True,GREEN)
    add_run(p,fn,10.5,True,NAVY)
    add_run(p,rest,10.5,False,TXT)

rrect(s,rx,4.47,rw,1.1,WARM,rad=0.12)
pill(s,rx+0.16,4.57,1.15,0.30,"發現→改善",size=10)
tf=text(s,rx+0.16,4.9,rw-0.32,0.62)
put(tf,"背景分頁 document.hidden 暫停 5 秒輪詢、Google OAuth 線上 Redirect URL／白名單未生效、無自動備份 → 通知改主動請求權限並解鎖音訊、a11y／SEO 修正、migrations 可重複套用",10,False,TXT,first=True,line=1.05)

rrect(s,rx,5.68,rw,0.86,LGY,rad=0.12)
pill(s,rx+0.16,5.78,1.0,0.30,"未做／後續",size=10)
tf=text(s,rx+1.32,5.72,rw-1.48,0.78,MSO_ANCHOR.MIDDLE)
put(tf,"無 CI workflow、無 E2E、NF-01 壓測、後端重新定價、LINE 通知／實體印表機、Owner OAuth 設定",10,False,TXT,first=True,line=1.1)
notes(s,"先給通過數字，再講「發現→改善」的對應。\n不誇大自動化程度（Vercel push deploy＋本機三指令，無 CI workflow 與 E2E）。")

# ================= Slide 6: ③ Trello =================
s=new()
header(s,6,"③ 團隊分工與版本控制｜Trello")
team=[
    ("A","店家訂單與批次操作","訂單看板、接受／婉拒／完成、批次操作"),
    ("B","店家菜單／標籤／套餐","菜單／圖片、標籤、套餐"),
    ("C","登入權限與路由","登入頁、角色與權限、路由保護"),
    ("D","月度統計與 QR","月度報表、QR 產生器"),
    ("合","整合","顧客端＋共用層＋合併與部署"),
]
tx=0.6; twd=5.45; th=0.84; tg=0.08
for i,(code,ttl,sub) in enumerate(team):
    y=1.32+i*(th+tg)
    rrect(s,tx,y,twd,th,LGY,rad=0.12)
    rrect(s,tx+0.18,y+0.19,0.46,0.46,ACC,rad=0.10)
    tf=text(s,tx+0.18,y+0.19,0.46,0.46,MSO_ANCHOR.MIDDLE)
    put(tf,code,13,True,WHT,first=True,align=PP_ALIGN.CENTER)
    tf=text(s,tx+0.8,y+0.1,twd-0.95,0.32,MSO_ANCHOR.MIDDLE)
    put(tf,ttl,13,True,NAVY,first=True)
    tf=text(s,tx+0.8,y+0.43,twd-0.95,0.3,MSO_ANCHOR.MIDDLE)
    put(tf,sub,10.5,False,MUT,first=True)

kx=6.28; kw=6.453; ky=1.32; kh=4.52
rrect(s,kx,ky,kw,kh,LGY,rad=0.14)
colw=(kw-0.32-3*0.09)/4
cols=["待辦","進行中","測試中","已完成"]
colcolors=[MUT,ACC,NAVY,GREEN]
cx0=kx+0.16
for i,name in enumerate(cols):
    x=cx0+i*(colw+0.09)
    rrect(s,x,ky+0.15,colw,0.32,colcolors[i],rad=0.08)
    tf=text(s,x,ky+0.15,colw,0.32,MSO_ANCHOR.MIDDLE)
    put(tf,name,10.5,True,WHT,first=True,align=PP_ALIGN.CENTER)

def kcard(col,row_y,h,lines,center=True):
    x=cx0+col*(colw+0.09)
    rrect(s,x,row_y,colw-0.08,h,WHT,line=BORDER,lw=0.75,rad=0.08)
    tf=text(s,x+0.05,row_y,colw-0.18,h,MSO_ANCHOR.MIDDLE if center else MSO_ANCHOR.TOP)
    for j,ln in enumerate(lines):
        if isinstance(ln,tuple):
            put_runs(tf,[(ln[0],10,False,TXT),(ln[1],10,True,ln[2])],first=(j==0),align=PP_ALIGN.LEFT,after=0,line=1.02)
        else:
            put(tf,ln,10,False,TXT,first=(j==0),align=PP_ALIGN.LEFT,after=0,line=1.02)

y=1.9
for h,lines in [(0.5,["NF-01 壓測"]),(0.58,["NF-03／04","備份策略"]),(0.66,["USR-01","線上設定（Owner）"])]:
    kcard(0,y,h,lines); y+=h+0.08
kcard(1,1.9,0.84,["期末簡報整理",("文件與投影片同步","",MUT)])
kcard(2,1.9,0.84,["功能複測與驗收",("三指令與線上實測","",MUT)])
y=1.9
for lines in [["顧客端功能"],["店家訂單／批次"],["菜單／標籤／套餐"],["登入／路由"],["月度統計／QR"]]:
    kcard(3,y,0.5,lines); y+=0.57

link_bar(s,0.6,6.02,12.133,"Trello 看板","https://trello.com/b/Gvwtalu9")
notes(s,"展示最終分工與完成狀態，強調每位組員都有實際程式碼貢獻。\n待辦誠實標後續／未完成。")

# ================= Slide 7: ③ GitHub =================
s=new()
header(s,7,"③ 團隊分工與版本控制｜GitHub")
stats=[("66","commits","截至 12/23"),("8","PR","6 已合併、2 已關閉未合併"),
       ("10","merge commits",""),("2","remote branches","main＋auth/chinese-login-refresh")]
sw=(12.133-3*0.2)/4; sy=1.32; sh_=1.15
for i,(num,lab,sub) in enumerate(stats):
    x=0.6+i*(sw+0.2)
    rrect(s,x,sy,sw,sh_,LGY,rad=0.14)
    tf=text(s,x+0.22,sy+0.08,sw-0.4,0.52)
    put(tf,num,28,True,ACC,first=True)
    tf=text(s,x+0.22,sy+0.6,sw-0.4,0.28)
    put(tf,lab,11.5,True,NAVY,first=True)
    if sub:
        tf=text(s,x+0.22,sy+0.86,sw-0.4,0.26)
        put(tf,sub,10,False,MUT,first=True)

rrect(s,0.6,2.62,7.55,2.1,LGY,rad=0.14)
tf=text(s,0.78,2.73,4.0,0.3)
put(tf,"作者貢獻（commits）",12,True,NAVY,first=True)
authors=[("LTHee",43),("JovanJuanito",7),("raylearningcode",6),("Jovan",5),("LIM TZER HEE",3),("linzero1010",2)]
rowY=3.08; rowH=0.255; barH=0.17; bx0=2.42; trackW=4.75; mx=43
for name,v in authors:
    tf=text(s,0.78,rowY,1.55,rowH,MSO_ANCHOR.MIDDLE)
    put(tf,name,10.5,False,TXT,first=True)
    rrect(s,bx0,rowY+(rowH-barH)/2,trackW,barH,WHT,rad=barH/2)
    bl=trackW*v/mx
    rrect(s,bx0,rowY+(rowH-barH)/2,bl,barH,ACC,rad=barH/2)
    tf=text(s,bx0+bl+0.08,rowY,0.6,rowH,MSO_ANCHOR.MIDDLE)
    put(tf,str(v),10.5,True,NAVY,first=True)
    rowY+=rowH

rrect(s,8.35,2.62,4.383,2.1,LBL,rad=0.14)
tf=text(s,8.53,2.73,4.0,0.3)
put(tf,"分支與流程",12,True,NAVY,first=True)
tf=text(s,8.53,3.08,4.05,1.55)
put(tf,"分支：main（穩定）＋origin/auth/chinese-login-refresh",10.5,False,TXT,first=True,after=4,line=1.05)
put(tf,"流程：每位組員開 branch、切 2–4 個小 commit，PR 前跑 npm test／lint／build",10.5,False,TXT,after=4,line=1.05)

rrect(s,0.6,4.88,12.133,0.9,LGY,rad=0.14)
pill(s,0.78,5.17,1.12,0.32,"commit 前綴",size=10.5)
cx=2.06
for tag in ["feat:","fix:","chore:","docs:","style:","a11y:"]:
    w=tw(tag,11)+0.28
    rrect(s,cx,5.17,w,0.32,LBL,rad=0.08)
    tf=text(s,cx,5.17,w,0.32,MSO_ANCHOR.MIDDLE)
    put(tf,tag,11,True,NAVY,first=True,align=PP_ALIGN.CENTER)
    cx+=w+0.10
tf=text(s,7.0,5.12,5.55,0.4,MSO_ANCHOR.MIDDLE)
put(tf,"多數提交有前綴，遵循情形良好",10,False,MUT,first=True,align=PP_ALIGN.RIGHT)

link_bar(s,0.6,5.95,12.133,"GitHub Repo","https://github.com/01357159/Breakfast-System")
notes(s,"以 commit 前綴與 PR 流程證明版本控制紀律。\n被追問數字以「截至 12/23 66 commits」為準。")

# ================= Slide 8: ④ 開發流程與品質 =================
s=new()
header(s,8,"④ 開發流程與系統品質提升措施")
quality=[
    ("自動化驗證",["npm test（143 tests）／npm run lint（0 errors）／npm run build；","無 CI workflow，部署靠 Vercel push main 自動 build。"]),
    ("安全與權限",["Supabase Auth（email／Google／Facebook／GitHub）","＋private.owners 白名單；RLS＋RPC 最小權限；","前端僅 publishable key，secret 不入 Git。"]),
    ("無障礙與 SEO",["Lighthouse 三頁 a11y／BP／SEO 全 1.0；","main landmarks、zh-Hant、icon aria-label、ErrorBoundary。"]),
    ("資料一致性",["migrations 可重複套用；PGlite 驗證 schema＋16 支 migrations；","線上 DB 已全數套用。"]),
    ("部署",["前端 Vercel（Root frontend，push main 自動部署）","後端 Supabase（PostgREST＋PostgreSQL RPC）／DB PostgreSQL","無背景程式（5 秒輪詢由前端觸發）","圖片在 Supabase Storage menu-images，重新部署前端不影響。"]),
    ("限制與後續",["NF-01 壓測、NF-03／04 備份策略、載入時間尚未完整驗證；無 E2E。"]),
]
qw=(12.133-0.25)/2; qh=(6.5-1.32-0.32)/3
for i,(ttl,body) in enumerate(quality):
    col=i%2; row=i//2
    x=0.6+col*(qw+0.25); y=1.32+row*(qh+0.16)
    fill=WARM if i==5 else LGY
    rrect(s,x,y,qw,qh,fill,rad=0.14)
    rrect(s,x+0.2,y+0.18,0.36,0.36,ACC,rad=0.08)
    tf=text(s,x+0.2,y+0.18,0.36,0.36,MSO_ANCHOR.MIDDLE)
    put(tf,str(i+1),13,True,WHT,first=True,align=PP_ALIGN.CENTER)
    tf=text(s,x+0.66,y+0.16,qw-0.86,0.38,MSO_ANCHOR.MIDDLE)
    put(tf,ttl,14,True,NAVY,first=True)
    tf=text(s,x+0.2,y+0.62,qw-0.4,qh-0.74)
    for j,ln in enumerate(body):
        put(tf,ln,10.5,False,TXT,first=(j==0),line=1.12,after=0)
notes(s,"把措施→實作方式→成效講成三層；明確說未做 CI／E2E；PGlite 驗證 schema 與 16 支 migrations。")

# ================= Slide 9: ⑤ AI 協作方式 =================
s=new()
header(s,9,"⑤ AI 協作方式")
flow=["需求／規格",["AI 產出","（程式、測試、文件）"],"本機驗證","依結果修正","合併"]
agap=0.34; aw=(12.133-4*agap)/5; ay=1.32; ah=1.0
for i,txt in enumerate(flow):
    x=0.6+i*(aw+agap)
    rrect(s,x,ay,aw,ah,LGY,rad=0.12)
    num_badge(s,x+0.15,ay+0.13,0.36,i+1,size=12)
    tf=text(s,x+0.15,ay+0.5,aw-0.3,0.44,MSO_ANCHOR.MIDDLE)
    if isinstance(txt,list):
        put(tf,txt[0],11,True,NAVY,first=True,line=1.02)
        put(tf,txt[1],10.5,True,NAVY,line=1.02)
    else:
        put(tf,txt,11,True,NAVY,first=True,line=1.02)
    if i<4:
        arrow(s,x+aw+0.05,ay+ah/2-0.14,0.24,0.28)

ai_cards=[
    ("規格與邊界",LGY,"以 SRD／SDD 為邊界；不得編造未完成功能；待辦標「後續」；secret 不入檔。"),
    ("驗證關卡",LBL,"143 tests、lint 0 errors、build 成功、Lighthouse 三頁 1.0、人工比對功能清單。"),
    ("修正案例",WARM,"a11y／SEO 問題、通知權限與提示音、SDD v1.4 文件同步，皆經驗證後修正。"),
]
acw=(12.133-0.5)/3; acy=2.55; ach=2.45
for i,(ttl,fill,body) in enumerate(ai_cards):
    x=0.6+i*(acw+0.25)
    rrect(s,x,acy,acw,ach,fill,rad=0.14)
    pill(s,x+0.22,acy+0.22,tw(ttl,11)+0.32,0.34,ttl,size=11)
    tf=text(s,x+0.22,acy+0.78,acw-0.44,ach-0.95)
    put(tf,body,12,False,TXT,first=True,line=1.25)

rrect(s,0.6,5.3,12.133,0.85,NAVY,rad=0.14)
tf=text(s,0.6,5.3,12.133,0.85,MSO_ANCHOR.MIDDLE)
put_runs(tf,[("AI 產出 ≠ 直接採用",17,True,ACC),("：用測試與 Lighthouse 當客觀驗證關卡。",17,True,WHT)],first=True,align=PP_ALIGN.CENTER)
notes(s,"強調驗證後才採用；舉 1–2 個修正案例（a11y／SEO、通知權限與提示音、SDD v1.4 文件同步）。")

# ================= Slide 10: ⑥ 最終成果繳交 =================
s=new()
header(s,10,"⑥ 最終成果繳交")
lx=0.6; lw=6.3; ly=1.32; gap=0.075
def doc_card(y,h,lines):
    rrect(s,lx,y,lw,h,LGY,rad=0.10)
    tf=text(s,lx+0.2,y+0.05,lw-0.4,h-0.1,MSO_ANCHOR.MIDDLE)
    for j,parts in enumerate(lines):
        put_runs(tf,parts,first=(j==0),after=0,line=1.05)
    return y+h+gap

y=ly
y=doc_card(y,0.58,[
    [("SRD v0.6",11.5,True,NAVY),("　HackMD ＋ PDF",10.5,False,MUT)],
    [("https://hackmd.io/Gl7Z_V16RlenLNzEcprtvA",10,False,NAVY)],
])
y=doc_card(y,1.05,[
    [("SDD v1.4",11.5,True,NAVY),("　HackMD ＋ PDF",10.5,False,MUT)],
    [("https://hackmd.io/zCZYVUxKRk2HwyGCP4ZFIg",10,False,NAVY)],
    [("本輪補：C4 展開、介面成功／失敗範例、狀態圖集中、同時操作／斷線重送流程、設計議題、實作狀態標示",10,False,TXT)],
])
y=doc_card(y,0.58,[
    [("TD v0.4",11.5,True,NAVY),("　HackMD ＋ PDF（30 檔／143 tests）",10.5,False,MUT)],
    [("https://hackmd.io/nDZSqYxBR2mpkpYyg6Rm7g",10,False,NAVY)],
])
y=doc_card(y,0.58,[
    [("Miro",11.5,True,NAVY)],
    [("https://miro.com/app/board/uXjVEcAb1EM=/?share_link_id=466617672015",10,False,NAVY)],
])
y=doc_card(y,0.95,[
    [("Trello",11.5,True,NAVY),("　",10,False,NAVY),("https://trello.com/b/Gvwtalu9",10,False,NAVY)],
    [("GitHub",11.5,True,NAVY),("　",10,False,NAVY),("https://github.com/01357159/Breakfast-System",10,False,NAVY)],
])
y=doc_card(y,0.58,[
    [("README",11.5,True,NAVY)],
    [("README.md／frontend/README.md／supabase/README.md",10,False,NAVY)],
])

rrect(s,0.6,6.12,6.3,0.42,LBL,rad=0.10)
tf=text(s,0.75,6.12,6.0,0.42,MSO_ANCHOR.MIDDLE)
put_runs(tf,[("部署網址：",10,True,NAVY),("https://breakfast-system-red.vercel.app/",10,False,NAVY)],first=True)

rx=7.1; rw=5.633
rrect(s,rx,1.32,rw,2.58,LBL,rad=0.14)
pill(s,rx+0.18,1.46,1.0,0.32,"部署架構",size=10.5)
b1x,b1w=rx+0.18,0.95
b2x,b2w=rx+1.4,1.78
b3x,b3w=rx+3.45,2.0
by1,bh1=2.05,0.95
rrect(s,b1x,by1,b1w,bh1,WHT,line=BORDER,lw=0.75,rad=0.10)
tf=text(s,b1x,by1,b1w,bh1,MSO_ANCHOR.MIDDLE)
put(tf,"瀏覽器",11,True,NAVY,first=True,align=PP_ALIGN.CENTER)
arrow(s,b1x+b1w+0.03,by1+bh1/2-0.13,0.22,0.26)
rrect(s,b2x,by1,b2w,bh1,WHT,line=BORDER,lw=0.75,rad=0.10)
tf=text(s,b2x+0.08,by1+0.06,b2w-0.16,bh1-0.12,MSO_ANCHOR.MIDDLE)
put(tf,"Vercel 靜態前端",11,True,NAVY,first=True,align=PP_ALIGN.CENTER,line=1.05,after=1)
put(tf,"Root frontend",10,False,MUT,align=PP_ALIGN.CENTER,line=1.05)
put(tf,"push main 自動部署",10,False,MUT,align=PP_ALIGN.CENTER,line=1.05)
arrow(s,b2x+b2w+0.03,by1+bh1/2-0.13,0.22,0.26)
b3y,b3h=1.95,1.18
rrect(s,b3x,b3y,b3w,b3h,WHT,line=BORDER,lw=0.75,rad=0.10)
tf=text(s,b3x+0.08,b3y+0.06,b3w-0.16,b3h-0.12,MSO_ANCHOR.MIDDLE)
put(tf,"Supabase",11,True,NAVY,first=True,align=PP_ALIGN.CENTER,line=1.05)
for ln in ["Auth／PostgREST＋RPC","PostgreSQL","Storage menu-images"]:
    put(tf,ln,10,False,MUT,align=PP_ALIGN.CENTER,line=1.05)
tf=text(s,rx+0.18,3.24,rw-0.36,0.58)
put(tf,"無背景程式／worker，5 秒輪詢由前端觸發",10,False,TXT,first=True,line=1.05)
put(tf,"圖片在 Storage menu-images，重新部署前端不影響",10,False,TXT,line=1.05)

rrect(s,rx,4.03,rw,1.5,LGY,rad=0.14)
pill(s,rx+0.18,4.13,1.0,0.30,"展示影片",size=10.5)
tf=text(s,rx+0.18,4.48,rw-0.36,0.30,MSO_ANCHOR.MIDDLE)
put_runs(tf,[("demo1　",11,True,ACC),("https://youtu.be/_iqhfs_sUUQ",12,True,NAVY)],first=True)
tf=text(s,rx+0.18,4.79,rw-0.36,0.30,MSO_ANCHOR.MIDDLE)
put_runs(tf,[("demo2　",11,True,ACC),("https://youtu.be/5OtaLuG7vjY",12,True,NAVY)],first=True)
tf=text(s,rx+0.18,5.12,rw-0.36,0.30,MSO_ANCHOR.MIDDLE)
put(tf,"已提供 demo1／demo2；Iteration 1／2／3 對應待確認",10,False,MUT,first=True)

rrect(s,rx,5.66,rw,0.88,WARM,rad=0.14)
pill(s,rx+0.18,5.82,0.95,0.32,"上線系統",size=10.5)
tf=text(s,rx+1.25,5.66,rw-1.4,0.88,MSO_ANCHOR.MIDDLE)
put(tf,"https://breakfast-system-red.vercel.app/",12.5,True,NAVY,first=True)
notes(s,"逐項對照公告清單。\n影片播放前先確認 Iteration 1/2/3 都在，若不符改以雲端系統實測為主。")

# ================= Slide 11: 總結與 Q&A =================
s=new(DARK)
pill(s,0.75,1.45,1.4,0.4,"總結與 Q&A",size=12)
tf=text(s,0.72,1.95,6.2,1.15)
put(tf,"感謝聆聽",48,True,WHT,first=True)
tf=text(s,0.75,3.15,6.2,0.55)
put(tf,"Q&A 5 分鐘",24,True,SOFTBLUE,first=True)
rrect(s,0.75,4.15,4.78,0.58,ACC,rad=0.29)
tf=text(s,0.75,4.15,4.78,0.58,MSO_ANCHOR.MIDDLE)
put(tf,"https://breakfast-system-red.vercel.app/",13,True,WHT,first=True,align=PP_ALIGN.CENTER)
tf=text(s,0.75,5.15,6.2,0.3)
put(tf,"北寧路早餐店系統｜2026.12.23",12,False,C("8FA6C8"),first=True)

rrect(s,7.25,1.4,5.48,4.15,NAVY,rad=0.16)
pill(s,7.48,1.62,1.1,0.34,"後續方向",size=11)
tf=text(s,7.48,2.15,5.0,3.2)
bullets(tf,[
    "update_guest_order 前端未接",
    "後端依菜單重新定價",
    "LINE 通知／實體印表機未實作",
    "NF-01 壓測未做",
    "Owner 完成 OAuth 設定",
    "owner1 舊檔清理",
    "E2E",
    "無 CI workflow",
],size=12,color=WHT,after=11,line=1.1)
notes(s,"一句話總結核心價值；準備各連結即時開啟畫面。\nQ&A 回答已知限制與待辦。")

prs.save(str(OUT))
print(f"Saved: {OUT.name} ({len(prs.slides)} slides, {SW}x{SH} in)")
