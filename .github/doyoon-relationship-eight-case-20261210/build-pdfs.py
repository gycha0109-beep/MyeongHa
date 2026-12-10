import json
import sys
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.cidfonts import UnicodeCIDFont
from reportlab.platypus import (
    BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, PageBreak,
    Table, TableStyle, HRFlowable, KeepTogether
)

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / ".artifacts/doyoon-eight"
OUT.mkdir(parents=True, exist_ok=True)

pdfmetrics.registerFont(UnicodeCIDFont("HYSMyeongJo-Medium"))
FONT = "HYSMyeongJo-Medium"
GREEN = colors.HexColor("#173B32")
GREEN2 = colors.HexColor("#315C4C")
GOLD = colors.HexColor("#B89458")
PAPER = colors.HexColor("#F6F2E9")
PAPER2 = colors.HexColor("#ECE5D8")
INK = colors.HexColor("#202B27")
MUTED = colors.HexColor("#68746D")
LINE = colors.HexColor("#D9D2C5")
SOFT_GREEN = colors.HexColor("#E4ECE5")
SOFT_AMBER = colors.HexColor("#F3EBDD")
SOFT_GREY = colors.HexColor("#ECEDEA")
WHITE = colors.white

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="CoverEyebrowK", fontName=FONT, fontSize=8, leading=12, textColor=GOLD, spaceAfter=12))
styles.add(ParagraphStyle(name="CoverTitleK", fontName=FONT, fontSize=30, leading=43, textColor=WHITE, spaceAfter=12))
styles.add(ParagraphStyle(name="CoverSubK", fontName=FONT, fontSize=12, leading=20, textColor=colors.HexColor("#DCE4DC")))
styles.add(ParagraphStyle(name="EyebrowK", fontName=FONT, fontSize=7.5, leading=11, textColor=GOLD, spaceAfter=5))
styles.add(ParagraphStyle(name="TitleK", fontName=FONT, fontSize=23, leading=31, textColor=GREEN, spaceAfter=7))
styles.add(ParagraphStyle(name="SubTitleK", fontName=FONT, fontSize=10, leading=16, textColor=GREEN2, spaceAfter=12))
styles.add(ParagraphStyle(name="BodyK", fontName=FONT, fontSize=9.2, leading=16.5, textColor=INK, spaceAfter=8))
styles.add(ParagraphStyle(name="BodySmallK", fontName=FONT, fontSize=7.5, leading=12, textColor=MUTED, spaceAfter=4))
styles.add(ParagraphStyle(name="ChapterK", fontName=FONT, fontSize=16, leading=23, textColor=GREEN, spaceBefore=5, spaceAfter=7))
styles.add(ParagraphStyle(name="SummaryK", fontName=FONT, fontSize=10, leading=17, textColor=GREEN2, spaceAfter=10))
styles.add(ParagraphStyle(name="CardTitleK", fontName=FONT, fontSize=8.5, leading=13, textColor=GREEN))
styles.add(ParagraphStyle(name="CardBodyK", fontName=FONT, fontSize=7.4, leading=12, textColor=INK))
styles.add(ParagraphStyle(name="QuoteK", fontName=FONT, fontSize=11, leading=18, textColor=GREEN))
styles.add(ParagraphStyle(name="QuestionK", fontName=FONT, fontSize=9, leading=15, textColor=GREEN))
styles.add(ParagraphStyle(name="TableK", fontName=FONT, fontSize=7.2, leading=11, textColor=INK))
styles.add(ParagraphStyle(name="TableHeadK", fontName=FONT, fontSize=7.4, leading=11, textColor=GREEN))
styles.add(ParagraphStyle(name="CenterK", fontName=FONT, fontSize=8, leading=12, textColor=GREEN, alignment=TA_CENTER))

def P(value, style="BodyK"):
    return Paragraph(escape(str(value or "")).replace("\n", "<br/>"), styles[style])

