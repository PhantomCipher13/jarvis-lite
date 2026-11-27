# Framework and knowledge review for 0.2

We reviewed each public repository's package manifest, source or implementation guide, license and release history on 25–26 November 2026. The v0.2 work is a short, request-driven path with one owner-controlled database. Its external actions are inference, search and a Telegram reply.

| Project | What we found | Decision for Lite |
| --- | --- | --- |
| OpenJarvis | Apache-2.0. The repository publishes desktop releases. Its Python 3.11–3.13 package offers narrow registered agents including a one-shot model agent. Local SQLite/FTS5, Python processes and native dependencies underpin much of its host design. [Release history](https://github.com/open-jarvis/OpenJarvis/releases) · [Manifest](https://github.com/open-jarvis/OpenJarvis/blob/main/pyproject.toml) · [Simple agent](https://github.com/open-jarvis/OpenJarvis/blob/main/src/openjarvis/agents/simple.py) · [License](https://github.com/open-jarvis/OpenJarvis/blob/main/LICENSE) | Keep inexpensive requests on a single inference path and preserve typed provider boundaries. A direct import would introduce a separate Python host. [Original runtime and storage comparison](feasibility.md) |
| Cloudflare Agents SDK | MIT. The repository publishes Agents SDK releases, including 0.34.0 at review time. It is a native fit for Workers and Durable Objects and provides persistent agents, scheduling and realtime connections. Its core package also depends on scheduling, messaging, schema and telemetry libraries. [Release history](https://github.com/cloudflare/agents/releases) · [Core package](https://github.com/cloudflare/agents/blob/main/packages/agents/package.json) · [SDK guide](https://github.com/cloudflare/agents/tree/main/packages/agents) · [License](https://github.com/cloudflare/agents/blob/main/LICENSE) | D1 already provides per-owner persistence and leased updates. A second durable state model would duplicate that responsibility. Reassess the SDK for a release that needs resumable jobs or realtime sessions. |
| LangGraph.js | MIT. Its release stream covers multiple maintained packages. The core manifest at review time identifies version 1.7.5 and dependencies including graph checkpointing and an SDK, with peers for LangChain core and Zod. Its graph runtime supports durable execution and human intervention. [Release history](https://github.com/langchain-ai/langgraphjs/releases) · [Core manifest](https://github.com/langchain-ai/langgraphjs/blob/main/libs/langgraph-core/package.json) · [Execution model](https://github.com/langchain-ai/langgraphjs/tree/main/libs/langgraph-core) · [License](https://github.com/langchain-ai/langgraphjs/blob/main/LICENSE) | Typed stages and a bounded optional review express this release's logic directly. Adopting graph checkpointing would require a D1 integration and separate workerd tests for the selected modules. Compatibility of that combination was not tested here. |

No upstream code, agent skills or prompts from these projects were imported. Future reuse should pin the selected revision and preserve the applicable notices.

## Knowledge provenance

The fourteen framework entries and eleven topic entries in the [guidance library](../src/intelligence/library.ts) use original wording and are covered by the project's MIT license. They contain durable principles and small reasoning procedures. Time-sensitive quotas, prices and eligibility must come from live sources.

The following public references support further reading. None of their text, tables or illustrations is redistributed in the library.

- NASA's systems engineering guidance covers requirements, trade studies and verification. [Systems Engineering Handbook](https://www.nasa.gov/reference/systems-engineering-handbook/)
- NIST's AI guidance treats measurement, context and risk management as continuing parts of AI development. [AI Risk Management Framework](https://www.nist.gov/itl/ai-risk-management-framework)
- The US Small Business Administration offers guidance on understanding customers and testing business assumptions. [Plan your business](https://www.sba.gov/counseling/plan-your-business/)
- The US Institute of Education Sciences reviews practices for using worked examples and retrieval to support learning. [Organizing Instruction and Study to Improve Student Learning](https://ies.ed.gov/ncee/wwc/PracticeGuide/1)
