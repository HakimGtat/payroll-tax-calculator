      *----------------------------------------------------------------
      * PAYOUT  Output record: the deductions and the steps behind them.
      * Same money format as PAYIN. PayrollRecord.java reads it.
      * Record length: 158.
      *----------------------------------------------------------------
       01  PAY-OUTPUT.
           05  OUT-STATUS             PIC X(2).
               88  OUT-OK                       VALUE "00".
               88  OUT-BAD-INPUT                VALUE "10".
           05  OUT-CPP                PIC 9(9)V99.
           05  OUT-CPP2               PIC 9(9)V99.
           05  OUT-EI                 PIC 9(9)V99.
           05  OUT-FED-TAX            PIC 9(9)V99.
           05  OUT-ONT-TAX            PIC 9(9)V99.
           05  OUT-NET-PAY            PIC 9(9)V99.
           05  OUT-ANNUAL-TAXABLE     PIC 9(9)V99.
           05  OUT-FED-CLAIM-USED     PIC 9(9)V99.
           05  OUT-ONT-CLAIM-USED     PIC 9(9)V99.
           05  OUT-ANNUAL-FED-TAX     PIC 9(9)V99.
           05  OUT-ONT-BASIC-TAX      PIC 9(9)V99.
           05  OUT-ONT-SURTAX         PIC 9(9)V99.
           05  OUT-ONT-HEALTH         PIC 9(9)V99.
           05  OUT-ONT-REDUCTION      PIC 9(9)V99.
           05  FILLER                 PIC X(2).
