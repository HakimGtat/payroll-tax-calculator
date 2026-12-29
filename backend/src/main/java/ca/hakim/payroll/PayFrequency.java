package ca.hakim.payroll;

public enum PayFrequency {
    WEEKLY(52), BIWEEKLY(26), SEMI_MONTHLY(24), MONTHLY(12);

    final int periodsPerYear;

    PayFrequency(int periodsPerYear) {
        this.periodsPerYear = periodsPerYear;
    }
}
