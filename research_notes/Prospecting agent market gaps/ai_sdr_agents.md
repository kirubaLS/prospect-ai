# AI SDR / Agentic Prospecting Product Category (state as of Dec 2026)

> **Method note for the report writer.** Page fetching was blocked in this session (techcrunch.com, exa.ai, docs.parallel.ai all failed DNS resolution: they are outside the session's allowed network domains). Every finding below therefore comes from web-search result summaries, not from reading the full page. URLs are the pages the search engine returned for that claim; where the search summary did not make clear which of several returned pages carried a figure, that is flagged as "page attribution unconfirmed". Vendor claims are labelled "(vendor claim)". Many third-party pages in this category are competitor-written SEO content (11x, Artisan, Instantly, Salesforge, Landbase, ZoomInfo all publish "X pricing/review" pages about rivals) and should be treated as low-reliability for exact numbers.

## 1. Player-by-player: what it does, pricing, funding/ARR, target customer, differentiator

### Takeaway
The category has split into four layers: (a) autonomous "AI SDR" senders (11x, Artisan, AiSDR, Regie) priced roughly $250 to $5,000+/month; (b) signal/orchestration platforms (Clay, Unify, Common Room) that became the largest revenue winners; (c) incumbents bundling a prospecting agent priced per outcome (HubSpot at $1 per recommended lead, Salesforce at $2/conversation or about $0.10/action); and (d) API-first agentic search (Exa Websets, Parallel FindAll) priced in cents per verified match. Money and M&A have flowed to (b) and to inbound/CRM-attached agents (Clay ~$5B to $7.1B; Qualified to Salesforce; Common Room to Zoom), not to pure autonomous outbound senders.

### Cited Findings

**11x (Alice, Julian)**
- Autonomous outbound AI SDR ("digital worker"); raised a $24M Series A led by Benchmark (Sept 2024) and a ~$50M Series B led by a16z (Sept 2024) — [TechCrunch Series A](https://techcrunch.com/2024/09/16/ai-digital-employee-startup-11xai-raises-24m-led-by-benchmark/?rand=23331); [TechCrunch Series B](https://techcrunch.com/2024/09/30/11x-ai-a-developer-of-ai-sales-reps-has-raised-50m-series-b-led-by-a16z-sources-say); total "more than $70m" — [tech.eu](https://tech.eu/2025/05/06/founder-of-a16z-backed-11x-steps-down-as-ceo/)
- Founder-CEO Hasan Sukkar stepped down May 2025 to non-executive chairman; CTO Prabhav Jain (ex-Brex, joined 2024) became CEO — [TechCrunch](https://techcrunch.com/2025/05/05/11x-ceo-hasan-sukkar-steps-down/); [Bloomberg](https://www.bloomberg.com/news/articles/2025-05-05/ceo-of-andreessen-horowitz-backed-ai-startup-11x-steps-down)
- Pricing is sales-led and annual: third-party roundups put Alice "from $3,750/mo billed annually" or a realistic entry of "~$5,000/mo"; custom above that (third-party figures; page attribution unconfirmed) — [Prospeo pricing comparison](https://prospeo.io/s/ai-sdr-pricing-comparison); [Landbase 11x pricing](https://www.landbase.com/blog/11x-ai-pricing)
- Post-scandal direction: positioning as a platform rather than a single agent; IBM partnership to put Alice and Julian into watsonx Orchestrate; acquired Opkit for Alice 2.0/voice (secondary source) — [YesPress profile](https://yespress.io/11x)

**Artisan (Ava)**
- Email-first autonomous AI BDR; $25M Series A (April 2025) led by Glade Brook; at that time 250 customers and $5M ARR (company-reported via TechCrunch) — [TechCrunch](https://techcrunch.com/2025/04/09/artisan-the-stop-hiring-humans-ai-agent-startup-raises-25m-and-is-still-hiring-humans)
- YC page claims "$6M+ ARR" and customers including Remote, Quora, SumUp; a YC job listing/tracker cites ~$9M+ ARR by April 2026 (vendor claim, unaudited) — [YC company page](https://www.ycombinator.com/companies/artisan); [YC job listing](https://www.ycombinator.com/companies/artisan/jobs/TVVzMp4-growth)
- Pricing conflicts between sources: "from $250/mo billed annually on credits" vs "does not publish pricing, demo required" — [Prospeo](https://prospeo.io/s/ai-sdr-pricing-comparison); [11x guide (competitor)](https://www.11x.ai/guides/artisan-pricing)

**AiSDR**
- Most transparent pricing among autonomous AI SDRs: published tiers around $250, $900 and $2,500/month; one roundup lists "$1.50 per person prospected" (page attribution unconfirmed) — [11x guide on AiSDR pricing (competitor)](https://www.11x.ai/guides/aisdr-pricing); [Prospeo](https://prospeo.io/s/ai-sdr-pricing)

**Regie.ai (RegieOne)**
- AI-native sales engagement platform with a 220M+ contact database, enrichment and first-party intent signals; pricing reported from $180/user/month, "Force Multiplier Rep" at $499/user/month, custom enterprise. Other sources give $49, $60, $1,800 and ~$2,900/month, so public pricing is unreliable — [Landbase](https://www.landbase.com/blog/regie-ai-pricing); [11x guide (competitor)](https://www.11x.ai/guides/regie-ai-pricing)

**Amplemarket**
- Startup plan reported at $600/month; Growth and Elite custom (third-party) — [Prospeo](https://prospeo.io/s/ai-sdr-pricing-comparison)

**Qualified (Piper)**
- Inbound AI SDR agent (web chat, 2-way email, text/voice/video on the customer's site). Salesforce signed a definitive agreement and says it completed the acquisition on 1 April 2026 — [Salesforce news](https://salesforce.com/news/stories/salesforce-signs-definitive-agreement-to-acquire-qualified); [Martech](https://martech.org/salesforce-buys-qualified-to-accelerate-its-ai%e2%80%91driven-gtm-strategy/)
- SaaStr called it "maybe the smartest AI GTM deal of 2025" — [SaaStr](https://saastr.com/why-salesforce-acquiring-qualified-is-maybe-the-smartest-ai-gtm-deal-of-2025)

**Salesforce Agentforce (SDR/BDR agent)**
- Out-of-the-box BDR agent exists within Agentforce — [Constellation Research](https://www.constellationr.com/research/blog/hot-take-salesforce-solidifies-agentic-sales-engagement-qualified-pickup)
- Pricing: $2 per conversation, or Flex Credits at $500 per 100k credits (one action = 20 credits = $0.10; a 3-action use case = $0.30), or an Agentforce user licence; the two consumption models cannot be mixed in one org; unused credits do not roll over — [Salesforce Agentforce pricing](https://www.salesforce.com/agentforce/pricing/?bc=DB); [Salesforce Flex Credits blog](https://www.salesforce.com/blog/flex-credits/)

**HubSpot Breeze Prospecting Agent**
- Moved from a recurring monthly charge to outcome-based pricing effective 14 April (2026): $1 per lead recommended for outreach (100 HubSpot Credits); credits consumed only when a task completes; Pro and Enterprise customers — [HubSpot company news](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete); [Constellation Research](https://www.constellationr.com/index%2ephp/insights/news/hubspot-price-breeze-customer-agent-breeze-prospecting-agent-outcomes)

**LinkedIn Sales Assistant**
- Agentic feature inside Sales Navigator, still described as beta on LinkedIn's pages: daily lead suggestions, warm-path recommendations through the user's network, tailored message drafts with the user keeping "full control over the final message" (vendor claim) — [LinkedIn AI for sales](https://business.linkedin.com/sell/sales-navigator/ai-for-sales); [LinkedIn community announcement](https://scommunity.linkedin.com/new-sales-navigator-features-64/introducing-sales-assistant-your-best-leads-delivered-daily-7653)
- No separate price found; bundled into Sales Navigator tiers (Core from US$119.99/month; Advanced US$159.99 monthly / US$149.99 annual per licence; Advanced Plus custom) — [LinkedIn compare plans](https://business.linkedin.com/sell/sales-navigator/compare-plans)

**Clay (Claygent)**
- Spreadsheet-style GTM data orchestration: waterfall enrichment across (reported) 200+ vendors plus Claygent, an in-table agent doing multi-hop web research — [Fast.io guide (third-party)](https://fast.io/resources/clay-ai-data-enrichment-guide/)
- Company announced $100M ARR reached in December 2025 and an employee tender at $5B (Jan 2026) — [BusinessWire](https://www.businesswire.com/news/home/20260128514638/en); Sacra estimates $150M ARR in May 2026, up from $108M at end-2025 — [Sacra](https://sacra.com/research/clay-crosses-150m-year/); a $115M Series D at $7.1B (Sept 2026) is listed by two secondary sources only — [Taskade history](https://www.taskade.com/blog/history-of-clay.md); [StockAnalysis](https://stockanalysis.com/private/clay/)
- 11 March 2026 pricing overhaul: single credit replaced by two meters (Data Credits + Actions); many native enrichment costs cut 50 to 90%; failed lookups no longer charged; bring-your-own-key users still pay Actions; Clay's own memo expected ~10% revenue hit — [Clay blog](https://www.clay.com/blog/introducing-clays-new-pricing); [Clay pricing memo](https://clay.com/blog/clay-pricing-memo-internal); [Salesforge summary](https://salesforge.ai/blog/clay-pricing)
- Has an official MCP server exposing enrichment and table operations to Claude, ChatGPT, Copilot, Codex — [Reply.io review](https://reply.io/blog/clay-mcp/); [ZoomInfo review (competitor)](https://pipeline.zoominfo.com/sales/clay-mcp)

**Unify**
- Signal-based outbound ("warm outbound"): website, hiring, funding, product-usage signals into prioritised leads and plays. $19M (Oct 2024), $40M Series B led by Battery (July 2025) with OpenAI Startup Fund, Thrive, Emergence — [BusinessWire](https://www.businesswire.com/news/home/20250714813159/en)
- Vendor-reported 2025: $52M qualified pipeline generated for customers and 300+ new customers (vendor claim) — [Unify blog](https://www.unifygtm.com/blog/this-year-in-performance); first $1M ARR 11 months after launch — [Sacra](https://sacra.com/c/unify/)
- Explicitly positions "AI for SDRs, not AI SDRs" and copilot vs autonomous framing — [Unify](https://www.unifygtm.com/explore/ai-for-sdrs-not-ai-sdrs)

**Common Room**
- Signal aggregation / person-and-account identity platform. Only the Essential tier has a list price: raised from $2,100 to $2,500/month (annual) on 8 July 2026; Advanced/Enterprise quote-only; benchmark averages $37,109/yr SMB and $101,143/yr enterprise — [CostBench](https://costbench.com/software/ai-sales-tools/common-room/); [SpendHound](https://www.spendhound.com/marketplace/common-room-pricing)
- Reported acquired by Zoom on 17 July 2026 for $266.8M cash (attributed to Zoom's 10-Q; page attribution unconfirmed, not verified against the filing) — [Salesmotion](https://salesmotion.io/blog/common-room-pricing); [CostBench changelog](https://www.costbench.com/changelog/common-room-plan-added-2026-05/)
- Prior funding listed at $104.9M over 5 rounds (CB Insights) vs $53M (Contrary) — [CB Insights](https://www.cbinsights.com/company/common-room/financials); [Contrary Research](https://research.contrary.com/company/common-room)

**Origami Agents**
- YC company; $2M seed (Jan 2025); pitched as AI research agents that "augment, rather than replace" sales teams, scanning company sites, job posts, funding news, exec changes to find ready-to-buy accounts; also lead lists with owner names/emails/phones — [VentureBeat](https://venturebeat.com/ai/y-combinators-hottest-startup-origami-agents-secures-2m-seed-round-to-supercharge-sales-teams-with-ai); [Origami blog](https://origamiagents.com/blog/2m-raise-announcement)
- Founder claimed $50k MRR 50 days after beta launch (vendor claim) — [Origami blog](https://www.origamiagents.com/blog/seed-round-announcement)
- Pricing per a directory: free 1,000 one-time credits; $80/month flat, unlimited seats (not confirmed on vendor site) — [EveryDev](https://www.everydev.ai/developers/origami-inc)

**Instantly / Smartlead**
- Instantly ships three agents: Copilot (in-app research + campaign creation), AI Sales Agent (autonomous lead sourcing), AI Reply Agent with selectable Human-in-the-Loop or Autopilot mode; AI runs on a separate credits subscription from ~$8.10/month annual, Growth credits ~$47/month for 1,500 to 2,000 credits (vendor blog) — [Instantly](https://instantly.ai/blog/best-ai-sales-agents-2026/); [Instantly cost post](https://instantly.ai/blog/how-much-do-ai-bdrs-actually-cost-in-2026/)
- Smartlead added SmartProspect (300M+ contacts, $59/mo) and Master Inbox 3.0 with AI reply classification; plans $39 / $94 / $174 / $379 per month (per a competitor comparison) — [Instantly comparison (competitor)](https://instantly.ai/blog/instantly-vs-apollo-vs-smartlead-comparison/)

**Newer entrants (AI-native CRM / account-research agents)**
- Rox: reported round at $1.2B valuation led by General Catalyst (March 2026, unnamed sources); projected to end 2025 at ~$8M ARR; customers reportedly Ramp, MongoDB, New Relic; agents research prospects and update CRM — [AI Insider](https://theaiinsider.tech/2026/03/16/rox-reaches-1-2b-valuation-as-ai-sales-agent-platform-gains-investor-support/); [Dealroom](https://dealroom.co/news/126775-ai-sales-startup-rox-hits-1-2b-valuation-and-8m-arr-with-new-round/)
- Monaco: $50M Series B led by Benchmark, total $85M+; says it added seven figures of ARR in each of its first three months post-launch (vendor claim) — [ContentGrip](https://www.contentgrip.com/monaco-series-b/)

**Exa Websets / Parallel FindAll** — see section 5.

### Inferences
- Valuation and exits are an order of magnitude larger for data/signal/orchestration (Clay) and for inbound/CRM-attached agents (Qualified, Rox) than for autonomous outbound senders (11x and Artisan sit in the single-digit to ~$10M ARR range on their own or disputed numbers).
- Pricing is converging on outcome/usage units: per recommended lead (HubSpot $1), per conversation/action (Salesforce), per verified match (Exa/Parallel), no charge for failed lookups (Clay). A research-step product priced "per verified decision-maker" fits the direction of travel; HubSpot's $1 per recommended lead is the most visible public anchor for exactly that unit.
- HubSpot, LinkedIn and Instantly all ship the "find and recommend leads, human approves" pattern as a bundled feature, so a standalone research agent needs to win on verification depth, not on existence of the feature.

### Gaps
- Relevance AI and Persana AI: no pricing, funding or traction data surfaced in searches (Relevance appeared only as a "builder platform for custom agents").
- Actively AI: a $45M Series B was mentioned in a search summary but the source URL could not be identified.
- 11x 2026 ARR/customer count, Artisan audited ARR, Unify/Origami current ARR, Agentforce SDR-specific customer outcomes: nothing reliable found.
- LinkedIn Sales Assistant: no GA date, no separate price, no independent review of lead quality found.
- Clay Series D at $7.1B is listed only by secondary aggregators; not confirmed by a primary source here.

## 2. What customers and independent reviewers report: churn, backlash, inflated claims, and real wins

### Takeaway
The strongest independent evidence is negative and concerns autonomous outbound: TechCrunch's 11x investigation (fake customer logos, disputed ARR, heavy early churn) and widely repeated but poorly sourced 50 to 70% annual churn figures. The best-documented wins are operator-reported (SaaStr) and are for inbound agents and tightly scoped, heavily human-managed outbound, not "set and forget" autopilot.

### Cited Findings
- TechCrunch (24 Mar 2025) reported 11x displayed logos of companies that were not customers (ZoomInfo and Airtable both said they were not); 11x blamed human error. Former/current staff said most early customers used contract break clauses to leave; critics said ARR counted full-year contract value despite 3-month break clauses; 11x said it reports contracted ARR (CARR) and investors understood. A former employee cited 70 to 80% churn of inbound customers; 11x said retention was 79% — [TechCrunch](https://techcrunch.com/2025/03/24/a16z-and-benchmark-backed-11x-has-been-claiming-customers-it-doesnt-have)
- ZoomInfo reportedly said 11x performed worse than its own SDRs during its trial (as relayed in secondary coverage of the TechCrunch piece) — [TechCrunch](https://techcrunch.com/2025/03/24/a16z-and-benchmark-backed-11x-has-been-claiming-customers-it-doesnt-have); [Salesmotion analysis](https://salesmotion.io/blog/ai-sdr-claims-scrutiny-what-buyers-should-verify)
- Secondary blogs claim 11x's real ARR was ~$3M against a claimed $10M to $14M; these figures are inconsistent and unverified — [OnlyCFO](https://www.onlycfo.io/p/ai-company-accused-of-fraud?open=false); [Adrata "The 11x Lesson"](https://adrata.com/articles/the-11x-lesson)
- Artisan: LinkedIn banned the company (page and reportedly employee accounts) in late Dec 2025 and reinstated it in early Jan 2026; the CEO told TechCrunch the cause was use of LinkedIn's name on its site and use of data brokers that scraped LinkedIn, not agent spam — [eChai reprint of TechCrunch](https://echai.ventures/how-founders-use-ai/r/yes-linkedin-banned-ai-agent-startup-artisan-but-now-it-s-back--4539); [Quasa](https://quasa.io/media/artisan-ai-the-most-controversial-ai-sdr-in-tech-from-provocative-billboards-to-linkedin-bans)
- Artisan's "Stop Hiring Humans" billboard campaign reportedly drove $2M of new ARR (company-reported) while the company kept hiring humans — [TechCrunch](https://techcrunch.com/2025/04/09/artisan-the-stop-hiring-humans-ai-agent-startup-raises-25m-and-is-still-hiring-humans); [Quasa](https://quasa.io/media/artisan-ai-the-most-controversial-ai-sdr-in-tech-from-provocative-billboards-to-linkedin-bans)
- AI SDR annual churn of 50 to 70% (about twice human SDR turnover) is attributed to UserGems 2026 data by several vendor blogs; the underlying report, sample and churn definition were not found; other vendor pages claim 70 to 80% churn after 3 months — [Rework](https://resources.rework.com/news/sales-tech/ai-sdr-worth-it-2026-hybrid-model-sales-leader); [LeadGen Economy](https://leadgen-economy.com/blog/ai-sdr-cancellation-wave-failure-forensics/); [FirstSales](https://firstsales.io/blog/why-ai-sdrs-fail/)
- UserGems survey of 100+ B2B revenue leaders: 97% plan to increase AI spend but only 7% report measurable ROI (vendor survey; page attribution unconfirmed) — [UserGems](https://www.usergems.com/blog/are-ai-sdrs-worth-it)
- Vendor-relayed stat: AI SDR meetings convert to opportunities at ~15% vs ~25% for human SDRs (attributed to SuperAGI; unverified, page attribution unconfirmed) — [Autobound](https://www.autobound.ai/blog/ai-sdr-vs-human-sdr-2026); [Abmatic](https://abmatic.ai/blog/ai-sdr-meetings-dont-convert)
- A vendor-authored Product Hunt "State of AI SDR 2026" report claims churned buyers split between going back to manual and going hybrid, with few trying another AI SDR (unverified) — [Product Hunt](https://www.producthunt.com/p/state-of-ai-sdr-industry-2026)
- Real wins (operator-reported, SaaStr): outbound AI SDR sent 60,000+ emails, booked 130+ meetings, 6.7% response rate, 15% of London event revenue; inbound agent (Qualified) credited with $1M+ closed in 90 days; Lemkin says AI agents generate 50%+ of pipeline and the team went from ~10 humans to 1.2 humans plus 20 agents at the same revenue — [SaaStr 6 months of AI SDRs](https://saastr.com/6-months-of-ai-sdrs-whats-worked-how-they-brought-in-1m-in-90-days-and-the-real-data-everyones-asking-for/); [SaaStr 20 agents](https://saastr.com/we-deployed-20-ai-agents-and-replaced-our-entire-sdr-team-heres-what-actually-works-video-pod/)
- Lemkin also published a critique of an AI SDR vendor's own outreach to him ("3 AI SDR emails in 6 days, 8 things wrong with them") — [SaaStr](https://www.saastr.com/an-ai-sdr-vendor-sent-me-3-ai-sdr-emails-in-6-days-here-are-8-things-wrong-with-them/)

### Inferences
- The same operator (SaaStr) is both the loudest proof that AI SDRs work and a source of evidence that they only work with 1 to 2 dedicated humans, tight segments and constant tuning. "Works" and "autonomous" are not the same claim.
- Buyers burned once reportedly do not re-buy another autonomous sender; they move to hybrid. That creates demand for components that improve the human-led motion (better lists, verified people, signals) rather than another end-to-end sender.
- Trust in vendor-reported metrics is damaged category-wide after 11x; verifiable, per-row evidence is a credible counter-position.

### Gaps
- No direct Reddit (r/sales, r/coldemail, r/SaaS), Hacker News or G2 threads could be retrieved; searches returned only vendor blogs paraphrasing them. First-hand user sentiment is therefore under-evidenced here.
- No independent, methodologically described churn dataset for AI SDRs was found; the 50 to 70% figure should be presented as "widely cited, weakly sourced".
- The Information / Forbes / Business Insider reporting was not reachable.

## 3. Recurring failure modes

### Takeaway
Failures cluster in the layer beneath the email: wrong person, stale or invented facts, and bad contact data, which then compound into deliverability damage and junk meetings. Volume automation without judgment or verification is the common root.

### Cited Findings
- Expectation mismatch: per an 11x employee, some churn came from buyers who expected the tool to replace an entire outbound team — [TechCrunch](https://techcrunch.com/2025/03/24/a16z-and-benchmark-backed-11x-has-been-claiming-customers-it-doesnt-have)
- Wrong person / bad data: one vendor blog puts wrong-person and bad-email rates at 25 to 45% depending on industry and seniority; dirty CRM data (bounces, duplicates, missing fields) is said to ruin AI outreach more than bad targeting (vendor source, treat as indicative) — [Single Grain](https://www.singlegrain.com/artificial-intelligence/ai-sdr-what-breaks/)
- Hallucinated personalisation: commonest form is the model asserting a prospect's industry, headcount or tech stack from training data rather than a live enrichment source — [DEV Community](https://dev.to/abmdev/ai-sdr-hallucination-pk5)
- Deliverability/domain damage: a case study describes going from 0 to 800 sends/day on a cold domain, deliverability at 40% by week three, eight weeks and a new domain to recover; early churners cite inbox placement and domain health — [Single Grain](https://www.singlegrain.com/artificial-intelligence/ai-sdr-what-breaks/); [LeadGen Economy](https://leadgen-economy.com/blog/ai-sdr-cancellation-wave-failure-forensics/)
- "Automated volume instead of judgment" is the stated reason first-generation AI SDRs failed; autonomous tools generate replies nobody can close — [Kwanzoo](https://www.kwanzoo.com/blog/why-first-gen-ai-sdrs-failed); [Lusha](https://www.lusha.com/blog/why-the-ai-sdr-dream-failed/)
- Qualification weakness: human SDRs said to hold a 25 to 30% advantage in complex qualification accuracy (attributed to Isometrik; unverified) — [Autobound](https://www.autobound.ai/blog/ai-sdr-vs-human-sdr-2026)
- Platform/data-provenance risk: Artisan's LinkedIn ban was tied to scraped-LinkedIn data from brokers and use of LinkedIn's name — [eChai reprint of TechCrunch](https://echai.ventures/how-founders-use-ai/r/yes-linkedin-banned-ai-agent-startup-artisan-but-now-it-s-back--4539)
- Brand/legal exposure: Forrester's 2026 predictions said B2B companies would lose more than $10B from ungoverned generative AI use and predicted a Fortune 500 company suing a B2B provider over AI-generated misrepresentation; it expects more public apologies for inaccurate claims and tone-deaf personalisation — [Forrester 2026 predictions](https://www.forrester.com/press-newsroom/forrester-b2b-marketing-sales-product-2026-predictions); [BusinessWire](https://www.businesswire.com/news/home/20251028903572/en)
- Amplification: SaaStr's lesson is that if any prerequisite (playbook, data, ICP) is missing, AI scales the gap — [SaaStr](https://www.saastr.com/10-things-to-know-before-you-deploy-your-first-ai-sdr-the-very-latest-with-saastrs-jason-and-amelia/)

### Inferences
- Most listed failure modes (wrong person, stale title, invented facts) are research-step failures surfaced at send time. A product that stops at "verified decision-maker with evidence" addresses the root cause without taking on deliverability or brand risk.
- LinkedIn-derived verification is both the highest-value signal and the highest platform risk (Artisan). How LinkedIn titles/activity are obtained is a positioning and compliance issue, not just an engineering detail.
- Black-box targeting decisions were not directly evidenced as a named complaint in retrieved sources, but the 11x trust collapse and Forrester's "proof not promises" framing point the same way.

### Gaps
- No quantified, independent measure of wrong-person rate or hallucination rate per vendor.
- No first-hand buyer quotes on "black-box" targeting decisions were retrieved.

## 4. Which sub-segments are working: research agents, signals, agentic list building, copilot vs autopilot

### Takeaway
Evidence favours (1) data/orchestration and signal-based prospecting, (2) inbound agents attached to existing demand, and (3) copilot/hybrid modes with humans approving. Fully autonomous cold outbound is the weakest segment. Hard comparative outcome data for copilot vs autopilot does not exist publicly; the conclusion rests on funding, M&A, product direction and operator testimony.

### Cited Findings
- Data orchestration is the breakout: Clay at $100M ARR (Dec 2025, company) and an estimated $150M by May 2026 — [BusinessWire](https://www.businesswire.com/news/home/20260128514638/en); [Sacra](https://sacra.com/research/clay-crosses-150m-year/)
- Signal-based prospecting attracts strategic money and acquirers: Unify $40M Series B with OpenAI Startup Fund — [BusinessWire](https://www.businesswire.com/news/home/20250714813159/en); Common Room reported acquired by Zoom for $266.8M — [Salesmotion](https://salesmotion.io/blog/common-room-pricing)
- Inbound agent success: Qualified acquired by Salesforce; SaaStr attributes $1M+ closed in 90 days to its inbound agent — [Salesforce](https://salesforce.com/news/stories/salesforce-signs-definitive-agreement-to-acquire-qualified); [SaaStr](https://saastr.com/6-months-of-ai-sdrs-whats-worked-how-they-brought-in-1m-in-90-days-and-the-real-data-everyones-asking-for/)
- Research-agent positioning: Origami pitched explicitly as research agents that augment rather than replace reps — [VentureBeat](https://venturebeat.com/ai/y-combinators-hottest-startup-origami-agents-secures-2m-seed-round-to-supercharge-sales-teams-with-ai)
- Incumbents chose "recommend, human approves": HubSpot charges per lead recommended for outreach; LinkedIn Sales Assistant drafts with the user keeping final control; Instantly offers HITL or Autopilot modes — [HubSpot](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete); [LinkedIn](https://business.linkedin.com/sell/sales-navigator/ai-for-sales); [Instantly](https://instantly.ai/blog/best-ai-sales-agents-2026/)
- Operator rules for outbound that works: document the best human SDR's playbook first; start with one bounded use case; 800 to 1,000 contacts per campaign maximum; one to two people dedicated to managing agents; ~1.5 weeks minimum setup — [SaaStr](https://www.saastr.com/dear-saastr-what-should-i-know-before-rolling-out-our-first-ai-sdr); [SaaStr](https://www.saastr.com/why-ai-sdrs-take-2-weeks-to-deploy-and-why-most-people-still-prefer-chat/)
- Tomasz Tunguz's 2026 GTM survey expects augmented teams (humans plus AI) to show the best conversion and productivity gains — [Tunguz](https://tomtunguz.com/2026-gtm-survey/)
- Unify itself states its copilot-vs-autonomous measurement framework is a proposed evaluation method, not observed customer performance — [Unify](https://www.unifygtm.com/explore/ai-copilot-vs-autonomous-ai-sdr)
- Counterpoint: SaaStr argues "you don't want humans doing outbound anymore" and that agents now run all of its outbound/SDR work — [SaaStr](https://www.saastr.com/why-you-dont-want-humans-doing-outbound-anymore/)

### Inferences
- The working pattern is "small, high-precision lists driven by signals, with a human owning approval", which makes list precision and person verification the bottleneck input. That is the niche a research-only agent fills.
- "Autopilot" survives mainly where intent already exists (inbound) or where send volume is small and segments are tight.
- A research-only product is complementary to, not competitive with, senders (Instantly, Smartlead, Outreach-style tools) and orchestration (Clay), which suggests distribution via those ecosystems.

### Gaps
- No public dataset comparing copilot vs autopilot retention or conversion.
- No revenue data for pure "account research agent" vendors beyond Origami's early self-reported MRR.

## 5. How the agentic search products find and verify people/companies, and price per result

### Takeaway
Exa Websets and Parallel FindAll share an architecture: natural-language query, candidate generation from web search, per-candidate verification against explicit criteria by an agent, optional enrichment columns, and billing only for matches. Published price points are roughly $0.02 to $1 per verified match plus enrichment; contact data is billed separately. Clay's Claygent is a per-row research agent inside a waterfall-enrichment table billed in credits/actions.

### Cited Findings

**Exa Websets**
- Asynchronous: takes a natural-language query and target count, retrieves candidates via Exa Search, verifies each against every criterion and keeps only items matching all criteria (max 5 criteria per search); enrichments (text, number, date, boolean fields, for example CEO email) run as a separate step after matching (vendor docs) — [Exa how it works](https://exa.ai/docs/websets/api/how-it-works); [Exa API guide for coding agents](https://exa.ai/docs/websets/api-guide-for-coding-agents)
- Each item carries its verification against the criteria with reasoning and references explaining why it matches (vendor docs) — [Exa Websets overview](https://exa.ai/docs/websets/overview)
- For multi-step list building needing research before harder checks, Exa's docs point to "Exa Agent" rather than plain Websets — [Exa best practices](https://exa.ai/docs/websets/best-practices)
- Pricing is now usage-based with no required subscription: searches $5 per 1,000 ($0.005 each) plus $0.10 per Agent Compute Unit, drawn from the team's Exa credit balance; legacy Starter/Pro plans (for example $49/month for 8,000 credits; $449/month) are grandfathered — [Exa pricing](https://exa.ai/pricing); [Exa Websets FAQ](https://exa.ai/docs/websets/faq)
- Under the legacy credit scheme: 0 credits for results that fail criteria; 2 credits per row for standard enrichments; 5 credits per email or phone; phone lookup listed at $0.07 per number found (third-party summaries of Exa pricing) — [Crustdata review](https://crustdata.com/reviews/exa); [Proxidize](https://proxidize.com/blog/exa-ai-pricing/)
- Exa's own "People FindAll" benchmark reported $0.0169 per verified match (613 verified matches over 20 queries) (vendor benchmark; page attribution unconfirmed) — [Exa pricing docs](https://exa.ai/docs/reference/pricing)
- Websets V2 marketed as 4x faster at half the cost — [AlphaSignal](https://alphasignal.ai/news/exa-s-websets-v2-runs-4x-faster-at-half-the-cost-for-web-research)

**Parallel FindAll**
- Pricing = fixed cost per run + per-match cost, set by the chosen "generator"; charged on matches found, not candidates evaluated; extending a run charges only for new matches; enrichments charged at Task API processor price × number of matches — [Parallel FindAll generator pricing](https://docs.parallel.ai/findall-api/core-concepts/findall-generator-pricing); [Parallel pricing](https://docs.parallel.ai/getting-started/pricing)
- Published range $0.03 to $1 per match — [Parallel pricing](https://parallel.ai/pricing.md)
- Tier details conflict across sources: preview $0.10 fixed and $0 per match (~10 candidates to test a query); base reported as $0.25 per run + $0.03 per match by a third party, while a Parallel processor page shows $1.00 (base) and $5.00 (pro) per query — [DeepWiki summary](https://deepwiki.com/parallel-web/parallel-llms-txt/5.6-generator-tiers-and-pricing); [Proxidize](https://proxidize.com/blog/parallel-ai-pricing/); [Parallel processor pricing](https://docs.parallel.ai/findall-api/core-concepts/processor-pricing)
- Match conditions can require synthesising multiple web sources; each returns a value plus an is_matched boolean — [Parallel FindAll product page](https://parallel.ai/products/findall); [Parallel migration guide](https://docs.parallel.ai/findall-api/findall-migration-guide)
- Separate real-time "Entity Search": $5 per 1,000 requests, 100 results per request (unverified lookups, not agent-verified matches) — [Parallel pricing](https://docs.parallel.ai/getting-started/pricing)
- Third-party note: for scarce-match queries the fixed cost dominates total cost — [Proxidize](https://proxidize.com/blog/parallel-ai-pricing/)

**Clay Claygent**
- Autonomous research agent in the Clay table doing scraping, content analysis and multi-hop web research per row; sits alongside waterfall enrichment that queries providers in sequence until a valid result is found — [Fast.io guide](https://fast.io/resources/clay-ai-data-enrichment-guide/)
- Billed through Clay's Data Credits + Actions meters since March 2026; failed enrichment lookups not charged; Claygent reported included on the free tier — [Clay blog](https://www.clay.com/blog/introducing-clays-new-pricing); [Landbase](https://landbase.com/blog/clay-pricing)

**Origami Agents**
- Agents scan company sites, job postings, funding announcements and exec changes; pricing reported as flat $80/month with credits — [VentureBeat](https://venturebeat.com/ai/y-combinators-hottest-startup-origami-agents-secures-2m-seed-round-to-supercharge-sales-teams-with-ai); [EveryDev](https://www.everydev.ai/developers/origami-inc)

**Outcome-priced comparators**
- HubSpot: $1 per lead recommended for outreach — [HubSpot](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete); AiSDR: ~$1.50 per person prospected (third-party) — [Prospeo](https://prospeo.io/s/ai-sdr-pricing)

### Inferences
- Price ladder for "one verified result": raw web-verified entity $0.02 to $1 (Exa, Parallel) → CRM-native recommended lead $1 (HubSpot) → prospected person in an AI SDR ~$1.50 (AiSDR). A decision-maker row with LinkedIn-verified title and an activity score is a richer unit than any of these and can plausibly price above the API layer, but $1 per lead is the anchor buyers will quote.
- Exa and Parallel verify against open-web evidence and are horizontal; neither search result indicated LinkedIn-verified current title or LinkedIn activity scoring as a native output. That appears to be open space, though it could not be confirmed from primary docs.
- "No charge for non-matches / failed lookups" is now table stakes (Exa, Parallel, Clay, HubSpot).
- These APIs are potential suppliers as much as competitors: a vertical research agent can sit on top of them and add role verification and scoring.

### Gaps
- Could not read Exa or Parallel docs directly; exact current per-tier FindAll prices (base/core/pro) and whether citations/confidence are returned per match are unconfirmed.
- No independent benchmark of people-search precision/recall for Exa, Parallel, Clay or Origami.
- No documentation found confirming that Claygent returns source citations per cell.
- No per-result price for LinkedIn Sales Assistant or Origami.

## 6. Architectural and product patterns separating winners

### Takeaway
Winners expose their reasoning and data lineage (criteria-level verification with references, multi-provider waterfalls), charge only for successful outcomes, keep a human approval point, live inside the system of record, and increasingly distribute through APIs and MCP servers. Losers hid weak data behind autonomous sending and vendor-reported metrics.

### Cited Findings
- Evidence per row: Exa Websets items carry per-criterion verification with reasoning and references; Parallel returns value + is_matched per match condition — [Exa overview](https://exa.ai/docs/websets/overview); [Parallel migration guide](https://docs.parallel.ai/findall-api/findall-migration-guide)
- Waterfall of sources: Clay queries multiple providers in sequence until a valid result is found, across a reported 200+ vendors — [Fast.io guide](https://fast.io/resources/clay-ai-data-enrichment-guide/)
- Pay-for-success billing: Clay stopped charging for failed lookups; Parallel bills matches not candidates; HubSpot bills only on completed tasks — [Clay blog](https://www.clay.com/blog/introducing-clays-new-pricing); [Parallel pricing](https://docs.parallel.ai/findall-api/core-concepts/findall-generator-pricing); [HubSpot](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete)
- Human review points: Instantly's Reply Agent has HITL vs Autopilot modes; LinkedIn keeps the user in control of the final message; HubSpot "recommends" leads for outreach — [Instantly](https://instantly.ai/blog/best-ai-sales-agents-2026/); [LinkedIn](https://business.linkedin.com/sell/sales-navigator/ai-for-sales); [HubSpot](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete)
- Cheap preview before spend: Parallel's preview generator tests a query on ~10 candidates for $0.10 — [DeepWiki summary](https://deepwiki.com/parallel-web/parallel-llms-txt/5.6-generator-tiers-and-pricing)
- MCP / API-first distribution: Clay has an official MCP server usable from Claude, ChatGPT, Copilot and Codex; ZoomInfo publishes a comparison of "7 best MCP servers for lead enrichment" (i.e. it is now a competitive surface); Exa and Parallel are API-first with guides for coding agents — [Reply.io Clay MCP review](https://reply.io/blog/clay-mcp/); [ZoomInfo MCP comparison](https://pipeline.zoominfo.com/operations/mcp-for-lead-enrichment); [Exa API guide for coding agents](https://exa.ai/docs/websets/api-guide-for-coding-agents)
- CRM as the anchor: a16z's "From System of Record to System of Intelligence" (May 2026) argues the next layer is an intelligence system drawing on the system of record, with agents pulling signals from CRM, calendar, inbox, calls and product telemetry — [a16z](https://a16z.com/from-system-of-record-to-system-of-intelligence/); Rox/Monaco are funded on this thesis — [AI Insider](https://theaiinsider.tech/2026/03/16/rox-reaches-1-2b-valuation-as-ai-sales-agent-platform-gains-investor-support/); [ContentGrip](https://www.contentgrip.com/monaco-series-b/)
- Signals as the trigger: Unify's model turns website, hiring, funding and product-usage signals into prioritised leads — [BusinessWire](https://www.businesswire.com/news/home/20250714813159/en)
- Governance: Gartner (9 Dec 2026) advises CSOs to set clear accountability for every active agentic sales workflow — [Gartner](https://www.gartner.com/en/newsroom/press-releases/2026-12-09-gartner-identifies-seven-ai-themes-every-chief-sales-officer-must-navigate)
- Feedback loops: 11x engineers presented "Building Alice's Brain: an AI sales rep that learns like a human" (learning from seller feedback) as their rebuilt architecture (vendor talk) — [AI Engineer](https://www.ai.engineer/orgs/11x)

### Inferences
- The pattern set to copy for a research-step agent: explicit ICP criteria, per-criterion pass/fail with a cited source and timestamp per row, a multi-source waterfall for title verification, charge only for verified rows, a cheap preview run, a review/approve queue, push to CRM and sequencers, and an MCP server/API as a first-class surface.
- Per-row evidence doubles as the answer to the category's trust problem (11x) and to Forrester's "proof not promises" buyer stance.
- MCP distribution lets a narrow research tool be called from general agents (Claude, ChatGPT) and from Clay-style workflows, avoiding the need to own the send or the CRM.

### Gaps
- No independent study correlating these patterns with retention; the list is inferred from what the surviving/acquired products ship.
- Details of feedback-loop implementations (how rejections retrain targeting) were not available for any vendor.

## 7. Analyst and VC views on 2026 to 2027

### Takeaway
Analysts expect agent proliferation with weak realised productivity and rising buyer scepticism; VCs and operators expect the SDR function to be restructured around AI plus fewer humans, with value accruing to intelligence layers over systems of record. Nobody credible is forecasting fully autonomous outbound as the default near-term end state.

### Cited Findings
- Gartner: by 2028 AI agents will outnumber sellers 10 to 1, yet fewer than 40% of sellers will say agents improved productivity (release appears under both Nov 2025 and July 2026 URLs) — [Gartner Nov 2025](https://gartner.com/en/newsroom/press-releases/2025-11-18-gartner-predicts-by-2028-ai-agents-will-outnumber-sellers-by-10x-yet-fewer-than-40-percent-of-sellers-will-report-ai-agents-improved-productivity); [Gartner Jul 2026](https://www.gartner.com/en/newsroom/press-releases/2026-07-28-gartner-predicts-ai-agents-will-outnumber-sellers-10-to-1-by-2028-yet-fewer-than-40-percent-of-sellers-will-say-agents-improved-productivity)
- Gartner: by 2028 CSOs who overhaul data, automation and user experience will be five times more likely to gain ROI from AI than those choosing quick fixes (source summary; page attribution unconfirmed) — [Cience summary of Gartner](https://www.cience.com/programmable-revenue/issue-15/ai-agents-in-sales-productivity/)
- Gartner (9 Dec 2026): full AI replacement of CRM and sales applications is a post-2030 trend; CSOs need accountability for each agentic workflow — [Gartner](https://www.gartner.com/en/newsroom/press-releases/2026-12-09-gartner-identifies-seven-ai-themes-every-chief-sales-officer-must-navigate)
- Forrester 2027 predictions: agentic buying will play a role in 75% of B2B purchases; buyers will double human interactions to validate AI-generated recommendations; buyers grow more cautious as more outreach is machine-generated — [Forrester press release](https://www.forrester.com/press-newsroom/forresters-2027-b2b-go-to-market-predictions-ai-agents-will-influence-75-of-b2b-purchase-decisions/); [Forrester blog](https://www.forrester.com/blogs/predictions-2027-ai-takes-over-business-buying-but-humans-retain-control/)
- Forrester 2026 predictions: "trust will be the ultimate currency for B2B buyers"; $10B+ losses from ungoverned gen-AI; at least one in five B2B sellers forced to respond to AI buyer agents with seller-controlled agents — [Forrester blog](https://www.forrester.com/blogs/predictions-2026-trust-will-be-the-ultimate-currency-for-b2b-buyers/); [Forrester press release](https://www.forrester.com/press-newsroom/forrester-b2b-marketing-sales-product-2026-predictions)
- a16z: next layer is a "system of intelligence" on top of the system of record (May 2026); also sales-strategy essays "Lighthouse or Landgrab" (July 2026) and "AI transforms sales" — [a16z](https://a16z.com/from-system-of-record-to-system-of-intelligence/); [a16z](https://a16z.com/lighthouse-or-landgrab-how-to-pick-your-ai-sales-strategy/)
- SaaStr/Lemkin: agents run all of SaaStr's outbound; 50%+ of pipeline from agents; but "the CRO matters more than ever" and deployments need dedicated human owners — [SaaStr](https://www.saastr.com/why-you-dont-want-humans-doing-outbound-anymore/); [SaaStr](https://saastr.com/10-months-into-ai-for-gtm-that-actually-works-the-cro-matters-more-than-ever-every-other-gtm-role-is-in-flux)
- Tunguz 2026 GTM survey: augmented (human + AI) teams expected to show the best conversion and productivity — [Tunguz](https://tomtunguz.com/2026-gtm-survey/)
- Bessemer 2026 AI Pricing Playbook (cited secondhand): pure per-seat pricing fell from 21% to 15% of SaaS adoption between 2025 and 2026 — [CallMissed](https://www.callmissed.com/blog/ai-startup-gtm-2026)

### Inferences
- Analyst consensus for 2026 to 2027: more agents, more scepticism, more demand for governance and proof. That favours products whose output is auditable and whose scope is narrow enough to hold someone accountable.
- If buyers increasingly discount machine-generated outreach (Forrester), marginal return shifts from "more/better messages" to "right person, right time", which is the research step.
- Seat-based pricing is eroding; outcome units (verified lead, match) are the norm for new agentic products.

### Gaps
- A Gartner abstract (reported as dated 16 April 2026) arguing that agentic AI is eliminating manual top-of-funnel roles such as the SDR appeared in a search summary, but the specific document URL could not be identified, so it is not cited.
- No SDR-specific Forrester or Gartner market-size forecast or Magic Quadrant/Wave for "AI SDR" was found.
- Bessemer and Sequoia primary essays on AI SDRs were not retrieved; only a secondhand Bessemer pricing statistic.
- All analyst material is from press releases/blog summaries; full reports are paywalled.
