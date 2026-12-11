import { CATEGORIES } from '../constants.js';
import { formatCurrency } from '../utils/formatCurrency.js';
import { monthLabel, prevMonth } from '../utils/month.js';

/**
 * Monthly summary: hero total for the selected month (with signed delta
 * vs the previous month) plus per-category totals. The per-category tiles
 * are also the chart's table view — every value is plain text.
 */
export default function SummaryCards({ summary, prevSummary, month, onMonthChange }) {
  const total = summary?.totalSpent ?? 0;
  const prevTotal = prevSummary?.totalSpent ?? 0;
  const delta = total - prevTotal;
  const hasDelta = Boolean(prevSummary) && delta !== 0;

  return (
    <section className="card summary-card" aria-label="Monthly summary">
      <div className="summary-head">
        <div>
          <h2>Monthly summary</h2>
          <p className="muted summary-month-label">{month ? monthLabel(month) : '—'}</p>
        </div>
        <div className="field summary-month-field">
          <label htmlFor="summary-month">Month</label>
          <input
            id="summary-month"
            type="month"
            value={month}
            max={currentMonthValue()}
            onChange={(e) => onMonthChange(e.target.value)}
          />
        </div>
      </div>

      <div className="summary-hero">
        <p className="summary-hero-label">Total spent</p>
        <p className="summary-hero-value">{formatCurrency(total)}</p>
        {prevSummary && (
          <p className={`summary-delta ${delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : ''}`}>
            {hasDelta ? (
              <>
                {delta > 0 ? '▲' : '▼'} {formatCurrency(Math.abs(delta))}
                <span className="summary-delta-vs"> vs {monthLabel(prevMonth(month))}</span>
              </>
            ) : (
              <span className="summary-delta-vs">No change vs {monthLabel(prevMonth(month))}</span>
            )}
          </p>
        )}
      </div>

      <div className="summary-grid">
        {CATEGORIES.map((c) => (
          <div key={c} className="summary-tile">
            <p className="summary-tile-label">{c}</p>
            <p className="summary-tile-value">{formatCurrency(summary?.byCategory?.[c] ?? 0)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Bound for the month input: never allow picking a future month. */
function currentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
