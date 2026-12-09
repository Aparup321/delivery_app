import type {
  EarningsPoint,
  EarningsSummary,
  EarningsYear,
  Payout,
} from '../types/earnings'

/** Demo earnings figures for the signed-in partner. */
export const earningsSummary: EarningsSummary = {
  today: 1240,
  week: 7480,
  month: 26140,
  deliveriesToday: 8,
  deliveriesWeek: 46,
  deliveriesMonth: 172,
  averagePerDelivery: 155,
  incentive: 120,
  changePercent: 12,
}

/**
 * Demo all-time earnings by calendar year. Live sessions replace this list
 * with totals derived from completed deliveries, so the screen keeps working
 * without a backend.
 */
export const earningsYears: EarningsYear[] = [
  { year: 2026, amount: 284650, deliveries: 1842 },
  { year: 2025, amount: 312480, deliveries: 2016 },
  { year: 2024, amount: 268900, deliveries: 1730 },
]

/**
 * Demo month-by-month split for each year above, January to December. Each
 * row adds up to that year's `amount`; the chart buckets it and the month
 * labels are localised at render time.
 */
export const earningsYearSeries: Record<number, number[]> = {
  2026: [
    18200, 19850, 22400, 24100, 23800, 25600, 27200, 26100, 24700, 25300,
    19400, 28000,
  ],
  2025: [
    23800, 24200, 25600, 26100, 25800, 25400, 26800, 27200, 26300, 25800,
    27580, 27900,
  ],
  2024: [
    20800, 21400, 22100, 22600, 21800, 22900, 23400, 23100, 22400, 21900,
    22800, 23700,
  ],
}

export const earningsChart: EarningsPoint[] = [
  { label: '9 AM', amount: 320 },
  { label: '11 AM', amount: 480 },
  { label: '1 PM', amount: 760 },
  { label: '3 PM', amount: 540 },
  { label: '5 PM', amount: 890 },
  { label: '7 PM', amount: 1240 },
]

export const payouts: Payout[] = [
  {
    id: '#PAY-2291',
    period: 'Week of 27 Oct',
    amount: 7480,
    status: 'Processing',
    paidOn: 'Expected 05 Nov',
  },
  {
    id: '#PAY-2264',
    period: 'Week of 20 Oct',
    amount: 6915,
    status: 'Paid',
    paidOn: '25 Oct 2026',
  },
  {
    id: '#PAY-2240',
    period: 'Week of 13 Oct',
    amount: 7230,
    status: 'Paid',
    paidOn: '18 Oct 2026',
  },
]

/** Working hours and rating shown on the dashboard. */
export const dashboardStats = {
  workingHours: '6h 20m',
  rating: 4.8,
}
