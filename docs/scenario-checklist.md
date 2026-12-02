# Agent Appetite — Final Scenario Test Checklist

- **Group:** Team 8
- **Source:** `TEAM_PLAN.md`, Sections 7.1 (A8) and 9
- **Presentation:** December 3, 2026
- **Test target:** Deployed game using the real backend, not the browser mock
**Status values:** Not run / Pass / Fail / Blocked

**How to use:** Run each scenario on the deployed game during Wave 3. For every row, replace *Not run*, fill in the test date and evidence/notes, and file an issue with the indicated owner for any failure. A local `curl` test or a mock-mode pass is useful supporting evidence but is **not** a pass for this deployed-game checklist.

| # | Scenario | Steps to perform | Expected result | Owner(s) (backend / client) | Status | Test date | Notes / evidence |
|---|---|---|---|---|---|---|---|
| 1 | New player registers | Open deployed game; create a new account; continue to menu | Account created and main menu appears | Joshoua / Sweeya | Not run | — | — |
| 2 | Existing player logs in | Sign out; sign in with a registered account | Login succeeds and main menu appears | Joshoua / Sweeya | Not run | — | — |
| 3 | Explore and speak to an NPC | Enter game; move near an NPC; press E; send a message | World movement and dialogue operate normally | — / Sweeya | Not run | — | — |
| 4 | First conversation stores player hobby | Tell Chef Mario your name and a hobby | NPC acknowledges the introduction and the exchange is saved | Joshoua (facts), Arturo (prompt) / Sweeya | Not run | — | — |
| 5 | NPC recalls hobby later | After an intervening conversation, ask Chef Mario about the hobby without repeating it | Chef Mario accurately recalls the saved information | Joshoua (facts), Arturo (retrieval) / Sweeya | Not run | — | — |
| 6 | Relationship changes after interactions | Speak positively several times, then check relationship; compare with hostile dialogue | Score/status change appropriately and affect later responses | Joshoua (relationship) / Sweeya | Not run | — | — |
| 7 | Memory survives logout and login | Tell an NPC a fact; log out; log in again; ask the NPC to recall it | Fact persists across account sessions | Arturo, Joshoua / Sweeya | Not run | — | Previously verified via local API restart/login; deployed UI still untested |
| 8 | Player memory isolation | Player A tells NPC a private preference; sign in as Player B; ask same NPC | Player B does not receive Player A's information | Arturo / — | Not run | — | Also verify database queries filter both IDs |
| 9 | NPC memory isolation | Tell Chef Mario a fact; ask Cashier Bruce about it with the same account | Bruce does not know Mario-only conversation history | Arturo / — | Not run | — | Also verify database queries filter both IDs |
| 10 | Wrong-password handling | Enter an incorrect password; retry with the correct password | Error is shown; retry succeeds without breaking the UI | Joshoua / Sweeya | Not run | — | — |
| 11 | Incorrect order affects NPC | Trigger Customer Matthew P order; serve a wrong dish; log out/in; talk again | Negative mood/relationship is shown and persists | Jomari (order), Joshoua (relationship) / Jomari, Sweeya | Not run | — | Depends on order mechanic and relationship update |
| 12 | Same-account memory across devices | Sign in on desktop and mobile with the same account; store fact on one; recall on other | Shared saved memory is visible across devices | Arturo, Joshoua (deployment) / Sweeya | Not run | — | Deployed HTTPS backend required |
| 13 | LLM provider fallback | Simulate unavailable primary provider using approved test setup; talk to NPC | Gemini fallback replies and game remains usable | Joshoua / Sweeya | Not run | — | Never expose API keys while testing |

## Run summary

- Passed: **0 / 13** (Wave 3 deployed-game run not yet performed)
- Failed: **0 / 13**
- Blocked: **0 / 13**
- Not run: **13 / 13**

Update summary counts as rows are tested. This file is assigned to **Arturo (A8)**; the scenario runs themselves are divided among the owners above, with Jomari coordinating Wave 3.
