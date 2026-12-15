# Current tool audit: prospect-ai (capability and gap profile)

Scope: read-only code audit of `/home/user/prospect-ai` (single git commit, `7baa96f`). No web research.
Path shorthand: `src/` = `playwright-scraper/src/`, `web/` = `playwright-scraper/web/src/`, `test/` = `playwright-scraper/test/`.

How to read the confidence of each claim:
- Claims with a `file:line` reference were read directly in the code.
- "README says" marks a claim taken from documentation and not confirmed in code (e.g. vendor free-tier quotas, Apollo pricing).
- Tests were **not executed**: `playwright-scraper/node_modules` is absent and installing it would have modified the tree. Test coverage below is from reading the test files.

---

## 1. What the tool is

An internal tool for a lead-research agency ("LeadStrategus", named in `README.md:3` and `src/qualify.js:7`). A researcher picks a client project, pastes or uploads a company list, and receives a spreadsheet with N people per company: name, designation, location, LinkedIn URL, and a LinkedIn-activity label with proof. It deliberately produces **no emails and no phone numbers** (`src/apollo.js:183-204`, `src/apollo.js:277`, `src/jobs.js:140-159`).

The repo holds four generations of the same idea. Only the first is deployed by the root `render.yaml`:

| Generation | Entry point | Status |
|---|---|---|
| Apollo web app ("Prospect Finder") | `src/app.js` + React UI in `web/` | Current. Deployed by root `Dockerfile` / `render.yaml`. |
| Apollo per-project CLI | `src/project.js` -> `src/projectRunner.js` | Working, older flow: file-backed state, rules scoring, no web search, no activity check. |
| Google Apps Script per project | `apps-script/*.gs` (engine `_engine.gs.tmpl`) | Separate copy of the CLI logic inside a Google Sheet. Uses the older `/mixed_people/search` endpoint (`apps-script/_engine.gs.tmpl:254`). |
| Sales Navigator Playwright scraper | `src/index.js`, `src/server.js`, `src/run.js`, `src/linkedin.js` | Legacy. README says running it from cloud IPs got the user's LinkedIn session invalidated (`playwright-scraper/README.md:8-11`). |

Documentation drift: the READMEs reference `n8n/`, `.github/workflows/apollo.yml`, `.github/workflows/scrape.yml` and `.env.example`. None of these exist in the repo.

---

## 2. End-to-end pipeline (current web app)

### 2.1 Inputs
- **Project preset**: `projects/<slug>/config.json`, read fresh on each request by `presets()` (`src/app.js:81-108`). The web app uses only: `personLocations`, `prescreen.industriesAnyOf`, `titlePriorities` (or `titleKeywords`), `targetPerCompany`, `activityCheck`, `activityScheme`, `activityMaxItems`, `activityAutoFill`, `auto`, `candidatePool`, `autoRounds`.
- **Free-typed settings** instead of a preset: geography text, ICP text, people per company (`src/app.js:584-599`).
- **Companies**: pasted lines converted to CSV in the browser (`web/lib/icp.js:7-24`) or a CSV/XLSX upload, max 10 MB (`src/app.js:23`, `src/app.js:63-79`). Headers are matched loosely to Company Name / LinkedIn URL / Website (`src/files.js:4-10`, `src/files.js:31-68`). Only the first sheet is read.
- `POST /jobs?...` with the file as the raw body creates the job (`src/app.js:556-601`). With `?preset=`, activity settings always come from the project; geography, ICP and count may be overridden for one run (`src/app.js:563-583`).

### 2.2 Steps

1. **Queue.** `startJob` validates, builds params, pushes to an in-memory queue (`src/app.js:407-459`). `pump()` runs one job at a time (`src/app.js:462-512`).
2. **Parse ICP and geography.** `parseGeography` and `parseIcp` (`src/jobs.js:34-64`). See section 4.
3. **Company match**, per company (`src/jobs.js:386-414`):
   - Row has a website domain: no lookup call. People Search is filtered by employer domain (`src/jobs.js:387-389`).
   - No domain, free mode: web search `"<name> official website"`, pick the best non-directory domain (`src/websearch.js:237-273`).
   - No domain, credit mode (`apollo` / `apollo+search`): Apollo Organization Enrichment by LinkedIn URL, then Organization Search by name (`src/apollo.js:139-181`).
