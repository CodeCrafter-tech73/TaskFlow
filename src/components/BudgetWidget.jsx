import { useEffect, useRef, useState } from 'react';
import {
  formatCurrencyCents,
  getBudgetRecords,
  getMonthWeeks,
  sumSpendingBetween,
} from '../utils/budgetCalculations.js';

function formatWeekRange(start, end) {
  const startLabel = start.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  const endLabel = end.toLocaleDateString('en-US', {
    day: 'numeric',
  });

  return `${startLabel}–${endLabel}`;
}

function BudgetWidget({ tasks, displayedMonth }) {
  const [isOverviewOpen, setIsOverviewOpen] = useState(false);
  const [overviewYear, setOverviewYear] = useState(
    () => new Date().getFullYear()
  );
  const overviewDialogRef = useRef(null);
  const today = new Date();
  const records = getBudgetRecords(tasks);
  const monthLabel = displayedMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const isCurrentMonth =
    displayedMonth.getFullYear() === today.getFullYear() &&
    displayedMonth.getMonth() === today.getMonth();

  useEffect(() => {
    const dialog = overviewDialogRef.current;

    if (!dialog) {
      return;
    }

    if (isOverviewOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOverviewOpen && dialog.open) {
      dialog.close();
    }
  }, [isOverviewOpen]);

  function showOverview() {
    setOverviewYear(new Date().getFullYear());
    setIsOverviewOpen(true);
  }

  const currentMonthWeeks = getMonthWeeks(
    displayedMonth.getFullYear(),
    displayedMonth.getMonth()
  );
  const otherMonthTotals = currentMonthWeeks.map((week, index) => ({
    key: `${week.start.getTime()}`,
    label: `Week ${index + 1} · ${formatWeekRange(week.start, week.end)}`,
    total: sumSpendingBetween(records, week.start, week.end),
  }));
  const weekStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - today.getDay()
  );
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  const todayStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  const yearStart = new Date(today.getFullYear(), 0, 1);
  const currentMonthEnd = new Date(
    today.getFullYear(),
    today.getMonth() + 1,
    0
  );
  const currentMonthLabel = today.toLocaleDateString('en-US', {
    month: 'long',
  });
  const currentMonthTotals = [
    {
      label: 'Today',
      total: sumSpendingBetween(records, todayStart, todayStart),
    },
    {
      label: `This week · ${formatWeekRange(weekStart, weekEnd)}`,
      total: sumSpendingBetween(records, weekStart, weekEnd),
    },
    {
      label: 'This month',
      total: sumSpendingBetween(records, monthStart, monthEnd),
    },
    {
      label: `Year through ${currentMonthLabel}`,
      total: sumSpendingBetween(records, yearStart, currentMonthEnd),
    },
  ];

  const currentYear = today.getFullYear();
  const lastIncludedMonth =
    overviewYear === currentYear ? today.getMonth() : 11;
  const overviewMonths = Array.from({ length: 12 }, (_, month) => {
    const weeks = getMonthWeeks(overviewYear, month).map((week, index) => ({
      key: `${week.start.getTime()}`,
      label: `Week ${index + 1} · ${formatWeekRange(week.start, week.end)}`,
      total:
        month <= lastIncludedMonth
          ? sumSpendingBetween(records, week.start, week.end)
          : 0n,
    }));

    return {
      month,
      label: new Date(overviewYear, month, 1).toLocaleDateString('en-US', {
        month: 'long',
      }),
      weeks,
      total: weeks.reduce((total, week) => total + week.total, 0n),
    };
  });
  const yearTotal = overviewMonths.reduce(
    (total, month) => total + month.total,
    0n
  );

  return (
    <>
      <aside className="budget-widget" aria-labelledby="budget-widget-title">
        <h2 id="budget-widget-title">Budget</h2>
        <p className="budget-widget-period">
          {isCurrentMonth ? 'Spending summary' : `Weekly spending · ${monthLabel}`}
        </p>
        <p className="budget-widget-source">
          Based on enabled task budget amounts
        </p>

        <dl className="budget-summary-list">
          {(isCurrentMonth ? currentMonthTotals : otherMonthTotals).map(
            (item) => (
              <div className="budget-summary-row" key={item.label}>
                <dt>{item.label}</dt>
                <dd>{formatCurrencyCents(item.total)}</dd>
              </div>
            )
          )}
        </dl>

        <button
          type="button"
          className="budget-overview-link"
          onClick={showOverview}
        >
          View Budget Yearly Overview
        </button>
      </aside>

      <dialog
        ref={overviewDialogRef}
        className="budget-overview-dialog"
        aria-labelledby="budget-overview-title"
        onClose={() => setIsOverviewOpen(false)}
      >
        <div className="budget-overview-content">
          <div className="budget-overview-year">
            <button
              type="button"
              aria-label="Previous year"
              onClick={() => setOverviewYear((year) => year - 1)}
            >
              &larr;
            </button>
            <h2 id="budget-overview-title">{overviewYear}</h2>
            <button
              type="button"
              aria-label="Next year"
              onClick={() => setOverviewYear((year) => year + 1)}
            >
              &rarr;
            </button>
          </div>

          <div className="budget-overview-months">
            {overviewMonths.map((month) => (
              <section
                className="budget-overview-month"
                key={`${overviewYear}-${month.month}`}
                aria-label={month.label}
              >
                <div className="budget-overview-month-heading">
                  <h3>{month.label}</h3>
                  <strong>{formatCurrencyCents(month.total)}</strong>
                </div>
                <dl>
                  {month.weeks.map((week) => (
                    <div className="budget-overview-week" key={week.key}>
                      <dt>{week.label}</dt>
                      <dd>{formatCurrencyCents(week.total)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>

          <div className="budget-overview-footer">
            <p>
              <strong>
                {overviewYear === currentYear
                  ? `Year total through ${currentMonthLabel}`
                  : 'Year total'}
              </strong>
              <span>{formatCurrencyCents(yearTotal)}</span>
            </p>
            <button type="button" onClick={() => setIsOverviewOpen(false)}>
              Close
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

export default BudgetWidget;
