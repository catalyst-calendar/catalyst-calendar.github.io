export type CatalystType =
  | 'buyback'
  | 'spinoff'
  | 'index'
  | 'lockup'
  | 'dividend'
  | 'fda'
  | 'opex'
  | 'opec'
  | 'deal'
  | 'conditional'

export type DateStatus = 'confirmed' | 'rule' | 'conditional' | 'needs checking'

export type Stance = 'high-attention' | 'watch' | 'research-first'

export type Direction = 'buy' | 'sell' | 'neutral'

export type Confidence = 'low' | 'medium' | 'high'

export interface CompanyRef {
  ticker: string
  name: string
  detail?: string
}

export interface CatalystEvent {
  id: string
  date: string
  timeEt?: string
  type: CatalystType
  title: string
  companies: CompanyRef[]
  dateStatus: DateStatus
  stance: Stance
  recommendation: string
  whyItMatters: string
  researchNext: string[]
  sources: { label: string; url: string }[]
  notes?: string
  isNew?: boolean
  movedFrom?: string
  direction: Direction
  confidence: Confidence
  analysis: string
  asOf: string
}

export type CatalystDraft = Omit<CatalystEvent, 'direction' | 'confidence' | 'analysis' | 'asOf'>

export const TYPE_LABELS: Record<CatalystType, string> = {
  buyback: 'Buyback',
  spinoff: 'Spin-off',
  index: 'Index change',
  lockup: 'IPO lockup',
  dividend: 'Dividend',
  fda: 'FDA / PDUFA',
  opex: 'OpEx',
  opec: 'OPEC+ oil',
  deal: 'Deal / court',
  conditional: 'Conditional',
}
