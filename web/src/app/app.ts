import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { PayFrequency, PayrollResult, PayrollService } from './payroll';

const optionalAmount = () =>
  new FormControl<number | null>(null, [Validators.min(0), Validators.max(999_999.99)]);

@Component({
  imports: [ReactiveFormsModule, CurrencyPipe],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly payroll = inject(PayrollService);

  protected readonly frequencies: { value: PayFrequency; label: string }[] = [
    { value: 'WEEKLY', label: 'Every week (52 pays)' },
    { value: 'BIWEEKLY', label: 'Every two weeks (26 pays)' },
    { value: 'SEMI_MONTHLY', label: 'Twice a month (24 pays)' },
    { value: 'MONTHLY', label: 'Every month (12 pays)' },
  ];

  protected readonly form = new FormGroup({
    grossPay: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(0.01),
      Validators.max(1_000_000),
    ]),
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

  constructor() {
    // A printout that no longer matches the form would mislead, so clear it.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.result.set(null);
      this.problem.set('');
    });
  }

  protected calculate() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.working()) {
      return;
    }
    this.working.set(true);
    this.problem.set('');
    this.form.disable({ emitEvent: false });
    this.payroll.calculate(this.form.getRawValue()).subscribe({
      next: (result) => {
        this.result.set(result);
        this.finish();
      },
      error: (error: HttpErrorResponse) => {
        this.problem.set(this.explain(error));
        this.finish();
      },
    });
  }

  protected isWrong(name: keyof typeof this.form.controls) {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }

  private finish() {
    this.working.set(false);
    this.form.enable({ emitEvent: false });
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
