package ca.hakim.payroll;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/** Runs the compiled COBOL program: one record in on standard input, one record out. */
@Service
class CobolCalculator {
    private static final int TIMEOUT_SECONDS = 5;
    private final String program;

    CobolCalculator(@Value("${payroll.cobol-program}") String program) {
        this.program = Path.of(program).toAbsolutePath().normalize().toString();
    }

    PayrollResult calculate(PayrollRequest request) {
        String input = PayrollRecord.write(request);
        try {
            Process process = new ProcessBuilder(program)
                    .redirectError(ProcessBuilder.Redirect.INHERIT)
                    .start();
            try (var stdin = process.getOutputStream()) {
                stdin.write((input + "\n").getBytes(StandardCharsets.US_ASCII));
            }
            // One short line fits in the pipe, so waiting before reading cannot deadlock.
            if (!process.waitFor(TIMEOUT_SECONDS, TimeUnit.SECONDS)) {
                process.destroyForcibly();
                throw new CobolException("The COBOL program did not finish in time");
            }
            if (process.exitValue() != 0) {
                throw new CobolException("The COBOL program ended with code " + process.exitValue());
            }
            String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.US_ASCII);
            return PayrollRecord.read(output.lines().findFirst().orElse(null), request);
        } catch (IOException e) {
            throw new CobolException("Could not run " + program + ". Has cobol/build.sh been run?", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new CobolException("Interrupted while waiting for the COBOL program", e);
        }
    }
}
