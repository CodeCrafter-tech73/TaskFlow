const AMOUNT_PATTERN = /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/;

export function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isValidDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function getBudgetRecords(tasks) {
  return tasks.reduce((records, task) => {
    if (!task.budgetEnabled || !isValidDateKey(task.dueDate)) {
      return records;
    }

    const amount =
      typeof task.budgetAmount === 'string'
        ? task.budgetAmount.replace(/,/g, '').trim()
        : '';

    if (!AMOUNT_PATTERN.test(amount)) {
      return records;
    }

    const [wholeAmount = '0', decimalAmount = ''] = amount.split('.');
    const cents =
      BigInt(wholeAmount || '0') * 100n +
      BigInt(decimalAmount.padEnd(2, '0') || '0');

    records.push({ dateKey: task.dueDate, cents });
    return records;
  }, []);
}

export function getMonthWeeks(year, month) {
  const monthEnd = new Date(year, month + 1, 0);
  const weeks = [];
  let start = new Date(year, month, 1);

  while (start <= monthEnd) {
    const end = new Date(start);
    end.setDate(start.getDate() + 6 - start.getDay());

    if (end > monthEnd) {
      end.setTime(monthEnd.getTime());
    }

    weeks.push({ start, end });
    start = new Date(end);
    start.setDate(end.getDate() + 1);
  }

  return weeks;
}

export function sumSpendingBetween(records, start, end) {
  const startKey = toDateKey(start);
  const endKey = toDateKey(end);

  return records.reduce(
    (total, record) =>
      record.dateKey >= startKey && record.dateKey <= endKey
        ? total + record.cents
        : total,
    0n
  );
}

export function formatCurrencyCents(cents) {
  const wholeAmount = cents / 100n;
  const decimalAmount = String(cents % 100n).padStart(2, '0');
  const formattedWholeAmount = new Intl.NumberFormat('en-US').format(
    wholeAmount
  );

  return `$${formattedWholeAmount}.${decimalAmount}`;
}
