// Current base specialist report price (all nine domains).
export const SAJU_EDITORIAL_BASE_PRICE_KRW_V2 = 8_900;
// Relationship and compatibility are two distinct special reports, priced per purchase.
export const SAJU_EDITORIAL_PAIR_PRICE_KRW_V2 = 8_900;

// Approved customer outline: 2026-12-08. Internal engine IDs remain unchanged.
export type EditorialModeV2 = 'interpretation' | 'application' | 'advice';
export type EditorialSectionV2 = Readonly<{id:string;title:string;engineIds:readonly string[];sources:readonly string[];mode:EditorialModeV2;season?:string}>;
export type EditorialProductV2 = Readonly<{id:string;kind:'base'|'deep'|'separate';domain:string|null;character:string;title:string;engineIds:readonly string[];route:'specialist'|'seasonal'|'pair'|'temporal';sections:readonly EditorialSectionV2[]}>;
export const SAJU_EDITORIAL_PRODUCTS_V2: readonly EditorialProductV2[] = [
  {
    "id": "wealth.base",
    "kind": "base",
    "domain": "wealth",
    "character": "baekheon",
    "title": "재물운",
    "engineIds": [
      "wealth.acquire",
      "wealth.accumulate",
      "wealth.manage",
      "wealth.invest"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "wealth.base.01",
        "title": "돈복을 타고났을까?",
        "engineIds": [
          "wealth.acquire",
          "wealth.accumulate",
          "wealth.manage",
          "wealth.invest"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.base.02",
        "title": "돈은 어디에서 들어오는가",
        "engineIds": [
          "wealth.acquire"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.base.03",
        "title": "버는 돈과 남는 돈",
        "engineIds": [
          "wealth.acquire",
          "wealth.accumulate"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.base.04",
        "title": "돈이 새어나가는 곳",
        "engineIds": [
          "wealth.accumulate",
          "wealth.manage",
          "wealth.invest"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.base.05",
        "title": "당신의 특별한 돈 이야기",
        "engineIds": [
          "wealth.acquire",
          "wealth.accumulate",
          "wealth.manage",
          "wealth.invest"
        ],
        "sources": [
          "domain-judgment",
          "interactions",
          "strengths-constraints"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.base.06",
        "title": "내 인생에서 돈이 들어오는 흐름",
        "engineIds": [
          "wealth.acquire",
          "wealth.accumulate",
          "wealth.manage",
          "wealth.invest"
        ],
        "sources": [
          "dayun-changes"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.base.07",
        "title": "앞으로 12개월의 재물운",
        "engineIds": [
          "wealth.acquire",
          "wealth.accumulate",
          "wealth.manage",
          "wealth.invest"
        ],
        "sources": [
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.base.08",
        "title": "결국 돈을 남기는 사람은",
        "engineIds": [
          "wealth.acquire",
          "wealth.accumulate",
          "wealth.manage",
          "wealth.invest"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "business.base",
    "kind": "base",
    "domain": "business",
    "character": "taegyeom",
    "title": "사업운",
    "engineIds": [
      "business.aptitude",
      "business.start",
      "business.manage",
      "business.partner",
      "business.expand"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "business.base.01",
        "title": "장사할 팔자인가?",
        "engineIds": [
          "business.aptitude",
          "business.start",
          "business.manage",
          "business.partner",
          "business.expand"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.base.02",
        "title": "무엇을 팔아야 돈이 될까?",
        "engineIds": [
          "business.aptitude",
          "business.start",
          "business.manage"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.base.03",
        "title": "혼자 할까, 함께할까?",
        "engineIds": [
          "business.partner",
          "business.aptitude"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.base.04",
        "title": "사업이 흔들리는 순간",
        "engineIds": [
          "business.manage",
          "business.expand"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.base.05",
        "title": "당신 사업운의 승부처",
        "engineIds": [
          "business.aptitude",
          "business.start",
          "business.manage",
          "business.partner",
          "business.expand"
        ],
        "sources": [
          "domain-judgment",
          "interactions",
          "strengths-constraints"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.base.06",
        "title": "내 인생의 사업운은 어떻게 흘러갈까?",
        "engineIds": [
          "business.aptitude",
          "business.start",
          "business.manage",
          "business.partner",
          "business.expand"
        ],
        "sources": [
          "dayun-changes"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.base.07",
        "title": "앞으로 12개월의 사업운",
        "engineIds": [
          "business.aptitude",
          "business.start",
          "business.manage",
          "business.partner",
          "business.expand"
        ],
        "sources": [
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.base.08",
        "title": "오래가는 사업을 하려면",
        "engineIds": [
          "business.aptitude",
          "business.start",
          "business.manage",
          "business.partner",
          "business.expand"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "career.base",
    "kind": "base",
    "domain": "career",
    "character": "yeoul",
    "title": "직업운",
    "engineIds": [
      "career.aptitude",
      "career.employment",
      "career.change",
      "career.promotion",
      "career.honor"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "career.base.01",
        "title": "타고난 일복은 어떨까?",
        "engineIds": [
          "career.aptitude",
          "career.employment",
          "career.change",
          "career.promotion",
          "career.honor"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.base.02",
        "title": "당신이 가진 무기",
        "engineIds": [
          "career.aptitude"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.base.03",
        "title": "직장이라는 세상에서",
        "engineIds": [
          "career.employment",
          "career.promotion",
          "career.honor"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.base.04",
        "title": "일이 뜻대로 풀리지 않을 때",
        "engineIds": [
          "career.change",
          "career.employment",
          "career.promotion"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.base.05",
        "title": "나만의 직업 이야기",
        "engineIds": [
          "career.aptitude",
          "career.employment",
          "career.change",
          "career.promotion",
          "career.honor"
        ],
        "sources": [
          "domain-judgment",
          "interactions",
          "strengths-constraints"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.base.06",
        "title": "내 직업 인생의 큰 흐름",
        "engineIds": [
          "career.aptitude",
          "career.employment",
          "career.change",
          "career.promotion",
          "career.honor"
        ],
        "sources": [
          "dayun-changes"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.base.07",
        "title": "앞으로 12개월의 직업운",
        "engineIds": [
          "career.aptitude",
          "career.employment",
          "career.change",
          "career.promotion",
          "career.honor"
        ],
        "sources": [
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.base.08",
        "title": "어떤 길을 선택해야 할까?",
        "engineIds": [
          "career.aptitude",
          "career.employment",
          "career.change",
          "career.promotion",
          "career.honor"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "academic.base",
    "kind": "base",
    "domain": "academic",
    "character": "mira",
    "title": "학업·진로운",
    "engineIds": [
      "academic.learning",
      "academic.exam",
      "academic.admission",
      "academic.major"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "academic.base.01",
        "title": "나는 공부에 어떤 소질이 있을까?",
        "engineIds": [
          "academic.learning",
          "academic.exam",
          "academic.admission",
          "academic.major"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.base.02",
        "title": "나에게 맞는 공부법",
        "engineIds": [
          "academic.learning"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.base.03",
        "title": "배운 것을 내 것으로 만드는 힘",
        "engineIds": [
          "academic.learning",
          "academic.major"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.base.04",
        "title": "시험에서 발휘되는 나의 강점",
        "engineIds": [
          "academic.exam"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.base.05",
        "title": "어떤 분야를 공부하면 좋을까?",
        "engineIds": [
          "academic.admission",
          "academic.major"
        ],
        "sources": [
          "domain-judgment",
          "interactions",
          "strengths-constraints"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.base.06",
        "title": "내 학업과 진로의 큰 흐름",
        "engineIds": [
          "academic.learning",
          "academic.exam",
          "academic.admission",
          "academic.major"
        ],
        "sources": [
          "dayun-changes"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.base.07",
        "title": "앞으로 12개월의 학업운",
        "engineIds": [
          "academic.learning",
          "academic.exam",
          "academic.admission",
          "academic.major"
        ],
        "sources": [
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.base.08",
        "title": "나만의 공부 전략",
        "engineIds": [
          "academic.learning",
          "academic.exam",
          "academic.admission",
          "academic.major"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "romance.base",
    "kind": "base",
    "domain": "romance",
    "character": "seyeon",
    "title": "연애운",
    "engineIds": [
      "romance.new",
      "romance.develop"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "romance.base.01",
        "title": "타고난 인연복",
        "engineIds": [
          "romance.new",
          "romance.develop"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "romance.base.02",
        "title": "마음을 주는 방식",
        "engineIds": [
          "romance.develop"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "romance.base.03",
        "title": "어떤 사람과 잘 맞을까?",
        "engineIds": [
          "romance.new",
          "romance.develop"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "application"
      },
      {
        "id": "romance.base.04",
        "title": "가까워질수록 생기는 문제",
        "engineIds": [
          "romance.develop"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "romance.base.05",
        "title": "내 인연에서 가장 중요한 것",
        "engineIds": [
          "romance.new",
          "romance.develop"
        ],
        "sources": [
          "domain-judgment",
          "interactions",
          "strengths-constraints"
        ],
        "mode": "interpretation"
      },
      {
        "id": "romance.base.06",
        "title": "내 인생의 사랑은 어떻게 흘러갈까?",
        "engineIds": [
          "romance.new",
          "romance.develop"
        ],
        "sources": [
          "dayun-changes"
        ],
        "mode": "interpretation"
      },
      {
        "id": "romance.base.07",
        "title": "앞으로 12개월의 연애운",
        "engineIds": [
          "romance.new",
          "romance.develop"
        ],
        "sources": [
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "romance.base.08",
        "title": "좋은 인연을 오래 지키려면",
        "engineIds": [
          "romance.new",
          "romance.develop"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "marriage.base",
    "kind": "base",
    "domain": "marriage",
    "character": "rahyeon",
    "title": "결혼·배우자운",
    "engineIds": [
      "marriage.spouse",
      "marriage.timing",
      "marriage.conjugal"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "marriage.base.01",
        "title": "나는 어떤 결혼운을 타고났을까?",
        "engineIds": [
          "marriage.spouse",
          "marriage.timing",
          "marriage.conjugal"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.base.02",
        "title": "내 인생에서 배우자가 갖는 의미",
        "engineIds": [
          "marriage.spouse"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.base.03",
        "title": "결혼에서 내가 원하는 것",
        "engineIds": [
          "marriage.spouse",
          "marriage.conjugal"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.base.04",
        "title": "결혼생활에서 마주할 어려움",
        "engineIds": [
          "marriage.conjugal",
          "marriage.spouse"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.base.05",
        "title": "내 결혼운을 움직이는 것",
        "engineIds": [
          "marriage.timing",
          "marriage.spouse"
        ],
        "sources": [
          "domain-judgment",
          "interactions",
          "strengths-constraints"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.base.06",
        "title": "인생의 어느 시기에 결혼운이 강해질까?",
        "engineIds": [
          "marriage.spouse",
          "marriage.timing",
          "marriage.conjugal"
        ],
        "sources": [
          "dayun-changes"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.base.07",
        "title": "앞으로 12개월의 결혼운",
        "engineIds": [
          "marriage.spouse",
          "marriage.timing",
          "marriage.conjugal"
        ],
        "sources": [
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.base.08",
        "title": "행복한 결혼생활을 위해",
        "engineIds": [
          "marriage.spouse",
          "marriage.timing",
          "marriage.conjugal"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "interpersonal.base",
    "kind": "base",
    "domain": "interpersonal",
    "character": "doyun",
    "title": "인간관계운",
    "engineIds": [
      "interpersonal.benefactor",
      "interpersonal.support",
      "interpersonal.cooperate",
      "interpersonal.compete"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "interpersonal.base.01",
        "title": "나는 인복을 타고났을까?",
        "engineIds": [
          "interpersonal.benefactor",
          "interpersonal.support",
          "interpersonal.cooperate",
          "interpersonal.compete"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.base.02",
        "title": "사람들과 어울리는 나만의 방식",
        "engineIds": [
          "interpersonal.cooperate",
          "interpersonal.compete"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.base.03",
        "title": "내게 힘이 되어 주는 인연",
        "engineIds": [
          "interpersonal.benefactor",
          "interpersonal.support"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.base.04",
        "title": "함께할 사람과 경쟁할 사람",
        "engineIds": [
          "interpersonal.cooperate",
          "interpersonal.compete"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.base.05",
        "title": "사람 때문에 힘들어지는 이유",
        "engineIds": [
          "interpersonal.support",
          "interpersonal.compete"
        ],
        "sources": [
          "domain-judgment",
          "interactions",
          "strengths-constraints"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.base.06",
        "title": "내 인생의 인간관계 변화",
        "engineIds": [
          "interpersonal.benefactor",
          "interpersonal.support",
          "interpersonal.cooperate",
          "interpersonal.compete"
        ],
        "sources": [
          "dayun-changes"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.base.07",
        "title": "앞으로 12개월의 인간관계운",
        "engineIds": [
          "interpersonal.benefactor",
          "interpersonal.support",
          "interpersonal.cooperate",
          "interpersonal.compete"
        ],
        "sources": [
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.base.08",
        "title": "곁에 두고 싶은 인연",
        "engineIds": [
          "interpersonal.benefactor",
          "interpersonal.support",
          "interpersonal.cooperate",
          "interpersonal.compete"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "family.base",
    "kind": "base",
    "domain": "family",
    "character": "seorin",
    "title": "가족·육친운",
    "engineIds": [
      "family.parents",
      "family.siblings",
      "family.children",
      "family.relations"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "family.base.01",
        "title": "내가 타고난 가족 인연",
        "engineIds": [
          "family.parents",
          "family.siblings",
          "family.children",
          "family.relations"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.base.02",
        "title": "부모님과 나의 인연",
        "engineIds": [
          "family.parents"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.base.03",
        "title": "형제자매와 나의 인연",
        "engineIds": [
          "family.siblings"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.base.04",
        "title": "자녀와 나의 인연",
        "engineIds": [
          "family.children"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.base.05",
        "title": "가족이 힘이 될 때와 부담이 될 때",
        "engineIds": [
          "family.relations"
        ],
        "sources": [
          "domain-judgment",
          "interactions",
          "strengths-constraints"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.base.06",
        "title": "살아가면서 달라지는 가족 인연",
        "engineIds": [
          "family.parents",
          "family.siblings",
          "family.children",
          "family.relations"
        ],
        "sources": [
          "dayun-changes"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.base.07",
        "title": "앞으로 12개월의 가족운",
        "engineIds": [
          "family.parents",
          "family.siblings",
          "family.children",
          "family.relations"
        ],
        "sources": [
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.base.08",
        "title": "가족과 더 행복하게 지내려면",
        "engineIds": [
          "family.parents",
          "family.siblings",
          "family.children",
          "family.relations"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "health.base",
    "kind": "base",
    "domain": "health",
    "character": "yunho",
    "title": "건강운",
    "engineIds": [
      "health.historical",
      "health.balance",
      "health.time"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "health.base.01",
        "title": "나는 어떤 건강운을 타고났을까?",
        "engineIds": [
          "health.historical",
          "health.balance",
          "health.time"
        ],
        "sources": [
          "domain-judgment"
        ],
        "mode": "interpretation"
      },
      {
        "id": "health.base.02",
        "title": "내가 타고난 기운의 특징",
        "engineIds": [
          "health.historical"
        ],
        "sources": [
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "health.base.03",
        "title": "나에게 부족하거나 넘치는 기운",
        "engineIds": [
          "health.historical",
          "health.balance"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints"
        ],
        "mode": "interpretation"
      },
      {
        "id": "health.base.04",
        "title": "나의 균형을 돕는 것과 방해하는 것",
        "engineIds": [
          "health.balance"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "health.base.05",
        "title": "살아가면서 달라지는 건강운",
        "engineIds": [
          "health.time"
        ],
        "sources": [
          "dayun-changes"
        ],
        "mode": "interpretation"
      },
      {
        "id": "health.base.06",
        "title": "앞으로 12개월의 건강운",
        "engineIds": [
          "health.time"
        ],
        "sources": [
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "health.base.07",
        "title": "건강한 일상을 만들어 가려면",
        "engineIds": [
          "health.historical",
          "health.balance",
          "health.time"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "wealth.acquire",
    "kind": "deep",
    "domain": "wealth",
    "character": "baekheon",
    "title": "재물 획득",
    "engineIds": [
      "wealth.acquire"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "wealth.acquire.01",
        "title": "나는 어떻게 돈을 버는 사람일까?",
        "engineIds": [
          "wealth.acquire"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.acquire.02",
        "title": "돈을 벌 때 발휘되는 나의 강점",
        "engineIds": [
          "wealth.acquire"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.acquire.03",
        "title": "돈벌이를 어렵게 만드는 것",
        "engineIds": [
          "wealth.acquire"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.acquire.04",
        "title": "앞으로 돈을 벌기 좋은 흐름",
        "engineIds": [
          "wealth.acquire"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.acquire.05",
        "title": "나에게 맞는 돈벌이 전략",
        "engineIds": [
          "wealth.acquire"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "wealth.accumulate",
    "kind": "deep",
    "domain": "wealth",
    "character": "baekheon",
    "title": "축재",
    "engineIds": [
      "wealth.accumulate"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "wealth.accumulate.01",
        "title": "나는 돈을 잘 모으는 사람일까?",
        "engineIds": [
          "wealth.accumulate"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.accumulate.02",
        "title": "재산을 늘리는 데 유리한 조건",
        "engineIds": [
          "wealth.accumulate"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.accumulate.03",
        "title": "돈이 좀처럼 모이지 않는 이유",
        "engineIds": [
          "wealth.accumulate"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.accumulate.04",
        "title": "앞으로 재산을 모으는 흐름",
        "engineIds": [
          "wealth.accumulate"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.accumulate.05",
        "title": "돈을 차곡차곡 쌓으려면",
        "engineIds": [
          "wealth.accumulate"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "wealth.manage",
    "kind": "deep",
    "domain": "wealth",
    "character": "baekheon",
    "title": "재산 관리",
    "engineIds": [
      "wealth.manage"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "wealth.manage.01",
        "title": "내가 가진 돈을 지키는 힘",
        "engineIds": [
          "wealth.manage"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.manage.02",
        "title": "돈을 관리하는 나의 성향",
        "engineIds": [
          "wealth.manage"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.manage.03",
        "title": "재산을 잃지 않으려면 무엇을 조심할까?",
        "engineIds": [
          "wealth.manage"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.manage.04",
        "title": "앞으로의 재산 관리 흐름",
        "engineIds": [
          "wealth.manage"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.manage.05",
        "title": "내 재산을 지키는 방법",
        "engineIds": [
          "wealth.manage"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "wealth.invest",
    "kind": "deep",
    "domain": "wealth",
    "character": "baekheon",
    "title": "투자 성향",
    "engineIds": [
      "wealth.invest"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "wealth.invest.01",
        "title": "나는 투자에 어떤 성향을 가지고 있을까?",
        "engineIds": [
          "wealth.invest"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.invest.02",
        "title": "투자할 때 발휘되는 나의 강점",
        "engineIds": [
          "wealth.invest"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.invest.03",
        "title": "욕심과 위험 사이에서",
        "engineIds": [
          "wealth.invest"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.invest.04",
        "title": "앞으로의 투자 관련 재물 흐름",
        "engineIds": [
          "wealth.invest"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "wealth.invest.05",
        "title": "투자에 앞서 생각해야 할 것",
        "engineIds": [
          "wealth.invest"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "business.aptitude",
    "kind": "deep",
    "domain": "business",
    "character": "taegyeom",
    "title": "사업 적성",
    "engineIds": [
      "business.aptitude"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "business.aptitude.01",
        "title": "나는 사업가에 어울리는 사람일까?",
        "engineIds": [
          "business.aptitude"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.aptitude.02",
        "title": "사업에서 발휘되는 나의 재능",
        "engineIds": [
          "business.aptitude"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.aptitude.03",
        "title": "사업을 할 때 부딪히는 문제",
        "engineIds": [
          "business.aptitude"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.aptitude.04",
        "title": "앞으로의 사업운 변화",
        "engineIds": [
          "business.aptitude"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.aptitude.05",
        "title": "나에게 맞는 사업 방식",
        "engineIds": [
          "business.aptitude"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "business.start",
    "kind": "deep",
    "domain": "business",
    "character": "taegyeom",
    "title": "창업",
    "engineIds": [
      "business.start"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "business.start.01",
        "title": "내 사주에는 창업의 기운이 있을까?",
        "engineIds": [
          "business.start"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.start.02",
        "title": "내 힘으로 사업을 일으키는 능력",
        "engineIds": [
          "business.start"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.start.03",
        "title": "창업할 때 조심해야 할 문제",
        "engineIds": [
          "business.start"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.start.04",
        "title": "창업을 생각해 볼 만한 시기",
        "engineIds": [
          "business.start"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.start.05",
        "title": "첫 사업을 준비한다면",
        "engineIds": [
          "business.start"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "business.manage",
    "kind": "deep",
    "domain": "business",
    "character": "taegyeom",
    "title": "경영",
    "engineIds": [
      "business.manage"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "business.manage.01",
        "title": "나는 어떤 경영자가 될 수 있을까?",
        "engineIds": [
          "business.manage"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.manage.02",
        "title": "어떻게 해야 사업에서 돈을 남길까?",
        "engineIds": [
          "business.manage"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.manage.03",
        "title": "사업을 운영하면서 놓치기 쉬운 것",
        "engineIds": [
          "business.manage"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.manage.04",
        "title": "앞으로 사업을 운영하는 흐름",
        "engineIds": [
          "business.manage"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.manage.05",
        "title": "사업을 안정적으로 운영하려면",
        "engineIds": [
          "business.manage"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "business.partner",
    "kind": "deep",
    "domain": "business",
    "character": "taegyeom",
    "title": "동업",
    "engineIds": [
      "business.partner"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "business.partner.01",
        "title": "혼자 하는 사업과 함께하는 사업",
        "engineIds": [
          "business.partner"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.partner.02",
        "title": "동업에서 내가 잘하는 역할",
        "engineIds": [
          "business.partner"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.partner.03",
        "title": "돈과 책임 때문에 생기는 갈등",
        "engineIds": [
          "business.partner"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.partner.04",
        "title": "앞으로의 동업운",
        "engineIds": [
          "business.partner"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.partner.05",
        "title": "동업을 결정하기 전에",
        "engineIds": [
          "business.partner"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "business.expand",
    "kind": "deep",
    "domain": "business",
    "character": "taegyeom",
    "title": "사업 확장",
    "engineIds": [
      "business.expand"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "business.expand.01",
        "title": "내 사업을 더 크게 키울 수 있을까?",
        "engineIds": [
          "business.expand"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.expand.02",
        "title": "사업이 성장하는 데 필요한 조건",
        "engineIds": [
          "business.expand"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.expand.03",
        "title": "무리한 확장을 조심해야 하는 이유",
        "engineIds": [
          "business.expand"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.expand.04",
        "title": "사업을 넓히기 좋은 흐름",
        "engineIds": [
          "business.expand"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "business.expand.05",
        "title": "확장을 결정하기 전에",
        "engineIds": [
          "business.expand"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "career.aptitude",
    "kind": "deep",
    "domain": "career",
    "character": "yeoul",
    "title": "직업 적성",
    "engineIds": [
      "career.aptitude"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "career.aptitude.01",
        "title": "나는 어떤 일에 소질이 있을까?",
        "engineIds": [
          "career.aptitude"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.aptitude.02",
        "title": "일할 때 발휘되는 나만의 재능",
        "engineIds": [
          "career.aptitude"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "application"
      },
      {
        "id": "career.aptitude.03",
        "title": "나와 맞지 않는 업무 방식",
        "engineIds": [
          "career.aptitude"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.aptitude.04",
        "title": "앞으로의 직업 적성 변화",
        "engineIds": [
          "career.aptitude"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.aptitude.05",
        "title": "나에게 맞는 직업을 찾으려면",
        "engineIds": [
          "career.aptitude"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "career.employment",
    "kind": "deep",
    "domain": "career",
    "character": "yeoul",
    "title": "취업",
    "engineIds": [
      "career.employment"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "career.employment.01",
        "title": "내가 타고난 취업운",
        "engineIds": [
          "career.employment"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.employment.02",
        "title": "직장에서 인정받을 수 있는 나의 강점",
        "engineIds": [
          "career.employment"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.employment.03",
        "title": "취업을 준비할 때 어려움을 겪는 부분",
        "engineIds": [
          "career.employment"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.employment.04",
        "title": "앞으로의 취업운",
        "engineIds": [
          "career.employment"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.employment.05",
        "title": "취업 준비에서 집중해야 할 것",
        "engineIds": [
          "career.employment"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "career.change",
    "kind": "deep",
    "domain": "career",
    "character": "yeoul",
    "title": "이직",
    "engineIds": [
      "career.change"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "career.change.01",
        "title": "내 사주에서 살펴보는 직업의 변화",
        "engineIds": [
          "career.change"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.change.02",
        "title": "지금 직장에서 어려움을 겪는 이유",
        "engineIds": [
          "career.change"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.change.03",
        "title": "새로운 일의 가능성이 열리는 조건",
        "engineIds": [
          "career.change"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.change.04",
        "title": "이직을 고려해 볼 만한 시기",
        "engineIds": [
          "career.change"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.change.05",
        "title": "남을 것인가, 떠날 것인가",
        "engineIds": [
          "career.change"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "career.promotion",
    "kind": "deep",
    "domain": "career",
    "character": "yeoul",
    "title": "승진",
    "engineIds": [
      "career.promotion"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "career.promotion.01",
        "title": "나는 높은 자리에 어울리는 사람일까?",
        "engineIds": [
          "career.promotion"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.promotion.02",
        "title": "더 큰 책임을 맡을 수 있는 나의 강점",
        "engineIds": [
          "career.promotion"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.promotion.03",
        "title": "높은 자리에 오를수록 조심해야 할 것",
        "engineIds": [
          "career.promotion"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.promotion.04",
        "title": "앞으로의 승진 관련 직업운",
        "engineIds": [
          "career.promotion"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.promotion.05",
        "title": "더 높은 자리를 준비하려면",
        "engineIds": [
          "career.promotion"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "career.honor",
    "kind": "deep",
    "domain": "career",
    "character": "yeoul",
    "title": "명예·사회적 지위",
    "engineIds": [
      "career.honor"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "career.honor.01",
        "title": "나는 어떤 사회적 역할에 어울릴까?",
        "engineIds": [
          "career.honor"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.honor.02",
        "title": "책임 있는 자리에서 발휘되는 나의 힘",
        "engineIds": [
          "career.honor"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.honor.03",
        "title": "지위와 책임이 부담이 될 때",
        "engineIds": [
          "career.honor"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.honor.04",
        "title": "앞으로의 사회적 역할 변화",
        "engineIds": [
          "career.honor"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "career.honor.05",
        "title": "나만의 입지를 만들어 가려면",
        "engineIds": [
          "career.honor"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "academic.learning",
    "kind": "deep",
    "domain": "academic",
    "character": "mira",
    "title": "학습 성향",
    "engineIds": [
      "academic.learning"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "academic.learning.01",
        "title": "나는 어떤 방식으로 공부하는 사람일까?",
        "engineIds": [
          "academic.learning"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.learning.02",
        "title": "이해하고 기억하는 나만의 방식",
        "engineIds": [
          "academic.learning"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "application"
      },
      {
        "id": "academic.learning.03",
        "title": "공부가 뜻대로 되지 않는 이유",
        "engineIds": [
          "academic.learning"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.learning.04",
        "title": "앞으로의 학습운",
        "engineIds": [
          "academic.learning"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.learning.05",
        "title": "나에게 맞는 공부법",
        "engineIds": [
          "academic.learning"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "academic.exam",
    "kind": "deep",
    "domain": "academic",
    "character": "mira",
    "title": "시험",
    "engineIds": [
      "academic.exam"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "academic.exam.01",
        "title": "내가 타고난 시험운",
        "engineIds": [
          "academic.exam"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.exam.02",
        "title": "시험을 준비할 때 발휘되는 강점",
        "engineIds": [
          "academic.exam"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.exam.03",
        "title": "시험 준비에서 놓치기 쉬운 것",
        "engineIds": [
          "academic.exam"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.exam.04",
        "title": "앞으로의 시험 관련 학업운",
        "engineIds": [
          "academic.exam"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.exam.05",
        "title": "시험을 효과적으로 준비하려면",
        "engineIds": [
          "academic.exam"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "academic.admission",
    "kind": "deep",
    "domain": "academic",
    "character": "mira",
    "title": "진학",
    "engineIds": [
      "academic.admission"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "academic.admission.01",
        "title": "나는 학업을 어떻게 이어가는 사람일까?",
        "engineIds": [
          "academic.admission"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.admission.02",
        "title": "더 높은 수준의 공부를 준비하는 힘",
        "engineIds": [
          "academic.admission"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.admission.03",
        "title": "새로운 학업 환경에서 겪을 수 있는 어려움",
        "engineIds": [
          "academic.admission"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.admission.04",
        "title": "앞으로의 진학운",
        "engineIds": [
          "academic.admission"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.admission.05",
        "title": "진학을 결정하기 전에",
        "engineIds": [
          "academic.admission"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "academic.major",
    "kind": "deep",
    "domain": "academic",
    "character": "mira",
    "title": "전공 적성 탐색",
    "engineIds": [
      "academic.major"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "academic.major.01",
        "title": "나는 어떤 공부에 소질이 있을까?",
        "engineIds": [
          "academic.major"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.major.02",
        "title": "이론과 실습, 나에게 맞는 공부는?",
        "engineIds": [
          "academic.major"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "application"
      },
      {
        "id": "academic.major.03",
        "title": "내가 잘하는 공부와 어려워하는 공부",
        "engineIds": [
          "academic.major"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.major.04",
        "title": "앞으로의 전공 관련 학업 흐름",
        "engineIds": [
          "academic.major"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "academic.major.05",
        "title": "나에게 맞는 전공을 찾으려면",
        "engineIds": [
          "academic.major"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "romance.new",
    "kind": "deep",
    "domain": "romance",
    "character": "seyeon",
    "title": "새로운 인연",
    "engineIds": [
      "romance.new"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "romance.new.01",
        "title": "나는 어떤 인연운을 타고났을까?",
        "engineIds": [
          "romance.new"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "romance.new.02",
        "title": "새로운 인연과 가까워지는 방식",
        "engineIds": [
          "romance.new"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "application"
      },
      {
        "id": "romance.new.03",
        "title": "좋은 인연을 놓치게 되는 이유",
        "engineIds": [
          "romance.new"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "romance.new.04",
        "title": "새로운 인연의 가능성을 살펴볼 시기",
        "engineIds": [
          "romance.new"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "romance.new.05",
        "title": "새로운 사랑을 시작하려면",
        "engineIds": [
          "romance.new"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "romance.develop",
    "kind": "deep",
    "domain": "romance",
    "character": "seyeon",
    "title": "관계 발전",
    "engineIds": [
      "romance.develop"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "romance.develop.01",
        "title": "나는 사랑을 어떻게 키워가는 사람일까?",
        "engineIds": [
          "romance.develop"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "romance.develop.02",
        "title": "두 사람 사이가 깊어지는 조건",
        "engineIds": [
          "romance.develop"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "romance.develop.03",
        "title": "관계가 좀처럼 진전되지 않는 이유",
        "engineIds": [
          "romance.develop"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "romance.develop.04",
        "title": "앞으로의 관계 발전 흐름",
        "engineIds": [
          "romance.develop"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "romance.develop.05",
        "title": "지금의 인연을 소중히 이어가려면",
        "engineIds": [
          "romance.develop"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "marriage.spouse",
    "kind": "deep",
    "domain": "marriage",
    "character": "rahyeon",
    "title": "배우자 구조",
    "engineIds": [
      "marriage.spouse"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "marriage.spouse.01",
        "title": "내 사주에서 배우자는 어떤 의미일까?",
        "engineIds": [
          "marriage.spouse"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.spouse.02",
        "title": "배우자와의 관계에서 중요하게 작용하는 것",
        "engineIds": [
          "marriage.spouse"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.spouse.03",
        "title": "배우자와 관계를 맺을 때의 강점과 어려움",
        "engineIds": [
          "marriage.spouse"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.spouse.04",
        "title": "앞으로의 배우자운",
        "engineIds": [
          "marriage.spouse"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.spouse.05",
        "title": "평생 함께할 인연을 생각한다면",
        "engineIds": [
          "marriage.spouse"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "marriage.timing",
    "kind": "deep",
    "domain": "marriage",
    "character": "rahyeon",
    "title": "결혼운",
    "engineIds": [
      "marriage.timing"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "marriage.timing.01",
        "title": "나는 어떤 결혼운을 타고났을까?",
        "engineIds": [
          "marriage.timing"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.timing.02",
        "title": "결혼운이 좋아지는 조건",
        "engineIds": [
          "marriage.timing"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.timing.03",
        "title": "결혼을 어렵게 만드는 사주 속 요인",
        "engineIds": [
          "marriage.timing"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.timing.04",
        "title": "결혼운이 강해지는 시기",
        "engineIds": [
          "marriage.timing"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.timing.05",
        "title": "결혼을 결정하기 전에",
        "engineIds": [
          "marriage.timing"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "marriage.conjugal",
    "kind": "deep",
    "domain": "marriage",
    "character": "rahyeon",
    "title": "부부관계",
    "engineIds": [
      "marriage.conjugal"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "marriage.conjugal.01",
        "title": "나는 결혼생활에서 어떤 사람일까?",
        "engineIds": [
          "marriage.conjugal"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.conjugal.02",
        "title": "부부가 서로를 보완하는 방식",
        "engineIds": [
          "marriage.conjugal"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.conjugal.03",
        "title": "부부 사이에서 갈등이 생기는 이유",
        "engineIds": [
          "marriage.conjugal"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.conjugal.04",
        "title": "앞으로의 부부관계 흐름",
        "engineIds": [
          "marriage.conjugal"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "marriage.conjugal.05",
        "title": "오래도록 행복한 부부가 되려면",
        "engineIds": [
          "marriage.conjugal"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "interpersonal.benefactor",
    "kind": "deep",
    "domain": "interpersonal",
    "character": "doyun",
    "title": "귀인",
    "engineIds": [
      "interpersonal.benefactor"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "interpersonal.benefactor.01",
        "title": "내 사주에는 귀인의 기운이 있을까?",
        "engineIds": [
          "interpersonal.benefactor"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.benefactor.02",
        "title": "내게 도움이 되는 인연의 조건",
        "engineIds": [
          "interpersonal.benefactor"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.benefactor.03",
        "title": "도움을 받기 어려워지는 이유",
        "engineIds": [
          "interpersonal.benefactor"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.benefactor.04",
        "title": "귀인운이 강해지는 시기",
        "engineIds": [
          "interpersonal.benefactor"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.benefactor.05",
        "title": "좋은 인연을 알아보려면",
        "engineIds": [
          "interpersonal.benefactor"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "interpersonal.support",
    "kind": "deep",
    "domain": "interpersonal",
    "character": "doyun",
    "title": "인복",
    "engineIds": [
      "interpersonal.support"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "interpersonal.support.01",
        "title": "나는 얼마나 인복을 타고났을까?",
        "engineIds": [
          "interpersonal.support"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.support.02",
        "title": "사람을 통해 얻는 힘",
        "engineIds": [
          "interpersonal.support"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.support.03",
        "title": "사람이 오히려 부담이 될 때",
        "engineIds": [
          "interpersonal.support"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.support.04",
        "title": "앞으로의 인복 흐름",
        "engineIds": [
          "interpersonal.support"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.support.05",
        "title": "인복을 키워가는 방법",
        "engineIds": [
          "interpersonal.support"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "interpersonal.cooperate",
    "kind": "deep",
    "domain": "interpersonal",
    "character": "doyun",
    "title": "협력",
    "engineIds": [
      "interpersonal.cooperate"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "interpersonal.cooperate.01",
        "title": "나는 사람들과 함께할 때 강할까?",
        "engineIds": [
          "interpersonal.cooperate"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.cooperate.02",
        "title": "함께 일할 때 내가 잘하는 역할",
        "engineIds": [
          "interpersonal.cooperate"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.cooperate.03",
        "title": "협력이 어려워지는 이유",
        "engineIds": [
          "interpersonal.cooperate"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.cooperate.04",
        "title": "앞으로의 협력운",
        "engineIds": [
          "interpersonal.cooperate"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.cooperate.05",
        "title": "좋은 동료와 함께하려면",
        "engineIds": [
          "interpersonal.cooperate"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "interpersonal.compete",
    "kind": "deep",
    "domain": "interpersonal",
    "character": "doyun",
    "title": "경쟁",
    "engineIds": [
      "interpersonal.compete"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "interpersonal.compete.01",
        "title": "나는 경쟁에 강한 사람일까?",
        "engineIds": [
          "interpersonal.compete"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.compete.02",
        "title": "경쟁에서 내가 가진 무기",
        "engineIds": [
          "interpersonal.compete"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.compete.03",
        "title": "경쟁이 오히려 나를 힘들게 할 때",
        "engineIds": [
          "interpersonal.compete"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.compete.04",
        "title": "앞으로의 경쟁 관련 운세",
        "engineIds": [
          "interpersonal.compete"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "interpersonal.compete.05",
        "title": "경쟁 속에서 나를 지키는 방법",
        "engineIds": [
          "interpersonal.compete"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "family.parents",
    "kind": "deep",
    "domain": "family",
    "character": "seorin",
    "title": "부모",
    "engineIds": [
      "family.parents"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "family.parents.01",
        "title": "내가 타고난 부모님과의 인연",
        "engineIds": [
          "family.parents"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.parents.02",
        "title": "부모님과 나 사이에서 힘이 되는 것",
        "engineIds": [
          "family.parents"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.parents.03",
        "title": "부모님과의 관계가 어려울 때",
        "engineIds": [
          "family.parents"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.parents.04",
        "title": "살아가면서 달라지는 부모님과의 인연",
        "engineIds": [
          "family.parents"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.parents.05",
        "title": "부모님과 더 좋은 관계를 맺으려면",
        "engineIds": [
          "family.parents"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "family.siblings",
    "kind": "deep",
    "domain": "family",
    "character": "seorin",
    "title": "형제자매",
    "engineIds": [
      "family.siblings"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "family.siblings.01",
        "title": "내가 타고난 형제자매와의 인연",
        "engineIds": [
          "family.siblings"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.siblings.02",
        "title": "서로에게 힘이 되어 주는 관계",
        "engineIds": [
          "family.siblings"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.siblings.03",
        "title": "형제자매 사이에서 생기는 어려움",
        "engineIds": [
          "family.siblings"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.siblings.04",
        "title": "앞으로의 형제자매 관계 흐름",
        "engineIds": [
          "family.siblings"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.siblings.05",
        "title": "형제자매와 좋은 관계를 이어가려면",
        "engineIds": [
          "family.siblings"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "family.children",
    "kind": "deep",
    "domain": "family",
    "character": "seorin",
    "title": "자녀",
    "engineIds": [
      "family.children"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "family.children.01",
        "title": "내 사주에서 자녀 인연이 갖는 의미",
        "engineIds": [
          "family.children"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.children.02",
        "title": "부모로서 자녀에게 줄 수 있는 것",
        "engineIds": [
          "family.children"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.children.03",
        "title": "자녀와의 관계에서 조심해야 할 부분",
        "engineIds": [
          "family.children"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.children.04",
        "title": "앞으로의 자녀 관련 운세",
        "engineIds": [
          "family.children"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.children.05",
        "title": "자녀와 행복한 관계를 맺으려면",
        "engineIds": [
          "family.children"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "family.relations",
    "kind": "deep",
    "domain": "family",
    "character": "seorin",
    "title": "가족관계",
    "engineIds": [
      "family.relations"
    ],
    "route": "specialist",
    "sections": [
      {
        "id": "family.relations.01",
        "title": "내 인생에서 가족이 갖는 의미",
        "engineIds": [
          "family.relations"
        ],
        "sources": [
          "domain-judgment",
          "natal-structure"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.relations.02",
        "title": "가족이 내게 힘이 되는 순간",
        "engineIds": [
          "family.relations"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.relations.03",
        "title": "가족 때문에 마음이 힘들어질 때",
        "engineIds": [
          "family.relations"
        ],
        "sources": [
          "strengths-constraints",
          "interactions"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.relations.04",
        "title": "앞으로의 가족관계 변화",
        "engineIds": [
          "family.relations"
        ],
        "sources": [
          "dayun-changes",
          "period-flows"
        ],
        "mode": "interpretation"
      },
      {
        "id": "family.relations.05",
        "title": "가족과 함께 행복해지려면",
        "engineIds": [
          "family.relations"
        ],
        "sources": [
          "strengths-constraints",
          "interactions",
          "period-flows"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "health.seasonal",
    "kind": "deep",
    "domain": "health",
    "character": "yunho",
    "title": "계절별 건강운",
    "engineIds": [
      "health.historical",
      "health.balance",
      "health.time"
    ],
    "route": "seasonal",
    "sections": [
      {
        "id": "health.seasonal.01",
        "title": "나에게 편안한 계절은?",
        "engineIds": [
          "health.historical",
          "health.time"
        ],
        "sources": [
          "natal-structure",
          "strengths-constraints",
          "period-flows"
        ],
        "mode": "application",
        "season": "all"
      },
      {
        "id": "health.seasonal.02",
        "title": "봄이 찾아올 때",
        "engineIds": [
          "health.historical",
          "health.time"
        ],
        "sources": [
          "period-flows"
        ],
        "mode": "interpretation",
        "season": "spring"
      },
      {
        "id": "health.seasonal.03",
        "title": "여름을 보내는 법",
        "engineIds": [
          "health.historical",
          "health.time"
        ],
        "sources": [
          "period-flows"
        ],
        "mode": "interpretation",
        "season": "summer"
      },
      {
        "id": "health.seasonal.04",
        "title": "가을이 찾아올 때",
        "engineIds": [
          "health.historical",
          "health.time"
        ],
        "sources": [
          "period-flows"
        ],
        "mode": "interpretation",
        "season": "autumn"
      },
      {
        "id": "health.seasonal.05",
        "title": "겨울을 보내는 법",
        "engineIds": [
          "health.historical",
          "health.time"
        ],
        "sources": [
          "period-flows"
        ],
        "mode": "interpretation",
        "season": "winter"
      },
      {
        "id": "health.seasonal.06",
        "title": "환절기에 달라지는 나의 기운",
        "engineIds": [
          "health.historical",
          "health.time"
        ],
        "sources": [
          "period-flows"
        ],
        "mode": "interpretation",
        "season": "transition"
      }
    ]
  },
  {
    "id": "relationship",
    "kind": "separate",
    "domain": null,
    "character": "doyun",
    "title": "관계운",
    "engineIds": [],
    "route": "pair",
    "sections": [
      {
        "id": "relationship.01",
        "title": "두 사람은 어떤 인연일까?",
        "engineIds": [],
        "sources": [
          "core",
          "natal"
        ],
        "mode": "interpretation"
      },
      {
        "id": "relationship.02",
        "title": "서로에게 어떤 영향을 줄까?",
        "engineIds": [],
        "sources": [
          "direction"
        ],
        "mode": "interpretation"
      },
      {
        "id": "relationship.03",
        "title": "함께할 때 좋은 점",
        "engineIds": [],
        "sources": [
          "complement"
        ],
        "mode": "interpretation"
      },
      {
        "id": "relationship.04",
        "title": "서로 부딪히는 이유",
        "engineIds": [],
        "sources": [
          "tension"
        ],
        "mode": "interpretation"
      },
      {
        "id": "relationship.05",
        "title": "관계에서 조심해야 할 것",
        "engineIds": [],
        "sources": [
          "tension",
          "synthesis"
        ],
        "mode": "interpretation"
      },
      {
        "id": "relationship.06",
        "title": "이 인연을 이어가려면",
        "engineIds": [],
        "sources": [
          "synthesis"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "compatibility",
    "kind": "separate",
    "domain": null,
    "character": "rahyeon",
    "title": "궁합",
    "engineIds": [],
    "route": "pair",
    "sections": [
      {
        "id": "compatibility.01",
        "title": "두 사람의 인연은 어떨까?",
        "engineIds": [],
        "sources": [
          "core",
          "natal"
        ],
        "mode": "interpretation"
      },
      {
        "id": "compatibility.02",
        "title": "서로에게 끌리는 이유",
        "engineIds": [],
        "sources": [
          "core",
          "direction"
        ],
        "mode": "interpretation"
      },
      {
        "id": "compatibility.03",
        "title": "함께할 때 좋은 점",
        "engineIds": [],
        "sources": [
          "complement"
        ],
        "mode": "interpretation"
      },
      {
        "id": "compatibility.04",
        "title": "왜 자꾸 엇갈릴까?",
        "engineIds": [],
        "sources": [
          "tension"
        ],
        "mode": "interpretation"
      },
      {
        "id": "compatibility.05",
        "title": "두 사람 사이의 결정적 변수",
        "engineIds": [],
        "sources": [
          "synthesis",
          "temporal"
        ],
        "mode": "interpretation"
      },
      {
        "id": "compatibility.06",
        "title": "이 인연을 이어가려면",
        "engineIds": [],
        "sources": [
          "synthesis"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "year",
    "kind": "separate",
    "domain": null,
    "character": "baekheon",
    "title": "올해의 운세",
    "engineIds": [],
    "route": "temporal",
    "sections": [
      {
        "id": "year.01",
        "title": "올해는 어떤 해일까?",
        "engineIds": [],
        "sources": [
          "general:annual"
        ],
        "mode": "interpretation"
      },
      {
        "id": "year.02",
        "title": "일과 돈의 흐름",
        "engineIds": [],
        "sources": [
          "career:annual",
          "wealth:annual",
          "business:annual"
        ],
        "mode": "interpretation"
      },
      {
        "id": "year.03",
        "title": "사람과 마음의 흐름",
        "engineIds": [],
        "sources": [
          "relationship:annual"
        ],
        "mode": "interpretation"
      },
      {
        "id": "year.04",
        "title": "언제 움직이고, 언제 기다릴까?",
        "engineIds": [],
        "sources": [
          "annual",
          "monthly",
          "dayun"
        ],
        "mode": "interpretation"
      },
      {
        "id": "year.05",
        "title": "올해 놓치지 말아야 할 것",
        "engineIds": [],
        "sources": [
          "general:annual",
          "annual",
          "monthly"
        ],
        "mode": "advice"
      }
    ]
  },
  {
    "id": "month",
    "kind": "separate",
    "domain": null,
    "character": "seyeon",
    "title": "이달의 운세",
    "engineIds": [],
    "route": "temporal",
    "sections": [
      {
        "id": "month.01",
        "title": "이번 달은 어떤 달일까?",
        "engineIds": [],
        "sources": [
          "general:monthly"
        ],
        "mode": "interpretation"
      },
      {
        "id": "month.02",
        "title": "이번 달 찾아오는 기회",
        "engineIds": [],
        "sources": [
          "general:monthly",
          "wealth:monthly",
          "career:monthly",
          "business:monthly",
          "relationship:monthly"
        ],
        "mode": "interpretation"
      },
      {
        "id": "month.03",
        "title": "이번 달 조심할 일",
        "engineIds": [],
        "sources": [
          "general:monthly",
          "wealth:monthly",
          "career:monthly",
          "business:monthly",
          "relationship:monthly"
        ],
        "mode": "interpretation"
      },
      {
        "id": "month.04",
        "title": "이번 달을 잘 보내는 법",
        "engineIds": [],
        "sources": [
          "general:monthly",
          "monthly",
          "annual"
        ],
        "mode": "advice"
      }
    ]
  }
] as const;
export function getEditorialProductV2(id:string):EditorialProductV2 {
 const product=SAJU_EDITORIAL_PRODUCTS_V2.find(p=>p.id===id);
 if(!product)throw Error('EDITORIAL_PRODUCT_NOT_APPROVED');
 return product;
}

/** Dec 5 approved single-person price policy; no assumption about new pair/seasonal offers. */
export function getEditorialApprovedSinglePriceKrwV2(id:string):number|null {
 const p=SAJU_EDITORIAL_PRODUCTS_V2.find(x=>x.id===id);
 if(!p)return null;
 if(id==='year')return 5900;
 if(id==='month')return 1900;
 if(p.route==='specialist')return p.kind==='base'?SAJU_EDITORIAL_BASE_PRICE_KRW_V2:p.kind==='deep'?4900:null;
 return null;
}

/** Current price policy, including pair products. A price is not a sale/release grant.
 * Pair consent, offer and charge-term authorization remain independent. */
export function getEditorialApprovedPriceKrwV2(id:string):number|null {
 if(id==='relationship'||id==='compatibility')return SAJU_EDITORIAL_PAIR_PRICE_KRW_V2;
 return getEditorialApprovedSinglePriceKrwV2(id);
}

/** List prices for the current catalog; this does not enable any paid route. */
export function getEditorialDisplayPriceKrwV2(product:EditorialProductV2):number {
 return getEditorialApprovedPriceKrwV2(product.id)??4900;
}
