import { z } from "zod";
export const types = [
  "Text",
  "Paragraph",
  "Date",
  "Number",
  "Measurement",
  "Currency",
  "Choice",
  "Multiple",
  "List",
  "Table",
  "Actions",
  "Section",
] as const;
const label = z.string().trim().min(1).max(160);
export const field = z.object({
  name: label,
  type: z.enum(types),
  options: z.string().max(400).optional(),
});
export type Field = z.infer<typeof field>;
export const template = z
  .object({
    name: label,
    desc: z.string().max(400),
    fields: z.array(field).min(1).max(100),
  })
  .refine(
    (t) => new Set(t.fields.map((f) => f.name)).size === t.fields.length,
    "Give each question a different name",
  );
export type Template = z.infer<typeof template>;
function make(name: string, desc: string, ...sections: string[]): Template {
  return template.parse({
    name,
    desc,
    fields: sections.flatMap((s) =>
      s.split("|").map((q, i) => {
        const [name, type, options] = q.split(":");
        return { name, type: type || (i ? "Paragraph" : "Section"), options };
      }),
    ),
  });
}
export const templates = [
  make(
    "Trial Report",
    "Summarize trial objectives, observations, and results.",
    "Trial information|Trial date:Date|Customer:Text|Product or code:Text|Facility:Text|Line or equipment:Text|People involved:List",
    "Methodology|Trial objective|Background|Materials and ingredients:List|Trial procedure|Equipment settings|Target specifications|Actual results|Trial results:Table:Measurement,Target,Actual",
    "Findings|Observations|Problems encountered|Deviations|Conclusions|Recommendations|Next steps:Actions",
  ),
  make(
    "Continuous Improvement",
    "Propose a process change and outline its expected impact.",
    "Current situation|Department or line:Text|Problem statement|Current process",
    "Proposed solution|Proposed improvement|Reason for change|Process comparison:Table:Step,Current,Proposed|Expected benefits|Potential labor savings|Potential financial savings|Waste or downtime reduction",
    "Implementation|Resources required|Implementation considerations|Potential risks|Recommendation|Decision required",
  ),
  make(
    "Technical Issue Report",
    "Capture a technical problem, its impact, and proposed fixes.",
    "Issue details|Date identified:Date|Facility:Text|Equipment or process:Text|Description of issue|Symptoms:List|Frequency:Text|Operational impact|Product or quality impact",
    "Investigation|Confirmed findings|Potential causes|Actions taken|Proposed solutions|Responsible team:Text|Follow-up:Actions",
  ),
  make(
    "Root Cause Analysis",
    "Investigate a problem and document corrective actions.",
    "Investigation|Problem statement|Background|Timeline of events:List|Evidence collected|Potential causes|Confirmed root cause",
    "Resolution|Immediate corrective actions|Long-term corrective actions|Preventive measures|Responsibilities:Actions|Verification plan|Outstanding questions",
  ),
  make(
    "Commercialization Update",
    "Share product readiness, milestones, and next steps.",
    "Project|Customer:Text|Product or project:Text|Development stage:Text|Project objective|Completed activities|Trial results",
    "Readiness|Technical requirements|Manufacturing readiness|Packaging readiness|Dependencies|Risks and blockers|Milestones:Table:Milestone,Status,Target date|Next steps:Actions",
  ),
  make(
    "Cost Savings Proposal",
    "Present cost reductions, investment, and payback.",
    "Opportunity|Existing process|Proposed change|Current annual cost:Currency|Future annual cost:Currency|One-time investment:Currency|Estimated annual savings:Currency|Labor impact|Material impact|Assumptions",
    "Implementation|Implementation timeline|Operational considerations|Risks|Approval required",
  ),
  make(
    "Equipment Comparison",
    "Compare equipment or process options side by side.",
    "Evaluation|Comparison objective|Current equipment|Proposed alternatives|Evaluation criteria|Options:Table:Criterion,Option A,Option B|Production capacity|Product handling|Operational limitations|Quality considerations|Cleaning and maintenance|Costs|Advantages and disadvantages|Final recommendation",
  ),
  make(
    "Trial Plan",
    "Define materials, procedures, and evaluation criteria.",
    "Plan|Trial objective|Planned date:Date|Customer or product:Text|Equipment|Participants:List|Materials:List|Planned procedure|Target specifications|Evaluation criteria|Responsibilities:Actions|Prerequisites|Expected deliverables|Outstanding requirements",
  ),
  make(
    "Project Status Update",
    "Track progress, risks, and upcoming decisions.",
    "Project|Project name:Text|Project objective|Reporting period:Text|Overall status:Choice:On track,At risk,Delayed,Complete|Completed activities|Ongoing activities|Upcoming milestones:List|Risks|Blockers|Action items:Actions|Decisions required",
  ),
  make(
    "Management Decision Brief",
    "Make a concise case for a leadership decision.",
    "Decision|Decision required|Background|Business problem|Available options:Table:Option,Advantages,Disadvantages|Financial implications|Operational implications|Risks|Recommended option|Approval requested",
  ),
  make(
    "Technical Process Overview",
    "Explain process stages, inputs, and operating details.",
    "Process|Process name:Text|Purpose|Equipment involved|Process stages:List|Inputs and outputs|Operating considerations|Observations|Recommendations|Outstanding questions",
  ),
  make(
    "Custom Document",
    "Describe your goal and build a reusable template.",
    "Your document|Communication objective|Key facts|Requested action",
  ),
];
export const kinds = [
  "Summary",
  "Paragraph",
  "Bullets",
  "Steps",
  "Metric",
  "Table",
  "Recommendation",
  "Warning",
  "Appendix",
  "Image",
  "Chart",
  "Metadata",
  "Decision",
  "Actions",
  "Findings",
  "Numbered",
  "Comparison",
  "Subtitle",
] as const;
export const block = z.object({
  heading: z.string().max(300),
  kind: z.enum(kinds),
  text: z.string().max(120000),
  rows: z
    .array(z.array(z.string().max(12000)).max(8))
    .max(600)
    .optional(),
  sources: z.array(z.string()).optional(),
  hidden: z.boolean().optional(),
});
export type Block = z.infer<typeof block>;
export const report = z.object({
  title: label,
  blocks: z.array(block).min(1).max(250),
});
export type Report = z.infer<typeof report>;
export type Values = Record<string, string | string[][]>;
export const schema = z.object({
  id: z.string().uuid(),
  title: label,
  t: template,
  values: z.record(
    label,
    z.union([
      z.string().max(120000),
      z.array(z.array(z.string().max(12000)).max(8)).max(600),
    ]),
  ),
  notes: z.string().max(120000),
  prefs: z.record(label, z.string()),
  assets: z
    .array(
      z.object({
        id: z.string().uuid(),
        name: z.string(),
        caption: z.string(),
        image: z.boolean(),
        archived: z.boolean().optional(),
      }),
    )
    .max(30),
  result: report.optional(),
  history: z.array(report),
  example: z.boolean(),
  updated: z.number(),
});
export type Doc = z.infer<typeof schema>;
export const blank = (
  t: Template,
  prefs: Record<string, string> = {},
): Doc => ({
  id: crypto.randomUUID(),
  title: "Untitled " + t.name,
  t,
  notes: "",
  values: {},
  prefs,
  assets: [],
  history: [],
  example: false,
  updated: Date.now(),
});
export function examples() {
  return (
    [
      {
        ...blank(templates[0]),
        title: "Strawberry Fruit Preparation Trial",
        values: {
          "Trial objective":
            "Evaluate pilot batch FP-24 for texture and color consistency.",
          "Trial results": [
            ["Measurement", "Target", "Actual"],
            ["Soluble solids", "38–40 °Bx", "39 °Bx"],
            ["Net yield", "90 kg", "92 kg"],
          ],
          Observations:
            "Even distribution of fruit pieces.\nPhoto placeholder — finished strawberry preparation.",
          Conclusions: "Both measurements fell within the trial targets.",
          "Next steps": [
            ["Action", "Owner", "Due date"],
            ["Review retained samples", "Pilot team", "2026-04-21"],
          ],
        },
      },
      {
        ...blank(templates[1]),
        title: "Packaging Line Changeover Improvement",
        values: {
          "Problem statement":
            "Operators walk to remote storage during each format change.",
          "Proposed improvement":
            "Stage a dedicated cart alongside the packaging line.",
          "Process comparison": [
            ["Measure", "Current", "Proposed estimate"],
            ["Changeover", "28 min", "20 min"],
          ],
          Recommendation:
            "Authorize a two-week evaluation before committing to new carts.",
        },
      },
      {
        ...blank(templates[6]),
        title: "Fruit Transfer Pump Comparison",
        values: {
          "Comparison objective":
            "Compare two fictional pumps for fruit transfer.",
          Options: [
            ["Criterion", "Pump A", "Pump B"],
            ["Capacity", "950 L/h", "800 L/h"],
            ["Visible damage", "Minor", "None observed"],
            ["Rental per week", "$540", "$650"],
          ],
          "Final recommendation":
            "Evaluate Pump B with larger pieces before selection.",
        },
      },
    ] as Doc[]
  ).map(
    (d, i) =>
      ({ ...d, example: true, updated: Date.now() - (i + 1) * 3600000 }) as Doc,
  );
}