4. **Designation widening (optional).** One Groq call per priority group per company returns up to 20 title variants (`src/llm.js:39-63`, called at `src/jobs.js:195-199`).
5. **Candidate search.** `searchCandidates` walks priority groups in order against Apollo `mixed_people/api_search`, first with `include_similar_titles=false`, then with similar titles on (`src/jobs.js:179-235`). Results are filtered by the tool's own title matcher and exclusions, then sorted by Apollo seniority inside a group (`src/jobs.js:203-209`).
6. **Reserve.** In auto mode the whole ordered list is kept; the first `candidatePool` (default 7) are taken as the first batch and the rest are stored in `job.pools[companyKey]` (`src/jobs.js:426-435`, `src/app.js:484-488`).
7. **Resolution.** `resolvePeople` fills full name, LinkedIn URL and location for the batch only (`src/jobs.js:259-324`). Default mode is web search (`src/websearch.js:192-230`); alternatives are Apollo Bulk Enrichment, Apollo-then-search, or none.
8. **Designation re-check 1.** The title seen in the search-result title is compared against the searched designations; a mismatch drops the person (`src/jobs.js:244-257`, `src/jobs.js:300`, `src/jobs.js:321-323`).
9. **"Nobody found" probe.** One extra free call without filters distinguishes "Apollo has no such company" from "no one matched" (`src/jobs.js:441-453`).
10. **Activity check** via Apify actors, two people at a time (`src/activity.js:296-397`). See section 5.
11. **Designation re-check 2.** The profile actor's current position replaces the designation, or flags the row NOT ICP (`src/app.js:134-147`).
12. **Judge and refill.** Keep `finalTarget` HIGH/MEDIUM people per company, HIGH first; drop the rest and remember them; draw the next batch from the reserve for short companies (`src/app.js:299-316`, `src/app.js:318-384`). Runs up to `max(autoRounds, 10)` rounds when a reserve exists (`src/app.js:30`, `src/app.js:497`).
13. **Sort and export.** Rows sorted HIGH -> MEDIUM -> LOW -> Unknown within each company (`src/jobs.js:481-496`); download as CSV, XLSX or TSV-to-clipboard (`src/jobs.js:502-547`, `src/app.js:711-727`).

### 2.3 Human-in-the-loop controls
- **Replace / Delete** a person; Replace draws the next person from the reserve (`src/app.js:180-212`, route `src/app.js:684-706`).
- **Next round** for short companies (`src/app.js:623-636`).
- **Check activity / Recheck all** manually (`src/app.js:637-682`).
- **Stop** a queued or running job (`src/app.js:610-622`).
- Removed people are remembered per job with a reason so they do not return (`src/app.js:184-185`, `src/app.js:287-296`).

### 2.4 Outputs
17 export columns (`src/jobs.js:502-506`): Company, Company Status, Name, Designation, Designation Source, Apollo Designation, Location, LinkedIn URL, Activity, Activity Proof, Activity Note, Last Activity, Connections, Followers, Note, Company Website, Company LinkedIn URL.

Companies that yield nothing still get a row: `Company not found`, `No people found`, `Not filled` or `Error`, each with a reason (`src/jobs.js:415-418`, `src/jobs.js:449-453`, `src/app.js:361-366`, `src/jobs.js:461-463`).

### 2.5 HTTP surface
`/healthz`, `/presets`, `GET|POST /jobs`, `/jobs/:id`, `/jobs/:id/rows`, `POST /jobs/:id/stop`, `/jobs/:id/download`, `DELETE /jobs/:id/rows/:index`, `GET|POST|DELETE /jobs/:id/activity`, `POST /jobs/:id/auto` (`src/app.js:529-733`). This is an internal JSON API for the bundled UI. It has no versioning, no API keys, no documentation beyond the README, and takes parameters in the query string.

---

## 3. Data sources and external services

| Service | Used for | Where | Cost / limit as coded or documented |
|---|---|---|---|
| Apollo `POST /mixed_people/api_search` | Candidate search by org id or employer domain, titles, locations | `src/apollo.js:220-262` | Coded as 0 credits (`src/apollo.js:27-31`). Returns a preview: first name, masked surname, no LinkedIn URL (`src/apollo.js:186-188`). Titles split 12 per call, locations split to keep the URL under 1,800 chars (`src/apollo.js:218-244`). |
| Apollo `GET /organizations/enrich` | Company by LinkedIn URL | `src/apollo.js:149-163` | 1 credit per organization. Credit modes only. |
| Apollo `POST /mixed_companies/search` | Company by name | `src/apollo.js:165-180` | 1 credit per page. Credit modes only. |
| Apollo `POST /people/bulk_match` | Full name + LinkedIn URL for kept people | `src/apollo.js:269-302` | 1 credit per person matched; 10 ids per call; emails and phones explicitly not requested. |
| Serper, Tavily, Brave, Google CSE | LinkedIn profile lookup and company-website lookup | `src/websearch.js:29-79` | Tried in that order; a provider out of quota is skipped for the rest of the job (`src/websearch.js:199-212`). README says free tiers are 2,500 one-off (Serper), 1,000/month (Tavily), 2,000/month (Brave), 100/day (Google CSE) (`README.md:143-155`). |
| Groq chat completions | Title-variant expansion | `src/llm.js:10-63` | Default model `openai/gpt-oss-20b`, temperature 0.2, max 400 tokens. Only titles, company name and industry are sent, never people (`src/llm.js:43-44`). README says free tier. |
| Apify actors (default `apimaestro~linkedin-profile-detail`, `-posts`, `-comments`, `-reactions`) | Connection count, current position, recent activity | `src/activity.js:22-68` | Billed to the operator's Apify plan. Synchronous runs, 150 s timeout, 2 items per actor per person by default, 5 for Yard (`src/activity.js:35-38`, `projects/yard/config.json:8`). |
| OpenAI chat completions | LLM scoring rubric | `src/qualify.js:44-75` | Legacy and CLI only (`"qualification": "openai"`); not used by the web app. |
| Google Sheets API | Alternative storage backend | `src/sheets.js` | Legacy scraper path only (`src/store.js:7`). The web app does not write to Sheets. |
| Render free web service | Hosting | `render.yaml:11-52` | `plan: free`, region Singapore. README says 512 MB RAM and sleep after 15 idle minutes. |

