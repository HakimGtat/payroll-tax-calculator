import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subject, catchError, debounceTime, merge, of, startWith, switchMap, tap } from 'rxjs';
import { PayStrip, Slice } from './pay-strip';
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
  imports: [ReactiveFormsModule, CurrencyPipe, PayStrip],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly payroll = inject(PayrollService);
  private readonly retry = new Subject<void>();

  protected readonly frequencies: { value: PayFrequency; label: string }[] = [
    { value: 'WEEKLY', label: 'every week' },
    { value: 'BIWEEKLY', label: 'every two weeks' },
    { value: 'SEMI_MONTHLY', label: 'twice a month' },
    { value: 'MONTHLY', label: 'every month' },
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
  /** The deduction being pointed at, in the strip or in the list. */
  protected readonly active = signal<string | null>(null);

  protected readonly slices = computed<Slice[]>(() => {
    const r = this.result();
    if (!r) {
      return [];
    }
    const slice = (key: string, name: string, amount: number) => ({ key, name, amount, share: amount / r.grossPay });
    return [
      slice('net', 'Take-home pay', r.netPay),
      slice('cpp', 'Canada Pension Plan', r.cpp),
      slice('cpp2', 'Second CPP (CPP2)', r.cpp2),
      slice('ei', 'Employment Insurance', r.ei),
      slice('federal', 'Federal tax', r.federalTax),
      slice('ontario', 'Ontario tax', r.ontarioTax),
    ];
  });

  /** The deductions in two families, which is also how the strip is coloured. */
  protected readonly groups = computed(() => {
    const [, cpp, cpp2, ei, federal, ontario] = this.slices();
    const group = (title: string, slices: Slice[]) => ({
      title,
      total: slices.reduce((sum, slice) => sum + slice.amount, 0),
      // A zero line is only noise. Second CPP is zero for most pays.
      slices: slices.filter((slice) => slice.amount > 0),
    });
    return cpp ? [group('Pension and insurance', [cpp, cpp2, ei]), group('Income tax', [federal, ontario])] : [];
  });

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
