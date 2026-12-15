# India / non-US prospecting market and compliance + platform-risk constraints (state as of Dec 2026)

> Method note for the report writer: findings below come from web-search result summaries gathered on 2026-12-15. Direct page fetches were blocked for `www.apollo.io` and `dev.to` (hosts outside this session's network allowlist), so the Apollo API Terms text and the one APAC match-rate article were NOT read in full. Nothing here is legal advice. Where a claim comes from a vendor or a competitor's blog, that is stated. Items I know from background knowledge but could not source in this session are placed under "Gaps", not "Cited Findings".

## 1. How good is Apollo / ZoomInfo / Lusha / Cognism coverage and accuracy for India, SE Asia, the Middle East and other non-US markets?

### Takeaway
No independent, controlled benchmark of the big four for India/APAC/Middle East was found; the evidence is vendor claims, competitor blogs and individual reviewer reports. Those sources consistently point the same way: emails are usable, but mobile numbers/direct dials and job-title freshness degrade outside the US, and smaller/non-US companies need manual verification.

### Cited Findings
- G2 lists contact-data accuracy as a common Apollo dislike, "especially for mobile numbers and job-title updates" (369 review mentions per the search summary). — [G2 Apollo.io reviews](https://www.g2.com/products/apollo-io/reviews)
- A G2 reviewer working EU, Middle East and India accounts says data accuracy "can sometimes vary, especially for smaller companies or non-US markets, which still requires manual verification"; another G2 reviewer who tested Indian-company data reported about 75-80% accuracy (single-person observation). — [G2 Apollo.io reviews](https://www.g2.com/products/apollo-io/reviews)
- Capterra reviewer: Apollo contact data "wasn't always accurate or up to date", requiring verification of emails/phones before outreach. — [Capterra India, Apollo reviews](https://www.capterra.in/reviews/158696/apollo)
- Demandbase content states that contacts in APAC and the Middle East often lack mobile numbers and that job titles go stale quickly. — [Demandbase](https://www.demandbase.com/?p=61728)
- LeadGenius (vendor) says data from US-centric providers "thins out" across EMEA, LATAM and APAC, especially direct dials. — [LeadGenius](https://www.leadgenius.com/resources/the-7-best-zoominfo-alternatives-for-global-b2b-data-coverage)
- One practitioner article ("The Global Coverage Myth: Why Your Enrichment Stack Returns 15% Match Rates in Asia-Pacific") reports Apollo as good for India, Singapore and ANZ but poor for Japan, and ZoomInfo giving near-identical APAC results at roughly 4x the cost. One author's test, methodology not verified (page could not be fetched). — [dev.to](https://dev.to/zackrag/the-global-coverage-myth-why-your-enrichment-stack-returns-15-match-rates-in-asia-pacific-and-349)
- Competitor-published India figures (treat sceptically): Prospeo's India guide puts Apollo's "India-specific accuracy tested" at 70%; a Prospeo EasyLeadz-vs-Apollo page cites "Apollo users report 40% phone accuracy" and says Apollo's accuracy-assurance refund does not apply to India +91 numbers. — [Prospeo India guide](https://prospeo.io/s/b2b-database-providers-in-india); [Prospeo EasyLeadz vs Apollo](https://prospeo.io/s/easyleadz-vs-apolloio)
- Vendor self-claims: Apollo claims 230M+ contacts and 97% email accuracy via 7-step verification (elsewhere cited as 91%); Lusha and Apollo both claim 98% email accuracy; Lusha publishes 85% US / 86% global phone accuracy. None independent. — [ZoomInfo "Apollo reviews"](https://pipeline.zoominfo.com/sales/apollo-reviews); [ZoomInfo "Apollo vs Cognism"](https://pipeline.zoominfo.com/sales/apollo-vs-cognism); [ZoomInfo "Apollo vs Lusha"](https://pipeline.zoominfo.com/sales/apollo-vs-lusha)
- Cognism positions itself as strongest in Europe/EMEA; Apollo's own blog (a competitor) says Cognism's data is heavily Europe-based with only "some support" for the Middle East and Asia. — [Cognism EMEA data](https://www.cognism.com/emea-b2b-data); [Apollo magazine](https://www.apollo.io/magazine/cognism-alternatives)
- ZoomInfo claims consistent quality across North America, Europe and APAC (vendor claim). — [ZoomInfo EMEA providers](https://pipeline.zoominfo.com/sales/b2b-data-providers-emea)
- A bitscale.ai India guide states Apollo's "enterprise-only pricing makes it hard to justify for India-only use cases" and lists Cognism India pricing from Rs 2,499/month billed yearly ex-GST for 600 credits/year, up to 2 users (vendor blog, list prices "directional"). — [Bitscale](https://bitscale.ai/blogs/b2b-databases-india)

### Inferences
- The gap that is best evidenced is not "India is missing from Apollo" but "India mobile numbers and current titles are unreliable, and small/mid-market firms are thin". That matches the internal tool's design (Apollo for candidates, then title verification against public search results), so title re-verification and phone validation are the defensible value-add.
- Because every published India accuracy figure (40%, 70%, 75-80%) is either a competitor's or a single reviewer's, a product claim about accuracy would need the firm's own measured benchmark on its project data.

### Gaps
- No independent head-to-head test for India, SE Asia or the Gulf was found. No Reddit/practitioner threads were retrieved.
- No data on coverage of Indian mid-market / unlisted / promoter-led companies specifically (percentage of companies missing).
- Nothing specific on South-East Asia country-by-country or on Gulf countries beyond general statements.

## 2. Which India/APAC-focused sales-intelligence or prospecting products exist — positioning, pricing, traction?

### Takeaway
The India-focused field is small and lightly funded: EasyLeadz (direct Indian mobile numbers via a Chrome extension) and Clodura.AI (Pune, all-in-one prospecting, seed-funded) are the clearest local products, alongside registry-data players (Tofler, Zaubacorp, Probe42) and many list-seller "database providers". The one notable India-origin exit is Slintel, acquired by 6sense in 2021. Traction and pricing data are mostly from vendor/competitor pages.

### Cited Findings
- EasyLeadz: India-focused; best known for its Chrome extension "Mr. E" that surfaces direct mobile numbers while browsing LinkedIn or company sites; strength concentrated in Indian direct dials. Pricing per competitor comparisons: Mr. E about $29/month for 40 credits; "Startup" plan about Rs 2,417/month billed yearly; top tier about Rs 36,300/month. No database size or funding found. — [Tomba comparison](https://tomba.io/blog/cloduraai-vs-easyleadz); [Prospeo comparison](https://prospeo.io/s/cloduraai-vs-easyleadz)
- Clodura.AI: Pune-based; bundles prospecting, sequences and intent data. Claimed scale conflicts between listings (600M contacts and 12M direct dials on AppSumo vs 120M+ direct dials on G2). G2 pricing: Free Forever $0; "Max" $99/month. Dealroom lists a $2.0M seed; YourStory (March 2025) reported it was preparing a Series A. — [YourStory](https://yourstory.com/2025/03/pune-startup-clodura-ai-driving-innovation-sales-prospecting); [G2 pricing](https://www.g2.com/products/clodura-ai/pricing); [Dealroom](https://app.dealroom.co/companies/clodura_1); [AppSumo](https://appsumo.com/products/cloduraai/)
- Slintel / 6sense: Slintel (founded 2016 by Deepak Anchala and Rahul Bhattacharya; offices in California and Bengaluru; backed by Accel and Sequoia Capital India) was acquired by 6sense in October 2021; terms undisclosed. — [Inc42](https://inc42.com/?p=265697); [Chambers / Link Legal](https://chambers.com/articles/link-legal-advised-slintel-inc-in-its-acquisition-by-6sense-through-a-2-step-merger-process)
- Registry-based company data: Tofler structures MCA21 data into a searchable interface (report prices roughly Rs 399-1,499 and API plans roughly $99-499/month, both marked unverified by the source); Zaubacorp offers free-tier browsing of company and director data; Probe42 combines MCA21 with court records, GST registration and NCLT data and does not publish standard prices. — [BusinessDataGuide](https://businessdataguide.com/blog/comparisons/india-company-data-suppliers-buyers-guide)
- Direct MCA21 API access is described as limited to government/regulated integrations; a 2022 report said the ministry planned to monetise the company database. — [CompanyData MCA API](https://companydata.com/mca-api/); [Hindustan Times via PressReader](https://www.pressreader.com/india/hindustan-times-st-noida/20220426/282140704939491)
- Many Apify actors already resell MCA company master / CIN / director data, including one advertising director "Email & Phone Leads", priced per 1,000 records. — [Apify MCA actor](https://apify.com/thirdwatch/mca-india-scraper); [Apify director scraper](https://apify.com/factden/mca-company-director-scraper)
- Dun & Bradstreet India markets Hoovers as a B2B database provider in India. — [D&B India](https://www.dnb.co.in/hoovers-b2b/b2b-database-provider)
- Other tools named in India comparison guides with entry prices: Adapt.io from $34/month; Tomba from $49/month; Bitscale (waterfall enrichment) $349/month for 15,000 credits. All from vendor-authored guides. — [Tomba India guide](https://tomba.io/blog/b2b-database-providers-in-india); [Bitscale](https://bitscale.ai/blogs/b2b-databases-india)
- A long tail of static-list "database providers" sells through IndiaMART classifieds and similar listings. — [IndiaMART data provider category](https://m.indiamart.com/impcat/data-provider.html)

### Inferences
- No India-focused product was found that does what the internal tool does (account list + ICP in, verified decision-makers out, with title verification). Local products are either contact-reveal extensions (EasyLeadz), generic global-style databases (Clodura), or company-registry lookups (Tofler/Zauba/Probe42).
- EasyLeadz's whole positioning (Indian mobile numbers) confirms that phone data is the commercially valued gap in India.

### Gaps
- No findings in this session for Ampliz, BizKonnect, SalesIntel (India research operations), Lusha India usage, LeadSquared add-ons, Saleshandy, Smartlead, Zoho offerings, Tracxn or The Company Check: searches returned nothing usable.
- No verified revenue, customer counts or funding for EasyLeadz; no Indian business-press traction data beyond Clodura and Slintel.
- Official pricing pages were not checked; all prices are third-party listings.

## 3. What is distinctive about Indian B2B prospecting?

### Takeaway
Sourced evidence supports the channel differences (WhatsApp and phone matter far more than in the US; email infrastructure is patchier) and the availability of a public company/director registry (MCA, CIN, DIN). Evidence on title conventions and promoter-led buying was not found in this session.

### Cited Findings
- An Indian B2B agency reports 40-60% response on warm WhatsApp messages versus 3-8% cold-email replies to the same contacts (self-reported). — [Modern Inbound](https://moderninbound.com/blog/whatsapp-outreach-vs-cold-email-for-indian-b2b)
- Cold WhatsApp is contested: one source says teams replacing cold email with cold WhatsApp get numbers blocked within 72 hours; another vendor cites 2% reply for generic and 4-6% for personalised cold WhatsApp; a vendor reports adding a WhatsApp follow-up after two emails lifted total response from 8% to 19%. All vendor figures. — [Modern Inbound](https://moderninbound.com/blog/whatsapp-outreach-vs-cold-email-for-indian-b2b); [Rasayel](https://learn.rasayel.io/en/blog/whatsapp-email-for-outreach/)
- Lemlist says starting cold on WhatsApp gets you "blocked, not booked" in most markets, with Brazil and India named as exceptions. — [lemlist](https://www.lemlist.com/blog/whatsapp-sms-automation-in-b2b-sales-when-to-use-them-and-when-not-to)
- Many Indian decision-makers use Rediffmail, Yahoo India, or company mail servers with conservative spam filters, which hurts cold-email deliverability. — [Vedain](https://vedain.com/blog/cold-email-best-practices-for-b2b-sales-teams-in-india-a-2026-playbook)
- Company master data and director data (CIN, directors, charges) from the MCA registry is widely repackaged by third parties. — [BusinessDataGuide](https://businessdataguide.com/blog/comparisons/india-company-data-suppliers-buyers-guide); [Apify MCA actor](https://apify.com/thirdwatch/mca-india-scraper)
- Under DPDP Act s.3(c)(ii), data made public by a person "under a legal obligation to make it publicly available" is outside the Act, which is the limb commentators associate with statutory registries. — [law.asia](https://law.asia/publicly-available-data-dpdpa/)

### Inferences
- Since phone/WhatsApp are the working channels and are also the most regulated (TRAI) and least covered by global databases, a product for India has to treat verified mobile numbers and DND status as first-class data, not an add-on.
- MCA/DIN director data is a legally cleaner seed for promoter/director identification than LinkedIn scraping, though it gives directors, not functional heads (IT, HR, finance).

### Gaps
- No source found on Indian title conventions (GM/DGM/AVP/"Head - IT"), promoter-led decision-making, or group-company/conglomerate structures and how they break ICP title filters. These are the firm's own practitioner knowledge and are unsourced here.
- No independent (non-vendor) benchmark of channel response rates in India.

## 4. Size and growth of India's lead-generation / sales-intelligence / outsourced SDR market; how many potential buyers?

### Takeaway
The only clean India figure is Grand View Research's sales-intelligence estimate (about $265M in 2026, about 18% CAGR to 2035). No dedicated sizing exists for Indian lead-gen services or outsourced SDR; directory counts suggest a few hundred to a few thousand agencies.

### Cited Findings
- India sales-intelligence market: $265.1M revenue in 2026, projected $1,187.0M by 2035 (about 18.1% CAGR 2027-2035). — [Grand View Research](https://www.grandviewresearch.com/horizon/outlook/sales-intelligence-market/india)
- India AI SDR market: about $81M in 2025 with a 36.6% CAGR (narrow niche). — [MarketsandMarkets](https://www.marketsandmarkets.com/Market-Reports/geography/ai-sdr-market/India)
- Global lead-generation solutions: $6.8B in 2026 to $17.97B by 2035 (11.4% CAGR) per MarkWide; Lucintel gives $9.7B by 2031 at 17.2% CAGR. Estimates conflict. — [MarkWide Research](https://markwideresearch.com/lead-generation-solutions-market); [Lucintel](https://www.lucintel.com/lead-generation-solution-market-in-india.aspx)
- India CRM marketing services market: 11.59% CAGR over 2026-2031. — [Mordor Intelligence](https://www.mordorintelligence.com/industry-reports/india-crm-marketing-services-market)
- Agency counts: Clutch lists 270 lead-generation companies in India, 354 for B2B lead qualification and 101 demand-generation agencies; TechBehemoths lists 115 B2B lead-gen companies; an Outsource Accelerator guide headline references "4,000 firms". — [Clutch lead generation India](https://clutch.co/in/call-centers/lead-generation); [Clutch lead qualification](https://clutch.co/in/call-centers/lead-qualification); [Clutch demand generation](https://clutch.co/in/agencies/demand-generation-marketing); [TechBehemoths](https://techbehemoths.com/companies/b2b-lead-generation/india); [Outsource Accelerator](https://www.outsourceaccelerator.com/guide/top-lead-generation-companies-in-india)
- India BPO market estimates vary widely by scope: $49.87B growing to $139.35B by 2033 (Astute Analytica, front-office services 51.33% share) versus $8.8B in 2025 (Outsource Accelerator headline). — [Astute Analytica](https://www.astuteanalytica.com/industry-report/india-business-process-outsourcing-bpo-services-market); [Outsource Accelerator news](https://news.outsourceaccelerator.com/?p=47430)
- A Go4Customer blog notes India lead-gen sizes are usually folded into broader digital-marketing reports. — [Go4Customer](https://go4customer.com/blog/lead-generation/lead-generation-services-in-india-market-dynamics-key-strategies-and-the-ai-revolution)

### Inferences
- A defensible addressable-buyer count for an agency-focused product is in the low hundreds of listed firms (Clutch/TechBehemoths), with a long unlisted tail; the "4,000 firms" figure is unverified and should not be quoted without checking what it counts.
- Market-research figures here are syndicated-report estimates with opaque methods; use them as order-of-magnitude only.

### Gaps
- No sizing for outsourced SDR / appointment setting in India, and no count of BPO research teams.
- The "4,000 firms" figure's meaning was not verified.

## 5. Legal: DPDP Act 2023 and Rules, GDPR, CCPA/CPRA, CAN-SPAM, TRAI/DND

### Takeaway
India's DPDP regime is now notified and phasing in: Rules notified 13/14 November 2025, Consent Manager provisions from November 2026, and the substantive obligations (notice, consent, security, rights) from about 13 May 2027. The Act excludes personal data the individual "made or caused to be made publicly available", but commentators call that carve-out unclear and the government has said scraping remains regulated. For calls, TRAI's 2025 amendment bans telemarketing from ordinary 10-digit numbers.

### Cited Findings
**DPDP Act and Rules**
- The DPDP Rules 2025 were notified in November 2025 (gazette dated 13 November; PIB says 14 November) with phased implementation over 18 months to about 12-13 May 2027. — [AZB & Partners](https://www.azbpartners.com/bank/update-indias-digital-personal-data-protection-framework-comes-into-effect/); [PIB explainer](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf); [YourStory](https://yourstory.com/2025/11/digital-personal-data-protection-dpdp-rules-2025-rollout-over-18-months)
- Phases: immediately (13 Nov 2025) Rules 1, 2 and 17-21 (definitions, Data Protection Board set-up); November 2026 Rule 4 (Consent Manager registration); May 2027 Rules 3, 5-16, 22, 23 (substantive data-fiduciary obligations). — [AZB & Partners](https://www.azbpartners.com/bank/update-indias-digital-personal-data-protection-framework-comes-into-effect/); [Mondaq / HSA Advocates](https://www.mondaq.com/india/data-protection/1708434/operationalising-indias-data-protection-regime-analysing-the-newly-notified-dpdp-rules-2025)
- News reports after notification indicated the government may consider a shorter enforcement timeline for certain companies. — [Chambers](https://chambers.com/articles/s-r-data-india-s-digital-personal-data-protection-regime-takes-effect)
- Section 3(c)(ii): the Act does not apply to personal data made or caused to be made publicly available by the Data Principal, or by another person under a legal obligation to make it public. — [dpdpa.com section 3](https://dpdpa.com/dpdpa2023/chapter-1/section3.html); [India Briefing](https://www.india-briefing.com/news/india-dpdp-act-publicly-available-personal-data-46899.html/)
- Commentators say the exemption is unclear: it is unqualified on its face, and it is ambiguous what "causing" data to be made public entails. — [law.asia](https://law.asia/publicly-available-data-dpdpa/); [Law School Policy Review, Jan 2026](https://lawschoolpolicyreview.com/2026/01/13/publicly-available-data-under-the-dpdp-act-the-limits-of-exemptions-in-ai-driven-processing/)
- In August 2024 the MeitY Minister of State told the Rajya Sabha that scraping publicly available user data remains subject to the IT Act and rules; scraping outside DPDP can still raise IP, breach-of-contract or unauthorised-access exposure under other laws. — [IAPP](https://iapp.org/news/a/scraping-public-data-in-india-innovation-enabler-or-privacy-threat-); [law.asia scraping](https://law.asia/india-data-scraping-regulation/)
- Penalties (maximums, "may extend to"): up to Rs 250 crore for failing to maintain reasonable security safeguards (s.8(5)); up to Rs 200 crore for breach-notification and children's-data failures; a residual band up to Rs 50 crore for most other contraventions. — [PIB explainer](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf); [Business Standard](https://www.business-standard.com/economy/analysis/privacy-and-penalty-managing-business-with-new-data-protection-law-123082000306_1.html); [Schedule text](https://dpdpa.com/theschedule.html)
- Claims of penalties doubling to Rs 500 crore or of turnover-percentage fines are described as having no basis in the Act. — [Konfirmity](https://www.konfirmity.com/blog/dpdp-penalties)

**TRAI / calls**
- TRAI amended the TCCCPR 2018 on 12 February 2025: commercial communications must come from designated headers/number series; ordinary 10-digit numbers may not be used for telemarketing. 140 series stays for promotional calls; the new 1600 series is for transactional/service calls. — [TRAI Press Release 11/2025](https://cms.trai.gov.in/sites/default/files/2025-02/PR_No.11of2025.pdf); [Saraf & Partners](https://sarafpartners.com/?p=31162)
- Reported penalties: fines of Rs 2 lakh to Rs 10 lakh on access providers; reported 15-day outgoing-service suspension for first-time violating senders (second item not verified against the regulation). — [India TV](https://www.indiatvnews.com/technology/news/trai-new-rules-promotional-calls-sms-to-have-standardised-identifiers-fines-increased-for-violations-2025-02-17-976560); [Kashmir Monitor](https://www.thekashmirmonitor.net/major-relief-from-spam-calls-trai-bans-10-digit-numbers-for-telemarketing)
- IndiaMART challenged the amendment's applicability to business-to-business outreach calls (outcome not found). — [Bar & Bench](https://www.barandbench.com/view-point/trais-crackdown-on-spam-calls-and-ai-driven-telemarketing)
- 2026: a draft Third Amendment was issued for consultation on 13 March 2026; a further amendment was reported on 18 September 2026 (not verified against TRAI text). — [TRAI Press Release 119/2026](https://www.trai.gov.in/sites/default/files/2026-09/PR_No119of2026.pdf); [Indian Television](https://indiantelevision.com/regulators/trai-tightens-anti-spam-rules-with-ai-based-enforcement/)

**GDPR / UK**
- Cognism states it processes B2B data under legitimate interest (Art. 6(1)(f)) and has done a legitimate-interest assessment, balancing test, transfer impact assessment and DPIA with external counsel. Its own guidance adds that legitimate interest can be overridden by the prospect's objection, cannot be a default basis, and that PECR (not GDPR) governs marketing calls and emails in the UK. — [Cognism compliance](https://cognism.com/compliance); [Cognism legitimate-interest guide](https://cognism.com/blog/legitimate-interest-gdpr-b2b-marketers-guide?hsLang=de); [Cognism cold calling under GDPR](https://cognism.com/blog/can-you-still-cold-call-under-gdpr)

**CCPA/CPRA**
- The CCPA's B2B (business-contact) and employee exemptions expired on 1 January 2023; business contacts of covered businesses have access, deletion, correction and opt-out rights. An extension bill (AB 1102) was not enacted. — [Morgan Lewis](https://www.morganlewis.com/pubs/2022/10/california-consumer-privacy-act-employee-and-b2b-exemptions-expire-january-1-2023); [Katten](https://katten.com/insights/advisories/california-consumer-privacy-acts-employee-and-b2b-exemptions-to-expire-on-january-1-2023); [Arnold & Porter](https://www.arnoldporter.com/en/perspectives/advisories/2023/01/january-1-2023-expiration-of-employee-and-b2b)

### Inferences
- For Indian prospects, the tool's reliance on "public" LinkedIn data is not a safe harbour: the s.3(c)(ii) carve-out plausibly covers what a person posted about themselves, but mobile numbers and emails compiled from third-party databases are much harder to describe as "made public by the data principal". This is my reading of the commentary, not a settled position.
- The practical deadline is May 2027: a product launched in 2026-27 should be designed for notice/consent/deletion handling from the start rather than retrofitted.
- Outbound calling to Indian mobiles from regular 10-digit numbers is the nearest-term regulatory exposure for the firm's clients, independent of data-protection law.
- US fleet-company projects bring CCPA rights (for California contacts) and US email rules into scope for the same product.

### Gaps
- CAN-SPAM: no source retrieved in this session. From background knowledge (unverified here): it applies to B2B email, is opt-out based, requires accurate headers, a physical address and honouring opt-outs within 10 business days, with per-email civil penalties in the tens of thousands of dollars; see the FTC's CAN-SPAM compliance guide.
- California Delete Act / data-broker registration and the DROP deletion platform (relevant if the product sells personal data of Californians): not sourced in this session.
- GDPR: no regulator source (ICO, EDPB) was retrieved; the legitimate-interest position above is Cognism's own description. Art. 14 notice duties for indirectly collected data and country-level rules on B2B cold email (e.g. Germany) were not researched.
- No DPDP enforcement action or case law testing the public-data exclusion was found; whether a prospecting vendor is a "data fiduciary" for B2B contact data was not addressed by any source found.
- Exact TRAI penalty schedule and how DND preference applies to B2B calls were not confirmed from regulation text.
- Middle East laws (UAE PDPL, Saudi PDPL) and Singapore PDPA/DNC were not researched.

## 6. Platform risk: LinkedIn enforcement, Apollo API terms, search-API terms, safer approaches

### Takeaway
LinkedIn's enforcement escalated sharply in 2025: it sued Proxycurl (which shut down in July 2025 under a permanent injunction), sued ProAPIs, and removed the Apollo.io and Seamless.AI company pages in March 2025. US case law says scraping public pages is not a CFAA violation but can be a breach of contract, with the risk concentrated on logged-in/fake-account scraping. Apollo's own guidance says powering a customer-facing product or reselling its data needs a separate agreement.

### Cited Findings
**LinkedIn litigation and enforcement**
- hiQ v. LinkedIn ended in December 2022 with a consent judgment: permanent injunction against scraping, deletion of scraped data/code, and a $500,000 judgment. In November 2022 the district court had granted LinkedIn summary judgment that hiQ breached the User Agreement through automated scraping and using fake accounts. Commentators' reading: scraping public sites is not a CFAA violation but creates breach-of-contract and tort risk. — [Proskauer](https://newmedialaw.proskauer.com/2022/12/08/hiq-and-linkedin-reach-proposed-settlement-in-landmark-scraping-case/); [Morgan Lewis](https://www.morganlewis.com/blogs/sourcingatmorganlewis/2022/12/linkedin-v-hiq-landmark-data-scraping-suit-provides-guidance-to-data-scrapers-and-web-operators)
- Meta v. Bright Data (N.D. Cal., January 2024): summary judgment for Bright Data because it "only engaged in logged-out scraping of public data" and so did not breach Meta's terms; Meta dropped the case in February 2024. Single district-court ruling, not binding precedent. — [TechCrunch ruling](https://techcrunch.com/2024/01/24/court-rules-in-favor-of-a-web-scraper-bright-data-which-meta-had-used-and-then-sued); [TechCrunch dismissal](https://techcrunch.com/2024/02/26/meta-drops-lawsuit-against-web-scraping-firm-bright-data-that-sold-millions-of-instagram-records/); [Farella Braun + Martel](https://www.fbm.com/technology/publications/major-decision-affects-law-of-scraping-and-online-data-collection-meta-platforms-v-bright-data/)
- LinkedIn sued Proxycurl in January 2025; Proxycurl shut down on 4 July 2025 (confirmed by its CEO); the case ended with a court-entered permanent injunction requiring deletion of all LinkedIn data obtained by unauthorised means. — [LinkedIn newsroom, suit](https://news.linkedin.com/2025/linkedin-takes-legal-action-to-defend-member-privacy); [LinkedIn newsroom, outcome](https://news.linkedin.com/2025/LinkedInWinsLegalBattleToProtectMemberData); [Proxycurl farewell post](https://nubela.co/blog/goodbye-proxycurl/); [Social Media Today](https://www.socialmediatoday.com/news/linkedin-wins-legal-case-data-scrapers-proxycurl/756101/)
- LinkedIn also sued ProAPIs, alleging millions of fake accounts were used to scrape; parties were exploring early resolution per a December filing. — [Bloomberg Law](https://news.bloomberglaw.com/artificial-intelligence/linkedins-war-against-bot-scrapers-ramps-up-as-ai-gets-smarter); [SC World](https://www.scworld.com/brief/proapis-sued-by-linkedin-over-alleged-massive-data-scraping-operation)
- On about 6-7 March 2025 the LinkedIn company pages of Apollo.io and Seamless.AI disappeared. LinkedIn gave no public explanation; reports tie it to scraping/User Agreement violations. Apollo said it was engaging with LinkedIn. — [MarTech](https://martech.org/a-pair-of-lead-gen-providers-have-disappeared-from-linkedin/); [LeadGenius](https://www.leadgenius.com/resources/linkedins-crackdown-on-data-scrapers-why-apollo-io-and-seamless-ai-were-targeted--and-whos-next)
- Later status: Apollo's page was restored and is active; a July 2026 LeadGenius update says a current official Seamless.AI page was not readily discoverable. Neither removal shut the companies down. — [Salesmotion](https://salesmotion.io/blog/linkedin-removed-apollo-brand-page-2025-alternatives); [LeadGenius 2026 update](https://www.leadgenius.com/resources/linkedins-b2b-data-crackdown-what-changed-by-2026)
- LinkedIn User Agreement section 8.2 is the provision most cited as prohibiting automated collection, public or not. — [Unipile](https://www.unipile.com/is-linkedin-scraping-legal/)

**Apify actors**
- "No cookies / no login" LinkedIn actors on Apify (profile, post, comment and reaction extractors) carry publisher disclaimers that users are solely responsible for compliance. No cease-and-desist or enforcement action against Apify or its LinkedIn actors was found. — [Apify actor listing](https://apify.com/unseenuser/linkedin-profile); [Apify post/reaction actor](https://apify.com/unseenuser/linkedin-post-comment-reaction-extractor-no-cookies?fpr=data)
- A practitioner forum view: using Apify does not remove the user's terms-of-service exposure. — [n8n community](https://community.n8n.io/t/linkedin-scraping-legal-aspects/128349)

**Apollo API terms**
- Apollo's API Terms govern API and key use and sit alongside any Order Form / Master Data Services Agreement. — [Apollo API Terms](https://www.apollo.io/terms/api)
- Apollo's own article says that powering a customer-facing product, sharing data with customers, or reselling data requires a separate agreement with custom pricing, and that the API terms require authorisation for product/service integrations. — [Apollo Insights](https://www.apollo.io/insights/how-can-i-use-the-apollo-api-as-a-data-source-for-my-own-application)
- Apollo runs a separate Integration Partner Agreement with its own licence restrictions. — [Apollo partner agreement](https://www.apollo.io/terms/technology-partner-program)
- Explorium (competitor blog) claims most B2B data API terms restrict resale by default. — [Explorium](https://www.explorium.ai/blog/data-for-gtm/b2b-data-api-resale-rights-licensing-what-product-builders-need-to-know-now-in-2026.md)

**Search APIs**
- Google sued SerpApi in December 2025 (Google LLC v. SerpApi, N.D. Cal., 5:25-cv-10826) under the DMCA for circumventing "SearchGuard" to scrape and resell search results; SerpApi denies the claims. Reddit filed a similar suit against SerpApi and others earlier in 2025. — [Google blog](https://blog.google/technology/safety-security/serpapi-lawsuit/); [IPWatchdog](https://ipwatchdog.com/2025/12/26/google-sues-serpapi-parasitic-scraping-circumvention-protection-measures/); [The Register, Feb 2026](https://www.theregister.com/2026/02/21/serpapi_google_scraping_lawsuit/)
- One blog says the case was dismissed, without a date or docket citation; other reports show it active. Status unresolved. — [Silktide](https://silktide.com/blog/serpapi-vs-google-lawsuit/); contradicted by [MediaPost](https://www.mediapost.com/publications/article/414143/google-battles-serpapi-over-scraping.html)

**Licensed / "safer" providers**
- After Proxycurl, People Data Labs is described as the most direct replacement (ISO 27001, SOC 2 Type 2); Coresignal describes multi-source aggregation from 15+ public web sources and claims EWDCI-certified ethical collection. Self-reported vendor claims relayed by a ZoomInfo page. — [ZoomInfo Proxycurl alternatives](https://pipeline.zoominfo.com/sales/proxycurl-alternatives)
- Bright Data markets itself as a Proxycurl alternative and won the logged-out-scraping ruling against Meta. — [Bright Data](https://brightdata.com/blog/web-data/proxycurl-alternatives); [TechCrunch](https://techcrunch.com/2024/01/24/court-rules-in-favor-of-a-web-scraper-bright-data-which-meta-had-used-and-then-sued)

### Inferences
- The tool has three distinct exposure points, in descending order of seriousness: (1) Apollo API data flowing into a product sold to third parties, which Apollo's own guidance says needs a separate agreement; (2) LinkedIn activity checks via Apify actors, which is scraping LinkedIn by proxy and is the pattern LinkedIn litigated against in 2025; (3) Serper-type SERP APIs, which are themselves Google scrapers and now carry supplier-continuity risk from the SerpApi suit. Brave's and Tavily's own-index/official APIs look structurally safer than Google-scraping APIs, but their terms were not checked.
- Verifying titles from search-engine snippets of public LinkedIn pages is lower risk than fetching LinkedIn pages directly, because the tool never touches LinkedIn; this follows the logged-out/public logic of Meta v. Bright Data, but no source addresses snippet use specifically.
- An agency running the tool internally is in a different position from a vendor selling it: resale/redistribution clauses and "customer-facing product" clauses are triggered by productisation, not by internal use.
- The Proxycurl outcome shows that a small vendor cannot afford to litigate even an arguable position; platform risk is an existential business risk more than a legal-merits question.

### Gaps
- Apollo API Terms section text (restrictions, caching, termination) was NOT read: `www.apollo.io` is outside this session's network allowlist. The exact wording must be checked before relying on any of this.
- Terms of Serper, Tavily and Brave Search APIs (storage, redistribution, commercial use) were not found.
- Apify's own platform terms and any policy on LinkedIn actors were not found.
- Whether PDL, Coresignal or Bright Data permit resale/embedding in a product, and how their LinkedIn-derived data would fare if challenged, was not found; none is known to hold a LinkedIn licence.
- No source found on user-consented browser extensions as a "safer" pattern; note LinkedIn's 2025 actions targeted extension-based vendors (Apollo, Seamless), which cuts against that assumption.
- Current LinkedIn User Agreement text was not read directly.

## 7. How have competitors handled compliance as a selling point?

### Takeaway
Cognism is the clearest example: it sells "compliant-first data" built on documented legitimate-interest assessments, do-not-call scrubbing and security certifications, and uses it to differentiate from US-centric rivals in EMEA. Licensed-data vendors similarly lead with certifications after the Proxycurl shutdown.

### Cited Findings
- Cognism brands its offer "Compliant-first data" and says it has completed a legitimate-interest assessment, balancing tests, a transfer impact assessment and a DPIA with external counsel. — [Cognism compliance](https://cognism.com/compliance)
- Cognism hides Do-Not-Call numbers by default with per-country admin controls, and scrubs mobile numbers against UK TPS/CTPS and other DNC lists. — [Cognism DNC scrubbing](https://www.cognism.com/blog/dnc-scrubbing); [Simple Analytics review](https://www.simpleanalytics.com/is-gdpr-compliant/cognism)
- Cognism holds ISO 27001, ISO 27701 and SOC 2 certifications per a third-party review. — [Simple Analytics review](https://www.simpleanalytics.com/is-gdpr-compliant/cognism)
- Cognism publishes buyer education on GDPR, PECR and cold calling as content marketing. — [Cognism B2B data compliance guide](https://cognism.com/blog/b2b-data-compliance-guide); [Cognism cold calling under GDPR](https://cognism.com/blog/can-you-still-cold-call-under-gdpr)
- After Proxycurl, PDL and Coresignal are positioned on certifications (ISO 27001, SOC 2 Type 2, EWDCI). — [ZoomInfo Proxycurl alternatives](https://pipeline.zoominfo.com/sales/proxycurl-alternatives)
- Vendors used LinkedIn's 2025 crackdown as a marketing hook against Apollo and Seamless. — [LeadGenius](https://www.leadgenius.com/resources/linkedins-crackdown-on-data-scrapers-why-apollo-io-and-seamless-ai-were-targeted--and-whos-next); [Salesmotion](https://salesmotion.io/blog/linkedin-removed-apollo-brand-page-2025-alternatives)

### Inferences
- No India-focused vendor was found marketing DPDP readiness or TRAI DND scrubbing. With DPDP obligations landing in May 2027 and phone-first outreach, an India equivalent of Cognism's playbook (DND-scrubbed numbers, documented sourcing, deletion handling) is an open positioning slot. This rests on absence of evidence in a limited search.

### Gaps
- No evidence on whether compliance positioning measurably wins deals, or on how Indian buyers (agencies, BPO research teams) weigh it against price.
- Compliance messaging of EasyLeadz, Clodura, Lusha and ZoomInfo was not checked.
