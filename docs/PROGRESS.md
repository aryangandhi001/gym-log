# Progress

**Done:** Workout Phase 1 (set logging, timer, cardio, swaps, offline, install).

**Built, waiting for a phone test:** Food 1 (diary, 35 starter foods, search, recents, units, targets).

**Order agreed:** ~~2 Food 1~~ > 3 Workout Phase 2 (rules 1-6, history, past-date editing, records) plus basic backup > 4 Body and Food 2 > 5 Food 3 (saved meals, quick text, recipes) > 6 Food 4 (barcode, protein helper) > 7 Progress, Coach, Food 5 > 8 full backup, CSV, polish. Stop after each step for a phone test.

**Decisions**
- This repository is public: no body stats, scans or records in the code.
- Reps left is asked after Done and stays null if unanswered; null must block a weight increase.
- Progress is keyed by `slot` = program day + exercise.
- INDB: the licence is unclear. Do not commit its data. The owner's choice is pending (import on the phone, or USDA plus estimates).
- Diary entries copy the food's values (`per` + `values`), so editing a food never changes past days.
- An unknown nutrient is null and shows as incomplete, never as 0. Starter foods have no fibre values yet.
- Unit weights marked `about` in `foodSeed.ts` are typical values, not from the owner's list.
- "Finished logging" is stored from Food 1 on, so later averages can use the first weeks.
- Food 3 still owes: the oil or ghee question for home-cooked food, copying meals and days.
- The specs are not in this repository. They were pasted into the Claude session of 27 Dec 2026 that was started from the home folder.
