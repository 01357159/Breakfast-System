from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml.ns import qn

MAIN=RGBColor(0x1F,0x38,0x64); SUB=RGBColor(0xF2,0xF2,0xF2); ACC=RGBColor(0xED,0x7D,0x31)
TXT=RGBColor(0x33,0x33,0x33); WHT=RGBColor(0xFF,0xFF,0xFF); LINK=RGBColor(0x00,0x00,0xFF)
FONT="微軟正黑體"; SW=Inches(13.333); SH=Inches(7.5); BLANK=None

prs=Presentation(); prs.slide_width=SW; prs.slide_height=SH
BLANK=prs.slide_layouts[6]

def rect(s,l,t,w,h,fill,line=None,lw=1,shape=MSO_SHAPE.RECTANGLE):
    sh=s.shapes.add_shape(shape,l,t,w,h); sh.fill.solid(); sh.fill.fore_color.rgb=fill
    if line is None: sh.line.fill.background()
    else: sh.line.color.rgb=line; sh.line.width=Pt(lw)
    sh.shadow.inherit=False; return sh

def tb(s,l,t,w,h,anc=MSO_ANCHOR.TOP):
    x=s.shapes.add_textbox(l,t,w,h); f=x.text_frame; f.word_wrap=True; f.vertical_anchor=anc
    f.margin_left=Inches(0.05); f.margin_right=Inches(0.05); f.margin_top=Inches(0.02); f.margin_bottom=Inches(0.02)
    return x,f

def run(p,text,size,bold=False,color=TXT,ital=False,font=FONT):
    r=p.add_run(); r.text=text; r.font.size=Pt(size); r.font.bold=bold; r.font.italic=ital
    r.font.name=font; r.font.color.rgb=color
    rPr=r._r.get_or_add_rPr(); rf=rPr.find(qn('a:rFonts'))
    if rf is None:
        rf=rPr.makeelement(qn('a:rFonts'),{}); rPr.append(rf)
    rf.set(qn('a:latin'),font); rf.set(qn('a:ea'),font); rf.set(qn('a:cs'),font)
    return r

def para(tf,first=False):
    if first and not tf.paragraphs[0].runs: return tf.paragraphs[0]
    return tf.add_paragraph()

def bullet(tf,text,size=18,bold=False,color=TXT,first=False,bc="• ",bcol=ACC,sa=Pt(6),ls=1.0,al=PP_ALIGN.LEFT):
    p=para(tf,first); p.alignment=al; p.space_after=sa; p.line_spacing=ls
    if bc: run(p,bc,size,bold=True,color=bcol)
    run(p,text,size,bold=bold,color=color); return p

def title(s,idx,total,text,show=True):
    rect(s,Inches(0.55),Inches(0.45),Inches(0.08),Inches(0.62),MAIN)
    x,f=tb(s,Inches(0.75),Inches(0.38),Inches(11.5),Inches(0.9))
    bullet(f,text,size=30,bold=True,color=MAIN,first=True,bc="",sa=Pt(0))
    if show and idx:
        x2,f2=tb(s,Inches(12.3),Inches(6.95),Inches(0.7),Inches(0.4))
        p=para(f2,True); p.alignment=PP_ALIGN.RIGHT
        run(p,f"{idx} / {total}",size=14,color=TXT)

def link(s,label,ph,l,t,w,h):
    rect(s,l,t,w,h,SUB,line=MAIN,lw=1)
    x,f=tb(s,l+Inches(0.15),t+Inches(0.08),w-Inches(0.3),h-Inches(0.16),anc=MSO_ANCHOR.MIDDLE)
    p=para(f,True); run(p,label+"：",size=16,bold=True,color=MAIN); run(p,ph,size=16,bold=True,color=ACC)

