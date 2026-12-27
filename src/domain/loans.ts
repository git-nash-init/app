import { formatDate } from './dates';
import { checkAmount } from './forms';
import type { CurrencyCode, IsoDate, Loan, LoanPayment } from './types';
import { formatMoney } from './units';

/** Large enough for a home loan in rupees: one hundred crore. */
export const MAX_LOAN = 1_000_000_000;

export interface LoanState {
  loan: Loan;
  paidMinor: number;
  leftMinor: number;
  settled: boolean;
  /** Past the agreed day and not all paid back. The day itself is still on time. */
  overdue: boolean;
  dueToday: boolean;
}

export function loanStates(loans: readonly Loan[], payments: readonly LoanPayment[], today: IsoDate): LoanState[] {
  const paid = new Map<number, number>();
  for (const payment of payments) paid.set(payment.loanId, (paid.get(payment.loanId) ?? 0) + payment.amountMinor);
  return loans.map((loan) => {
    const paidMinor = paid.get(loan.id) ?? 0;
    const leftMinor = Math.max(0, loan.amountMinor - paidMinor);
    const settled = leftMinor === 0;
    return { loan, paidMinor, leftMinor, settled, overdue: !settled && loan.dueDate !== null && loan.dueDate < today, dueToday: !settled && loan.dueDate === today };
  });
}

/** What is due soonest first, then what has no agreed day, newest first. */
export function openLoans(states: readonly LoanState[]): LoanState[] {
  return states
    .filter((state) => !state.settled)
    .sort((a, b) => {
      const [x, y] = [a.loan.dueDate, b.loan.dueDate];
      if (x !== y) return x === null ? 1 : y === null ? -1 : x < y ? -1 : 1;
      return a.loan.date !== b.loan.date ? (a.loan.date < b.loan.date ? 1 : -1) : b.loan.id - a.loan.id;
    });
}

export interface LoanTotals {
  toGetMinor: number;
  toPayMinor: number;
  overdue: number;
  dueToday: number;
  /** Open loans in another currency, which are not part of the sums. */
  otherCurrency: number;
}

export function loanTotals(states: readonly LoanState[], currency: CurrencyCode): LoanTotals {
  const totals: LoanTotals = { toGetMinor: 0, toPayMinor: 0, overdue: 0, dueToday: 0, otherCurrency: 0 };
  for (const { loan, leftMinor, settled, overdue, dueToday } of states) {
    if (settled) continue;
    if (overdue) totals.overdue++;
    if (dueToday) totals.dueToday++;
    if (loan.currency !== currency) totals.otherCurrency++;
    else if (loan.direction === 'lent') totals.toGetMinor += leftMinor;
    else totals.toPayMinor += leftMinor;
  }
  return totals;
}

export interface DueNotice {
  date: IsoDate;
  title: string;
  body: string;
}

/** An iPhone keeps at most 64 notifications waiting; the weekly reminders need seven of them. */
const MAX_NOTICES = 50;

/** One notification for each day from today on which something is due, soonest first. */
export function dueNotices(states: readonly LoanState[], today: IsoDate): DueNotice[] {
  const days = new Map<IsoDate, LoanState[]>();
  for (const state of openLoans(states)) {
    const { dueDate } = state.loan;
    if (dueDate !== null && dueDate >= today) days.set(dueDate, [...(days.get(dueDate) ?? []), state]);
  }
  return [...days].slice(0, MAX_NOTICES).map(([date, due]) => {
    const left = ({ loan, leftMinor }: LoanState) => formatMoney(leftMinor, loan.currency);
    if (due.length === 1) {
      const { loan } = due[0];
      return loan.direction === 'lent'
        ? { date, title: `${loan.person} is due to pay you back today`, body: `${left(due[0])} is still owed to you.` }
        : { date, title: `You are due to pay ${loan.person} back today`, body: `${left(due[0])} is left to pay.` };
    }
    const lines = due.slice(0, 3).map((state) => (state.loan.direction === 'lent' ? `${state.loan.person} owes you ${left(state)}.` : `You owe ${state.loan.person} ${left(state)}.`));
    if (due.length > 3) lines.push(`And ${due.length - 3} more.`);
    return { date, title: `${due.length} repayments are due today`, body: lines.join(' ') };
  });
}

const samePerson = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** What is still open with one person, over all loans in the same direction and currency. */
export function openWith(states: readonly LoanState[], loan: Loan): { count: number; leftMinor: number } {
  const same = states.filter(
    (state) => !state.settled && state.loan.direction === loan.direction && state.loan.currency === loan.currency && samePerson(state.loan.person, loan.person)
  );
  return { count: same.length, leftMinor: same.reduce((sum, state) => sum + state.leftMinor, 0) };
}

/** Names used before, most recent first, matching what has been typed so far. */
export function suggestPeople(loans: readonly Loan[], typed: string, limit = 4): string[] {
  const start = typed.trim().toLowerCase();
  const names = new Map<string, string>();
  for (const loan of loans) {
    const person = loan.person.trim();
    if (!names.has(person.toLowerCase())) names.set(person.toLowerCase(), person);
  }
  return [...names].filter(([key]) => key.startsWith(start) && key !== start).map(([, name]) => name).slice(0, limit);
}

/** Checks a loan's amount and dates against what has been paid back already. */
export function checkLoan(
  values: { amount: string; person: string; date: IsoDate; dueDate: IsoDate | null },
  payments: readonly LoanPayment[],
  currency: CurrencyCode
): { minor: number; amount: string | null; person: string | null; date: string | null } {
  const { minor, error } = checkAmount(values.amount, 'Enter the amount', MAX_LOAN);
  const paid = payments.reduce((sum, payment) => sum + payment.amountMinor, 0);
  const first = payments.reduce<IsoDate | null>((day, payment) => (day === null || payment.date < day ? payment.date : day), null);
  return {
    minor,
    amount: error ?? (minor < paid ? `${formatMoney(paid, currency)} has been paid back already, so it cannot be less than that.` : null),
    person: values.person.trim() ? null : 'Enter a name',
    date:
      first !== null && values.date > first
        ? `The first repayment was on ${formatDate(first)}. Pick that day or an earlier one.`
        : values.dueDate !== null && values.dueDate < values.date
          ? 'The day to pay it back is before the day of the loan.'
          : null,
  };
}

export function checkRepayment(text: string, date: IsoDate, state: LoanState): { minor: number; error: string | null } {
  const { minor, error } = checkAmount(text, 'Enter how much was paid back', MAX_LOAN);
  if (error) return { minor: 0, error };
  if (minor > state.leftMinor) return { minor: 0, error: `Only ${formatMoney(state.leftMinor, state.loan.currency)} is left to pay.` };
  if (date < state.loan.date) return { minor: 0, error: `The loan started on ${formatDate(state.loan.date)}. Pick that day or a later one.` };
  return { minor, error: null };
}
