import { DatabaseSync } from 'node:sqlite';

import { decodeBackup, encodeBackup, mergeBackup } from '@/db/backup';
import { MIGRATIONS } from '@/db/schema';
import { checkLoan, checkRepayment, defaultSettings, dueNotices, loanStates, loanTotals, openLoans, openWith, suggestPeople } from '@/domain';
import { aLoan, aRepayment } from '@/testing/builders';

const TODAY = '2026-12-27';

describe('money owed', () => {
  const ravi = aLoan('Ravi', 500000, { dueDate: '2026-12-26' });
  const again = aLoan('ravi ', 100000, { date: '2026-12-20' });
  const meera = aLoan('Meera', 80000, { direction: 'borrowed', dueDate: TODAY });
  const paid = aLoan('Asha', 30000);
  const dollars = aLoan('Sam', 9900, { currency: 'USD' });
  const loans = [ravi, again, meera, paid, dollars];
  const payments = [aRepayment(ravi.id, 200000), aRepayment(paid.id, 10000), aRepayment(paid.id, 20000)];
  const states = loanStates(loans, payments, TODAY);

  it('takes repayments off and knows what is settled or late', () => {
    expect(states.map(({ leftMinor, settled, overdue }) => [leftMinor, settled, overdue])).toEqual([
      [300000, false, true],
      [100000, false, false],
      [80000, false, false],
      [0, true, false],
      [9900, false, false],
    ]);
  });

  it('adds up both directions in the home currency only', () => {
    expect(loanTotals(states, 'INR')).toEqual({ toGetMinor: 400000, toPayMinor: 80000, overdue: 1, dueToday: 1, otherCurrency: 1 });
  });

  it('lists what is due first, then the newest without a day', () => {
    expect(openLoans(states).map(({ loan }) => loan.person)).toEqual(['Ravi', 'Meera', 'ravi ', 'Sam']);
  });

  it('adds up what one person owes, however the name was typed', () => {
    expect(openWith(states, ravi)).toEqual({ count: 2, leftMinor: 400000 });
  });

  it('never shows less than nothing left, even if a restored backup overpays', () => {
    expect(loanStates([again], [aRepayment(again.id, 150000)], TODAY)[0]).toMatchObject({ leftMinor: 0, settled: true });
  });

  it('announces each coming day once, with what is still left', () => {
    const day = '2027-01-05';
    const list = [
      ravi,
      meera,
      aLoan('Paid', 500, { dueDate: day }),
      aLoan('Asha', 500000, { dueDate: day }),
      aLoan('Sam', 9900, { dueDate: '2027-01-02', currency: 'USD' }),
      ...['A', 'B', 'C'].map((name) => aLoan(name, 100, { dueDate: day, direction: 'borrowed' as const })),
    ];
    const notices = dueNotices(loanStates(list, [aRepayment(list[2].id, 500), aRepayment(list[3].id, 100000)], TODAY), TODAY);
    expect(notices.map(({ date, title }) => [date, title])).toEqual([
      [TODAY, 'You are due to pay Meera back today'],
      ['2027-01-02', 'Sam is due to pay you back today'],
      [day, '4 repayments are due today'],
    ]);
    expect(notices[0].body).toBe('₹800.00 is left to pay.');
    expect(notices[2].body).toMatch(/^You owe C ₹1\.00\. .*And 1 more\.$/);
    const asha = dueNotices(loanStates([list[3]], [aRepayment(list[3].id, 100000)], TODAY), TODAY);
    expect(asha[0].body).toBe('₹4,000.00 is still owed to you.');
  });

  it('stays under the number of notifications an iPhone keeps', () => {
    const many = Array.from({ length: 80 }, (_, index) => aLoan('X', 100, { dueDate: `2027-${String(1 + Math.floor(index / 28)).padStart(2, '0')}-${String(1 + (index % 28)).padStart(2, '0')}` }));
    const notices = dueNotices(loanStates(many, [], TODAY), TODAY);
    expect(notices).toHaveLength(50);
    expect(notices[0].date).toBe('2027-01-01');
  });

  it('suggests names used before', () => {
    expect(suggestPeople(loans, 'r')).toEqual(['Ravi']);
    expect(suggestPeople(loans, 'Ravi')).toEqual([]);
    expect(suggestPeople(loans, '')).toHaveLength(4);
  });

  it('refuses a repayment that is too much, too early or empty', () => {
    expect(checkRepayment('3000', TODAY, states[0])).toEqual({ minor: 300000, error: null });
    expect(checkRepayment('3000.01', TODAY, states[0]).error).toMatch(/Only ₹3,000.00 is left/);
    expect(checkRepayment('10', '2026-11-30', states[0]).error).toMatch(/started on/);
    expect(checkRepayment('', TODAY, states[0]).error).toBe('Enter how much was paid back');
  });

  it('checks a loan against what was already paid back', () => {
    const base = { amount: '5000', person: 'Ravi', date: '2026-12-01', dueDate: null };
    expect(checkLoan(base, [payments[0]], 'INR')).toEqual({ minor: 500000, amount: null, person: null, date: null });
    expect(checkLoan({ ...base, amount: '1999' }, [payments[0]], 'INR').amount).toMatch(/₹2,000.00 has been paid back/);
    expect(checkLoan({ ...base, date: '2026-12-11' }, [payments[0]], 'INR').date).toMatch(/first repayment/);
    expect(checkLoan({ ...base, dueDate: '2026-11-30' }, [], 'INR').date).toMatch(/before the day of the loan/);
    expect(checkLoan({ ...base, person: ' ', amount: '' }, [], 'INR')).toMatchObject({ amount: 'Enter the amount', person: 'Enter a name' });
    expect(checkLoan({ ...base, amount: '2500000' }, [], 'INR').amount).toBeNull();
  });
});

