package ca.hakim.payroll;

import java.math.BigDecimal;

/** The deductions for one pay, and the yearly figures behind them. */
public record PayrollResult(
        int taxYear,
        BigDecimal grossPay,
        int payPeriods,
        BigDecimal cpp,
        BigDecimal cpp2,
        BigDecimal ei,
        BigDecimal federalTax,
        BigDecimal ontarioTax,
        BigDecimal netPay,
        YearlySteps yearly) {

    public record YearlySteps(
            BigDecimal taxableIncome,
            BigDecimal federalClaimUsed,
            BigDecimal ontarioClaimUsed,
            BigDecimal federalTax,
            BigDecimal ontarioBasicTax,
            BigDecimal ontarioSurtax,
            BigDecimal ontarioHealthPremium,
            BigDecimal ontarioReduction) {
    }
}
