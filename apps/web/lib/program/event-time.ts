/** Programme times are read on the clock of the event, wherever the person looking at them is. */
const local = (instant: string, timeZone: string) =>
  // Swedish writes dates the ISO way: "2027-03-04 10:00".
  new Date(instant).toLocaleString('sv-SE', { timeZone, dateStyle: 'short', timeStyle: 'short' });

/** "10:00" */
export const formatEventTime = (instant: string, timeZone: string) => local(instant, timeZone).slice(11);

/** "10:00 – 11:30" */
export const formatEventTimes = ({ startTime, endTime }: { startTime: string; endTime: string }, timeZone: string) =>
  `${formatEventTime(startTime, timeZone)} – ${formatEventTime(endTime, timeZone)}`;

/** "4 Mar 2027" */
export const formatEventDay = (instant: string, timeZone: string) =>
  new Date(instant).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone });

/** "2027-03-04T10:00", what a date and time field holds. The API reads it back on the event's clock. */
export const toFieldValue = (instant: string, timeZone: string) => local(instant, timeZone).replace(' ', 'T');
