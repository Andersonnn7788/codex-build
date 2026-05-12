import { Agent, handoff, run, tool, withTrace } from "@openai/agents";
import { z } from "zod";

const CandidateSchema = z.object({
  id: z.string(),
  name: z.string(),
  xp: z.number(),
  rank: z.number(),
  hackathons: z.number(),
  projects: z.array(z.string()),
  risks: z.array(z.string()),
});

const HiringDecisionSchema = z.object({
  decision: z.enum(["interview_first", "hold", "reject"]),
  selectedCandidateId: z.string(),
  selectedCandidateName: z.string(),
  headline: z.string(),
  evidence: z.array(
    z.object({
      signal: z.string(),
      source: z.enum(["hackathon", "project", "xp", "profile", "notes"]),
      strength: z.enum(["strong", "medium", "weak"]),
    }),
  ),
  risks: z.array(
    z.object({
      risk: z.string(),
      severity: z.enum(["high", "medium", "low"]),
      mitigation: z.string(),
    }),
  ),
  interviewPlan: z.object({
    durationMinutes: z.number(),
    sections: z.array(
      z.object({
        title: z.string(),
        prompt: z.string(),
        whatToLookFor: z.string(),
      }),
    ),
  }),
  outreachMessage: z.string(),
  approvalSummary: z.string(),
});

type Candidate = z.infer<typeof CandidateSchema>;
type HiringDecision = z.infer<typeof HiringDecisionSchema>;

const candidateLookupTool = tool({
  name: "lookup_nextalent_candidates",
  description: "Return selected NexTalent builder profiles for employer-side hiring evaluation.",
  parameters: z.object({
    candidateIds: z.array(z.string()),
  }),
  execute: async ({ candidateIds }) => {
    const candidates: Candidate[] = [
      {
        id: "aisha",
        name: "Aisha Rahman",
        xp: 2850,
        rank: 8,
        hackathons: 3,
        projects: [
          "SupportFlow Agent: RAG over help docs with Slack escalation and drafted customer replies.",
        ],
        risks: ["Limited production deployment evidence."],
      },
      {
        id: "kenji",
        name: "Kenji Tan",
        xp: 4200,
        rank: 1,
        hackathons: 14,
        projects: ["ML notebooks, benchmark dashboards, and model evaluation scripts."],
        risks: ["Less evidence of customer-facing agent work."],
      },
    ];

    return candidates.filter((candidate) => candidateIds.includes(candidate.id));
  },
});

const roleAgent = new Agent({
  name: "Role Intelligence Agent",
  instructions:
    "Extract the real hiring need from messy founder context. Return role goals, constraints, must-have evidence, and likely false signals.",
});

const evidenceAgent = new Agent({
  name: "Evidence Matching Agent",
  instructions:
    "Compare NexTalent candidates against the extracted role. Do not let XP alone dominate. Prefer proof-of-work that matches the business workflow.",
  tools: [candidateLookupTool],
});

const riskAgent = new Agent({
  name: "Risk Challenge Agent",
  instructions:
    "Challenge the current recommendation. Identify missing evidence, deployment risk, bias-prone criteria, and what should be validated before offer.",
});

const decisionAgent = new Agent({
  name: "Decision Agent",
  instructions:
    "Resolve evidence and risk into one founder-ready hiring decision. Produce structured output only.",
  outputType: HiringDecisionSchema,
});

const hiringCommitteeRouter = Agent.create({
  name: "NexTalent Hiring Committee Router",
  instructions:
    "Route the hiring task through the specialist committee. Start with role intelligence, then evidence matching, risk challenge, and final decision.",
  handoffs: [
    handoff(roleAgent, {
      inputType: z.object({
        founderThread: z.string(),
        candidateIds: z.array(z.string()),
        reason: z.string(),
      }),
    }),
    handoff(evidenceAgent, {
      inputType: z.object({
        roleBrief: z.string(),
        candidateIds: z.array(z.string()),
        reason: z.string(),
      }),
    }),
    handoff(riskAgent, {
      inputType: z.object({
        evidenceMatrix: z.string(),
        reason: z.string(),
      }),
    }),
    handoff(decisionAgent, {
      inputType: z.object({
        roleBrief: z.string(),
        evidenceMatrix: z.string(),
        riskChallenge: z.string(),
        reason: z.string(),
      }),
    }),
  ],
});

export async function runTraceableHiringCommittee(input: {
  founderThread: string;
  candidateIds: string[];
}) {
  return withTrace("NexTalent Employer Hiring Committee Handoffs", async () =>
    run(
      hiringCommitteeRouter,
      JSON.stringify({
        ...input,
        goal:
          "Produce the first interview decision, accepted risk, technical screen, outreach, and approval summary.",
      }),
    ),
  );
}

export async function runHiringCommitteeWorkflow(input: {
  founderThread: string;
  candidateIds: string[];
}): Promise<HiringDecision> {
  return withTrace("NexTalent Employer Hiring Committee", async () => {
    const roleBrief = await run(roleAgent, input.founderThread);

    const evidenceMatrix = await run(
      evidenceAgent,
      JSON.stringify({
        roleBrief: roleBrief.finalOutput,
        candidateIds: input.candidateIds,
      }),
    );

    const riskChallenge = await run(
      riskAgent,
      JSON.stringify({
        roleBrief: roleBrief.finalOutput,
        evidenceMatrix: evidenceMatrix.finalOutput,
      }),
    );

    const decision = await run(
      decisionAgent,
      JSON.stringify({
        roleBrief: roleBrief.finalOutput,
        evidenceMatrix: evidenceMatrix.finalOutput,
        riskChallenge: riskChallenge.finalOutput,
        requiredDecision:
          "Who should we interview first, why, what risk are we accepting, and what should we ask them?",
      }),
    );

    return HiringDecisionSchema.parse(decision.finalOutput);
  });
}
