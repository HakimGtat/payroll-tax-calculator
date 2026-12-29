import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export type PayFrequency = 'WEEKLY' | 'BIWEEKLY' | 'SEMI_MONTHLY' | 'MONTHLY';

export interface PayrollRequest {
  grossPay: number | null;
  payFrequency: PayFrequency;
  federalClaim: number | null;
  ontarioClaim: number | null;
  ytdPensionable: number | null;
  ytdCpp: number | null;
  ytdCpp2: number | null;
  ytdEi: number | null;
}

export interface PayrollResult {
  taxYear: number;
  grossPay: number;
  payPeriods: number;
  cpp: number;
  cpp2: number;
  ei: number;
  federalTax: number;
  ontarioTax: number;
  netPay: number;
  yearly: {
    taxableIncome: number;
    federalClaimUsed: number;
    ontarioClaimUsed: number;
    federalTax: number;
    ontarioBasicTax: number;
    ontarioSurtax: number;
    ontarioHealthPremium: number;
    ontarioReduction: number;
  };
}

/** Sends a pay to the Java back end. No tax math happens in the browser. */
@Injectable({ providedIn: 'root' })
export class PayrollService {
  private readonly http = inject(HttpClient);

  calculate(request: PayrollRequest) {
    return this.http.post<PayrollResult>('/api/deductions', request);
  }
}
