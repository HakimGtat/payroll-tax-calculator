package ca.hakim.payroll;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

/**
 * One employee's pay for one pay period. The claim amounts may be left out, which means
 * "use the basic personal amount". Year-to-date amounts may be left out, which means zero.
 */
public record PayrollRequest(
        @NotNull(message = "Enter the gross pay.")
        @DecimalMin(value = "0.01", message = "Gross pay must be more than zero.")
        @DecimalMax(value = "1000000", message = "Gross pay must be $1,000,000 or less.")
        @Digits(integer = 7, fraction = 2, message = "Use at most two decimals.")
        BigDecimal grossPay,

        @NotNull(message = "Choose how often the employee is paid.")
        PayFrequency payFrequency,

        @Amount BigDecimal federalClaim,
        @Amount BigDecimal ontarioClaim,
        @Amount BigDecimal ytdPensionable,
        @Amount BigDecimal ytdCpp,
        @Amount BigDecimal ytdCpp2,
        @Amount BigDecimal ytdEi) {
}
