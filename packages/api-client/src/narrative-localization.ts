import { NARRATIVE_SPECIALTIES, narrativeLanguageIndex, type NarrativeSpecialty } from './saju-narrative-surface.js';
const ui = new Map<string, readonly string[]>([
  [
    "구매 완료",
    [
      "Purchased",
      "購入済み",
      "已購買",
      "已购买"
    ]
  ],
  [
    "생성 준비",
    [
      "Preparing",
      "生成準備中",
      "準備生成",
      "准备生成"
    ]
  ],
  [
    "생성 요청 접수",
    [
      "Request received",
      "生成リクエスト受付済み",
      "已接收生成請求",
      "已接收生成请求"
    ]
  ],
  [
    "해설 생성 중",
    [
      "Generating reading",
      "解説を生成中",
      "正在生成解讀",
      "正在生成解读"
    ]
  ],
  [
    "결과 확인 중",
    [
      "Checking result",
      "結果を確認中",
      "正在確認結果",
      "正在确认结果"
    ]
  ],
  [
    "열람 가능",
    [
      "Ready to read",
      "閲覧可能",
      "可閱讀",
      "可阅读"
    ]
  ],
  [
    "재시도 가능",
    [
      "Retry available",
      "再試行可能",
      "可重試",
      "可重试"
    ]
  ],
  [
    "확인이 필요한 문제",
    [
      "Needs review",
      "確認が必要な問題",
      "需要確認的問題",
      "需要确认的问题"
    ]
  ],
  [
    "생성 실패",
    [
      "Generation failed",
      "生成失敗",
      "生成失敗",
      "生成失败"
    ]
  ],
  [
    "권한 없음",
    [
      "Access denied",
      "アクセス権限なし",
      "無存取權限",
      "无访问权限"
    ]
  ],
  [
    "열람 권한을 확인할 수 없습니다.",
    [
      "Unable to verify reading access.",
      "閲覧権限を確認できません。",
      "無法確認閱讀權限。",
      "无法确认阅读权限。"
    ]
  ],
  [
    "해설을 불러오지 못했습니다.",
    [
      "Unable to load the reading.",
      "解説を読み込めませんでした。",
      "無法載入解讀。",
      "无法加载解读。"
    ]
  ],
  [
    "요청을 확인하지 못했습니다. 구매권은 보존됩니다.",
    [
      "Unable to confirm the request. Your purchase remains valid.",
      "リクエストを確認できませんでした。購入権限は保持されます。",
      "無法確認請求，購買權限仍保留。",
      "无法确认请求，购买权限仍保留。"
    ]
  ],
  [
    "분야별 해설",
    [
      "Specialist reading",
      "分野別解説",
      "分領域解讀",
      "分领域解读"
    ]
  ],
  [
    "기본 해설",
    [
      "Base reading",
      "基本解説",
      "基本解讀",
      "基本解读"
    ]
  ],
  [
    "심화 해설",
    [
      "Advanced reading",
      "詳細解説",
      "進階解讀",
      "进阶解读"
    ]
  ],
  [
    "로그인이 필요합니다.",
    [
      "Sign-in required.",
      "ログインが必要です。",
      "請先登入。",
      "请先登录。"
    ]
  ],
  [
    "로그인",
    [
      "Sign in",
      "ログイン",
      "登入",
      "登录"
    ]
  ],
  [
    "확인 중",
    [
      "Checking",
      "確認中",
      "確認中",
      "确认中"
    ]
  ],
  [
    "정보를 불러오지 못했습니다.",
    [
      "Unable to load information.",
      "情報を読み込めませんでした。",
      "無法載入資訊。",
      "无法加载信息。"
    ]
  ],
  [
    "다시 시도",
    [
      "Try again",
      "再試行",
      "重試",
      "重试"
    ]
  ],
  [
    "해설 읽기",
    [
      "Read",
      "解説を読む",
      "閱讀解讀",
      "阅读解读"
    ]
  ],
  [
    "해설 생성 요청",
    [
      "Generate reading",
      "解説を生成する",
      "生成解讀",
      "生成解读"
    ]
  ],
  [
    "내 해설 보관함",
    [
      "My readings",
      "マイ解説",
      "我的解讀",
      "我的解读"
    ]
  ],
  [
    "당신의 삶을 읽는 아홉 가지 시선",
    [
      "Nine perspectives on your life",
      "人生を読み解く九つの視点",
      "解讀人生的九種視角",
      "解读人生的九种视角"
    ]
  ],
  [
    "전문 분야를 선택하고, 나만의 해설을 기록으로 남기세요.",
    [
      "Choose a specialty and keep your personal reading.",
      "専門分野を選び、自分だけの解説を記録に残しましょう。",
      "選擇專業領域，保存您的個人解讀。",
      "选择专业领域，保存您的个人解读。"
    ]
  ],
  [
    "해설 메뉴",
    [
      "Reading menu",
      "解説メニュー",
      "解讀選單",
      "解读菜单"
    ]
  ],
  [
    "전문 분야",
    [
      "Specialties",
      "専門分野",
      "專業領域",
      "专业领域"
    ]
  ],
  [
    "기존 기록",
    [
      "Previous records",
      "既存の記録",
      "既有紀錄",
      "既有记录"
    ]
  ],
  [
    "내 사주",
    [
      "My Saju",
      "マイ四柱推命",
      "我的四柱命理",
      "我的四柱命理"
    ]
  ],
  [
    "상품 상태를 불러오지 못했습니다.",
    [
      "Unable to load product status.",
      "商品状態を読み込めませんでした。",
      "無法載入商品狀態。",
      "无法加载商品状态。"
    ]
  ],
  [
    "구매 가능",
    [
      "Available to purchase",
      "購入可能",
      "可購買",
      "可购买"
    ]
  ],
  [
    "제공 준비 중",
    [
      "Coming soon",
      "提供準備中",
      "準備提供",
      "准备提供"
    ]
  ],
  [
    "기간별 운세",
    [
      "Periodic readings",
      "期間別運勢",
      "期間運勢",
      "期间运势"
    ]
  ],
  [
    "올해의 운세",
    [
      "This year's fortune",
      "今年の運勢",
      "今年運勢",
      "今年运势"
    ]
  ],
  [
    "이달의 운세",
    [
      "This month's fortune",
      "今月の運勢",
      "本月運勢",
      "本月运势"
    ]
  ],
  [
    "독립 기본 해설 · 7개 구성",
    [
      "Independent base reading · 7 sections",
      "独立した基本解説・7項目",
      "獨立基本解讀・7 個部分",
      "独立基本解读・7 个部分"
    ]
  ],
  [
    "가격 및 판매 준비 중",
    [
      "Pricing and sales in preparation",
      "価格・販売準備中",
      "價格及銷售準備中",
      "价格及销售准备中"
    ]
  ],
  [
    "기본 해설 구성",
    [
      "Base reading contents",
      "基本解説の構成",
      "基本解讀內容",
      "基本解读内容"
    ]
  ],
  [
    "출생 정보 및 구매 상태",
    [
      "Birth details and purchase status",
      "出生情報と購入状況",
      "出生資料及購買狀態",
      "出生资料及购买状态"
    ]
  ],
  [
    "발급된 해설서가 있습니다.",
    ["Your reading is ready.", "発行済みの鑑定書があります。", "您已有已發行的解讀。", "您已有已发行的解读。"]
  ],
  [
    "출생 정보를 등록해 주세요.",
    ["Please add your birth information.", "出生情報を登録してください。", "請登錄出生資料。", "请登记出生资料。"]
  ],
  [
    "저장된 출생 정보 확인 완료",
    [
      "Saved birth details confirmed",
      "保存済み出生情報を確認済み",
      "已確認儲存的出生資料",
      "已确认保存的出生资料"
    ]
  ],
  [
    "출생 정보가 필요합니다.",
    [
      "Birth details required.",
      "出生情報が必要です。",
      "需要出生資料。",
      "需要出生资料。"
    ]
  ],
  [
    "시간 정보 없음",
    [
      "Time unknown",
      "時刻不明",
      "時間不詳",
      "时间不详"
    ]
  ],
  [
    "출생 정보 확인",
    [
      "Review birth details",
      "出生情報を確認",
      "確認出生資料",
      "确认出生资料"
    ]
  ],
  [
    "출생 정보 등록",
    [
      "Add birth details",
      "出生情報を登録",
      "登錄出生資料",
      "登记出生资料"
    ]
  ],
  [
    "구매한 해설이 있습니다.",
    [
      "You have a purchased reading.",
      "購入済みの解説があります。",
      "您已有購買的解讀。",
      "您已有购买的解读。"
    ]
  ],
  [
    "구매 전",
    [
      "Not purchased",
      "未購入",
      "尚未購買",
      "尚未购买"
    ]
  ],
  [
    "현재 구매할 수 없습니다.",
    [
      "Not available for purchase.",
      "現在購入できません。",
      "目前無法購買。",
      "目前无法购买。"
    ]
  ],
  [
    "신규 상품 판매 및 해설 발급은 준비 중입니다.",
    [
      "New product sales and reading issuance are in preparation.",
      "新商品の販売と解説発行は準備中です。",
      "新商品銷售及解讀發行準備中。",
      "新商品销售及解读发行准备中。"
    ]
  ],
  [
    "심화 챕터",
    [
      "Advanced chapters",
      "詳細チャプター",
      "進階章節",
      "进阶章节"
    ]
  ],
  [
    "현재 제공하지 않음",
    [
      "Not currently offered",
      "現在提供していません",
      "目前不提供",
      "目前不提供"
    ]
  ],
  [
    "궁합 · 두 사람의 출생 정보 필요",
    [
      "Compatibility · birth details for two people required",
      "相性・二人の出生情報が必要",
      "合盤・需要兩人的出生資料",
      "合盘・需要两人的出生资料"
    ]
  ],
  [
    "구매한 전문 해설이 없습니다.",
    [
      "No purchased specialist readings.",
      "購入済みの専門解説はありません。",
      "尚無購買的專業解讀。",
      "尚无购买的专业解读。"
    ]
  ],
  [
    "기존 해설 및 기록",
    [
      "Previous readings and records",
      "既存の解説と記録",
      "既有解讀及紀錄",
      "既有解读及记录"
    ]
  ],
  [
    "이전에 구매한 해설은 기존 기록에서 그대로 열람할 수 있습니다.",
    [
      "Previously purchased readings remain available in your records.",
      "以前に購入した解説は既存の記録から閲覧できます。",
      "先前購買的解讀仍可在既有紀錄中閱讀。",
      "先前购买的解读仍可在既有记录中阅读。"
    ]
  ],
  [
    "기존 기록 열기",
    [
      "Open previous records",
      "既存の記録を開く",
      "開啟既有紀錄",
      "打开既有记录"
    ]
  ],
  [
    "목차",
    [
      "Contents",
      "目次",
      "目錄",
      "目录"
    ]
  ],
  [
    "전체 해설 읽기",
    [
      "Read full reading",
      "解説全文を読む",
      "閱讀完整解讀",
      "阅读完整解读"
    ]
  ],
  [
    "보관함으로 돌아가기",
    [
      "Back to my readings",
      "マイ解説に戻る",
      "返回我的解讀",
      "返回我的解读"
    ]
  ],
  [
    "기록",
    [
      "Records",
      "記録",
      "紀錄",
      "记录"
    ]
  ]
]);
const chapters = new Map<string, readonly string[]>([
  [
    "wealth.acquire",
    [
      "Acquiring wealth",
      "財の獲得",
      "財富取得",
      "财富获取"
    ]
  ],
  [
    "wealth.accumulate",
    [
      "Building wealth",
      "蓄財",
      "累積財富",
      "积累财富"
    ]
  ],
  [
    "wealth.manage",
    [
      "Asset management",
      "資産管理",
      "資產管理",
      "资产管理"
    ]
  ],
  [
    "wealth.invest",
    [
      "Investment tendencies",
      "投資傾向",
      "投資傾向",
      "投资倾向"
    ]
  ],
  [
    "career.aptitude",
    [
      "Career aptitude",
      "職業適性",
      "職業適性",
      "职业适性"
    ]
  ],
  [
    "career.employment",
    [
      "Employment",
      "就職",
      "就業",
      "就业"
    ]
  ],
  [
    "career.change",
    [
      "Career change",
      "転職",
      "轉職",
      "转职"
    ]
  ],
  [
    "career.promotion",
    [
      "Promotion",
      "昇進",
      "升遷",
      "晋升"
    ]
  ],
  [
    "career.honor",
    [
      "Honor and social status",
      "名誉と社会的地位",
      "名譽及社會地位",
      "名誉及社会地位"
    ]
  ],
  [
    "business.aptitude",
    [
      "Business aptitude",
      "事業適性",
      "經商適性",
      "经商适性"
    ]
  ],
  [
    "business.start",
    [
      "Starting a business",
      "起業",
      "創業",
      "创业"
    ]
  ],
  [
    "business.manage",
    [
      "Business management",
      "経営",
      "經營",
      "经营"
    ]
  ],
  [
    "business.partner",
    [
      "Business partnerships",
      "共同経営",
      "合夥",
      "合伙"
    ]
  ],
  [
    "business.expand",
    [
      "Business expansion",
      "事業拡大",
      "事業擴張",
      "事业扩张"
    ]
  ],
  [
    "romance.new",
    [
      "New connections",
      "新しい出会い",
      "新緣分",
      "新缘分"
    ]
  ],
  [
    "romance.develop",
    [
      "Relationship development",
      "関係の発展",
      "關係發展",
      "关系发展"
    ]
  ],
  [
    "romance.reunion",
    [
      "Reunion",
      "復縁",
      "復合",
      "复合"
    ]
  ],
  [
    "interpersonal.benefactor",
    [
      "Benefactors",
      "貴人",
      "貴人",
      "贵人"
    ]
  ],
  [
    "interpersonal.support",
    [
      "Interpersonal support",
      "人からの支援",
      "人際助力",
      "人际助力"
    ]
  ],
  [
    "interpersonal.cooperate",
    [
      "Cooperation",
      "協力",
      "合作",
      "合作"
    ]
  ],
  [
    "interpersonal.compete",
    [
      "Competition",
      "競争",
      "競爭",
      "竞争"
    ]
  ],
  [
    "marriage.spouse",
    [
      "Spouse structure",
      "配偶者の構造",
      "伴侶結構",
      "伴侣结构"
    ]
  ],
  [
    "marriage.timing",
    [
      "Marriage timing",
      "結婚運",
      "婚姻運勢",
      "婚姻运势"
    ]
  ],
  [
    "marriage.conjugal",
    [
      "Marital relationship",
      "夫婦関係",
      "夫妻關係",
      "夫妻关系"
    ]
  ],
  [
    "family.parents",
    [
      "Parents",
      "両親",
      "父母",
      "父母"
    ]
  ],
  [
    "family.siblings",
    [
      "Siblings",
      "兄弟姉妹",
      "兄弟姊妹",
      "兄弟姐妹"
    ]
  ],
  [
    "family.children",
    [
      "Children",
      "子ども",
      "子女",
      "子女"
    ]
  ],
  [
    "family.relations",
    [
      "Family relationships",
      "家族関係",
      "家庭關係",
      "家庭关系"
    ]
  ],
  [
    "health.historical",
    [
      "Traditional constitution concepts",
      "伝統的な体質概念",
      "傳統體質概念",
      "传统体质概念"
    ]
  ],
  [
    "health.balance",
    [
      "Saju balance structure",
      "命理学的な均衡構造",
      "命理平衡結構",
      "命理平衡结构"
    ]
  ],
  [
    "health.time",
    [
      "Changes over time",
      "時期ごとの変化",
      "時期變化",
      "时期变化"
    ]
  ],
  [
    "academic.learning",
    [
      "Learning tendencies",
      "学習傾向",
      "學習傾向",
      "学习倾向"
    ]
  ],
  [
    "academic.exam",
    [
      "Examinations",
      "試験",
      "考試",
      "考试"
    ]
  ],
  [
    "academic.admission",
    [
      "Further education",
      "進学",
      "升學",
      "升学"
    ]
  ],
  [
    "academic.major",
    [
      "Academic major aptitude",
      "専攻適性",
      "專業適性",
      "专业适性"
    ]
  ]
]);
const descriptions = new Map<string, readonly string[]>([
  [
    "wealth",
    [
      "収入・蓄財・資産管理の流れ",
      "收入、累積財富與資產管理",
      "收入、积累财富与资产管理"
    ]
  ],
  [
    "business",
    [
      "事業の基盤・拡大・リスク管理",
      "事業基礎、擴張與風險管理",
      "事业基础、扩张与风险管理"
    ]
  ],
  [
    "career",
    [
      "職業適性・成長・転機",
      "職業適性、成長及轉換時機",
      "职业适性、成长及转换时机"
    ]
  ],
  [
    "academic",
    [
      "学習の方向性と試験準備の流れ",
      "學習方向與考試準備",
      "学习方向与考试准备"
    ]
  ],
  [
    "romance",
    [
      "出会い・愛情表現・関係の流れ",
      "緣分、情感表達及關係發展",
      "缘分、情感表达及关系发展"
    ]
  ],
  [
    "marriage",
    [
      "配偶者と結婚生活の構造",
      "伴侶與婚姻生活結構",
      "伴侣与婚姻生活结构"
    ]
  ],
  [
    "interpersonal",
    [
      "社会的関係・対立・協力",
      "社會關係、衝突及合作",
      "社会关系、冲突及合作"
    ]
  ],
  [
    "family",
    [
      "家族構成員と関係の流れ",
      "家庭成員及關係發展",
      "家庭成员及关系发展"
    ]
  ],
  [
    "health",
    [
      "生活リズムと健康傾向（医学的診断ではありません）",
      "生活節奏與健康傾向（非醫療診斷）",
      "生活节奏与健康倾向（非医疗诊断）"
    ]
  ]
]);
const v11Ui = new Map<string,readonly string[]>(Object.entries({
 "V1.1 \u00b7 Preview only": [
  "V1.1 \u00b7 \ubbf8\ub9ac\ubcf4\uae30 \uc804\uc6a9",
  "V1.1 \u00b7 Preview only",
  "V1.1 \u00b7 \u30d7\u30ec\u30d3\u30e5\u30fc\u5c02\u7528",
  "V1.1 \u00b7 \u50c5\u4f9b\u9810\u89bd",
  "V1.1 \u00b7 \u4ec5\u4f9b\u9884\u89c8"
 ],
 "V1 \u00b7 Existing record": [
  "V1 \u00b7 \uae30\uc874 \uae30\ub85d",
  "V1 \u00b7 Existing record",
  "V1 \u00b7 \u65e2\u5b58\u306e\u8a18\u9332",
  "V1 \u00b7 \u65e2\u6709\u7d00\u9304",
  "V1 \u00b7 \u65e2\u6709\u8bb0\u5f55"
 ],
 "Bounded support": [
  "\uc81c\ud55c \ubc94\uc704 \uc9c0\uc6d0",
  "Bounded support",
  "\u9650\u5b9a\u7bc4\u56f2\u306e\u5bfe\u5fdc",
  "\u9650\u5b9a\u7bc4\u570d\u652f\u63f4",
  "\u9650\u5b9a\u8303\u56f4\u652f\u6301"
 ],
 "Source state: established": [
  "\uc6d0\ubcf8 \uc0c1\ud0dc: \uc131\ub9bd",
  "Source state: established",
  "\u539f\u672c\u72b6\u614b\uff1a\u6210\u7acb",
  "\u539f\u59cb\u72c0\u614b\uff1a\u6210\u7acb",
  "\u539f\u59cb\u72b6\u6001\uff1a\u6210\u7acb"
 ],
 "Source state: limited": [
  "\uc6d0\ubcf8 \uc0c1\ud0dc: \uc81c\ud55c",
  "Source state: limited",
  "\u539f\u672c\u72b6\u614b\uff1a\u9650\u5b9a",
  "\u539f\u59cb\u72c0\u614b\uff1a\u6709\u9650",
  "\u539f\u59cb\u72b6\u6001\uff1a\u6709\u9650"
 ],
 "Source state: conditional": [
  "\uc6d0\ubcf8 \uc0c1\ud0dc: \uc870\uac74\ubd80",
  "Source state: conditional",
  "\u539f\u672c\u72b6\u614b\uff1a\u6761\u4ef6\u4ed8\u304d",
  "\u539f\u59cb\u72c0\u614b\uff1a\u6709\u689d\u4ef6",
  "\u539f\u59cb\u72b6\u6001\uff1a\u6709\u6761\u4ef6"
 ],
 "Source state: conflicted": [
  "\uc6d0\ubcf8 \uc0c1\ud0dc: \uc0c1\ucda9",
  "Source state: conflicted",
  "\u539f\u672c\u72b6\u614b\uff1a\u76f8\u53cd",
  "\u539f\u59cb\u72c0\u614b\uff1a\u76f8\u4e92\u885d\u7a81",
  "\u539f\u59cb\u72b6\u6001\uff1a\u76f8\u4e92\u51b2\u7a81"
 ],
 "Source state: conditional_or_conflicted": [
  "\uc6d0\ubcf8 \uc0c1\ud0dc: \uc870\uac74\ubd80 \ub610\ub294 \uc0c1\ucda9",
  "Source state: conditional or conflicted",
  "\u539f\u672c\u72b6\u614b\uff1a\u6761\u4ef6\u4ed8\u304d\u307e\u305f\u306f\u76f8\u53cd",
  "\u539f\u59cb\u72c0\u614b\uff1a\u6709\u689d\u4ef6\u6216\u885d\u7a81",
  "\u539f\u59cb\u72b6\u6001\uff1a\u6709\u6761\u4ef6\u6216\u51b2\u7a81"
 ],
 "Source state: mixed": [
  "\uc6d0\ubcf8 \uc0c1\ud0dc: \ud63c\uc7ac",
  "Source state: mixed",
  "\u539f\u672c\u72b6\u614b\uff1a\u6df7\u5728",
  "\u539f\u59cb\u72c0\u614b\uff1a\u6df7\u5408",
  "\u539f\u59cb\u72b6\u6001\uff1a\u6df7\u5408"
 ],
 "Source state: not_established": [
  "\uc6d0\ubcf8 \uc0c1\ud0dc: \ubd88\uc131\ub9bd",
  "Source state: not established",
  "\u539f\u672c\u72b6\u614b\uff1a\u4e0d\u6210\u7acb",
  "\u539f\u59cb\u72c0\u614b\uff1a\u672a\u6210\u7acb",
  "\u539f\u59cb\u72b6\u6001\uff1a\u672a\u6210\u7acb"
 ],
 "Source state: withheld": [
  "\uc6d0\ubcf8 \uc0c1\ud0dc: \ud310\ub2e8 \uc720\ubcf4",
  "Source state: withheld",
  "\u539f\u672c\u72b6\u614b\uff1a\u5224\u65ad\u4fdd\u7559",
  "\u539f\u59cb\u72c0\u614b\uff1a\u66ab\u7de9\u5224\u65b7",
  "\u539f\u59cb\u72b6\u6001\uff1a\u6682\u7f13\u5224\u65ad"
 ],
 "Source state: missing": [
  "\uc6d0\ubcf8 \uc0c1\ud0dc: \uadfc\uac70 \ubd80\uc871",
  "Source state: missing evidence",
  "\u539f\u672c\u72b6\u614b\uff1a\u6839\u62e0\u4e0d\u8db3",
  "\u539f\u59cb\u72c0\u614b\uff1a\u4f9d\u64da\u4e0d\u8db3",
  "\u539f\u59cb\u72b6\u6001\uff1a\u4f9d\u636e\u4e0d\u8db3"
 ],
 "Subject to counterpart": [
  "\ubcf8\uc778 \u2192 \uc0c1\ub300\ubc29",
  "Subject to counterpart",
  "\u672c\u4eba \u2192 \u76f8\u624b",
  "\u672c\u4eba \u2192 \u5c0d\u65b9",
  "\u672c\u4eba \u2192 \u5bf9\u65b9"
 ],
 "Counterpart to subject": [
  "\uc0c1\ub300\ubc29 \u2192 \ubcf8\uc778",
  "Counterpart to subject",
  "\u76f8\u624b \u2192 \u672c\u4eba",
  "\u5c0d\u65b9 \u2192 \u672c\u4eba",
  "\u5bf9\u65b9 \u2192 \u672c\u4eba"
 ],
 "Evidence references": [
  "\uadfc\uac70 \ucc38\uc870",
  "Evidence references",
  "\u6839\u62e0\u53c2\u7167",
  "\u4f9d\u64da\u53c3\u7167",
  "\u4f9d\u636e\u53c2\u7167"
 ],
 "Access is no longer available.": [
  "\uc5f4\ub78c \uad8c\ud55c\uc774 \ub354 \uc774\uc0c1 \uc720\ud6a8\ud558\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4.",
  "Access is no longer available.",
  "\u95b2\u89a7\u6a29\u9650\u304c\u7121\u52b9\u306b\u306a\u308a\u307e\u3057\u305f\u3002",
  "\u95b1\u89bd\u6b0a\u9650\u5df2\u5931\u6548\u3002",
  "\u9605\u8bfb\u6743\u9650\u5df2\u5931\u6548\u3002"
 ],
 "Consent action failed.": [
  "\ub3d9\uc758 \ucc98\ub9ac\uc5d0 \uc2e4\ud328\ud588\uc2b5\ub2c8\ub2e4.",
  "Consent action failed.",
  "\u540c\u610f\u51e6\u7406\u306b\u5931\u6557\u3057\u307e\u3057\u305f\u3002",
  "\u540c\u610f\u8655\u7406\u5931\u6557\u3002",
  "\u540c\u610f\u5904\u7406\u5931\u8d25\u3002"
 ],
 "Synthetic counterpart consent": [
  "\uaca9\ub9ac \ud14c\uc2a4\ud2b8 \uc0c1\ub300\ubc29 \ub3d9\uc758",
  "Synthetic counterpart consent",
  "\u9694\u96e2\u30c6\u30b9\u30c8\u306e\u76f8\u624b\u306e\u540c\u610f",
  "\u9694\u96e2\u6e2c\u8a66\u7684\u5c0d\u65b9\u540c\u610f",
  "\u9694\u79bb\u6d4b\u8bd5\u7684\u5bf9\u65b9\u540c\u610f"
 ],
 "Romantic partner \u00b7 two existing birth revisions \u00b7 preview only": [
  "\uc5f0\uc778 \uad00\uacc4 \u00b7 \ub4f1\ub85d\ub41c \ub450 \uba85\uc2dd \u00b7 \ubbf8\ub9ac\ubcf4\uae30 \uc804\uc6a9",
  "Romantic partner \u00b7 two existing birth revisions \u00b7 preview only",
  "\u604b\u4eba\u95a2\u4fc2 \u00b7 \u767b\u9332\u6e08\u307f\u306e\u4e8c\u3064\u306e\u547d\u5f0f \u00b7 \u30d7\u30ec\u30d3\u30e5\u30fc\u5c02\u7528",
  "\u6200\u4eba\u95dc\u4fc2 \u00b7 \u5df2\u767b\u9304\u7684\u5169\u500b\u547d\u76e4 \u00b7 \u50c5\u4f9b\u9810\u89bd",
  "\u604b\u4eba\u5173\u7cfb \u00b7 \u5df2\u767b\u8bb0\u7684\u4e24\u4e2a\u547d\u76d8 \u00b7 \u4ec5\u4f9b\u9884\u89c8"
 ],
 "Accept synthetic pair invitation": [
  "\uaca9\ub9ac \ud14c\uc2a4\ud2b8 \uc591\uc790 \ucd08\ub300 \ub3d9\uc758",
  "Accept synthetic pair invitation",
  "\u9694\u96e2\u30c6\u30b9\u30c8\u306e\u76f8\u6027\u62db\u5f85\u306b\u540c\u610f",
  "\u63a5\u53d7\u9694\u96e2\u6e2c\u8a66\u7684\u96d9\u4eba\u9080\u8acb",
  "\u63a5\u53d7\u9694\u79bb\u6d4b\u8bd5\u7684\u53cc\u4eba\u9080\u8bf7"
 ],
 "Revoke synthetic pair consent": [
  "\uaca9\ub9ac \ud14c\uc2a4\ud2b8 \uc591\uc790 \ub3d9\uc758 \ud68c\uc218",
  "Revoke synthetic pair consent",
  "\u9694\u96e2\u30c6\u30b9\u30c8\u306e\u76f8\u6027\u540c\u610f\u3092\u64a4\u56de",
  "\u64a4\u56de\u9694\u96e2\u6e2c\u8a66\u7684\u96d9\u4eba\u540c\u610f",
  "\u64a4\u56de\u9694\u79bb\u6d4b\u8bd5\u7684\u53cc\u4eba\u540c\u610f"
 ],
 "Purchase pair preview \u00b7 romantic partner": [
  "\uc591\uc790 \ubbf8\ub9ac\ubcf4\uae30 \uad6c\ub9e4 \u00b7 \uc5f0\uc778 \uad00\uacc4",
  "Purchase pair preview \u00b7 romantic partner",
  "\u76f8\u6027\u30d7\u30ec\u30d3\u30e5\u30fc\u8cfc\u5165 \u00b7 \u604b\u4eba\u95a2\u4fc2",
  "\u8cfc\u8cb7\u96d9\u4eba\u9810\u89bd \u00b7 \u6200\u4eba\u95dc\u4fc2",
  "\u8d2d\u4e70\u53cc\u4eba\u9884\u89c8 \u00b7 \u604b\u4eba\u5173\u7cfb"
 ],
 "Isolated purchase failed.": [
  "\uaca9\ub9ac \uad6c\ub9e4 \uac80\uc99d\uc5d0 \uc2e4\ud328\ud588\uc2b5\ub2c8\ub2e4.",
  "Isolated purchase failed.",
  "\u9694\u96e2\u8cfc\u5165\u306e\u691c\u8a3c\u306b\u5931\u6557\u3057\u307e\u3057\u305f\u3002",
  "\u9694\u96e2\u8cfc\u8cb7\u9a57\u8b49\u5931\u6557\u3002",
  "\u9694\u79bb\u8d2d\u4e70\u9a8c\u8bc1\u5931\u8d25\u3002"
 ],
 "Rehearsal purchase (no payment)": [
  "\ud14c\uc2a4\ud2b8 \uad6c\ub9e4 (\uc2e4\uc81c \uacb0\uc81c \uc5c6\uc74c)",
  "Rehearsal purchase (no payment)",
  "\u30c6\u30b9\u30c8\u8cfc\u5165\uff08\u5b9f\u969b\u306e\u6c7a\u6e08\u306a\u3057\uff09",
  "\u6e2c\u8a66\u8cfc\u8cb7\uff08\u4e0d\u5be6\u969b\u4ed8\u6b3e\uff09",
  "\u6d4b\u8bd5\u8d2d\u4e70\uff08\u4e0d\u5b9e\u9645\u4ed8\u6b3e\uff09"
 ],
 "Rehearsal chapter purchase": [
  "\uc2ec\ud654 \ucc55\ud130 \ud14c\uc2a4\ud2b8 \uad6c\ub9e4",
  "Rehearsal chapter purchase",
  "\u8a73\u7d30\u7ae0\u306e\u30c6\u30b9\u30c8\u8cfc\u5165",
  "\u9032\u968e\u7ae0\u7bc0\u6e2c\u8a66\u8cfc\u8cb7",
  "\u8fdb\u9636\u7ae0\u8282\u6d4b\u8bd5\u8d2d\u4e70"
 ],
 "Source text \u00b7 Korean": [
  "\uc6d0\ubcf8 \ubb38\uad6c \u00b7 \ud55c\uad6d\uc5b4",
  "Source text \u00b7 Korean",
  "\u539f\u672c\u6587\u8a00 \u00b7 \u97d3\u56fd\u8a9e",
  "\u539f\u59cb\u6587\u5b57 \u00b7 \u97d3\u6587",
  "\u539f\u59cb\u6587\u5b57 \u00b7 \u97e9\u6587"
 ],
 "Preview content is in Korean.": [
  "\ubbf8\ub9ac\ubcf4\uae30 \ubcf8\ubb38\uc740 \ud55c\uad6d\uc5b4\uc785\ub2c8\ub2e4.",
  "Preview content is in Korean.",
  "\u30d7\u30ec\u30d3\u30e5\u30fc\u672c\u6587\u306f\u97d3\u56fd\u8a9e\u3067\u3059\u3002",
  "\u9810\u89bd\u5167\u6587\u70ba\u97d3\u6587\u3002",
  "\u9884\u89c8\u6b63\u6587\u4e3a\u97e9\u6587\u3002"
 ]
}));
export function narrativeUiCopy(source:string,locale:string,fallback:(source:string)=>string) {
 const v11=v11Ui.get(source)?.[narrativeLanguageIndex(locale)-2];if(v11)return v11;
 const index=narrativeLanguageIndex(locale)-3;
 return index<0?source:ui.get(source)?.[index]??fallback(source);
}
export function narrativeChapterCopy(id:string,title:string,locale:string) {
 const index=narrativeLanguageIndex(locale)-3;
 return index<0?title:chapters.get(id)?.[index]??title;
}
export function narrativeDescription(id:NarrativeSpecialty,locale:string) {
 const row=NARRATIVE_SPECIALTIES.find(r=>r[0]===id);
 const index=narrativeLanguageIndex(locale);
 return index===2?row?.[7]??'':index===3?row?.[8]??'':descriptions.get(id)?.[index-4]??row?.[8]??'';
}
