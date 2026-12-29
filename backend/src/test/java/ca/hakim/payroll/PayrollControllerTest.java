package ca.hakim.payroll;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@WebMvcTest(PayrollController.class)
class PayrollControllerTest {
    @Autowired MockMvc mvc;
    @MockitoBean CobolCalculator calculator;

    private ResultActions send(String json) throws Exception {
        return mvc.perform(post("/api/deductions").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void namesTheFieldThatIsWrong() throws Exception {
        send("{\"grossPay\": 0, \"payFrequency\": \"WEEKLY\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.grossPay").value("Gross pay must be more than zero."));
    }

    @Test
    void refusesFractionsOfACent() throws Exception {
        send("{\"grossPay\": 10.005, \"payFrequency\": \"WEEKLY\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.grossPay").exists());
    }

    @Test
    void refusesAnUnknownPayFrequency() throws Exception {
        send("{\"grossPay\": 10, \"payFrequency\": \"DAILY\"}").andExpect(status().isBadRequest());
    }

    @Test
    void hidesInternalDetailsWhenTheProgramFails() throws Exception {
        given(calculator.calculate(any())).willThrow(new CobolException("/secret/path"));
        send("{\"grossPay\": 10, \"payFrequency\": \"WEEKLY\"}")
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.detail").value("The calculation could not be completed."));
    }
}