def shot(s,l,t,w,h,cap):
    rect(s,l,t,w,h,SUB,line=MAIN,lw=1.5,shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    x,f=tb(s,l+Inches(0.1),t+Inches(0.1),w-Inches(0.2),h-Inches(0.2),anc=MSO_ANCHOR.MIDDLE)
    p=para(f,True); p.alignment=PP_ALIGN.CENTER; run(p,cap,size=14,bold=True,color=MAIN)

def notes(s,t): s.notes_slide.notes_text_frame.text=t

def new(): return prs.slides.add_slide(BLANK)

def base(s,idx,total,show=True):
    rect(s,0,0,SW,SH,WHT); rect(s,0,0,Inches(0.18),SH,MAIN); title(s,idx,total,None if False else "",show=show)
    # title text set per slide

# Slide 1: Cover (no number)
s=new()
tb_,f=tb(s,Inches(1.0),Inches(1.6),Inches(11.0),Inches(3.2),anc=MSO_ANCHOR.MIDDLE)
p=para(f,True); p.alignment=PP_ALIGN.CENTER; run(p,"專題成果報告",size=44,bold=True,color=MAIN)
tb_,f=tb(s,Inches(1.0),Inches(4.6),Inches(11.0),Inches(2.2))
for i,txt in enumerate(["專題名稱：北寧路早餐店系統","組別 / 組員：林澤曦、黃騰慶、黃顔富、莊全桔、林顥軒","指導老師：（請填入）","日期：（請填入）"]):
    p=para(f,first=(i==0)); p.alignment=PP_ALIGN.CENTER; p.space_after=Pt(14); run(p,txt,size=20,color=TXT)
rect(s,0,0,Inches(0.18),SH,MAIN); rect(s,Inches(11.5),Inches(0.4),Inches(1.2),Inches(0.06),ACC)
notes(s,"簡報開場，先自我介紹並說明本次專題名稱（北寧路早餐店系統）與組員組成（林澤曦、黃騰慶、黃顔富、莊全桔、林顥軒）。\n簡要交代指導老師與簡報日期。\n提醒聽眾本簡報將依四大繳交要求逐項展示設計文件、需求文件、實作成果與專案管理連結。")

# Slide 2: TOC (no number)
s=new()
rect(s,0,0,SW,SH,WHT); rect(s,0,0,Inches(0.18),SH,MAIN)
rect(s,Inches(0.55),Inches(0.45),Inches(0.08),Inches(0.62),MAIN)
x,f=tb(s,Inches(0.75),Inches(0.38),Inches(11.5),Inches(0.9)); p=para(f,True); p.alignment=PP_ALIGN.LEFT; run(p,"目錄",size=30,bold=True,color=MAIN)
toc=["設計文件與網址","修訂後的需求文件","實作功能總覽（40% 以上）","實作功能示範影片","專案管理工具（Trello）","使用者故事地圖（Miro）","GitHub 程式碼庫","總結與 Q&A"]
x,f=tb(s,Inches(1.0),Inches(1.5),Inches(6.0),Inches(5.0))
for i,it in enumerate(toc):
    p=para(f,first=(i==0)); p.space_after=Pt(18)
    run(p,f"{i+1}.  ",size=20,bold=True,color=ACC); run(p,it,size=20,color=TXT)
notes(s,"以約 30 秒帶過本簡報結構，讓評審了解將依四大繳交要求進行展示。\n強調重點在於「設計文件、修訂後需求文件、40% 以上實作影片、Trello/Miro/GitHub 連結」四項。")

# Slide 3: 設計文件
s=new(); rect(s,0,0,SW,SH,WHT); rect(s,0,0,Inches(0.18),SH,MAIN)
rect(s,Inches(0.55),Inches(0.45),Inches(0.08),Inches(0.62),MAIN)
x,f=tb(s,Inches(0.75),Inches(0.38),Inches(11.5),Inches(0.9)); p=para(f,True); run(p,"設計文件與網址",size=30,bold=True,color=MAIN)
x,f=tb(s,Inches(0.9),Inches(1.5),Inches(7.2),Inches(3.2))
for i,(t,lk) in enumerate([("設計文件：SDD v1.2（系統架構、介面設計、資料庫設計、RPC 規格）",False),("設計文件網址：https://hackmd.io/zCZYVUxKRk2HwyGCP4ZFIg",True),("Figma wireframe：figma.com/design/LtdWjV2d2g7eblxAHWpMti（完整網址見大綱附錄）",True),("已輸出為 PDF 檔案，可下載檢視",False),("設計文件 v1.2 已對齊 SRD v0.4",False)]):
    p=para(f,first=(i==0)); p.space_after=Pt(12); run(p,"• ",size=18,bold=True,color=ACC); run(p,t,size=18,bold=lk,color=ACC if lk else TXT)
link(s,"設計文件網址","https://hackmd.io/zCZYVUxKRk2HwyGCP4ZFIg",Inches(0.9),Inches(4.9),Inches(6.4),Inches(0.75))
shot(s,Inches(8.5),Inches(1.8),Inches(4.0),Inches(3.0),"設計文件封面截圖（預留位置）")
title(s,3,10,"",show=True)
notes(s,"說明設計文件 SDD v1.2 的主要章節（系統架構圖、介面 wireframe、資料庫 ER 圖、RPC 端點定義）。\n引導評審點擊 hackmd 網址檢視完整 PDF，並補充 Figma wireframe 連結（完整網址見大綱附錄）。\n強調 SDD v1.2 已對齊 SRD v0.4，設計已回應需求。")

# Slide 4: 修訂後需求文件
s=new(); rect(s,0,0,SW,SH,WHT); rect(s,0,0,Inches(0.18),SH,MAIN)
rect(s,Inches(0.55),Inches(0.45),Inches(0.08),Inches(0.62),MAIN)
x,f=tb(s,Inches(0.75),Inches(0.38),Inches(11.5),Inches(0.9)); p=para(f,True); run(p,"修訂後的需求文件",size=30,bold=True,color=MAIN)
x,f=tb(s,Inches(0.9),Inches(1.5),Inches(7.2),Inches(3.2))
for i,(t,lk) in enumerate([("需求文件：SRD v0.4（新增備註、再點一次、最愛、售完、倒數、取消／修改、替代時段、通知、多筆訂單、付款、評論篩選與按讚）",False),("需求文件網址：https://hackmd.io/Gl7Z_V16RlenLNzEcprtvA",True),("已輸出為 PDF 檔案，可下載檢視",False),("與 v0.3 差異：後端改 Supabase、店家 Google 白名單登入、新增 QR 掃碼與內用／外帶分流",False)]):
    p=para(f,first=(i==0)); p.space_after=Pt(12); run(p,"• ",size=18,bold=True,color=ACC); run(p,t,size=18,bold=lk,color=ACC if lk else TXT)
link(s,"需求文件網址","https://hackmd.io/Gl7Z_V16RlenLNzEcprtvA",Inches(0.9),Inches(4.9),Inches(6.4),Inches(0.75))
shot(s,Inches(8.5),Inches(1.8),Inches(4.0),Inches(3.0),"需求文件截圖（預留位置）")
title(s,4,10,"",show=True)
notes(s,"重點說明 SRD v0.4 的核心變更：新增 MEN-08～MEN-14、STA-03～STA-06、REV-03／REV-04 等功能需求，並調整訂單狀態清單。\n說明修訂原因：回應課堂 demo 回饋、技術可行性（改用 Supabase BaaS）與實作現況對齊。\n引導評審開啟需求文件網址查看完整 PDF，並確認 v0.4 已輸出。")

# Slide 5: 實作功能總覽
s=new(); rect(s,0,0,SW,SH,WHT); rect(s,0,0,Inches(0.18),SH,MAIN)
rect(s,Inches(0.55),Inches(0.45),Inches(0.08),Inches(0.62),MAIN)
x,f=tb(s,Inches(0.75),Inches(0.38),Inches(11.5),Inches(0.9)); p=para(f,True); run(p,"已完成功能總覽（實作比例）",size=30,bold=True,color=MAIN)
x,f=tb(s,Inches(0.9),Inches(1.5),Inches(7.5),Inches(4.8))
for i,(t,em) in enumerate([("顧客端：QR 掃碼（內用／外帶）、菜單／分類／我的最愛、標籤與今日售完、套餐顯示與結帳",False),("顧客端：備註／口味客製、取餐排程與替代時段、通知／提示音、多筆訂單頁籤、預估倒數、付款狀態",False),("顧客端：pending 取消／修改、最近訂單再點一次、評論摘要／篩選排序／按讚、Google 登入／認領",False),("店家端：Google 白名單登入、訂單與付款狀態、菜單／圖片／今日售完、評論回覆、QR 連結",False),("後續待辦：月度統計、店家建立套餐、QR 圖像／桌號管理；Google 白名單由 Owner 設定",False),("技術架構：Supabase RPC／RLS／Storage、Vercel 部署；測試 npm test／lint／build",True)]):
    mark="• " if i==4 else "✔ "
    p=para(f,first=(i==0)); p.space_after=Pt(8); run(p,mark,size=15,bold=True,color=ACC); run(p,t,size=15,bold=em,color=MAIN if em else TXT)
shot(s,Inches(8.5),Inches(1.8),Inches(4.0),Inches(3.0),"系統功能截圖（預留位置）")
title(s,5,10,"",show=True)
notes(s,"逐一說明顧客端與店家端已完成功能，並對應 SRD v0.4 的 MEN／STA／REV／MAN 編號，讓評審可交叉核對；實作比例對照詳見《團隊分工.md》。\n誠實說明後續待辦：月度統計、店家建立套餐、QR 圖像／桌號管理尚未完成；Google 白名單與 Supabase Redirect URL 需由組織 Owner 設定，目前是線上 demo 的 blocker。\n補充技術面：商業邏輯放在 PostgreSQL 函式（RPC），以 RLS 與 private.owners 白名單控權，菜單圖片存於 Supabase Storage 的 menu-images bucket；前端部署於 Vercel。")

# Slide 6: 影片
s=new(); rect(s,0,0,SW,SH,WHT); rect(s,0,0,Inches(0.18),SH,MAIN)
rect(s,Inches(0.55),Inches(0.45),Inches(0.08),Inches(0.62),MAIN)
x,f=tb(s,Inches(0.75),Inches(0.38),Inches(11.5),Inches(0.9)); p=para(f,True); run(p,"實作功能示範影片",size=30,bold=True,color=MAIN)
x,f=tb(s,Inches(0.9),Inches(1.5),Inches(7.2),Inches(3.2))
for i,(t,lk) in enumerate([("影片連結：https://youtu.be/_iqhfs_sUUQ",True),("影片內容簡述：顧客端點餐、訂單狀態與店家後台操作流程",False),("影片長度與錄製日期：（請填入長度）／（請填入日期）",False),("觀看重點提示：建議由掃碼點餐 → 送出訂單 → 店家接單開始觀看",False)]):
    p=para(f,first=(i==0)); p.space_after=Pt(12); run(p,"• ",size=18,bold=True,color=ACC); run(p,t,size=18,bold=lk,color=ACC if lk else TXT)
link(s,"影片連結","https://youtu.be/_iqhfs_sUUQ",Inches(0.9),Inches(4.9),Inches(6.4),Inches(0.75))
shot(s,Inches(8.5),Inches(1.8),Inches(4.0),Inches(3.0),"影片縮圖 / 播放按鈕（預留位置）")
title(s,6,10,"",show=True)
notes(s,"說明影片拍攝的功能範圍（例如：登入、建立訂單、查詢歷史紀錄等）。\n引導評審點擊連結觀看完整示範，並註明影片長度與錄製日期以證明為近期實作成果。\n若時間允許，可於簡報現場播放關鍵片段（建議 60–90 秒）。")

# Slide 7: Trello
s=new(); rect(s,0,0,SW,SH,WHT); rect(s,0,0,Inches(0.18),SH,MAIN)
rect(s,Inches(0.55),Inches(0.45),Inches(0.08),Inches(0.62),MAIN)
x,f=tb(s,Inches(0.75),Inches(0.38),Inches(11.5),Inches(0.9)); p=para(f,True); run(p,"專案管理工具（Trello）",size=30,bold=True,color=MAIN)
x,f=tb(s,Inches(0.9),Inches(1.5),Inches(7.2),Inches(3.2))
for i,(t,lk) in enumerate([("看板結構說明：待辦、進行中、測試中、已完成等清單",False),("Trello 網址：https://trello.com/b/Gvwtalu9",True),("權限已開啟，供評閱檢視",False),("看板用於任務分配與進度追蹤",False)]):
    p=para(f,first=(i==0)); p.space_after=Pt(12); run(p,"• ",size=18,bold=True,color=ACC); run(p,t,size=18,bold=lk,color=ACC if lk else TXT)
link(s,"Trello 網址","https://trello.com/b/Gvwtalu9",Inches(0.9),Inches(4.9),Inches(6.4),Inches(0.75))
shot(s,Inches(8.5),Inches(1.8),Inches(4.0),Inches(3.0),"Trello 看板截圖（必留位置）")
title(s,7,10,"",show=True)
notes(s,"介紹 Trello 看板的四個主要清單及其意義（待辦＝規劃中、進行中＝開發中、測試中＝QA、已完成＝交付）。\n說明如何使用卡片、標籤與截止日期來追蹤專案進度。\n引導評審開啟網址，並已確認權限開啟（公開或組織成員可檢視）。")

# Slide 8: Miro
s=new(); rect(s,0,0,SW,SH,WHT); rect(s,0,0,Inches(0.18),SH,MAIN)
rect(s,Inches(0.55),Inches(0.45),Inches(0.08),Inches(0.62),MAIN)
x,f=tb(s,Inches(0.75),Inches(0.38),Inches(11.5),Inches(0.9)); p=para(f,True); run(p,"使用者故事地圖（Miro）",size=30,bold=True,color=MAIN)
x,f=tb(s,Inches(0.9),Inches(1.5),Inches(7.2),Inches(3.2))
for i,(t,lk) in enumerate([("Miro 地圖概覽：使用者活動、故事卡片、優先級排序",False),("Miro 網址：https://miro.com/app/board/uXjVEcAb1EM=/?share_link_id=466617672015",True),("權限已確認開啟，供評閱檢視",False),("故事地圖串聯使用者旅程與開發優先級",False)]):
    p=para(f,first=(i==0)); p.space_after=Pt(12); run(p,"• ",size=18,bold=True,color=ACC); run(p,t,size=18,bold=lk,color=ACC if lk else TXT)
link(s,"Miro 網址","https://miro.com/app/board/uXjVEcAb1EM=/?share_link_id=466617672015",Inches(0.9),Inches(4.9),Inches(6.4),Inches(0.75))
shot(s,Inches(8.5),Inches(1.8),Inches(4.0),Inches(3.0),"Miro 故事地圖截圖（必留位置）")
title(s,8,10,"",show=True)
notes(s,"解說故事地圖的橫向軸為使用者活動（例如：瀏覽、下單、付款、售後），豎向軸為優先級（Must / Should / Could）。\n說明團隊如何依地圖決定開發順序，並與第 5 頁已完成功能對應。\n引導評審開啟 Miro 網址，並確認已開啟檢視權限。")

# Slide 9: GitHub
s=new(); rect(s,0,0,SW,SH,WHT); rect(s,0,0,Inches(0.18),SH,MAIN)
rect(s,Inches(0.55),Inches(0.45),Inches(0.08),Inches(0.62),MAIN)
x,f=tb(s,Inches(0.75),Inches(0.38),Inches(11.5),Inches(0.9)); p=para(f,True); run(p,"GitHub 程式碼庫",size=30,bold=True,color=MAIN)
x,f=tb(s,Inches(0.9),Inches(1.5),Inches(7.2),Inches(3.2))
for i,(t,lk) in enumerate([("Repo 內容概覽：frontend／supabase 原始碼、README、SDD／SRD 文件、分支說明",False),("GitHub Repo 網址：https://github.com/01357159/Breakfast-System",True),("權限已開啟（公開／組織成員可檢視）",False),("程式碼結構與版本控制使用情形",False)]):
    p=para(f,first=(i==0)); p.space_after=Pt(12); run(p,"• ",size=18,bold=True,color=ACC); run(p,t,size=18,bold=lk,color=ACC if lk else TXT)
link(s,"GitHub Repo 網址","https://github.com/01357159/Breakfast-System",Inches(0.9),Inches(4.9),Inches(6.4),Inches(0.75))
shot(s,Inches(8.5),Inches(1.8),Inches(4.0),Inches(3.0),"GitHub Repo 主頁截圖（必留位置）")
title(s,9,10,"",show=True)
notes(s,"簡述 Repo 內主要資料夾（例如：src、docs、tests）與 README 說明內容。\n說明分支策略（main 為穩定版、feature 分支為開發中）與提交紀錄頻率，證明持續開發。\n引導評審開啟網址瀏覽程式碼，並確認權限已開啟。")

# Slide 10: 總結 Q&A (no number)
s=new(); rect(s,0,0,SW,SH,WHT); rect(s,0,0,Inches(0.18),SH,MAIN)
rect(s,Inches(0.55),Inches(0.45),Inches(0.08),Inches(0.62),MAIN)
x,f=tb(s,Inches(0.75),Inches(0.38),Inches(11.5),Inches(0.9)); p=para(f,True); run(p,"總結與 Q&A",size=30,bold=True,color=MAIN)
x,f=tb(s,Inches(0.9),Inches(1.5),Inches(7.2),Inches(3.2))
for i,txt in enumerate(["本次專題成果總結：四項繳交要求皆已完成；SDD v1.2／SRD v0.4 與程式碼現況對齊","上線網址：https://breakfast-system-red.vercel.app/","下一步計畫：月度統計、店家套餐建立、QR 圖像；Google 白名單由 Owner 設定","感謝聆聽","Q&A 互動"]):
    p=para(f,first=(i==0)); p.space_after=Pt(16); run(p,"• ",size=20,bold=True,color=ACC); run(p,txt,size=20,color=TXT)
notes(s,"用一句話總結本專題的核心價值與已達成的實作比例，並提醒上線網址 https://breakfast-system-red.vercel.app/。\n說明未來持續開發的方向（月度統計、店家套餐、QR 圖像）與由 Owner 處理的 Google 白名單設定 blocker。\n邀請評審提問，並準備好各連結的即時開啟畫面以備查證。")

prs.save("C:\\Users\\User\\Desktop\\code\\Breakfast_System\\專題成果報告.pptx")
print("Saved: 專題成果報告.pptx (10 slides)")
