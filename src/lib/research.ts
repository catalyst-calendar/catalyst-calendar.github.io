import type { CatalystDraft, CatalystEvent, Confidence, Direction } from '../types'

import { CHECKED_ON } from './fetched'

const AS_OF = '2026-12-30'

interface Call {
  direction: Direction
  confidence: Confidence
  analysis: string
}

const N = (analysis: string, confidence: Confidence = 'medium'): Call => ({
  direction: 'neutral',
  confidence,
  analysis,
})
const S = (analysis: string, confidence: Confidence = 'medium'): Call => ({
  direction: 'sell',
  confidence,
  analysis,
})
const B = (analysis: string, confidence: Confidence = 'medium'): Call => ({
  direction: 'buy',
  confidence,
  analysis,
})

const BY_ID: Record<string, Call> = {
  'buyback-mu-open': B(
    'MU closed near $698 on Dec 30 after eight straight down sessions, about 35% below the June high. The CHIPS buyback window is open: Micron bought about $19.12B from Dec 9–17 and still had about $52B authorized. The stock trades around 4x expected fiscal 2027 earnings, and HBM supply is described as sold out for 2027. The risk is a memory-cycle peak: DRAM price growth is slowing, NAND is weaker, and export-curb headlines hit the group. Buy lean is for the pullback plus active repurchase support, not a guaranteed bounce. Recheck March fiscal Q2 results and the share count.',
  ),
  'div-special-2027-01-07': N(
    'PGR and CRCT specials can move the open by roughly the cash amount. That is a mechanical adjustment, not a directional edge. Confirm the declared amounts on company IR before using the date.',
    'high',
  ),
  'div-large-2027-01-06': N(
    'JPM $1.65 quarterly. The ex-date drop is mostly mechanical and small versus the share price. Neutral as a standalone directional call.',
    'high',
  ),
  'div-large-2027-01-08': N(
    'AXP, MA, and VZ quarterlies. Mechanical open adjustment. Neutral directionally.',
    'high',
  ),
  'div-special-2027-01-15': N(
    'BKE special about $2.50 is the one most likely to show a visible open gap. FCX, ABBV, and ABT are smaller relative to price. Neutral: the date is not a buy or sell by itself.',
    'high',
  ),
  'div-large-2027-02-12': N(
    'LLY $1.99 and AMGN $2.64. Mechanical adjustment. Neutral directionally.',
    'high',
  ),
  'div-large-2027-02-18': N(
    'MSFT $0.98 is small versus the share price. Neutral.',
    'high',
  ),

  'lockup-ant-2027-01-05': N(
    'ANT closed at $153.37 on Dec 30, about 85% above the $83 IPO price. Up to 303M shares unlock Jan 5, about 22% of the current float. The same-size Dec 15 unlock did not break the stock; ANT rose that day. January is different: Nasdaq-100 buying is done, and the average analyst target near $149 is already below the price. Eligible to sell is not the same as sold. Do not short only because of the unlock, and do not buy only because December absorbed supply.',
  ),
  'lockup-buda-2027-01-07': S(
    'BUDA is a 12-month lockup. Public calendars show about 10M shares, roughly 79% of market cap, and more than a year of average volume. The stock is already about 21–26% below the $7.50 IPO. Sell lean into the unlock window. Confirm whether the free day is Jan 7 or Jan 11.',
  ),
  'lockup-csqr-stdn-2027-01-11': S(
    'CSQR closed at $16.79, about 20% below the $21 IPO. STDN closed at $7.14, about 52% below the $15 IPO. StockAnalysis shows CSQR unlocking about 107M shares and STDN about 151M. Both stocks are already weak, so the unlock is a supply event on a broken IPO. Confirm Jan 11 vs Jan 12. Sell lean into the unlock window, with the risk that a washed-out stock can bounce if holders do not sell.',
  ),
  'lockup-ant-2027-01-19': N(
    'Second January Anthropic stage, up to about 353–354M shares. Direction depends on how Jan 5 traded. If Jan 5 is absorbed on strong volume, this date is another supply test, not an automatic sell. If Jan 5 sells off hard, wait for that evidence before leaning short.',
  ),
  'lockup-sctx-2027-01-19': N(
    'SCTX unlock is small: about 500K shares and roughly $6M, about 3% of market cap and under two days of volume. The stock is below the $15 IPO, but the unlock itself is not large enough for a directional sell. Neutral. Confirm Jan 19 vs Jan 20.',
  ),
  'lockup-jmke-ref-2027-01-25': S(
    'JMKE closed at $18.20 versus a $23 IPO. The 180-day count ends Jan 25, and StockAnalysis lists Jan 26 as the first free day with about 274M shares, roughly 6x the IPO float. Blackstone and the founder are affiliates, so resales still face Rule 144 or registration limits. REF closed at $14.19, below its $15 IPO, with about 45M shares unlocking. Sell lean for the supply overhang, especially REF. JMKE’s affiliate limits make a first-day dump less automatic.',
  ),
  'lockup-apmd-2027-01-26': S(
    'APMD traded around $17, near or a bit above the $16 IPO, but well off the post-IPO peak. About 27.8M shares unlock, around 70% of the company and roughly 80 sessions of volume. A Feb 28 PDUFA comes after the unlock, so lockup selling can hit before the FDA date. Calendars list Jan 26 or Jan 27. Sell lean into the unlock.',
  ),
  'lockup-imc-2027-01-28': S(
    'IMC is the most extreme small-cap unlock on this calendar. About 101M shares, roughly 96% of market cap, and thousands of days of average volume. The stock had more than doubled from the IPO into late December. A stock that already ran hard into a near-total unlock is a classic supply setup. Sell lean. Confirm Jan 28 vs Feb 1.',
    'high',
  ),
  'lockup-atto-2027-01-31': S(
    'ATTO unlock is about 26.7M shares, roughly 59% of market cap and about 55 days of volume. The stock is near the $17 IPO. Sell lean into the unlock. Confirm Jan 31 vs Feb 1.',
  ),
  'lockup-feb1-cluster': S(
    'BRVE traded near $32–$33, about 80% above the $18 IPO. StockAnalysis shows about 51.9M shares unlocking, most of the company. IMC’s alternate date is Feb 1, with about 101M shares. Sell lean into this cluster. Confirm Feb 1 vs Feb 2 for BRVE.',
  ),
  'lockup-ant-2027-02-02': N(
    'Last large fixed-date Anthropic stage in this window, about 353–354M shares. After this, the bigger releases are tied to earnings. Stay neutral until the January stages show whether early holders are actually selling.',
  ),
  'lockup-feb2-cluster': S(
    'BLSM unlock about 21.3M shares / 67% of market cap, stock about 17% below the $16 IPO. LTGO about 44M shares / 66% of market cap, stock about 32% below the $18 IPO. TP about 10.7M shares. Sell lean for BLSM and LTGO: large supply on stocks already below IPO. Confirm Feb 2–4.',
  ),
  'lockup-feb7-cluster': N(
    'ADBT, FOIL, and VOGX are standard 180-day lockups. Unlock size versus current float was not fully verified on Dec 30. Neutral until share count and volume are checked. Confirm Feb 7 vs Feb 8.',
    'low',
  ),
  'lockup-snsc-2027-02-11': N(
    'SNSC is a smaller six-month lockup from a $5 IPO. Current price and unlock size versus volume were not fully verified. Neutral.',
    'low',
  ),
  'lockup-etra-oig-2027-03-16': S(
    'ETRA unlock about 39.4M shares, roughly 63% of market cap and about 61 days of volume. The stock is about 36% below the $15 IPO. OIG’s pre-IPO stake was about $948M at the $12 IPO price. Sell lean into the unlock, especially ETRA. Confirm Mar 16 vs Mar 17.',
  ),
  'lockup-spcx-2027-03-18': N(
    'SPCX closed at $151 on Dec 30, up from the December low but still about 32% below the June high. The Mar 18 stage is up to 176M shares, about 1.3% of shares outstanding, much smaller than the Dec 8 unlock of up to 797.6M. The larger nearby risk is the Q4 earnings-tied release of up to 351.9M shares, date not set. Neutral on Mar 18 alone.',
  ),
  'lockup-adrx-2027-03-23': S(
    'ADRX pre-IPO stake was about $1.37B at the $17 IPO price. The stock was about 17% below IPO in late December. That is a large supply event relative to a recent biotech IPO. Sell lean. Confirm Mar 23 vs Mar 24.',
  ),
  'lockup-accv-2027-03-28': S(
    'ACCV pre-IPO stake was about $1.62B at the $18 IPO price. Calendars disagree: Stackyear lists Mar 28, another calendar lists Mar 1. Sell lean once the prospectus date is confirmed, because the unlock is large versus a new listing.',
    'low',
  ),
  'lockup-apr6': N(
    'RTSN pre-IPO stake about $55M at IPO; TRXB about $268M. RTSN is too small for a high-confidence call. TRXB is a medium biotech unlock. Neutral until current price and volume are rechecked. Confirm Apr 6 vs Apr 7.',
    'low',
  ),
  'lockup-apr12': S(
    'IAM pre-IPO stake about $608M at the $16 IPO. AMRO about $101M at $4.25. Sell lean for IAM if the stock is still near or above IPO; AMRO is smaller. Recheck current price before acting.',
    'low',
  ),
  'lockup-cty-2027-04-13': S(
    'CTY pre-IPO stake about $731M at the $18 IPO. The stock was about 15% above IPO in late December. A large unlock after a modest IPO gain is a supply setup. Sell lean. Confirm Apr 13 vs Apr 14.',
  ),
  'lockup-lyca-2027-04-20': S(
    'LYCA was about 156% above the $18 IPO in late December, with a pre-IPO stake around $673M. A stock that already ran hard into a large unlock is a classic supply setup. Sell lean. Confirm Apr 20 vs Apr 21.',
  ),
  'lockup-apr27': S(
    'ASPE pre-IPO stake about $296M at $15. BBTX about $646M at $16; the stock was about 5% below IPO. Sell lean for BBTX because the unlock is large versus a new listing. ASPE is smaller. Confirm Apr 27 vs Apr 28.',
    'low',
  ),
  'lockup-may11': N(
    'VVVV IPO $18 and WWB IPO $17. Current price and unlock size versus volume were not fully verified on Dec 30. Neutral until those numbers are checked.',
    'low',
  ),
  'lockup-exyn-2027-05-14': N(
    'EXYN is a 12-month lockup. Unlock size versus float was not fully verified. Neutral.',
    'low',
  ),
  'lockup-spcx-2027-05-17': N(
    'Same 176M-share size as March. By May the stock will have traded through Q4 and possibly Q1 unlocks. Neutral until those earlier stages show whether extended-lockup holders are selling.',
    'low',
  ),
  'lockup-uptrend-2027-05-24': N(
    'Ticker and listing status were not confirmed. Neutral until the prospectus and quote are verified.',
    'low',
  ),

  'index-spx-proforma-2027-03-05': N(
    'No official March 2027 S&P add/delete list exists yet. Candidate screens mention names such as SCCO, HEI, MDLN, and ALAB, but the committee has discretion and those are not trades. Stay neutral until S&P publishes the list. After the announcement, additions have a mechanical buy lean into the Mar 19 close; deletions have a mechanical sell lean.',
    'high',
  ),
  'index-ndx-announce-2027-03-12': N(
    'Nasdaq-100 March names are not announced. Neutral until the official list. After announcement, additions can see forced buying into the Mar 22 open.',
    'high',
  ),
  'index-spx-effective-2027-03-19': N(
    'The date is confirmed. The stocks are not. Neutral on the index itself. Once names are out, the directional lean is buy additions and sell deletions into the close, sized for how much was already priced in.',
    'high',
  ),
  'index-effective-2027-03-22': N(
    'Monday open after the rebalance. Residual flow can continue, but the clean mechanical trade is usually the prior close. Neutral unless the announced names are still moving on leftover index demand.',
  ),

  'fda-RHHBY-2027-01-10': N(
    'Roche / Genentech sBLA for Enspryng in MOGAD. Large-cap label expansion. Even a clean decision is unlikely to dominate Roche’s stock. Neutral.',
    'high',
  ),
  'fda-DYN-2027-01-21': N(
    'DYN closed at $17.19, well below the 52-week high near $27. The BLA has priority review and a Jan 21 PDUFA for accelerated approval based on dystrophin. Cash plus securities were about $1.13B, with runway into Q2 2028. Binary into the date. Neutral beforehand. A clean approval can lift the stock; a CRL can gap it down.',
  ),
  'fda-INSM-2027-01-28': N(
    'INSM closed at $170.34. Sanofi agreed on Nov 23, 2026 to buy Insmed for $175 cash. Shareholders vote Feb 9, 2027. The Arikayce frontline PDUFA still matters for the franchise, but the stock is pinned near the deal price. Neutral: FDA upside is capped unless the deal breaks.',
    'high',
  ),
  'fda-PRAX-2027-01-29': N(
    'PRAX closed at $331. Ulixacaltamide remains on track for Jan 29, and the company finished postmarketing talks. Days earlier, FDA issued a CRL for the separate relutrigine filing. That raises process risk even though the company says the tremor review is unchanged. Neutral into a binary date.',
  ),
  'fda-PHAR-2027-01-30': N(
    'Pharming sNDA for lower Joenja doses in younger APDS patients. Label expansion, not a first approval. Neutral for a directional stock call unless the rest of the Pharming story is already in play.',
  ),
  'fda-AGIO-2027-02-01': N(
    'AGIO closed at $30.85. FDA delayed mitapivat in sickle cell from Nov 1 to Feb 1 after a REMS-related major amendment. The stock fell about 18% on the delay. Accelerated approval is still the ask. Neutral: REMS terms can still disappoint even if the drug is approved.',
  ),
  'fda-GILD-2027-02-02': N(
    'Gilead sNDA for once-weekly oral Yeztugo PrEP. Large-cap formulation expansion. Neutral for GILD direction.',
    'high',
  ),
  'fda-BBIO-2027-02-04': N(
    'BBIO closed at $85.68 after tagging a 52-week high near $94. Oral infigratinib has priority review and a Feb 4 PDUFA, with Phase 3 data already published. The stock has already priced in a lot of approval hope. Neutral because of sell-the-news risk. A CRL would be the downside surprise.',
  ),
  'fda-VSTM-2027-02-07': N(
    'Verastem blister-pack NDA for an already marketed co-pack. Packaging change, not a new drug. Neutral.',
    'high',
  ),
  'fda-RHHBY-2027-02-09': N(
    'Roche Lunsumio VELO + Polivy for LBCL. Large-cap label expansion. Neutral.',
    'high',
  ),
  'fda-ARQT-2027-02-23': N(
    'ARQT closed at $32.25, near the 52-week high. Zoryve cream 0.05% infant atopic dermatitis PDUFA is Feb 23. The drug is already approved from age 2. Neutral: a label expansion can help the franchise, but the stock has already run and a rejection would be a surprise rather than the base case.',
  ),
  'fda-SGIOY-2027-02-23': N(
    'Shionogi Fetroja pediatric label expansion. Neutral for a directional ADR call.',
    'high',
  ),
  'fda-CGEM-2027-02-27': N(
    'CGEM traded near $7.19. Zipalertinib monotherapy has a Feb 27 PDUFA for accelerated approval in previously treated EGFR exon 20 NSCLC. Approval would also trigger a Taiho milestone. Binary small/mid biotech. Neutral into the date.',
    'low',
  ),
  'fda-APMD-2027-02-28': N(
    'AD109 / Oxnimbi has a Feb 28 PDUFA after positive Phase 3 data. Management does not expect an AdCom. The January lockup comes first and is the cleaner near-term risk. Neutral on the FDA date itself: approval is the base hope, launch and payer uptake are the open questions. Feb 28 is a Sunday.',
  ),
  'fda-BMRN-2027-02-28': N(
    'BMRN closed at $63.71. Voxzogo full-approval PDUFA is Feb 28, a Sunday. The drug is already marketed under accelerated approval. Neutral: conversion matters for durability, but BioMarin is large enough that one decision may not dominate the stock. A failure to convert would still be a real hit to the Voxzogo story.',
  ),
  'fda-PVLA-2027-02-28': N(
    'PVLA closed at $158.17, well above the 52-week low near $72 and below the $190 high. QTORIN has priority review, Breakthrough Therapy, and Phase 3 SELVA hit all six endpoints. Analysts are bullish, with an average target near $234. The stock has already priced in a lot of first-approval hope. Neutral into a binary date because of sell-the-news risk. Feb 28 is a Sunday.',
  ),
  'fda-SRPT-2027-02-28': N(
    'SRPT closed at $13.66, near the 52-week low. FDA is deciding whether to convert Amondys 45 and Vyondys 53 from accelerated to traditional approval. The confirmatory ESSENCE trial missed its primary endpoint; Sarepta is leaning on real-world evidence. Neutral: withdrawal risk is viewed as low by some analysts, but conversion is not assured. Feb 28 is a Sunday.',
  ),
  'fda-VRTX-2027-02-28': N(
    'FDA already delayed povetacicept from Nov 30 to no later than Feb 28 after a major amendment. Feb 28 is a Sunday, so the practical decision window is the prior business days. Analysts read the delay as more consistent with extra review than an imminent rejection, but hypogammaglobulinemia and labeling are still open. Vertex is large, so even a decision may not dominate the stock. Neutral.',
  ),
  'fda-EXEL-2027-03-03': N(
    'EXEL closed at $67.08, up about 53% in 2026 and near the 52-week high. FDA extended zanzalintinib + atezolizumab in colorectal cancer to Mar 3 after a major amendment. Consensus analyst target near $58 is below the price. Neutral: approval odds are widely seen as decent, but the stock has already run and a CRL would hit a crowded long.',
  ),
  'fda-NTLA-2027-03-10': N(
    'NTLA closed at $9.47, near the 52-week low. Lonvo-z has priority review, a Mar 10 PDUFA, no AdCom currently planned, and Phase 3 data showing a large attack reduction. Approval is widely expected, but the stock is weak on pricing, reimbursement, and adoption risk. Neutral.',
  ),
  'fda-BMY-2027-03-11': N(
    'Bristol Myers Reblozyl + JAK inhibitor for myelofibrosis anemia. Large-cap label expansion. Neutral.',
    'high',
  ),
  'fda-AQST-2027-03-16': N(
    'AQST closed at $4.14. Anaphylm is a Class 2 resubmission after a January 2026 CRL, with a Mar 16 PDUFA. Cash was about $90M, with more funding contingent on approval. One analyst put approval odds near 40%. Neutral: a second rejection would be severe, and approval is not priced as a lock.',
  ),
  'fda-CORT-2027-03-17': N(
    'CORT closed at $78.07, up more than 100% in 2026. FDA delayed relacorilant to Mar 17 to finish labeling after a prior CRL. The market treated the delay as constructive because talks were about the label, not new clinical data. That optimism is already in the price. Neutral into March.',
  ),
  'fda-MRK-2027-03-22': N(
    'Merck Enflonsia second RSV season. Large-cap label expansion. Neutral.',
    'high',
  ),
  'fda-AQST-2027-03-23': N(
    'Libervant final approval for ages 12+. Secondary to the Mar 16 Anaphylm decision. Neutral on this date alone.',
  ),
  'fda-GILD-2027-03-25': N(
    'Gilead Biktarvy pediatric HIV. Large-cap label expansion. Neutral.',
    'high',
  ),
  'fda-UNCY-2027-03-25': N(
    'UNCY closed at $4.48. Oxylanthanum carbonate is a Class 2 resubmission after a second CRL tied to manufacturing. PDUFA Mar 25. Cash about $59M. TDAPA reimbursement would not start until Oct 2027 even if approved. Neutral: manufacturing history keeps this binary and fragile.',
  ),
  'fda-ETON-2027-03-29': N(
    'Eton Libervant ages 6 to 11. Age expansion of an already reviewed film. Neutral unless Eton is a core holding.',
  ),
  'fda-COGT-2027-03-30': N(
    'COGT closed at $25.37, near the 52-week low, after FDA moved the NonAdvSM PDUFA from Dec 30 to Mar 30 to finalize a REMS. The delay looks procedural, but a REMS can limit uptake. Neutral.',
  ),
  'fda-ATRA-2027-03-31': N(
    'ATRA closed at $8.61. Tab-cel is a Class 2 resubmission after a second CRL on Jan 9, 2026. Pierre Fabre, not Atara, holds the BLA. Approval would unlock a $31M milestone plus royalties. Neutral: another CRL is a live risk, and Atara does not control the file.',
  ),
  'fda-HRMY-2027-04-01': N(
    'HRMY closed at $39.10. Pitolisant GR is a gastro-resistant reformulation of WAKIX, mainly patent and dosing insurance ahead of a 2030 cliff. Approval odds are high because it is a bioequivalence filing, but the date is unlikely to re-rate the stock. Neutral. The nearer risk is the January–February generic patent fight.',
  ),
  'fda-OTSKY-2027-04-06': N(
    'Otsuka Voyxact traditional-approval PDUFA Apr 6, with priority review. VISIONARY two-year data showed kidney-function stabilization. Otsuka is a large Japanese parent; the ADR may not move much. Neutral. Relevant as a competitive read-across for VERA and VRTX in IgA nephropathy.',
  ),
  'fda-INBX-2027-04-14': N(
    'INBX closed at $71.95, about half the 52-week high near $155. Ozekibart BLA for chondrosarcoma has an Apr 14 PDUFA. ChonDRAgon met its PFS endpoint. Both contract manufacturers received Form 483 observations, which the 10-Q says could lead to a CRL. Cash about $200M versus $275M debt, plus a $150M ATM. Neutral: clinical data help, manufacturing and financing risk keep this from a buy lean.',
  ),
  'fda-JAZZ-2027-04-16': N(
    'Jazz cannabidiol oral capsule formulation. Formulation NDA. Neutral.',
    'high',
  ),
  'fda-MRK-2027-04-22': N(
    'Merck Idvynso HIV label / 96-week data. Large-cap supplement. Neutral.',
    'high',
  ),
  'fda-PHVS-2027-04-23': N(
    'PHVS closed at $30.05, below the 52-week high near $43. Deucrictibant IR on-demand HAE PDUFA is Apr 23. Phase 3 supported the filing, and a separate XR prophylaxis NDA is planned for H1 2027. Neutral into a first-approval binary. Competition from Intellia’s gene-editing HAE program is a later commercial risk.',
  ),
  'fda-ORGO-2027-04-24': S(
    'ORGO closed at $0.60. The company said in its Q3 10-Q that the Apr 24 Amnuvx PDUFA is expected to be extended after 18 Norwood inspection remediation items, with work targeted by Sep 30, 2027. Q3 revenue fell about 70% after Medicare skin-substitute coverage changes. Cash was about $21M. Sell lean: the dated catalyst is stale, and the operating story is still deteriorating. This is a company call, not a bet that FDA acts on Apr 24.',
  ),
  'fda-UTHR-2027-04-26': N(
    'UTHR closed at $552.87. Nebulized Tyvaso for IPF has an Apr 26 PDUFA after TETON-1 and TETON-2 met FVC endpoints. Review is standard, not priority. United Therapeutics is large, so the decision matters but is not the whole stock. Neutral into a binary label expansion.',
  ),
  'fda-IMNM-2027-04-28': N(
    'IMNM closed at $13.63, near the 52-week low of $13.10 and far below the $30 high. Varegacestat Phase 3 RINGSIDE cut progression risk 84% versus placebo. Cash about $462M. The data package is strong, but the stock has already de-rated. Neutral into the binary: approval can bounce a washed-out name, and a CRL would hit a stock already at lows.',
  ),
  'fda-NICXF-2027-04-30': N(
    'Nicox NCX 470 glaucoma NDA. Small ADR. Neutral until the filing details and cash runway are rechecked closer to the date.',
    'low',
  ),
  'fda-AXSM-2027-05-01': N(
    'AXSM closed at $137.82, about 45% below the 52-week high after a CCO departure and Auvelity launch worries. AXS-12 has a May 1 PDUFA and no AdCom planned. The recent selloff is mostly about the commercial business, not this filing. Neutral on the PDUFA.',
  ),
  'fda-QURE-2027-05-01': N(
    'QURE closed at $18.29. AMT-130 has priority review and a May 1 PDUFA, with an advisory committee tentatively planned. The filing rests on 36-month external-control data after a weaker longer-term readout and a prior FDA fight. This is one of the highest-risk binaries on the calendar. Neutral, with a wide outcome range. May 1 is a Saturday; last federal business day is Apr 30.',
  ),
  'fda-ARWR-2027-05-02': N(
    'ARWR closed at $43.48, near the 52-week low. Plozasiran sHTG sNDA has priority review, STAR pilot status, and a May 2 PDUFA; FDA could act earlier. Phase 3 showed deep triglyceride cuts and fewer pancreatitis events. Neutral: the stock is washed out, but this is still a binary label expansion and May 2 is a Sunday.',
  ),
  'fda-VERA-2027-05-03': N(
    'VERA closed at $29.91, down about 43% over the past year. Trutakna already has accelerated approval. The May 3 sBLA seeks full approval on ORIGIN 3 eGFR data. Neutral: conversion is the base hope, but IgAN competition from Otsuka and later Vertex is already part of the tape.',
  ),
  'fda-BBIO-2027-05-08': N(
    'Encaleret ADH1 PDUFA is May 8, a Saturday. Phase 3 CALIBRATE hit its endpoints, and FDA is not currently planning an AdCom. This date comes after the Feb 4 infigratinib decision, so the stock path into May depends on February. Neutral on May alone.',
  ),
  'fda-BLTE-2027-05-12': N(
    'BLTE closed at $123.31, near the 52-week low. FDA extended tinlarebant from Feb 12 to May 12 to review extra information. The company said FDA has not flagged a major safety or manufacturing issue and is not planning an AdCom. Neutral: the delay already hit the stock, and May is still binary.',
  ),
  'fda-BMY-2027-05-13': N(
    'Bristol Myers mezigdomide combo for relapsed myeloma. Large-cap NDA. Neutral for BMY direction.',
    'high',
  ),
  'fda-ZBIO-2027-05-27': N(
    'ZBIO closed at $22.01, well below the 52-week high near $40. Obexelimab IgG4-RD BLA has a May 27 PDUFA. INDIGO Phase 3 was published in NEJM. Neutral into a first-approval binary. SLE and other pipeline readouts can move the stock before May.',
  ),
  'fda-BMRN-2027-05-30': N(
    'Voxzogo hypochondroplasia PDUFA is May 30, a Sunday. This is a label expansion after the February full-approval decision. Neutral on May alone; February is the more important Voxzogo date.',
  ),
  'fda-IDYA-2027-05-30': N(
    'IDYA closed at $25.77, at a 52-week low. Darovasertib + crizotinib has priority review, RTOR, and a May 30 PDUFA, with no AdCom currently planned. May 30 is a Sunday. A mid-2027 overall-survival interim sits near the same window and may matter more for peak value than the approval itself. Neutral.',
  ),

  'cond-ant-fy26': S(
    'This stage can free up to 1.7B shares, far larger than the January dated releases. No earnings date yet. Sell lean once the date is known, because the supply is large versus the float. Recheck after FY26 results and the first two trading days.',
  ),
  'cond-spcx-q4': N(
    'Up to 351.9M shares, about 2.6% of the company, two trading days after Q4 results. Larger than the March stage, smaller than December’s unlock. Neutral until the earnings date and the stock’s reaction to results are known.',
    'low',
  ),
  'cond-ant-180': S(
    'Up to 3.0B shares at the earlier of Q1 results plus two trading days or the 180th day, May 18. This is the largest Anthropic stage in the window. Sell lean into that supply, unless earlier stages show holders are not selling.',
  ),
  'opec-ministerial-2027-06-06': N(
    'WTI settled at $76.36 and Brent at $87.03 on Dec 30, 2026, after a surprise U.S. crude build. OPEC+ left required production unchanged at the Nov 29 meeting and deferred the next output decision to June 6, 2027, or earlier if markets require it. The seven-country voluntary cuts were already fully restored by September 2026, while a broader cut layer from 2022 was still described as in place. A new cut would support crude. A hold or a further increase would fit the 2027 surplus forecasts. The decision itself is not known yet, so the lean into the meeting is neutral.',
  ),
  'opec-jmmc-early-2027': N(
    'The monitoring committee reviews compliance and market conditions. It can recommend a change or call a ministerial meeting, and recent sessions have not themselves set new quotas. Neutral until OPEC publishes the date and the statement.',
    'low',
  ),
  'opec-early-ministerial': N(
    'An earlier meeting is allowed, not scheduled. Crude can reprice if ministers cut or raise output, but there is no date and no decision to lean on. Neutral until OPEC calls the meeting.',
    'low',
  ),
  'deal-sgry-2027-01-25': N(
    'Surgery Partners still has a scheduled Jan 25 vote on the $25 cash HealthSpan deal, but the special committee said on Dec 28 that UnitedHealth’s unsolicited $28 proposal, plus a ticking fee of up to $2, is reasonably likely to become a superior proposal. The board still recommends the HealthSpan deal, and the vote date has not moved. Neutral: the stock can gap if the vote is adjourned, the HealthSpan deal is topped, or the higher bid fails to become a signed agreement.',
  ),
  'index-2027-01-04': N(
    'AXM joins the S&P 500 and IONQ joins the MidCap 400 before the Jan 4 open. Index buying can support an addition into the effective date, and the AXM spin-off is expected the same day. Neutral until the first-day volume and whether the spin terms are clean are visible. EQH leaves the MidCap 400 because of the Corebridge deal.',
  ),
  'index-2027-01-05': N(
    'Aptiv leaves the S&P 500 before the Jan 5 open and joins the SmallCap 600. Deletion selling can pressure the stock, and the small-cap add may offset only part of that flow. Neutral without a fresh read on how much of the deletion is already priced in.',
  ),
}

