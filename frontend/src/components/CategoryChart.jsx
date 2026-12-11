import { useState } from 'react';
import { CATEGORIES } from '../constants.js';
import { formatCurrency } from '../utils/formatCurrency.js';
import { monthLabel } from '../utils/month.js';

/**
 * Ranked horizontal bar chart of the selected month's spending by category.
 *
 * Design notes (one series over nominal categories):
 * - one hue for every bar — identity is carried by the row labels,
 *   never by color (so no legend and no multi-hue bars)
 * - bars: 16px thick, 4px rounded data-end, square at the baseline
 * - every value is directly labeled at the tip, in text ink — so the
 *   chart needs no axis or gridlines
 * - the per-mark hover/focus tooltip adds the share of the month total;
 *   the summary tiles carry the same numbers as plain text
 */
export default function CategoryChart({ summary, month }) {
  const [hovered, setHovered] = useState(null);

  const rows = CATEGORIES.map((c) => ({
    category: c,
    amount: summary?.byCategory?.[c] ?? 0,
  })).sort(
    (a, b) => b.amount - a.amount || CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category)
  );

  const max = Math.max(...rows.map((r) => r.amount), 0.000001);
  const total = summary?.totalSpent ?? 0;
  const monthName = month ? monthLabel(month) : 'the month';

  return (
    <section className="card chart-card" aria-label="Spending by category">
      <h2>Spending by category</h2>
      <p className="muted chart-subtitle">{month ? monthLabel(month) : ''}</p>

      {summary === null ? (
        <p className="muted loading-text">Loading summary…</p>
      ) : (
        <div className="chart-rows">
          {rows.map((row, i) => {
            const pct = (row.amount / max) * 100;
            const share = total > 0 ? (row.amount / total) * 100 : 0;

            return (
              <div
                key={row.category}
                className={`chart-row${hovered === i ? ' is-hovered' : ''}`}
                tabIndex={0}
                role="img"
                aria-label={`${row.category}: ${formatCurrency(row.amount)}${
                  total > 0 ? `, ${share.toFixed(0)}% of ${monthName} spending` : ''
                }`}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(i)}
                onBlur={() => setHovered(null)}
              >
                <span className="chart-name">{row.category}</span>
                <div className="chart-track">
                  <div className="chart-bar" style={{ width: `${pct}%` }} aria-hidden="true" />
                  {hovered === i && total > 0 && (
                    <div className="chart-tooltip">
                      <span className="chart-tooltip-value">{formatCurrency(row.amount)}</span>
                      <span className="chart-tooltip-detail">
                        {row.category} · {share.toFixed(0)}% of {monthName}
                      </span>
                    </div>
                  )}
                </div>
                <span className="chart-value">{formatCurrency(row.amount)}</span>
              </div>
            );
          })}
        </div>
      )}

      {summary !== null && total === 0 && (
        <p className="muted chart-empty">
          No expenses recorded for {month ? monthLabel(month).toLowerCase() : 'this month'}.
        </p>
      )}
    </section>
  );
}
