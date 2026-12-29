      *----------------------------------------------------------------
      * RATES27 Tax year 2027 rates.
      * Source: CRA guide T4127, 124th edition, effective 2027-01-01.
      * A new tax year means a new copy of this file, not new logic.
      *----------------------------------------------------------------
       01  CPP-RATES.
           05  CPP-RATE               PIC 9V9(4)   VALUE 0.0575.
           05  CPP-BASE-RATE          PIC 9V9(4)   VALUE 0.0475.
           05  CPP-FIRST-ADD-RATE     PIC 9V9(4)   VALUE 0.0100.
           05  CPP2-RATE              PIC 9V9(4)   VALUE 0.0400.
           05  CPP-EXEMPTION          PIC 9(6)V99  VALUE 3500.00.
           05  CPP-YMPE               PIC 9(6)V99  VALUE 76700.00.
           05  CPP-MAX                PIC 9(6)V99  VALUE 4209.00.
           05  CPP-BASE-MAX           PIC 9(6)V99  VALUE 3477.00.
           05  CPP2-MAX               PIC 9(6)V99  VALUE 428.00.
       01  EI-RATES.
           05  EI-RATE                PIC 9V9(4)   VALUE 0.0164.
           05  EI-MAX                 PIC 9(6)V99  VALUE 1161.12.
       01  FEDERAL-AMOUNTS.
           05  FED-BPA-MAX            PIC 9(6)V99  VALUE 16879.00.
           05  FED-BPA-MIN            PIC 9(6)V99  VALUE 15214.00.
           05  FED-BPA-FROM           PIC 9(6)V99  VALUE 186157.00.
           05  FED-BPA-TO             PIC 9(6)V99  VALUE 265203.00.
           05  FED-EMPLOYMENT-AMT     PIC 9(6)V99  VALUE 1540.00.
       01  ONTARIO-AMOUNTS.
           05  ONT-BASIC-AMT          PIC 9(6)V99  VALUE 13261.00.
           05  ONT-SURTAX-1-FROM      PIC 9(6)V99  VALUE 5940.00.
           05  ONT-SURTAX-1-RATE      PIC 9V9(4)   VALUE 0.2000.
           05  ONT-SURTAX-2-FROM      PIC 9(6)V99  VALUE 7603.00.
           05  ONT-SURTAX-2-RATE      PIC 9V9(4)   VALUE 0.3600.
           05  ONT-REDUCTION-AMT      PIC 9(6)V99  VALUE 306.00.
      *    Bracket rows: starts at (8), rate (4 decimals), constant (6).
      *    Tax = rate * income - constant.
       01  FED-BRACKET-VALUES.
           05  FILLER  PIC X(18)  VALUE "000000001400000000".
           05  FILLER  PIC X(18)  VALUE "000600442050003903".
           05  FILLER  PIC X(18)  VALUE "001200882600010508".
           05  FILLER  PIC X(18)  VALUE "001861572900016092".
           05  FILLER  PIC X(18)  VALUE "002652033300026701".
       01  FED-BRACKETS REDEFINES FED-BRACKET-VALUES.
           05  FED-BRACKET  OCCURS 5 TIMES INDEXED BY FED-IX.
               10  FED-FROM            PIC 9(8).
               10  FED-RATE            PIC V9(4).
               10  FED-CONSTANT        PIC 9(6).
       01  ONT-BRACKET-VALUES.
           05  FILLER  PIC X(18)  VALUE "000000000505000000".
           05  FILLER  PIC X(18)  VALUE "000550230915002256".
           05  FILLER  PIC X(18)  VALUE "001100491116004468".
           05  FILLER  PIC X(18)  VALUE "001500001216005968".
           05  FILLER  PIC X(18)  VALUE "002200001316008168".
       01  ONT-BRACKETS REDEFINES ONT-BRACKET-VALUES.
           05  ONT-BRACKET  OCCURS 5 TIMES INDEXED BY ONT-IX.
               10  ONT-FROM            PIC 9(8).
               10  ONT-RATE            PIC V9(4).
               10  ONT-CONSTANT        PIC 9(6).
