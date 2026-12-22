# Job-title understanding: normalisation, occupation classification, seniority/function inference, multilingual matching

> **Method note (read first).** Direct page fetching was blocked in this session for arxiv.org, huggingface.co and talentclef.github.io (only github.com resolved). Apart from two GitHub pages that were fetched directly (the IPOD repository and the TalentCLEF evaluation-script repository), **every finding below rests on search-result snippets, not on a full read of the paper**. Numbers are quoted exactly as the snippets gave them; where a snippet was truncated or two sources disagree, that is stated. Anything I could only recall from memory and could not confirm by search is placed under "Gaps", never under "Cited Findings". Material from vendors or blogs is labelled **[vendor]** or **[blog]**; patents are labelled **[patent]**.

---

## 1. Which papers address job title normalisation / classification?

### Takeaway
The field has converged on one recipe: a small sentence-encoder (about 110M parameters) trained contrastively so that a job title lands near the skills, descriptions or taxonomy labels that go with it, then nearest-neighbour search against a fixed label set. The lineage Carotene (2015) -> Job2Vec (2020) -> JobBERT (2021) -> Zbib et al. / "Doc2Vec-skill" (2022) -> VacancySBERT (2023) -> JobBERT V2 / ConTeXT-match (2025) -> JobBERT-V3 and the TalentCLEF shared task (2025-2026) is confirmed; almost all of it targets *occupation* similarity, not seniority or buying authority.

### Cited Findings

