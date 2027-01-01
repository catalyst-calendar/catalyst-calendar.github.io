import type { CatalystDraft } from '../types'

const buybacks = 'https://buybacktracker.com/announcements'
const spdji = 'https://press.spglobal.com/2026-12-28-C-O-R-R-E-C-T-I-O-N-S-P-Dow-Jones-Indices'


function dealVote(
  date: string,
  ticker: string,
  name: string,
  title: string,
  detail: string,
  source: { label: string; url: string },
  timeEt?: string,
): CatalystDraft {
  return {
    id: `deal-${ticker.toLowerCase()}-${date}`,
    date,
    timeEt,
    type: 'deal',
    title,
    companies: [{ ticker, name, detail }],
    dateStatus: 'confirmed',
    stance: 'high-attention',
    recommendation:
      'The vote or hearing can clear the deal or reopen the stock. Recheck the proxy for adjournment risk, a competing bid, and the remaining closing conditions.',
    whyItMatters: 'A scheduled merger vote or court hearing can change whether the deal cash or stock consideration is still the anchor for the share price.',
    researchNext: ['Vote result', 'Competing bid or litigation', 'Remaining regulatory conditions'],
    sources: [source],
  }
}

export const ADDED_EVENTS: CatalystDraft[] = [
  openBuyback('NVDA', 'Nvidia', '$150B authorization increase approved September 2026; disclosed in the Nov 17, 2026 filing', {
    label: 'Buyback announcement list, December 2026',
    url: buybacks,
  }),
  openBuyback('DELL', 'Dell Technologies', '$25B increase approved November 2026', {
    label: 'Buyback announcement list, December 2026',
    url: buybacks,
  }),
  openBuyback('LRCX', 'Lam Research', 'New $25B authorization announced November 5, 2026', {
    label: 'Buyback announcement list, December 2026',
    url: buybacks,
  }),
  openBuyback('AVGO', 'Broadcom', '$20B authorization through Dec 31, 2027, plus about $10.1B left on Nov 1, 2026', {
    label: 'Broadcom 10-K repurchase note',
    url: 'https://www.sec.gov/Archives/edgar/data/1730168/000173016826000094/R84.htm',
  }),
  openBuyback('ABNB', 'Airbnb', 'Additional $12B authorization announced November 5, 2026', {
    label: 'Buyback announcement list, December 2026',
    url: buybacks,
  }),
  openBuyback('HPE', 'Hewlett Packard Enterprise', '$5B added November 2026; total authorization about $7.3B', {
    label: 'Buyback announcement list, December 2026',
    url: buybacks,
  }),
  openBuyback('MPC', 'Marathon Petroleum', '$5B increase announced November 3, 2026', {
    label: 'Buyback announcement list, December 2026',
    url: buybacks,
  }),
  openBuyback('CRH', 'CRH', 'New $6B program announced October 2026, expiring at the end of 2030', {
    label: 'Buyback announcement list, December 2026',
    url: buybacks,
  }),
  openBuyback('AMP', 'Ameriprise Financial', 'New $5.5B authorization through September 30, 2028', {
    label: 'Buyback announcement list, December 2026',
    url: buybacks,
  }),
  openBuyback('HWM', 'Howmet Aerospace', '$5B increase announced October 2026; total authorization about $5.4B', {
    label: 'Buyback announcement list, December 2026',
    url: buybacks,
  }),
  openBuyback('RSG', 'Republic Services', 'New $5B authorization announced October 2026', {
    label: 'Buyback announcement list, December 2026',
    url: buybacks,
  }),
  openBuyback('ALG', 'Alamo Group', 'New $100M program approved December 1, 2026, double the prior $50M program', {
    label: 'Alamo Group 8-K',
    url: 'https://www.sec.gov/Archives/edgar/data/897077/000089707726000114/alg-20261201.htm',
  }),
  openBuyback('FRD', 'Friedman Industries', 'Up to 1,084,572 shares, about 15% of shares outstanding, authorized December 14, 2026', {
    label: 'Friedman Industries 8-K',
    url: 'https://www.sec.gov/Archives/edgar/data/39092/000143774926039716/frd20261214_8k.htm',
  }),

  {
    id: 'index-2027-01-04',
    date: '2027-01-04',
    type: 'index',
    title: 'Axiom (AXM, spun off from Flex) is new to the S&P 500; IonQ (IONQ) is new to the MidCap 400; Equitable (EQH) leaves the MidCap 400',
    companies: [
      { ticker: 'AXM', name: 'Axiom Solutions International', detail: 'Joins the S&P 500 in place of Aptiv. New company, spun off from Flex (FLEX) the same day' },
      { ticker: 'IONQ', name: 'IonQ', detail: 'Joins the S&P MidCap 400' },
      { ticker: 'EQH', name: 'Equitable Holdings', detail: 'Leaves the S&P MidCap 400 ahead of the Corebridge deal' },
      { ticker: 'APTV', name: 'Aptiv', detail: 'Replaced by Axiom in the S&P 500; leaves on January 5' },
    ],
    dateStatus: 'confirmed',
    stance: 'high-attention',
    recommendation: 'Index funds typically trade the change around the prior close and the effective open. Direction depends on whether the stock is added or removed, and on how much of that flow is already priced in.',
    whyItMatters: 'S&P Dow Jones Indices announced these membership changes on December 28, 2026.',
    researchNext: ['Spin-off completion for AXM', 'Opening volume in AXM and IONQ', 'EQH deal close'],
    sources: [{ label: 'S&P DJI announcement, Dec 28, 2026', url: spdji }],
  },
  {
    id: 'index-2027-01-05',
    date: '2027-01-05',
    type: 'index',
    title: 'Aptiv (APTV) moves down: S&P 500 to SmallCap 600; Aveanna (AVAH) is new to the SmallCap 600; World Acceptance (WRLD) and Centerspace (CSR) leave the SmallCap 600',
    companies: [
      { ticker: 'APTV', name: 'Aptiv', detail: 'Moves down: S&P 500 to SmallCap 600' },
      { ticker: 'AVAH', name: 'Aveanna Healthcare', detail: 'Joins the S&P SmallCap 600' },
      { ticker: 'WRLD', name: 'World Acceptance', detail: 'Leaves the S&P SmallCap 600' },
      { ticker: 'CSR', name: 'Centerspace', detail: 'Leaves the S&P SmallCap 600 ahead of the Independence Realty deal' },
    ],
    dateStatus: 'confirmed',
    stance: 'watch',
    recommendation: 'Watch Aptiv for deletion flow from S&P 500 funds and any offsetting SmallCap 600 buying. The small-cap adds and deletes are smaller, but they are still scheduled index trades.',
    whyItMatters: 'S&P set Aptiv’s S&P 500 deletion and the SmallCap 600 changes for the open on January 5, 2027.',
    researchNext: ['APTV volume versus average', 'Whether the SmallCap 600 add offsets the S&P 500 deletion'],
    sources: [{ label: 'S&P DJI announcement, Dec 28, 2026', url: spdji }],
  },

  {
    id: 'deal-ccc-2027-01-04',
    date: '2027-01-04',
    type: 'deal',
    title: 'CCC merger close expected',
    companies: [{ ticker: 'CCC', name: 'CCC Intelligent Solutions', detail: '$7.75 cash; stockholders approved the deal on Dec 30, 2026' }],
    dateStatus: 'conditional',
    stance: 'watch',
    recommendation: 'The company said closing is expected on or around January 4, 2027, subject to remaining conditions. Confirm the close before treating the shares as cashed out.',
    whyItMatters: 'After the vote, the remaining scheduled step is the cash close and delisting.',
    researchNext: ['Closing 8-K', 'Any remaining regulatory condition'],
    sources: [{ label: 'CCC vote result and expected close', url: 'https://www.cccis.com/news-and-insights/posts/ccc-intelligent-solutions-stockholders-approve-acquisition-by-gtcr-and-elliott' }],
  },
  dealVote('2027-01-04', 'GPRO', 'GoPro', 'GoPro stockholders vote on the merger', '0.1 surviving share plus $1.14 cash; meeting 11:30 a.m. Pacific', {
    label: 'GoPro special-meeting proxy',
    url: 'https://materials.proxyvote.com/Approved/38268T/20261130/NOMNP_644524.PDF',
  }, '14:30'),
  dealVote('2027-01-06', 'BWIN', 'Baldwin Insurance Group', 'Baldwin stockholders vote on the $32.50 cash merger', 'Square Acquisition Parent; meeting 9:00 a.m. ET', {
    label: 'Baldwin merger proxy',
    url: 'https://www.sec.gov/Archives/edgar/data/1781755/000114036126044248/ny20082659x6_defm14a.htm',
  }, '09:00'),
  dealVote('2027-01-07', 'ADT', 'ADT', 'ADT stockholders vote on the $10.00 cash merger', 'Abode Parent; meeting 8:30 a.m. ET', {
    label: 'ADT merger proxy',
    url: 'https://www.sec.gov/Archives/edgar/data/1703056/000162828026076564/adt-defm14a.htm',
  }, '08:30'),
  dealVote('2027-01-12', 'BRZE', 'Braze', 'Braze stockholders vote on the $47.50 cash sale to Salesforce', 'Meeting 8:30 a.m. ET', {
    label: 'Braze merger proxy',
    url: 'https://www.sec.gov/Archives/edgar/data/1676238/000114036126045933/ny20084397x2_defm14a.htm',
  }, '08:30'),
  dealVote('2027-01-12', 'RXO', 'RXO', 'RXO stockholders vote on the C.H. Robinson merger', '$17.25 cash plus 0.0856 CHRW shares; meeting 9:00 a.m. ET', {
    label: 'RXO merger proxy',
    url: 'https://www.sec.gov/Archives/edgar/data/1929561/000114036126047703/ny20083642x4_defm14a.htm',
  }, '09:00'),
  dealVote('2027-01-12', 'GFR', 'Greenfire Resources', 'Greenfire and Strathcona vote on the arrangement', 'Greenfire meeting 9:00 a.m. Calgary; Strathcona 10:00 a.m. Calgary', {
    label: 'Greenfire special-meeting notice',
    url: 'https://www.greenfireres.com/special-meeting/',
  }),
  {
    id: 'deal-gfr-court-2027-01-13',
    date: '2027-01-13',
    type: 'deal',
    title: 'Alberta court hearing on the Greenfire–Strathcona arrangement',
    companies: [{ ticker: 'GFR', name: 'Greenfire Resources', detail: 'Final-order hearing 10:00 a.m. Calgary, only if both shareholder votes pass' }],
    dateStatus: 'confirmed',
    stance: 'high-attention',
    recommendation: 'The court date matters only if the January 12 votes pass. Recheck the vote results before treating the hearing as live.',
    whyItMatters: 'A Canadian arrangement needs court approval after the shareholder votes. The companies scheduled that hearing for January 13, 2027.',
    researchNext: ['January 12 vote results', 'Any adjournment of the court hearing'],
    sources: [{ label: 'Greenfire final-order hearing notice', url: 'https://www.greenfireres.com/news-releases/strathcona-resources-and-greenfire-resources-file-an-amendment-to-schedule-13e-3-and-announce-date-of-final-order-application-hearing/' }],
  },
  dealVote('2027-01-13', 'PRTH', 'Priority Technology', 'Priority stockholders vote on the $8.05 cash take-private', 'Majority-of-minority vote required; meeting 11:00 a.m. ET', {
    label: 'Priority Technology merger proxy',
    url: 'https://www.sec.gov/Archives/edgar/data/1653558/000121390026128438/ea0309852-04.htm',
  }, '11:00'),
  {
    id: 'deal-trmk-hwc-2027-01-15',
    date: '2027-01-15',
    timeEt: '12:00',
    type: 'deal',
    title: 'Trustmark and Hancock Whitney vote on the stock merger',
    companies: [
      { ticker: 'TRMK', name: 'Trustmark', detail: '0.7463 HWC shares per TRMK share' },
      { ticker: 'HWC', name: 'Hancock Whitney', detail: 'Both meetings at 11:00 a.m. Central' },
    ],
    dateStatus: 'confirmed',
    stance: 'high-attention',
    recommendation: 'Both shareholder votes are required. Recheck the results and the remaining bank-regulatory approvals.',
    whyItMatters: 'The exchange ratio ties TRMK to HWC until the deal closes or breaks.',
    researchNext: ['Both vote results', 'Regulatory approvals', 'Expected late-Q1 close'],
    sources: [{ label: 'Trustmark merger proxy', url: 'https://www.sec.gov/Archives/edgar/data/36146/000114036126048033/ny20086943x1_defm14a.htm' }],
  },
  dealVote('2027-01-19', 'SLN', 'Silence Therapeutics', 'Silence court meeting and general meeting on the Merck KGaA scheme', '$20.00 per ADS; meetings in London at 2:00 p.m. and 2:30 p.m.', {
    label: 'Silence Therapeutics scheme proxy',
    url: 'https://www.sec.gov/Archives/edgar/data/1479615/000119312526489943/d88490ddefm14a.htm',
  }),
  {
    id: 'deal-sln-court-2027-01-29',
    date: '2027-01-29',
    type: 'deal',
    title: 'Silence Therapeutics court sanction hearing, expected',
    companies: [{ ticker: 'SLN', name: 'Silence Therapeutics', detail: 'Proxy says the sanction hearing is currently expected on January 29, 2027' }],
    dateStatus: 'conditional',
    stance: 'watch',
    recommendation: 'This date is expected, not locked. Confirm it after the January 19 meetings.',
    whyItMatters: 'The UK scheme cannot become effective until the court sanctions it.',
    researchNext: ['Updated scheme timetable', 'January 19 vote results'],
    sources: [{ label: 'Silence Therapeutics amended proxy', url: 'https://www.sec.gov/Archives/edgar/data/1479615/000119312526491012/d88490ddefr14a.htm' }],
  },
  dealVote('2027-01-25', 'SGRY', 'Surgery Partners', 'Surgery Partners stockholders vote on the $25.00 HealthSpan merger', 'UnitedHealth proposal of $28 plus a ticking fee is under review; meeting 10:00 a.m. Central', {
    label: 'Surgery Partners merger proxy',
    url: 'https://www.sec.gov/Archives/edgar/data/1638833/000110465926140315/tm2630555-6_defm14a.htm',
  }, '11:00'),
  dealVote('2027-02-02', 'PAG', 'Penske Automotive', 'Penske stockholders vote on the $212 cash take-private', 'Majority of outstanding shares and majority of unaffiliated votes; meeting 8:00 a.m. ET', {
    label: 'Penske merger proxy',
    url: 'https://www.sec.gov/Archives/edgar/data/1019849/000114036126049638/ny20083135x6_defm14a.htm',
  }, '08:00'),
  dealVote('2027-02-02', 'BILL', 'BILL Holdings', 'BILL stockholders vote on the $63.25 cash merger', 'TPG and Corpay; meeting 9:00 a.m. Pacific', {
    label: 'BILL Holdings merger proxy',
    url: 'https://www.sec.gov/Archives/edgar/data/1786352/000119312526513445/d194889ddefm14a.htm',
  }, '12:00'),
  dealVote('2027-02-09', 'INSM', 'Insmed', 'Insmed stockholders vote on the $175 cash sale to Sanofi', 'Meeting 9:00 a.m. ET', {
    label: 'Insmed merger proxy',
    url: 'https://www.sec.gov/Archives/edgar/data/1104506/000114036126049559/ny20086349x2_defm14a.htm',
  }, '09:00'),
  {
    id: 'deal-lite-mrvl-2027-02-09',
    date: '2027-02-09',
    timeEt: '13:00',
    type: 'deal',
    title: 'Lumentum and Marvell vote on the merger',
    companies: [
      { ticker: 'LITE', name: 'Lumentum', detail: 'Stockholders vote to adopt the merger agreement' },
      { ticker: 'MRVL', name: 'Marvell Technology', detail: 'Stockholders vote on the share issuance; meetings 10:00 a.m. Pacific' },
    ],
    dateStatus: 'confirmed',
    stance: 'high-attention',
    recommendation: 'Both votes matter. A stock deal can move both tickers if the vote fails or the exchange ratio is reset.',
    whyItMatters: 'Marvell is issuing shares to buy Lumentum, so the vote affects the buyer and the target.',
    researchNext: ['Both vote results', 'Deal spread versus the exchange ratio', 'Remaining regulatory conditions'],
    sources: [{ label: 'Lumentum and Marvell joint proxy', url: 'https://www.sec.gov/Archives/edgar/data/1633978/000110465926140133/tm2632407-1_defm14a.htm' }],
  },
]

