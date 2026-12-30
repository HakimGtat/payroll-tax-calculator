import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';
import { PayrollResult } from './payroll';

const answer: PayrollResult = {
  taxYear: 2027, grossPay: 2500, payPeriods: 26, cpp: 136.01, cpp2: 0, ei: 41,
  federalTax: 236.89, ontarioTax: 129.39, netPay: 1956.71,
  yearly: {
    taxableIncome: 64385.1, federalClaimUsed: 16879, ontarioClaimUsed: 13261, federalTax: 6159.07,
    ontarioBasicTax: 2764.2, ontarioSurtax: 0, ontarioHealthPremium: 600, ontarioReduction: 0,
  },
};

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let page: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    // jsdom has no layout, so it has no ResizeObserver either.
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(App);
    http = TestBed.inject(HttpTestingController);
    page = fixture.nativeElement;
    await fixture.whenStable();
  });

  async function type(text: string, box = '#gross') {
    const input = page.querySelector<HTMLInputElement>(box)!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await new Promise((done) => setTimeout(done, 300));
    await fixture.whenStable();
  }

  it('starts with an example pay and lowers the blinds to scale', async () => {
    const request = http.expectOne('/api/deductions');
    expect(request.request.body).toMatchObject({ grossPay: 2500, payFrequency: 'BIWEEKLY', federalClaim: null });
    request.flush(answer);
    await fixture.whenStable();
    expect(page.querySelector('.keep')!.textContent).toContain('$1,956.71');
    // 543.29 of 2,500 is 17 hours and 23 minutes out of ten 8-hour days.
    expect(page.querySelector('.time')!.textContent).toContain('2 days 1 h 23 min');
    expect(page.querySelectorAll('.frame')).toHaveLength(10);
    const drops = [...page.querySelectorAll('.rail')].map((rail) => Number(rail.getAttribute('y')) + 3);
    expect(drops).toHaveLength(3);
    expect(drops[0]).toBeCloseTo(300);
    expect(drops[2]).toBeCloseTo(((543.29 / 2500) * 80 - 16) * (300 / 8));
    // Second CPP is zero, so it has no line in the list.
    expect(page.querySelectorAll('.floor li.cpp2')).toHaveLength(0);
  });

  it('removes the old answer when the pay is not a dollar amount', async () => {
    http.expectOne('/api/deductions').flush(answer);
    await type('12.345');
    http.expectNone('/api/deductions');
    expect(page.querySelector('.problem')!.textContent).toContain('Enter a pay from');
    expect(page.querySelector('app-pay-windows')).toBeNull();
  });

  it('does not read a decimal comma as thousands', async () => {
    http.expectOne('/api/deductions').flush(answer);
    await type('2500,00');
    http.expectNone('/api/deductions');
    expect(page.querySelector('.problem')!.textContent).toContain('Enter a pay from');
    // The service is fine, so there is nothing to try again.
    expect(page.querySelector('.problem button')).toBeNull();
  });

  it('reads the optional amounts and names the one that is wrong', async () => {
    http.expectOne('/api/deductions').flush(answer);
    await type('1,000.00', '.fields input');
    expect(http.expectOne('/api/deductions').request.body).toMatchObject({ federalClaim: 1000, ontarioClaim: null });
    await type('abc', '.fields input');
    http.expectNone('/api/deductions');
    expect(page.querySelector('.problem')!.textContent).toContain('Federal total must be');
  });

  it('ignores a late answer to an earlier pay', async () => {
    const early = http.expectOne('/api/deductions');
    await type('$3,000');
    expect(early.cancelled).toBe(true);
    expect(http.expectOne('/api/deductions').request.body.grossPay).toBe(3000);
  });

  it('offers to try again when the service is not running', async () => {
    http.expectOne('/api/deductions').error(new ProgressEvent('error'));
    await fixture.whenStable();
    expect(page.querySelector('.problem')!.textContent).toContain('not running');
    page.querySelector<HTMLButtonElement>('.problem button')!.click();
    http.expectOne('/api/deductions').flush(answer);
    await fixture.whenStable();
    expect(page.querySelector('.problem')).toBeNull();
  });
});