**Foundational, classifier-based**
- **Carotene** — "Carotene: A Job Title Classification System for the Online Recruitment Domain", 2015 IEEE conference paper, CareerBuilder. Semi-supervised system in production at CareerBuilder; coarse-then-fine classifier cascade plus a clustering-based component that *discovers* the title taxonomy from data. — [AMiner record](https://www.aminer.org/pub/573697226e3b12023e614b02/carotene-a-job-title-classification-system-for-the-online-recruitment-domain)
- A later description states Carotene used a taxonomy of over 4k job titles with a hierarchical SVM-kNN cascade, and that "the same task was more recently solved by DeepCarotene, using an end-to-end deep convolutional" model (snippet truncated). — [JobBERT paper, arXiv 2109.09605](https://arxiv.org/pdf/2109.09605)
- "Semantic Similarity Strategies for Job Title Classification" (CareerBuilder researchers, arXiv 2016) reports experiments to improve the in-house Carotene classifier. — [arXiv 1609.06268](https://arxiv.org/pdf/1609.06268)
- "Hierarchical Job Classification with Similarity Graph Integration" (CareerBuilder, arXiv July 2025) continues this line. — [arXiv 2507.09949](https://arxiv.org/abs/2507.09949v1)
- **[blog]** ZipRecruiter engineering: "Classifying Job Titles With Noisy Labels Using REINFORCE". — [ZipRecruiter blog](https://www.ziprecruiter.com/blog/classifying-job-titles-at-ziprecruiter)

**Representation learning, pre-transformer**
- **Job2Vec** — "Job2Vec: Job Title Benchmarking with Collective Multi-View Representation Learning", Zhang et al., arXiv September 2020. Frames title benchmarking (deciding which titles at different companies are equivalent) as link prediction on a job graph; learns one representation from four views: graph structure, semantics, job-transition balance, job-transition duration. Motivated by "subjective and non-standard naming conventions for the same position". — [arXiv 2009.07429](https://arxiv.org/abs/2009.07429)
- **Title2vec** — "Title2Vec: a contextual job title embedding for occupational named entity recognition and other applications", Liu et al., Journal of Big Data vol. 9 (2022). Bidirectional language-model (ELMo-based) title embedding, evaluated on occupational NER; CRF and LSTM-CRF taggers "outperform human and baselines in both exact-match accuracy and F1". — [Journal of Big Data](https://link.springer.com/article/10.1186/s40537-022-00649-5)
- A COLING 2020 paper applies character-level embedding methods to job title normalisation specifically because the task "suffers from the out-of-vocabulary issue". — [COLING 2020 main.104](https://aclweb.org/anthology/2020.coling-main.104.pdf)

**Skill-supervised sentence encoders (the dominant recipe)**
- **JobBERT** — "JobBERT: Understanding Job Titles through Skills", Jens-Joris Decorte, Jeroen Van Hautte, Thomas Demeester, Chris Develder (Ghent University - imec / TechWolf), arXiv 20 Sept 2021. Defines normalisation as mapping a free-form title to its most relevant standardised title; BERT-based encoder trained on skills co-occurring with titles; ranks ESCO labels by cosine similarity; metrics MRR and Recall@k; beats Sentence-BERT; releases an evaluation benchmark. Also reports that averaging raw BERT token embeddings gives poor title representations. — [arXiv 2109.09605](https://arxiv.org/abs/2109.09605)
- **Zbib et al. (the "Doc2Vec + skills" approach)** — "Learning Job Titles Similarity from Noisy Skill Labels", Rabih Zbib et al. (Avature), arXiv July 2022, FEAST workshop at ECML-PKDD 2022. Unsupervised: learn auxiliary embeddings from each job's noisy skill set (Doc2vec PV-DBOW beat PV-DM and averaged Word2vec), then train a title encoder to regress onto them. Releases a ranking test set of 104 query titles and 2,724 corpus titles labelled by two annotators at 86% agreement. — [arXiv 2207.00494](https://arxiv.org/abs/2207.00494v3); [FEAST poster](https://feast-ecmlpkdd.github.io/archive/2022/papers/FEAST2022_poster_4972.pdf)
- **JAMES** — "JAMES: Normalizing Job Titles with Multi-Aspect Graph Embeddings and Reasoning", Yamashita et al. (Penn State), IEEE DSAA 2023 (arXiv Feb 2022 as "Job Title Mapping"). Combines graph, contextual and syntactic embeddings; names three difficulties: semantic similarity across titles, non-normalised user-written titles, and a large long-tailed vocabulary. Dataset of over 350,000 titles; beats the best of ten baselines by 10.06% in Precision@10 and 17.52% in NDCG@10 (whether relative or absolute is not stated in the snippet). — [arXiv 2202.10739](https://arxiv.org/abs/2202.10739v2); [PSU PDF](https://pike.psu.edu/publications/dsaa23.pdf)
- **VacancySBERT** — "VacancySBERT: the approach for representation of titles and skills for semantic similarity search in the recruitment domain", Maiia Bocharova, Eugene Malakhov, Vitaliy Mezhuyev; Applied Aspects of Information Technology 6(1), 52-59 (2023); arXiv 31 July 2023. Siamese network with distant supervision linking titles to skills in the description; baselines FastText, BERT, SentenceBERT, JobBERT; Recall@1/5/10; outperforms state-of-the-art encoders on title normalisation "by 10-21.5% depending on the usage of skills during inference". — [arXiv 2307.16638](https://arxiv.org/abs/2307.16638v1)
- "Learning Job Title Representation from Job Description Aggregation Network" (arXiv June 2024) reports stronger results than earlier skill-based methods on job normalisation. — [arXiv 2406.08055](https://arxiv.org/pdf/2406.08055)
- **JobBERT V2 and ConTeXT-match** — "Efficient Text Encoders for Labor Market Analysis", Decorte, Van Hautte, Develder, Demeester; arXiv 2505.24640 (May 2025), published in IEEE Access vol. 13, 2025 (DOI 10.1109/ACCESS.2025.3589147). ConTeXT-match is a contrastive method with token-level attention for extreme multi-label *skill* classification (a lightweight bi-encoder, state of the art on skill extraction); JobBERT V2 is the revised *title* normaliser that contrasts titles against skill sets asymmetrically, has 109 million parameters, and performs "on par with complex state-of-the-art methods". Also introduces the Skill-XL benchmark. — [arXiv 2505.24640](https://arxiv.org/abs/2505.24640)
- **ESCOXLM-R** — "ESCOXLM-R: Multilingual Taxonomy-driven Pre-training for the Job Market Domain", Mike Zhang, Rob van der Goot, Barbara Plank, ACL 2023. Domain-adaptive pre-training of XLM-R-large on ESCO (27 languages) with masked language modelling plus an objective that predicts ESCO relations across languages; evaluated on 9 job-market datasets, 3 tasks, 4 languages; state of the art on 6 of 9; strongest on short spans and entity-level recognition. — [ACL Anthology 2023.acl-long.662](https://aclanthology.org/2023.acl-long.662); [arXiv 2305.12092](https://arxiv.org/abs/2305.12092v1)

**Multilingual and shared-task work (2025-2026)**
- **JobBERT-V3** — "Multilingual JobBERT for Cross-Lingual Job Title Matching", TechWolf researchers, arXiv July 2025. Extends V2 to English, German, Spanish and Chinese; trained on over 21 million titles balanced across the four languages using machine-translated titles; multilingual MPNet base with a linear projection from 768 to 1024 dimensions; outperforms strong multilingual baselines on TalentCLEF 2025 in monolingual and cross-lingual settings. — [arXiv 2507.21609](https://arxiv.org/abs/2507.21609v1); [model card](https://www.huggingface.co/TechWolf/JobBERT-v3)
- **TalentCLEF 2025** — "Overview of the TalentCLEF 2025: Skill and Job Title Intelligence for Human Capital Management" (organised from Avature Machine Learning, Spain). Task A: multilingual job title matching in English, Spanish, German, Chinese; Task B: title-based skill prediction in English. 15 teams, 280 runs; Task A had 12 participants. Official metric MAP. — [arXiv 2507.13275](https://www.arxiv.org/abs/2507.13275)
- TalentCLEF 2025 Task A results table (average MAP over en-en, es-es, de-de): AlexU-NLP 0.534, TechWolf 0.517, pjmathematician 0.515; SkillSeekers (SBERT-based) 0.354. AlexU-NLP combined BM25 with E5 embeddings and a task-fine-tuned cross-encoder re-ranker. Cross-lingual table (en-es, en-de): pjmathematician 0.514 average (rest of table not visible in the snippet). — [arXiv 2507.13275](https://arxiv.org/pdf/2507.13275)
- pjmathematician used a fine-tuned GTE-Qwen2-7B embedding model (a 7B-parameter model). — [arXiv 2506.19058](https://arxiv.org/pdf/2506.19058)
- Per-language difficulty from one participant (VerbaNex): MAP 0.5057 English, 0.4071 Spanish, 0.3160 German. — [CEUR Vol-4038](https://ceur-ws.org/Vol-4038/paper_362.pdf)
- **TalentCLEF 2026** — Task A was reformulated from title matching to contextualised job-person matching (ranking résumés against a vacancy); Task B is job-skill matching against ESCO. 113 registered teams, more than 400 submissions. — [arXiv 2606.31692](https://arxiv.org/pdf/2606.31692); [arXiv 2607.20009](https://arxiv.org/pdf/2607.20009)
- **Ontology-aligned embeddings (German)** — "Ontology-Aligned Embeddings for Data-Driven Labour Market Analytics", arXiv 5 Sept 2025, KI2025 workshop. Trains a SentenceTransformer so that any free-form German title links to the German Klassifikation der Berufe and to ISCED, treating classification as semantic search over a similarity graph. — [arXiv 2509.04942](https://arxiv.org/abs/2509.04942)

**LLM-based occupation coding**
- **LLM4Jobs** — "LLM4Jobs: Unsupervised occupation extraction and standardization leveraging Large Language Models", arXiv Sept 2023. Embeds ISCO/ESCO taxonomy descriptions, ranks candidate codes, adds LLM summarisation of the job text; releases GPT-4-generated benchmark sets. — [arXiv 2309.09708](https://arxiv.org/html/2309.09708v2)
- **Achananuparp, Lim, Lu** — "A Multi-Stage Framework with Taxonomy-Guided Reasoning for Occupation Classification Using Large Language Models", accepted ICWSM'26. Inference -> retrieval -> re-ranking with taxonomy-guided reasoning examples, against O*NET-SOC 2019 (1,016 occupations). Claims significant accuracy gains and that the framework lets smaller LLMs reach performance comparable to GPT-4o. — [arXiv 2503.12989](https://arxiv.org/abs/2503.12989v3); [ICWSM proceedings](https://ojs.aaai.org/index.php/ICWSM/article/view/42622)
- **Rossow et al.** — IGC working papers (June and October 2025) on the Zambia 2023 Labour Force Survey. GPT-4 Turbo on 1,059 records outperforms survey enumerators on most ISCO digits (p < 0.01); the October version (1,000 responses, several models, retrieval-augmented) finds all evaluated LLMs beat human enumerators (p < 0.001), "at relatively low cost". Accuracy falls as more ISCO digits are required. Working papers, not peer-reviewed. — [IGC October 2025](https://www.theigc.org/sites/default/files/2025-10/Rossow-et-al-Working-Paper-October-2025.pdf); [IGC June 2025](https://www.theigc.org/sites/default/files/2025-06/Rossow-et-al-Working-Paper-June-2025.pdf)
- Clavié and Soulié, "Large Language Models as Batteries-Included Zero-Shot ESCO Skills Matchers" (RecSys in HR 2023): retrieval plus GPT-4 re-ranking improves RP@10 by over 22 points over prior methods. This is skills, not titles, but it is the clearest evidence for the retrieve-then-LLM-rerank pattern. — [arXiv 2307.03539](https://arxiv.org/pdf/2307.03539)
- A CLiC-it 2024 paper uses retrieval-augmented generation to supply domain information to an LLM for occupation classification instead of fine-tuning. — [ACL Anthology 2024.clicit-1.53](https://aclanthology.org/2024.clicit-1.53.pdf)

### Inferences
- **Application to ICP matching.** Every model here answers "which standard occupation is this title closest to?". That is the *function* half of what the product needs. An encoder such as JobBERT V2/V3 can replace the 85-156 literal titles with a handful of *anchor* role descriptions per ICP ("head of IT infrastructure", "finance controller") and retrieve people by embedding similarity, which generalises to unseen wordings.
- The skill-supervision trick is a warning as well as a strength: titles are placed near each other when they share *skills*. "IT Manager" and "IT Support Engineer" share skills but not buying authority. An occupation encoder alone will therefore rank junior staff in the right function highly. Seniority must be a separate signal (section 3).
- Job2Vec is the only paper that tackles the product's real cross-company problem (the same title means different things at different firms) by using company context and transitions, but it needs career-history graphs that a prospecting product may only partly have.
- Absolute scores are modest. The best TalentCLEF 2025 system reached about 0.53 MAP; title matching is not a solved task, so a human-reviewable confidence score and a fallback are needed.

### Gaps
- **DeepCarotene**: I could not confirm title, authors, year or venue by search. From memory it is "DeepCarotene - Job Title Classification with Multi-stream Convolutional Neural Network" (CareerBuilder, IEEE Big Data 2019), but this is **unverified**; only its existence and CNN nature are confirmed, via the JobBERT paper's related-work text.
- **"Doc2VecSkill"**: no paper carries this name. It is almost certainly the baseline label later papers use for Zbib et al. (2022). Do not cite it as a separate paper.
- **SkillSpan**: not searched in this session; it is a skill-extraction dataset (spans in job postings), not a title model, so it is peripheral. No citation offered.
- The exact MRR/Recall figures in the original JobBERT paper, the MAP tables of JobBERT V2 and V3, and the accuracy figures in Achananuparp et al. were not visible in any snippet. The venue of the original JobBERT paper was not confirmed (from memory: FEAST workshop at ECML-PKDD 2021, unverified).
- A snippet attributed a "best average MAP of 0.492 on TalentCLEF 2025 Task A" to a 2026 paper on prompted multilingual models; this conflicts with the 0.534 in the overview table. It most likely describes a different, non-fine-tuned setting; I could not resolve it.
- LinkedIn has not, as far as search showed, published a peer-reviewed paper on its title standardisation pipeline; see section 2 for the blog and patent evidence.

---

## 2. What taxonomies exist, and how well do they capture seniority and buying authority versus occupation?

### Takeaway
The public taxonomies (ISCO-08, ESCO, O*NET-SOC, India's NCO-2015) classify *what work is done* by skill level and skill specialisation; none encodes rank within a firm or purchasing authority. The only widely used scheme that separates function from seniority is LinkedIn's proprietary one (title -> super-title -> function, plus a separate 10-level seniority scale), which is exactly the decomposition the product wants to build.

### Cited Findings
- **ISCO-08** structure: 10 major groups, 43 sub-major groups, 130 minor groups, 436 unit groups. — [UN Statistics Division](https://unstats.un.org/unsd/classifications/Family/Detail/1067/)
- ISCO-08 organises jobs by skill level and skill specialisation; eight of the ten major groups contain occupations at only one of four skill levels, and Major Group 1 (Managers) is an exception where skill level is applied mainly at the second hierarchical level. — [ILO ISCO-08 page](https://isco.ilo.org/en/isco-08)
- Organisational grades do not map cleanly to ISCO: an OECD source places "D2 managers" in "part of ISCO-08 11 and 112", just below D1 managers, i.e. a grade spans several ISCO groups. — [OECD Government at a Glance 2023](https://www.oecd.org/en/publications/government-at-a-glance-2023_3d5c5d31-en/full-report/component-82.html?wcmmode=json)
- **ESCO v1.2**: 3,039 occupations and 13,939 skill/competence/knowledge concepts per the official launch deck; translated into 28 languages; available by download and API. — [ESCO v1.2 launch deck](https://esco.ec.europa.eu/system/files/2024-05/V1.2%20Launch%20-%20ESCO%20SEC%20combined%20-%20final%20clean.pdf)
- A different EU page gives 2,942 occupations and 13,485 skills (an earlier version count); figures vary by source and version. — [EU Digital Skills and Jobs Platform](https://digital-skills-jobs.europa.eu/en/initiatives/european-initiatives/esco-european-skills-competences-qualifications-and-occupations)
- **O*NET-SOC 2019** contains 1,016 specific occupations. — [arXiv 2503.12989](https://arxiv.org/abs/2503.12989v3)
- **India NCO-2015**: maintained by the Directorate General of Employment, Ministry of Labour and Employment; aligned with ISCO-08. Division 1 is "Managers", defined as those who "plan, direct, coordinate and evaluate the overall activities of enterprises and governments", including groups such as "Legislators and Senior Officials" and "Managing Directors and Chief Executives". — [NCO-2015 Vol II-A](https://dge.gov.in/dge/sites/default/files/2022-07/National_Classification_of_Occupations_Vol_II-A-2015.pdf); [DGE NCO-2015 page](https://dge.gov.in/nco-2015)
- NCO-2015 covers roughly 3,600 civilian occupations with an 8-digit hierarchical code and four skill levels (secondary source; not verified against the official volumes). — [Vikaspedia](https://en.vikaspedia.in/viewcontent/climate-resilience/livelihood/existing-and-emerging-green-jobs?lgn=en)
- **LinkedIn [blog/interview]**: the title taxonomy is hierarchical, title -> super-title -> function, so differently worded titles can be grouped at a higher level; the canonical form of a title is an entry such as "Data Scientist". — [KDnuggets interview, 2016](https://www.kdnuggets.com/2016/10/interview-creators-linkedin-knowledge-graph.html); [LinkedIn Engineering, "Building the LinkedIn Knowledge Graph", 2016](https://engineering.linkedin.com/blog/2016/10/building-the-linkedin-knowledge-graph)
- **LinkedIn [blog]**: standardisation maps variants like "SWE" or "Sr. SW Eng" onto well-understood entities in the Economic Graph. — [LinkedIn Engineering, 2021](https://engineering.linkedin.com/blog/2021/ai-helping-navigate-the-great-reshuffle)
- **LinkedIn [vendor docs]**: separate standardised-data APIs exist for Titles, Super Titles, Functions and Seniorities; the Functions API is described as a collection of super-title entities. — [Microsoft Learn: Seniorities](https://learn.microsoft.com/en-us/linkedin/shared/references/v2/standardized-data/seniorities); [Microsoft Learn: Functions](https://learn.microsoft.com/en-us/linkedin/shared/references/v2/standardized-data/functions?view=li-lms-2023-10); [Microsoft Learn: Titles](https://learn.microsoft.com/en-gb/linkedin/shared/references/v2/standardized-data/titles?view=li-lms-2024-04)
- **[news]** Microsoft Advertising's LinkedIn profile targeting uses 10 standardised seniority levels: CXO, VP, Director, Manager, Senior, Entry, Owner, Partner, Training, Volunteer (the official page shows "Unpaid" where this article says "Volunteer"). — [PPC Land](https://ppc.land/microsoft-advertising-adds-job-seniority-to-linkedin-profile-targeting/)
- **[vendor]** A data vendor's own seniority enum differs: Founder/Owner, C-Suite, Partner, Vice President, Head, Director, Manager, Senior, Entry, Intern — it adds "Head", which LinkedIn's scale lacks. — [Prospeo API docs](https://prospeo.io/api-docs/enum/seniorities)
- **[vendor]** Lightcast and Crustdata both publish documentation for their own proprietary title-normalisation taxonomies. — [Lightcast docs](https://docs.lightcast.io/data/docs/job-titles-classification); [Crustdata docs](https://docs.crustdata.com/guides/job-title-normalization)

### Inferences
- ISCO/ESCO/O*NET/NCO are useful as the **function backbone** (which department and kind of work) and as multilingual label sources, but they cannot answer "is this person senior enough to sign?". In ISCO, an "ICT services manager" at a 20-person firm and at a 20,000-person firm share one code.
- The product should define its own small **two-axis schema** modelled on LinkedIn's: a function/sub-function axis (optionally cross-walked to ESCO/ISCO codes for multilingual labels) and an ordinal seniority axis. The disagreement between LinkedIn's list (no "Head") and a vendor's list (has "Head") shows the seniority scale is a design choice; for Indian and European data a "Head of" level between Director and VP is worth having.
- Indian corporate ladders (AGM, DGM, GM, AVP, VP, SVP, EVP) are not represented in NCO-2015, which mirrors ISCO. They must be handled by a product-owned seniority lexicon, not by a national taxonomy.
- "Buying authority" is absent from every taxonomy found. It must be a derived attribute: function x seniority x company size (a "Manager" at a 50-person firm may be the budget holder; at an enterprise the Director or VP is).

### Gaps
- No licence terms for ESCO or O*NET were returned by search. From memory, O*NET is CC BY 4.0 and ESCO is free to reuse under the Commission's reuse policy with attribution; **both unverified here** and must be checked before shipping.
- The full official LinkedIn function list (about 26 functions, from memory, unverified) and seniority ID table were not retrieved.
- I found no study that quantifies how badly ISCO/ESCO codes predict seniority; the claim rests on the structural evidence above.
- O*NET's "Alternate Titles" and "Sample of Reported Titles" files (a large free synonym source) were not confirmed by search in this session.

---

## 3. How is seniority / management level inferred from titles, and is there work on decision authority or department?

### Takeaway
Seniority is treated in the literature as either token tagging inside the title (IPOD's Responsibility / Function / Location scheme is the closest published match to the product's target schema) or as a small supervised classification task where fine-tuned encoders beat zero-shot LLMs. I found **no peer-reviewed work on inferring purchasing or decision authority from titles**; that area is covered only by vendor material.

### Cited Findings
- **IPOD** — "IPOD: A Large-scale Industrial and Professional Occupation Dataset" (Singapore University of Technology and Design; CSCW 2020 companion). Each title token is tagged with one of three families: **Responsibility** (managerial level such as manager/director/president; operational role; seniority such as junior/senior/chief), **Function** (department, scope, content, e.g. marketing/operations/finance) and **Location** (the region the role is responsible for). Example: in "Senior Director", "Senior" is seniority and "Director" is managerial level. — [arXiv 2005.02780](https://arxiv.org/abs/2005.02780v1); [arXiv 1910.10495](https://arxiv.org/pdf/1910.10495v2.pdf)
- IPOD annotation: three domain experts (an HR professional, a senior recruiter, a business owner); inter-rater agreement 0.853 (percentage agreement). — [arXiv 2005.02780](https://arxiv.org/abs/2005.02780v1)
- IPOD repository (fetched directly): gazetteer annotated by 3 experts, corpus of 475,085 LinkedIn job titles with BIOES-prefixed tags, plus the Title2Vec ELMo embedding; licence CC BY 4.0. — [github.com/Olucik/IPOD](https://github.com/Olucik/IPOD)
- **Resume seniority** — "Reading Between the Lines: Classifying Resume Seniority with Large Language Models", arXiv Sept 2025. Three classes (junior/mid/senior): fine-tuned RoBERTa 90.6%, fine-tuned DistilBERT 87.18%, TF-IDF + logistic regression 81.2%, zero-shot GPT-4 78.6%. Dataset mixes real and synthetic résumés. — [arXiv 2509.09229](https://arxiv.org/pdf/2509.09229)
- **Experience level in job descriptions** — "Evaluating Modeling Approaches for Experience-Level Classification in Job Description": fine-tuned GPT-4o-mini about 71.9% accuracy, few-shot about 64.3%, regex rules about 50.4%, on a 398-sample test subset. — [arXiv 2610.04304](https://arxiv.org/pdf/2610.04304)
- An ACL 2026 Industry-track paper fine-tunes RoBERTa for job title classification, uses Gemini to generate synthetic descriptions for rare titles, and also predicts grade and compensation. — [ACL Anthology 2026.acl-industry.59](https://aclanthology.org/2026.acl-industry.59.pdf)
- **LinkedIn [patent]** "Deriving multi-level seniority of social network members": maps a title string to a canonical title and adds a seniority value from modifiers such as "senior". — [US10255586B2](https://patents.google.com/patent/US10255586)
- **LinkedIn [patent]** "Multi-dimensional job title logical models for social network members". — [US10339612B2](https://patents.google.com/patent/US10339612)
- **LinkedIn [patent application]** "Extracting title hierarchy from trajectory data": builds a title hierarchy from career moves and assigns seniority values by topological sort. — [US 20200410451](https://patents.justia.com/patent/20200410451)
- Job2Vec uses job-transition balance and transition duration between titles as signals of relative level across companies. — [arXiv 2009.07429](https://arxiv.org/abs/2009.07429)
- **[vendor]** ZoomInfo advises searching by department, job function and seniority instead of exact title, because a "Head of Revenue Systems" at one company can do the same job as a "Director of Sales Operations" at another. — [ZoomInfo Pipeline](https://pipeline.zoominfo.com/sales/how-to-map-a-buying-committee)
- **[vendor]** One vendor asserts that job titles alone predict the economic buyer correctly less than half the time; no method is given. — [Instantly blog](https://instantly.ai/blog/decision-maker-titles-job-titles-buying-authority/)
- **[vendor]** A Belkins study of 1,871 companies reports the decision-maker sits lower in the org chart at larger companies: the CEO appears in 33.8% of SMB buying processes versus 28.7% at enterprises, while CTO involvement rises from 65.4% to 77.1%. Method loosely described. — [Belkins](https://belkins.io/blog/b2b-buying-committee-study)

### Inferences
- **IPOD's scheme is effectively the product's target representation.** Parsing "DGM - Finance, South Zone" into Responsibility = DGM, Function = Finance, Location = South Zone, while keeping the raw string, is precisely "function + seniority + scope with the raw title retained". The CC BY 4.0 corpus of 475k tagged titles can train a small token tagger as a first component.
- The two seniority benchmarks agree on direction: a small fine-tuned encoder beat zero-shot GPT-4 by about 12 points on a 3-class task, and fine-tuning beat few-shot by about 8 points. Seniority is a narrow, learnable label; it does not need a frontier LLM at inference time.
- Published seniority work uses 3 coarse classes and mostly résumé or job-description text. The product needs about 8-10 ordinal levels from the title alone, plus company size. Expect lower accuracy than the 90% headline and plan to measure adjacent-level error separately from gross error.
- Decision authority should be modelled as a **rule over (function, seniority level, company headcount band)** with the thresholds set per ICP, then calibrated on the customer's own closed-won data. The vendor evidence that authority shifts down the org chart as firms grow supports making the threshold size-dependent.
- Career-trajectory ordering (LinkedIn's patent, Job2Vec) is a way to *learn* that DGM < GM < VP in Indian firms without hand-coding, if profile history is available.

### Gaps
- No peer-reviewed or arXiv paper was found on predicting buying-committee role, budget authority or economic-buyer status from titles or org context. This is a genuine literature gap, not a search failure on one query only; one targeted search returned solely vendor content.
- No published benchmark for department/function classification of titles into a B2B-style function list (IT, Finance, HR, Operations...) was found beyond IPOD's Function tags.
- IPOD's exact label inventory and reported tagging F1 were not visible. IPOD titles are LinkedIn-crawled and predominantly Asia-centred by the authors' location (from memory, Singapore-heavy; unverified), so coverage of Indian abbreviations is plausible but unconfirmed.
- No paper on inferring reporting lines or org charts from titles was found.

---

## 4. Evidence on multilingual and cross-country title matching, and on abbreviations and noisy titles

### Takeaway
Multilingual title matching has a real benchmark (TalentCLEF 2025: English, Spanish, German, Chinese) on which fine-tuned multilingual encoders reach about 0.51-0.53 MAP, with performance clearly worse outside English. There is essentially **no published evidence for Indian title conventions, Indian languages, or abbreviation expansion as a studied problem**; the product will have to build its own test set for these.

### Cited Findings
- TalentCLEF 2025 Task A covers English, Spanish, German and Chinese, with monolingual and cross-lingual (en-es, en-de) tracks; corpora are on Zenodo. — [arXiv 2507.13275](https://www.arxiv.org/abs/2507.13275); [evaluation-script repo](https://github.com/TalentCLEF/talentclef25_evaluation_script)
- Cross-lingual performance was close to monolingual for the strongest system that reported both: pjmathematician 0.52 average MAP monolingual and 0.525 on en-es cross-lingual (team's own report); 0.515 and 0.514 in the overview tables. — [arXiv 2506.19058](https://arxiv.org/pdf/2506.19058); [arXiv 2507.13275](https://arxiv.org/pdf/2507.13275)
- Language gap for a weaker system: MAP 0.5057 English, 0.4071 Spanish, 0.3160 German. — [CEUR Vol-4038 paper 362](https://ceur-ws.org/Vol-4038/paper_362.pdf)
- JobBERT-V3's multilingual training data came from machine translation of titles; the authors warn that GPT-generated translations without human review risk cultural or semantic errors. — [arXiv 2507.21609](https://arxiv.org/pdf/2507.21609)
- ESCOXLM-R exploits ESCO's parallel labels in 27 languages to align occupation concepts across languages during pre-training. — [arXiv 2305.12092](https://arxiv.org/abs/2305.12092v1)
- An Avature RecSys in HR 2024 paper on multilingual job recommendation uses ESCO-derived similar and dissimilar job pairs as training signal. — [CEUR Vol-3788](https://ceur-ws.org/Vol-3788/RecSysHR2024-paper_3.pdf)
- Country-specific taxonomy linking exists for German (Klassifikation der Berufe). — [arXiv 2509.04942](https://arxiv.org/abs/2509.04942)
- LLMs coding survey occupation responses in a low-resource setting (Zambia) beat trained human enumerators. — [IGC October 2025](https://www.theigc.org/sites/default/files/2025-10/Rossow-et-al-Working-Paper-October-2025.pdf)
- Noisy titles: JAMES lists non-normalised user-written titles and a long-tailed vocabulary as core difficulties. — [arXiv 2202.10739](https://arxiv.org/abs/2202.10739v2)
- Out-of-vocabulary and misspelled titles are addressed with character-level embeddings. — [COLING 2020 main.104](https://aclweb.org/anthology/2020.coling-main.104.pdf)
- **[patent]** Title-cleaning steps described in a title-classification patent: remove trailing dots from abbreviations such as "exec. cust. service", strip salary text, remove parentheses. — [Justia 20200210957](https://patents.justia.com/patent/20200210957)
- **[blog]** LinkedIn handles abbreviations ("SWE", "Sr. SW Eng") as part of entity standardisation. — [LinkedIn Engineering, 2021](https://engineering.linkedin.com/blog/2021/ai-helping-navigate-the-great-reshuffle)
- **[model card, not peer-reviewed]** A community Hugging Face model fine-tunes E5-base on ESCO and O*NET to retrieve canonical occupation labels for noisy or multilingual titles. — [Misbahuddin/job-title-normalizer-e5-base](https://huggingface.co/Misbahuddin/job-title-normalizer-e5-base)

### Inferences
- Cross-**language** matching is in reasonable shape with off-the-shelf models; cross-**convention** matching (the same language, different corporate grammar) is the unsolved part for this product. "GM - IT", "DGM Finance", "AVP" and "Head - Information Technology" are English strings; a multilingual encoder does not help unless it has seen that abbreviations expand to "General Manager", "Deputy General Manager", "Assistant Vice President".
- The cheapest robust fix is a **deterministic pre-normalisation layer before the encoder**: split on separators ("-", ",", "|", "&", "/"), expand a curated, country-tagged abbreviation dictionary (GM, DGM, AGM, AVP, SVP, EVP, CXO, MD, CIO, CISO, CFO, HOD...), and canonicalise word order ("Head - Information Technology" -> "Head of Information Technology"). The dictionary must be country-tagged because some abbreviations are ambiguous ("MD" = Managing Director in India/UK, physician in the US; "VP" in banking is mid-level).
- The machine-translation warning from JobBERT-V3 applies directly: translated training titles carry the *source* country's conventions. For India, the Gulf, Japan or Germany (where "Leiter", "Prokurist", "Geschäftsführer" carry specific authority meaning), native title samples are needed in the evaluation set.
- Because the German score was barely 60% of the English one for a mid-table system, per-language and per-country reporting is mandatory; a single global accuracy number will hide failures.

### Gaps
- No paper was found on abbreviation expansion for job titles, and none on Indian corporate title conventions or Indian-language titles (Hindi, Tamil and so on). One targeted search was run for the former.
- No public benchmark covers Arabic, Japanese, Portuguese, French or Indian titles for title matching; ESCO labels cover the EU languages only.
- Whether TalentCLEF published per-team Chinese scores was not visible in snippets.
- The Zenodo licence of the TalentCLEF corpora was not retrieved (DOI 10.5281/zenodo.14002665 is given by the repo); the evaluation-script repo itself shows no licence.

---

## 5. Embedding / contrastive approaches versus zero-shot or few-shot LLM classification: accuracy and cost

### Takeaway
On every head-to-head found, a small fine-tuned model matched or beat an un-tuned LLM on the narrow label task, and the top shared-task systems were fine-tuned retrievers with re-rankers, not prompted LLMs. LLMs earn their place as (a) re-rankers over a retrieved shortlist, (b) labellers that create training data, and (c) fallbacks for low-confidence cases. Published cost-per-record figures are scarce.

### Cited Findings
- Seniority, 3 classes: fine-tuned RoBERTa 90.6% versus zero-shot GPT-4 78.6%; even TF-IDF + logistic regression (81.2%) beat zero-shot GPT-4. — [arXiv 2509.09229](https://arxiv.org/pdf/2509.09229)
- Experience level: fine-tuned GPT-4o-mini about 71.9% versus few-shot about 64.3% versus regex about 50.4%. — [arXiv 2610.04304](https://arxiv.org/pdf/2610.04304)
- JobBERT V2 is a 109M-parameter bi-encoder that performs on par with complex state-of-the-art methods on title normalisation. — [arXiv 2505.24640](https://arxiv.org/abs/2505.24640)
- TalentCLEF 2025 Task A: the winner (0.534) was a hybrid of BM25, E5 embeddings and a fine-tuned cross-encoder; the 109M-class TechWolf encoder scored 0.517; a fine-tuned 7B-parameter embedding model scored 0.515. — [arXiv 2507.13275](https://arxiv.org/pdf/2507.13275); [arXiv 2506.19058](https://arxiv.org/pdf/2506.19058)
- Retrieve-then-LLM-rerank adds a large gain where the label space is huge: GPT-4 re-ranking improved RP@10 by over 22 points on ESCO skill matching. — [arXiv 2307.03539](https://arxiv.org/pdf/2307.03539)
- A multi-stage retrieve/re-rank framework with taxonomy-guided examples lets smaller LLMs reach performance comparable to GPT-4o on O*NET-SOC coding. — [arXiv 2503.12989](https://arxiv.org/abs/2503.12989v3)
- In occupation coding against ISCO, retrieval-augmented LLMs (down to a "nano"-tier model) outperform human enumerators "at relatively low cost". — [IGC October 2025](https://www.theigc.org/sites/default/files/2025-10/Rossow-et-al-Working-Paper-October-2025.pdf)
- RAG can substitute for fine-tuning in occupation classification when labelled data is unavailable. — [ACL Anthology 2024.clicit-1.53](https://aclanthology.org/2024.clicit-1.53.pdf)
- LLMs are used productively to *generate* training data for rare titles (Gemini-generated synthetic descriptions feeding a RoBERTa classifier). — [ACL Anthology 2026.acl-industry.59](https://aclanthology.org/2026.acl-industry.59.pdf)

### Inferences
- A 7B-parameter embedding model did not beat a roughly 110M-parameter domain encoder on TalentCLEF (0.515 versus 0.517). Model size is not the lever; in-domain contrastive data is. This favours a small team: a 110M encoder runs on CPU, embeds a title in milliseconds, and its vectors are cacheable per distinct title string.
- Cost structure for prospecting: titles are highly repetitive, so the right unit is the *distinct normalised title string*, not the person. Classify each distinct string once (with an LLM if needed), cache it, and the marginal cost per person approaches zero. This makes an "LLM labels once, small model or cache serves" design cheaper than either pure approach.
- Zero-shot LLMs are strongest exactly where the product currently fails: unseen conventions such as "DGM Finance". Used as a labeller over the long tail and then distilled into the small model, they supply the coverage; the small model supplies consistency and cost.
- The current "LLM-generated title variants" approach is the weakest use of an LLM: it enumerates strings instead of classifying the string in hand, so recall is bounded by what the LLM thought to list.

### Gaps
- No paper found reports a direct dollar cost-per-record comparison between embedding retrieval and LLM classification for titles. The Rossow et al. presentation has a "Cost Implications" section whose numbers were not visible.
- No head-to-head of a modern frontier LLM (2026 generation) against JobBERT-V3 on title matching was found; the LLM baselines in the seniority studies are zero-shot GPT-4 and few-shot GPT-4o-mini, so the gap may be narrower with current models.
- The accuracy tables of Achananuparp et al. were not visible, so "comparable to GPT-4o" cannot be quantified here.

---

## 6. Open datasets and open-source models available today, and licences

### Takeaway
A usable open stack exists: MIT-licensed JobBERT-v2 (English), JobBERT-v3 (four languages), Apache-2.0 ESCOXLM-R, the CC BY 4.0 IPOD corpus of 475k tagged titles, the TalentCLEF corpora on Zenodo, and the ESCO and O*NET taxonomies as label and synonym sources. Licences for several items could not be confirmed in this session and must be checked before commercial use.

### Cited Findings

| Asset | Type | What it gives | Licence (as found) | Source |
|---|---|---|---|---|
| TechWolf/JobBERT-v2 | Sentence-transformer, fine-tuned from all-mpnet-base-v2 on titles paired with skills/requirements; asymmetric title/skill heads | English title embeddings for nearest-neighbour normalisation | MIT (per Hugging Face listing) | [Hugging Face](https://huggingface.co/TechWolf/JobBERT-v2) |
| onnx-community/JobBERT-v2-ONNX | ONNX export | CPU/edge serving of the above | not retrieved | [Hugging Face](https://huggingface.co/onnx-community/JobBERT-v2-ONNX) |
| TechWolf/JobBERT-v3 | Sentence-transformer on paraphrase-multilingual-mpnet-base-v2, 1024-dim output | en/de/es/zh title embeddings, cross-lingual matching | not retrieved | [Hugging Face](https://www.huggingface.co/TechWolf/JobBERT-v3) |
| TechWolf/JobBERT-evaluation-dataset | Benchmark | Free-form titles mapped to ESCO occupations (the original JobBERT test set) | not retrieved | [Hugging Face](https://huggingface.co/datasets/TechWolf/JobBERT-evaluation-dataset/blob/main/README.md) |
| jjzha/esco-xlm-roberta-large | Encoder (ESCOXLM-R) | Multilingual job-domain backbone for fine-tuning classifiers/taggers | Apache 2.0 (per search summary of the model page) | [Hugging Face](https://huggingface.co/jjzha/esco-xlm-roberta-large) |
| IPOD | Corpus + gazetteer + Title2Vec | 475,085 LinkedIn titles with Responsibility/Function/Location BIOES tags | CC BY 4.0 (fetched directly) | [GitHub](https://github.com/Olucik/IPOD) |
| TalentCLEF 2025 corpora | Benchmark | Multilingual title-matching queries, corpus, relevance judgements (en/es/de/zh) | not retrieved | [Zenodo DOI via repo](https://github.com/TalentCLEF/talentclef25_evaluation_script) |
| TalentCLEF evaluation script | Code | TREC-format scoring with Ranx: MAP, MRR, NDCG, P@5/10/100 | none stated in repo | [GitHub](https://github.com/TalentCLEF/talentclef25_evaluation_script) |
| Zbib et al. test set | Benchmark | 104 query titles, 2,724 corpus titles, human relevance labels | not retrieved | [FEAST poster](https://feast-ecmlpkdd.github.io/archive/2022/papers/FEAST2022_poster_4972.pdf) |
| Misbahuddin/job-title-normalizer-e5-base | Community model | E5-base tuned on ESCO + O*NET for noisy/multilingual titles | not retrieved; not peer-reviewed | [Hugging Face](https://huggingface.co/Misbahuddin/job-title-normalizer-e5-base) |
| akzaidan Job Classification datasets | Dataset | Job postings with experience-level and salary labels; **labels are LLM-generated, not human** | MIT | [Hugging Face](https://huggingface.co/datasets/akzaidan/Job-Predictor-Dataset) |
| ESCO v1.2 | Taxonomy | 3,039 occupations with preferred and alternative labels in 28 languages; download and API | not retrieved | [ESCO launch deck](https://esco.ec.europa.eu/system/files/2024-05/V1.2%20Launch%20-%20ESCO%20SEC%20combined%20-%20final%20clean.pdf) |
| NCO-2015 | Taxonomy (India) | Occupation descriptions in PDF volumes; a community-prepared data file also exists | not retrieved | [DGE](https://dge.gov.in/nco-2015); [R-bloggers note on data file](https://www.r-bloggers.com/2025/11/indias-2015-national-classification-of-occupations-data-file/) |
| LLM4Jobs benchmarks | Dataset | GPT-4-generated occupation-coding test sets | not retrieved | [arXiv 2309.09708](https://arxiv.org/html/2309.09708v2) |

- The ESCOXLM-R code is open source on GitHub and the model is released under Apache 2.0. — [ACL Anthology 2023.acl-long.662](https://aclanthology.org/2023.acl-long.662); [model page](https://huggingface.co/jjzha/esco-xlm-roberta-large)
- LinkedIn's standardised Titles/Functions/Seniorities data is reachable only through its partner API, not as an open dataset. — [Microsoft Learn](https://learn.microsoft.com/en-us/linkedin/shared/references/v2/standardized-data/seniorities)

### Inferences
- **Function matching** can start today from JobBERT-v2/v3 with no training. **Parsing into seniority/function/location** can start from IPOD. **Multilingual label text** comes from ESCO alternative labels. None of the open assets supplies a ready seniority scale or Indian-ladder data; that is the piece to build.
- IPOD was crawled from LinkedIn; its CC BY 4.0 licence covers the authors' annotations, but provenance of scraped profile data is a legal consideration worth a quick review before commercial training.
- LLM-labelled datasets (akzaidan) should be used only for pre-training or smoke tests, never as ground truth.

### Gaps
- Licences not confirmed in this session (huggingface.co and the ESCO/O*NET sites could not be fetched): JobBERT-v3, the JobBERT evaluation dataset, TalentCLEF Zenodo corpora, ESCO, O*NET, NCO-2015. Check each before use.
- O*NET's alternate-titles and reported-titles files (from memory: tens of thousands of title synonyms, CC BY 4.0) were not confirmed by search.
- I did not find an open dataset of titles labelled with a LinkedIn-style seniority scale, nor any open dataset of Indian corporate titles.
- JobBERT-v2's base model (all-mpnet-base-v2) licence was not verified (from memory Apache 2.0, unverified).

---

## 7. Recommended practical architecture for a small team: what to build first and how to evaluate

### Takeaway
Build a cached "title -> structured role" resolver in four layers (deterministic parse and abbreviation expansion -> seniority/function tagger -> embedding retrieval against ICP role anchors -> LLM adjudication for low-confidence strings), and match ICPs on the structured fields while retaining the raw title. Build the evaluation set first, stratified by country and convention, because no public benchmark covers Indian or buying-authority cases.

### Cited Findings
(The evidence each design choice rests on; the design itself is under Inferences.)
- Titles decompose into Responsibility (managerial level, seniority), Function (department) and Location tags that experts annotate with 0.853 agreement; 475k tagged titles are openly available. — [arXiv 2005.02780](https://arxiv.org/abs/2005.02780v1); [github.com/Olucik/IPOD](https://github.com/Olucik/IPOD)
- LinkedIn separates the axes: title -> super-title -> function, with a distinct seniority scale. — [KDnuggets interview](https://www.kdnuggets.com/2016/10/interview-creators-linkedin-knowledge-graph.html); [Microsoft Learn](https://learn.microsoft.com/en-us/linkedin/shared/references/v2/standardized-data/seniorities)
- Seniority can be derived by mapping a title to a canonical title plus modifier-based seniority values, and ordering can be learned from career trajectories. — [US10255586B2](https://patents.google.com/patent/US10255586); [US 20200410451](https://patents.justia.com/patent/20200410451)
- A 109M-parameter skill-supervised bi-encoder is competitive with far larger systems for title normalisation. — [arXiv 2505.24640](https://arxiv.org/abs/2505.24640)
- The best title-matching system combined lexical retrieval (BM25), dense embeddings and a fine-tuned cross-encoder re-ranker. — [arXiv 2507.13275](https://arxiv.org/pdf/2507.13275)
- Fine-tuned small models beat zero-shot GPT-4 on seniority (90.6% versus 78.6%). — [arXiv 2509.09229](https://arxiv.org/pdf/2509.09229)
- Retrieve-then-LLM-rerank with taxonomy-guided examples lifts smaller LLMs to frontier-level coding accuracy; GPT-4 re-ranking adds over 22 points RP@10 in ESCO matching. — [arXiv 2503.12989](https://arxiv.org/abs/2503.12989v3); [arXiv 2307.03539](https://arxiv.org/pdf/2307.03539)
- Machine-translated multilingual training data risks cultural and semantic errors without human review. — [arXiv 2507.21609](https://arxiv.org/pdf/2507.21609)
- Standard evaluation practice: ranking metrics MAP, MRR, NDCG, Precision@k in TREC format (TalentCLEF); MRR and Recall@k (JobBERT); Recall@1/5/10 (VacancySBERT). — [TalentCLEF evaluation script](https://github.com/TalentCLEF/talentclef25_evaluation_script); [arXiv 2109.09605](https://arxiv.org/pdf/2109.09605); [arXiv 2307.16638](https://arxiv.org/abs/2307.16638v1)
- Reference test-set sizes and quality bars: 104 queries x 2,724 candidates with two annotators at 86% agreement (Zbib et al.); three expert annotators at 0.853 agreement (IPOD); a 398-sample test subset (experience-level study). — [FEAST poster](https://feast-ecmlpkdd.github.io/archive/2022/papers/FEAST2022_poster_4972.pdf); [arXiv 2005.02780](https://arxiv.org/abs/2005.02780v1); [arXiv 2610.04304](https://arxiv.org/pdf/2610.04304)
- Hierarchical-label accuracy degrades with depth (ISCO digit by digit), so report accuracy per level of the hierarchy. — [IGC October 2025](https://www.theigc.org/sites/default/files/2025-10/Rossow-et-al-Working-Paper-October-2025.pdf)
- Decision-makers sit lower in the hierarchy at larger firms **[vendor]**. — [Belkins](https://belkins.io/blog/b2b-buying-committee-study)

### Inferences

**Target data model (keep the raw title, add structure)**
`raw_title` | `normalised_title` | `function` and `sub_function` (product-owned list of about 15-25 functions; optional ESCO/ISCO code) | `seniority_level` (ordinal, about 9 levels: Owner/Founder, C-level, EVP/SVP/President, VP, Head/GM, Director/DGM, Manager/AGM, Senior IC, IC/Entry) | `scope` (global / regional / country / site / business unit) | `is_people_manager` | `confidence` per field | `resolver_version`. Decision authority is *computed* at match time from function x seniority x company headcount band, with thresholds stored per ICP.

**Build order**
1. **Evaluation set first (week 1).** Without it, nothing below can be compared with the current literal-list system. See construction below.
2. **Deterministic pre-normaliser (days).** Unicode and case cleanup, separator splitting, country-tagged abbreviation dictionary (GM, DGM, AGM, AVP, SVP, EVP, HOD, MD, CIO, CISO...), word-order canonicalisation, and extraction of scope tokens (regions, plant names). This alone should fix most of the cited Indian failures and is fully auditable.
3. **LLM-as-labeller over distinct title strings, cached.** Run one structured-output LLM call per *distinct* normalised title already in the database, with company size and industry as context, returning the schema above. Store permanently. This yields immediate coverage and creates training data. Use few-shot examples drawn from the evaluation set's training split, including Indian ladders.
4. **Embedding retrieval for function matching.** Embed titles with JobBERT-v2 (English) or JobBERT-v3 / a multilingual E5-class model; express each ICP role as 3-10 anchor phrases, not 85-156 literal titles; retrieve by cosine similarity; combine with a lexical score, as the TalentCLEF winner did.
5. **Distil into small classifiers.** Once several thousand LLM-labelled and human-spot-checked titles exist, fine-tune a small encoder (ESCOXLM-R or an MPNet-class model) with two heads: seniority (ordinal) and function (multi-class), optionally pre-trained on IPOD tags. The LLM is then called only when classifier confidence is low or the title string is new and unusual.
6. **Authority rule and feedback loop.** Start with an explicit rule table per headcount band; log which surfaced contacts customers accept, reject or convert; later fit thresholds from that data. This is the part with no literature support, so keep it transparent and tunable.

**Evaluation**
- *Test-set construction.* Sample real (company, raw title) pairs from the product's own data, stratified by country (India, US, UK, Germany, Gulf, at least), by company size band, and by convention type (abbreviation-heavy, separator-style "GM - IT", non-English, compound titles such as "VP & Head - IT Infrastructure", founder/owner titles). Deliberately oversample the titles the current system misses. Aim for roughly 1,500-3,000 titles for field-level labels; two annotators plus adjudication; report inter-annotator agreement (the published bars are 86% and 0.853). Freeze a held-out split never used for prompts or training. Add a synthetic perturbation set (abbreviate, reorder, misspell, translate) to measure robustness.
- *Field-level metrics.* Function: accuracy and macro-F1, reported at function and sub-function level separately. Seniority: exact accuracy, within-one-level accuracy, and quadratic-weighted kappa or mean absolute level error, since the label is ordinal and adjacent errors are far cheaper than gross ones. All metrics broken out per country and per convention type.
- *End-to-end metrics (the ones that matter commercially).* For a set of about 30-50 (company, ICP) pairs with every employee judged relevant or not by a human: Recall of true decision-makers (the current system's failure mode), Precision@k and nDCG@k of the returned ranked list using the ICP's priority ranking as graded relevance, and MAP for comparability with TalentCLEF. Always report against the existing literal-list + LLM-variant baseline on the same pairs.
- *Operational metrics.* Share of titles resolved by cache / classifier / LLM, cost per 1,000 new distinct titles, latency, and the rate of "unknown/low-confidence" outputs (abstaining must be allowed and measured).
- *Regression gate.* Every resolver change re-runs the frozen set; a drop in any country stratum blocks release even if the global average rises.

**Risks to manage**
- Occupation encoders rank same-function juniors highly (skill similarity is not authority): never use embedding similarity alone to decide who is a decision-maker.
- Title inflation and ambiguity differ by country and industry (banking "VP", "MD"); keep industry and country as inputs to the seniority resolver.
- LLM-generated labels are not ground truth; human-check a sample of every batch.

### Gaps
- No published architecture or benchmark exists for the full task "given a company and an ICP, return the right decision-makers"; the recommendations above are synthesised from adjacent evidence and are not validated end-to-end by any cited source.
- No evidence was found on how much a deterministic abbreviation layer improves encoder performance; the expected gain on Indian titles is an untested hypothesis to be measured on the product's own test set.
- Suggested sizes (1,500-3,000 titles, 30-50 company-ICP pairs) are judgement calls scaled from the published test sets cited above, not figures from the literature.
- The effect of company-size context on seniority and authority inference is supported only by one vendor study.
