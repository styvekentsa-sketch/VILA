# HND report generator

Produces `dist/VILA_HND_Report.pdf` in the layout of `project cover pdf-merged.pdf`.

| To do | Where |
| --- | --- |
| Set the matricule, academic year, parents' names | `report.config.json` |
| Edit the text | `content/*.html` |
| Add a page to the automatic screenshots | the journey in `capture.mjs` |
| Change the look | `template.css` |

```
npm install        # first time only
npm run capture    # backend and frontend must be running; books and pays one demo stay
npm run build
```

## Personal items to fill in

In the content files, replace the whole marker, brackets included, with your text.
Keep the surrounding `<p>` or `<li>` tags. For several paragraphs, use several `<p>...</p>`.

| # | Item | File | Search for |
| --- | --- | --- | --- |
| 1 | Matricule | `report.config.json` | `matricule` (value in brackets) |

Every unfinished item is printed in white on hot pink, with the label
ACTION REQUIRED — COMPLETE BEFORE PRINTING, and its page gets a pink flag in
the right margin. A value of `report.config.json` written in brackets counts
as unfinished. The build lists each item with its page number and section.

Then run `npm run build`. The class diagrams and the data dictionary are read from
`backend/database/database.sqlite`, which must be migrated (`php artisan migrate`). To use
another migrated copy, set `VILA_DB` to its path before `npm run build`. Close the PDF first if it is open in a reader that locks files.

Page numbers, the table of contents, the list of figures, the class diagram and
the table descriptions are generated. The build ends with a list of everything
still to be completed; it must be empty before printing the final copy.