Throughput is bounded by global pacing, not by parallelism:
- Apollo: one call per 1.2 s process-wide (`src/apollo.js:5-12`), with retries at 5/10/20/30 s on 429 and 5xx (`src/apollo.js:55-91`).
- Web search: one call per 1.1 s process-wide (`src/websearch.js:20-27`); up to three queries per person (`src/websearch.js:168-179`).
- Activity: 2 people concurrently (`src/activity.js:373`), 2-5 actor runs each; only one activity check runs at a time across the whole server (`src/app.js:31`, `src/app.js:323`).
- In auto mode the candidate search has no limit, so every priority group is searched twice (exact pass and similar pass) for every company (`src/jobs.js:182`, `src/jobs.js:189-192`). For a project with ~150 titles this is roughly 26 or more paced Apollo calls per company before any Groq variants are added.

A per-job ledger counts Apollo calls, estimated credits, web searches and LLM calls and is shown in the UI (`src/apollo.js:38-53`, `src/jobs.js:366`, `src/jobs.js:474`, `web/pages/Run.jsx:21`). Apify spend is not tracked.

---

## 4. ICP representation and title matching

### 4.1 Representation
- **Priority title groups.** `titlePriorities: [{label, titles[]}]` in the project config, flattened by the server into the text form `industries; P1 titles > P2 titles > P3 titles` (`src/app.js:93`) and parsed back by `parseIcp` (`src/jobs.js:50-64`). The ICP that reaches the engine is therefore a list of ordered lists of literal title strings.
- **Geography.** Person location only, as Apollo `person_locations` strings. A fixed alias table maps "South India", "GCC", "APAC", "Europe" and others to lists (`src/jobs.js:13-46`).
- **Industries.** A list of substrings compared against Apollo's industry field, letters only, both directions (`src/jobs.js:335-342`). It only produces a warning note; companies are never skipped (`src/jobs.js:421-424`).
- **Exclusions.** One global regex `ALWAYS_EXCLUDE` covering interns, assistants, executives, analysts, engineers, medical and teaching roles, "office of the ..." and EA/PA (`src/jobs.js:114`). A group's own titles override it: a title containing an excluded word survives if the group lists that word (`src/jobs.js:133-138`).
- **Plain keyword ICP** (no `>`): keywords are expanded by a fixed table (IT -> Information Technology, CIO, CTO, ...) and searched decision makers first, then managers (`src/jobs.js:67-104`, `src/jobs.js:213-232`).

### 4.2 Title matching
`titleMatches` (`src/jobs.js:121-128`):
- Case-insensitive, word-boundary match of each listed title anywhere inside the person's title.
- Whitespace in the pattern also matches `-`, `/`, `,`; `&` is normalised to "and".
- A negative lookbehind rejects matches preceded by `vice`, `assistant`, `asst`, `associate`, `deputy`, `junior`, `jr`, `sub`, `under` (`src/jobs.js:119`). "Vice President" does not match "President".

### 4.3 Variant expansion
- **LLM**: prompt asks for 8-20 real titles in the same function and seniority band (`src/llm.js:43`). The output is cleaned: max 20, length 2-60, no brackets or separators, duplicates removed, and any variant containing a downgrade word (assistant, deputy, associate, analyst, officer, specialist, support, ...) is discarded unless the typed title has that word (`src/llm.js:14`, `src/llm.js:22-37`).
- Variants are appended to the group and used both as Apollo search terms and as accepted patterns in the later designation re-check (`src/jobs.js:198-208`, `src/jobs.js:248-249`). They are never written as a person's designation.
- Results are cached per company + industry + titles for the life of the process (`src/llm.js:41-42`, `src/llm.js:60-61`). A failed call falls back to the typed titles (`src/llm.js:56-58`).
- **Apollo "similar titles"**: the second pass turns it on, but people returned still have to pass `titleMatches` against the group, so it widens Apollo's recall without admitting unlisted titles (`src/jobs.js:204`, `src/jobs.js:210`).

### 4.4 Second ICP model (CLI and Apps Script only)
`rules.tiers` are regex lists with a score per tier, `rules.exclude` regexes, and a `seniorityBonus` map; the top N by score are kept and non-matching fillers are marked "Needs Review" (`src/rules.js:11-83`). `prescreen` checks employees, HQ country and industry (`src/projectRunner.js:30-47`). **The web app does not use `rules`, `seniorityTiers`, `prescreen.countries`, `prescreen.minEmployees`, `maxCandidatesPerCompany`, `qualification` or `manualColumns`.**

### 4.5 Observed weaknesses in the ICP model
- Each project config stores the same titles three times (`titlePriorities`, `titleKeywords`, `rules.tiers`), and they have drifted. Scikiq P1 has 24 titles in `titlePriorities` and 29 patterns in `rules.tiers`.
- In the default free path the company is a domain stand-in with `industry: ''` (`src/jobs.js:388`, `src/jobs.js:405`), and the industry warning requires a non-empty industry (`src/jobs.js:422`). The industry part of the ICP therefore has no effect unless a credit-costing company lookup is used. Employee count and HQ are also blank on that path.
- There are no company-level filters in the web app (size, HQ country, technology, funding, hiring signals). Companies are assumed pre-vetted.
- No seniority, department or headcount logic beyond literal titles; no negative company list; no per-company title overrides.
- ICP is exact-string driven. Reach24 lists 156 titles and Motive Minds 152 to cover wording variants by hand.

