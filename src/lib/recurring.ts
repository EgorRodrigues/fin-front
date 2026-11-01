export function getRecurringForecastRange(monthCount = 6, anchor = new Date()) {
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const end = new Date(anchor.getFullYear(), anchor.getMonth() + monthCount, 0);

  return {
    startDate: toLocalDateString(start),
    endDate: toLocalDateString(end),
  };
}

export function toLocalDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getNext30DaysMaterializationRange(anchor = new Date()) {
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 30);
  return {
    startDate: toLocalDateString(start),
    endDate: toLocalDateString(end),
  };
}

export function recurringProjectionQueryKey(startDate: string, endDate: string) {
  return ['recurring-projections', startDate, endDate] as const;
}
