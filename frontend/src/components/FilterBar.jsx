import { CATEGORIES } from '../constants.js';

/**
 * Category + date-range filters for the expense list.
 * Calls `onChange(filters)` with { category, startDate, endDate }
 * (empty string = no filter). Reset restores the defaults.
 */
export default function FilterBar({ filters, onChange, disabled }) {
  const { category, startDate, endDate } = filters;
  const hasActiveFilters = Boolean(category || startDate || endDate);

  function set(name, value) {
    onChange({ ...filters, [name]: value });
  }

  function handleReset() {
    onChange({ category: '', startDate: '', endDate: '' });
  }

  return (
    <section className="filter-bar" aria-label="Filter expenses">
      <div className="filter-fields">
        <div className="filter-field">
          <label htmlFor="filter-start">From</label>
          <input
            id="filter-start"
            type="date"
            value={startDate}
            onChange={(e) => set('startDate', e.target.value)}
          />
        </div>
        <div className="filter-field">
          <label htmlFor="filter-end">To</label>
          <input
            id="filter-end"
            type="date"
            value={endDate}
            onChange={(e) => set('endDate', e.target.value)}
          />
        </div>
        <div className="filter-field">
          <label htmlFor="filter-category">Category</label>
          <select
            id="filter-category"
            value={category}
            onChange={(e) => set('category', e.target.value)}
          >
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>
      <button
        type="button"
        className="btn btn-ghost"
        onClick={handleReset}
        disabled={disabled || !hasActiveFilters}
      >
        Reset
      </button>
    </section>
  );
}
