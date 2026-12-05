# Architecture Brief: manual-address-fallback

## The problem
When the Swiss Post address lookup is down, a midwife cannot produce any invoice: the postcode (and with it the
responsible municipality) is only known after picking a lookup suggestion, so the form refuses every submission.

## What would newly, permanently exist
Nothing. This changes machinery that already exists: the address part of the invoice form gains a second way to
fill in street, postcode and town (by hand), reusing the existing offline postcode/municipality check.

## Options on the table
- **A:** A switch under the address field to three hand-typed fields (street and number, postcode, town).
- **B:** Accept a single typed line in the existing field and split out postcode and town.
- **C:** Do nothing; tell users to retry later.
