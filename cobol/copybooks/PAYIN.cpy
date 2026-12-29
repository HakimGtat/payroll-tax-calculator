      *----------------------------------------------------------------
      * PAYIN   Input record: one employee, one pay period.
      * Amounts are whole cents, zero filled, no decimal point sent.
      * "V" marks where the decimal point is understood to be.
      * Record length: 73. PayrollRecord.java writes this layout.
      *----------------------------------------------------------------
       01  PAY-INPUT.
           05  IN-GROSS-PAY           PIC 9(7)V99.
           05  IN-PAY-PERIODS         PIC 9(2).
           05  IN-FED-CLAIM-FLAG      PIC X.
               88  FED-CLAIM-GIVEN              VALUE "Y".
               88  FED-CLAIM-BASIC              VALUE "N".
           05  IN-FED-CLAIM           PIC 9(7)V99.
           05  IN-ONT-CLAIM-FLAG      PIC X.
               88  ONT-CLAIM-GIVEN              VALUE "Y".
               88  ONT-CLAIM-BASIC              VALUE "N".
           05  IN-ONT-CLAIM           PIC 9(7)V99.
           05  IN-YTD-PENSIONABLE     PIC 9(8)V99.
           05  IN-YTD-CPP             PIC 9(6)V99.
           05  IN-YTD-CPP2            PIC 9(6)V99.
           05  IN-YTD-EI              PIC 9(6)V99.
           05  FILLER                 PIC X(8).