function fallback(event: CatalystDraft): Call {
  if (event.id.startsWith('sec-')) return N('Found automatically and not researched yet, so there is no buy or sell lean.', 'low')
  if (event.id.startsWith('index-sp-')) return N('This is an expected day, not an announced one. No companies are known yet, so there is no lean.', 'low')
  if (event.type === 'fda') {
    return N(
      'FDA goal dates are binary. Approval is often partly priced in, and a rejection can gap a smaller stock. Without a fresh company-specific setup, the pre-event call is neutral. Recheck the filing, cash runway, and whether the stock already ran into the date.',
      'low',
    )
  }
  if (event.type === 'lockup') {
    return N(
      'A lockup end creates possible supply, not confirmed selling. Neutral until unlock size versus average volume and the post-IPO price path are checked.',
      'low',
    )
  }
  if (event.type === 'dividend') {
    return N(
      'Ex-dividend dates usually produce a mechanical open adjustment near the cash amount. That is not a directional edge.',
      'high',
    )
  }
  if (event.type === 'opec') {
    return N(
      'OPEC+ production meetings can cut or raise crude supply, but the outcome is unknown before the statement. Neutral until the decision is published.',
    )
  }
  if (event.type === 'buyback') {
    return N(
      'An open buyback authorization is support only if the company is actually buying. The authorization itself is not a dated purchase. Neutral until the latest repurchase filing and the share-price setup are checked.',
      'low',
    )
  }
  if (event.type === 'deal') {
    return N(
      'A cash merger vote usually leaves the stock pinned near the deal price. The date matters if the vote fails, a higher bid appears, or a closing condition slips. Neutral into the scheduled vote or hearing.',
    )
  }
  if (event.type === 'opex') {
    return N(
      'OpEx is a volatility and pinning event, not a directional stock call. Watch large open-interest strikes into Friday and possible range expansion the next week. March is the exception only because it overlaps the index rebalance.',
      'high',
    )
  }
  return N('Not enough current evidence for a directional lean.', 'low')
}

export function enrichEvent(event: CatalystDraft): CatalystEvent {
  const call = BY_ID[event.id] ?? fallback(event)
  return { ...event, ...call, asOf: event.id.startsWith('sec-') ? CHECKED_ON : AS_OF }
}
