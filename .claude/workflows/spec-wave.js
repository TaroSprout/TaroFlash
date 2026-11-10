export const meta = {
  name: 'spec-wave',
  description:
    'Run one /spec wave on an epic: assess and plan, passes, file findings, re-assess, compose the wave report',
  whenToUse:
    'Called by the /spec skill twice per run: first with stopAfter "assess", then resumed without it. Args: { epicUrl, runFolder, answers?, stopAfter? }.',
  phases: [
    { title: 'Answers', detail: "write the user's gate answers from the last run" },
    { title: 'Assess', detail: 'spec-assessor writes state.md, plan.md and the wave list' },
    { title: 'Prepare', detail: 'fold, revise, import, apply, spike results' },
    { title: 'Passes', detail: 'report agents, then the writer that compares them' },
    { title: 'File', detail: 'route every finding; no new passes' },
    { title: 'Check', detail: 'spec-assessor writes state-end.md' },
    { title: 'Report', detail: 'compose the wave report, gate.md' }
  ]
}

const R = args.runFolder
const EPIC = args.epicUrl
const BRIEFS = '.claude/skills/spec/briefs'
const MAX_PARTS = 1

const PATH = {
  type: 'object',
  properties: { path: { type: 'string' } },
  required: ['path']
}

const COUNT = {
  type: 'object',
  properties: { path: { type: 'string' }, openCount: { type: 'number' } },
  required: ['path', 'openCount']
}

const WAVE = {
  type: 'object',
  properties: {
    path: { type: 'string' },
    openCount: { type: 'number' },
    activeScope: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        url: { type: 'string' },
        status: { type: 'string' }
      },
      required: ['id', 'name', 'url', 'status']
    },
    decisionJobs: { type: 'array', items: { type: 'string' } },
    pageJobs: { type: 'array', items: { type: 'string' } },
    passes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          pass: {
            type: 'string',
            enum: ['epic', 'shape', 'outline', 'part', 'tracer', 'ticket-cut', 'decision-check']
          },
          id: { type: 'string' },
          name: { type: 'string' },
          url: { type: 'string' }
        },
        required: ['pass', 'id', 'name', 'url']
      }
    }
  },
  required: ['path', 'openCount', 'decisionJobs', 'pageJobs', 'passes']
}

const receipt = (label) => `${R}/receipts/${label}.md`
const report = (item, kind) => `${R}/reports/${item.pass}-${item.id}-${kind}.md`
const tail = (label) =>
  `Write your receipt to ${receipt(label)} — pages changed, findings, and gate items, word for word — and return only its path.`

const brief = (file, item, out) =>
  `Read your brief at ${BRIEFS}/${file} and follow it exactly.\n` +
  `Epic: ${EPIC}\nTarget: ${item.name} (${item.id}) ${item.url}\nRun folder: ${R}\nReport path: ${out}\n` +
  'Return only the report path.'

const reportAgent = (file, item, kind, model) =>
  agent(brief(file, item, report(item, kind)), {
    label: `${kind}:${item.id}`,
    phase: 'Passes',
    agentType: 'general-purpose',
    schema: PATH,
    ...(model ? { model } : {})
  })

const writer = (agentType, job, label) =>
  agent(`/spec wave on ${EPIC}. Run folder: ${R}.\n\n${job}\n\n${tail(label)}`, {
    label,
    agentType,
    schema: PATH
  })

