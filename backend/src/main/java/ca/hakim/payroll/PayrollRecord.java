package ca.hakim.payroll;

import java.math.BigDecimal;

/**
 * Translates between Java objects and the fixed-width text records COBOL uses.
 * The layouts are in cobol/copybooks/PAYIN.cpy and PAYOUT.cpy. Change both sides together.
 */
final class PayrollRecord {
    static final int TAX_YEAR = 2027;
    static final int INPUT_LENGTH = 73;
    static final int OUTPUT_LENGTH = 158;
    private static final int OUTPUT_AMOUNT_WIDTH = 11;

    private PayrollRecord() {
    }

    static String write(PayrollRequest r) {
        String line = cents(r.grossPay(), 9)
                + "%02d".formatted(r.payFrequency().periodsPerYear)
                + claim(r.federalClaim())
                + claim(r.ontarioClaim())
                + cents(r.ytdPensionable(), 10)
                + cents(r.ytdCpp(), 8)
                + cents(r.ytdCpp2(), 8)
                + cents(r.ytdEi(), 8)
                + " ".repeat(8);
        if (line.length() != INPUT_LENGTH) {
            throw new IllegalStateException("Input record is " + line.length() + " characters long");
        }
        return line;
    }

    static PayrollResult read(String line, PayrollRequest request) {
        // The runtime trims trailing spaces from the line, so only the used part must be there.
        if (line == null || line.length() < OUTPUT_LENGTH - 2 || !line.startsWith("00")) {
            throw new CobolException("Unexpected record from the COBOL program: " + line);
        }
        BigDecimal[] a = new BigDecimal[14];
        for (int i = 0; i < a.length; i++) {
            int start = 2 + i * OUTPUT_AMOUNT_WIDTH;
            a[i] = new BigDecimal(line.substring(start, start + OUTPUT_AMOUNT_WIDTH)).movePointLeft(2);
        }
        return new PayrollResult(TAX_YEAR, request.grossPay(), request.payFrequency().periodsPerYear,
                a[0], a[1], a[2], a[3], a[4], a[5],
                new PayrollResult.YearlySteps(a[6], a[7], a[8], a[9], a[10], a[11], a[12], a[13]));
    }

    /** "Y" and the amount, or "N" and zeros when the employee claims only the basic amount. */
    private static String claim(BigDecimal amount) {
        return (amount == null ? "N" : "Y") + cents(amount, 9);
    }

    /** 1000.5 in 9 characters becomes "000100050". */
    private static String cents(BigDecimal amount, int width) {
        long cents = amount == null ? 0 : amount.movePointRight(2).longValueExact();
        String digits = String.format("%0" + width + "d", cents);
        if (cents < 0 || digits.length() > width) {
            throw new IllegalArgumentException(amount + " does not fit in " + width + " digits");
        }
        return digits;
    }
}