export const ADDED_CONDITIONAL: CatalystDraft[] = [
  {
    id: 'buyback-lly-pending',
    date: 'conditional',
    type: 'buyback',
    title: 'Eli Lilly $30B buyback starts after the prior program is finished',
    companies: [{ ticker: 'LLY', name: 'Eli Lilly', detail: 'New $30B program begins only after about $6B remains on the December 2024 program' }],
    dateStatus: 'conditional',
    stance: 'watch',
    recommendation: 'No start date is published. Watch the next 10-Q or 8-K for completion of the old authorization.',
    whyItMatters: 'The new authorization is large, but it is not the program currently being used.',
    researchNext: ['Remaining amount on the 2024 program', 'Next Lilly repurchase disclosure'],
    sources: [{ label: 'Lilly 8-K, Dec 7, 2026', url: 'https://investor.lilly.com/static-files/8b7866e1-18e3-42c5-9604-458c4d67ea4f' }],
  },
]

function openBuyback(
  ticker: string,
  name: string,
  detail: string,
  source: { label: string; url: string },
): CatalystDraft {
  return {
    id: `buyback-${ticker.toLowerCase()}-open`,
    date: '2026-12-30', // snapshot date, not a scheduled event
    type: 'buyback',
    title: `${ticker} buyback authorization`,
    companies: [{ ticker, name, detail }],
    dateStatus: 'rule',
    stance: 'research-first',
    recommendation: 'Check the latest filing to see whether the company is actually buying shares.',
    whyItMatters: 'Repurchases can support a stock, but an authorization does not require any buying.',
    researchNext: ['Shares bought last quarter', 'Authorization remaining'],
    sources: [source],
  }
}
