import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Subject, catchError, debounceTime, merge, of, startWith, switchMap, tap } from 'rxjs';
import { HOURS_A_DAY, PayWindows, Slice } from './pay-windows';
import { PayFrequency, PayrollResult, PayrollService } from './payroll';

/** Reads "2,500.00" or "$2500" as 2500. Anything that is not a dollar amount gives null. */
function readMoney(text: string): number | null {
  // "2500,00" is how cents are written in French. Dropping that comma would make it 250,000.
  if (/^[^.]*,\d{1,2}$/.test(text.trim())) {
    return null;
  }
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

function optionalRange(control: AbstractControl<string>) {
  const amount = readMoney(control.value);
  return !control.value.trim() || (amount !== null && amount < 1_000_000) ? null : { amount: true };
}

const optionalAmount = () => new FormControl('', { nonNullable: true, validators: optionalRange });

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

  protected readonly claims = [
    { name: 'federalClaim', label: 'Federal total' },
    { name: 'ontarioClaim', label: 'Ontario total' },
  ] as const;

  protected readonly earlier = [
    { name: 'ytdPensionable', label: 'Pensionable pay' },
    { name: 'ytdCpp', label: 'CPP' },
    { name: 'ytdCpp2', label: 'Second CPP (CPP2)' },
    { name: 'ytdEi', label: 'EI' },
  ] as const;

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
  /** Trying again helps when the service failed, not when an amount is wrong. */
  protected readonly canRetry = signal(false);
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

  /** Shows an amount as "2,500.00" once the person leaves its box. */
  protected tidy(control: FormControl<string>) {
    const amount = readMoney(control.value);
    if (amount !== null) {
      control.setValue(writeMoney(amount), { emitEvent: false });
    }
  }

  private calculate() {
    this.problem.set('');
    this.canRetry.set(false);
    const { controls } = this.form;
    if (controls.grossPay.invalid) {
      this.problem.set('Enter a pay from $0.01 to $1,000,000, such as 2,500.00.');
      return of(null);
    }
    const wrong = [...this.claims, ...this.earlier].find(({ name }) => controls[name].invalid);
    if (wrong) {
      this.problem.set(`${wrong.label} must be from $0 to $999,999.99, or empty.`);
      return of(null);
    }
    const request = {
      grossPay: readMoney(controls.grossPay.value),
      payFrequency: controls.payFrequency.value,
      federalClaim: readMoney(controls.federalClaim.value),
      ontarioClaim: readMoney(controls.ontarioClaim.value),
      ytdPensionable: readMoney(controls.ytdPensionable.value),
      ytdCpp: readMoney(controls.ytdCpp.value),
      ytdCpp2: readMoney(controls.ytdCpp2.value),
      ytdEi: readMoney(controls.ytdEi.value),
    };
    return this.payroll.calculate(request).pipe(
      catchError((error: HttpErrorResponse) => {
        this.problem.set(this.explain(error));
        this.canRetry.set(error.status !== 400);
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
