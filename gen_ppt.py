from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml.ns import qn

MAIN=RGBColor(0x1F,0x38,0x64); SUB=RGBColor(0xF2,0xF2,0xF2); ACC=RGBColor(0xED,0x7D,0x31)
TXT=RGBColor(0x33,0x33,0x33); WHT=RGBColor(0xFF,0xFF,0xFF); LINK=RGBColor(0x00,0x00,0xFF)
FONT="微軟正黑體"; SW=Inches(13.333); SH=Inches(7.5); BLANK=None; TOTAL=11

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

def title(s,idx,text,show=True):
    rect(s,Inches(0.55),Inches(0.45),Inches(0.08),Inches(0.62),MAIN)
    x,f=tb(s,Inches(0.75),Inches(0.38),Inches(11.5),Inches(0.9))
    bullet(f,text,size=30,bold=True,color=MAIN,first=True,bc="",sa=Pt(0))
    if show and idx:
        x2,f2=tb(s,Inches(12.3),Inches(6.95),Inches(0.7),Inches(0.4))
        p=para(f2,True); p.alignment=PP_ALIGN.RIGHT
        run(p,f"{idx} / {TOTAL}",size=14,color=TXT)

def link(s,label,ph,l,t,w,h,size=16):
    rect(s,l,t,w,h,SUB,line=MAIN,lw=1)
    x,f=tb(s,l+Inches(0.15),t+Inches(0.08),w-Inches(0.3),h-Inches(0.16),anc=MSO_ANCHOR.MIDDLE)
    p=para(f,True); run(p,label+"：",size=size,bold=True,color=MAIN); run(p,ph,size=size,bold=True,color=ACC)

