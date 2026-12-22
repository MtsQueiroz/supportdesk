import { demoTicketDate, demoTickets } from '../../src/tickets/demo-tickets';

describe('demo ticket dates', () => {
  it('uses the most recent September and November when seeding early in a new year', () => {
    const now = new Date('2027-01-12T12:00:00Z');

    expect(demoTicketDate({ month: 9, day: 24 }, now).toISOString()).toBe('2026-09-24T14:00:00.000Z');
    expect(demoTicketDate({ month: 11, day: 12 }, now).toISOString()).toBe('2026-11-12T14:00:00.000Z');
  });

  it('keeps recent tickets visible and leaves time for historical activity', () => {
    const now = new Date('2027-11-26T18:00:00Z');
    const dates = demoTickets.map(({ date }) => demoTicketDate(date, now));

    expect(dates.every((date) => date < now)).toBe(true);
    expect(dates[0].toISOString()).toBe('2027-11-26T17:00:00.000Z');
    expect(demoTicketDate({ month: 11, day: 26 }, now).toISOString()).toBe('2026-11-26T14:00:00.000Z');
    expect(demoTicketDate({ month: 11, day: 12 }, now).toISOString()).toBe('2027-11-12T14:00:00.000Z');
  });
});
