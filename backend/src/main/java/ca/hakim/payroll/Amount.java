package ca.hakim.payroll;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;

/** An optional dollar amount: zero to $999,999.99, so it always fits its COBOL field. */
@DecimalMin(value = "0", message = "The amount cannot be negative.")
@DecimalMax(value = "999999.99", message = "The amount must be under $1,000,000.")
@Digits(integer = 6, fraction = 2, message = "Use at most two decimals.")
@Constraint(validatedBy = {})
@Retention(RetentionPolicy.RUNTIME)
public @interface Amount {
    String message() default "Enter a valid amount.";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
