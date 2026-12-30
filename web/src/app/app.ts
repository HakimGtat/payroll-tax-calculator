import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subject, catchError, debounceTime, merge, of, startWith, switchMap, tap } from 'rxjs';
import { HOURS_A_DAY, PayWindows, Slice } from './pay-windows';
import { PayFrequency, PayrollResult, PayrollService } from './payroll';

const optionalAmount = () =>
  new FormControl<number | null>(null, [Validators.min(0), Validators.max(999_999.99)]);

/** Reads "2,500.00" or "$2500" as 2500. Anything that is not a dollar amount gives null. */
function readMoney(text: string): number | null {
  const plain = text.replace(/[$,\s]/g, '');
  return /^(\d+\.?\d{0,2}|\.\d{1,2})$/.test(plain) ? Number(plain) : null;
}

function writeMoney(amount: number): string {
  return amount.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function grossRange(control: AbstractControl<string>) {
  const amount = readMoney(control.value);
  return amount !== null && amount >= 0.01 && amount <= 1_000_000 ? null : { gross: true };
}

@Component({
  imports: [ReactiveFormsModule, CurrencyPipe, PayWindows],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly payroll = inject(PayrollService);
  private readonly retry = new Subject<void>();

  protected readonly frequencies: { value: PayFrequency; label: string }[] = [
    { value: 'WEEKLY', label: 'Weekly' },
    { value: 'BIWEEKLY', label: 'Every 2 weeks' },
    { value: 'SEMI_MONTHLY', label: 'Twice a month' },
    { value: 'MONTHLY', label: 'Monthly' },
  ];

  protected readonly form = new FormGroup({
    grossPay: new FormControl('2,500.00', { nonNullable: true, validators: grossRange }),
    payFrequency: new FormControl<PayFrequency>('BIWEEKLY', { nonNullable: true }),
    federalClaim: optionalAmount(),
    ontarioClaim: optionalAmount(),
    ytdPensionable: optionalAmount(),
    ytdCpp: optionalAmount(),
    ytdCpp2: optionalAmount(),
    ytdEi: optionalAmount(),
  });

  protected readonly result = signal<PayrollResult | null>(null);
  protected readonly working = signal(false);
  protected readonly problem = signal('');
  /** The deduction being pointed at, in a window or in the list. */
  protected readonly active = signal<string | null>(null);

  /** Zero lines are left out. Second CPP is zero for most pays. */
  protected readonly deductions = computed<Slice[]>(() => {
    const r = this.result();
    if (!r) {
      return [];
    }
    const slice = (key: string, name: string, amount: number) => ({ key, name, amount, share: amount / r.grossPay });
    return [
      slice('cpp', 'Canada Pension Plan', r.cpp),
      slice('cpp2', 'Second CPP (CPP2)', r.cpp2),
      slice('ei', 'Employment Insurance', r.ei),
      slice('federal', 'Federal tax', r.federalTax),
      slice('ontario', 'Ontario tax', r.ontarioTax),
    ].filter((deduction) => deduction.amount > 0);
  });

  /** Workdays that one pay covers, counting 52 weeks of 5 days. */
  protected readonly days = computed(() => (52 * 5) / (this.result()?.payPeriods ?? 26));

  protected readonly total = computed(() => {
    const r = this.result();
    return r ? r.grossPay - r.netPay : 0;
  });

  /** The working time that earns this share of the pay, such as "2 days 1 h 23 min". */
  protected workTime(share: number): string {
    const minutes = Math.round(share * this.days() * HOURS_A_DAY * 60);
    const days = Math.floor(minutes / (HOURS_A_DAY * 60));
    const hours = Math.floor(minutes / 60) % HOURS_A_DAY;
    const parts = [
      days ? `${days} ${days === 1 ? 'day' : 'days'}` : '',
      hours ? `${hours} h` : '',
      minutes % 60 ? `${minutes % 60} min` : '',
    ];
    return parts.filter(Boolean).join(' ') || 'under a minute';
  }

  constructor() {
    // Recalculate shortly after typing stops. switchMap drops answers that arrive too late.
    merge(this.form.valueChanges.pipe(tap(() => this.working.set(true)), debounceTime(250)), this.retry)
      .pipe(
        startWith(null),
        switchMap(() => this.calculate()),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.result.set(result);
        this.working.set(false);
      });
  }

  protected tryAgain() {
    this.retry.next();
  }

  protected tidyGross() {
    const amount = readMoney(this.form.controls.grossPay.value);
    if (amount !== null) {
      this.form.controls.grossPay.setValue(writeMoney(amount), { emitEvent: false });
    }
  }

  private calculate() {
    this.problem.set('');
    if (this.form.invalid) {
      this.problem.set(
        this.form.controls.grossPay.invalid
          ? 'Enter a pay from $0.01 to $1,000,000.'
          : 'Claim and year-to-date amounts must be from $0 to $999,999.99.',
      );
      return of(null);
    }
    const values = this.form.getRawValue();
    return this.payroll.calculate({ ...values, grossPay: readMoney(values.grossPay) }).pipe(
      catchError((error: HttpErrorResponse) => {
        this.problem.set(this.explain(error));
        return of(null);
      }),
    );
  }

  private explain(error: HttpErrorResponse) {
    const fields: Record<string, string> | undefined = error.error?.fields;
    if (fields) {
      return Object.values(fields).join(' ');
    }
    return error.status === 0 || error.status === 504
      ? 'The calculator service is not running. Start it, then try again.'
      : 'The calculation could not be completed. Check the service log for the reason.';
  }
}
