const DAY_MS = 86_400_000;

// A date as <input type="date"> writes it, in the visitor's own time zone
export const toDateInput = (value) => {
  const date = new Date(value);
  const pad = (part) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

// The same sum the API does: a month's rent for every 30 days
export const estimateTotal = (monthlyRent, startDate, endDate) => {
  const days = Math.ceil((new Date(endDate) - new Date(startDate)) / DAY_MS);
  return days > 0 ? { days, total: Math.round((monthlyRent * days) / 30) } : null;
};

export const findClash = (periods = [], startDate, endDate) =>
  periods.find(
    (period) =>
      new Date(period.startDate) < new Date(endDate) &&
      new Date(period.endDate) > new Date(startDate)
  );

const CLOSED = ['Not Available', 'Under Construction'];
// "Booked" means someone lives there today; later dates can still be requested
export const isBookable = (property) => !CLOSED.includes(property.availabilityStatus);
