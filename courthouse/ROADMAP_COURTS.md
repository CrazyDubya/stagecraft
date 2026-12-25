# Courthouse roadmap: more New York courts

Requested by Stephen (Dec 25, 2026). Not built yet.

## Wanted
- First and Second Department rules.
- Randomly assigned judges who apply real rules found in New York courtrooms.
- The Court of Appeals at the top, where possible.
- Smaller and special courts: Surrogate's, Family, Housing, Civil.

## Where each slots into the case engine
The engine runs a list of phase handlers chosen from the case (`ProceedingsEngine.initializePhaseHandlers`).
Louisiana already swaps in its own courtroom class, which is the pattern to follow.

| Item | Slot |
|---|---|
| Court and department | New `court` and `department` fields on `Case`, next to `jurisdiction` |
| Judge and part rules | A judge profile picked at case generation, read by pretrial and evidence handlers |
| Appeals (App. Div. 1st/2nd, Court of Appeals) | New phases after verdict or sentencing: notice of appeal, briefs, panel argument, decision. No jury, no witnesses |
| Surrogate's, Family, Housing | One courtroom class each (bench trials for most matters), with its own parties and case factory |
| NYC Civil Court | Variant of the civil courtroom with its own case factory and jurisdiction limit |

## Real-rules sources (located, not yet read in full or encoded)
- Supreme and County Court: 22 NYCRR Part 202 https://www.nycourts.gov/rules/part-202-uniform-civil-rules-supreme-court-and-county-court
- Family Court: Part 205 https://www.nycourts.gov/rules/part-205-uniform-rules-family-court
- Surrogate's Court: Part 207 https://www.nycourts.gov/rules/part-207-uniform-rules-surrogates-court
- NYC Civil and Housing: Part 208 https://www.nycourts.gov/rules/part-208-uniform-civil-rules-new-york-city-civil-court
- First Department: https://www.nycourts.gov/courts/ad1/NewLocalRules600.pdf
- Second Department: https://www.nycourts.gov/courts/ad2/pdf/Local_Rules.pdf
- Appellate Division practice rules: https://www.nycourts.gov/courts/AD2/pdf/Practice_Rules_of_the_Appellate_Division.pdf
- Court of Appeals: Part 500 https://www.nycourts.gov/ctapps/500rules.htm
- Criminal jury instructions (CJI2d): https://www.nycourts.gov/criminal-jury-instructions-model-colloquies/criminal-jury-instructions-2d
- Civil jury instructions (PJI) are sold by Thomson Reuters; do not copy their text without rights.

## Known gaps in the current NYC civil trial
- The verdict and damages are chosen by code with a random number, not by a model jury.
- The judge asks for a unanimous verdict "if possible". New York civil verdicts need five-sixths of the jurors
  (CPLR 4113(a): https://www.nysenate.gov/legislation/laws/CVP/4113).