describe('money owed in the database and backup', () => {
  it('removes the repayments with their loan', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON;');
    for (const migration of MIGRATIONS) db.exec(migration);
    db.exec(`INSERT INTO loans (uuid, direction, person, amount_minor, currency, date, created_at, updated_at) VALUES ('l', 'lent', 'Ravi', 500, 'INR', '2026-01-01', 'a', 'a');
             INSERT INTO loan_payments (uuid, loan_id, date, amount_minor, created_at, updated_at) VALUES ('p', 1, '2026-01-02', 200, 'a', 'a');
             DELETE FROM loans;`);
    expect(db.prepare('SELECT * FROM loan_payments').all()).toEqual([]);
  });

  const lists = () => ({ vehicles: [], readings: [], clients: [], places: [], savedTrips: [], trips: [], receipts: [], income: [], loans: [], loanPayments: [] });

  it('still reads a backup made before this section existed', () => {
    const old = JSON.parse(encodeBackup(lists(), defaultSettings('IN'), 'x'));
    old.format = 1;
    delete old.entries.loans;
    delete old.entries.loanPayments;
    expect(decodeBackup(JSON.stringify(old))).toMatchObject({ rejected: 0, entries: { loans: [], loanPayments: [] } });
  });

  it('leaves out damaged loans and repayments that belong to none', async () => {
    const loan = aLoan('Ravi', 500);
    const text = encodeBackup(
      { ...lists(), loans: [loan, aLoan('Bad', 5, { dueDate: '2026-02-30' }), aLoan('Odd', 5, { direction: 'stolen' as never })], loanPayments: [aRepayment(loan.id, 100), aRepayment(99999, 100)] },
      defaultSettings('IN'),
      'x'
    );
    const backup = decodeBackup(text);
    expect(backup.rejected).toBe(2);
    expect(await mergeBackup(backup, lists(), async () => 7)).toEqual({ added: 2, alreadyThere: 0 });
  });
});
