# Columbia Heights Community Safety

Reported crimes, crashes and street repair requests in Columbia Heights, from Open Data DC. Static files; nothing to build. For GitHub Pages, put everything here at the top of the repository.

| To change | Edit |
|---|---|
| Layer numbers, offense names, request types, commissioners | `js/config.js` |
| Text of the page | `index.html`; phone numbers and notes are in `help()` and `notes()` in `js/app.js` |
| How records are read | `js/data.js` |
| Colors | `css/app.css`, and the constants at the top of `js/app.js` |
| The opening sentence and its choices | `answer()` in `js/app.js` |

`node scripts/bundle.js out.html` packs everything into one file.

## Counting rules
- Crimes use MPD's own ANC label and are counted by report date through the last full day, the way DC Crime Cards does. On December 28, 2026 both showed 954 for the year and 796 for the same dates in 2025.
- Sexual abuse reports count toward neighborhood totals only. No block, district, service area or case number is kept.
- A district is worked out from the block's midpoint; the few just outside the line go to the nearest district.
- "Traffic Signal Issue" became "Traffic Lights and Pedestrian Walk Signals" in December 2025. The two are counted together.
- In January the site opens on the year just ended.
- Commissioners change over at noon on January 2, 2027. New names came from openanc.org and should be confirmed.

Phone numbers were checked against mpdc.dc.gov, ovsjg.dc.gov and dbh.dc.gov in December 2026.
- Overdose counts are typed into `js/config.js` from DC Health’s dashboard about once a month. The hub keeps the same figures.