---

## 5. LinkedIn activity check and scoring

### 5.1 Mechanics
`checkPerson` (`src/activity.js:296-370`):
1. Extract the profile slug from the URL (`src/activity.js:42-46`).
2. Run the **profile actor** first for everyone; retry once after 3 s if empty (`src/activity.js:307-311`). Read connections, followers and current title (`src/activity.js:143-177`).
3. Run posts, comments and reactions actors. Standard and Sharp stop at the first actor that decides the label; Yard always runs all three (`src/activity.js:334-369`).
4. Normalise timestamps from several field shapes (`src/activity.js:71-88`); strip tracking query strings from post URLs (`src/activity.js:91-94`).
5. Attribute posts: a regular post whose author slug and name both differ from the profile is not counted; a repost always counts; an unmatchable author is kept (`src/activity.js:107-131`).
6. Actor failures are recorded on the result, never thrown. If every actor failed and nothing was fetched, the label is blank with "check failed" (`src/activity.js:302-305`, `src/activity.js:330`).

The actor input is `{username, profile_url, page_number, limit, max_results}` (`src/activity.js:299`). The tool supplies no LinkedIn cookie or login; whatever access the third-party actor uses is inside the actor.

### 5.2 Label rules per scheme

| Scheme | HIGH | MEDIUM | LOW | Unknown | Code |
|---|---|---|---|---|---|
| **standard** (Reach24, Scikiq, Motive Minds, custom runs) | Original post within 90 days | Repost, comment or reaction within 90 days; or nothing in 90 days but 500+ connections | Nothing in 90 days and under 500 connections, or count unknown | Not produced; blank label when every fetch failed | `src/activity.js:192-210` |
| **sharp** (Sharp SSDI) | Any activity within 365 days and 500+ connections | Any activity within 365 days, under 500 or unknown connections | No activity within 365 days, whatever the connections | Neither profile nor activity could be fetched | `src/activity.js:218-237` |
| **yard** (Yard) | Within 30 days: a post, or 2+ posts/reposts/comments, or any of those within 14 days | One such activity 15-30 days ago; or last one 31-90 days ago; or reactions only within 90 days | Latest activity 91-180 days ago | Nothing in 180 days, or data not accessible | `src/activity.js:248-285` |

Notes:
- Yard ignores connections and treats reactions as weak evidence (`src/activity.js:253`).
- Standard adds a "looks like a dormant profile" remark under 50 connections but it does not change the label (`src/activity.js:17`, `src/activity.js:202`).
- Windows and thresholds are constants (`src/activity.js:15-17`, `src/activity.js:218`). The scheme names `sharp` and `yard` are hard-coded in the server (`src/app.js:437`) and UI (`web/lib/icp.js:25-29`). A new scheme needs a code change.
- With 2 items per actor, "newest two" decide recency; counts of activity are not meaningful outside Yard (5 items).

