# Prospect Automation — Apollo.io prospecting app on Render (free tier)

LeadStrategus prospect research automation. **Current pipeline** (this is
what the root `render.yaml` deploys): a small Node web app that reads a
CSV/Excel of company LinkedIn URLs, looks each company up in Apollo.io,
pulls N people per company matching the project's geography and ICP, and
gives back one Excel/CSV of prospects — Name, Designation, LinkedIn URL,
Location. No emails, no phone numbers. No browser, no LinkedIn session, no
n8n, no OpenAI: it fits Render's free tier (≈100 MB RAM).

```
SETUP (per project, typed on the page)   geography of the person · ICP (industries; Priority 1 titles > Priority 2 > Priority 3) · people per company
        ▼
COMPANY LIST (upload)                    CSV / .xlsx with a "Website" column (best, 0 credits) and/or a "LinkedIn URL" column
        ▼
COMPANY MATCH                            by website domain: none needed (People Search filters by employer domain);
                                         by LinkedIn URL: Organization Enrichment, 1 credit
        ▼
APOLLO PEOPLE SEARCH                     Priority 1 titles first, then Priority 2, then Priority 3 (exact titles, any
                                         seniority), filtered by the person's location, until N per company (default 4);
                                         plain keyword ICPs fall back to decision makers → managers → any decision maker
        ▼
DOWNLOAD (Excel or CSV)                  Company, Status, Name, Designation, Location, LinkedIn URL, Activity (blank, for the
                                         researcher), Note; "Company not found" / "No people found" row otherwise
```

## Frontend

The page is a React app in `playwright-scraper/web` (Vite). The Docker
build compiles it and the server serves `web/dist` at `/`; the older
single-file page stays at `/legacy`. Local development:

```
cd playwright-scraper && node src/app.js          # API on :3000
cd playwright-scraper/web && npm install && npm run dev   # UI on :5173, proxies /jobs and /presets
npm run build                                      # -> web/dist, served by the API
```

## Single-click automation (default for every project)

With "Single click" ticked (the default), one Run does the whole job for
every company, for every project:

1. **Designations** - for each priority group the typed designations are
   widened by a free Groq model (`GROQ_API_KEY`; without it the typed list
   is used as is). "Head of IT" becomes "IT Head", "Head - Information
   Technology", "GM IT", ... for that company. The originals always stay
   and the app's own title rules (exclusions, strict ICP) still decide who
   counts, so a wild variant can at most waste one free Apollo call.
2. **Apollo reserve** - People Search (0 credits) fetches *everyone* who
   matches, priority 1 first, then 2, 3, ... The whole list is kept on the
   server for the job (the "reserve"); nothing is looked up yet.
3. **Batch of 7** - the first 7 from the reserve get LinkedIn URLs (web
   search) and the LinkedIn activity check with the project's scheme
   (standard for Reach24/Scikiq, sharp for Sharp, yard for Yard).
4. **Keep the target** (4, or 3 for Sharp) HIGH/MEDIUM people, HIGH first;
   the rest are dropped and remembered so they never come back.
5. **Short company?** The next 7 from the reserve go through step 3 and 4.
   Because the reserve is in priority order this walks priority 1 to its
   end, then priority 2, and so on, automatically (up to 10 batches). A
   company whose reserve runs out says so; **Next round** appears only when
   a company is still short with people left in reserve.

**People who have left are flagged.** When the activity check fetches a
profile, its current position is compared with the company (display name,
the name the people source uses, the website's domain label, and the name's
acronym). A current position at another employer marks the row LEFT COMPANY
with the new employer in the Note; the automation never keeps such a row,
and the new job title is not written as the designation. A profile that
names no employer is left as is. "Employer Check" in the export says what
was found, and "Verified On" carries the date the designation was last seen
on LinkedIn (web-search result or profile).

**Every person row has a verification state** ("Verification" and
"Verification Note" in the export, a tag on the page):

- **Verified** - the LinkedIn profile was read in the last 90 days and shows
  a current position at this company with an in-ICP designation.
- **Likely** - a LinkedIn search result showed the designation and the
  employer, but the profile was not read (or the read is older than 90 days).
- **Unverified** - the designation or employer comes only from the database,
  or there is no LinkedIn URL / full name.
- **Rejected** - the person has left the company or is outside the ICP.

Verified needs the activity check, because that is the step that reads the
profile. The state is derived from the row each time it is shown or
exported.

**Cost per verified person.** The job counts what it spends in units (web
searches by provider, people-source credits, profile/activity actor runs,
AI calls), on the job as a whole and on each person. The page shows the
estimated spend and the spend per verified person: all spend, including on
people who were examined and dropped, divided by the Verified rows. Unit
prices are estimates in `playwright-scraper/src/costs.js`; set `COST_RATES`
(JSON, USD per unit) to your real prices, for example
`{"webSearch":{"serper":0.0003},"enrichCredit":0.02,"actorRun":0.004}`.
Cost is shown on the page only and is never written to the export.

**Web research fills what the people source leaves short.** When a company
has fewer candidates than the run needs, the app searches the web for people
with the searched designations at that company, at most
`RESEARCH_MAX_SEARCHES` queries per company (default 3; 0 turns it off). A
person is kept only when the search result itself shows a personal LinkedIn
profile, a designation that is one of those searched, and the company in the
result's own title line; a location shown outside the chosen geography drops
the person. People the source already listed are not added twice. Such rows
say "found by web research" in the Note, start as Likely, and the "Evidence"
column quotes the result, its URL, the provider and the date. A company the
source fills completely costs no research queries.

