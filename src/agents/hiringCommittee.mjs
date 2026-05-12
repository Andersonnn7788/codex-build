const founderThread = `Founder: We need our first AI builder fast. Customer support tickets are piling up.
I think we need RAG over Notion and Slack, maybe an agent that can draft replies.
CTO: Budget is tight. I do not care about degrees. I need someone who can ship a working demo in two weeks.
Backend integration matters more than flashy demos.`;

const candidates = [
  {
    id: "aisha",
    name: "Aisha Rahman",
    xp: 2850,
    rank: 8,
    hackathons: 3,
    role: "Agentic RAG Builder",
    project:
      "SupportFlow Agent: RAG over help docs with Slack escalation and drafted customer replies.",
    risk: "Limited production deployment evidence.",
  },
  {
    id: "kenji",
    name: "Kenji Tan",
    xp: 4200,
    rank: 1,
    hackathons: 14,
    role: "ML Systems Builder",
    project: "ML notebooks, benchmark dashboards, and model evaluation scripts.",
    risk: "Less evidence of customer-facing agent work.",
  },
  {
    id: "maya",
    name: "Maya Singh",
    xp: 2100,
    rank: 13,
    hackathons: 5,
    role: "Full-stack AI Prototyper",
    project: "AI CRM prototype with Next.js, Supabase, and lead scoring workflows.",
    risk: "Weaker LLM evaluation evidence.",
  },
  {
    id: "daniel",
    name: "Daniel Wong",
    xp: 1650,
    rank: 22,
    hackathons: 2,
    role: "Prompt Systems Builder",
    project: "Prompt library and lightweight chatbot demo for internal support FAQs.",
    risk: "Thin backend integration proof.",
  },
];

export async function runRealHiringCommittee(input = {}) {
  const [{ Agent, run, tool, withTrace }, { z }] = await Promise.all([
    import("@openai/agents"),
    import("zod"),
  ]);

  const StepSchema = z.object({
    label: z.string(),
    type: z.enum(["role", "evidence", "risk", "decision", "outreach"]),
    status: z.string(),
    body: z.string(),
    handoff: z.string(),
  });

  const DecisionSchema = z.object({
    selectedCandidateName: z.string(),
    headline: z.string(),
    confidence: z.string(),
    evidence: z.array(z.string()),
    risks: z.array(z.string()),
    interviewPlan: z.array(z.string()),
    outreach: z.string(),
    approvalSummary: z.string(),
  });

  const RoleBriefSchema = z.object({
    agentStep: StepSchema,
    roleBrief: z.object({
      goal: z.string(),
      mustHaveSignals: z.array(z.string()),
      constraints: z.array(z.string()),
      falseSignals: z.array(z.string()),
    }),
  });

  const EvidenceSchema = z.object({
    agentStep: StepSchema,
    evidenceMatrix: z.array(
      z.object({
        candidateId: z.string(),
        candidateName: z.string(),
        fit: z.enum(["strong", "medium", "weak"]),
        reason: z.string(),
      }),
    ),
  });

  const RiskSchema = z.object({
    agentStep: StepSchema,
    riskChallenge: z.object({
      challengedCandidateId: z.string(),
      challenge: z.string(),
      mitigation: z.string(),
    }),
  });

  const FinalSchema = z.object({
    agentStep: StepSchema,
    finalDecision: DecisionSchema,
  });

  const candidateLookupTool = tool({
    name: "lookup_nextalent_candidates",
    description: "Return NexTalent builder profiles for employer-side hiring evaluation.",
    parameters: z.object({
      candidateIds: z.array(z.string()),
    }),
    execute: async ({ candidateIds }) =>
      candidates.filter((candidate) => candidateIds.includes(candidate.id)),
  });

  const roleAgent = new Agent({
    name: "Role Intelligence Agent",
    instructions:
      "Extract the real hiring need from messy founder context. Return structured JSON only. The agentStep must explain the handoff to Evidence Matching Agent.",
    outputType: RoleBriefSchema,
  });

  const evidenceAgent = new Agent({
    name: "Evidence Matching Agent",
    instructions:
      "Use NexTalent candidate proof-of-work to compare fit against the role brief. Do not let XP alone dominate. Return structured JSON only. The agentStep must mention Kenji's higher XP and Aisha's workflow match if supported.",
    tools: [candidateLookupTool],
    outputType: EvidenceSchema,
  });

  const riskAgent = new Agent({
    name: "Risk Challenge Agent",
    instructions:
      "Challenge the current recommendation. Identify missing evidence and a mitigation before offer. Return structured JSON only.",
    outputType: RiskSchema,
  });

  const decisionAgent = new Agent({
    name: "Decision Agent",
    instructions:
      "Resolve role, evidence, and risk into a founder-ready hiring decision. The final output must choose who to interview first, why, what risk is accepted, what to ask, and outreach copy. Return structured JSON only.",
    outputType: FinalSchema,
  });

  const outreachAgent = new Agent({
    name: "Outreach Agent",
    instructions:
      "Create a concise final handoff step confirming the outreach and interview plan are ready. Return structured JSON only.",
    outputType: StepSchema,
  });

  const candidateIds = input.candidateIds || candidates.map((candidate) => candidate.id);
  const thread = input.founderThread || founderThread;

  return withTrace("NexTalent Employer Agent Room", async () => {
    const role = await run(roleAgent, thread);
    const evidence = await run(
      evidenceAgent,
      JSON.stringify({
        roleBrief: role.finalOutput.roleBrief,
        candidateIds,
      }),
    );
    const risk = await run(
      riskAgent,
      JSON.stringify({
        roleBrief: role.finalOutput.roleBrief,
        evidenceMatrix: evidence.finalOutput.evidenceMatrix,
      }),
    );
    const decision = await run(
      decisionAgent,
      JSON.stringify({
        roleBrief: role.finalOutput.roleBrief,
        evidenceMatrix: evidence.finalOutput.evidenceMatrix,
        riskChallenge: risk.finalOutput.riskChallenge,
        requiredDecision:
          "Who should we interview first, why, what risk are we accepting, and what should we ask?",
      }),
    );
    const outreach = await run(
      outreachAgent,
      JSON.stringify({
        decision: decision.finalOutput.finalDecision,
      }),
    );

    const normalizeStep = (step, type) => ({
      ...step,
      type,
    });

    return {
      source: "openai-agents-sdk",
      traceName: "NexTalent Employer Agent Room",
      steps: [
        normalizeStep(role.finalOutput.agentStep, "role"),
        normalizeStep(evidence.finalOutput.agentStep, "evidence"),
        normalizeStep(risk.finalOutput.agentStep, "risk"),
        normalizeStep(decision.finalOutput.agentStep, "decision"),
        normalizeStep(outreach.finalOutput, "outreach"),
      ],
      finalDecision: decision.finalOutput.finalDecision,
    };
  });
}