### 5.3 Evidence produced
Every label returns `reason` (a sentence stating the rule, dates and connection count), `proof` (the activity URL, else the person's `/recent-activity/all/` page), `lastActivity`, `counts`, `connections`, `followers`, `checked` actors and `errors` (`src/activity.js:184-210`, `src/activity.js:324-332`).

### 5.4 How labels drive selection
- `isGood` = HIGH or MEDIUM and not flagged NOT ICP (`src/app.js:218`).
- A company is "filled" when it has `finalTarget` good people; the top ones are kept, HIGH first, and the rest dropped (`src/app.js:299-312`).
- Short companies draw the next `candidatePool` from the reserve and repeat (`src/app.js:335-348`). When the reserve empties the note says every match was checked; otherwise "Next round" is offered (`src/app.js:357-366`).
- A separate older "auto fill" swaps LOW people one at a time, max 6 swaps per company (`src/app.js:214-243`).

---

## 6. Person verification and retained evidence

### 6.1 Name-mask matching (web search path)
Apollo's preview gives first name and a masked surname such as `Na***n`. `scoreResult` accepts a search result only if (`src/websearch.js:140-164`):
- the URL is a `linkedin.com/in/` profile;
- the first word of the result's name equals the first name;
- the last word of the name fits the mask regex `^na.*n$` (`src/websearch.js:90-97`), worth +3;
- at least one significant word of the employer name appears in the result title or snippet (hard requirement, `src/websearch.js:159-161`);
- total score >= 4, where score = 1 + 3 (mask) + 3 x company-word hit ratio + 2 x title-word hit ratio (`src/websearch.js:147-162`, `src/websearch.js:215`).

Queries go strict to loose: quoted name + title + company on `site:linkedin.com/in`, then short company name, then name + company (`src/websearch.js:168-179`). The search country is set from the job geography (`src/websearch.js:129-136`).

### 6.2 Employer check
- Search stage: the company-word requirement above. A namesake at another company, or a result that no longer shows the employer, is not matched.
- Profile stage: `currentTitleOf` takes the current experience entry only when its company shares a word with the target company; otherwise it returns no title (`src/activity.js:160-177`).

### 6.3 Designation re-check
`verifyTitle` (`src/jobs.js:244-257`):
- Saves Apollo's title in `apolloTitle`.
- If the LinkedIn-seen title does not match the searched designations (typed + AI variants, same exclusions), the person is rejected with a reason naming both titles.
- Otherwise the LinkedIn-seen title becomes the designation and `titleSource` records where it came from: `LinkedIn (web search)`, `LinkedIn profile`, `Apollo (LinkedIn result showed no title)` or `Apollo (not verified on LinkedIn)` (`src/jobs.js:268`, `src/jobs.js:300-301`, `src/app.js:142`).
- At the profile stage a mismatch sets `icpMismatch` and a `NOT ICP:` note; automation never keeps such a row (`src/app.js:140-144`, `src/app.js:218`, `src/app.js:309`).

### 6.4 Evidence retained per row
- **Exported**: designation, designation source, Apollo designation, LinkedIn URL, activity label, proof URL, activity note, last activity date, connections, followers, free-text note.
- **In memory and partly shown in the UI, not exported**: priority group matched (`match`), which search provider resolved the profile (`resolvedBy`), the titles searched (`searchTitles`), activity counts, the round, who the row replaced, Apollo org id and domain, industry, employees, HQ.
- **Computed then discarded**: match score, the search query used, `companySeen`, `titleHit`, `companyHit` (`src/websearch.js:163`, `src/websearch.js:216`; only name, URL, location, provider and title are copied at `src/jobs.js:295-300`).
- **Per job, in memory only**: removed people with reasons (`job.removed`), AI expansions per company (`job.expansions`).

### 6.5 Verification gaps seen in the code
- **Job changers are not rejected at the profile stage.** If the profile's current employer does not match, `currentTitleOf` returns an empty string and `applyActivityResult` then does nothing (`src/activity.js:170-171`, `src/app.js:140`). The row keeps its earlier designation with no flag.
- **The manual "Check activity" route skips the designation re-check.** It copies label fields directly and never calls `applyActivityResult` (`src/app.js:661-666`), unlike the automation path (`src/app.js:260`).
- **Geography is not re-verified.** The location parsed from the search snippet overwrites Apollo's location (`src/jobs.js:298`) and is never compared with the project geography.
- **Company match is word inclusion.** One significant word of the company in the title or snippet is enough to pass the hard check (`src/websearch.js:155-161`); a snippet that mentions the company as a past employer would pass.
- **Name parsing is positional.** First word must equal the first name and the last word must fit the mask (`src/websearch.js:143-152`); honorific prefixes or credential suffixes in the result title would cause a miss rather than a wrong match.
- **Website discovery is heuristic.** A name word in the domain is sufficient (`src/websearch.js:254-264`); a wrong domain leads to another company's employees with no later company check.
- Without web-search title text, the Apollo title is written unverified and labelled as such.

---

## 7. Quality safeguards already present

- **No contact data.** Whitelist mapping drops emails and phones at the Apollo boundary and again before rows are stored (`src/apollo.js:183-204`, `src/jobs.js:140-159`).
- **Never-invented designations.** Output designation comes from LinkedIn-visible text or is labelled as Apollo's; AI variants are search keys only (`src/jobs.js:237-257`, `src/llm.js:1-7`).
- **Credit protection.** Default mode spends no Apollo credits; a missing search key is an error, never a silent switch to paid enrichment (`src/app.js:419-424`). Credit exhaustion returns a specific message (`src/apollo.js:76-78`). Enrichment is only requested for people being kept (`src/apollo.js:266-270`).
- **Spend only on people looked at.** Reserve people are resolved and activity-checked batch by batch (`src/app.js:152-174`).
- **Explained outcomes.** Every empty company and every label carries a reason; removed people carry a "why".
- **Graceful degradation.** Search quota exhaustion keeps remaining people listed with a note (`src/jobs.js:306-313`); one person's failed search does not fail the company (`src/jobs.js:314-318`); LLM failure falls back to typed titles; actor failures are recorded per person.
- **Strict title logic.** Modifier lookbehind, global exclusions with per-group override, downgrade filter on AI variants.
- **Post attribution.** Other people's posts on a profile feed are not counted as the person's activity (`src/activity.js:107-119`).
- **Unknown is not Low** in the Sharp and Yard schemes (`src/activity.js:232`, `src/activity.js:283-284`).
- **Stale-list guard** on row deletion: the caller passes the expected name and gets a 409 if the list changed (`src/app.js:694`).
- **Input hygiene.** Person-profile URLs given as company URLs are rejected with a clear reason (`src/apollo.js:142-144`); misplaced website/LinkedIn columns are swapped (`src/files.js:49-50`).
- **De-duplication** by Apollo id / profile URL within a job (`src/jobs.js:174`, `src/apollo.js:248-258`).
- **Operational**: 30 s graceful shutdown (`src/app.js:741-750`), self keep-alive ping while a job runs (`src/app.js:45-56`), paced calls with backoff.

---

## 8. Test coverage

Seven plain-Node test scripts using `assert`, no test framework, no coverage tooling, no CI configuration in the repo (`playwright-scraper/package.json:10`). All external calls are mocked through an injected `fetchImpl`.

| File | Lines | `assert.` calls | Covers |
|---|---|---|---|
| `test/jobs.test.js` | 347 | 123 | Geography/ICP parsing; full job against mocked Apollo in each resolve mode; quota exhaustion mid-run; priority order; title matching and exclusions; replacement search; reserve with AI-widened titles; designation guardrail; website-domain path |
| `test/activity.test.js` | 212 | 92 | Field extraction from actor output shapes; author matching; all three schemes; `checkPerson` early-exit behaviour |
| `test/websearch.test.js` | 125 | 49 | Title/location parsing; masked-surname verification; provider fallback |
| `test/files.test.js` | 129 | 39 | Loose headers, status tracking, export round-trips |
| `test/apollo.test.js` | 180 | 38 | Rules qualification; organization matching; CLI project run |
| `test/llm.test.js` | 39 | 16 | Variant parsing, cleaning, caching, failure fallback |
| `test/scrape-results.test.js` | 56 | 6 | Legacy Sales Navigator row scraping against an HTML fixture in real Chromium |

Not covered by any test:
- `src/app.js` entirely: HTTP routes, owner separation, queue, `autoStage`, `judgeCompany`, `removeAndReplace`, `autoFill`, export endpoints.
- The React app (no tests, no lint config).
- `src/sheets.js`, `src/server.js`, `src/run.js`, the Apps Script files.
- No live or recorded-fixture tests against real Apollo, search or Apify responses; no accuracy benchmark or golden dataset.

---

## 9. Architecture limits for productisation

### 9.1 State and persistence
- **All job state is in process memory**: `jobs` Map, `queue` array, per-job rows, pools, removed list (`src/app.js:39-41`). A restart, redeploy or free-tier sleep loses everything; the README tells users to download after each run (`README.md:107-111`).
- **At most 20 jobs are kept, server-wide**, oldest finished first (`src/app.js:24`, `src/app.js:448-452`). One user's runs evict another's.
- **No database.** The only persistence anywhere is the CLI's `state.json` (`src/filestore.js:22-42`) and the legacy Sheets backend.
- **No cross-run memory**: no global de-duplication of prospects across runs or clients, no suppression list, no record of who was already delivered.
- Web-search and LLM caches are process-global Maps (`src/websearch.js:186-187`, `src/llm.js:15-16`).

### 9.2 Concurrency and scale
- **One job at a time**, queue capped at 10 (`src/app.js:25`, `src/app.js:409`, `src/app.js:462-464`).
- **One activity check at a time** server-wide via a module variable (`src/app.js:31`, `src/app.js:323`, `src/app.js:627`).
- Single Node process, no workers, no horizontal scaling; module-level pacing timers assume one process.
- Companies are processed strictly sequentially (`src/jobs.js:374`).
- Result rows are addressed by array index (`DELETE /jobs/:id/rows/:index`), with a name check as the only guard.

### 9.3 Identity, tenancy and security
- **No login.** "Owner" is a random token minted in the browser and stored in localStorage (`web/lib/api.js:3-12`); the server checks only its shape (`src/app.js:114-117`). README states this is separation, not authentication (`README.md:87-92`).
- The owner token travels in the query string on download links (`src/app.js:115`).
- `/presets` is unauthenticated and returns every client project's name, geography and full ICP (`src/app.js:543`).
- **One shared set of vendor keys** from environment variables for all users: Apollo, search, Apify, Groq (`src/app.js:21`, `src/app.js:27-29`). No per-tenant keys, quotas, budgets or rate limits.
- No roles, teams, workspaces, SSO, or sharing of a run between users.
- No request rate limiting, CORS policy or security headers were found in `src/`.
- Uploaded spreadsheets are parsed with the npm `xlsx` package at `^0.18.5` (`playwright-scraper/package.json:19`). Advisory status of that version was not checked in this audit and should be.
- Client projects are JSON files baked into the Docker image (`Dockerfile:22`); adding or changing a client needs a git push and redeploy. "Save as preset" exists only in browser localStorage (`web/pages/Composer.jsx:29-34`).

### 9.4 Integrations and delivery
- **Output is file or clipboard only.** No CRM push (Salesforce, HubSpot), no sales-engagement tool push, no webhook, no Sheets write from the web app.
- **No public API, no MCP server, no SDK, no scheduled or recurring runs** in the web app.
- **No emails or phones**, by design. Downstream outreach needs a separate enrichment step.
- No outreach content, sequencing, or personalisation from the activity found.

### 9.5 Commercial plumbing
- No billing, plans, metering per customer, or usage caps. The ledger is per job and in memory.
- Apify cost is not measured at all.
- Free-tier dependencies throughout: Render free plan, free search tiers, Groq free tier. README records that the earlier n8n variant ran out of memory on the same tier.

### 9.6 Audit trail, feedback and measurement
- **No audit trail**: no persistent record of who ran what, with which ICP, at what cost, or what was removed and why.
- **No feedback loop**: Replace/Delete decisions and their reasons are held per job and discarded; nothing feeds back into ICP titles, exclusions or scoring.
- **No analytics or accuracy measurement**: no precision/recall tracking for person matches, no rate of rejected designations, no label distribution over time, no outcome tracking (replies, meetings).
- No data-retention policy, deletion workflow, consent or opt-out handling for the personal data processed.

### 9.7 Error handling and observability
- Logging is `console.log` with a timestamp (`src/logger.js:1-9`). No structured logs, log levels by config, metrics, tracing, alerting or error reporting service.
- A company-level error is caught and written as an `Error` row; the job continues (`src/jobs.js:461-469`).
- Fatal detection is a regex on the message, `/rejected the API key|plan/i` (`src/jobs.js:465`); any error text containing "plan" stops the job.
- Apollo credit exhaustion is not treated as fatal, so each remaining company fails individually.
- Automation failures are stored as a stage string (`src/app.js:370-372`); several background promises swallow errors into a log line (`src/app.js:341`, `src/app.js:634`).
- HTTP handler errors all return 400 with the raw message (`src/app.js:729-732`).
- UI text says "up to 2 rounds" (`web/pages/Composer.jsx:144`) while the server runs up to 10 with a reserve (`src/app.js:497`).

### 9.8 Code structure
- `src/app.js` is a single 752-line file holding HTTP routing, queue, automation state machine and presets, on Node's bare `http` module with no framework, no schema validation and no TypeScript.
- The legacy scraper's dependencies (`playwright`, `googleapis`) are still production dependencies of the deployed app (`playwright-scraper/package.json:15-20`).
- Three parallel implementations of the engine (web app, CLI, Apps Script) with diverging configs.

---

## 10. Legally or platform-sensitive techniques (factual description)

1. **Third-party LinkedIn scraping actors (current, default-on for all five projects).** The app sends each prospect's LinkedIn username and profile URL to Apify actors published by `apimaestro` and receives profile details, posts, comments and reactions (`src/activity.js:25-28`, `src/activity.js:49-68`, `src/activity.js:299`). The app itself holds no LinkedIn session. Actor ids are overridable by environment variable.
2. **Search-engine lookup of LinkedIn profiles (current, default).** Queries such as `"Priya" "IT Head" "Kosmoderma" site:linkedin.com/in` go to Serper, Tavily, Brave or Google CSE through their APIs; name, title and location are parsed from result titles and snippets (`src/websearch.js:99-114`, `src/websearch.js:168-179`). LinkedIn itself is not fetched on this path.
3. **De-masking Apollo previews.** The masked surname from Apollo's free search is used as a verification key to recover the full name and profile URL through web search instead of Apollo's paid enrichment (`src/websearch.js:1-9`, `src/websearch.js:90-97`). Whether this is consistent with Apollo's API terms was not assessed.
4. **Logged-in Sales Navigator automation (legacy code, still in the repo).** `src/linkedin.js` launches headless Chromium, injects the user's `li_at` and `li_a` session cookies and a matching user agent, opens Sales Navigator account pages and "Decision makers" searches, and scrapes lead rows with pagination and randomised delays (`src/linkedin.js:47-84`, `src/linkedin.js:151-191`, `src/linkedin.js:232-279`). The project README itself states this is prohibited by LinkedIn's User Agreement and that the session was invalidated when run from cloud IPs (`playwright-scraper/README.md:8-11`, `playwright-scraper/README.md:99-107`). It is not deployed by the root `render.yaml` but has its own `Dockerfile` and `render.yaml`.
5. **PhantomBuster Sales Navigator export (legacy, documentation only).** Described in `README.md:239-334`; the `n8n/` files it refers to are not in the repo.
6. **Personal data handling.** Names, titles, locations, profile URLs, connection counts and activity links of individuals are processed and exported with no consent, retention or deletion mechanism in code. A populated `data/prospects.xlsx` and real company names are committed to the repo (`data/`, `projects/sharp/companies.csv`).
7. No secrets were found committed (pattern scan for common key formats returned nothing).

---

## 11. Hard-coded assumptions tied to the current internal projects

- **Agency and client names in code**: "LeadStrategus" and "Sharp SSDI" in the OpenAI rubric prompt (`src/qualify.js:7-29`); legacy path logs "Sharp SSDI rubric" (`src/run.js:99`); package name `leadstrategus-salesnav-scraper`.
- **Activity schemes named after clients**: `sharp` and `yard` are literal branches (`src/activity.js:334`, `src/activity.js:346`, `src/app.js:437`, `web/lib/icp.js:25-29`).
- **India-centric geography aliases**: South/North/West/East India state lists (`src/jobs.js:13-18`). The alias "South India" includes Kerala while the Sharp project config deliberately excludes it (`projects/sharp/config.json` notes); the Apps Script Sharp config includes Kerala and targets 4 per company against 3 in the project config.
- **India-centric company handling**: stop words `pvt`, `ltd`, `llp` (`src/websearch.js:116`, `src/activity.js:163`); directory blocklist with justdial, indiamart, tofler, zaubacorp, ambitionbox, naukri, sulekha (`src/websearch.js:235`); country-code table of about 20 countries (`src/websearch.js:129`).
- **Global exclusions shaped by Sharp's healthcare and education accounts**: doctors, nurses, teachers, professors, `-ologist`, `-iatrist`, plus "MD's office" / "office of the" patterns (`src/jobs.js:114`). These apply to every project and can only be overridden by listing the word in a title group.
- **Keyword expansion table** for IT, finance, HR, procurement, fleet, maintenance, safety, logistics (`src/jobs.js:67-95`) reflects the Sharp and Reach24 (fleet) ICPs.
- **Fixed thresholds**: 90 days and 500 connections (standard), 365 days (sharp), 14/30/90/180 days (yard), reserve batch of 7, max 25 people per company, max 10 automatic rounds, 6 auto-fill swaps.
- **Project configs** (`projects/*/config.json`):
  - `sharp`: South India minus Kerala, education/healthcare/retail, 3 per company, scheme `sharp`, 85 titles in 3 groups (P3 intentionally includes Software Engineer / Developer).
  - `reach24`: United States, fleet/trucking/logistics, 4 per company, standard scheme, 156 titles in 3 groups.
  - `scikiq`: India, data/compliance leaders first, 4 per company, standard scheme, 105 titles in 5 groups.
  - `yard`: Bengaluru, workspace buyers (founders, HR, facilities), 4 per company, scheme `yard`, 5 items per actor, 114 titles in 3 groups; CTO/CIO/CMO excluded in `rules` (CLI only).
  - `motiveminds`: New York and New Jersey, HR technology / Workday, 4 per company, standard scheme, 152 titles in 6 groups.
- **Deployment**: Render region `singapore`, service name `prospect-automation` (`render.yaml:13-18`).
- **Sample data**: Kosmoderma, IVF Access, GTS Transportation appear in README examples, test fixtures and `data/companies.csv`.

---

## 12. Summary

### Strengths (possible product differentiators)
1. **Zero-credit search path.** Apollo's free people search plus web-search resolution with masked-surname verification yields named prospects with LinkedIn URLs at no Apollo credit cost, with an explicit guard against silently spending credits.
2. **Priority-ordered reserve.** One free search builds a full ordered candidate list per company; paid or slow steps run only on the batch being examined, and refills walk P1 to the end before P2.
3. **Never-invented designations.** Output titles come from LinkedIn-visible text, the source is labelled per row, Apollo's title is kept alongside, and a title outside the ICP rejects the person.
4. **Activity scoring with proof.** Three working schemes, each label with a plain-language reason, dates, connection count and a clickable proof URL; "Unknown" kept distinct from "Low" in two schemes.
5. **Selection by reachability, not only fit.** The final list is the top N active people per company, with automatic refill until the target is met or the reserve is exhausted.
6. **Strict, explainable title logic.** Modifier guard, exclusion list with per-group override, and a downgrade filter on LLM variants; the LLM only widens recall.
7. **Every outcome explained.** Empty companies, dropped people and failed checks all carry a reason.
8. **Privacy-lean output.** No emails or phones collected or stored.
9. **Per-job cost ledger** for Apollo calls, estimated credits, web searches and LLM calls.
10. **Researcher controls**: replace, delete, next round, incremental activity re-check, copy-to-spreadsheet.
11. **Multi-provider search fallback** and graceful degradation on quota exhaustion.
12. **Reasonable unit tests** for the engine (about 360 assertions across jobs, activity, web search, LLM), all with mocked I/O.

### Gaps (against a commercial multi-customer product)
1. **No persistence**: jobs, results and history live in memory; 20-job global cap; lost on restart.
2. **No authentication or tenancy**: browser-minted owner token, open `/presets`, shared vendor keys and quotas.
3. **Single-job queue and single activity check server-wide**; sequential, globally paced calls; one process.
4. **Free-tier hosting and free-tier vendor quotas** as the operating assumption.
5. **No CRM or sales-tool integration, no public API, no MCP, no webhooks, no scheduling**; output is a file or clipboard.
6. **No billing, metering or per-customer limits**; Apify spend untracked.
7. **No audit trail, no feedback loop, no analytics or accuracy measurement**; removal reasons are discarded.
8. **ICP is literal title lists** maintained by hand in JSON inside the Docker image; triplicated and drifting; no self-serve ICP builder.
9. **Company-level ICP is effectively absent** in the default path (industry warning never fires without a paid lookup; no size, HQ or signal filters).
10. **Verification holes**: job changers not rejected at profile stage; manual activity check skips the designation re-check; geography not re-verified; word-inclusion company match; heuristic website discovery.
11. **Activity schemes and thresholds are hard-coded** and named after clients; a new scheme needs a code change.
12. **Platform and legal exposure**: dependence on third-party LinkedIn scraping actors for the core differentiator; legacy logged-in Sales Navigator scraper still in the repo; no consent, retention or deletion handling for personal data; sample prospect data committed.
13. **Observability and error handling are minimal**: console logs only, regex-based fatal detection, swallowed background errors.
14. **No tests for the server, automation state machine or UI; no CI; no live-data benchmark.**
15. **Codebase carries three parallel engines and stale docs** (missing `n8n/`, `.github/`, `.env.example`); client and India-specific assumptions are embedded in shared code.
16. **No contact data or outreach step**, so the product ends at a list; a buyer needs other tools to act on it.
