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

    /**
     * Answers copied from CRA's Payroll Deductions Online Calculator (version 2026-12-03) for a pay
     * dated 2027-01-15, Ontario, with claim amounts of 16,879 and 13,261.
     */
    @ParameterizedTest
    @CsvSource({
            // gross, frequency, year to date: pensionable, CPP, CPP2, EI; answers: CPP, CPP2, EI, federal, Ontario, net
            "420,   WEEKLY,       0,     0,    0,   0,       20.28,   0,      6.89,   5.41,    4.06,    383.36",
            "500,   WEEKLY,       0,     0,    0,   0,       24.88,   0,      8.20,   15.78,   15.40,   435.74",
            "2500,  BIWEEKLY,     0,     0,    0,   0,       136.01,  0,      41.00,  236.89,  129.39,  1956.71",
            "4000,  SEMI_MONTHLY, 0,     0,    0,   0,       221.61,  0,      65.60,  514.97,  262.06,  2935.76",
            "9000,  MONTHLY,      0,     0,    0,   0,       500.73,  0,      147.60, 1232.90, 626.15,  6492.62",
            "8000,  BIWEEKLY,     0,     0,    0,   0,       452.26,  0,      131.20, 1554.11, 973.98,  4888.45",
            "30000, MONTHLY,      0,     0,    0,   0,       1708.23, 0,      492.00, 7307.88, 4666.45, 15825.44",
            "4000,  BIWEEKLY,     75000, 4200, 0,   1150,    9.00,    92.00,  11.12,  526.55,  266.24,  3095.09",
            "4000,  BIWEEKLY,     80000, 4209, 132, 1161.12, 0,       160.00, 0,      512.93,  258.94,  3068.13",
            "4000,  BIWEEKLY,     87400, 4209, 428, 1161.12, 0,       0,      0,      545.73,  276.51,  3177.76"})
    void matchesCraOnlineCalculator(BigDecimal gross, PayFrequency frequency, BigDecimal ytdPensionable,
            BigDecimal ytdCpp, BigDecimal ytdCpp2, BigDecimal ytdEi, BigDecimal cpp, BigDecimal cpp2,
            BigDecimal ei, BigDecimal federalTax, BigDecimal ontarioTax, BigDecimal netPay) {
        PayrollResult r = calculator.calculate(new PayrollRequest(gross, frequency, money("16879"),
                money("13261"), ytdPensionable, ytdCpp, ytdCpp2, ytdEi));
        assertThat(r.cpp()).isEqualByComparingTo(cpp);
        assertThat(r.cpp2()).isEqualByComparingTo(cpp2);
        assertThat(r.ei()).isEqualByComparingTo(ei);
        assertThat(r.federalTax()).isEqualByComparingTo(federalTax);
        assertThat(r.ontarioTax()).isEqualByComparingTo(ontarioTax);
        assertThat(r.netPay()).isEqualByComparingTo(netPay);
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
