package ca.hakim.payroll;

import jakarta.validation.Valid;
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class PayrollController {
    private static final Logger log = LoggerFactory.getLogger(PayrollController.class);
    private final CobolCalculator calculator;

    PayrollController(CobolCalculator calculator) {
        this.calculator = calculator;
    }

    @PostMapping("/api/deductions")
    PayrollResult calculate(@Valid @RequestBody PayrollRequest request) {
        return calculator.calculate(request);
    }

    /** Sends back which fields are wrong, so the page can show each message in place. */
    @ExceptionHandler
    ProblemDetail invalidFields(MethodArgumentNotValidException e) {
        Map<String, String> fields = new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors()
                .forEach(error -> fields.putIfAbsent(error.getField(), error.getDefaultMessage()));
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "Some of the amounts need fixing.");
        problem.setProperty("fields", fields);
        return problem;
    }

    @ExceptionHandler
    ProblemDetail unreadable(HttpMessageNotReadableException e) {
        return ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "The request is not valid JSON for this service.");
    }

    @ExceptionHandler
    ProblemDetail calculationFailed(CobolException e) {
        log.error("Calculation failed", e);
        return ProblemDetail.forStatusAndDetail(
                HttpStatus.INTERNAL_SERVER_ERROR, "The calculation could not be completed.");
    }
}
