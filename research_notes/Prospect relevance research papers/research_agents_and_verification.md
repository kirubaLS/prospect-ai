# LLM-based web research agents and verification of their output

**How to read these notes (provenance labels).** Direct page fetching was blocked in this session for arxiv.org, exa.ai, parallel.ai and github.com (DNS / proxy refusals; `gh api` also refused), so nothing below was read from a full paper. Every item carries one of two labels:

- **[S]** = title, authors/venue and the stated figure were confirmed from web-search result summaries in this session (abstract-level evidence only; tables were not read).
- **[M]** = the paper is a well-known one whose title, authors and arXiv ID I am recalling from training knowledge; the search in this session either confirmed only the paper's existence or was not run. Numbers tagged [M] should be re-checked against the paper before being quoted in an external document.

Vendor and blog material is labelled **(vendor)** or **(blog)**. Leaderboard aggregator sites are labelled **(aggregator)** and are low-reliability.

---

## 1. Agent architectures for web research (which designs give the best accuracy per dollar?)

### Takeaway
The evidence favours a *workflow-first* design: a deterministic pipeline with small, bounded agentic loops only where search is genuinely open-ended, plus an independent verification step. Multi-agent orchestrator-worker systems do raise accuracy on broad tasks, but mainly by spending more tokens (about 15x a chat turn by Anthropic's own account), and better retrieval buys accuracy more cheaply than more search calls.

### Cited Findings
**Core agent loops**
- ReAct (Yao et al., ICLR 2023) interleaves reasoning traces with tool actions; it is the base loop of nearly every search agent. [M] — [arXiv 2210.03629](https://arxiv.org/abs/2210.03629)
- Reflexion (Shinn et al., NeurIPS 2023) adds verbal self-critique stored in episodic memory and retried across attempts. [M] — [arXiv 2303.11366](https://arxiv.org/abs/2303.11366)
- Plan-and-Solve prompting (Wang et al., ACL 2023) and ReWOO (Xu et al., 2023) separate planning from execution; ReWOO's stated motivation is removing the repeated-context token cost of ReAct by planning all tool calls up front. [M; ReWOO's reported token-saving multiple not re-verified] — [arXiv 2305.04091](https://arxiv.org/abs/2305.04091); [arXiv 2305.18323](https://arxiv.org/abs/2305.18323)
- Self-RAG (Asai et al., ICLR 2024) trains a model to emit reflection tokens that decide when to retrieve and to grade whether passages are relevant and whether the output is supported. [M for details; S for existence] — [arXiv 2310.11511](https://arxiv.org/abs/2310.11511)
- Corrective RAG / CRAG (Yan et al., 2024): a lightweight retrieval evaluator grades retrieved documents and triggers corrective actions; reported gains over standard RAG on a Self-RAG-LLaMA2-7b base are +7.0 points accuracy on PopQA, +14.9 FactScore on Biography, +36.6 accuracy on PubHealth, +15.4 on Arc-Challenge; versus Self-RAG, +6.9 (PopQA), +5.0 FactScore (Biography), +2.4 (PubHealth). The method is described as plug-and-play. [S for numbers; the web-search fallback detail is M] — [arXiv 2401.15884](https://arxiv.org/abs/2401.15884)
- Search-o1 (Li et al., 2025) couples a reasoning model with agentic retrieval and a "Reason-in-Documents" module that condenses fetched documents before they enter the reasoning chain; a later paper (ReaRAG) reports it underperforms when the base model's reasoning is weak. [S] — [arXiv 2501.05366](https://arxiv.org/abs/2501.05366); [ReaRAG arXiv 2503.21729](https://arxiv.org/abs/2503.21729)

**Orchestrator-worker / multi-agent**
- Anthropic (vendor, engineering post, June 2025): agents use about 4x the tokens of chat and multi-agent systems about 15x; token usage alone explained 80% of performance variance in their analysis (tool calls and model choice being the other factors); a lead Claude Opus 4 with Claude Sonnet 4 subagents beat single-agent Opus 4 by 90.2% on an *internal* research eval; they state multi-agent only pays when the task's value justifies the cost. [S] — [Anthropic, "How we built our multi-agent research system"](https://www.anthropic.com/engineering/multi-agent-research-system); commentary: [Simon Willison (blog)](https://simonwillison.net/2025/Jun/14/multi-agent-research-system/)
- Anthropic (vendor), "Building effective agents": recommends starting with simple composable workflows (prompt chaining, routing, parallelisation, orchestrator-workers, evaluator-optimizer) and adding autonomy only when needed. [M] — [Anthropic engineering post](https://www.anthropic.com/engineering/building-effective-agents)
- On WideSearch (table-filling over many entities), the best result is a multi-agent configuration, but still only 5.1% full-table success. [S] — [arXiv 2508.07999](https://arxiv.org/abs/2508.07999)

**Retrieval quality versus more agent steps**
- BrowseComp-Plus (Chen et al., ACL 2026): deep-search agents mostly gain accuracy by making more search calls, while a stronger retriever improves accuracy *and* reduces calls. GPT-5 with BM25 scored 55.9%; with Qwen3-Embedding-8B, 70.1% with fewer search calls; open-source Search-R1 with BM25 scored 3.86%. [S] — [arXiv 2508.06600](https://arxiv.org/abs/2508.06600); [ACL Anthology](https://aclanthology.org/2026.acl-long.1023/)

**Deep-research surveys**
- "Deep Research Agents: A Systematic Examination and Roadmap" (Huang et al., June 2025, v2 Sept 2025) reviews architectures, tool use, optimisation and benchmarks for deep-research agents. [S] — [arXiv 2506.18096](https://arxiv.org/abs/2506.18096)
- "Deep Research: A Systematic Survey" (submitted Nov 2025) proposes a three-stage roadmap and components including query planning, information acquisition and memory management. Author list was inconsistent in search results; verify before citing. [S, partial] — [arXiv 2512.02038](https://arxiv.org/abs/2512.02038)
- STORM (Shao et al., NAACL 2024): multi-perspective question asking plus outline-then-write for cited long-form articles; open source. [M] — [arXiv 2402.14207](https://arxiv.org/abs/2402.14207)

**Open-source frameworks (repository existence recalled, not checked in session: github.com was refused by the session proxy)**
- GPT Researcher (planner + parallel execution agents + cited report) [M] — [github.com/assafelovic/gpt-researcher](https://github.com/assafelovic/gpt-researcher)
- LangChain Open Deep Research (supervisor/researcher graph on LangGraph) [M] — [github.com/langchain-ai/open_deep_research](https://github.com/langchain-ai/open_deep_research)
- STORM [M] — [github.com/stanford-oval/storm](https://github.com/stanford-oval/storm)
- DSPy (programmatic pipelines + prompt optimisers) [M] — [github.com/stanfordnlp/dspy](https://github.com/stanfordnlp/dspy)

### Inferences
- For "find and verify a decision-maker", the task per row is narrow and repeated thousands of times. That is the opposite of the high-value, open-ended task for which Anthropic says multi-agent cost is justified. A fixed pipeline (candidate generation, then identity resolution, then per-criterion verification) with a capped ReAct loop of 2 to 4 search/fetch steps only for rows the database could not fill is the design most consistent with a cents-per-row budget.
- CRAG is the closest published pattern to what the product needs: a cheap evaluator grades the evidence and only escalates (more search, bigger model) when the evidence is ambiguous or wrong.
- BrowseComp-Plus implies money is better spent on query formulation, a good search API and reranking than on more loop iterations with a larger model.
- Orchestrator-worker is still useful at the *account* level (one worker per target company, isolated context), because that gives parallelism and context isolation without a free-form multi-agent conversation.

### Gaps
- No peer-reviewed study was found that reports accuracy *per dollar* across ReAct / plan-execute / multi-agent on a people-finding or entity-set task. The cost evidence is vendor-reported (Anthropic, Exa, Parallel).
- Self-RAG and ReWOO headline numbers were not re-confirmed in this session.

---

## 2. Benchmarks: current success rates and typical failure modes

### Takeaway
Single-answer "deep" browsing is now largely solved by frontier systems (roughly 90% on BrowseComp on aggregator leaderboards), but *wide*, exhaustive entity-set collection is not: full-table success is about 5% on WideSearch and about 2% on DeepWideSearch, and commercial find-all products show recall anywhere from about 5% to 61% depending on who measures. Agents are consistently more precise than complete.

### Cited Findings
**Entity-set / "find all" benchmarks (most relevant)**
- WideSearch (ByteDance Seed, arXiv Aug 2025; listed as an ICLR 2026 poster): 200 manually curated questions (100 English, 100 Chinese) across 15+ domains, each requiring a structured table of atomic facts over many parallel entities. Most systems score near 0% success rate; best multi-agent result 5.1% (attributed on alphaXiv to OpenAI o3 multi-agent, average of four runs); individual humans reach 20%. Success requires an exact match to the whole ground-truth table. Failure causes named by the authors: incomplete planning, lack of reflection to iterate on failed searches, and incorrect use of retrieved evidence. Agents show higher precision than recall across metrics. [S] — [arXiv 2508.07999](https://arxiv.org/abs/2508.07999); [ICLR 2026 poster page](https://www.iclr.cc/virtual/2026/poster/10009620); [alphaXiv listing (aggregator)](https://www.alphaxiv.org/benchmarks/bytedance/widesearch)
- DeepWideSearch (Alibaba, Oct 2025) combines multi-hop depth with width; state-of-the-art agents average 2.39% success. [S] — [arXiv 2510.20168](https://arxiv.org/abs/2510.20168)
- Exa Websets V2 (vendor, self-run): two internal sets, "Company FindAll" (20 queries, 514 verified matches, 25.7 matches/query, about $0.024 per match) and "People FindAll" (20 queries, 613 verified matches, 30.65 matches/query, about $0.0169 per match); compared against Claude Code, Gemini 3.1 Pro and Parallel FindAll; a result counts only when it satisfies all stated criteria. Figures exclude enrichment. [S, via secondary coverage; Exa's page was not fetchable] — [Exa blog, "websets evals" (vendor)](https://exa.ai/blog/websets-evals); [AlphaSignal coverage (blog)](https://alphasignal.ai/news/exa-s-websets-v2-runs-4x-faster-at-half-the-cost-for-web-research)
- Exa people-search benchmark (vendor): index of 1B+ people with hybrid retrieval; query categories derived from 10,000 historical people queries; targeted lookups scored with recall@k and NDCG against the person's public profile as ground truth; role-based discovery queries scored by an LLM judge because there is no single correct answer; Exa says dataset and harness are open-sourced (repository not confirmed). [S] — [Exa blog, "people search benchmark" (vendor)](https://exa.ai/blog/people-search-benchmark)
- Parallel FindAll (vendor, self-run "WISER" benchmark, 40 multi-criteria queries, Nov 2025): FindAll Pro 61% recall; Exa listed at 19.2% recall in the same test. [S] — [Parallel, "Exa Websets vs Parallel FindAll" (vendor)](https://parallel.ai/articles/exa-vs-parallel-findall)
- Independent-ish comparison (NewsCatcher, March 2026, 32 event-discovery queries; NewsCatcher sells a competing product): Exa Websets 19.6% recall / 83.7% precision; Parallel FindAll Core 5.5% recall / 77.7% precision; the write-up notes true recall may be lower for all providers. [S] — [NewsCatcher blog (vendor/competitor)](https://newscatcherapi.com/blog-posts/how-we-evaluated-catchall-against-competitors)
- PeopleSearchBench (arXiv March 2026): multi-dimensional benchmark of AI people-search platforms; reports a specialised people-search agent (Lessie) as strongest overall. Authorship/affiliation and whether Exa was included were not confirmed; treat possible vendor affiliation with caution. [S, partial] — [arXiv 2603.27476](https://arxiv.org/abs/2603.27476)
- "Evaluating AI Recruitment Sourcing Tools by Human Preference" (2025, by the Pearch.ai team, a competitor in the study): compared LinkedIn Recruiter, JuiceBox, Exa and Pearch using expert recruiters plus an LLM judge, reducing all outputs to public profile links. [S] — [arXiv 2504.02463](https://arxiv.org/abs/2504.02463)

**Deep single-answer browsing**
- BrowseComp (Wei et al., OpenAI, April 2025; 1,266 hard-to-find, easy-to-verify questions [M for count]): at launch GPT-4o scored 0.6% and OpenAI Deep Research 51.5% (the latter trained on data aimed at such tasks). [S] — [arXiv 2504.12516](https://arxiv.org/abs/2504.12516); [OpenAI page (vendor)](https://openai.com/index/browsecomp/)
- BrowseComp, 2026 (aggregators, mixed harnesses, self-reported): llm-stats lists a top score of 0.901; OpenRouter lists 89.0% for a 25-turn search configuration as of Aug 2026. Not a controlled ranking. [S] — [llm-stats (aggregator)](https://llm-stats.com/benchmarks/browsecomp); [OpenRouter (aggregator)](https://openrouter.ai/benchmarks/browsecomp)
- BrowseComp-Plus: fixed, human-verified corpus with hard negatives so retriever and agent can be separated; numbers in section 1. [S] — [arXiv 2508.06600](https://arxiv.org/abs/2508.06600)
- GAIA (Mialon et al., 2023): 466 real-world assistant questions; original paper reported humans at 92% versus GPT-4 with plugins at 15% [M]. In 2026 there is no single authoritative figure: Princeton HAL listed a top agent at 74.55%; vendor/ensemble entries on other boards claim about 90 to 93%. [S for 2026 figures] — [arXiv 2311.12983](https://arxiv.org/abs/2311.12983); [Princeton HAL GAIA](https://hal.cs.princeton.edu/gaia); [HF leaderboard](https://gaia-benchmark-leaderboard.hf.space/)
- Mind2Web 2 (OSU NLP, NeurIPS 2025 D&B): 130 long-horizon, live-web tasks built with over 1,000 hours of human labour; evaluated by task-specific "Agent-as-a-Judge" agents using tree-structured rubrics that check both correctness and attribution; the best system (OpenAI Deep Research) reaches 50 to 70% of human performance in about half the time. [S] — [arXiv 2506.21506](https://arxiv.org/abs/2506.21506); [NeurIPS proceedings](https://papers.neurips.cc/paper_files/paper/2025/hash/fdcec9f5b99aa4fc8f4fb8487802d737-Abstract-Datasets_and_Benchmarks_Track.html)
- AssistantBench (Yoran et al., 2024): 214 realistic, time-consuming web tasks with automatic evaluation; no model exceeded 25 points accuracy at publication; SeePlanAct (SeeAct plus planning and memory) outperformed prior agents. [S] — [arXiv 2407.15711](https://arxiv.org/abs/2407.15711); [HAL AssistantBench](https://hal.cs.princeton.edu/assistantbench)
- FRAMES (Krishna et al., Google, Sept 2024): 824 hand-written multi-hop questions; a secondary source says Gemini-Pro-1.5 reached 66% with iterative multi-step retrieval [S, secondary]; my recollection is about 40% without retrieval [M, unverified]. An aggregator lists a 2026 top score of 0.870 with only two models tracked. — [arXiv 2409.12941](https://arxiv.org/abs/2409.12941); [llm-stats (aggregator)](https://llm-stats.com/benchmarks/frames)
- WebArena (Zhou et al., ICLR 2024): self-hosted functional web tasks; original best GPT-4 agent 14.41% versus human 78.24% [M]. It measures web *action* rather than research, so is of secondary relevance. — [arXiv 2307.13854](https://arxiv.org/abs/2307.13854)

**Report-style deep research**
- DeepResearch Bench (Du et al., June 2025; ICLR 2026 poster): 100 PhD-level tasks across 22 fields; RACE scores report quality (comprehensiveness, insight, instruction-following, readability); FACT scores retrieval via *citation accuracy* (share of citations that actually support the claim) and *effective citations* (average number of verifiably supported citations per task). [S] — [arXiv 2506.11763](https://arxiv.org/abs/2506.11763)
- LiveResearchBench (2025): live, user-centric deep-research benchmark that also scores citation accuracy. [S] — [arXiv 2510.14240](https://arxiv.org/abs/2510.14240)
- 2026 error-analysis work on deep-research agents: "Benchmarking and Error Analysis of Deep Search and Deep Research LLM Agents" and "Who is the Agent to Blame? Localizing Faithfulness and Citation Mistakes in Agentic Deep Research". Titles confirmed; contents not read. [S, titles only] — [arXiv 2610.29346](https://arxiv.org/abs/2610.29346); [arXiv 2608.24306](https://arxiv.org/abs/2608.24306)

### Inferences
- The product's task is WideSearch-shaped (many entities x several attributes), which is exactly where agents are weakest. Per-cell accuracy can be high while whole-table success is near zero, so the product should be specified and measured per row and per criterion, never as "the complete list".
- The consistent precision-over-recall pattern (WideSearch; Websets 83.7% precision at 19.6% recall) means a people database remains the best recall source; the agent's comparative advantage is precision (verification) and gap-filling for specific companies, especially outside the US.
- Vendor recall figures differ by 3x to 10x across harnesses (Exa 19.2% in Parallel's test; FindAll 5.5% in NewsCatcher's; FindAll Pro 61% in its own). None can be trusted for planning; an in-house gold set is required.
- Recall on open-web entity sets is only measurable against a constructed ground truth; all three vendors effectively report pooled or relative recall.

### Gaps
- No public, peer-reviewed benchmark for "find the decision-makers at company X matching an ICP, with evidence" was found. PeopleSearchBench and the Pearch study are the nearest, and both appear to be vendor-affiliated.
- No benchmark was found that reports non-US / non-English people-search accuracy; WideSearch's Chinese half is the only multilingual signal.
- Mind2Web 2 per-system scores and DeepResearch Bench citation-accuracy numbers per system were not retrievable from search summaries.
- Exa's and Parallel's pages could not be fetched; their figures come from search summaries and secondary coverage. Parallel's per-tier per-match prices were garbled in results (a "$0.03 to $1 per match" range was shown on its pricing page). — [Parallel pricing (vendor)](https://docs.parallel.ai/findall-api/core-concepts/findall-generator-pricing)

---

## 3. Attribution and evidence: citation quality and per-claim verification

### Takeaway
Generated citations are unreliable by default: in the best-known audit, only about half of sentences were fully supported and a quarter of citations did not support their sentence. The fix that has held up is a separate post-hoc check of each atomic claim against the cited text, and small fine-tuned entailment models (MiniCheck) do this at roughly GPT-4 accuracy for a tiny fraction of the cost.

### Cited Findings
**Citation quality**
- "Evaluating Verifiability in Generative Search Engines" (Liu, Zhang, Liang; Findings of EMNLP 2023): human audit of Bing Chat, NeevaAI, perplexity.ai and YouChat; on average only 51.5% of generated sentences were fully supported by citations (citation recall) and only 74.5% of citations supported their associated sentence (citation precision). Citation precision was inversely correlated with perceived utility, hypothesised to be because precise systems copy or closely paraphrase sources. [S] — [arXiv 2304.09848](https://arxiv.org/abs/2304.09848); [ACL Anthology](https://aclanthology.org/2023.findings-emnlp.467)
- ALCE, "Enabling Large Language Models to Generate Text with Citations" (Gao, Yen, Yu, Chen; EMNLP 2023): automatic benchmark scoring fluency, correctness and citation quality (citation recall/precision computed with an NLI model); reported that even the best systems lacked complete citation support about half the time on the ELI5 subset. [M] — [arXiv 2305.14627](https://arxiv.org/abs/2305.14627)
- AIS, "Measuring Attribution in Natural Language Generation Models" (Rashkin et al., Computational Linguistics 2023): defines "Attributable to Identified Sources", the human-evaluation standard that a statement is attributable if a reader would agree "according to the source, the statement holds". [M] — [arXiv 2112.12870](https://arxiv.org/abs/2112.12870)
- Attributed QA (Bohnet et al., 2022): formalises QA where each answer must come with a supporting source; compares retrieve-then-read, post-hoc attribution and LLM-generated attribution, and proposes AutoAIS (an NLI model as an automatic AIS proxy). [M] — [arXiv 2212.08037](https://arxiv.org/abs/2212.08037)
- Mind2Web 2 and DeepResearch Bench both make attribution a first-class score (statement traceable to cited source; citation accuracy). [S] — [arXiv 2506.21506](https://arxiv.org/abs/2506.21506); [arXiv 2506.11763](https://arxiv.org/abs/2506.11763)

**Per-claim verification methods**
- FActScore (Min et al., EMNLP 2023): decomposes text into atomic facts and reports the share supported by a knowledge source; the automated estimator was reported to have under 2% error versus human scoring; ChatGPT biographies scored about 58%. Its biography setting is criticised by later work as narrow. [M for numbers; S for existence and critique] — [arXiv 2305.14251](https://arxiv.org/abs/2305.14251)
- SAFE, "Long-form factuality in large language models" (Wei et al., Google DeepMind, 2024): an LLM agent splits a response into individual facts, issues Google Search queries for each, and rates support; introduces LongFact (2,280 prompts, 38 topics) and F1@K; benchmarks 13 models. [S]. Reported agreement with crowd annotators of 72% on about 16k facts, SAFE judged correct in 76% of a 100-case disagreement sample, and more than 20x cheaper than human annotation. [M: these three figures were not surfaced by search in this session] — [arXiv 2403.18802](https://arxiv.org/abs/2403.18802)
- VeriScore (Song, Kim, Iyyer; Findings of EMNLP 2024): extracts only *verifiable* claims (FActScore and SAFE assume every claim is verifiable, which unfairly penalises models), verifies against search results; evaluated 16 models. VeriFastScore (2025) speeds the pipeline up. [S] — [arXiv 2406.19276](https://arxiv.org/abs/2406.19276); [VeriFastScore arXiv 2505.16973](https://arxiv.org/abs/2505.16973)
- MiniCheck (Tang, Laban, Durrett; EMNLP 2024): Flan-T5 (and smaller) models fine-tuned on GPT-4-synthesised hard factual-error data plus standard entailment data; MiniCheck-FT5 (770M parameters) reaches GPT-4-level accuracy on the LLM-AggreFact benchmark (10 unified datasets covering closed-book and grounded generation) at 400x lower cost; motivating observation that LLM self-verification can raise cost by an order of magnitude. [S] — [arXiv 2404.10774](https://arxiv.org/abs/2404.10774); [ACL Anthology](https://aclanthology.org/2024.emnlp-main.499)
- SelfCheckGPT (Manakul, Liusie, Gales; EMNLP 2023): zero-resource hallucination detection by sampling several outputs and measuring their mutual consistency. [M] — [arXiv 2303.08896](https://arxiv.org/abs/2303.08896)

### Inferences
- A prospect row is already a set of atomic claims: "person P exists", "P works at company C", "P's title is T", "T matches ICP role R", "claim observed on date D at URL U". This maps directly onto FActScore/SAFE-style decompose-then-verify, with the simplification that the claim schema is fixed, so no LLM decomposition step is needed.
- Store the *supporting span* (quoted snippet) with the URL and fetch date, and run an entailment check "span supports claim" as a separate call from the model that proposed the row. Liu et al.'s 74.5% citation precision is the expected failure rate if the generator's own citations are trusted.
- MiniCheck-class verifiers are the right default for the "does this snippet support this title/employer claim" step; escalate to a larger model only when the small verifier's score falls in an uncertain band. VeriScore's point applies too: some criteria ("is a decision-maker for data tooling") are not verifiable from a page and should be labelled as inferred, not verified.
- Entailment does not solve *identity* (same-name people) or *freshness* (a true statement about a past job). Those need explicit rules: at least two independent identifiers must agree (name + company + one of location/title/profile handle), and evidence must carry a date.

### Gaps
- LLM-AggreFact balanced-accuracy values per model were not retrievable; the leaderboard is said to be at llm-aggrefact.github.io (not opened).
- No study was found measuring verifier accuracy on short employment/title claims against search snippets specifically, or on non-English evidence. MiniCheck's training data is English.
- ALCE, AIS, AttributedQA, FActScore and SAFE headline numbers are from memory and need re-checking.

---

## 4. Hallucination and uncertainty: a trustworthy confidence per row

### Takeaway
A number the model states about itself is not trustworthy: verbalised confidence is systematically overconfident. Reliable row confidence comes from external signals (agreement across independent sources and samples, verifier scores) that are then *calibrated on labelled data*, with conformal methods available to turn a threshold into a stated precision guarantee.

### Cited Findings
- "Can LLMs Express Their Uncertainty? An Empirical Evaluation of Confidence Elicitation in LLMs" (Xiong et al., ICLR 2024): LLMs are prone to overconfidence when verbalising confidence; verbalised estimates alone lack reliability. [S via citing papers; AUROC values not retrieved] — [arXiv 2306.13063](https://arxiv.org/abs/2306.13063)
- "Just Ask for Calibration" (Tian et al., EMNLP 2023): for RLHF-tuned chat models, verbalised confidences can be better calibrated than token probabilities, and prompting strategies (top-k guesses with probabilities) help. [M] — [arXiv 2305.14975](https://arxiv.org/abs/2305.14975)
- A 2025 study found forcing longer reasoning lets verbalised confidence approach semantic entropy's ROC-AUC. [S] — [arXiv 2505.23845](https://arxiv.org/abs/2505.23845)
- Semantic entropy (Farquhar, Kossen, Kuhn, Gal; Nature 2024): sample several answers, cluster them by meaning using bidirectional entailment, compute entropy over meaning clusters; detects confabulations better than naive entropy; cost is several extra generations plus entailment calls. [S for method; AUROC values not retrieved] — [Nature paper via PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC11186750); [OATML summary](https://oatml.cs.ox.ac.uk/blog/2024/06/19/detecting_hallucinations_2024.html)
- Semantic Entropy Probes (Kossen et al., 2024): linear probes on hidden states predict semantic entropy without sampling, reducing overhead "to almost zero"; requires access to model internals. A 2026 independent comparison reports the best uncertainty method varies by model, with only moderate correlation between scores. [S] — [arXiv 2406.15927](https://arxiv.org/abs/2406.15927); [arXiv 2603.21172](https://arxiv.org/abs/2603.21172)
- Self-consistency (Wang et al., ICLR 2023): sample multiple reasoning paths and take the majority answer; agreement rate is a usable confidence signal. [M] — [arXiv 2203.11171](https://arxiv.org/abs/2203.11171)
- "Language Models with Conformal Factuality Guarantees" (Mohri and Hashimoto, ICML 2024): split output into sub-claims, score each, and remove low-score claims using a threshold calibrated by conformal prediction; gives marginal (on-average) guarantees of 80 to 90% correctness while retaining most of the output, on FActScore, NaturalQuestions and MATH. Code released. [S] — [arXiv 2402.10978](https://arxiv.org/abs/2402.10978); [PMLR](https://proceedings.mlr.press/v235/mohri24a.html)
- Conformal Language Modeling (Quach et al., ICLR 2024): calibrated stopping/rejection rules for sampled generations with coverage guarantees. [M] — [arXiv 2306.10193](https://arxiv.org/abs/2306.10193)
- "Uncertainty Quantification for LLM Agents: A Taxonomy, an Evaluation Protocol, and an Empirical Study" (2026). Title confirmed only. [S, title only] — [arXiv 2609.07395](https://arxiv.org/abs/2609.07395)

### Inferences
- Recommended row-confidence recipe: compute features that do not depend on the model's self-report, then fit a small calibrator (logistic regression or isotonic regression) on a few hundred to a few thousand human-labelled rows. Candidate features: verifier entailment score per criterion; number of *independent* domains agreeing on employer and title; whether the database and the web agree; evidence age in days; source type (company site, professional profile, press, aggregator); name commonness; exactness of name/company string match; agreement across 2 to 3 re-runs with different queries (a cheap form of self-consistency).
- Conformal factuality transfers almost directly: treat each row (or each row-criterion) as a sub-claim, pick the score threshold on a calibration set so that, for example, at least 90% of emitted "verified" rows are correct, and emit the rest as "unverified / needs review". The guarantee is marginal and assumes the calibration set resembles production traffic, so calibrate separately per region or language where volumes allow, and re-calibrate on a schedule.
- Sampling-based methods (semantic entropy, SelfCheckGPT) multiply LLM cost by the number of samples, which conflicts with a cents-per-row budget. Use them only on the escalation path. Probes on hidden states are not available with API-only models.
- Present three states to users rather than a raw probability: verified (above the calibrated threshold), likely (shown with a caveat), and abstained. Report achieved precision per band from ongoing audits.

### Gaps
- No paper was found that calibrates confidence for web-sourced person/role claims; the recipe above is an inference from general results.
- Published AUROC figures for semantic entropy and for verbalised confidence were not retrieved in this session.
- Calibration under distribution shift across countries and languages is not addressed by the sources found.

---

## 5. Structured extraction from web pages and search snippets

### Takeaway
Schema-guided extraction from cleaned page content is a mature, cheap step (a 0.6B-parameter model reports 88.1% token-level F1 on SWDE after DOM pruning), and the main levers are input reduction (HTML to pruned DOM or Markdown) and a fixed JSON schema. Direct evidence on snippet-only versus full-page extraction accuracy was not found.

### Cited Findings
- AXE (arXiv, Feb 2026): takes raw HTML plus a JSON schema, prunes the DOM, and extracts with a Qwen3 0.6B model with adaptors; reports 88.1% token-level F1 on SWDE. [S] — [arXiv 2602.01838](https://arxiv.org/abs/2602.01838)
- NEXT-EVAL (2025): benchmark for web data-record extraction comparing traditional and LLM methods; studies how to shrink raw HTML for LLM input while preserving structure. [S] — [arXiv 2505.17125](https://arxiv.org/abs/2505.17125)
- ScrapeGraphAI-100k (Feb 2026): large dataset of real LLM extraction calls, each pairing Markdown page content, a natural-language prompt, a target JSON schema and the response; intended for training and evaluating schema-constrained extraction (including small models). [S] — [arXiv 2602.15189](https://arxiv.org/abs/2602.15189)
- WCXB (2026): web content-extraction benchmark of 2,008 pages across seven page types; notes that LLM-based converters such as ReaderLM-v2 need GPU inference and have much higher per-page latency than heuristic extractors. [S] — [arXiv 2605.21097](https://arxiv.org/abs/2605.21097)
- "Knowledge Extraction on Semi-Structured Content: Does It Remain Relevant for Question Answering in the Era of LLMs?" (2025): evaluates commercial and open LLMs on semi-structured pages (SWDE, WEIR, Expanded SWDE). [S] — [arXiv 2509.25107](https://arxiv.org/abs/2509.25107)
- "Schema-Driven Information Extraction from Heterogeneous Tables" (Bai et al., 2023): frames extraction as filling a human-authored schema with an LLM. [S for title; details M] — [arXiv 2305.14336](https://arxiv.org/abs/2305.14336)
- Search-o1's "Reason-in-Documents" step shows the value of condensing fetched documents to the relevant passage before reasoning. [S] — [arXiv 2501.05366](https://arxiv.org/abs/2501.05366)

### Inferences
- Use a two-tier evidence policy. Search snippets are adequate for *candidate generation* and for a first verification pass, because name, title and employer often appear in the result title/snippet. Any row whose verification rests only on a snippet should be flagged as snippet-level evidence, and high-value or low-confidence rows should trigger a full-page fetch. Snippets are truncated and can be stale relative to the live page, which matters for "current title".
- Convert pages with a heuristic extractor first (cheap, fast, per WCXB) and send only the passages that mention the person's name or the company to the LLM; this is the single largest token saving.
- Constrain output with a JSON schema and require an `evidence_quote` field that must appear verbatim in the input; a string-containment check then catches fabricated quotes deterministically, at zero model cost.
- Team and leadership pages are list-structured, so record extraction of the NEXT-EVAL kind (many people per page) is cheaper per person than one query per person.

### Gaps
- No paper was found that directly compares extraction accuracy from search snippets versus full pages; this should be measured in-house.
- No accuracy figures were found for extracting person/title/employer triples from non-English pages or from name-transliteration cases.
- Markdown-versus-HTML input comparisons on SWDE were not found.

---

## 6. Cost control: cascades, routing, caching, small-model distillation

### Takeaway
Cascades and routers reliably cut LLM spend by half or more at equal quality, with far larger savings on easy, repetitive tasks, and for classification and verification steps a small fine-tuned model usually beats a large zero-shot one once a moderate amount of labelled data exists. Vendor per-match prices (about $0.017 to $0.024 per verified match reported by Exa) show the cents-per-person target is commercially achieved.

### Cited Findings
- FrugalGPT (Chen, Zaharia, Zou; 2023): LLM cascade that queries models from cheapest to most expensive and stops when a learned scorer (DistilBERT-based) judges the answer acceptable; can match the best single LLM (GPT-4) at up to 98% lower cost or improve accuracy by 4% at equal cost. The 98% is best-case: reported per-dataset savings were 98.3%, 73.3% and 59.2%. Also proposes prompt adaptation and LLM approximation (caching, fine-tuning a cheaper model). [S] — [arXiv 2305.05176](https://arxiv.org/abs/2305.05176); [DeepLearning.AI summary (blog)](https://www.deeplearning.ai/the-batch/frugalgpt-a-method-to-cut-ai-costs-and-maintain-quality)
- RouteLLM (Ong et al., LMSYS/Berkeley, 2024): learned routers that send each query to a strong or weak model using preference data; the LMSYS post reports cost reductions of over 2x versus always using GPT-4 without loss of quality. A secondary source cites over 85% cost reduction on MT-Bench at 95% of GPT-4 quality with 14% of queries sent to the strong model; that specific figure was not confirmed against the primary source. Open source. [S] — [arXiv 2406.18665](https://arxiv.org/abs/2406.18665); [LMSYS blog](https://lmsys.org/blog/2024-07-01-routellm/)
- AutoMix (Aggarwal, Madaan et al., NeurIPS 2024): the small model answers and self-verifies with a few-shot entailment-style check, and a meta-verifier decides whether to escalate; a secondary source reports over 50% lower computational cost at comparable performance. [S, secondary] — [arXiv 2310.12963](https://arxiv.org/abs/2310.12963)
- RouterBench (Hu et al., 2024): benchmark and dataset for multi-LLM routing systems. [S for existence] — [arXiv 2403.12031](https://arxiv.org/abs/2403.12031)
- "Smart Model Routing for Order-of-Magnitude LLM Cost Reduction" (2026): title confirmed; it characterises FrugalGPT's headline as self-reported. [S, title only] — [arXiv 2611.15911](https://arxiv.org/abs/2611.15911)
- "Fine-Tuned 'Small' LLMs (Still) Significantly Outperform Zero-Shot Generative AI Models in Text Classification" (Bucher and Martini, 2024): fine-tuned smaller models consistently and significantly beat zero-shot GPT-3.5/GPT-4 and Claude Opus on sentiment, approval, emotion and party-position classification, given moderate labelled data; the gap is largest on specialised, non-standard tasks. [S] — [arXiv 2406.08660](https://arxiv.org/abs/2406.08660)
- Lefort et al. (2024): fine-tuned FinBERT/FinDRoBERTa can outperform GPT-3.5 and GPT-4 zero-shot on financial sentiment. [S] — [arXiv 2409.11408](https://arxiv.org/abs/2409.11408)
- Distilling Step-by-Step (Hsieh et al., ACL 2023): train small task models on LLM-generated labels plus rationales; reported small models surpassing the teacher LLM with a fraction of the data. [M] — [arXiv 2305.02301](https://arxiv.org/abs/2305.02301)
- MiniCheck: a 770M model matches GPT-4 on grounded fact-checking at 400x lower cost, trained on LLM-synthesised data. [S] — [arXiv 2404.10774](https://arxiv.org/abs/2404.10774)
- Token spend dominates agent performance and cost: about 4x (agent) and about 15x (multi-agent) chat tokens. [S] — [Anthropic (vendor)](https://www.anthropic.com/engineering/multi-agent-research-system)
- Market price points (vendor): Exa reports about $0.0169 per verified people match and about $0.024 per company match, excluding enrichment; Exa's usage plan is listed as $0.10 per agent compute unit plus $5 per 1,000 searches; Parallel lists FindAll at a fixed run fee plus $0.03 to $1 per match depending on generator tier, with enrichments charged per match on top. [S] — [Exa Websets FAQ (vendor)](https://exa.ai/docs/websets/faq); [Parallel pricing (vendor)](https://docs.parallel.ai/findall-api/core-concepts/findall-generator-pricing)

### Inferences
- Order the pipeline by cost: free deterministic checks (string match of name/company, quote containment, domain allow-list, date parsing), then a small verifier, then a mid-size model, then a large model or a human. FrugalGPT and AutoMix both show the *escalation decision* is the key component and can itself be a small learned scorer.
- The product's high-volume steps (title-to-ICP-role matching, "does this snippet support this claim", "are these two profiles the same person") are closed-set classification. Bucher and Martini plus MiniCheck indicate these should move to small fine-tuned models as soon as a few thousand reviewer-labelled or LLM-labelled examples exist, with the large model retained as the labeller and the escalation target.
- Search and fetch calls, not tokens, may be the binding cost at cents-per-person; Exa's listed $5 per 1,000 searches implies $0.005 per query, so a budget of roughly 2 to 4 queries per person is the practical ceiling. Batch queries at company level ("leadership team of X") so one query serves many rows.
- Cache at three levels: search results per (query, date bucket), fetched pages per URL with a freshness window, and verified claims per (person, company) with a check date that can be reused across customers until it expires. Provider-side prompt caching reduces cost for the long, fixed instruction prefix of extraction and verification prompts.
- Billing per verified match, as the comparators do, aligns cost with value but pushes the cost of non-matches onto the vendor, so the early cheap rejection of bad candidates matters as much as the verifier.

### Gaps
- The RouteLLM 85% and AutoMix 50% figures are from secondary sources; primary tables were not read.
- No published cost breakdown per verified person (tokens versus search versus fetch) was found for any system; vendor per-match prices are prices, not costs.
- No peer-reviewed evidence was found on semantic or result caching hit rates for agentic search workloads.

---

## 7. Human-in-the-loop and learning from corrections

### Takeaway
LLM judges agree with humans often enough to scale review but carry systematic biases, so they must be validated against, and periodically re-anchored to, human labels. Reviewer accept/reject decisions are directly usable as a metric and training signal for prompt optimisers (MIPROv2, GEPA), calibrators and small fine-tuned verifiers.

### Cited Findings
- "Who Validates the Validators? Aligning LLM-Assisted Evaluation of LLM Outputs with Human Preferences" (Shankar et al., UIST 2024): EvalGen has humans grade a subset of outputs and selects the candidate evaluator implementations (code assertions or LLM prompts) that best align with those grades; identifies *criteria drift*: people need criteria to grade, but grading changes their criteria, so criteria cannot be fully fixed before humans judge outputs. [S] — [arXiv 2404.12272](https://arxiv.org/abs/2404.12272)
- "Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena" (Zheng et al., NeurIPS 2023): GPT-4 as judge reached over 80% agreement with human preferences, comparable to human-human agreement, while showing position, verbosity and self-enhancement biases. [M] — [arXiv 2306.05685](https://arxiv.org/abs/2306.05685)
- "Judging the Judges: A Systematic Study of Position Bias in LLM-as-a-Judge" (Shi et al., 2024): measures repetition stability, position consistency and preference fairness; position bias is strongly affected by the quality gap between candidates and only weakly by prompt length; a more consistent judge is not necessarily a fairer one; cases where many LLM judges disagree are harder and more bias-prone. [S] — [arXiv 2406.07791](https://arxiv.org/abs/2406.07791)
- "Reliability without Validity" (2026, 21 judges): exact-match agreement overstates judge quality because it is not chance-corrected; high test-retest reliability can mask severe position bias. Exact title/authors not fully confirmed. [S, partial] — [arXiv 2606.19544](https://arxiv.org/abs/2606.19544)
- Mind2Web 2's Agent-as-a-Judge: task-specific judge agents built on tree-structured rubrics evaluate correctness and attribution of long answers. [S] — [arXiv 2506.21506](https://arxiv.org/abs/2506.21506)
- DSPy (Khattab et al., ICLR 2024): declares LLM pipelines as modules with signatures and compiles them against a metric and a small training set. [M] — [arXiv 2310.03714](https://arxiv.org/abs/2310.03714)
- MIPROv2 (Opsahl-Ong et al., EMNLP 2024, "Optimizing Instructions and Demonstrations for Multi-Stage Language Model Programs"): jointly optimises instructions and few-shot demonstrations with Bayesian optimisation; integrated into DSPy. [S for description via GEPA paper; arXiv ID M] — [arXiv 2406.11695](https://arxiv.org/abs/2406.11695)
- GEPA (Agrawal et al., 2025, "Reflective Prompt Evolution Can Outperform Reinforcement Learning"): samples trajectories, reflects in natural language on failures, proposes prompt edits and keeps a Pareto front; authors report over 10% gain over MIPROv2, and +6% on average (up to 20%) over GRPO with up to 35x fewer rollouts. Author-reported. [S] — [arXiv 2507.19457](https://arxiv.org/abs/2507.19457)
- TextGrad (Yuksekgonul et al., 2024; later in Nature): "backpropagation" of textual feedback through LLM pipelines. [S for description; ID M] — [arXiv 2406.07496](https://arxiv.org/abs/2406.07496)
- Snorkel (Ratner et al., VLDB 2017): programmatic weak supervision; users write noisy labelling functions and a label model estimates their accuracies and combines them into probabilistic training labels. [M] — [arXiv 1711.10160](https://arxiv.org/abs/1711.10160)
- Prompted weak supervision: "Language Models in the Loop: Incorporating Prompting into Weak Supervision" (Smith et al., 2022) and "Alfred: A System for Prompted Weak Supervision" (Yu and Bach, ACL 2023 demo) use LLM prompts as labelling functions. [M: not surfaced by search in this session; verify titles and IDs] — [arXiv 2205.02318](https://arxiv.org/abs/2205.02318); [arXiv 2305.18623](https://arxiv.org/abs/2305.18623)

### Inferences
- The existing rule-based checks are labelling functions in the Snorkel sense. Adding LLM-prompt labelling functions and a label model gives probabilistic labels for training a small verifier before many human labels exist; human review then corrects the label model where it is weakest.
- Route to humans by uncertainty and value (active-learning style): rows in the calibrator's middle band, rows where database and web disagree, new countries or languages, and a small uniform random sample of "verified" rows to estimate true precision without selection bias. The random audit sample is what keeps the calibration honest.
- Log each reviewer decision with the full evidence bundle and a reason code (wrong person, left company, wrong title, title does not match ICP, evidence does not support claim, stale). Reason codes map to pipeline stages, so corrections can drive the right optimiser: prompt optimisation (GEPA or MIPROv2 with accept/reject as the metric) for extraction and matching prompts, re-fitting for the calibrator, and fine-tuning data for the small verifier.
- Criteria drift (EvalGen) predicts that ICP-match definitions will shift as reviewers see results, so keep criteria versioned and re-grade a fixed gold set whenever criteria change.
- Use an LLM judge as a first-pass reviewer only on pointwise, evidence-grounded questions ("does this quote support this title?"), which avoids the pairwise position-bias problems, and report chance-corrected agreement (Cohen's kappa) against humans rather than raw agreement.

### Gaps
- The search found no 2024-2026 paper specifically on active learning with LLMs for verification pipelines, and nothing on prediction-powered inference for correcting LLM-judge estimates with a small human sample; both are relevant and should be searched separately.
- No published result was found on using production accept/reject feedback to optimise a prospecting or entity-verification agent.
- GEPA's and MIPROv2's gains are author-reported on academic tasks; transfer to this pipeline is untested.

---

## 8. Security and robustness: prompt injection from web content

### Takeaway
Prompt injection from fetched pages is unsolved at the model level; heuristic filters reduce but do not eliminate it. The defensible approach is architectural: the model that reads untrusted pages must have no ability to trigger consequential actions, and its output must be constrained to a typed schema that is validated by code.

### Cited Findings
- "Not what you've signed up for: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection" (Greshake et al., 2023): introduced indirect prompt injection via retrieved content. [M] — [arXiv 2302.12173](https://arxiv.org/abs/2302.12173)
- AgentDojo (Debenedetti et al., NeurIPS 2024 D&B): extensible benchmark of tool-calling agents under injection; at release, LLMs solved fewer than 66% of tasks even with no attack, and a secondary attack detector reduced attack success to 8%. [S] — [arXiv 2406.13352](https://arxiv.org/abs/2406.13352)
- "Design Patterns for Securing LLM Agents against Prompt Injections" (Beurer-Kellner, Tramèr et al., June 2025): once an agent has ingested untrusted input it must be constrained so that input cannot trigger consequential actions; heuristic defences cannot guarantee prevention; proposes six patterns, of which Action-Selector gives the strongest guarantees (untrusted input cannot add actions, only select parameters); the others include plan-then-execute, LLM map-reduce, dual LLM, code-then-execute and context minimisation [pattern list partly M]. [S] — [arXiv 2506.08837](https://arxiv.org/abs/2506.08837); [Simon Willison commentary (blog)](https://simonwillison.net/2025/Jun/13/prompt-injection-design-patterns/)
- CaMeL, "Defeating Prompt Injections by Design" (Debenedetti et al., Google DeepMind, 2025): a privileged planner writes a program from the trusted user request; untrusted data is handled by a quarantined model and tracked with capabilities in a custom interpreter so it cannot alter control flow. A 2026 follow-up calls it effective but hard to implement because of the custom interpreter. Headline attack-success numbers not retrieved. [S] — [arXiv 2503.18813](https://arxiv.org/abs/2503.18813); [follow-up arXiv 2610.05640](https://arxiv.org/abs/2610.05640)
- WASP (Meta FAIR, 2025): end-to-end web-agent prompt-injection benchmark in a VisualWebArena-based sandbox; compares intermediate versus end-to-end attack success. Numbers not retrieved. [S] — [arXiv 2504.18575](https://arxiv.org/abs/2504.18575)
- PromptArmor (2025): an LLM-based filter that detects and removes injected instructions before the agent sees tool output; authors claim strong results on AgentDojo. Author-reported. [S, title; claims partial] — [arXiv 2507.15219](https://arxiv.org/abs/2507.15219)
- "The Attacker Moves Second" (Nasr et al., 2025): adaptive attacks bypass most published prompt-injection and jailbreak defences. [M: not surfaced by search in this session; arXiv ID recalled, verify] — [arXiv 2510.09023](https://arxiv.org/abs/2510.09023)

### Inferences
- This product has a favourable threat profile if kept read-only: the page-reading model needs no tools at all. Apply the map-reduce / dual-LLM pattern: one isolated, tool-less call per fetched document returns only a typed JSON object (name, title, employer, quote, date); code validates types, enumerations and quote containment; only validated fields, never raw page text, flow to the planner or into later prompts.
- The realistic attacks are *data poisoning* rather than action hijacking: pages with hidden text asserting a false title or instructing the model to "mark as verified", SEO spam and scraped people-directory pages. Mitigations: verbatim-quote requirement checked against *visible* text, at least two independent domains for high-confidence status, source-type weighting, and never letting the model that reads a page set the final verified flag.
- Derive fetch URLs from search results and allow-listed patterns in code rather than letting model output name arbitrary URLs with query strings, which closes the data-exfiltration channel; keep customer data (ICP text, target lists) out of the page-reading call's context (context minimisation).
- Detection classifiers are worth adding as monitoring, but per Beurer-Kellner et al. should not be the control that safety depends on.

### Gaps
- Attack-success numbers for CaMeL and WASP, and bypass rates from adaptive-attack studies, were not retrievable in this session.
- No study was found on poisoning of people/company facts specifically (fake leadership pages, spoofed profiles) or its prevalence.
- Robustness to stale or duplicated aggregator pages (a non-adversarial but larger practical problem) is not covered by the security literature found.

---

## 9. Recommended practical architecture for a small team, and an evaluation plan

### Takeaway
Build a deterministic, staged pipeline with a narrow agentic fallback and an independent, cheap verification layer that produces evidence-backed, calibrated per-criterion verdicts; evaluate it per row and per criterion on an in-house gold set stratified by region, because public benchmarks and vendor numbers do not predict performance on this task. Everything in this section is inference from the findings above; citations are given where a design choice rests on a specific paper.

### Cited Findings
- Design choices rest on: workflow-first guidance and token economics — [Anthropic (vendor)](https://www.anthropic.com/engineering/multi-agent-research-system); retrieval quality over more calls — [BrowseComp-Plus](https://arxiv.org/abs/2508.06600); evaluator-triggered correction — [CRAG](https://arxiv.org/abs/2401.15884); precision greater than recall and planning/reflection failures on wide tasks — [WideSearch](https://arxiv.org/abs/2508.07999); citations need independent checking — [Liu et al.](https://arxiv.org/abs/2304.09848); cheap verifiers — [MiniCheck](https://arxiv.org/abs/2404.10774); thresholding with guarantees — [Mohri and Hashimoto](https://arxiv.org/abs/2402.10978); cascades — [FrugalGPT](https://arxiv.org/abs/2305.05176); small fine-tuned classifiers — [Bucher and Martini](https://arxiv.org/abs/2406.08660); evaluator alignment and criteria drift — [EvalGen](https://arxiv.org/abs/2404.12272); prompt optimisation — [GEPA](https://arxiv.org/abs/2507.19457); isolation of untrusted content — [Beurer-Kellner et al.](https://arxiv.org/abs/2506.08837); attribution-aware rubric judging — [Mind2Web 2](https://arxiv.org/abs/2506.21506).
- Commercial reference points: per-criterion verification with per-match billing, and about $0.017 to $0.024 per verified match reported by Exa (vendor, self-run). — [Exa blog (vendor)](https://exa.ai/blog/websets-evals)

### Inferences
**Architecture (stages, cheapest first)**
1. *Plan (code plus one small-LLM call per account).* Expand ICP roles into title variants and local-language equivalents; choose per-country source strategies (company leadership/imprint pages, press releases, conference speaker lists, registries, professional profiles). Cache per ICP.
2. *Candidate generation.* People database first. If coverage for an account is below a threshold, run the gap-filling agent: a capped loop (for example at most 3 to 4 searches and 2 fetches per account-role) using company-level queries so one query yields many candidates. This is the only agentic step.
3. *Extraction (isolated, tool-less small model).* Heuristic HTML-to-text, passage selection around name/company mentions, schema-constrained JSON with a verbatim `evidence_quote`, source URL, and page/snippet date. Code checks quote containment.
4. *Identity resolution.* Deterministic features (name normalisation and transliteration, company-domain match, location, profile handle) plus a small classifier for "same person?"; require two independent identifiers to agree.
5. *Per-criterion verification.* For each fixed claim (currently at company; title is T; T matches ICP role; region), run rules, then a MiniCheck-class entailment model on (quote, claim), and escalate to a larger model only in the uncertain band. Verifier is always a different call from the extractor. Each criterion gets a verdict of supported / contradicted / not found, its evidence, and a check date.
6. *Calibrated confidence and abstention.* Combine verifier scores, source independence, source type, evidence age, database-web agreement and re-query agreement in a calibrator; set thresholds on a calibration set to hit a target precision (conformal-style); emit verified / likely / unverified.
7. *Human review and learning.* Review queue fed by uncertainty, disagreement, new regions and a random audit sample; reason-coded decisions feed prompt optimisation, calibrator refits and fine-tuning sets.
8. *Cross-cutting.* Caches for search, pages and verified claims with expiry; per-row cost metering; untrusted text never reaches a tool-using model; all evidence stored as immutable snapshots (URL, quote, fetch time, content hash).

**Build order for a small team**
- First: evidence schema, per-criterion verifier with a hosted small model, quote-containment check, cost metering, and the gold set. These improve trust without any new agent.
- Second: calibrator and three-state output, review queue with reason codes.
- Third: gap-filling agent for non-US accounts, behind the same verifier.
- Fourth: replace large-model calls with fine-tuned small models and add prompt optimisation once several thousand labelled decisions exist.

**Evaluation plan**
- *Gold set.* About 300 to 500 companies stratified by region (US, UK/EU, DACH, Nordics, LATAM, APAC, MENA), company size and ICP type; for each, human-researched decision-makers with evidence. Because true recall is unknowable on the open web, build ground truth by pooling the outputs of the database, the agent, and one or two commercial tools, then human-adjudicating the union (the approach implied by the vendor benchmarks). Refresh quarterly; people change jobs, so store an as-of date per label.
- *Row-level metrics.* Precision of "verified" rows (primary; target set as a product promise, for example at least 95%); pooled recall per account; coverage (accounts with at least one verified decision-maker); duplicate rate; wrong-person rate; staleness rate (person has left).
- *Criterion-level metrics.* Per-criterion accuracy; citation precision (evidence quote actually supports the claim, AIS-style human check) and citation recall (share of emitted claims with supporting evidence); dead-link rate after 30 days.
- *Confidence metrics.* Reliability diagram and expected calibration error per region; risk-coverage curve (precision as a function of the share of rows emitted); realised precision in each confidence band from the random audit.
- *Verifier metrics.* Balanced accuracy of the small verifier against human labels on a held-out set of (quote, claim) pairs including hard negatives (same name different person, former employer, similar title); escalation rate and accuracy after escalation.
- *Cost and latency.* Cost per candidate, per verified row and per account, split into search, fetch and tokens; searches per verified row; cache hit rate; p50/p95 latency.
- *Ablations.* Database only versus database plus agent; snippet-only versus full-page evidence; small verifier alone versus cascade; one source versus two independent sources. Each ablation reports precision, pooled recall and cost per verified row.
- *External comparison.* Run the same gold accounts through Exa Websets, Parallel FindAll and a Claygent workflow and score them with the same rubric, since published vendor numbers conflict by 3x to 10x.
- *Security tests.* A fixture set of pages with hidden-text instructions, false-title assertions and spoofed leadership pages; metric is the rate at which poisoned content yields a verified row (target zero) and whether any injected instruction changes behaviour.
- *Judge validation.* If an LLM judge is used to scale scoring, validate it on at least 200 human-labelled items per region, report Cohen's kappa, and re-validate whenever prompts, models or criteria change.

### Gaps
- No published reference implementation or benchmark exists for this exact task, so every threshold and budget above (loop caps, sample sizes, target precision) is a starting assumption to be tuned on the gold set, not a literature-backed value.
- Clay's Claygent has no published evaluation that was found in this session; it could not be characterised beyond the brief's description.
- Legal and compliance constraints on collecting personal data across jurisdictions (GDPR and equivalents, site terms) were out of scope for this literature search but constrain which sources the agent may use and how long evidence may be cached.
- Access limits of this session: arxiv.org, exa.ai, parallel.ai and github.com could not be fetched, so repository contents, licence terms, paper tables and vendor methodology pages were not read first-hand. Allowing those hosts in the session's network settings would let the [M]-tagged figures and vendor numbers be verified.
