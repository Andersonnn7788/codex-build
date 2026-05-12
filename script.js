const candidates = [
  {
    id: "aisha",
    initials: "AR",
    name: "Aisha Rahman",
    role: "Agentic RAG Builder",
    xp: "2,850",
    rank: "#8",
    hackathons: 3,
    project: "Built SupportFlow Agent: RAG over help docs with Slack escalation and drafted customer replies.",
    tags: ["RAG", "Slack", "Support Ops"],
    risk: "Limited production deployment evidence",
    selected: true,
  },
  {
    id: "kenji",
    initials: "KT",
    name: "Kenji Tan",
    role: "ML Systems Builder",
    xp: "4,200",
    rank: "#1",
    hackathons: 14,
    project: "Built ML notebooks, benchmark dashboards, and evaluation scripts for model experiments.",
    tags: ["ML", "Benchmarks", "Dashboards"],
    risk: "Less proof of customer-facing agent work",
    naiveTop: true,
  },
  {
    id: "maya",
    initials: "MS",
    name: "Maya Singh",
    role: "Full-stack AI Prototyper",
    xp: "2,100",
    rank: "#13",
    hackathons: 5,
    project: "Built an AI CRM prototype with Next.js, Supabase, and lead scoring workflows.",
    tags: ["Next.js", "Supabase", "CRM"],
    risk: "Weaker LLM evaluation evidence",
  },
  {
    id: "daniel",
    initials: "DW",
    name: "Daniel Wong",
    role: "Prompt Systems Builder",
    xp: "1,650",
    rank: "#22",
    hackathons: 2,
    project: "Built a prompt library and lightweight chatbot demo for internal support FAQs.",
    tags: ["Prompts", "Chatbot", "Docs"],
    risk: "Thin backend integration proof",
  },
];

const fallbackAgentSteps = [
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
];

const fallbackFinalDecision = {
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
};

const candidateGrid = document.querySelector("#candidateGrid");
const timeline = document.querySelector("#agentTimeline");
const runButton = document.querySelector("#runWorkflow");
const decisionOutput = document.querySelector("#decisionOutput");
let activeDecision = fallbackFinalDecision;

function renderCandidates() {
  candidateGrid.innerHTML = candidates
    .map((candidate) => {
      const classes = [
        "candidate-card",
        candidate.selected ? "selected" : "",
        candidate.naiveTop ? "naive-top" : "",
      ]
        .filter(Boolean)
        .join(" ");

      const tags = candidate.tags
        .map((tag) => `<span class="tag">${tag}</span>`)
        .join("");

      const warningTag = candidate.naiveTop
        ? `<span class="tag warn">Highest XP</span>`
        : candidate.selected
          ? `<span class="tag">Best workflow match</span>`
          : "";

      return `
        <article class="${classes}">
          <div class="candidate-head">
            <div class="avatar">${candidate.initials}</div>
            <div class="candidate-title">
              <strong>${candidate.name}</strong>
              <span>${candidate.role}</span>
            </div>
          </div>
          <div class="candidate-stats">
            <div class="stat"><strong>${candidate.xp}</strong><span>XP</span></div>
            <div class="stat"><strong>${candidate.rank}</strong><span>Rank</span></div>
            <div class="stat"><strong>${candidate.hackathons}</strong><span>Hackathons</span></div>
          </div>
          <p class="project">${candidate.project}</p>
          <div class="tag-row">${tags}${warningTag}</div>
        </article>
      `;
    })
    .join("");
}

function renderStep(step, index) {
  const node = document.createElement("article");
  node.className = `agent-step ${step.type}`;
  node.style.animationDelay = `${index * 80}ms`;
  node.innerHTML = `
    <div class="agent-kicker">
      <strong>${step.label}</strong>
      <span>${step.status}</span>
    </div>
    <p>${step.body}</p>
    <div class="handoff">${step.handoff}</div>
  `;
  timeline.appendChild(node);
}

function renderDecision(finalDecision = activeDecision) {
  decisionOutput.classList.remove("hidden");
  decisionOutput.innerHTML = `
    <div class="decision-grid">
      <article class="decision-card primary">
        <span class="confidence">${finalDecision.confidence}</span>
        <h3>${finalDecision.headline}</h3>
        <p>${finalDecision.selectedCandidateName} has lower XP than Kenji, but stronger proof for the actual business workflow.</p>
        <div class="approval-summary">${finalDecision.approvalSummary}</div>
      </article>
      <article class="decision-card">
        <h3>Evidence and Risk</h3>
        <ul>
          ${finalDecision.evidence.map((item) => `<li>${item}</li>`).join("")}
          ${finalDecision.risks.map((item) => `<li><strong>Risk:</strong> ${item}</li>`).join("")}
        </ul>
      </article>
      <article class="decision-card">
        <h3>Interview and Outreach</h3>
        <ul>${finalDecision.interviewPlan.map((item) => `<li>${item}</li>`).join("")}</ul>
        <div class="approval-summary">${finalDecision.outreach}</div>
      </article>
    </div>
  `;
  decisionOutput.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function fetchAgentWorkflow() {
  const response = await fetch("/api/hiring-committee", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      candidateIds: candidates.map((candidate) => candidate.id),
    }),
  });

  if (!response.ok) {
    throw new Error(`Agent API returned ${response.status}`);
  }

  return response.json();
}

function renderSourceBanner(payload) {
  const node = document.createElement("article");
  node.className = `agent-step ${payload.source === "openai-agents-sdk" ? "decision" : "risk"}`;
  node.innerHTML = `
    <div class="agent-kicker">
      <strong>${payload.source === "openai-agents-sdk" ? "Live OpenAI Agents SDK" : "Local API fallback"}</strong>
      <span>${payload.traceName || "Agent workflow"}</span>
    </div>
    <p>${
      payload.source === "openai-agents-sdk"
        ? "This run came from the local API route using OpenAI Agents SDK agents, tools, structured outputs, and tracing."
        : payload.warning || "The local API route responded with deterministic fallback data."
    }</p>
    <div class="handoff">/api/hiring-committee -> browser UI</div>
  `;
  timeline.appendChild(node);
}

async function runWorkflow() {
  runButton.disabled = true;
  runButton.innerHTML = '<span class="button-icon">●</span> Agents running';
  timeline.innerHTML = "";
  decisionOutput.classList.add("hidden");
  decisionOutput.innerHTML = "";

  let payload;
  try {
    payload = await fetchAgentWorkflow();
  } catch (error) {
    payload = {
      source: "fallback",
      traceName: "NexTalent Employer Agent Room",
      warning: error.message,
      steps: fallbackAgentSteps,
      finalDecision: fallbackFinalDecision,
    };
  }

  const agentSteps = payload.steps || fallbackAgentSteps;
  activeDecision = payload.finalDecision || fallbackFinalDecision;
  renderSourceBanner(payload);

  agentSteps.forEach((step, index) => {
    window.setTimeout(() => {
      renderStep(step, index + 1);
      if (index === agentSteps.length - 1) {
        window.setTimeout(() => {
          renderDecision(activeDecision);
          runButton.disabled = false;
          runButton.innerHTML = '<span class="button-icon">▶</span> Run Agent Hiring Committee';
        }, 650);
      }
    }, index * 900);
  });
}

renderCandidates();
runButton.addEventListener("click", runWorkflow);
