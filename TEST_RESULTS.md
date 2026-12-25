# College Decider Verification Results

| Case | Description | Actual Order | Expected Order | Notes / Extra Check | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T1a | No answers | [1,2,4,5,6,7,8,3,10,9,11,12,13] | [1,2,4,5,6,7,8,3,10,9,11,12,13] | track=science_default | PASS |
| T1b | Physics first | [1,2,4,5,6,7,8,3,10,9,11,12,13] | [1,2,4,5,6,7,8,3,10,9,11,12,13] | track=science_default | PASS |
| T2 | Biology + heavy coding | [1,2,4,5,6,3,10,9,7,8,11,12,13] | [1,2,4,5,6,3,10,9,7,8,11,12,13] | track=science_default | PASS |
| T3 | Biology + Economics second | [1,2,4,5,6,7,8,13,12,3,10,9,11] | [1,2,4,5,6,7,8,13,12,3,10,9,11] | track=science_default | PASS |
| T4 | Coding/Data first | [10,9,6,3,2,1,5,4,11,7,8,13,12] | [10,9,6,3,2,1,5,4,11,7,8,13,12] | track=data_science tvmNote=true | PASS |
| T5 | Coding/Data + Economics second | [10,9,6,3,13,12,2,1,5,4,11,7,8] | [10,9,6,3,13,12,2,1,5,4,11,7,8] | track=data_science | PASS |
| T6 | Coding/Data + open to Economics | [10,9,6,3,2,1,5,13,12,4,11,7,8] | [10,9,6,3,2,1,5,13,12,4,11,7,8] | track=data_science | PASS |
| T7 | Coding/Data, 152 marks | [1,2,4,5,10,9,6,3,11,7,8,13,12] | [1,2,4,5,10,9,6,3,11,7,8,13,12] | track=data_science | PASS |
| T8 | Coding/Data, 152 marks, G = 5 | [10,9,6,3,2,1,5,4,11,7,8,13,12] | [10,9,6,3,2,1,5,4,11,7,8,13,12] | track=data_science | PASS |
| T9 | Engineering, branch EECS | [9,10,11,6,3,1,2,4,5,7,8,13,12] | [9,10,11,6,3,1,2,4,5,7,8,13,12] | track=engineering | PASS |
| T10 | Engineering, Chemical only | [11,6,3,1,2,4,5,7,8,13,12,10,9] | [11,6,3,1,2,4,5,7,8,13,12,10,9] | track=engineering | PASS |
| T11 | Economics first, 152 marks | [13,12,3,10,9,11,1,2,4,5,6,7,8] | [13,12,3,10,9,11,1,2,4,5,6,7,8] | track=economics | PASS |
| T12 | Coding/Data, BS-MS only | [6,3,2,1,5,4,7,8,13,12,10,9,11] | [6,3,2,1,5,4,7,8,13,12,10,9,11] | track=data_science | PASS |
| T13 | Coding/Data, no Maths | [6,2,1,5,4,7,8,10,9,3,11,13,12] | [6,2,1,5,4,7,8,10,9,3,11,13,12] | bottomSix ineligible=true | PASS |
| T14 | Coding/Data, picks Thiruvananthapuram | [6,10,9,3,2,1,5,4,11,7,8,13,12] | [6,10,9,3,2,1,5,4,11,7,8,13,12] | track=data_science | PASS |
| T15 | Odisha, near home 5 | [1,2,4,5,6,7,8,3,10,9,11,12,13] | [1,2,4,5,6,7,8,3,10,9,11,12,13] | note="Near-home note: If studying near home is truly your priority, choose FREEZE when you are allotted IISER Berhampur. FREEZE ends all further upgrades, including to colleges ranked higher in your list." | PASS |
| T16 | West Bengal, near home 5 | [1,2,4,5,6,7,8,3,10,9,11,12,13] | [1,2,4,5,6,7,8,3,10,9,11,12,13] | note="Near-home note: If studying near home is truly your priority, choose FREEZE when you are allotted IISER Kolkata. FREEZE ends all further upgrades, including to colleges ranked higher in your list." | PASS |
| T17 | Extra 1: Biology, branch Chemical, chooses Biology | [1,2,4,5,6,7,8,3,11,10,9,12,13] | [1,2,4,5,6,7,8,3,11,10,9,12,13] | track=science_default | PASS |
| T18 | Extra 2: Biology, branch Chemical, chooses B.Tech | [11,10,9,6,3,1,2,4,5,7,8,13,12] | [11,10,9,6,3,1,2,4,5,7,8,13,12] | track=engineering | PASS |
| T19 | Extra 3: Biology, no Maths (after-exam chance suppressed) | [1,2,4,5,6,7,8,3,10,9,11,12,13] | [1,2,4,5,6,7,8,3,10,9,11,12,13] | redIds=3,10,9,11,12,13 noChance=true top7Eligible=true | PASS |

**Summary:** 20 / 20 ordering cases passed.
**Saved v2 order discard check:** PASS (v2 ignored -> [10,9,6,3,2,1,5,4,11,7,8,13,12])
**Saved v3 custom order kept check:** PASS

## Programme ID Legend
- **1**: IISER Pune BS-MS
- **2**: IISER Kolkata BS-MS
- **3**: IISER Kolkata BS-MS (CDS)
- **4**: IISER Mohali BS-MS
- **5**: IISER Bhopal BS-MS
- **6**: IISER TVM BS-MS
- **7**: IISER Tirupati BS-MS
- **8**: IISER Berhampur BS-MS
- **9**: IISER Bhopal B.Tech EECS
- **10**: IISER Bhopal B.Tech DSE
- **11**: IISER Bhopal B.Tech Chemical Engg
- **12**: IISER Bhopal BS Economic Sciences
- **13**: IISER Tirupati BS Econ & Stat Sci
