// Daily zodiac guidance v1. Based on v0.1 research: 60 daily stem-branch dates x 12 birth-year branches.
// Only the existing chart's resolved year branch may identify the zodiac. This is cultural,
// general-interest advice, not a personal prediction or an additional birth-date calculator.
const BRANCHES = ['자','축','인','묘','진','사','오','미','신','유','술','해'] as const;
const HANJA = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'] as const;
const STEMS = ['갑','을','병','정','무','기','경','신','임','계'] as const;
const STEM_ELEMENTS = ['목','화','토','금','수'] as const;
const THEME_NAMES = ["익숙한 방식 점검","조율","수용·준비","정리·한계 설정","제약·속도 조정","변경·대안","전달·확인","기여·배분","현상 유지·분담"] as const;
const LOCALES = ['ko-KR','en-US','ja-JP','zh-TW','zh-CN'] as const;
type Branch = typeof BRANCHES[number];
const ZODIAC_NAMES = [
  [
    "쥐띠",
    "Rat",
    "ねずみ年",
    "鼠",
    "鼠"
  ],
  [
    "소띠",
    "Ox",
    "うし年",
    "牛",
    "牛"
  ],
  [
    "호랑이띠",
    "Tiger",
    "とら年",
    "虎",
    "虎"
  ],
  [
    "토끼띠",
    "Rabbit",
    "うさぎ年",
    "兔",
    "兔"
  ],
  [
    "용띠",
    "Dragon",
    "たつ年",
    "龍",
    "龙"
  ],
  [
    "뱀띠",
    "Snake",
    "へび年",
    "蛇",
    "蛇"
  ],
  [
    "말띠",
    "Horse",
    "うま年",
    "馬",
    "马"
  ],
  [
    "양띠",
    "Goat",
    "ひつじ年",
    "羊",
    "羊"
  ],
  [
    "원숭이띠",
    "Monkey",
    "さる年",
    "猴",
    "猴"
  ],
  [
    "닭띠",
    "Rooster",
    "とり年",
    "雞",
    "鸡"
  ],
  [
    "개띠",
    "Dog",
    "いぬ年",
    "狗",
    "狗"
  ],
  [
    "돼지띠",
    "Pig",
    "いのしし年",
    "豬",
    "猪"
  ]
] as const;

// Rows: daily branch (자..해); columns: confirmed birth-year branch (자..해).
// The theme priority is explicit from research v0.1: union/conflict/harm/same branch, then five-element relation.
// 0 familiar practice, 1 coordination, 2 receiving/preparing, 3 prioritize/limit, 4 pacing,
// 5 alternatives, 6 communication/checking, 7 contribution/distribution, 8 maintenance/shared roles.
const THEMES: readonly (readonly number[])[] = [
  [0,1,2,2,3,4,5,6,7,7,3,8],
  [1,0,3,3,8,7,6,5,2,2,8,4],
  [7,4,0,8,4,6,2,4,5,3,4,1],
  [7,4,8,0,6,2,2,4,3,5,1,7],
  [4,8,3,6,0,7,7,8,2,1,5,4],
  [3,2,6,7,2,0,8,2,1,4,2,5],
  [5,6,7,7,2,8,0,1,4,4,2,3],
  [6,5,3,3,8,7,1,0,2,2,8,4],
  [2,7,5,4,7,1,3,7,0,8,7,6],
  [2,7,4,5,1,3,3,7,8,0,6,2],
  [4,8,3,1,5,7,7,8,2,6,0,4],
  [8,3,1,2,3,5,4,3,6,7,3,0]
];

// Stable, research-neutral editorial variation. Each day's signs sharing a theme get
// different copy. Rotation across the 12-day cycle avoids adjacent-day duplicates.
const VARIANTS: readonly (readonly number[])[] = [
  [0,1,2,3,3,0,1,2,3,0,0,0],
  [2,1,0,1,1,0,3,2,3,0,2,1],
  [1,2,2,2,3,0,0,0,3,1,1,3],
  [2,3,3,3,1,1,2,1,2,0,0,3],
  [0,0,3,2,0,3,0,1,2,1,1,1],
  [0,3,3,0,0,1,1,1,2,1,2,2],
  [3,0,1,2,1,2,2,3,2,3,3,1],
  [1,0,2,3,3,2,0,3,1,2,0,3],
  [2,3,1,0,0,1,3,1,0,0,2,2],
  [3,0,1,2,2,0,1,2,1,1,3,0],
  [2,2,1,3,3,1,2,3,0,0,2,3],
  [3,2,0,1,3,0,3,1,1,2,0,3]
];

