const formatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Dhaka',
});

export const formatDate = (value) => formatter.format(new Date(value));
export const formatPeriod = ({ startDate, endDate }) =>
  `${formatDate(startDate)} to ${formatDate(endDate)}`;