def status_text(value):
    return {"linked": "근거 연결", "partial": "일부 근거", "missing": "근거 부족",
            "source_available": "근거 연결", "partial_source": "일부 근거", "needs_source": "근거 부족"}.get(value, str(value))

def status_bg(value):
    if value in ("linked", "source_available"):
        return SOFT_GREEN
    if value in ("partial", "partial_source"):
        return SOFT_AMBER
    return SOFT_GREY

def card(title, body, bg=SOFT_GREEN, width=150):
    t = Table([[P(title, "CardTitleK")], [P(body, "CardBodyK")]], colWidths=[width])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0,0), (-1,-1), bg),
        ("BOX", (0,0), (-1,-1), 0.5, LINE),
        ("LEFTPADDING", (0,0), (-1,-1), 9),
        ("RIGHTPADDING", (0,0), (-1,-1), 9),
        ("TOPPADDING", (0,0), (-1,0), 8),
        ("BOTTOMPADDING", (0,-1), (-1,-1), 9),
        ("TOPPADDING", (0,1), (-1,1), 4),
    ]))
    return t

def on_page(canvas, doc):
    canvas.saveState()
    w, h = A4
    if doc.page == 1:
        canvas.setFillColor(GREEN)
        canvas.rect(0, 0, w, h, fill=1, stroke=0)
        canvas.setStrokeColor(GOLD)
        canvas.setLineWidth(0.8)
        cx, cy = w - 100, h - 150
        for radius in (66, 49, 32):
            canvas.circle(cx, cy, radius, stroke=1, fill=0)
        canvas.line(cx-70, cy, cx+70, cy)
        canvas.line(cx, cy-70, cx, cy+70)
    else:
        canvas.setFillColor(PAPER)
        canvas.rect(0, 0, w, h, fill=1, stroke=0)
        canvas.setStrokeColor(LINE)
        canvas.setLineWidth(0.45)
        canvas.line(43, h-34, w-43, h-34)
        canvas.line(43, 34, w-43, 34)
        canvas.setFillColor(MUTED)
        canvas.setFont(FONT, 6.5)
        canvas.drawString(43, h-25, "MYEONGHA  /  DOYOON")
        canvas.drawString(43, 21, "가상 명식 기반 내부 시제품 · 공식 발급 및 판매 아님")
        canvas.drawRightString(w-43, 21, str(doc.page-1))
    canvas.restoreState()

def add_pair_chart(story, pair):
    charts = pair.get("charts", [])
    if len(charts) != 2:
        return
    cells = []
    for chart in charts:
        role = "본인" if chart.get("role") == "self" else "상대방"
        pillars = chart.get("pillars", {})
        row = [P(role, "CardTitleK")]
        for slot, label in (("year","연"),("month","월"),("day","일"),("hour","시")):
            item = pillars.get(slot, {})
            value = item.get("value", "미확정") if item.get("status") == "resolved" else "미확정"
            row.append(P(label + "주<br/><b>" + escape(str(value)) + "</b>", "CenterK"))
        cells.append(row)
    t = Table(cells, colWidths=[48, 91, 91, 91, 91], rowHeights=[42,42])
    t.setStyle(TableStyle([
        ("BACKGROUND",(0,0),(-1,-1),SOFT_GREEN),
        ("GRID",(0,0),(-1,-1),0.45,LINE),
        ("VALIGN",(0,0),(-1,-1),"MIDDLE"),
        ("LEFTPADDING",(0,0),(-1,-1),5),
        ("RIGHTPADDING",(0,0),(-1,-1),5),
        ("TOPPADDING",(0,0),(-1,-1),5),
        ("BOTTOMPADDING",(0,0),(-1,-1),5),
    ]))
    story.extend([P("두 사람의 명식", "ChapterK"), t, Spacer(1, 10)])
    units = pair.get("units", [])
    if units:
        story.append(P("두 명식에서 확인된 관계 구조", "ChapterK"))
        rows = [[P("관찰 항목", "TableHeadK"), P("원자료 설명", "TableHeadK")]]
        for unit in units:
            rows.append([P(unit.get("ruleId",""), "TableK"), P(unit.get("paragraph",""), "TableK")])
        table = Table(rows, colWidths=[130, 370], repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND",(0,0),(-1,0),PAPER2),
            ("GRID",(0,0),(-1,-1),0.35,LINE),
            ("VALIGN",(0,0),(-1,-1),"TOP"),
            ("LEFTPADDING",(0,0),(-1,-1),7),
            ("RIGHTPADDING",(0,0),(-1,-1),7),
            ("TOPPADDING",(0,0),(-1,-1),7),
            ("BOTTOMPADDING",(0,0),(-1,-1),7),
        ]))
        story.append(table)