// A sign/day theme provides the first sentence, localized consistently.
const COPY: readonly (readonly (readonly string[])[])[] = [
  [
    ["평소 잘하던 일도 처음 보는 마음으로 손볼 때입니다.","Take a fresh look at what you already do well.","得意なことにも新鮮な目で向き合うときです。","即使已經擅長的事，也適合用新眼光檢視。","即使已经擅长的事，也适合用新眼光检视。"],
    ["불편했던 생활 습관을 손볼 만한 날입니다.","Choose one inconvenient habit to adjust today.","日々の習慣で不便だった点を一つ見直しましょう。","從日常習慣中找出一處不方便的地方加以調整。","从日常习惯中找出一处不方便的地方加以调整。"],
    ["새 방법을 찾기 전에 지금 쓰는 방법부터 점검할 일입니다.","Examine your current approach before seeking a new one.","新しい方法を探す前に、今のやり方を確かめましょう。","在尋找新方法之前，先檢視現有做法。","在寻找新方法之前，先检视现有做法。"],
    ["자주 쓰는 물건이나 메모가 제자리에 있는지 확인할 때입니다.","Check whether things or notes you often use have lost their place.","よく使う物やメモがいつもの場所にあるか確かめましょう。","看看常用物品或筆記有沒有放錯位置。","看看常用物品或笔记有没有放错位置。"]
  ],
  [
    ["서두르기보다 주위와 보조를 맞추는 쪽에 무게를 둘 날입니다.","Today favors keeping pace with others rather than rushing.","急ぐより周囲と歩調を合わせることを重視したい日です。","今天更適合與身邊的人步調一致，而非一味追趕。","今天更适合与身边的人步调一致，而非一味追赶。"],
    ["함께할 일은 각자의 가능한 시간부터 맞추는 편이 낫습니다.","For a shared task, compare everyone's availability first.","一緒に取り組むことがあれば、お互いの都合を先に合わせましょう。","若有共同要做的事，先協調彼此的時間。","若有共同要做的事，先协调彼此的时间。"],
    ["작은 의견 차이는 옳고 그름보다 이유를 살필 때입니다.","For a minor disagreement, ask about each person's reasons rather than deciding who is right.","小さな意見の違いは、どちらが正しいかより理由を聞いてみましょう。","遇到小分歧時，先問問各自的理由，不急著分對錯。","遇到小分歧时，先问问各自的理由，不急着分对错。"],
    ["양쪽이 편한 조건을 하나씩 내놓으면 어떨까요.","When making plans, let everyone suggest one practical condition.","約束を決めるときは、双方が無理なく守れる条件を一つずつ出しましょう。","安排約定時，讓雙方各提出一項方便的條件。","安排约定时，让双方各提出一项方便的条件。"]
  ],
  [
    ["새 일을 서둘러 잡기보다 한발 앞서 준비하는 데 뜻을 둘 때입니다.","Focus on preparing ahead rather than rushing into something new.","新しいことに急いで飛び込むより、一歩先の準備に力を入れるときです。","與其匆忙展開新事，更適合提早準備。","与其匆忙展开新事，更适合提早准备。"],
    ["앞으로 필요한 물건이나 자료를 미리 살필 만한 날입니다.","Take time to look through the things or materials you will need next.","これから必要になる物や資料をあらかじめ確認しておきましょう。","不妨先看看接下來需要的用品或資料。","不妨先看看接下来需要的用品或资料。"],
    ["다른 사람의 제안에도 참고할 만한 대목이 있는지 귀 기울일 때입니다.","Listen for useful ideas in someone else's suggestion.","人の提案に参考になる部分がないか耳を傾けましょう。","留意別人的提議中是否有值得參考之處。","留意别人的提议中是否有值得参考之处。"],
    ["새 일을 시작하기 전 필요한 순서를 간단히 적어둘 일입니다.","Before starting something new, outline the necessary steps.","新しいことを始める前に必要な手順を簡単に書き出しましょう。","開始新事情前，簡單列出必要步驟。","开始新事情前，简单列出必要步骤。"]
  ],
  [
    ["일과 지출 모두 욕심을 덜어내고 필요한 것에 집중할 때입니다.","With work and spending alike, focus on essentials rather than taking on more.","仕事も出費も欲張らず、必要なことに集中するときです。","工作與花費都適合減少貪多，專注必要之事。","工作与花费都适合减少贪多，专注必要之事。"],
    ["새 일을 벌이기보다 끝내지 못한 일 하나부터 정리할 때입니다.","Close one unfinished task instead of opening another.","新しいことを増やすより、終わっていない仕事を一つ片づけましょう。","與其另開新事項，不妨先收尾一件未完成的事。","与其另开新事项，不妨先收尾一件未完成的事。"],
    ["시간과 체력에 맞춰 받아들일 부탁의 범위를 정할 일입니다.","Set a limit on requests that suits your available time and energy.","時間と体力に合わせて引き受ける範囲を決めましょう。","依照時間與體力，決定能接受多少請求。","依照时间与体力，决定能接受多少请求。"],
    ["여러 생각을 한꺼번에 해결하려 하면 복잡해집니다.","Write your concerns down one at a time rather than solving them all at once.","いくつもの考えを一度に解決しようとせず、一つずつ書き出しましょう。","別想一次解決所有思緒，逐一寫下來。","别想一次解决所有思绪，逐一写下来。"]
  ],
  [
    ["마음이 급해지는 때일수록 한 박자 쉬어가는 데 뜻을 두세요.","When you feel rushed, make space for a slower moment.","気持ちが急くときほど、一拍置くことを意識しましょう。","越是心急之時，越宜留一點緩衝。","越是心急之时，越宜留一点缓冲。"],
    ["서두르고 싶은 일이 있어도 준비 상태부터 확인할 일입니다.","Before rushing into something, check how much preparation is done.","急ぎたいことがあれば準備がどこまで進んだか先に確かめましょう。","有事想快點完成時，先確認準備進度。","有事想快点完成时，先确认准备进度。"],
    ["일을 더 늘리기 전 지금의 일정을 돌아볼 필요가 있습니다.","Before adding more, check whether your current workload is manageable.","仕事を増やす前に、今の予定が無理のないものか考えましょう。","增加事項之前，先看看目前的行程能否負荷。","增加事项之前，先看看目前的行程能否负荷。"],
    ["급한 마음에 대충 지나치는 대목이 없는지 살필 때입니다.","Take time to notice details you might overlook when in a hurry.","急いで見落としそうな点がないか確かめる日にしましょう。","不妨留心匆忙時容易忽略的細節。","不妨留心匆忙时容易忽略的细节。"]
  ],
  [
    ["한 길을 고집하기보다 다른 선택도 열어두면 좋을 날입니다.","It is a day to keep alternatives open instead of insisting on one route.","一つの道にこだわらず別の選択肢も残しておきたい日です。","今天不必執著一條路，留些其他選擇更合適。","今天不必执着一条路，留些其他选择更合适。"],
    ["약속 시간이나 이동 순서가 바뀐다면 관련자에게 먼저 알리세요.","If a meeting time or route must change, let those involved know first.","約束の時間や移動の順番を変える必要があれば、関係者に先に伝えましょう。","若需更改約定時間或行程順序，先通知相關的人。","若需更改约定时间或行程顺序，先通知相关的人。"],
    ["막혔던 일을 같은 방식으로 밀어붙일 이유는 없습니다.","If something has stalled, rethink the method instead of pushing it the same way.","進まないことを同じ方法で押し通すより、取り組み方を見直しましょう。","若事情卡住，與其硬照原方法推進，不如檢視做法。","若事情卡住，与其硬照原方法推进，不如检视做法。"],
    ["이미 정한 계획에도 선택지를 하나 더 남겨둘 만합니다.","Leave an additional option in plans you have already made.","すでに決めた計画にも、もう一つの選択肢を残しておきましょう。","已安排的計畫也可以多留一個選項。","已安排的计划也可以多留一个选项。"]
  ],
  [
    ["가까운 사이일수록 말하지 않아도 알겠지 하는 마음은 잠시 내려놓을 때입니다.","Even with those close to you, set aside the assumption that they already know.","親しい間柄でも、言わなくても分かるはずという思い込みを手放すときです。","即使關係親近，也適合放下不用說對方就明白的假設。","即使关系亲近，也适合放下不用说对方就明白的假设。"],
    ["전해야 할 이야기는 핵심부터 차분히 정리할 때입니다.","Organize the key points of what you need to communicate.","伝えるべきことは要点から落ち着いて整理しましょう。","先冷靜整理要傳達的重點。","先冷静整理要传达的重点。"],
    ["애매하게 들은 이야기는 추측보다 직접 묻는 편이 낫습니다.","If something you heard was unclear, ask directly rather than guessing.","曖昧な話を聞いたら、推測するより直接尋ねましょう。","若聽到模糊的消息，直接詢問比猜測更合適。","若听到模糊的消息，直接询问比猜测更合适。"],
    ["함께 진행하는 일은 변경된 내용을 제때 알리는 것이 중요합니다.","For a shared task, communicate changes without delay.","共同で進めることは、変更があれば早めに共有しましょう。","共同進行的事情若有變動，及時告知較合適。","共同进行的事情若有变动，及时告知较合适。"]
  ],
  [
    ["혼자 빛나기보다 나눌 수 있는 몫을 찾는 데 뜻을 두세요.","Look for a contribution you can share rather than trying to shine alone.","一人で目立つより、分かち合える役割を探しましょう。","比起獨自發光，更可尋找能分享的貢獻。","比起独自发光，更可寻找能分享的贡献。"],
    ["함께 쓰는 시간이나 자원은 공평한 분배가 중요합니다.","Consider how to share time or resources fairly.","時間や物を一緒に使うなら、公平な分け方を考えましょう。","若共用時間或資源，想想公平分配的方法。","若共用时间或资源，想想公平分配的方法。"],
    ["자신이 잘하는 일 중 다른 사람과 나눌 만한 것을 떠올릴 때입니다.","Think about whether a skill you have would be useful to someone else.","自分の得意なことの中に、人と分かち合えるものがないか考えましょう。","想想自己的長處中，有沒有適合與他人分享的部分。","想想自己的长处中，有没有适合与他人分享的部分。"],
    ["남는 자료나 경험은 필요한 곳에 쓸 수 있도록 정리할 일입니다.","Organize spare materials or useful experience so they can be shared if needed.","余っている資料や経験があれば、必要なときに渡せるよう整理しておきましょう。","若有剩餘資料或有用經驗，整理好以便需要時分享。","若有剩余资料或有用经验，整理好以便需要时分享。"]
  ],
  [
    ["새로운 변화를 만들기보다 지금 이어지는 일을 지키는 쪽이 어울립니다.","Rather than creating change, tend to the work already moving along.","新しい変化を作るより、続いていることを大切にするのが似合います。","與其刻意創造新變化，更適合維持目前的進度。","与其刻意创造新变化，更适合维持目前的进度。"],
    ["계속해 온 일을 한 번 더 확인하고 다음 순서를 정할 일입니다.","Review the work you have been doing and set out the next steps.","続けてきた作業をもう一度確認し、次の手順を整理しましょう。","再確認一直在做的事，整理下一個步驟。","再确认一直在做的事，整理下一个步骤。"],
    ["함께 맡은 일이 고르게 배분되어 있는지 돌아볼 필요가 있습니다.","Check whether shared responsibilities are distributed evenly.","共同で引き受けたことが均等に分かれているか確かめましょう。","看看共同承擔的事情是否分配均衡。","看看共同承担的事情是否分配均衡。"],
    ["평소 지키던 약속이나 생활 리듬을 유지할 만한 날입니다.","Keep your usual commitments or daily rhythm today.","いつもの約束や生活のリズムを保って一日を過ごしましょう。","維持平常的約定與生活節奏度過一天。","维持平常的约定与生活节奏度过一天。"]
  ]
];

