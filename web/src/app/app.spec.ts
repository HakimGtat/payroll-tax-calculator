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

  async function type(gross: string) {
    const input = page.querySelector<HTMLInputElement>('#gross')!;
    input.value = gross;
    input.dispatchEvent(new Event('input'));
    await new Promise((done) => setTimeout(done, 300));
    await fixture.whenStable();
  }

  it('starts with an example pay and cuts the strip to scale', async () => {
    const request = http.expectOne('/api/deductions');
    expect(request.request.body).toMatchObject({ grossPay: 2500, payFrequency: 'BIWEEKLY', federalClaim: null });
    request.flush(answer);
    await fixture.whenStable();
    expect(page.querySelector('.sentence')!.textContent).toContain('$1,956.71');
    // Second CPP is zero, so it has no line in the list and no piece in the strip.
    expect(page.querySelectorAll('.groups li')).toHaveLength(4);
    expect([...page.querySelectorAll('.piece')].map((piece) => piece.classList[1])).toEqual(
      ['net', 'cpp', 'ei', 'federal', 'ontario'],
    );
  });

  it('removes the old answer when the pay is not a dollar amount', async () => {
    http.expectOne('/api/deductions').flush(answer);
    await type('12.345');
    http.expectNone('/api/deductions');
    expect(page.querySelector('.problem')!.textContent).toContain('Enter a pay from');
    expect(page.querySelector('app-pay-strip')).toBeNull();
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
