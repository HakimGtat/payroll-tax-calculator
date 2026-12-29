package ca.hakim.payroll;

/** The COBOL program could not be run or gave an answer we cannot use. */
class CobolException extends RuntimeException {
    CobolException(String message) {
        super(message);
    }

    CobolException(String message, Throwable cause) {
        super(message, cause);
    }
}