**ICP fit: titles are read, not just matched.** Each title is read into a
job function and a seniority level (`playwright-scraper/src/roles.js`), so
"Head - IT", "GM IT", "IT Head" and "General Manager (IT)" are all IT at
Head / Director level; the Indian ladder (GM, DGM, AGM, AVP) is built in.
Each priority group you type becomes a role: the functions its titles cover,
each with its own seniority range. A person then fits a group either
exactly (their title contains a listed designation, fit 100) or by role
(their title is not listed but reads as the same function inside that
function's range, fit 85; one level above, fit 75). Role fits are taken
only on the wider "similar titles" search, never for an excluded title
(assistant, deputy, trainee...), never below the group's lowest level, and
never for a title the reader is unsure about. The reserve stays in priority
order, a role fit for Priority 1 ahead of a listed Priority 2. "ICP Fit"
and "Fit Reason" in the export say how each person was judged, in words.
`ROLE_MATCHING=0` on the server keeps to listed designations only.

**AI model: Claude.** Set `ANTHROPIC_API_KEY` on the server to turn it on
(`playwright-scraper/src/ai.js`, official Anthropic SDK). `AI_MODEL` picks
the model (default `claude-opus-5-5`; `claude-haiku-5-5` costs far less and
is worth trying for these short calls) and `AI_EFFORT` the effort (default
`low`). Every call returns JSON in a fixed schema, and each value is checked
by the app's own rules before use. It does two things:
- reads designations the rules cannot read ("HRBP", "Site Leader") into a
  department and seniority, in batches, each title asked once per server
  run (`src/titleai.js`). Such readings say "(read by AI)" in Fit Reason;
- fills what the rules missed in a customer description.
Without the key both stay rules-only. AI spend is counted from tokens in
the cost per verified person (`aiInputPerMTok` / `aiOutputPerMTok` in
`COST_RATES`, defaults are the claude-opus-5-5 list prices).

**Company size and "not wanted" words filter the run.** Company size
("50-1000", "500+", "-50") skips a company whose headcount is outside the
range, with a "Outside company size" row saying the number and where it
came from. The headcount is the one the people source gives; when it gives
none and a web search key exists, one query reads the size shown on the
company's LinkedIn page. A company whose size cannot be found is kept and
its rows say the filter was not applied. "Not wanted" words (for example
`consultants, agencies`) drop a person whose designation contains the word
(singular or plural), also when LinkedIn later shows such a designation,
and skip a company whose industry or name contains it. Both come from the
description box or the Advanced fields; a project can set `companySize` and
`exclude` too.

**The data supplier is never named to a customer.** The supplier's name
stays in server code and settings. `playwright-scraper/src/brand.js` is the
boundary: every JSON reply has supplier-named keys and modes renamed, the
supplier's error messages are reworded before they reach a row or the
screen, the sheet column is "Listed Designation", and the paid lookup modes
are called `enrich` / `enrich+search`. Server logs and environment
variables (`APOLLO_API_KEY`) still use the real name.

**Describe your customer in your own words.** The "Describe your customer"
box at the top of a new run takes a plain description ("We sell fleet
tracking to logistics companies in South India. Reach the operations and
fleet heads, 3 people per company"). `playwright-scraper/src/brief.js`
reads it into industries, region, the buying departments with the
seniority written next to each, and people per company, then writes the
priority groups of designations (decision-makers first, managers second).
The screen shows back what was understood, marks every part it assumed,
and asks about what is missing (which department buys, where, how
senior); an answer is added to the description and it is read again.
"Use this for the run" fills the region and designation fields of a
custom run; nothing is searched before that. Reading is by rules, so it
works without an AI key; with `GROQ_API_KEY` set the model fills only
what the rules left empty, and a region or designation it offers is used
only if the app's own readers understand it. Company size and "not
wanted" words are shown but do not filter anything yet.

**People are picked to cover the buying group.** Each person has a buying
role: their job function and tier ("IT decision-maker" for Head / Director
and above, "IT manager", "IT staff"), shown in the "Buying Role" column.
The picker (`playwright-scraper/src/picker.js`) takes the best person of
each role first, then the second best of each, so four slots at a company
with IT and Finance people give an IT decision-maker and a Finance
decision-maker before a second IT head. "Best" is a score: ICP fit, less
10 for each priority step, plus 10 if Verified or 5 if Likely, plus 6 for
HIGH or 3 for MEDIUM activity. It decides three things: which candidates
are examined first, which people a plain run keeps (it looks at up to
three times the number asked for, at 0 credits, and keeps the best
spread), and which HIGH/MEDIUM people the automation keeps. A company with
one role only is simply best score first. The points are rules, not
measured weights. `PICKER=priority` on the server goes back to
priority-list order.

**Designations are never invented.** The Designation column carries what
LinkedIn shows: the web-search result title when the profile is found,
replaced by the profile's current position once the activity check has
fetched it. Apollo's title is only the search key and sits in its own
"Listed Designation" column; "Designation Source" says which it was. The
LinkedIn-seen title is re-checked against the designations searched (typed
plus AI variants, same exclusions): someone whose LinkedIn says "Sales
Executive" while Apollo said "CEO" is dropped, not written out (flagged
NOT ICP on the page). A web-search result must also show the employer, so a
namesake at another company, or someone who has moved, is not matched. The
Groq variants only widen the Apollo search; they are never written as a
person's designation, and assistant/deputy/junior forms are discarded.

`auto`, `candidatePool` (7) and `autoRounds` in a project's config.json set
this; "People checked per round" on the page overrides the 7. The
Replace/Delete controls draw from the same reserve (Replace = next person
in reserve, 0 credits), and the manual activity check still works on the
result.

## Accounts, database and workers

The server runs in one of two ways.

| | Without `DATABASE_URL` | With `DATABASE_URL` (Postgres) |
|---|---|---|
| Sign-in | none (a browser token keeps people apart) | email + password, workspaces, roles, invitations |
| Searches | in memory, lost on restart | stored; survive restarts and deploys |
| Running | one search at a time, inside the web process | a queue; any number of web copies and workers |
| Limits | none | plan limits per workspace, usage counted per verified person |

Start it locally with a database:

```bash
cd playwright-scraper
export DATABASE_URL=postgres://user:password@localhost:5432/prospect
npm run app        # web server; creates the tables at first start; also runs searches
npm run worker     # optional: separate worker(s); then set WORKER_EMBEDDED=0 for the web server
```

What is built (all in `playwright-scraper/src`):

- **Database** (`db/`, `stores/`): tables for workspaces, users, sessions, invitations, searches, people, evidence, usage, lookup cache, audit log. Each search keeps its full state, so nothing is lost on restart. API keys are never stored with a search.
- **Accounts** (`auth.js`): passwords hashed with scrypt; the session is a cookie that scripts cannot read; only a hash of it is stored. Sign-in attempts are limited per address and per IP. Every search belongs to a workspace and every query filters by it. Roles: owner, admin, member. Invitations are one-time links (the server does not send email yet; the inviter copies the link).
- **Queue and workers** (`worker.js`, `stores/pg.js`): a search waits in the queue, one worker holds it, reports every few seconds and saves a checkpoint. If the worker dies, another continues after the last finished company. The queue is fair: the workspace with the fewest running searches goes first, and a plan sets how many may run at once.
- **Provider gateway** (`gateway.js`): every outside call has a time limit, a cap on calls in flight, a calls-per-second limit and a breaker that pauses a failing service. Web-search and activity answers are cached and shared (`lookup_cache`).
- **Usage and plans** (`plans.js`, `records.js`, `billing.js`): one usage row per verified person with a unique key, so a retry cannot count twice. A search is refused when the month's allowance is used up, and a running one stops when it reaches it. Limits in `plans.js` are placeholders. Payment uses hosted checkout and signed webhooks; the plan changes only from a verified webhook.
- **Safety** (`ops.js`): audit log (sign-in, search started, export, team changes), erasure of a person on request with a do-not-store list, deletion of old searches after `RETENTION_DAYS` (180), deleting a workspace, `/readyz`, JSON logs (`LOG_FORMAT=json`), errors posted to `ERROR_WEBHOOK_URL`.

Settings (environment variables):

| Name | Meaning |
|---|---|
| `DATABASE_URL` | Postgres connection string; turns on accounts and storage |
| `WORKER_EMBEDDED` | `0` when separate workers run (default: the web process also runs searches) |
| `WORKER_CONCURRENCY` | searches one worker runs at once (default 2) |
| `PLAN_LIMITS` | JSON that overrides plan limits, e.g. `{"starter":{"verifiedPerMonth":500}}` |
| `GATEWAY_LIMITS` | JSON that overrides per-service limits, e.g. `{"search":{"perSecond":10}}` |
| `ADMIN_TOKEN` | long random value for `/admin/erase` and `/admin/stats` (header `X-Admin-Token`) |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_STARTER`, `STRIPE_PRICE_GROWTH` (+ `_YEARLY`) | payments; webhook address is `/billing/webhook` |
| `PUBLIC_URL` | the site's address, used in invitation and payment links |
| `RETENTION_DAYS`, `SESSION_DAYS`, `SIGNUPS_PER_HOUR`, `REQUESTS_PER_MINUTE` | retention and rate limits |
| `EMAIL_API_KEY`, `EMAIL_FROM`, `EMAIL_API_URL` | email service for password reset and invitations |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | turns on "Continue with Google" |
| `ERROR_WEBHOOK_URL`, `LOG_FORMAT` | error alerts and log format |

Remove a person who asks for it:

```bash
curl -X POST https://YOUR-SITE/admin/erase -H "X-Admin-Token: $ADMIN_TOKEN" -H "Content-Type: application/json" -d '{"profileUrl":"https://www.linkedin.com/in/the-person","reason":"asked by email"}'
```

Tests and load test:

```bash
TEST_DATABASE_URL=postgres://user:password@localhost:5432/prospect_test npm test   # the database test wipes that database; use a normal user, not a superuser
PEOPLE_SOURCE=fake SIGNUPS_PER_HOUR=100000 REQUESTS_PER_MINUTE=10000000 WORKER_EMBEDDED=0 npm run app   # a test server with made-up data
node scripts/loadtest.js --url http://127.0.0.1:3000 --users 1000 --companies 5 --ramp 20
```

More safety and account features:

- **Row-level security**: the database itself hides other workspaces' rows (searches, people, evidence, usage, activity log) while a signed-in request is answered, even if a query forgets its filter. Use a normal database user: a superuser is not bound by it, and the server warns at start if it runs as one.
- **Forgotten password**: "Forgot password?" on the sign-in screen sends a one-time link that works for 1 hour. After a reset every device is signed out.
- **Email** (`mailer.js`): reset links and invitations are sent through an HTTP email service. Set `EMAIL_API_KEY` and `EMAIL_FROM` (and `EMAIL_API_URL` if the service is not Resend). Without them no mail is sent: invitations still show a link to copy, and password reset does not work.
- **Shared call limit**: with a database, the calls-per-second limit of each outside service is a total across all workers, not per worker.

Plans and what they include (`plans.js`, enforced on the server; the web app shows an "Upgrade" mark instead of the feature):

| Feature | Free | Starter | Growth | Scale |
|---|---|---|---|---|
| LinkedIn activity check | no | yes | yes | yes |
| Excel and CSV download (copy always works) | no | yes | yes | yes |
| Company size and "not wanted" filters | no | no | yes | yes |
| Saved customer profiles | no | no | yes | yes |
| AI reading of unusual designations | no | no | yes | yes |
| Client projects | no | no | no | yes |
| API keys and webhook | no | no | no | yes |

When a search asks for something its plan does not include, that part is left out and the search says so. Change what a plan includes with `PLAN_LIMITS`, e.g. `{"free":{"features":{"export":true}}}`. Without a database every feature is on.

- **Saved customer profiles** (`profiles.js`): "Save this customer for next time" on the first step keeps the description and its settings for the whole workspace; pick it again above the description box.
- **Continue with Google** (`google.js`): set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and register `<your site>/auth/google/callback` as the redirect address at Google. A Google address that already has an account signs in to it; a new one gets its own workspace or joins from an invitation. Not tested against Google itself yet.

- **Operator screen** (`admin.js`, open `<your site>/?admin`): for the people who run the service. Enter `ADMIN_TOKEN` to see totals (workspaces, accounts, searches, queue, failures), search workspaces, set a workspace's plan by hand, and remove a person on request.
- **Client projects** (Scale plan): folders for searches. Choose one on the last step of a new search, filter the Searches list by it, or move a finished search.
- **API access** (Scale plan, `integrations.js`): owners and admins create API keys in the account panel. Other software sends `Authorization: Bearer <key>` and can use the same search routes as the web app (`GET|POST /jobs`, `/jobs/:id`, `/jobs/:id/rows`, `/jobs/:id/download`). A key cannot manage the team or the plan. A webhook address gets a signed `search.finished` message (`X-PF-Signature: t=<time>,v1=<HMAC-SHA256 of "<time>.<body>" with the workspace secret>`). The address must be public https.
- **Search finished email**: sent to the person who started a search that ran longer than a minute, when email is set up.

- **Only new people** (`exclusions.js`): a search skips people the workspace already got in earlier searches (on by default; the last step of a new search has the switch, or send `fresh=0`). Limit: the skipped person is not replaced by the next-best candidate in the same pass, so a company can come back with fewer people or "Nothing new".
- **Do-not-contact list**: per workspace, in the account panel. LinkedIn profile addresses and company websites, one per line. No search returns them.
- **Removal requests**: the public page `<your site>/#remove` lets anyone ask for their data to be removed (5 requests an hour per network). Requests wait on the operator screen, where you remove the person everywhere or dismiss the request.

Not built yet: backups (turn on the database host's automatic backups).

## Several people using the site at once

Jobs run **one at a time** in the order they arrive. A second upload is not
rejected: it is queued and the page shows "Queued — N ahead of you" until
its turn (at most 10 waiting). Each browser mints its own owner token (kept
in local storage and sent as the `X-Owner` header, or `?owner=` on download
links), and the server only lists, stops, downloads or activity-checks jobs
started by that owner. Another user's jobs are invisible and answer 403.
This is separation, not a login: clearing site data makes a new owner, and
Apollo credits, search quotas and Apify tokens are still one shared pool.

## Deploy on Render (free, no card)

1. Render dashboard → **New +** → **Blueprint** → connect this repo →
   **Apply**. The root `render.yaml` builds the root `Dockerfile` (Node
   only) as a free web service named `prospect-automation`.
2. Open the service → **Environment** → add `APOLLO_API_KEY` (Apollo →
   Settings → Integrations → API). Save; Render redeploys.
3. Open `https://prospect-automation-<hash>.onrender.com/`.
   Pick a preset or type the project's geography and ICP, set people per
   company, drop the companies file, **Run**, then **Download Excel**.

Free-tier behaviour you should know:

- The service **sleeps after 15 idle minutes**; the first request wakes it
  in ~30 s. While a job runs the app pings itself, so a long batch is not
  cut off even if you close the tab — but come back and download before it
  goes idle again, results are held in memory only.
- A redeploy or restart clears finished jobs. Download after each run.
- There is no login; anyone with the URL can run jobs. Keep it internal
  (or put it behind a paid Render plan's access controls later).
- Apollo's own plan decides the rate/volume. The people search itself
  (`mixed_people/api_search`) spends no credits, but on most plans it only
  previews people: first name, masked surname, no LinkedIn URL. The
  **Fill in full name + LinkedIn URL** option on the page (on by default)
  enriches just the people kept, via Bulk People Enrichment with emails and
  phones switched off, which costs up to "people per company" credits per
  company. Turn it off for a credit-free preview run. The app paces itself
  at ~1 call/s and retries on 429.
- The Apollo key needs these scopes: **People API Search**
  (`mixed_people/api_search`); **Organization Enrichment**
  (`organizations/enrich`) and **Organization Search**
  (`mixed_companies/search`) only for rows with a LinkedIn URL but no
  website; **Bulk People Enrichment** (`people/bulk_match`) only for the
  Apollo-enrichment option. Or set it as a master key; the app never
  calls anything else and never writes emails or phone numbers.
- **Getting the LinkedIn URL and full name for free.** Apollo's free
  People API Search returns only a preview per person: first name, masked
  surname ("Na***n"), title. The page offers three ways to complete it:
  - **Apollo enrichment** (default): exact, 1 credit per person kept.
  - **Apollo first, then free web search**: exact where Apollo has the URL;
    only the people Apollo leaves blank go to the web search.
  - **Free web search**: one query per person
    such as `"Priya" "IT Head" "Kosmoderma" site:linkedin.com/in` through
    an official search API. The result title gives the full name and the
    snippet the location; the app accepts a result only if the first name
    matches, the surname fits Apollo's mask, and the company or title
    appears. Costs 0 Apollo credits. Needs one of these on Render's
    Environment tab (tried in this order; a provider out of quota is
    skipped for the rest of the job):
    - `SERPER_API_KEY` — serper.dev, Google results through an API key;
      2,500 free searches on signup, no card. Recommended first choice.
    - `TAVILY_API_KEY` — tavily.com, 1,000 searches/month free, no card.
      Fewer LinkedIn hits than Google-based providers.
    - `BRAVE_SEARCH_API_KEY` — Brave Search API, free plan 2,000
      queries/month at 1/second. Sign up at brave.com/search/api, choose
      the Free plan, create a key. (Brave may ask for a card; the free plan
      is not charged.)
    - `GOOGLE_CSE_API_KEY` + `GOOGLE_CSE_CX` — Google Programmable Search,
      free 100 queries/day. Create a search engine at
      programmablesearchengine.google.com with "Search the entire web"
      on; its ID is the CX. Then in Google Cloud console enable the
      "Custom Search API" and create an API key.
    Set both and the app falls over to Google when Brave's month runs out.
    People it cannot match confidently keep the masked name and get the
    note "LinkedIn URL not found by web search".
  - **Neither**: preview only, 0 credits, no URL.
- Credits per company, per Apollo's current pricing: 0 for the company
  when the row has a website domain (1 when only a LinkedIn URL is given),
  0 for the people searches, 0 with web-search resolution, or up to
  "people per company" with Apollo enrichment.
- **LinkedIn activity (Activity tab).** For projects with
  `"activityCheck": true` in their `config.json` (Reach24; not Sharp), a
  finished job gets a **LinkedIn activity** tab. "Check activity" runs,
  through your Apify account, the profile-details actor for everyone
  (connection and follower counts are always filled), then the activity
  actors one after another, stopping at the first that decides the label:
  posts, then comments, then reactions. Labels:
  - **HIGH** — an original post within the last 90 days; proof = post URL
    and date.
  - **MEDIUM** — a repost, comment or reaction within the last 90 days
    (proof = its link), whatever the connection count; or 500+ connections
    with nothing in the last 90 days.
  - **LOW** — nothing in the last 90 days and fewer than 500 connections
    (or the count could not be fetched). Older activity is still reported
    in the note and the "Last Activity" column but does not raise the label.
  Every label carries an "Activity Note" that spells the rule out, e.g.
  "MEDIUM because of a comment on 2026-09-20, within 90 days of 2026-10-05,
  but no original post in that time; 1839 connections (500+)". A
  regular post whose author is clearly another person (slug and name both
  differ from the profile's) is not counted; a repost always is. Post links
  are stored without their utm/rcm tracking query. The profile actor is
  retried once, and the note says why when the count is still unknown.
  **Yard scheme** (`"activityScheme": "yard"`, used by the Yard project):
  activity is scored as outreach probability, not ICP fit, and connections
  never count. All four actors run with the newest 5 items each
  (`activityMaxItems`). High = a post, or 2+ posts/reposts/comments, or any
  of those within 14 days, all inside the last 30 days; Medium = one such
  activity 15-30 days ago, the last one 31-90 days ago, or reactions only in
  90 days; Low = last activity 91-180 days ago; Unknown = nothing in 6
  months or data not accessible (never assumed Low).
  Every label has a proof: the activity link where there is one, otherwise
  the person's LinkedIn recent-activity page, with a note giving the
  connection count and the date checked. The Excel gains Activity,
  Activity Proof, Activity Note, Last Activity, Connections and Followers.
  Needs one Apify token per process on Render: `APIFY_POSTS_TOKEN`,
  `APIFY_COMMENTS_TOKEN`, `APIFY_REACTIONS_TOKEN`, `APIFY_PROFILE_TOKEN`
  (console.apify.com → Settings → API & Integrations → create a token for
  each, named after its process; a token is only ever sent to its own
  actor). `APIFY_TOKEN` fills in for any that is not set. Actor ids default to apimaestro's LinkedIn actors
  (`apimaestro~linkedin-profile-posts`, `~linkedin-profile-comments`,
  `~linkedin-profile-reactions`, `~linkedin-profile-detail`) and can be
  overridden with `APIFY_POSTS_ACTOR`, `APIFY_COMMENTS_ACTOR`,
  `APIFY_REACTIONS_ACTOR`, `APIFY_PROFILE_ACTOR`. Apify bills these runs
  against its own plan (the free plan includes monthly credit); the app
  runs two people at a time, stops at the first actor that decides the
  label, and asks each actor for at most 2 items per person
  (`APIFY_MAX_ITEMS`, default 2), the newest two being enough to judge
  the 90-day window.
- **Designation widening** (optional): `GROQ_API_KEY` from console.groq.com
  (free tier) and `GROQ_MODEL` (default `openai/gpt-oss-20b`). One call per
  priority group per company, cached for the process; a failed call just
  means the typed designations are searched as is. Only job titles and the
  company name go to Groq, never people.

Per-project presets: `projects/<name>/config.json` (see `projects/sharp`
, `projects/reach24`, `projects/scikiq` and `projects/yard`, whose `titlePriorities` hold each client's
Priority 1/2/3 designation lists) show up in the page's Preset dropdown; **Save as preset** on the page keeps
a geography/ICP combo in that browser without a git push.

Full details (input columns, output columns, local CLI, GitHub Actions
alternative): `playwright-scraper/README.md`. A Google Sheets / Apps Script
variant per project lives in `apps-script/`.

## Why Render's web app rather than n8n or others

| Option | Free? | Verdict |
|---|---|---|
| **This Node app on Render** | yes | ~100 MB RAM, one Docker build, upload → run → download Excel. Chosen. |
| n8n on Render free | yes, barely | n8n + its task runner exceeds 512 MB under load (hit `heap out of memory` here), needs Postgres + encryption key + keep-alive pinger, and the per-company loop is slower to build/maintain than 200 lines of Node. Kept in `n8n/` for reference. |
| GitHub Actions (`.github/workflows/apollo.yml`) | yes | Good for scheduled runs of a project folder; input/output live in the repo, so not point-and-click for researchers. |
| Google Apps Script (`apps-script/`) | yes | Fully inside a Google Sheet, 6-minute run chunks; nice when the team lives in Sheets. |
| Make / Zapier | limited | Free tiers cap operations per month far below "8 people × N companies". |

---

# Legacy: n8n on Render + PhantomBuster + OpenAI

The sections below describe the earlier pipeline (`n8n/`, `n8n/render.yaml`).
It still works but is no longer the recommended path.

## What's here

- `n8n/render.yaml` — Blueprint for deploying n8n + a free Postgres database on Render (free tier, no credit card). Postgres gives n8n persistent storage so workflows/credentials survive Render's free-tier restarts.
- `n8n/01-kickoff.json` — launches PhantomBuster's Sales Navigator Account Employees Export agent **once per schedule tick**, pointing it directly at the Companies Google Sheet as its input list (this phantom processes a whole spreadsheet of company URLs in one run — it isn't launched per-company).
- `n8n/02-ingest-webhook.json` — receives PhantomBuster's completion webhook, pulls the agent's *full accumulated* candidate list (not just this run's new finds — see "Orphaned companies" below), filters it to companies still not marked `Done`, scores each with OpenAI against the Sharp SSDI Tier 1/2/3 rubric, keeps only the **top 4 highest-scoring candidates per company**, writes results to the Prospects sheet, and marks each company `Done`.
- `playwright-scraper/` — a separate, standalone alternative to the n8n+PhantomBuster pipeline above: a Node.js/Playwright script that drives your own Sales Navigator session directly (no PhantomBuster), applying a title/seniority filter per company and writing matches to the sheet itself. See `playwright-scraper/README.md` for setup and important risk notes before using it.

## Cost note: this is no longer a fully free pipeline

Render, PhantomBuster (your existing plan) and Google Sheets stay as before,
but the qualification-scoring step now uses OpenAI's paid API, not a free
tier — OpenAI removed free trial credits for new accounts. **A ChatGPT
Plus/Pro subscription does not include API access or credits** — they're
billed completely separately; you need a funded account at
platform.openai.com with a payment method on file. At `gpt-4o-mini` pricing
($0.15/$0.60 per 1M input/output tokens) this is roughly **$0.0001-0.0002
per candidate scored** — trivial in absolute terms, but a real ongoing cost,
unlike Groq's free tier this replaces.

## Deploy

1. Copy `n8n/render.yaml` over the root `render.yaml` (or keep both in separate branches), then **Render** → New → Blueprint → connect this repo → Deploy Blueprint. This provisions the n8n web service and its Postgres database together.
2. In the Render dashboard, set the `sync: false` env vars manually (never commit these to this repo):
   - `N8N_BASIC_AUTH_USER` / `N8N_BASIC_AUTH_PASSWORD`
   - `N8N_ENCRYPTION_KEY` — **required**, generate once with `openssl rand -hex 32` and set it before n8n's first successful boot. Render's free web service has no persistent disk, so n8n's own auto-generated key gets thrown away on every restart while the Postgres database (which *is* persistent) keeps data encrypted with whatever key was active when it was written. Without a fixed key, every restart mismatches the two and n8n crash-loops with `Deployment key 'signing.hmac' cannot be read with this instance encryption key`. Set this once, never change it afterward — changing it later makes all previously stored credentials/workflow secrets unreadable.
3. Set up a free keep-alive ping (cron-job.org or UptimeRobot) hitting your `*.onrender.com` URL every ~10 minutes, since Render's free tier sleeps after 15 minutes idle otherwise.
4. **In PhantomBuster itself first** — open your agent's own setup page and fill in (then Save):
   - **Spreadsheet URL of LinkedIn companies URLs** — your Companies sheet's shareable link (Share → Anyone with the link → Viewer, in Google Sheets — PhantomBuster reads it unauthenticated, separate from n8n's OAuth access to the same sheet).
   - **Name of column containing companies URLs** — `LinkedIn URL`.
   - Any keyword/title filter you want applied.
   PhantomBuster's launch API call doesn't take these as per-launch arguments for this agent — it just triggers the agent to run with whatever's saved here. `01-kickoff.json`'s Launch node sends nothing but `{"id": "<your agent id>"}`.
5. In n8n: import both `n8n/01-kickoff.json` and `n8n/02-ingest-webhook.json`, replace `YOUR_GOOGLE_SHEET_ID` (in `02-ingest-webhook.json`'s Google Sheets nodes) with your spreadsheet's ID, activate both workflows.
6. Set up n8n **Credentials** (not env vars) for the two API calls — this instance blocks `$env.X` expressions in nodes, so secrets go through n8n's own Credentials store instead:
   - Google Sheets nodes: create a "Google Sheets OAuth2 API" credential, select it on every Google Sheets node.
   - `01-kickoff.json`'s "Launch Sales Nav Employees Phantom" node: create a **"Header Auth"** credential — Name: `X-Phantombuster-Key`, Value: your PhantomBuster API key — select it on that node's Authentication dropdown.
   - `02-ingest-webhook.json`'s "OpenAI - Qualify Candidate" node: create another **"Header Auth"** credential — Name: `Authorization`, Value: `Bearer YOUR_OPENAI_KEY` (include the literal word "Bearer" and a space) — select it on that node. The key comes from platform.openai.com, not from a ChatGPT subscription.
7. Copy the Production URL from `02-ingest-webhook.json`'s Webhook node into PhantomBuster's agent → Advanced Notification Settings.

## Memory: the real limit of Render's free tier

Render's free web service gives 512 MB RAM. n8n's own Node process plus its
separate task-runner subprocess (needed to execute the Code nodes both
workflows use) can exceed that under load, crashing with `JavaScript heap
out of memory`. `NODE_OPTIONS=--max-old-space-size=400` in `render.yaml`
caps V8's heap so it garbage-collects more aggressively instead of trying to
grow past what's available — this helps, but doesn't add memory Render
doesn't give you. If it still OOMs under real workflow load (not just idle),
512 MB is a hard ceiling free-tier Render can't lift; at that point the
options are Render's paid tier (starts ~$7/mo, more RAM) or moving to a host
with more free RAM (e.g. Oracle Cloud's Always Free ARM VM, which requires
card verification but is never charged on the free shape).

## Why OpenAI instead of Groq

This started on Groq's free tier, but hit a hard wall: `llama-3.3-70b-versatile`
was deprecated (Aug 2026), and its replacement `openai/gpt-oss-120b` only
gets 8,000 tokens/minute on the free tier — too tight for reliable
production use at this prompt's size, and every stable alternative on
Groq's free tier (`gpt-oss-20b`, `qwen/qwen3.6-27b`) shares the same 8,000
TPM ceiling. `gemma2-9b-it` was considered as a higher-TPM option but has
since been decommissioned. Moving to OpenAI's paid API removes the rate-limit
chase entirely — new accounts start around 500 RPM / 200,000 TPM for
`gpt-4o-mini`, far more headroom than Groq's free tier ever offered, at the
cost of no longer being free (see the cost note above).

## Input / Output — mapped from the original spec

| Spec field | Where it lives |
|---|---|
| Input: Company name / LinkedIn URL | `Companies` sheet: `Company Name`, `LinkedIn URL` |
| Input: Client-specific prospecting rules | Phantom's `search` argument + the Tier 1/2/3 rubric in the OpenAI prompt (currently hardcoded to Sharp SSDI) |
| Output: Decision makers / Designation | `Prospects` sheet: `Name`, `Designation` |
| Output: LinkedIn profile URL | `Prospects` sheet: `LinkedInURL` |
| Output: Seniority | `Prospects` sheet: `Seniority` |
| Output: Relevance score | `Prospects` sheet: `Score` |
| Output: Reason for selection | `Prospects` sheet: `Reason` |
| Output: LinkedIn activity indicators | `Prospects` sheet: `Activity` — always writes `Unknown`. Not in scope: spec §10 lists "LinkedIn activity detection / Recent posts analysis" under **Future Enhancements**, not Phase 1-4. Intentionally deferred, not a bug to fix now. |

Human review loop (spec §9) maps to the `Status` column (`Auto-Approved` /
`Needs Review`, threshold score ≥ 70).

## Known gaps to close before this is fully load-bearing

- Multi-client support isn't built yet — rules are hardcoded to Sharp SSDI.
- **Per-company completion tracking**: `02-ingest-webhook.json`'s "Mark Company Done" node matches by `Company Name` and fires once per top-4 candidate written for that company, setting `Status = Done`. Filter the Companies sheet on `Status` to see which companies actually got prospects written.
- **Orphaned companies (the "Success / Input already processed" problem) are fixed.** PhantomBuster's Watcher Mode dedups at the *scrape* level — it won't rescrape a company already seen — but that's independent of whether our pipeline successfully processed it downstream. If a run's webhook/scoring chain failed for a company after PhantomBuster had already scraped it, that company would never be offered again through the per-run webhook, staying stuck forever. Fixed by always reprocessing against the full accumulated dataset: on every webhook fire, "Fetch Agent Info" → "Fetch Full Accumulated Result" pulls *every* lead this agent has ever scraped (via its S3 result file, not just this run's delta), "Read All Companies" reads the Companies sheet, and "Filter To Pending Companies" cross-references the two — processing every company still not `Done`, regardless of which run originally scraped it.
  - The output filename is read from the agent's own configuration (`argument.csvName` in "Fetch Agent Info"'s response) rather than assumed — a real run confirmed this agent's output file had been renamed to `result5` (Behavior → "Name your results file" in PhantomBuster), and a hardcoded `result.json` was silently pulling a stale, pre-rename file.
  - The file *format* is also handled automatically now, not just the name: "Fetch Result (Try JSON)" tries `{csvName}.json` first; if that errors (`onError: continueErrorOutput`, e.g. a 403/404 because this agent's Results File is actually CSV), it falls through to "Fetch Result (CSV Fallback)", which fetches `{csvName}.csv` as raw text and parses it in "Parse CSV Result". Both paths converge on "Candidates Ready", which always exposes the same `{candidates: [...]}` shape regardless of which format the agent actually used — "Filter To Pending Companies" reads from `$('Candidates Ready')` rather than hardcoding one format. Whichever Results File setting this (or any future) agent uses, no manual URL/extension guessing is needed.
  - Enable **Watcher Mode** on the PhantomBuster agent (Behavior step) so a phantom run interrupted partway through a multi-company scrape resumes with unscraped companies next launch instead of restarting from zero — this is scrape-level resumability, complementary to the pipeline-level fix above.
  - **Field-name normalization**: PhantomBuster's own JSON export uses camelCase keys (`companyName`, `fullName`, `profileUrl`, `titleDescription`, `location`...), but the CSV/console export uses Title Case column names with spaces (`Company Name`, `Full Name`, `Profile Url`, `Title Description`, `Location`...) — confirmed against a real console export. "Filter To Pending Companies" now normalizes every candidate through both naming styles before filtering/scoring, so it works regardless of which export shape the agent actually produced. It also drops error-shaped entries PhantomBuster writes for bad input rows (e.g. `{"error": "Not a Company URL", "query": "..."}` — this happens when a Companies sheet row has a personal profile or Sales Navigator lead URL instead of a company page URL) instead of letting them flow downstream as fake candidates.
- **If PhantomBuster's webhook keeps "disconnecting"**: check whether you're pointing it at n8n's **Test** URL instead of the **Production** URL. The Test URL only listens while the editor is actively open with "Listen for test event" running — it drops the moment you navigate away, which looks exactly like random disconnects on a scrape that takes several minutes. Make sure `02-ingest-webhook.json` is **Active**, and copy the webhook node's **Production URL** (not Test URL) into PhantomBuster's Advanced Notification Settings.

## Deliberately out of scope for this phase

- **Company context (size, industry, tech maturity)** — spec §7 lists it as a scoring factor to consider, but companies enter this pipeline pre-vetted by the researcher (spec §2 step 1), so this phase's qualification work is about title relevance among already-selected companies, not re-scoring the companies themselves. The Account Employees Export phantom's output has no company-size/industry fields anyway, and adding a separate LinkedIn Company Scraper phantom to fetch them isn't worth the added scraping volume/risk for a secondary factor.
- **Activity indicators (posts, engagement)** — spec §10 explicitly places "LinkedIn activity detection / Recent posts analysis" under Future Enhancements, not the Phase 1-4 build. `Activity` always writes `Unknown` by design, not as a bug.

## Security

Never commit API keys, LinkedIn session cookies, or database passwords to
this repo. Everything sensitive goes through Render's environment variable
UI (`sync: false` fields in `render.yaml`) or n8n's own Credentials store,
never into a tracked file.

### Customer screen

The web page now opens on the customer screen (`web/src/pages/Product.jsx`, styles in `web/src/product.css`):
a three-step search (describe your customer, add companies, review), live progress, and results
with search, filters, sorting and a "why this person" panel that shows the fit, what was confirmed
and the evidence. The older screens are still there under "Team view" at the bottom of the page.

### Landing and pricing pages

A new visitor sees the landing page first (`web/src/pages/Landing.jsx`, styles in `web/src/landing.css`);
"Pricing" opens the pricing page (`#pricing`). "Start free" opens the product, and the browser remembers
that choice. Plans, prices, the comparison table and the questions are all in `web/src/lib/plans.js`.
**The prices and plan limits there are placeholders** - set the real ones before launch. Nothing charges
money yet, and there is no login.
