# Pricing and Data Supply for an Apollo-Style Global Self-Serve Prospecting Product

**Method note (read first).** Research date 2026-12-15. Direct page fetching was blocked in this session (apollo.io and docs.peopledatalabs.com both failed DNS resolution in the sandbox), so **every figure below comes from web-search result summaries, not from pages I read in full**. Where the search summary did not tie a number to one specific page, I cite the most relevant page(s) returned for that query; the report writer should treat each URL as "where the search engine found this", not as a verified quote. Most Apollo and competitor prices come from third-party blogs (many written by competitors); vendor pages are labelled "(vendor)". All arithmetic labelled "computed" is mine. Nothing here is legal advice.

---

## 1. Apollo.io pricing and packaging as of 2026, implied price per contact, and the freemium growth motion

### Takeaway
Apollo sells four tiers (Free, Basic about $49, Professional about $79, Organization about $119 per seat per month on annual billing) and during 2025-2026 moved from separate email/mobile/export allowances to one pooled credit balance where an email costs 1 credit and a mobile number 8. That implies a retail price of roughly $0.02 per email contact and roughly $0.18 per contact with a mobile number, with top-ups at $0.015-$0.025 per credit. Apollo's own position is that powering a customer-facing product or reselling data needs a separate agreement with custom pricing.

### Cited Findings

