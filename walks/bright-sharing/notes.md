# Scope to confirm

- Q10 and Q15 remain open. The pilot excludes investor sharing and Win. Exercise cash sharing only on the authorized demo. Keep it disabled elsewhere. The API checks the data boundary, without claiming a Win answer, notification or client UI.
- The case never defines the spend period, runway formula or rounding. The scripted check assumes these are the first transactions in a month, both vendor payments count toward that month’s spend, and runway uses that spend as monthly burn. Confirm before relying on these values.
- Additional checks include refusal before grant, denial of approval and payment details, a viewer’s attempted revocation, exact audit cardinality and a final active-session read immediately before withdrawal. The viewer’s role may remain on file after scope is removed. A change to a narrower scope without revocation remains a separate manual exercise.
