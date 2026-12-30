# Ontario payroll tax calculator

A web page that works out what comes off an Ontario salary payment in 2027, with the tax math in COBOL.

[![Tests](https://github.com/HakimGtat/payroll-tax-calculator/actions/workflows/tests.yml/badge.svg)](https://github.com/HakimGtat/payroll-tax-calculator/actions/workflows/tests.yml)

![A pay of $2,500 drawn as ten office windows, with the blinds down for the hours that pay the deductions](docs/screenshot.png)

| | |
| --- | --- |
| **Built with** | Angular, Java 21, Spring Boot, COBOL (GnuCOBOL) |
| **Works out** | CPP, second CPP (CPP2), EI, federal tax and Ontario tax |
| **Rates from** | The Canada Revenue Agency (CRA) payroll formulas guide, T4127 |
| **Tested** | Matches CRA's online calculator to the cent on 10 test pays |

This is a personal learning project, not a CRA service.

## How it works

| Part | Folder | Job |
| --- | --- | --- |
| COBOL program | `cobol/` | All the tax math |
| Java service (Spring Boot) | `backend/` | Checks the input, runs the COBOL program, returns JSON |
| Angular page | `web/` | The form and the drawing of the pay |

The browser sends JSON to Java. Java writes one fixed-width text record to the COBOL program and
reads one back. The two record layouts are in `cobol/copybooks/PAYIN.cpy` and `PAYOUT.cpy`.

## Run it

Needs GnuCOBOL, Java 21, Maven and Node.js 22. On Windows, use Ubuntu in WSL, where
`sudo apt install gnucobol3 openjdk-21-jdk maven` covers everything except Node.js.

    ./run.sh

Then open http://localhost:8080.

## Test it

    cobol/build.sh
    (cd backend && mvn test)
    (cd web && npm ci && npx ng test --watch=false)

## Rates

From CRA guide [T4127, 124th edition](https://www.canada.ca/en/revenue-agency/services/forms-publications/payroll/t4127-payroll-deductions-formulas/t4127-jan.html),
effective January 1, 2027. They are all in `cobol/copybooks/RATES27.cpy`, except the Ontario health
premium steps, which are in paragraph `6200-ONTARIO-HEALTH-PREMIUM`.

## Checked against CRA

Ten test pays match CRA's Payroll Deductions Online Calculator to the cent. They are in
`CobolCalculatorTest.java`. They cover low and high pay and the CPP, CPP2 and EI maximums.

If the federal claim amount is left empty and yearly income is above $186,157, this program lowers the
basic personal amount, as T4127 describes. CRA's calculator suggests the full $16,879 at any income
and uses whatever is entered, so enter the same amount in both when comparing.

## Not covered

Other provinces, bonuses, commissions, RRSP or union dues taken from pay, Ontario credits for
dependants, and employees who pay CPP for only part of the year. This is a learning project. For real
payroll, use CRA's [Payroll Deductions Online Calculator](https://www.canada.ca/pdoc).