**Plans and seat prices (third-party sources; Apollo's own page could not be read)**
- Annual billing: Basic $49, Professional $79, Organization $119 per seat per month; Organization has a 3-seat minimum and is annual-only according to several sources — [Snov.io blog](https://snov.io/blog/apollo-io-pricing/), [eesel](https://www.eesel.ai/blog/apollo-pricing), [fullenrich](https://fullenrich.com/content/apollo-pricing), [noon.ai](https://www.noon.ai/blog/articles/430-apollo-io-pricing-2026)
- Monthly billing: most sources give $65 (Basic), $99 (Professional), $149 (Organization) — [lagrowthmachine](https://lagrowthmachine.com/apollo-pricing/), [supered](https://www.supered.io/blog/apollo-pricing/); one source gives Basic at $59 monthly, and another says Organization has no monthly option — [salesgear](https://www.salesgear.io/blog/apollo-pricing/), [ZoomInfo Pipeline blog (competitor)](https://pipeline.zoominfo.com/sales/apollo-pricing)
- Conflict on Organization: one 2026 source says Apollo's pricing page no longer lists Organization at $119 and shows "Custom Pricing" instead; others still report $119 with a 3-seat minimum — [salesmotion](https://salesmotion.io/blog/apollo-pricing), [emelia](https://emelia.io/hub/apollo-io-pricing-guide)
- All seats on an account must be on the same plan — [Apollo insights (vendor)](https://www.apollo.io/insights/more-information-on-what-they-are-paying-for-in-apollo-plan-detailsusage-walkthrough)

**Credits**
- Per-seat credits: Free 900/year (75/month); Basic 30,000/year (2,500/month); Professional 48,000/year (4,000/month); Organization 72,000/year (6,000/month) — [lagrowthmachine](https://lagrowthmachine.com/apollo-pricing/), [floqer](https://floqer.com/guides/apollo-pricing), [prospeo (competitor)](https://prospeo.io/s/apolloio-pricing)
- 2025-2026 change: Apollo moved to a single pooled credit balance per plan; an email reveal now costs 1 credit and a phone number 8 credits; credits are pooled across the team — [supered](https://www.supered.io/blog/apollo-pricing/), [joinvalley](https://www.joinvalley.co/blog/apollo-pricing-and-credits-explained-2026)
- Legacy model (pre-change) for Basic was described as unlimited email credits (under fair use), 900 mobile credits and 12,000 export credits per year; some pages still carry these older figures — [enrich.so](https://www.enrich.so/blog/apollo-pricing-breakdown)
- Credits expire at the end of each billing cycle; nothing rolls over, including purchased credits according to most sources — [thestackedcreator](https://thestackedcreator.com/articles/apollo-io-pricing/), [salesgear](https://www.salesgear.io/blog/apollo-pricing/)
- Add-on credits: $0.025 per credit up to 1,000 credits, falling to $0.015 above 100,000; another source says "about 2 cents a credit on every paid tier" — [marketintelligencetools](https://marketintelligencetools.com/reports/apollo-io-pricing/), [revspire](https://www.revspire.io/compare/apollo-pricing)

**API**
- API credit rates as recorded by a third-party pricing tracker on 2026-07-18: people enrichment 1-9 credits (1 for demographics/email, +8 if a mobile phone is returned); email waterfall 1-4 credits (20+ in some configurations); phone waterfall 8-25 credits (45+ in some configurations); search 1 credit per organization/person/page; create/update/list endpoints 0 credits — [usagepricing.com tracker](https://usagepricing.com/blueprint/activity/apollo-2026-07-18-api-credit-rates); official page exists at [Apollo API pricing docs (vendor)](https://docs.apollo.io/docs/api-pricing) but points to a login-gated credits page
- Conflict on API availability: one source says Apollo's FAQ ties API access to "Custom plans" while plan cards list API access from Free upward; another says API access is gated to Custom/Organization — [articuler](https://www.articuler.ai/resources/compare/apollo-pricing/), [activepieces](https://www.activepieces.com/blog/apollo-api-docs-rate-limits-and-credits-2026-guide.md)
- One source says email enrichment via API costs 2 credits per record rather than 1 — [instantly](https://instantly.ai/blog/apollo-data-enrichment-review-features-pricing/)

**Data rights**
- Apollo's own article says powering a customer-facing product, sharing data with customers or reselling data requires a separate agreement with custom pricing — [Apollo insights (vendor)](https://www.apollo.io/insights/how-can-i-use-the-apollo-api-as-a-data-source-for-my-own-application)
- Apollo's API terms are quoted by a competitor as granting a "non-exclusive, non-transferable, non-assignable revocable license to access and use the APIs solely for your internal business purposes"; Apollo's ToS is reported to bar reselling, distributing or sublicensing the Contributor Database — [Explorium blog (competitor)](https://www.explorium.ai/data-for-gtm/b2b-data-api-resale-rights-licensing-what-product-builders-need-to-know-now-in-2026/); primary documents: [Apollo API terms](https://www.apollo.io/terms/api), [Apollo ToS](https://www.apollo.io/terms)
- Apollo runs a Data Reseller Program for embedding Apollo data in a product, routed through its partnerships team; no public price — [Apollo Data Reseller Program (vendor)](https://www.apollo.io/partners/api-reseller)

**Growth and revenue**
- Sacra estimates: ARR $96M (2023), $134M (end 2024, +40%), $194M (end 2025, +44.8%), about $265M (September 2026) — [Sacra company page](https://sacra.com/c/apollo/), [Sacra "Apollo.io at $265M ARR"](https://sacra.com/research/apollo-at-265m-arr/)
- Apollo itself dates $150M ARR to May 2025 — [Apollo magazine (vendor)](https://www.apollo.io/magazine/apollo-reaches-150-million-arr-fueled-by-ai)
- Apollo claims 5M+ users across 600,000+ companies (includes free users) — [Apollo pricing page (vendor)](https://www.apollo.io/pricing?facet1=pdf), [Apollo our story (vendor)](https://www.apollo.io/our-story)
- Free plan launched 2018, freemium experience 2019; Sacra describes distribution as free/self-serve adoption by founders and small teams followed by sales-led expansion, with $50-$100/month SMB plans positioned against ZoomInfo's enterprise contracts — [Apollo our story (vendor)](https://www.apollo.io/our-story), [Sacra research](https://sacra.com/research/apollo)
- $100M Series D in August 2023 at $1.6B valuation; acquired Pocus in March 2026 — [Sacra company page](https://sacra.com/c/apollo/)

### Inferences
- Implied price per credit on annual billing (computed): Basic $49 / 2,500 = $0.0196; Professional $79 / 4,000 = $0.0198; Organization $119 / 6,000 = $0.0198. On monthly billing: Basic $65 / 2,500 = $0.026; Professional $99 / 4,000 = $0.025. Apollo therefore charges an almost flat ~2 cents per credit across tiers; tiers differ by features and volume, not by unit price.
- Implied price per contact (computed): email-only contact about $0.02; contact with mobile (9 credits) about $0.18; top-ups $0.015-$0.025 per credit (so $0.135-$0.225 per contact with mobile).
- Rough conversion bound (computed, low confidence): $265M ARR over 5M users is about $53 ARR per registered user per year. If the average paying seat pays $600-$1,000 a year, paying seats would be on the order of 5-9% of registered users. This ignores enterprise contracts and inactive accounts and should not be cited as a measured conversion rate.
- The pooled-credit change means "unlimited emails" is no longer the Apollo anchor; the current anchor is "2,500-6,000 credits per seat per month".

### Gaps
- Apollo's live pricing page, FAQ, fair-use policy and API terms could not be read directly. I found no source describing the current fair-use limits. Whether Organization is still $119 or now custom is unresolved.
- No published free-to-paid conversion rate, signup count per month, or reseller/OEM price for Apollo was found.
- AI-credit allowances per plan (for Apollo's AI assistant features) were not found.
- Vendr and G2 data on Apollo were not retrieved.

---

## 2. Comparable low-priced self-serve competitors: price per credit and what a credit buys

### Takeaway
Self-serve competitors retail a verified email at roughly $0.02-$0.50 and a mobile number at roughly $0.15-$0.50; Apollo sits at the cheap end. Credit definitions differ by vendor, so only cost per usable contact is comparable. Most figures here come from Prospeo's blog, which is a competitor.

### Cited Findings
- Lusha: free plan 40 credits/month; Starter $37.45/month billed annually or $49.90 monthly; email reveal 1 credit, phone reveal 5 credits (one source says 10); every plan including Free reportedly includes an API key. Another page lists Lusha Pro at $29.90/month ($22.45 annual) for 250 credits — [ZoomInfo Pipeline (competitor)](https://pipeline.zoominfo.com/sales/cognism-vs-lusha), [zeliq](https://www.zeliq.com/blog/lusha-pricing), [prospeo (competitor)](https://prospeo.io/s/lusha-alternatives)
- Hunter: Starter $49/month (about $34 on annual billing) for 2,000 credits; verification costs 0.5 credit per address — [prospeo (competitor)](https://prospeo.io/s/hunter-pricing)
- Snov.io: $29.25/month on annual billing for 1,000 credits — [prospeo (competitor)](https://prospeo.io/s/hunter-alternatives)
- Wiza: Starter $49/user for 100 emails and 100 phones; overage $0.15 per email and $0.35 per phone; effective $0.20-$0.49 per email on monthly plans — [prospeo (competitor)](https://prospeo.io/s/wiza-pricing)
- Kaspr: Starter EUR 45/month, Business EUR 79/month; one comparison says emails are unlimited and only phones are metered — [prospeo (competitor)](https://prospeo.io/s/kaspr-pricing), [prospeo](https://prospeo.io/s/kaspr-vs-lusha)
- RocketReach: about $80/user/month with 125 lookups at entry tier; published plan prices vary widely across sources (Pro annual quoted from $619 to $899), partly because RocketReach prices differ by country. Universal Credits: person search 1 credit per page of up to 100 results; professional email 2 credits; personal email 3; phone 6. API/MCP access is included on paid plans; custom plans start at $6,000/year — [prospeo (competitor)](https://prospeo.io/s/prospeo-vs-rocketreach), [sponasales](https://sponasales.com/blog/rocketreach-pricing), [katteb](https://katteb.com/blog/rocketreach-ai-agent/), [overloop](https://overloop.com/blog/rocketreach-pricing)
- Clay (new pricing effective 2026-03-11): Launch $185/month (2,500 Data Credits + 15,000 Actions; $167 annual); Growth $495/month (6,000 Data Credits + 40,000 Actions; $446 annual). Data Credits about $0.05 each ($0.0425 at 50,000/month); Actions from about $0.004. Actions reset each cycle; Data Credits roll over up to 2x the monthly amount. Clay says marketplace data costs were cut 50-90% — [Clay announcement (vendor)](https://www.clay.com/blog/introducing-clays-new-pricing), [Clay pricing memo (vendor)](https://www.clay.com/blog/clay-pricing-memo-internal), [Orb pricing atlas](https://www.withorb.com/pricing-atlas/clay), [flexprice](https://flexprice.io/pricing-index/clay)
- Credit definitions differ (per email, per phone, per export, per seat), so comparisons need cost per usable contact — [toolradar](https://toolradar.com/guides/b2b-contact-data-pricing-compared)

### Inferences
- Computed price per email credit: Hunter $49 / 2,000 = $0.0245; Snov.io $29.25 / 1,000 = $0.029; Lusha Pro $29.90 / 250 = $0.12; Wiza $0.15-$0.49; RocketReach $80 / 125 = $0.64 per lookup; Apollo $0.02. The market has two bands: database-style tools at 2-3 cents per email and "LinkedIn-extension" tools at 12-65 cents per contact.
- Clay's two-meter design (cheap "actions" plus expensive "data credits" that roll over) is the nearest published model for a product whose cost is partly compute (search/LLM) and partly licensed data.

### Gaps
- Prospeo's own plan prices were not captured. None of these figures was verified on the vendors' own pricing pages.

---

## 3. Research evidence on freemium, usage-based and credit-based pricing, versioning, outcome pricing, and regional pricing

### Takeaway
Independent benchmarks put freemium free-to-paid conversion in the low-to-mid single digits (3-5% "good", 6-8% "great"), well below free-trial conversion; field experiments favour short trials; credit and hybrid (seat plus usage) models became mainstream in 2025-2026; and outcome-based agent pricing has clustered around $0.50-$2 per outcome. Evidence for purchasing-power pricing is almost entirely vendor-published.

### Cited Findings

**Freemium conversion benchmarks (practitioner)**
- Lenny's Newsletter (1,000+ products): 3-5% is a good and 6-8% a great free-to-paid rate for self-serve freemium; 7-9% is good for freemium with an ungated (no-account) experience — [Lenny's Newsletter](https://www.lennysnewsletter.com/p/what-is-a-good-free-to-paid-conversion)
- OpenView 2020 benchmarks: freemium-to-paid converts more than five points below free-trial-to-paid; a secondary summary gives medians of about 7% (freemium) and 14% (free trial) — [OpenView 2020 benchmarks](https://openviewpartners.com/blog/2020-saas-product-benchmarks), [koji summary](https://www.koji.so/visuals/freemium-vs-free-trial-conversion-benchmarks)
- ChartMogul conversion report: median free-to-paid conversion across all products 8% — [ChartMogul](https://chartmogul.com/reports/saas-conversion-report/)

**Academic work**
- Kumar, "Making 'Freemium' Work", Harvard Business Review 92(5), May 2014, pp. 27-29: frames six questions for start-ups considering freemium; attracting new users is one of the chief purposes of the free tier — [HBR](https://hbr.org/2014/05/making-freemium-work), [HBS listing](https://www.hbs.edu/faculty/Pages/item.aspx?num=47297)
- Lee, Kumar and Gupta, "Designing Freemium: Strategic Balancing of Growth and Monetization" is listed as a working paper on Kumar's site — [Vineet Kumar research page](https://vineetkumars.github.io/research.html)
- Gu, Kannan and Ma, "Selling the Premium in Freemium" (Journal of Marketing, 2018), using National Academies Press data: offering several premium levels rather than one raises premium uptake, but exceeding the optimal number of choices hurts — [AMA summary](https://www.ama.org/2018/12/06/winning-the-freemium-to-premium-product-wars/), [Maryland Smith](https://www.rhsmith.umd.edu/research/getting-you-pay-freemium-world)
- Deng, Lambrecht and Liu, "Spillover Effects and Freemium Strategy in the Mobile App Market" (Management Science): estimates spillovers between free and paid versions of the same app; effects are driven by sampling of the free version and improved discovery — [INFORMS](https://pubsonline.informs.org/doi/fpi/10.1287/mnsc.2022.4619), [LBS](https://www.london.edu/faculty-and-research/academic-research/s/spillover-effects-and-freemium-strategy-in-the-mobile-app-market)
- "Design and Evaluation of Optimal Free Trials" (DOI 10.1287/mnsc.2022.4507, Management Science): a SaaS firm randomised new users to 7-, 14- or 30-day trials; the shortest trial maximised acquisition, retention and profitability on average, and a personalised policy beat a uniform 30-day policy by 6.8% on subscriptions — [INFORMS](https://pubsonline.informs.org/doi/10.1287/mnsc.2022.4507), [author PDF](https://faculty.washington.edu/hemay/Free_Trial.pdf). Note: the search summary gave the authors inconsistently; the arXiv version is titled "Design and Evaluation of Personalized Free Trials" — [arXiv 2006.13420](https://arxiv.org/pdf/2006.13420). Verify authorship before citing.
- Zhang and Duan (2025, Frontiers in Psychology): randomised 3-day versus 7-day trials; longer trials raised trial sign-ups and delayed conversion but had no significant effect on immediate conversion — [PMC12217587](https://pmc.ncbi.nlm.nih.gov/articles/PMC12217587/)
- Shapiro and Varian, "Versioning: The Smart Way to Sell Information", HBR 76(6), 1998, pp. 106-114: sell different versions of the same core information tailored to different customer needs to avoid price collapse — [HBR store](https://store.hbr.org/product/versioning-the-smart-way-to-sell-information/98610). The "offer three versions" Goldilocks rule is attributed to them by textbook sources, not confirmed from the article text — [Saylor textbook](https://saylordotorg.github.io/text_developing-new-products-and-services/s07-02-versioning-and-goldilocks-pric.html)
- Related theory: "When Is Versioning Optimal for Information Goods?" (Management Science research note) and "Versioning and Information Dissemination" (Information Systems Research) — [INFORMS mnsc.1070.0773](https://pubsonline.informs.org/doi/fpi/10.1287/mnsc.1070.0773), [INFORMS isre.2017.0763](https://pubsonline.informs.org/doi/fpi/10.1287/isre.2017.0763)

**Usage-based, credit-based and hybrid pricing**
- OpenView 2021 (about 600 SaaS companies): 45% used usage-based pricing, up from 34% in 2020; public usage-based companies grew revenue 29.9% versus 21.7% and had net dollar retention of 120% versus 110% — [OpenView press release](https://www.prnewswire.com/news-releases/usage-based-pricing-adoption-up-32-according-to-new-openview-report-301416075.html), [TechCrunch](https://techcrunch.com/2021/11/04/more-saas-companies-are-shifting-to-usage-based-pricing/)
- Kyle Poyar / Growth Unhinged (via secondary write-ups): credit-based pricing adoption rose 126% year over year in 2025, from 35 to 79 companies in a 240-company cohort; possible 2026 swing back toward simplicity — [Zylos research (secondary)](https://zylos.ai/zh/research/2026-07-02-hybrid-pricing-seat-ux-usage-foundations/), [pricinginnovation substack](https://pricinginnovation.substack.com/p/credit-based-pricing-update)
- Bessemer tracking (via the same secondary source): pure per-seat pricing fell from 21% to 15% of SaaS vendors between 2025 and 2026; hybrid (base fee plus metered or credit overage) rose from 27% to 41% — [Zylos research (secondary)](https://zylos.ai/zh/research/2026-07-02-hybrid-pricing-seat-ux-usage-foundations/)
- Most credit models are hybrids that pair credits with another metric, most often per user; the author advises against defaulting to credits — [pricinginnovation substack](https://pricinginnovation.substack.com/p/emerging-patterns-in-credit-based)
- Examples: Microsoft Copilot Credits $0.01 each pay-as-you-go; GitHub Copilot Business $19 per seat with a shared pool of 1,900 AI credits — [windowsforum](https://windowsforum.com/news/ai-agent-pricing-adds-usage-fees-to-saas-subscriptions-copilot-credits-and-cost-controls.455840/), [revenuewizards](https://revenuewizards.com/blog/ai-pricing-models-credit-costs)

**Outcome-based pricing for agents**
- HubSpot moved Breeze Prospecting Agent to outcome pricing effective 2026-04-14: 100 HubSpot Credits per recommended lead; additional credits $10 per 1,000, so about $1 per recommended lead. Customer Agent: 50 credits (about $0.50) per resolution — [HubSpot announcement (vendor)](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete), [martech.org](https://martech.org/hubspot-moves-to-outcome-based-pricing-for-some-breeze-ai-agents/), [CMSWire](https://www.cmswire.com/digital-experience/hubspot-rolls-out-ai-spend-caps-flexible-billing/)
- Intercom Fin: $0.99 per outcome with a $49 monthly minimum (secondary source only) — [revenuewizards](https://revenuewizards.com/blog/ai-pricing-models-credit-costs)
- Salesforce Agentforce: Flex Credits $500 per 100,000 ($0.005 each), or $2 per conversation, or $125/user/month (secondary source only) — [Vantage Point](https://vantagepoint.io/blog/hs/hubspot-breeze-prospecting-agent-credits-pricing-guide?hs_amp=true)

**Regional / purchasing-power pricing**
- All evidence found is vendor or consultancy content: Paddle's 2022 global pricing study is cited for a roughly 25% conversion lift from local-currency display; a ProfitWell/Price Intelligently figure of about 30% higher growth or revenue from localised pricing is repeated with inconsistent wording; a "nearly 40% ARPU" claim is unsourced — [Paddle blog (vendor)](https://www.paddle.com/blog/price-localization), [Monetizely](https://www.getmonetizely.com/articles/global-saas-pricing-should-you-localize-prices-for-different-regions), [Geotargetly](https://geotargetly.com/blog/pricing-localization-saas)
- RocketReach is reported to charge different prices by country — [sponasales](https://sponasales.com/blog/rocketreach-pricing)

### Inferences
- A defensible planning range for free-to-paid conversion is 3-5%, with 6-8% as an upside case; anything above that needs a trial-style (time-limited) motion rather than a permanent free tier.
- Versioning theory plus Gu-Kannan-Ma supports a small menu (free plus two or three paid tiers), which is what Apollo ships. Apollo's nearly flat per-credit price across tiers suggests it discriminates on features and seat count rather than unit price.
- HubSpot's $1 per recommended lead and Apollo's $0.02 per email are prices for different goods (a qualified, reasoned recommendation versus a raw record). A "verified decision-maker with evidence" is closer to the HubSpot good; pricing it in credits (for example 20-50 credits per verified person on an Apollo-like 2-cent credit) reconciles the two anchors.
- The research on trials suggests that if a free tier is used for sampling, a small one-off allowance of high-value output may do the job of a long or generous free period.

### Gaps
- No Kumar conversion-rate figures were retrieved from the HBR article text. The Dropbox referral analysis in Lee-Kumar-Gupta was not retrieved. Shi, Zhang and Srinivasan (Marketing Science, freemium as optimal strategy) was not found.
- No peer-reviewed study of purchasing-power pricing effects in B2B SaaS was found.
- Primary OpenView, Bessemer, a16z and Growth Unhinged documents on credit and AI pricing were not read; figures are from secondary write-ups.

---

## 4. Licensed data suppliers that could replace the Apollo dependency: data, price, minimums, resale terms, legal posture

### Takeaway
Rentable person-record supply costs roughly $0.0025 (bulk dataset) to $0.28 (small-plan API) per record, against Apollo's $0.02 retail price per email contact, and standard terms at most suppliers either limit use to internal purposes or allow display inside a product while barring resale and competing products. Rights to power a prospecting product are a negotiated item almost everywhere, and LinkedIn's litigation against scrapers (Proxycurl shut down in July 2025; ProAPIs sued in October 2025) is the main supply-side risk for the current Apify-scraper dependency.

### Cited Findings

**People Data Labs (PDL)**
- Billing: Person/Company/IP Enrichment 1 credit per successful match; Person Identify 1 credit per request including no-match — [PDL pricing details (vendor)](https://docs.peopledatalabs.com/docs/pricing-detail)
- Free tier: 100 person-enrichment credits/month — [PDL plan tiers (vendor)](https://docs.peopledatalabs.com/docs/plan-tiers)
- Pro self-serve: about $98/month for 350 person records (about $0.28/record) or $940/year (about $0.224/record; 20% annual discount) — [cleanlist](https://www.cleanlist.ai/blog/2026-09-01-people-data-labs-pricing-guide), [clugtm](https://clugtm.com/blog/2026-09-01-people-data-labs-pricing-guide), [revenueflow](https://www.revenueflow.com/blog/people-data-labs)
- Bulk data/enterprise tier is sales-quoted and annual-only; no public minimum found — [clugtm](https://clugtm.com/blog/2026-09-01-people-data-labs-pricing-guide)
- Licence (per a third-party review): the standard subscription lets you show PDL data to your own customers inside your product, but it is not a resale licence; it bars reselling, giving users programmatic access to a substantial part of the data, and building competing products, and the terms must flow down to your customers — [frontal.so review](https://frontal.so/gtm-apis/enrichment-apis/people-data-labs-api-review)
- An open question raised by another builder: whether PDL's competing-use clause covers any use in a competing product regardless of price — [GitHub issue](https://github.com/singi-labs/sifa-workspace/issues/230)

**Coresignal**
- Self-service API plans from $49/month to $5,000/month; datasets are contract-based from $1,000 — [Coresignal pricing (vendor)](https://coresignal.com/pricing), [apiserpent](https://apiserpent.com/blog/coresignal-pricing-explained)
- Plan allowances conflict between sources: one lists Mini $49 for 2,500 credits, Starter $199 for 12,000, Pro $499 for 35,000, Growth $1,000 for 150,000; another lists $49 for 250 Collect credits and 500 Search credits — [apiserpent](https://apiserpent.com/blog/coresignal-pricing-explained), [ZoomInfo Pipeline (competitor)](https://pipeline.zoominfo.com/sales/coresignal-pricing)
- Credit costs: base employee or company record 10 credits; multi-source company/employee APIs 20 credits per call; credits charged only on successful (HTTP 200) requests; some search requests are free — [Coresignal docs pricing (vendor)](https://docs.coresignal.com/pricing), [Coresignal credits docs (vendor)](https://docs.coresignal.com/api-introduction/credits)
- Freshness: continuous collection from public sources; a Real-time Employee API retrieves data at request time (vendor claim) — [Coresignal FAQ (vendor)](https://docs.coresignal.com/introduction/faq)
- Licence: one version of the MSA grants a "non-exclusive, non-transferable, worldwide, limited license to use for internal business purposes"; another version says the client may create derivative works using the data and license such works to its clients. A third-party review says resale and white-label terms are not public and must be negotiated — [Coresignal MSA (vendor)](https://coresignal.com/coresignal-services-msa/), [Coresignal MSA alt (vendor)](https://coresignal.com/master-service-agreement), [Explorium comparison (competitor)](https://www.explorium.ai/compare/coresignal/)
- Coresignal publishes a compliance statement and describes its source as "professional network data" collected from public web pages — [Coresignal statement on compliance (vendor)](https://coresignal.com/statement-on-compliance/), [Coresignal data transparency (vendor)](https://www.coresignal.com/data-transparency/)

**Crustdata**
- Usage-based credits, no seat fees; people search about 0.03 credits per result (premium fields add 0.1-2.5); people enrichment about 1 credit base, 1-4 typical, up to 9 fully enriched; live (real-time) person enrichment 7 credits; contact enrichment is enterprise-only at 1-5.5 credits per matched person — [Crustdata docs pricing (vendor)](https://docs.crustdata.com/general/pricing), [usagepricing tracker](https://www.usagepricing.com/blueprint/crustdata)
- No dollar price per credit is published; a third-party estimate puts starter API access around $200/month; enterprise starts at four figures per month. The public rate table and a $20 free-credit offer were on the pricing page on 2026-11-16 and removed by 2026-11-24 — [usagepricing change log](https://www.usagepricing.com/blueprint/activity/crustdata-2026-11-24-pricing-page-rate-table-removed), [syncgtm](https://syncgtm.com/blog/crustdata-review)

**Enrich Layer (Proxycurl successor) and NinjaPear**
- LinkedIn sued Proxycurl in January 2025; Proxycurl shut down on 2025-07-04; the resolution requires Proxycurl to permanently delete LinkedIn data obtained through unauthorised means — [LinkedIn newsroom](https://news.linkedin.com/2025/LinkedInWinsLegalBattleToProtectMemberData), [Social Media Today](https://www.socialmediatoday.com/news/linkedin-wins-legal-case-data-scrapers-proxycurl/756101/), [founder's shutdown post](https://nubela.co/blog/goodbye-proxycurl/)
- Enrich Layer is described as the relaunch; one source notes it is unclear whether the new data is built differently — [ZoomInfo Pipeline (competitor)](https://pipeline.zoominfo.com/sales/proxycurl-review)
- Enrich Layer pricing: 35,000 credits at $0.0168/credit; third-party summaries add 350,000 credits at $0.0103 and 2,954,000 at $0.0077; 1-3 credits per found person, 1-10 per found company; pay-as-you-go credits cost several times more; some endpoints bill null results — [Enrich Layer pricing (vendor)](https://enrichlayer.com/pricing), [tomba](https://tomba.io/blog/enrich-layer-pricing-reviews-pros-and-cons), [Enrich Layer cost docs (vendor)](https://enrichlayer.com/docs/knowledge-base/billing/how-api-costs-are-calculated)
- NinjaPear is the Proxycurl founder's follow-on; descriptions differ (competitive-intelligence data company versus a helpdesk that returns lookalike prospects); no pricing found — [founder's post](https://nubela.co/blog/goodbye-proxycurl/)

**Bright Data**
- LinkedIn datasets from $250 per 100,000 records ($2.50 per 1,000); scraper API from $0.75-$1.50 per 1,000 records with volume discounts ($1.00 per 1,000 on a $1,999/month tier per a competitor analysis) — [Bright Data LinkedIn (vendor)](https://brightdata.com/solutions/data-collection/linkedin), [Bright Data blog (vendor)](https://brightdata.com/blog/web-data/best-employee-data-providers), [apiserpent](https://apiserpent.com/blog/brightdata-linkedin-pricing-explained)
- Legal posture: in Meta v. Bright Data (N.D. Cal., 2024-01-23) the court granted Bright Data summary judgment, holding Meta's terms do not cover logged-out scraping of public data; in X Corp v. Bright Data (2024-05-10) the court dismissed X's claims. Both are district-court rulings — [TechCrunch](https://techcrunch.com/2024/01/24/court-rules-in-favor-of-a-web-scraper-bright-data-which-meta-had-used-and-then-sued), [CNBC](https://www.cnbc.com/2024/05/10/elon-musks-x-loses-lawsuit-against-bright-data-over-data-scraping.html), [MoFo analysis](https://www.mofo.com/resources/insights/240604-california-federal-court-holds-x-s-claims)

**LinkedIn enforcement context**
- hiQ v. LinkedIn (2017-2022): courts found hiQ had breached LinkedIn's user agreement; ended in a confidential settlement with no clear rule on which scraping is unlawful — [Bloomberg Law](https://news.bloomberglaw.com/ip-law/linkedin-battles-online-scrapers-in-perpetual-struggle-over-data)
- LinkedIn sued ProAPIs/Netswift in October 2025 alleging industrial-scale scraping through fake accounts; parties reported an agreement in principle in February 2026, to be resolved by stipulated judgment — [Bloomberg Law](https://news.bloomberglaw.com/artificial-intelligence/linkedin-strikes-deal-to-settle-scraping-battle-with-startup), [itnews](https://www.itnews.com.au/news/linkedin-sues-data-scrapers-using-millions-of-fake-site-accounts-620843)

**ZoomInfo, Lusha, Cognism**
- ZoomInfo: Vendr-based median annual contract $33,500 (range about $7,233-$156,053) with 5-10% annual escalator; packages custom-quoted, Teams from $3,000/year; one source lists a self-serve API at $0.38 per data credit after 1,000 free credits — [intentsignal](https://intentsignal.ai/content/zoominfo-pricing), [generect](https://generect.com/blog/zoominfo-api/)
- Cognism: no public price; API access depends on package — [frontal.so](https://frontal.so/gtm-apis/compare/cognism-vs-lusha)
- Lusha: API key reportedly on every plan (see section 2) — [ZoomInfo Pipeline (competitor)](https://pipeline.zoominfo.com/sales/cognism-vs-lusha)

**Company registries and open data**
- GLEIF: full LEI data published as concatenated files three times daily under CC0; API is free with no sign-up — [GLEIF LEI data](https://www.gleif.org/lei-data), [GLEIF API](https://gleif.org/en/lei-data/gleif-api), [GLEIF open data](https://gleif.org/en/about/open-data)
- OpenCorporates: data under the Open Database Licence (share-alike); free API accounts only where the product is itself open share-alike; paid non-share-alike plans Essentials GBP 2,250/year (500 calls/month), Starter GBP 6,600/year (2,500/month), Basic GBP 12,000/year (5,000/month) — [OpenCorporates API reference (vendor)](https://api.opencorporates.com/documentation/API-Reference), [tamozo](https://www.tamozo.com/blog/opencorporates-api), [savvyiq](https://savvyiq.ai/compare/opencorporates)

### Inferences
- Computed per-person-record cost by supplier (list prices, unverified): Bright Data dataset $0.0025; Bright Data scraper API $0.00075-$0.0015; Enrich Layer $0.017-$0.05 at the 35k tier and $0.008-$0.023 at the top tier; Coresignal base record $0.20 on the $49 plan (10 credits x $0.0196) falling to about $0.067 on the $1,000 plan (10 x $0.0067), with multi-source double that; PDL $0.22-$0.28; Clay marketplace $0.05 per data credit; ZoomInfo self-serve API $0.38.
- None of these suppliers supplies verified emails/phones at Apollo's $0.02; the cheap options supply profile/employment data only. Contact data (email, mobile) would be an additional waterfall cost.
- For a product that outputs "verified decision-maker with title evidence" rather than contact reveals, the essential licensed input is a current employment/title record. Bright Data and Enrich Layer are the lowest-cost; Coresignal and PDL have more formal contracts but higher small-volume prices. All four derive at least part of their people data from public professional-network pages, so the LinkedIn-litigation risk is transferred to (not removed by) the supplier; contract indemnities and the supplier's litigation record matter.
- The standard PDL terms (display in product allowed; no resale, no bulk programmatic access, no competing product) are the clearest published template of what a "customer-facing" licence looks like, but a prospecting product may itself be read as a competing product; this needs written confirmation from each supplier.
- Apollo's reseller programme is the only route to keep Apollo data lawfully in a customer-facing product; price is unknown.

### Gaps
- No pricing or licence information was found for Datagma, ContactOut API, Explorium (beyond its marketing comparisons), The Companies API, Diffbot, or India MCA data (official bulk/API access, DIN/director data cost, paid resellers).
- No public minimum annual commitment was found for PDL, Coresignal enterprise, Crustdata or Apollo's reseller programme.
- Supplier coverage by geography (especially India, Southeast Asia, Middle East) and independent freshness tests were not found; all freshness statements are vendor claims.
- Terms of Apify-hosted LinkedIn scrapers and of Serper-type Google-scraping APIs toward resale were not researched.

---

## 5. Cost of web search and LLM calls per verified person

### Takeaway
Official or semi-official search APIs cost about $0.30-$8 per 1,000 queries, and small-model LLM calls cost fractions of a cent per row, so search plus LLM is likely a minor part of per-row cost; licensed person data and the number of candidates examined per verified decision-maker dominate. Google's own Custom Search JSON API is closed to new customers and is discontinued on 2027-01-01.

### Cited Findings
- Brave Search API: about $5 per 1,000 requests ($4 per 1,000 on a lighter answers endpoint); sources conflict on whether a free allowance (2,000 queries/month) still exists or was replaced by a $5 monthly credit in 2026 — [dupple](https://dupple.com/learn/best-search-apis-for-ai-agents), [Brave API (vendor)](https://brave.com/search/api/guides/what-sets-brave-search-api-apart/)
- Exa about $7 per 1,000 standard searches; Tavily about $8 per 1,000 pay-as-you-go (Tavily was acquired by Nebius in February 2026); full-content extraction roughly doubles Exa and Tavily cost — [rework](https://resources.rework.com/tools/ai-data-infra/best-web-search-apis-for-ai-agents-2026), [apicostcalc](https://apicostcalc.com/blog/exa-vs-tavily-vs-serper-vs-brave-web-search-api-cost.html)
- Serper (Google results via scraping): about $1 per 1,000 on the smallest pack, down to about $0.30 at volume; returns snippets, not page text — [dev.to comparison](https://dev.to/team_metabees_4b5127db951/7-cheapest-web-search-apis-for-ai-agents-in-2026-ranked-76m), [toolradar](https://toolradar.com/guides/web-search-api-pricing-for-ai-agents)
- Google Custom Search JSON API: not available to new customers; existing customers only until discontinuation on 2027-01-01; Google's suggested replacements cannot search the entire web — [Google developers (vendor)](https://developers.google.com/custom-search/v1/overview?hl=en), [Brave explainer (vendor)](https://brave.com/learn/google-api-shutdown/), [Programmable Search blog (vendor)](https://programmablesearchengine.googleblog.com/2026/)
- LLM small-model prices: sources conflict on current model names and rates. One aggregator (August 2026) puts the mainstream floor near $0.20 input / $1.20 output per million tokens; a June 2026 guide lists Claude Haiku 4.5 at $1 / $5 per million; Mistral small models listed at $0.10-$0.15 input and $0.10-$0.60 output — [tokencost](https://tokencost.app/blog/llm-api-pricing-spectrum-april-2026), [cloudzero](https://www.cloudzero.com/blog/llm-api-pricing/), [aimultiple](https://aimultiple.com/llm-pricing). Several pages in the results named models I could not confirm; treat all LLM figures as indicative and re-check provider pricing pages.

### Inferences
- Illustrative per-candidate cost (computed from the list prices above; assumptions are mine): 3 search queries at Serper rates = $0.001-$0.003, or at Brave rates = $0.015; one LLM pass of about 5,000 input and 500 output tokens = about $0.0016 at $0.20/$1.20 per million or about $0.0075 at $1/$5; one licensed profile record = $0.001-$0.05 (Bright Data / Enrich Layer) or $0.07-$0.28 (Coresignal / PDL).
- Illustrative per-verified-row cost: if 3 candidates are examined per verified decision-maker, a low-cost stack (Serper-class search, cheapest LLM, Bright Data/Enrich Layer records) lands near $0.02-$0.20 per verified row; a higher-assurance stack (Brave search, Coresignal/PDL records) lands near $0.30-$0.90. The candidate-to-verified ratio is the largest unknown and should be measured from the existing tool's logs.
- Serper-class APIs are themselves Google scrapers; Brave, Exa and Tavily run their own indexes or licensed access. Moving off scraped search raises search cost by roughly 5-25x but it remains cents per row.

### Gaps
- No official LLM pricing page was retrieved; no December 2026 confirmed price for any specific small model.
- Legal status of Google-scraping search APIs (for example litigation involving SerpApi) was not found.
- The owner's actual queries-per-row and candidates-per-verified-row are unknown.

---

## 6. Gross margins in data/sales-intelligence SaaS and the unit economics a free tier plus $49-$119 seat plan needs

### Takeaway
The incumbent benchmark is ZoomInfo at about 87-88% gross margin on owned data; AI-heavy products run much lower (Bessemer: about 25% for the fastest growers and 60% for the steadier group; ICONIQ survey: 45% average in 2025). An Apollo-priced plan built on rented data only works if included volume is sized to a per-row cost budget, which at $49 and a 70-80% margin target is about $10-$15 of cost per seat per month.

### Cited Findings
- ZoomInfo gross margin 88.19% for FY2024 and 87.37% trailing twelve months to September 2025 (S&P-derived, GAAP) — [StockAnalysis](https://stockanalysis.com/stocks/gtm/financials)
- ZoomInfo's CFO said on the Q4 2025 call that new AI-credit products could mean "a point or two of gross margin pressure" — [Motley Fool transcript](https://www.fool.com/earnings/call-transcripts/2026/02/09/zoominfo-gtm-q4-2025-earnings-call-transcript/)
- Bessemer State of AI 2025: "Supernova" AI startups run about 25% gross margin (often negative), "Shooting Stars" about 60% — [Bessemer State of AI 2025](https://www.bvp.com/atlas/the-state-of-ai-2025), [slides](https://www.bvp.com/assets/uploads/2025/08/Final_PDF_State_of_AI_2025_slides_Bessemer_Venture_Partners.pdf)
- a16z (2020): AI company gross margins often 50-60%, with cloud costs 25% or more of revenue — [a16z](https://a16z.com/the-new-business-of-ai-and-how-its-different-from-traditional-software/)
- ICONIQ State of AI (secondary coverage): average AI product gross margin 45% in 2025, with respondents projecting 53% in 2026 and 59% in 2027 — [rework summary](https://resources.rework.com/libraries/ai-startup-growth/ai-vs-saas-gross-margins)
- Apollo's retail anchors for comparison: about $0.02 per credit, 2,500-6,000 credits per seat per month, free tier 75 credits per month (section 1) — [lagrowthmachine](https://lagrowthmachine.com/apollo-pricing/)
- HubSpot's outcome anchor: about $1 per recommended lead (section 3) — [HubSpot (vendor)](https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete)

### Inferences (all computed; assumptions stated)
- Cost budget per seat per month at an 80% gross-margin target, before payment fees: $49 plan = $9.80; $79 = $15.80; $119 = $23.80. At a 70% target: $14.70; $23.70; $35.70. Merchant-of-record fees (about 5% + $0.50, section 7) take a further $2.95 from a $49 charge, so the data-and-compute budget on the $49 plan is nearer $7-$12.
- Included verified rows that budget supports: at $0.05 per verified row, the $49 plan can include roughly 140-240 rows; at $0.10, roughly 70-120; at $0.30, roughly 25-40. The implied retail price per verified decision-maker at $49 is therefore about $0.20-$0.70 on a low-cost stack and $1.20-$2.00 on a high-assurance stack, which brackets HubSpot's $1.
- Apollo-style headline ("2,500 credits") can be kept by denominating in credits: for example 1 verified decision-maker = 20 credits gives 125 rows on a 2,500-credit plan, equal to about $0.39 per row at $49. This keeps the Apollo-like optics while pricing the actual unit near the outcome anchor.
- Free-tier burden: at 4% free-to-paid conversion there are 24 free users per paying user. If each active free user consumes 5 rows a month at $0.10, the free tier costs about $12 per paying user per month, roughly a quarter of a $49 plan. At Apollo's free allowance scaled to this unit (75 credits = 3-4 verified rows) the burden is about $7-$10. A free tier much above 5 rows per month, or one open to disposable-email signups, breaks the $49 plan.
- Abuse controls implied by the above (design inference, not sourced): business-email or card verification for free credits, per-account and per-domain caps, charge only on verified output (as Coresignal and PDL do toward their own customers), no rollover (Apollo) or capped rollover (Clay), and top-ups priced at or above plan rate (Apollo top-ups are $0.015-$0.025 against about $0.02 in-plan).
- Matching Apollo's literal $0.02 per contact is not feasible on rented API data (cheapest rented records with any contractual standing cost about that much before search, LLM, verification, payment fees and free-tier burden); Apollo's margin comes from an owned, contributor-fed database.

### Gaps
- Apollo, Lusha, Cognism and Clay gross margins are not public. ZoomInfo's FY2025 company-reported non-GAAP gross margin was not retrieved.
- No published data on free-tier abuse rates or free-user usage distributions for prospecting tools was found.
- The owner's real per-row cost is not known; the ranges above are scenario arithmetic.

---

## 7. Global self-serve go-to-market: payments, tax, India constraints, PLG metrics

### Takeaway
An India-based company cannot rely on a standard Stripe account (Stripe India is invite-only and card-only for international payments), so a merchant-of-record provider at roughly 4-5% plus $0.40-$0.50 per transaction is the practical default; Lemon Squeezy is reported closed to new sign-ups and winding down.

### Cited Findings
- Stripe India: "We've made the tough decision to temporarily offer our services by invite only in India"; eligible businesses must be registered entities with completed KYC; accounts can accept international payments in 135+ currencies — [Stripe support (vendor)](https://support.stripe.com/questions/accepting-international-payments-from-stripe-accounts-in-india), [Stripe docs (vendor)](https://docs.stripe.com/india-accept-international-payments)
- Third-party (competitor) claims: Stripe India supports international cards only (no SWIFT/ACH/SEPA); fees about 4.3% on international cards plus about 2% currency conversion plus 18% GST on fees — [Skydo (competitor)](https://www.skydo.com/compare/stripe-alternatives), [Xflow (competitor)](https://www.xflowpay.com/blog/stripe-transaction-fees)
- Paddle: 5% + $0.50 per checkout transaction on pay-as-you-go; one source reports an additional 3% non-domestic currency fee — [dupple](https://dupple.com/learn/cheapest-merchant-of-record-platforms), [agentaos](https://agentaos.ai/merchant-of-record-fees)
- Lemon Squeezy: 5% + $0.50; reported closed to new sign-ups since 2026-11-16 and to stop processing payments on 2027-03-31, with Stripe Managed Payments as a migration path (single secondary source; verify) — [LeadWave](https://getleadwave.io/blog/lemon-squeezy-alternatives), [tiun](https://tiun.io/blog/best-merchant-of-record-saas)
- Dodo Payments (India-origin merchant of record): 4% + $0.40 per transaction, plus 1.5% for international payments and 0.5% for subscriptions/usage billing; Creem 3.9% + $0.40 — [Dodo Payments (vendor)](https://dodopayments.com/blogs/top-merchant-of-record-for-saas-india), [Creem (vendor)](https://www.creem.io/blog/best-merchant-of-record-saas-2026)
- PLG benchmarks: see section 3 (free-to-paid 3-5% good, 6-8% great; free trial median about 14% versus freemium about 7% in OpenView 2020; usage-based companies NDR 120% versus 110%) — [Lenny's Newsletter](https://www.lennysnewsletter.com/p/what-is-a-good-free-to-paid-conversion), [OpenView press release](https://www.prnewswire.com/news-releases/usage-based-pricing-adoption-up-32-according-to-new-openview-report-301416075.html)

### Inferences
- Effective merchant-of-record take on a $49 monthly charge (computed): Paddle $2.95 (6.0%); Dodo about $3.34 with international and subscription surcharges (6.8%); these should be included in cost of revenue when sizing credits.
- Because merchant-of-record fees have a fixed component, annual billing (Apollo discounts about 25% for annual) reduces fee drag and funds data commitments up front.

### Gaps
- GST treatment of SaaS exports (zero-rating, Letter of Undertaking), RBI/FEMA realisation rules, and whether Paddle onboards and pays out to India-registered sellers were not confirmed by any retrieved source.
- Regional price points used by comparable tools in India and other lower-income markets were not found, apart from the report that RocketReach prices by country.
