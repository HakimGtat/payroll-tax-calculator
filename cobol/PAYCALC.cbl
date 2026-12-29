       IDENTIFICATION DIVISION.
       PROGRAM-ID. PAYCALC.
      *================================================================
      * Payroll deductions for one salaried employee in Ontario.
      * Follows CRA guide T4127, "Option 1" (annualize the pay, work
      * out the year's tax, divide by the number of pay periods).
      *
      * Reads PAYIN records on standard input until end of file and
      * writes one PAYOUT record for each on standard output.
      *
      * Letters in brackets, such as (K2), are the names T4127 uses.
      *================================================================
       ENVIRONMENT DIVISION.
       INPUT-OUTPUT SECTION.
       FILE-CONTROL.
           SELECT PAY-IN-FILE  ASSIGN TO KEYBOARD
               ORGANIZATION IS LINE SEQUENTIAL.
           SELECT PAY-OUT-FILE ASSIGN TO DISPLAY
               ORGANIZATION IS LINE SEQUENTIAL.

       DATA DIVISION.
       FILE SECTION.
       FD  PAY-IN-FILE.
       01  PAY-IN-LINE                PIC X(73).
       FD  PAY-OUT-FILE.
       01  PAY-OUT-LINE               PIC X(158).

       WORKING-STORAGE SECTION.
           COPY PAYIN.
           COPY PAYOUT.
           COPY RATES27.

       01  SWITCHES.
           05  EOF-SWITCH             PIC X        VALUE "N".
               88  END-OF-INPUT                    VALUE "Y".

      * Signed, because a formula can go below zero before we floor it.
       01  WORK-AMOUNTS.
           05  WS-EXEMPTION           PIC S9(9)V99.
           05  WS-ROOM                PIC S9(9)V99.
           05  WS-CPP                 PIC S9(9)V99.
           05  WS-CPP2                PIC S9(9)V99.
           05  WS-EI                  PIC S9(9)V99.
           05  WS-CPP2-START          PIC S9(9)V99.
           05  WS-CPP-ENHANCED        PIC S9(9)V99.
           05  WS-ANNUAL              PIC S9(9)V99.
           05  WS-CREDIT-CPP          PIC S9(9)V99.
           05  WS-CREDIT-EI           PIC S9(9)V99.
           05  WS-CREDIT-EMPLOYMENT   PIC S9(9)V99.
           05  WS-FED-CLAIM           PIC S9(9)V99.
           05  WS-ONT-CLAIM           PIC S9(9)V99.
           05  WS-FED-ANNUAL-TAX      PIC S9(9)V99.
           05  WS-ONT-BASIC-TAX       PIC S9(9)V99.
           05  WS-ONT-SURTAX          PIC S9(9)V99.
           05  WS-ONT-HEALTH          PIC S9(9)V99.
           05  WS-ONT-REDUCTION       PIC S9(9)V99.
           05  WS-ONT-ANNUAL-TAX      PIC S9(9)V99.
           05  WS-FED-TAX             PIC S9(9)V99.
           05  WS-ONT-TAX             PIC S9(9)V99.
           05  WS-NET-PAY             PIC S9(9)V99.

       PROCEDURE DIVISION.
       0000-MAIN.
           OPEN INPUT PAY-IN-FILE OUTPUT PAY-OUT-FILE
           PERFORM 1000-READ-RECORD
           PERFORM UNTIL END-OF-INPUT
               PERFORM 2000-PROCESS-RECORD
               PERFORM 1000-READ-RECORD
           END-PERFORM
           CLOSE PAY-IN-FILE PAY-OUT-FILE
           STOP RUN.

       1000-READ-RECORD.
           READ PAY-IN-FILE INTO PAY-INPUT
               AT END SET END-OF-INPUT TO TRUE
           END-READ.

       2000-PROCESS-RECORD.
           INITIALIZE PAY-OUTPUT
           SET OUT-OK TO TRUE
           PERFORM 2100-CHECK-INPUT
           IF OUT-OK
               PERFORM 3000-CPP
               PERFORM 3100-CPP2
               PERFORM 3200-EI
               PERFORM 4000-ANNUAL-TAXABLE-INCOME
               PERFORM 4100-CREDIT-AMOUNTS
               PERFORM 5000-FEDERAL-TAX
               PERFORM 6000-ONTARIO-TAX
               PERFORM 7000-PER-PERIOD
           END-IF
           WRITE PAY-OUT-LINE FROM PAY-OUTPUT.

       2100-CHECK-INPUT.
           IF IN-GROSS-PAY       NOT NUMERIC
           OR IN-PAY-PERIODS     NOT NUMERIC
           OR IN-FED-CLAIM       NOT NUMERIC
           OR IN-ONT-CLAIM       NOT NUMERIC
           OR IN-YTD-PENSIONABLE NOT NUMERIC
           OR IN-YTD-CPP         NOT NUMERIC
           OR IN-YTD-CPP2        NOT NUMERIC
           OR IN-YTD-EI          NOT NUMERIC
           OR (NOT FED-CLAIM-GIVEN AND NOT FED-CLAIM-BASIC)
           OR (NOT ONT-CLAIM-GIVEN AND NOT ONT-CLAIM-BASIC)
               SET OUT-BAD-INPUT TO TRUE
           ELSE
               IF IN-PAY-PERIODS NOT = 12 AND 24 AND 26 AND 52
                   SET OUT-BAD-INPUT TO TRUE
               END-IF
           END-IF.

      *----------------------------------------------------------------
      * What comes off this pay: CPP, second CPP, EI.
      *----------------------------------------------------------------
       3000-CPP.
      *    (C) The exemption is cut to cents, not rounded: no ROUNDED.
           COMPUTE WS-EXEMPTION = CPP-EXEMPTION / IN-PAY-PERIODS
           COMPUTE WS-CPP ROUNDED =
               CPP-RATE * (IN-GROSS-PAY - WS-EXEMPTION)
           COMPUTE WS-ROOM = CPP-MAX - IN-YTD-CPP
           PERFORM 3010-LIMIT-CPP.

       3010-LIMIT-CPP.
           IF WS-CPP > WS-ROOM
               MOVE WS-ROOM TO WS-CPP
           END-IF
           IF WS-CPP < 0
               MOVE 0 TO WS-CPP
           END-IF.

       3100-CPP2.
      *    (C2) Only pay above the first ceiling (YMPE) counts.
           MOVE CPP-YMPE TO WS-CPP2-START
           IF IN-YTD-PENSIONABLE > WS-CPP2-START
               MOVE IN-YTD-PENSIONABLE TO WS-CPP2-START
           END-IF
           COMPUTE WS-CPP2 ROUNDED = CPP2-RATE *
               (IN-YTD-PENSIONABLE + IN-GROSS-PAY - WS-CPP2-START)
           COMPUTE WS-ROOM = CPP2-MAX - IN-YTD-CPP2
           IF WS-CPP2 > WS-ROOM
               MOVE WS-ROOM TO WS-CPP2
           END-IF
           IF WS-CPP2 < 0
               MOVE 0 TO WS-CPP2
           END-IF.

       3200-EI.
           COMPUTE WS-EI ROUNDED = EI-RATE * IN-GROSS-PAY
           COMPUTE WS-ROOM = EI-MAX - IN-YTD-EI
           IF WS-EI > WS-ROOM
               MOVE WS-ROOM TO WS-EI
           END-IF
           IF WS-EI < 0
               MOVE 0 TO WS-EI
           END-IF.

      *----------------------------------------------------------------
      * The year as it would look if every pay were like this one.
      *----------------------------------------------------------------
       4000-ANNUAL-TAXABLE-INCOME.
      *    (F5) Enhanced CPP and all of CPP2 reduce taxable income.
           COMPUTE WS-CPP-ENHANCED ROUNDED =
               WS-CPP * CPP-FIRST-ADD-RATE / CPP-RATE + WS-CPP2
      *    (A)
           COMPUTE WS-ANNUAL ROUNDED =
               IN-PAY-PERIODS * (IN-GROSS-PAY - WS-CPP-ENHANCED)
           IF WS-ANNUAL < 0
               MOVE 0 TO WS-ANNUAL
           END-IF.

       4100-CREDIT-AMOUNTS.
      *    (K2) Base CPP and EI earn a credit instead. Once the year's
      *    maximum is reached, T4127 says to use the maximum.
           COMPUTE WS-CREDIT-CPP ROUNDED = IN-PAY-PERIODS * WS-CPP
               * CPP-BASE-RATE / CPP-RATE
           IF WS-CREDIT-CPP > CPP-BASE-MAX
           OR IN-YTD-CPP + WS-CPP >= CPP-MAX
               MOVE CPP-BASE-MAX TO WS-CREDIT-CPP
           END-IF
           COMPUTE WS-CREDIT-EI = IN-PAY-PERIODS * WS-EI
           IF WS-CREDIT-EI > EI-MAX
           OR IN-YTD-EI + WS-EI >= EI-MAX
               MOVE EI-MAX TO WS-CREDIT-EI
           END-IF
      *    (K4)
           MOVE FED-EMPLOYMENT-AMT TO WS-CREDIT-EMPLOYMENT
           IF WS-ANNUAL < WS-CREDIT-EMPLOYMENT
               MOVE WS-ANNUAL TO WS-CREDIT-EMPLOYMENT
           END-IF
      *    (TC, TCP) The amounts on the employee's TD1 forms.
           IF FED-CLAIM-GIVEN
               MOVE IN-FED-CLAIM TO WS-FED-CLAIM
           ELSE
               PERFORM 4110-FEDERAL-BASIC-AMOUNT
           END-IF
           IF ONT-CLAIM-GIVEN
               MOVE IN-ONT-CLAIM TO WS-ONT-CLAIM
           ELSE
               MOVE ONT-BASIC-AMT TO WS-ONT-CLAIM
           END-IF.

       4110-FEDERAL-BASIC-AMOUNT.
      *    (BPAF) Shrinks for high incomes, between two thresholds.
           EVALUATE TRUE
               WHEN WS-ANNUAL <= FED-BPA-FROM
                   MOVE FED-BPA-MAX TO WS-FED-CLAIM
               WHEN WS-ANNUAL >= FED-BPA-TO
                   MOVE FED-BPA-MIN TO WS-FED-CLAIM
               WHEN OTHER
                   COMPUTE WS-FED-CLAIM ROUNDED = FED-BPA-MAX
                       - (WS-ANNUAL - FED-BPA-FROM)
                       * (FED-BPA-MAX - FED-BPA-MIN)
                       / (FED-BPA-TO - FED-BPA-FROM)
           END-EVALUATE.

      *----------------------------------------------------------------
      * Tax for the year.
      *----------------------------------------------------------------
       5000-FEDERAL-TAX.
      *    (T3) Find the highest bracket the income reaches.
           PERFORM VARYING FED-IX FROM 5 BY -1
               UNTIL WS-ANNUAL >= FED-FROM (FED-IX)
               CONTINUE
           END-PERFORM
      *    Credits are always worth the lowest rate.
           COMPUTE WS-FED-ANNUAL-TAX ROUNDED =
               FED-RATE (FED-IX) * WS-ANNUAL - FED-CONSTANT (FED-IX)
               - FED-RATE (1) * (WS-FED-CLAIM + WS-CREDIT-CPP
                   + WS-CREDIT-EI + WS-CREDIT-EMPLOYMENT)
           IF WS-FED-ANNUAL-TAX < 0
               MOVE 0 TO WS-FED-ANNUAL-TAX
           END-IF.

       6000-ONTARIO-TAX.
      *    (T4)
           PERFORM VARYING ONT-IX FROM 5 BY -1
               UNTIL WS-ANNUAL >= ONT-FROM (ONT-IX)
               CONTINUE
           END-PERFORM
           COMPUTE WS-ONT-BASIC-TAX ROUNDED =
               ONT-RATE (ONT-IX) * WS-ANNUAL - ONT-CONSTANT (ONT-IX)
               - ONT-RATE (1) * (WS-ONT-CLAIM + WS-CREDIT-CPP
                   + WS-CREDIT-EI)
           IF WS-ONT-BASIC-TAX < 0
               MOVE 0 TO WS-ONT-BASIC-TAX
           END-IF
           PERFORM 6100-ONTARIO-SURTAX
           PERFORM 6200-ONTARIO-HEALTH-PREMIUM
           PERFORM 6300-ONTARIO-REDUCTION
      *    (T2)
           COMPUTE WS-ONT-ANNUAL-TAX = WS-ONT-BASIC-TAX
               + WS-ONT-SURTAX + WS-ONT-HEALTH - WS-ONT-REDUCTION.

       6100-ONTARIO-SURTAX.
      *    (V1) A tax on the tax, not on the income.
           MOVE 0 TO WS-ONT-SURTAX
           IF WS-ONT-BASIC-TAX > ONT-SURTAX-1-FROM
               COMPUTE WS-ONT-SURTAX ROUNDED = ONT-SURTAX-1-RATE
                   * (WS-ONT-BASIC-TAX - ONT-SURTAX-1-FROM)
           END-IF
           IF WS-ONT-BASIC-TAX > ONT-SURTAX-2-FROM
               COMPUTE WS-ONT-SURTAX ROUNDED =
                   ONT-SURTAX-1-RATE
                   * (WS-ONT-BASIC-TAX - ONT-SURTAX-1-FROM)
                   + ONT-SURTAX-2-RATE
                   * (WS-ONT-BASIC-TAX - ONT-SURTAX-2-FROM)
           END-IF.

       6200-ONTARIO-HEALTH-PREMIUM.
      *    (V2) A staircase: each step climbs, then goes flat.
           EVALUATE TRUE
               WHEN WS-ANNUAL <= 20000
                   MOVE 0 TO WS-ONT-HEALTH
               WHEN WS-ANNUAL <= 36000
                   COMPUTE WS-ONT-HEALTH ROUNDED =
                       FUNCTION MIN(300, 0.06 * (WS-ANNUAL - 20000))
               WHEN WS-ANNUAL <= 48000
                   COMPUTE WS-ONT-HEALTH ROUNDED = FUNCTION MIN
                       (450, 300 + 0.06 * (WS-ANNUAL - 36000))
               WHEN WS-ANNUAL <= 72000
                   COMPUTE WS-ONT-HEALTH ROUNDED = FUNCTION MIN
                       (600, 450 + 0.25 * (WS-ANNUAL - 48000))
               WHEN WS-ANNUAL <= 200000
                   COMPUTE WS-ONT-HEALTH ROUNDED = FUNCTION MIN
                       (750, 600 + 0.25 * (WS-ANNUAL - 72000))
               WHEN OTHER
                   COMPUTE WS-ONT-HEALTH ROUNDED = FUNCTION MIN
                       (900, 750 + 0.25 * (WS-ANNUAL - 200000))
           END-EVALUATE.

       6300-ONTARIO-REDUCTION.
      *    (S) Wipes out small amounts of tax, then fades to nothing.
      *    No dependants in this version, so T4127's Y is zero.
           COMPUTE WS-ONT-REDUCTION = 2 * ONT-REDUCTION-AMT
               - (WS-ONT-BASIC-TAX + WS-ONT-SURTAX)
           IF WS-ONT-REDUCTION > WS-ONT-BASIC-TAX + WS-ONT-SURTAX
               COMPUTE WS-ONT-REDUCTION =
                   WS-ONT-BASIC-TAX + WS-ONT-SURTAX
           END-IF
           IF WS-ONT-REDUCTION < 0
               MOVE 0 TO WS-ONT-REDUCTION
           END-IF.

      *----------------------------------------------------------------
      * Back from the year to this pay, and out to the record.
      *----------------------------------------------------------------
       7000-PER-PERIOD.
           COMPUTE WS-FED-TAX ROUNDED =
               WS-FED-ANNUAL-TAX / IN-PAY-PERIODS
           COMPUTE WS-ONT-TAX ROUNDED =
               WS-ONT-ANNUAL-TAX / IN-PAY-PERIODS
           COMPUTE WS-NET-PAY = IN-GROSS-PAY - WS-CPP - WS-CPP2
               - WS-EI - WS-FED-TAX - WS-ONT-TAX
           MOVE WS-CPP            TO OUT-CPP
           MOVE WS-CPP2           TO OUT-CPP2
           MOVE WS-EI             TO OUT-EI
           MOVE WS-FED-TAX        TO OUT-FED-TAX
           MOVE WS-ONT-TAX        TO OUT-ONT-TAX
           MOVE WS-NET-PAY        TO OUT-NET-PAY
           MOVE WS-ANNUAL         TO OUT-ANNUAL-TAXABLE
           MOVE WS-FED-CLAIM      TO OUT-FED-CLAIM-USED
           MOVE WS-ONT-CLAIM      TO OUT-ONT-CLAIM-USED
           MOVE WS-FED-ANNUAL-TAX TO OUT-ANNUAL-FED-TAX
           MOVE WS-ONT-BASIC-TAX  TO OUT-ONT-BASIC-TAX
           MOVE WS-ONT-SURTAX     TO OUT-ONT-SURTAX
           MOVE WS-ONT-HEALTH     TO OUT-ONT-HEALTH
           MOVE WS-ONT-REDUCTION  TO OUT-ONT-REDUCTION.
