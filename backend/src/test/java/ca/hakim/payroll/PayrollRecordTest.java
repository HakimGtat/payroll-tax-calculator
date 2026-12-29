package ca.hakim.payroll;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class PayrollRecordTest {
    private static PayrollRequest gross(String amount) {
        return new PayrollRequest(new BigDecimal(amount), PayFrequency.WEEKLY,
                null, new BigDecimal("13261"), null, null, null, null);
    }

    @Test
    void writesAmountsAsZeroFilledCents() {
        assertThat(PayrollRecord.write(gross("1000.5"))).isEqualTo(
                "000100050" + "52" + "N000000000" + "Y001326100"
                        + "0000000000" + "00000000" + "00000000" + "00000000" + "        ");
    }

    @Test
    void refusesAnAmountThatWouldOverflowItsField() {
        assertThatThrownBy(() -> PayrollRecord.write(gross("10000000")))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void refusesARecordTheProgramMarkedAsBad() {
        assertThatThrownBy(() -> PayrollRecord.read("10" + "0".repeat(154), gross("1")))
                .isInstanceOf(CobolException.class);
    }
}
