import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let page: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(App);
    http = TestBed.inject(HttpTestingController);
    page = fixture.nativeElement;
    await fixture.whenStable();
  });

  async function submit(gross: string) {
    const input = page.querySelector<HTMLInputElement>('#gross')!;
    input.value = gross;
    input.dispatchEvent(new Event('input'));
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('asks for a gross pay instead of sending an empty form', async () => {
    await submit('');
    http.expectNone('/api/deductions');
    expect(page.querySelector('#gross-error')!.textContent).toContain('Enter an amount');
  });

  it('shows the statement, then clears it when the pay changes', async () => {
    await submit('1000');
    const request = http.expectOne('/api/deductions');
    expect(request.request.body).toMatchObject({ grossPay: 1000, payFrequency: 'BIWEEKLY', federalClaim: null });
    request.flush({
      taxYear: 2027, grossPay: 1000, payPeriods: 26, cpp: 49.76, cpp2: 0, ei: 16.4,
      federalTax: 20, ontarioTax: 10, netPay: 903.84,
      yearly: {
        taxableIncome: 25774.84, federalClaimUsed: 16879, ontarioClaimUsed: 13261, federalTax: 520,
        ontarioBasicTax: 260, ontarioSurtax: 0, ontarioHealthPremium: 0, ontarioReduction: 0,
      },
    });
    await fixture.whenStable();
    expect(page.querySelector('.total')!.textContent).toContain('$903.84');

    const input = page.querySelector<HTMLInputElement>('#gross')!;
    input.value = '1200';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(page.querySelector('.total')).toBeNull();
  });

  it('says what to do when the service is not running', async () => {
    await submit('1000');
    http.expectOne('/api/deductions').error(new ProgressEvent('error'));
    await fixture.whenStable();
    expect(page.querySelector('.message')!.textContent).toContain('not running');
  });
});
