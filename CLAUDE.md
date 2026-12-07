# Read before working on this repository

This file is only a pointer. It holds no decisions or status of its own.

**Single source of truth:** the "Portfolio project tracker", a Claude Doc
(doc id `35ea72ef-3699-4b8d-9d82-08e5c45446e4`,
https://claude.ai/artifact/7f9gs6h2ZXwqTCQ4RM9rAw). If it disagrees with
anything in the repository, the tracker wins.

Before any change, read these tabs with the Claude Docs connector
(read the doc, then each tab's body):

1. **Overview** (body `5c153e0c-17b8`): current state, open decisions, roles.
2. **Decisions and technical reference** (body `2b724513-e1b3`): the rules
   that always apply, the owner's working rules, and every approved decision.
3. **Start here** (body `ee0d87b6-37eb`): task board and Coordination log.
   Claim files there before editing and log every push there.

Then run `git log --oneline -20 origin/desktop-redesign`.

If you cannot open the tracker (no Claude Docs connector in this session),
say so to the user before changing anything, and do not touch `main`,
deploy workflows, secrets or DNS.