def shot(s,l,t,w,h,cap):
    rect(s,l,t,w,h,SUB,line=MAIN,lw=1.5,shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    x,f=tb(s,l+Inches(0.1),t+Inches(0.1),w-Inches(0.2),h-Inches(0.2),anc=MSO_ANCHOR.MIDDLE)
    p=para(f,True); p.alignment=PP_ALIGN.CENTER; run(p,cap,size=14,bold=True,color=MAIN)

def notes(s,t): s.notes_slide.notes_text_frame.text=t

def new(): return prs.slides.add_slide(BLANK)

def head(idx,text,show=True):
    s=new(); rect(s,0,0,SW,SH,WHT); rect(s,0,0,Inches(0.18),SH,MAIN)
    title(s,idx,text,show=show)
    return s

def bullets(s,items,l=Inches(0.9),t=Inches(1.5),w=Inches(7.5),h=Inches(4.8),size=15,sa=Pt(8)):
    x,f=tb(s,l,t,w,h)
    for i,(txt,em) in enumerate(items):
        p=para(f,first=(i==0)); p.space_after=sa; p.line_spacing=1.0
        run(p,"• ",size=size,bold=True,color=ACC)
        run(p,txt,size=size,bold=em,color=MAIN if em else TXT)
    return f

# Slide 1: Cover (no number)
s=new()
tb_,f=tb(s,Inches(1.0),Inches(1.3),Inches(11.0),Inches(2.6),anc=MSO_ANCHOR.MIDDLE)
p=para(f,True); p.alignment=PP_ALIGN.CENTER; run(p,"專題成果報告",size=44,bold=True,color=MAIN)
tb_,f=tb(s,Inches(1.0),Inches(3.9),Inches(11.0),Inches(2.3))
for i,txt in enumerate(["北寧路早餐店系統（Breakfast Ordering & Management System）","組別 / 組員：林澤曦、黃騰慶、黃顔富、莊全桔、林顥軒","指導老師：（請填入）／日期：（請填入）","依 TronClass 公告六大項：報告＋展示 9 分鐘，Q&A 5 分鐘"]):
    p=para(f,first=(i==0)); p.alignment=PP_ALIGN.CENTER; p.space_after=Pt(12); run(p,txt,size=19,color=TXT)
rect(s,0,0,Inches(0.18),SH,MAIN); rect(s,Inches(11.5),Inches(0.4),Inches(1.2),Inches(0.06),ACC)
notes(s,"開場自我介紹，說明本次依 TronClass 公告六大項進行，含金量在『相較上次展示的改善』與最終成果繳交。\n提醒評審報告＋展示 9 分鐘，另 5 分鐘 Q&A。")

# Slide 2: TOC (no number)
s=head(0,"目錄：六大項與時間配置",show=False)
toc=[("①系統功能展示（SRD 操作概念＋相較上次改善）","0:40–2:40"),("②測試報告說明","2:40–3:40"),("③團隊分工與版本控制（Trello／GitHub）","3:40–5:00"),("④開發流程與系統品質提升措施","5:00–6:10"),("⑤AI 協作方式","6:10–7:00"),("⑥最終成果繳交","7:00–8:10"),("總結與 Q&A（另 5 分鐘）","8:10–9:00")]
x,f=tb(s,Inches(1.0),Inches(1.5),Inches(11.0),Inches(5.2))
for i,(it,tm) in enumerate(toc):
    p=para(f,first=(i==0)); p.space_after=Pt(16)
    run(p,f"{i+1}.  ",size=19,bold=True,color=ACC); run(p,it,size=19,color=TXT); run(p,"   "+tm,size=15,bold=True,color=MAIN)
notes(s,"30 秒帶過六大項與時間配置，讓評審了解重點在功能展示改善、測試數據與最終繳交清單。")

# Slide 3: ①操作概念情境
s=head(3,"①系統功能展示：SRD「操作概念」情境")
bullets(s,[("依 SRD §3 情境：老林後台 Google 白名單登入 → 設定店鋪與菜單 → 店小二掃桌邊 QR 點餐送出 → 老林接單並改為已完成",True),("顧客端：QR 掃碼（內用／外帶）、菜單／分類／我的最愛、標籤與今日售完、套餐顯示與結帳",False),("顧客端：備註／口味客製、取餐排程與替代時段、狀態通知／提示音、多筆訂單頁籤、預估倒數、付款狀態",False),("顧客端：pending 取消／修改、最近訂單再點一次、評論星等／篩選排序／按讚、Google 登入認領",False),("店家端：Google 白名單登入、訂單與付款狀態、菜單／圖片／今日售完、評論回覆、QR 連結",False),("展示方式：播預錄影片＋準備可實測雲端系統",False)],size=14,sa=Pt(7))
link(s,"雲端系統","https://breakfast-system-red.vercel.app/",Inches(0.9),Inches(6.1),Inches(8.0),Inches(0.65),size=15)
shot(s,Inches(9.2),Inches(1.7),Inches(3.3),Inches(3.6),"操作概念流程截圖（預留）")
notes(s,"依 SRD 操作概念角色（老林／店小二）逐步對照畫面。\n若現場播影片，務必確認含 Iteration 1/2/3 片段，並保留雲端系統可供即時實測。")

# Slide 4: ①相較上次改善
s=head(4,"①相較上次展示的改善")
bullets(s,[("介面：暖色早餐主題、桌面版菜單加寬、訂單狀態 modal 與響應式調整",False),("體驗：狀態通知改主動請求權限並解鎖提示音；新增首頁 Dashboard 按鈕；評論按鈕用內容式 accessible name",False),("無障礙／SEO：main landmarks、meta description、robots.txt、zh-Hant lang、icon aria-label（Lighthouse 三頁 a11y 1.0／BP 1.0／SEO 1.0）",False),("後端：migrations 至 20261219_customer_features.sql（付款狀態、跨裝置訂單、按讚計數）",False),("後續／未完成：月度統計、店家建立套餐、QR 圖像與桌號、owner1 legacy 頁、backend 價格重算、未做 E2E；Google OAuth Redirect URL／白名單需 Owner 設定",False)],size=14,sa=Pt(9))
link(s,"雲端演示","https://breakfast-system-red.vercel.app/",Inches(0.9),Inches(6.1),Inches(8.0),Inches(0.65),size=15)
notes(s,"聚焦上次到這次的差異，用 Lighthouse 數據佐證品質。\n誠實標示未完成項為後續，並說明 Google 登入 blocker 需 Owner 協助。")

# Slide 5: ②測試報告
s=head(5,"②測試報告說明")
bullets(s,[("測試範圍：frontend/tests 共 15 檔、59 tests，涵蓋顧客端流程、訂單狀態、評論、付款與按讚",True),("執行結果：npm test 59/59 通過；npm run lint 0 errors；npm run build 成功",True),("品質量測：Lighthouse 三頁 a11y 1.0／Best Practices 1.0／SEO 1.0（2026-12-19）",False),("發現的問題：背景分頁 document.hidden 時 5 秒輪詢暫停；Google OAuth 线上 Redirect URL／白名單未生效；無自動備份（NF-03/04）",False),("改善情形：通知改主動請求權限並解鎖音訊；a11y／SEO 調整已修復；migrations 可重複套用",False),("未做／後續：無 CI 自動化 workflow、無 E2E；價格重算與 owner1 legacy 頁待清理",False)],size=14,sa=Pt(8))
notes(s,"先給通過數字，再講發現到改善的對應。\n把已知限制講清楚：目前是 Vercel push deploy＋本機三指令，無 CI workflow 與 E2E。")

# Slide 6: ③Trello
s=head(6,"③團隊分工與版本控制：Trello")
bullets(s,[("最終分工（團隊分工.md）：A 店家訂單與批次、B 店家菜單／標籤／套餐、C 登入權限與路由、D 月度統計與 QR、本人顧客端＋整合",False),("看板結構：待辦／進行中／測試中／已完成，卡片含標籤與截止日期",False),("完成情形：主要功能已完成；MAN-03／MAN-04／MAN-06 與 NF-01～04 列後續；USR-01 線上設定待 Owner",False),("每位組員皆有實際程式碼貢獻；待辦誠實標「後續／未完成」",False)],size=15,sa=Pt(10))
link(s,"Trello 網址","https://trello.com/b/Gvwtalu9",Inches(0.9),Inches(5.4),Inches(7.4),Inches(0.7),size=15)
shot(s,Inches(8.7),Inches(1.7),Inches(3.8),Inches(3.6),"Trello 看板截圖（預留）")
notes(s,"展示最終分工表與完成狀態，強調每位組員都有實際程式碼貢獻。\n待辦誠實標後續或未完成。")

# Slide 7: ③GitHub
s=head(7,"③團隊分工與版本控制：GitHub")
bullets(s,[("提交次數：截至 12/19 約 29 commits（以 repo 現況為準）",True),("commit message 規範：feat:／fix:／chore:／docs:／style:／a11y: 前綴，遵循情形良好",False),("分支：2 個 remote branches — main（穩定）＋codex/customer-reviews（功能分支）；另有 3 個 merge commits",False),("流程：每位組員開 branch、切 2–4 個小 commit，PR 前跑 npm test／lint／build",False)],size=15,sa=Pt(10))
link(s,"GitHub Repo","https://github.com/01357159/Breakfast-System",Inches(0.9),Inches(5.4),Inches(8.0),Inches(0.7),size=15)
notes(s,"以 commit 前綴與分支策略證明版本控制紀律。\n若被追問確切數字，以『截至 12/19 約 29』保留彈性。")

# Slide 8: ④開發流程與品質
s=head(8,"④開發流程與系統品質提升措施")
bullets(s,[("自動化驗證：本機 npm test（59 tests）／npm run lint（0 errors）／npm run build；無 CI workflow，部署靠 Vercel push main 自動 build",True),("身分驗證／安全性：Supabase Google OAuth＋private.owners 白名單；RLS 控權；前端僅用 publishable key，secret 不入 Git；Redirect URL 需 Owner 設定",False),("易用性測試：Lighthouse 三頁 a11y／BP／SEO 全 1.0；main landmarks、zh-Hant、icon aria-label、按鈕內容式 accessible name",False),("資料一致性：migrations 用 create or replace／if not exists 可重複套用；線上 DB 已全數套用",False),("成效與限制：5 秒輪詢＋通知／提示音（背景分頁暫停）；NF-01～04 壓測、載入時間、2 個月備份尚未完整驗證",False)],size=14,sa=Pt(9))
notes(s,"把措施、實作方式、成效講成三層。\n明確說未做 CI／E2E，避免被誤解為已自動化。")

# Slide 9: ⑤AI 協作
s=head(9,"⑤AI 協作方式")
bullets(s,[("協作流程：需求／規格 → AI 產出（程式、測試、文件）→ 本機驗證 → 依結果修正 → 合併",False),("迭代機制（loop）：每輪以 npm test／lint／build 與畫面檢查作為回饋，失敗即回頭修規格或程式",False),("規格與限制條件：以 SRD／SDD 為邊界；不得編造未完成功能；待辦標「後續」；secret 不入檔",False),("驗證方式：59 tests、lint 0 errors、build 成功、Lighthouse 三頁 1.0、人工比對功能清單",False),("修正案例：a11y／SEO 問題、通知權限與提示音、SDD v1.3 文件同步皆經驗證後修正",False)],size=14,sa=Pt(9))
notes(s,"強調 AI 產出不等於直接採用，用測試與 Lighthouse 當客觀驗證關卡。\n舉 1–2 個實際修正案例。")

# Slide 10: ⑥最終成果繳交
s=head(10,"⑥最終成果繳交")
bullets(s,[("SRD v0.4：https://hackmd.io/Gl7Z_V16RlenLNzEcprtvA ＋ PDF",False),("SDD v1.3：https://hackmd.io/zCZYVUxKRk2HwyGCP4ZFIg ＋ PDF",False),("TD（測試文件／報告）：https://hackmd.io/nDZSqYxBR2mpkpYyg6Rm7g ＋ PDF",True),("Miro：https://miro.com/app/board/uXjVEcAb1EM=/?share_link_id=466617672015",False),("Trello：https://trello.com/b/Gvwtalu9；GitHub：https://github.com/01357159/Breakfast-System",False),("部署：https://breakfast-system-red.vercel.app/；README：frontend/README.md／supabase/README.md",False),("展示影片：https://youtu.be/_iqhfs_sUUQ，需確認含 Iteration 1／2／3；長度與錄製日期（請填入）",False)],size=13,sa=Pt(7))
notes(s,"逐項對照公告清單。\n影片播放前先確認 Iteration 1/2/3 都在，若不符改以雲端系統實測為主。")

# Slide 11: 總結 Q&A (no number)
s=head(0,"總結與 Q&A",show=False)
bullets(s,[("六大項皆已涵蓋：功能展示改善、測試數據、分工與版控、品質措施、AI 協作、成果繳交",True),("上線網址：https://breakfast-system-red.vercel.app/",False),("後續：月度統計、店家套餐、QR 圖像／桌號、價格重算、owner1 legacy 清理、E2E、Owner 完成 OAuth 設定",False),("感謝聆聽，Q&A（另 5 分鐘）",False)],size=17,sa=Pt(14))
notes(s,"一句話總結核心價值；準備各連結即時開啟畫面。\nQ&A 時間回答已知限制與待辦。")

prs.save("C:\\Users\\User\\Desktop\\code\\Breakfast_System\\專題成果報告.pptx")
print(f"Saved: 專題成果報告.pptx ({TOTAL} slides)")
