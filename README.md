# NexTalent Employer Agent Room

One-page build sprint demo for an employer-side NexTalent workflow.

The demo turns a messy founder hiring thread and four NexTalent builder profiles into a structured interview decision. The UI shows a visible agent committee:

1. Role Intelligence Agent
2. Evidence Matching Agent
3. Risk Challenge Agent
4. Decision Agent
5. Outreach Agent

## Demo Pitch

NexTalent helps AI builders prove their skills through hackathons, XP, and projects. But employers still face the hard part: turning noisy proof-of-work into a hiring decision. This demo is an employer-side agent room. A founder pastes a messy hiring thread, selects NexTalent builders, and the Agents SDK orchestrates a hiring committee: one agent extracts the role, one matches evidence, one challenges risk, and one produces an interview decision with outreach. The important part is that the top XP candidate does not automatically win. The system recommends the candidate whose proof best matches the actual business need.

Run `npm run dev` and open `http://127.0.0.1:4173/index.html` for the sprint demo. The button calls `POST /api/hiring-committee`, which uses OpenAI Agents SDK when `OPENAI_API_KEY` is set in the server process. If the key or SDK runtime is unavailable, the API returns a marked fallback payload so the demo can still be presented.

The `src/agents/hiringCommittee.mjs` file contains the executable local API workflow using `Agent`, `run`, `tool`, `withTrace`, and structured Zod outputs. The `src/agents/hiringCommittee.ts` file keeps the TypeScript architecture sketch for traceable handoffs.

## Technical Architecture

```txt
Browser button
  -> POST /api/hiring-committee
  -> server.mjs
  -> runRealHiringCommittee()
  -> withTrace("NexTalent Employer Agent Room")
  -> Role Intelligence Agent
  -> Evidence Matching Agent + lookup_nextalent_candidates tool
  -> Risk Challenge Agent
  -> Decision Agent
  -> Outreach Agent
  -> typed hiring decision JSON
  -> rendered agent room UI
```

Each specialist agent has a bounded responsibility and a structured Zod output schema. The Evidence Matching Agent uses a function tool to fetch selected NexTalent candidates. The Decision Agent returns the final business object: selected candidate, evidence, risks, interview plan, outreach, and approval summary.

```mermaid
flowchart TD
  Browser["Employer Browser\nRun Agent Hiring Committee"]
  API["POST /api/hiring-committee\nserver.mjs"]
  Trace["withTrace()\nNexTalent Employer Agent Room"]
  Role["Role Intelligence Agent\nrole brief + constraints"]
  Evidence["Evidence Matching Agent\ncandidate fit matrix"]
  Tool["Function Tool\nlookup_nextalent_candidates"]
  Risk["Risk Challenge Agent\nmissing proof + mitigation"]
  Decision["Decision Agent\ntyped hiring decision JSON"]
  Outreach["Outreach Agent\nmessage + interview plan"]
  UI["Rendered Agent Room UI\nevidence, risk, approval, outreach"]
  Fallback["Marked fallback payload\nonly if key or SDK call fails"]

  Browser --> API --> Trace --> Role --> Evidence --> Risk --> Decision --> Outreach --> UI
  Evidence -. tool call .-> Tool
  Tool -. selected profiles .-> Evidence
  API -. reliability path .-> Fallback -. marked response .-> UI
```

## End-to-End Flow

1. The employer opens `index.html`.

   The browser renders three layers: founder context, NexTalent builder cards, and the Agent Room. The `Run Agent Hiring Committee` button lives in the Agent Room because the action starts the agent workflow, not a generic page interaction.

2. The browser calls the local API route.

   In `script.js`, `runWorkflow()` calls:

   ```txt
   POST /api/hiring-committee
   body: { candidateIds: ["aisha", "kenji", "maya", "daniel"] }
   ```

   This keeps the API contract explicit: the UI sends selected candidate IDs, and the server owns the employer workflow logic.

3. `server.mjs` receives the request.

   The server parses JSON, checks for `OPENAI_API_KEY`, and then chooses one of two paths:

   - Live path: call `runRealHiringCommittee()` from `src/agents/hiringCommittee.mjs`.
   - Reliability path: return `getFallbackHiringCommittee()` if the API key is missing or SDK execution fails.

   The response always uses the same shape:

   ```ts
   {
     source: "openai-agents-sdk" | "fallback";
     traceName: string;
     steps: AgentStep[];
     finalDecision: HiringDecision;
   }
   ```

4. `runRealHiringCommittee()` starts an Agents SDK trace.

   The workflow is wrapped in:

   ```ts
   withTrace("NexTalent Employer Agent Room", async () => { ... })
   ```

   This gives judges an inspectable agentic run boundary: all specialist agent calls belong to one named hiring workflow.

5. The Role Intelligence Agent extracts the actual job.

   Input: messy founder/CTO thread.

   Output schema: `RoleBriefSchema`.

   It extracts:

   - real hiring goal
   - must-have signals
   - constraints
   - false signals to ignore, like degree pedigree or raw XP alone

6. The Evidence Matching Agent uses a function tool.

   The Evidence Matching Agent receives the role brief and selected candidate IDs. It has access to:

   ```ts
   lookup_nextalent_candidates
   ```

   This is an Agents SDK `tool()`, so candidate retrieval is separated from model reasoning. The agent does not rely on prompt-stuffed candidate text alone; it explicitly calls a function tool to retrieve builder profiles.

7. The Risk Challenge Agent attacks the recommendation.

   This is the important depth moment. The workflow does not stop at “rank candidates.” A separate agent challenges the strongest recommendation and asks:

   - What proof is missing?
   - What risk would the employer accept?
   - What must be validated before offer?

   This creates the visible disagreement step in the demo.

8. The Decision Agent resolves the tradeoff.

   The Decision Agent receives the role brief, evidence matrix, and risk challenge. It returns a typed hiring decision object:

   ```ts
   {
     selectedCandidateName: string;
     headline: string;
     confidence: string;
     evidence: string[];
     risks: string[];
     interviewPlan: string[];
     outreach: string;
     approvalSummary: string;
   }
   ```

   This is the business object the employer can act on immediately.

9. The Outreach Agent turns the decision into action.

   The final agent produces the employer-ready next step: outreach plus an interview plan focused on validating the accepted risk.

10. The browser renders the agent room.

   The UI renders `steps[]` as timeline cards and `finalDecision` as the final hiring action. It also displays whether the response came from:

   - `Live OpenAI Agents SDK`
   - `Local API fallback`

   That makes the demo transparent for judges.

## Why This Shows Agents SDK Depth

- It uses multiple bounded `Agent` instances instead of one broad prompt.
- It uses `run()` to execute each specialist stage.
- It uses `withTrace()` to wrap the workflow in a named trace.
- It uses an Agents SDK `tool()` for candidate lookup.
- It uses Zod output schemas to constrain each handoff.
- It produces a structured business decision, not a chat response.
- It includes a risk challenge stage so the workflow behaves like a hiring committee rather than a resume ranker.
- It has a clearly marked fallback path, so sprint demo reliability does not hide whether the live SDK path is active.

## How to Verify Live SDK Mode

Start the server in a PowerShell session that has the key:

```powershell
$env:OPENAI_API_KEY="your_key_here"
node server.mjs
```

Then open:

```txt
http://127.0.0.1:4173/index.html
```

Click `Run Agent Hiring Committee`.

Expected live result:

```txt
Live OpenAI Agents SDK
```

If the page shows `Local API fallback`, the request still completed, but the server did not have a usable key or the SDK call failed.