// The day stem's element supplies a secondary, editorial-only context, never a different theme.
// The five contexts are: wood (planning/learning), fire (expression/dialogue), earth (time/resources),
// metal (clear boundaries/priorities), water (reflection/checking). These are authored presentation motifs,
// not independently validated causal rules or predictions.
const ELEMENT_CONTEXT: readonly (readonly (readonly string[])[])[] = [
  [
    ["배우고 싶은 작은 습관이 있다면 먼저 기록해 두세요.","Note one small habit you would like to learn.","身につけたい小さな習慣があれば書き留めましょう。","若有想培養的小習慣，先記下即可。","若有想培养的小习惯，先记下即可。"],
    ["불편했던 대목은 평소 함께하는 사람과 가볍게 이야기해도 좋습니다.","Discuss what has felt inconvenient with someone who shares your routine.","不便だった点は、普段一緒に過ごす人と軽く話してみてもよいでしょう。","不方便的地方不妨和日常相處的人聊一聊。","不方便的地方不妨和日常相处的人聊一聊。"],
    ["자주 쓰는 물건이나 생활 순서를 한 가지씩 정돈하세요.","Put one regularly used item or daily step in order.","よく使う物や生活の手順を一つずつ整えましょう。","整理一件常用物品或一個日常步驟即可。","整理一件常用物品或一个日常步骤即可。"],
    ["잘되는 부분은 남기고 불필요한 단계만 덜어내도 됩니다.","Keep what works and remove only unnecessary steps.","うまくいっている部分は残し、余分な手順だけ省きましょう。","保留順手的部分，只省去多餘步驟。","保留顺手的部分，只省去多余步骤。"],
    ["오늘의 기록을 돌아보고 한 가지 수정할 점을 찾아보세요.","Look back at today's notes and identify one adjustment.","今日の記録を振り返り、改善点を一つ探しましょう。","回顧今天的記錄，找出一項可調整之處。","回顾今天的记录，找出一项可调整之处。"]
  ],
  [
    ["함께 할 일을 시작하기 전 각자 기대하는 바를 적어보세요.","Before beginning together, note what each person expects.","一緒に始める前に、それぞれの期待を書き出しましょう。","共同開始前，先記下各自的期待。","共同开始前，先记下各自的期待。"],
    ["서로의 의견은 말로 확인하되 먼저 상대의 이유를 듣는 편이 낫습니다.","Discuss your views, but hear the other person's reasons first.","考えを言葉で確かめつつ、相手の理由を先に聞きましょう。","用言語確認彼此想法，但先聽對方的理由。","用言语确认彼此想法，但先听对方的理由。"],
    ["시간과 맡을 몫을 서로 감당할 수 있는 범위에서 맞추세요.","Agree on time and responsibilities within everyone's capacity.","時間と役割をお互いに引き受けられる範囲で合わせましょう。","在彼此能承受的範圍內協調時間與責任。","在彼此能承受的范围内协调时间与责任。"],
    ["합의한 부분과 다시 조율해야 할 부분을 따로 구분해 두면 됩니다.","Separate what is agreed from what still needs discussion.","合意した点と、調整が必要な点を分けておきましょう。","區分已達成共識與仍需協調的部分即可。","区分已达成共识与仍需协调的部分即可。"],
    ["아직 마음이 정리되지 않았다면 답을 정하기 전에 생각할 시간을 남기세요.","If you are unsure, leave time to reflect before deciding.","気持ちが整理できていなければ、決める前に考える時間を取りましょう。","若仍未想清楚，決定前先留些思考時間。","若仍未想清楚，决定前先留些思考时间。"]
  ],
  [
    ["새로 배우려는 내용 가운데 첫 단계부터 정해두면 됩니다.","Pick the first step in something you want to learn.","これから学ぶことの最初の一歩を決めましょう。","先決定想學內容的第一步即可。","先决定想学内容的第一步即可。"],
    ["이해하기 어려운 부분은 아는 사람에게 짧게 질문하세요.","Ask someone knowledgeable a brief question about what is unclear.","理解しにくい点は詳しい人に短く尋ねましょう。","不易理解的部分，可簡短請教懂的人。","不易理解的部分，可简短请教懂的人。"],
    ["실행하기 전에 필요한 자료와 시간을 손에 닿는 곳에 마련하세요.","Arrange the needed materials and time before acting.","実行する前に必要な資料と時間を用意しましょう。","行動之前，先備齊所需資料並安排時間。","行动之前，先备齐所需资料并安排时间。"],
    ["정보를 늘리기보다 꼭 필요한 내용과 출처부터 골라두세요.","Select essential information and sources before collecting more.","情報を増やすより、必要な内容と出典を先に選びましょう。","比起累積更多資訊，先挑出必要內容與來源。","比起累积更多信息，先挑出必要内容与来源。"],
    ["오늘 들은 내용을 천천히 되짚고 충분히 이해했는지 확인할 때입니다.","Review what you heard today and check that you understand it.","今日聞いた内容をゆっくり振り返り、理解できたか確認しましょう。","慢慢回顧今天聽到的內容，確認是否理解。","慢慢回顾今天听到的内容，确认是否理解。"]
  ],
  [
    ["다음에 시작할 일은 한두 단계만 메모해 두어도 충분합니다.","For the next task, outlining just one or two steps is enough.","次に始めることは、一つか二つの手順を控えるだけで十分です。","下一件事只需先記一兩個步驟。","下一件事只需先记一两个步骤。"],
    ["맡은 범위를 넘어서는 부탁에는 가능한 조건을 분명히 전하세요.","Communicate your limits clearly when a request exceeds your capacity.","引き受けられる範囲を超える頼み事には、できる条件を明確に伝えましょう。","面對超出負荷的請求，清楚說明自己能做到的範圍。","面对超出负荷的请求，清楚说明自己能做到的范围。"],
    ["오늘 쓸 수 있는 시간과 체력을 먼저 살펴보면 됩니다.","Start by checking your available time and energy.","今日使える時間と体力をまず確かめましょう。","先看看今天可用的時間與體力即可。","先看看今天可用的时间与体力即可。"],
    ["우선순위가 낮은 일은 오늘 목록에서 잠시 빼두세요.","Set lower-priority items aside from today's list.","優先度が低いことは今日の一覧から一旦外しましょう。","把優先度較低的事暫時從今日清單移開。","把优先度较低的事暂时从今日清单移开。"],
    ["아직 판단하기 어려운 일은 생각할 시간을 남겨두는 편이 낫습니다.","Leave room to reflect on anything you cannot yet judge.","まだ判断しにくいことは考える時間を残しておきましょう。","難以判斷的事，不妨先留些思考時間。","难以判断的事，不妨先留些思考时间。"]
  ],
  [
    ["새 계획을 더하려면 기존 일정에 들어갈 자리가 있는지 먼저 확인하세요.","Before adding a plan, check whether it fits your existing schedule.","新しい予定を加えるなら、今の予定に余裕があるか先に確かめましょう。","增添新計畫之前，先確認目前行程是否容得下。","增添新计划之前，先确认目前行程是否容得下。"],
    ["서두르게 만든 사정이 있다면 약속 상대와 시간을 다시 맞춰도 좋습니다.","If something is making you rush, renegotiate timing with those involved.","急ぐ事情があるなら、相手と時間を調整し直してもよいでしょう。","若因某些情況而匆忙，可與相關人士重新協調時間。","若因某些情况而匆忙，可与相关人士重新协调时间。"],
    ["식사나 휴식처럼 필요한 기본 시간을 일정에서 빼지 마세요.","Do not omit basic time for meals and rest from your schedule.","食事や休憩に必要な時間を予定から削らないようにしましょう。","不要從行程中省去吃飯或休息的基本時間。","不要从行程中省去吃饭或休息的基本时间。"],
    ["당장 끝낼 일과 나중에 해도 되는 일을 분명히 나누면 됩니다.","Distinguish what must finish now from what can wait.","今終えることと、あとでよいことを分けましょう。","分清現在必須完成與可以稍後再做的事即可。","分清现在必须完成与可以稍后再做的事即可。"],
    ["급할수록 한 번 멈추고 빠뜨린 내용이 없는지 확인하세요.","When rushed, pause to check for anything overlooked.","急ぐときほど一度立ち止まり、漏れがないか確認しましょう。","越是急忙，越可停一下確認有無遺漏。","越是急忙，越可停一下确认有无遗漏。"]
  ],
  [
    ["새로 시도할 방법은 작은 단계 하나부터 마련하면 됩니다.","Prepare one modest step for a new approach.","新しく試す方法は小さな一歩から用意しましょう。","新方法先從一個小步驟準備即可。","新方法先从一个小步骤准备即可。"],
    ["진행 방식이 바뀐다면 관련된 사람과 변경 내용을 이야기하세요.","When the approach changes, discuss the changes with those involved.","進め方が変わるなら関係する人に変更内容を話しましょう。","做法改變時，與相關人士說明變更內容。","做法改变时，与相关人士说明变更内容。"],
    ["이미 쓸 수 있는 물건이나 시간부터 다시 배치해도 좋습니다.","Start by rearranging the time or materials already available.","使える物や時間を配分し直すところから始めてもよいでしょう。","可先重新安排已可利用的時間或物品。","可先重新安排已可利用的时间或物品。"],
    ["바꿀 수 있는 부분과 고정된 조건을 분명히 구분할 일입니다.","Clearly separate flexible parts from fixed conditions.","変えられる部分と固定された条件を分けておきましょう。","明確區分可調整的部分與固定條件。","明确区分可调整的部分与固定条件。"],
    ["여러 선택지를 차분히 비교하고 결정은 나중에 내려도 늦지 않습니다.","Compare the options calmly; there is time to decide later.","選択肢を落ち着いて比較し、決定はあとにしても遅くありません。","冷靜比較各項選擇，稍後再決定也不遲。","冷静比较各项选择，稍后再决定也不迟。"]
  ],
  [
    ["앞으로 할 이야기는 미리 핵심을 메모해 두어도 좋습니다.","Note the main points of an upcoming conversation in advance.","これから話すことの要点を先に書き留めてもよいでしょう。","即將進行的談話，可事先記下重點。","即将进行的谈话，可事先记下重点。"],
    ["말을 주고받을 때는 짧고 분명하게 표현하고 상대의 반응도 확인하세요.","Speak briefly and clearly, and check the other person's response.","短く明確に伝え、相手の反応も確かめましょう。","簡短清楚地表達，也留意對方的回應。","简短清楚地表达，也留意对方的回应。"],
    ["공동 일정과 맡은 몫은 서로 확인할 수 있게 기록해 두세요.","Record shared schedules and duties for everyone to check.","共同の予定と役割を互いに確認できるよう記録しましょう。","把共同行程及各自責任記下，以便互相確認。","把共同行程及各自责任记下，以便互相确认。"],
    ["확인된 내용과 추측은 분명히 나누어 전달할 일입니다.","Make a clear distinction between confirmed facts and guesses.","確認済みのことと推測を明確に分けて伝えましょう。","傳達時清楚區分已確認內容和推測。","传达时清楚区分已确认内容和推测。"],
    ["이해가 잘되지 않는 말은 곧바로 해석하기보다 다시 물어보는 편이 좋습니다.","When words are unclear, ask again rather than interpreting them immediately.","分かりにくい言葉はすぐ解釈せず、改めて尋ねましょう。","聽不明白的話，不妨再問而不急著解讀。","听不明白的话，不妨再问而不急着解读。"]
  ],
  [
    ["배운 내용 중 함께 나눌 만한 한 가지를 골라두세요.","Choose one useful thing you have learned to share.","学んだことから分かち合えるものを一つ選びましょう。","從學過的內容挑出一項值得分享的事。","从学过的内容挑出一项值得分享的事。"],
    ["도움을 제안할 때는 상대가 원하는 것을 먼저 물어보면 됩니다.","Ask what the other person needs before offering help.","手伝いを申し出るときは、相手の希望を先に尋ねましょう。","提議幫忙前，先詢問對方需要什麼即可。","提议帮忙前，先询问对方需要什么即可。"],
    ["함께 쓸 시간이나 물건을 공평하게 나누는 데 마음을 쓰세요.","Give thought to a fair division of shared time or materials.","共同で使う時間や物を公平に分けることを意識しましょう。","留意共同時間或物品的公平分配。","留意共同时间或物品的公平分配。"],
    ["도울 수 있는 범위를 분명히 정하고 과한 부담은 피하세요.","Set a clear limit on the help you can offer and avoid overburdening yourself.","手伝える範囲を決め、無理な負担は避けましょう。","明確訂出能提供的幫助範圍，避免負擔過重。","明确订出能提供的帮助范围，避免负担过重。"],
    ["필요한 도움인지 생각해 보고 여유가 있는 만큼만 나누어도 좋습니다.","Consider what help is needed and share only what you can spare.","必要な助けかを考え、余裕のある分だけ分けてもよいでしょう。","考慮是否是所需幫助，分享有餘力的部分即可。","考虑是否是所需帮助，分享有余力的部分即可。"]
  ],
  [
    ["이어가는 일의 다음 단계만 가볍게 계획해 두세요.","Briefly plan only the next step of ongoing work.","続けていることの次の手順だけ軽く予定を立てましょう。","簡單規劃持續事項的下一個步驟即可。","简单规划持续事项的下一个步骤即可。"],
    ["함께 맡은 일은 지금의 진행 상황을 서로 알려주세요.","Share the current progress of work you have taken on together.","共同で引き受けたことの進み具合を共有しましょう。","互相告知共同承擔事項的目前進度。","互相告知共同承担事项的目前进度。"],
    ["평소 생활 리듬과 맡은 몫이 균형을 이루는지 확인할 일입니다.","Check whether your usual routine and responsibilities are balanced.","普段の生活リズムと役割のバランスを確かめましょう。","確認平日生活節奏與責任是否均衡。","确认平日生活节奏与责任是否均衡。"],
    ["각자 맡은 범위를 정리하고 필요 없는 절차는 덜어내도 됩니다.","Clarify each person's responsibilities and remove unnecessary steps.","各自の役割を整理し、不要な手順は省いてもかまいません。","整理各自責任範圍，省去不必要的步驟即可。","整理各自责任范围，省去不必要的步骤即可。"],
    ["지금까지의 흐름을 돌아보며 조용히 마무리할 일을 골라보세요.","Look back at your progress and choose something to finish quietly.","ここまでの流れを振り返り、落ち着いて終えることを選びましょう。","回顧一直以來的進展，選一項平靜收尾的事。","回顾一直以来的进展，选一项平静收尾的事。"]
  ]
];