def build_customer(data):
    customer_id = data["id"]
    path = OUT / (customer_id + ".pdf")
    doc = BaseDocTemplate(str(path), pagesize=A4, leftMargin=48, rightMargin=48, topMargin=52, bottomMargin=48,
                          title="도윤의 인연과 관계 해설서 " + customer_id)
    frame = Frame(48, 48, A4[0]-96, A4[1]-100, leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0, id="main")
    doc.addPageTemplates([PageTemplate(id="all", frames=[frame], onPage=on_page)])
    story = [
        Spacer(1, 125),
        P("MYEONGHA  /  DOYOON RELATIONSHIP SERIES", "CoverEyebrowK"),
        P("인연과 관계를<br/>읽는 시간", "CoverTitleK"),
        P("도윤이 당신의 명식과 관계의 구조를 살펴봅니다.", "CoverSubK"),
        Spacer(1, 45),
        P(" · ".join(p["title"] for p in data["products"]), "CoverSubK"),
        Spacer(1, 150),
        P("가상 명식 기반 내부 시제품  /  " + customer_id, "CoverEyebrowK"),
        PageBreak(),
        P("YOUR RELATIONSHIP MAP", "EyebrowK"),
        P("이번 해설의 구성", "TitleK"),
        P("아래 표시는 실제 계산 자료가 각 주제의 해설에 연결된 정도입니다. 점수나 사람의 행동을 예측하는 지표가 아닙니다.", "BodyK"),
    ]
    topic_states = data.get("topicStates", {})
    if topic_states:
        labels = {"interpersonal.benefactor":"귀인", "interpersonal.support":"인복",
                  "interpersonal.cooperate":"협력", "interpersonal.compete":"경쟁"}
        row = [card(labels.get(k,k), status_text(v), status_bg(v), 112) for k,v in topic_states.items()]
        while len(row) < 4:
            row.append(card("추가 항목", "구매 구성에 없음", SOFT_GREY, 112))
        t = Table([row[:4]], colWidths=[120,120,120,120])
        t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LEFTPADDING",(0,0),(-1,-1),0),("RIGHTPADDING",(0,0),(-1,-1),5)]))
        story.extend([t, Spacer(1, 16)])
    summary_rows = [[P("구매 상품", "TableHeadK"), P("연결", "TableHeadK"), P("일부 연결", "TableHeadK"), P("근거 부족", "TableHeadK")]]
    for product in data["products"]:
        cov = product.get("coverage", {})
        summary_rows.append([
            P(product.get("title",""), "TableK"),
            P(cov.get("linkedChapters",0), "TableK"),
            P(cov.get("partialChapters",0), "TableK"),
            P(cov.get("missingChapters",0), "TableK")
        ])
    st = Table(summary_rows, colWidths=[240,85,85,85], repeatRows=1)
    st.setStyle(TableStyle([
        ("BACKGROUND",(0,0),(-1,0),PAPER2),("GRID",(0,0),(-1,-1),0.35,LINE),
        ("VALIGN",(0,0),(-1,-1),"MIDDLE"),("LEFTPADDING",(0,0),(-1,-1),7),
        ("RIGHTPADDING",(0,0),(-1,-1),7),("TOPPADDING",(0,0),(-1,-1),7),("BOTTOMPADDING",(0,0),(-1,-1),7)
    ]))
    story.extend([st, Spacer(1, 14)])
    pair = data.get("pair")
    if pair:
        add_pair_chart(story, pair)
    for product in data["products"]:
        story.extend([PageBreak(), P(product["title"] + "  /  DOYOON", "EyebrowK"),
                      P(product["title"], "TitleK"),
                      P("구매한 상품의 범위에 해당하는 해설입니다. 다른 상품의 내용은 포함하지 않습니다.", "SubTitleK")])
        if product.get("route") == "pair" and product.get("pair"):
            add_pair_chart(story, product["pair"])
        source_map = product.get("sourceMap", [])
        source_by_id = {x.get("id"):x for x in source_map if x.get("id")}
        for section in product["sections"]:
            coverage = section.get("coverage", "linked")
            story.append(KeepTogether([
                P(section["title"], "ChapterK"),
                P(section.get("summary",""), "SummaryK"),
            ]))
            for paragraph in section.get("paragraphs", []):
                story.append(P(paragraph, "BodyK"))
            quote = Table([[P("도윤의 한마디", "CardTitleK")],[P(section.get("keyPoint",""), "QuoteK")]], colWidths=[490])
            quote.setStyle(TableStyle([
                ("BACKGROUND",(0,0),(-1,-1),PAPER2),("BOX",(0,0),(-1,-1),0.45,LINE),
                ("LEFTPADDING",(0,0),(-1,-1),11),("RIGHTPADDING",(0,0),(-1,-1),11),
                ("TOPPADDING",(0,0),(-1,0),7),("BOTTOMPADDING",(0,0),(-1,0),3),
                ("TOPPADDING",(0,1),(-1,1),3),("BOTTOMPADDING",(0,1),(-1,1),9)
            ]))
            story.extend([quote, Spacer(1,7)])
            question = Table([[P("생각해 볼 질문", "CardTitleK")],[P(section.get("reflectionQuestion",""), "QuestionK")]], colWidths=[490])
            question.setStyle(TableStyle([
                ("BACKGROUND",(0,0),(-1,-1),SOFT_GREEN),("BOX",(0,0),(-1,-1),0.45,LINE),
                ("LEFTPADDING",(0,0),(-1,-1),11),("RIGHTPADDING",(0,0),(-1,-1),11),
                ("TOPPADDING",(0,0),(-1,0),7),("BOTTOMPADDING",(0,0),(-1,0),3),
                ("TOPPADDING",(0,1),(-1,1),3),("BOTTOMPADDING",(0,1),(-1,1),9)
            ]))
            story.extend([question, Spacer(1,12)])
            map_row = source_by_id.get(section.get("id"), {})
            if map_row:
                note = "자료 상태: " + status_text(coverage) + " · 연결된 자료 그룹: " + ", ".join(section.get("sourceGroups",[]))
                story.append(P(note, "BodySmallK"))
            story.append(HRFlowable(width="100%", thickness=0.35, color=LINE, spaceBefore=3, spaceAfter=10))
    doc.build(story)
    return path

manifest = json.loads((OUT / "manifest.json").read_text(encoding="utf-8"))
if manifest.get("customersCompleted") != 8 or manifest.get("status") != "complete":
    raise SystemExit("EIGHT_CUSTOMER_GENERATION_INCOMPLETE")
outputs = []
for customer_file in sorted(OUT.glob("D0[1-8].json")):
    data = json.loads(customer_file.read_text(encoding="utf-8"))
    pdf = build_customer(data)
    outputs.append({"customerId":data["id"],"pdf":pdf.name,"bytes":pdf.stat().st_size})
summary = {"customers":len(outputs),"pdfs":outputs}
(OUT / "pdf-summary.json").write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding="utf-8")
print(json.dumps(summary,ensure_ascii=False))
