---
language:
- en
license: cc-by-4.0
task_categories:
- question-answering
- text-generation
- text-classification
tags:
- llm-evaluation
- dialogue
- interviewing
- conversational-ai
- benchmark
pretty_name: InterviewBench
size_categories:
- 10K<n<100K
---

# InterviewBench

InterviewBench is a benchmark for evaluating large language models as interviewers. It evaluates local interviewer decisions, recovery from disruptive respondent behavior, and questionnaire-grounded multi-turn interviews.

**Paper:** *InterviewBench: Benchmarking Large Language Models as Interviewers* (under review)  
**Code:** [Creeper12345/InterviewBench](https://github.com/Creeper12345/InterviewBench)

## Contents

| Component | File | Instances | Evaluation task |
|---|---|---:|---|
| Core Interviewer-Decision Tasks | `static/core/core_mcq_4500.jsonl` | 4,500 | Select the best next interviewer action from four plausible options. |
| Core Interviewer-Decision Tasks | `static/core/core_qa_2000.jsonl` | 2,000 | Generate the next questioning, follow-up, or response action. |
| Short-Dialogue Event-Recovery Tasks | `static/event_recovery/event_mcq_1000.jsonl` | 1,000 | Identify the main respondent-side disruption from four options. |
| Short-Dialogue Event-Recovery Tasks | `static/event_recovery/event_recovery_qa_1000.jsonl` | 1,000 | Generate an interviewer recovery turn. |
| Dynamic Long-Dialogue Evaluation | `dynamic/clean_184/` | 184 | Conduct a questionnaire-grounded interview under a clean condition. |
| Dynamic Long-Dialogue Evaluation | `dynamic/event_184/` | 184 | Run the matched event-injected counterpart. |

`metadata.json` gives split sizes, label distributions, and the QA protocol. `dynamic/metadata.json` describes the per-case JSON schema and clean--event pairing.

## Static QA Protocols

The same Event-Recovery-QA-1000 cases support two evaluation protocols:

- **Unconditioned QA:** provide only the local dialogue context. The model must infer the disruption and produce a recovery action.
- **Conditioned QA:** additionally provide `event_type`, `recovery_goal`, `recovery_policy`, and `target_recover_state`. This isolates recovery execution from unsupported event diagnosis.

The conditioned fields are stored once in `event_recovery_qa_1000.jsonl`; the evaluation prompt controls whether they are revealed to the model.

## Data Format

Each static JSONL line is one benchmark item. The core files contain dialogue context, interviewer-action labels or target turns, and answer keys or reference turns. Event-recovery items additionally include the event and recovery annotations required for conditioned evaluation.

Each dynamic case is a directory containing six JSON files:

- `meta.json`
- `questionnaire.json`
- `normalized_gold.json`
- `ground_truth.json`
- `persona.json`
- `scenario_plan.json`

## Source and Intended Use

Static cases are derived from public English television/radio interview transcripts, building on the Interview NPR media-dialog corpus. Dynamic cases are questionnaire-grounded reconstructions derived from the same source domain. The release is intended for research on LLM evaluation, conversational interviewing, information elicitation, dialogue recovery, and structured answer backfilling.

The release excludes construction traces, raw LLM outputs, model predictions, judge outputs, API credentials, and aggregate experimental results. It is not intended for identifying individuals, making high-stakes decisions, or representing real participants in deployment.

## License

InterviewBench annotations, task formulations, metadata, and release organization are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Source transcript excerpts remain subject to their original source terms; users are responsible for complying with those terms when redistributing or using the data.

## Citation

```bibtex
@misc{dai2026interviewbench,
  title = {InterviewBench: Benchmarking Large Language Models as Interviewers},
  author = {Dai, Shangzhe and Duan, Feiyu and Wei, Zhongyu},
  year = {2026},
  note = {Under review}
}
```