const MS_PER_DAY = 86_400_000;
const KST_OFFSET = 9 * 60 * 60 * 1000;
// Verified KASI calendar anchor: 2026-12-26 is 갑술. 술 is index 10.
const ANCHOR_ORDINAL = Math.floor(Date.UTC(2026, 11, 26) / MS_PER_DAY);
const mod = (n: number, m: number): number => ((n % m) + m) % m;

function branchIndex(branch: unknown): number {
  if (typeof branch !== 'string') return -1;
  const ko = BRANCHES.findIndex(item => item === branch);
  return ko >= 0 ? ko : HANJA.findIndex(item => item === branch);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Accept only a resolved year-pillar fact supplied by the existing Saju chart. */
export function resolvedZodiacBranchV1(pillar: unknown): Branch | null {
  if (!isRecord(pillar) || pillar.status !== 'resolved' || !isRecord(pillar.value) || !isRecord(pillar.value.branch)) return null;
  const branch = pillar.value.branch;
  const index = branchIndex(branch.value);
  if (index < 0) return null;
  if (branch.hanja !== undefined && HANJA[index] !== branch.hanja) return null;
  return BRANCHES[index] ?? null;
}

/** Research trace: the 60-day cycle is explicit, while the interpretation theme stays within the v0.1 12x12 table. */
export function dailyZodiacResearchFactsV1(branch: unknown, now = new Date()): Readonly<{
  date: string; birthBranch: Branch; dayStem: typeof STEMS[number]; dayBranch: Branch;
  ganji: string; stemElement: typeof STEM_ELEMENTS[number]; theme: typeof THEME_NAMES[number];
  themeIndex: number; dayIndex: number;
}> | null {
  const sign = branchIndex(branch);
  if (sign < 0 || !Number.isFinite(now.getTime())) return null;
  const ordinal = Math.floor((now.getTime() + KST_OFFSET) / MS_PER_DAY);
  const shifted = new Date(ordinal * MS_PER_DAY);
  if (!Number.isFinite(shifted.getTime())) return null;
  const date = shifted.toISOString().slice(0, 10);
  const dayIndex = ordinal - ANCHOR_ORDINAL + 10;
  const dayBranch = BRANCHES[mod(dayIndex, 12)]!;
  const stemIndex = mod(dayIndex, 10);
  const dayStem = STEMS[stemIndex]!;
  const themeIndex = THEMES[mod(dayIndex, 12)]![sign]!;
  return {
    date, birthBranch: BRANCHES[sign]!, dayStem, dayBranch,
    ganji: dayStem + dayBranch,
    stemElement: STEM_ELEMENTS[Math.floor(stemIndex / 2)]!,
    theme: THEME_NAMES[themeIndex]!, themeIndex, dayIndex,
  };
}

/** Stable shared result for the Korean civil date, not the device's local timezone. */
export function dailyZodiacFortuneV1(branch: unknown, locale: string, now = new Date()): Readonly<{date: string; zodiac: string; text: string}> | null {
  const facts = dailyZodiacResearchFactsV1(branch, now);
  if (!facts) return null;
  const sign = branchIndex(facts.birthBranch);
  const dayBranch = branchIndex(facts.dayBranch);
  const cycle = Math.floor(facts.dayIndex / 12);
  const firstVariant = mod(VARIANTS[dayBranch]![sign]! + cycle, 4);
  const element = STEM_ELEMENTS.indexOf(facts.stemElement);
  const localeIndex = LOCALES.findIndex(candidate => candidate === locale);
  const lang = localeIndex < 0 ? 0 : localeIndex;
  const first = COPY[facts.themeIndex]![firstVariant]![lang]!;
  const second = ELEMENT_CONTEXT[facts.themeIndex]![element]![lang]!;
  return {date: facts.date, zodiac: ZODIAC_NAMES[sign]![lang]!, text: first + ' ' + second};
}