const PASSES = {
  part: {
    reports: (item) => [
      reportAgent('current-part.md', item, 'current', 'sonnet'),
      reportAgent('blind-part.md', item, 'blind')
    ],
    writers: (item, paths) => [
      writer(
        'spec-page-author',
        `Job: Compare — Part pass on ${item.name} (${item.id}) ${item.url}. Reports: ${paths.join(', ')}. ` +
          'Follow passes.md § Part pass → Compare, the leaf rule and `Last pass`. Write only to this scope and the Glossary rows its page uses.',
        `part-${item.id}`
      )
    ]
  },
  outline: {
    reports: () => [],
    writers: (item) => [
      writer(
        'spec-page-author',
        `Job: Outline — Outline pass on ${item.url}, per passes.md § Outline pass. List every stub word for word in the receipt for the gate.`,
        `outline-${item.id}`
      )
    ]
  },
  shape: {
    reports: (item) => [
      reportAgent('current-shape.md', item, 'current', 'sonnet'),
      reportAgent('blind-shape.md', item, 'blind')
    ],
    writers: (item, paths) => [
      writer(
        'spec-page-author',
        `Job: Compare — Shape pass on ${item.url}. Reports: ${paths.join(', ')}. Follow passes.md § Shape pass → Compare.`,
        `shape-${item.id}`
      )
    ]
  },
  epic: {
    reports: (item) => [reportAgent('blind-product.md', item, 'blind')],
    writers: (item, paths) => [
      writer(
        'decision-author',
        `Job: Epic pass. Report: ${paths[0]}. Turn each unsettled state into a Product decision, per passes.md § Epic pass.`,
        `epic-decisions-${item.id}`
      ),
      writer(
        'spec-page-author',
        `Job: Epic pass. Report: ${paths[0]}. Turn each undefined term into a Proposed Glossary row, or an alias on the existing row with the term written in its place, per passes.md § Epic pass.`,
        `epic-glossary-${item.id}`
      )
    ]
  },
  tracer: {
    reports: (item) => [reportAgent('tracer.md', item, 'tracer')],
    writers: (item, paths) => [
      writer(
        'spec-page-author',
        `Job: Tracer gaps on ${item.url}. Report: ${paths[0]}. Follow passes.md § Tracer pass. If the report ends with a cut list, write nothing.`,
        `tracer-${item.id}`
      ),
      writer(
        'ticket-author',
        `Job: cut the tickets of epic ${item.url} from the \`## Cut list\` in ${paths[0]}, per passes.md § Ticket pass step 1. ` +
          'If the report has no cut list, write nothing. Read the Decided decisions that affect its scopes from Notion.',
        `cut-${item.id}`
      )
    ]
  },
  'decision-check': {
    reports: (item) => [reportAgent('decision-check.md', item, 'check')],
    writers: (item, paths) => [
      writer(
        'decision-author',
        `Job: Decision check on ticket ${item.url}. Report: ${paths[0]}. Follow passes.md § Ticket pass step 4.`,
        `check-${item.id}`
      )
    ]
  },
  'ticket-cut': {
    reports: () => [],
    writers: (item) => [
      writer(
        'ticket-author',
        `Job: carry the Decided decisions that affect scope ${item.name} (${item.id}) ${item.url} and have no ticket, per passes.md § Ticket pass step 2. ` +
          'Read them from Notion.',
        `cut-${item.id}`
      )
    ]
  }
}

phase('Answers')
if (args.answers) {
  await writer(
    'spec-page-author',
    `Job: the user's answers to the last gate, verbatim:\n${args.answers}\n` +
      'Write each planning answer, Glossary answer, outline change and approved epic edit, removing each answered `Planning question:` line. ' +
      'An approved outline sets every `Draft` stub `Queued`. Set the active scope `Decided` only when the user approved it. Return any answer that belongs to decision-author as a finding.',
    'answers'
  )
}

phase('Assess')
const wave = await agent(
  `Assess epic ${EPIC} for /spec. Run folder: ${R}. File name: state.md. Also write ${R}/scopes.md: one line per scope — ID, name, URL — and nothing else. ` +
    `Also write ${R}/plan.md per SKILL.md § Plan, from the wave list you return.\n` +
    'Return the wave list per SKILL.md § Next action: decisionJobs (one line each for decision-author: folds, revises, imports, supersedes), ' +
    'pageJobs (one line each for spec-page-author: applies of Decided rows with Applied unchecked, comments on pages, Revise scopes, Done spike results, stale pages, scopes to set Ticketed, build notes to write), ' +
    'and passes for the earliest unfinished phase only: Epic and Shape, or Outline, or a part pass on the active scope when it changed since its last pass, or Tracer, ticket-cut and decision-check. ' +
    'In the Focus phase, also return activeScope: the active scope with its current Status.',
  { label: 'assess', agentType: 'spec-assessor', schema: WAVE }
)
if (!wave) return { error: 'assess failed' }

