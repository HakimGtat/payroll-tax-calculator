package ca.hakim.payroll;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Runs the real COBOL program, so cobol/build.sh must have been run first. */
class CobolCalculatorTest {
    private final CobolCalculator calculator = new CobolCalculator("../cobol/bin/paycalc");

    private static BigDecimal money(String amount) {
        return new BigDecimal(amount);
    }

    private PayrollResult pay(String gross, PayFrequency frequency) {
        return calculator.calculate(
                new PayrollRequest(money(gross), frequency, null, null, null, null, null, null));
    }

    private PayrollResult payLateInYear(String pensionable, String cpp, String cpp2, String ei) {
        return calculator.calculate(new PayrollRequest(money("4000"), PayFrequency.BIWEEKLY,
                null, null, money(pensionable), money(cpp), money(cpp2), money(ei)));
    }

    /** 0.0575 x (1000 - 67.30) = 53.63 and 0.0164 x 1000 = 16.40. */
    @Test
    void cppSkipsTheExemptionAndEiDoesNot() {
        PayrollResult result = pay("1000", PayFrequency.WEEKLY);
        assertThat(result.cpp()).isEqualByComparingTo("53.63");
        assertThat(result.ei()).isEqualByComparingTo("16.40");
        assertThat(result.cpp2()).isEqualByComparingTo("0");
    }

    @Test
    void cppStopsAtTheYearlyMaximum() {
        assertThat(payLateInYear("75000", "4200", "0", "1161.12").cpp()).isEqualByComparingTo("9.00");
        assertThat(payLateInYear("80000", "4209", "132", "1161.12").cpp()).isEqualByComparingTo("0");
    }

    /** 75,000 + 4,000 passes the 76,700 ceiling by 2,300, and 4% of that is 92. */
    @Test
    void secondCppCountsOnlyPayAboveTheCeiling() {
        assertThat(payLateInYear("75000", "4200", "0", "1161.12").cpp2()).isEqualByComparingTo("92.00");
    }

    @Test
    void secondCppAndEiStopAtTheirMaximums() {
        PayrollResult result = payLateInYear("90000", "4209", "428", "1161.12");
        assertThat(result.cpp2()).isEqualByComparingTo("0");
        assertThat(result.ei()).isEqualByComparingTo("0");
    }

    @Test
    void lowPayOwesNoTax() {
        PayrollResult result = pay("100", PayFrequency.WEEKLY);
        assertThat(result.federalTax()).isEqualByComparingTo("0");
        assertThat(result.ontarioTax()).isEqualByComparingTo("0");
    }

    /** Annual taxable income lands above 265,203, where the federal amount bottoms out. */
    @Test
    void highIncomeGetsTheSmallerFederalBasicAmount() {
        assertThat(pay("30000", PayFrequency.MONTHLY).yearly().federalClaimUsed())
                .isEqualByComparingTo("15214");
    }

    @ParameterizedTest
    @CsvSource({"1000,WEEKLY", "2500,BIWEEKLY", "4000,SEMI_MONTHLY", "9000,MONTHLY", "0.01,WEEKLY",
            "1000000,MONTHLY"})
    void everyDollarIsAccountedFor(String gross, PayFrequency frequency) {
        PayrollResult r = pay(gross, frequency);
        assertThat(r.netPay().add(r.cpp()).add(r.cpp2()).add(r.ei()).add(r.federalTax()).add(r.ontarioTax()))
                .isEqualByComparingTo(gross);
    }
}