export function getFallbackHiringCommittee(reason = "OpenAI Agents SDK route fallback") {
  return {
    source: "fallback",
    traceName: "NexTalent Employer Agent Room",
    warning: reason,
    steps: [
      {
        label: "Role Intelligence Agent",
        type: "role",
        status: "handoff 1",
        body:
          "Extracted the real role: first AI builder for support automation, RAG over Notion and Slack, backend integration, and a shippable demo in two weeks.",
        handoff: "Structured role brief passed to Evidence Matching Agent",
      },
      {
        label: "Evidence Matching Agent",
        type: "evidence",
        status: "handoff 2",
        body:
          "Naive XP ranking favors Kenji, but project evidence favors Aisha because SupportFlow Agent directly matches the founder's customer support workflow.",
        handoff: "Candidate evidence matrix passed to Risk Challenge Agent",
      },
      {
        label: "Risk Challenge Agent",
        type: "risk",
        status: "challenge",
        body:
          "Challenge: Aisha lacks strong production deployment evidence. Recommendation should not be direct hire. Mitigate with a deployment-focused technical screen.",
        handoff: "Risk objection passed to Decision Agent",
      },
      {
        label: "Decision Agent",
        type: "decision",
        status: "resolved",
        body:
          "Resolved tradeoff: interview Aisha first despite lower XP. Her proof-of-work is closest to the urgent business workflow, with a targeted screen for deployment risk.",
        handoff: "Approved interview decision passed to Outreach Agent",
      },
      {
        label: "Outreach Agent",
        type: "outreach",
        status: "next action",
        body:
          "Generated founder-ready outreach and a 30-minute interview plan focused on RAG architecture, Slack integration, and production deployment choices.",
        handoff: "Final hiring action ready for approval",
      },
    ],
    finalDecision: {
      selectedCandidateName: "Aisha Rahman",
      headline: "Interview Aisha first, not the top XP candidate.",
      confidence: "82% decision confidence",
      evidence: [
        "Direct project match: SupportFlow Agent used RAG over help docs with Slack escalation.",
        "Strong sprint fit: shipped under hackathon constraints with a support-ops workflow.",
        "Business-context fit: maps to the founder's urgent customer support backlog.",
      ],
      risks: [
        "Production deployment evidence is limited. Ask for a concrete deployment plan.",
        "Backend integration depth needs validation. Use the technical screen before offer.",
      ],
      interviewPlan: [
        "10 min: explain SupportFlow Agent architecture and retrieval design.",
        "10 min: whiteboard Slack and Notion integration with auth, logs, and failure handling.",
        "10 min: debug a bad retrieved answer and define an evaluation loop.",
      ],
      outreach:
        "Hi Aisha, your SupportFlow Agent stood out because we are trying to ship a support automation workflow quickly. Could you do a 30-minute technical screen this week focused on RAG design, Slack integration, and deployment tradeoffs?",
      approvalSummary:
        "Approve Aisha for first interview. Hold Kenji as a backup for ML evaluation work. Do not make an offer until Aisha clears the deployment-focused technical screen.",
    },
  };
}