const parts = wave.passes.filter((p) => p.pass === 'part')
const kept = parts.slice(0, MAX_PARTS)
const dropped = parts.slice(MAX_PARTS)
if (dropped.length)
  log(`Part-pass cap: ${dropped.map((p) => p.name).join(', ')} wait for the next wave`)
const items = [...wave.passes.filter((p) => p.pass !== 'part'), ...kept]
const pageJobs = [...wave.pageJobs]
if (wave.activeScope && wave.activeScope.status === 'Queued') {
  const s = wave.activeScope
  pageJobs.unshift(`Activate: ${s.name} (${s.id}) ${s.url}, the active scope, is Queued.`)
}
log(
  `Wave: ${wave.decisionJobs.length} decision jobs, ${pageJobs.length} page jobs, ${items.length} passes. Open count ${wave.openCount}.`
)

if (args.stopAfter === 'assess') return { plan: `${R}/plan.md`, openStart: wave.openCount }

phase('Prepare')
if (wave.decisionJobs.length) {
  await writer('decision-author', `Jobs:\n- ${wave.decisionJobs.join('\n- ')}`, 'prepare-decisions')
}
if (pageJobs.length) {
  await writer('spec-page-author', `Jobs:\n- ${pageJobs.join('\n- ')}`, 'prepare-pages')
}

phase('Passes')
await pipeline(
  items,
  async (item) => {
    const done = await parallel(PASSES[item.pass].reports(item).map((p) => () => p))
    return done.filter(Boolean).map((r) => r.path)
  },
  (paths, item) => parallel(PASSES[item.pass].writers(item, paths).map((p) => () => p))
)

phase('File')
const fileJob = (role) =>
  `Job: file the wave's findings. Read every receipt in ${R}/receipts/ whose name does not start with "file-". ` +
  `File only the findings your agent owns, per SKILL.md § Route every finding${role}. ` +
  'Filing records a finding; start no pass and rewrite no contract.'
await parallel([
  () =>
    writer(
      'decision-author',
      fileJob(
        ': Product and System decisions and their `Waiting on [a decision]` links; return every Internal finding for build notes'
      ),
      'file-decisions'
    ),
  () =>
    writer(
      'ticket-author',
      fileJob(
        ': spikes, one per checking session, extending an existing spike when it shares the session, per passes.md § Spike'
      ),
      'file-spikes'
    )
])
await writer(
  'spec-page-author',
  fileJob(
    ': `Proposed` Glossary rows, `Planning question:` lines on every scope a planning question re-cuts, build notes for every Internal finding in ' +
      receipt('file-decisions') +
      ', and `Waiting on [a spike]` links for the spikes in ' +
      receipt('file-spikes')
  ),
  'file-pages'
)

phase('Check')
const end = await agent(
  `Assess epic ${EPIC} for /spec. Run folder: ${R}. File name: state-end.md. This is the closing read: it checks every write of the wave.`,
  { label: 'check', agentType: 'spec-assessor', schema: COUNT }
)

phase('Report')
const gate = await agent(
  `Read your brief at ${BRIEFS}/gate.md and follow it exactly. Run folder: ${R}. Epic: ${EPIC}.`,
  { label: 'report', agentType: 'general-purpose', model: 'sonnet', schema: PATH }
)

return {
  gate: gate ? gate.path : null,
  openStart: wave.openCount,
  openEnd: end ? end.openCount : null,
  held: dropped.map((p) => p.name)
}
