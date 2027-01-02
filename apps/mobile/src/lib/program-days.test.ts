import { groupByDay } from './program-days';

it("groups by the event's own days, in order of time", () => {
  const session = (id: string, startTime: string) => ({ id, startTime });
  const sessions = [
    session('second day', '2027-03-01T19:00:00.000Z'),
    session('noon', '2027-03-01T06:30:00.000Z'),
    session('morning', '2027-03-01T04:00:00.000Z'),
  ];
  expect(
    groupByDay(sessions, 'Asia/Kolkata').map(({ day, items }) => [day, items.map(({ id }) => id)]),
  ).toEqual([
    ['Mon 1 Mar', ['morning', 'noon']],
    ['Tue 2 Mar', ['second day']],
  ]);
});
