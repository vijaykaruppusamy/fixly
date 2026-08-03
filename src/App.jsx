import { useState, useRef } from 'react'
import { analyze, applyFixes, SAMPLE_HTML } from './agent.js'

const PHASES = [
  { key: 'plan', label: 'Plan', verb: 'Scanning markup and reasoning about every element…' },
  { key: 'fix', label: 'Fix', verb: 'Applying safe, verifiable repairs…' },
  { key: 'review', label: 'Review', verb: 'Re-scanning its own output to confirm the fix held…' },
]

const wait = (ms) => new Promise((res) => setTimeout(res, ms))

function Pill({ children, tone = 'neutral' }) {
  return <span className={`pill pill-${tone}`}>{children}</span>
}

function IssueRow({ issue, resolved }) {
  return (
    <li className={`issue-row ${resolved ? 'issue-resolved' : ''}`}>
      <div className="issue-row-top">
        <span className="issue-title">{issue.title}</span>
        <div className="issue-tags">
          <Pill tone={issue.severity === 'auto' ? 'amber' : 'slate'}>
            {issue.severity === 'auto' ? 'agent-fixable' : 'needs human review'}
          </Pill>
          <Pill tone="ink">WCAG {issue.wcag}</Pill>
        </div>
      </div>
      <p className="issue-message">{issue.message}</p>
    </li>
  )
}

export default function App() {
  const [inputHtml, setInputHtml] = useState(SAMPLE_HTML)
  const [phase, setPhase] = useState('idle') // idle | plan | fix | review | done
  const [planIssues, setPlanIssues] = useState(null)
  const [fixedHtml, setFixedHtml] = useState('')
  const [reviewIssues, setReviewIssues] = useState(null)
  const [appliedIds, setAppliedIds] = useState([])
  const panelRef = useRef(null)

  const totalBefore = planIssues?.length ?? 0
  const autoBefore = planIssues?.filter((i) => i.severity === 'auto').length ?? 0
  const manualBefore = planIssues?.filter((i) => i.severity === 'manual').length ?? 0
  const remainingAfter = reviewIssues?.length ?? 0

  async function runAgent() {
    setPhase('plan')
    setPlanIssues(null)
    setReviewIssues(null)
    setFixedHtml('')
    setAppliedIds([])

    await wait(650)
    const analysis = analyze(inputHtml)
    setPlanIssues(analysis.issues)

    await wait(450)
    setPhase('fix')
    await wait(650)
    const { fixedHtml: out, appliedIds: applied } = applyFixes(analysis)
    setFixedHtml(out)
    setAppliedIds(applied)

    await wait(450)
    setPhase('review')
    await wait(650)
    const reAnalysis = analyze(out)
    setReviewIssues(reAnalysis.issues)

    await wait(300)
    setPhase('done')
  }

  const phaseIndex = PHASES.findIndex((p) => p.key === phase)
  const isRunning = phase === 'plan' || phase === 'fix' || phase === 'review'

  return (
    <div className="app">
      <header className="hero">
        <div className="hero-eyebrow">agentic accessibility repair</div>
        <h1 className="hero-title">
          Fixly finds it, <span className="hero-title-accent">fixes it</span>, then checks its own work.
        </h1>
        <p className="hero-sub">
          Paste any HTML. Watch a three-step agent loop plan the audit, apply safe repairs, and re-scan its
          own output before it claims anything is fixed. No build step, no server, nothing leaves your browser.
        </p>
      </header>

      <div className="workbench">
        <section className="panel input-panel">
          <div className="panel-head">
            <span className="panel-label">Source markup</span>
            <button
              className="ghost-btn"
              onClick={() => setInputHtml(SAMPLE_HTML)}
              disabled={isRunning}
            >
              Load sample
            </button>
          </div>
          <div className={`code-wrap ${phase === 'plan' ? 'scanning' : ''}`} ref={panelRef}>
            <textarea
              className="code-input"
              spellCheck={false}
              value={inputHtml}
              onChange={(e) => setInputHtml(e.target.value)}
              disabled={isRunning}
            />
            {phase === 'plan' && <div className="scan-beam" />}
          </div>
          <button className="primary-btn" onClick={runAgent} disabled={isRunning || !inputHtml.trim()}>
            {isRunning ? PHASES[phaseIndex]?.verb : 'Run the agent'}
          </button>
        </section>

        <ol className="pipeline">
          {PHASES.map((p, idx) => {
            const state =
              phaseIndex > idx || phase === 'done' ? 'complete' : phaseIndex === idx ? 'active' : 'pending'
            return (
              <li key={p.key} className={`pipeline-step step-${state}`}>
                <span className="step-num">{idx + 1}</span>
                <div>
                  <div className="step-label">{p.label}</div>
                  <div className="step-desc">{p.verb}</div>
                </div>
              </li>
            )
          })}
        </ol>

        <section className="panel output-panel">
          <div className="panel-head">
            <span className="panel-label">Agent output</span>
            {phase === 'done' && (
              <Pill tone={remainingAfter === manualBefore ? 'green' : 'amber'}>
                {autoBefore - appliedIds.length === 0
                  ? `${appliedIds.length} auto-fixed`
                  : `${appliedIds.length} of ${autoBefore} auto-fixed`}
              </Pill>
            )}
          </div>

          {phase === 'idle' && (
            <div className="empty-state">
              <p>Run the agent to see the plan, the diff, and the review here.</p>
            </div>
          )}

          {phase !== 'idle' && (
            <div className="output-body">
              {planIssues && (
                <div className="stage-block">
                  <h3 className="stage-title">Plan — {totalBefore} issue{totalBefore === 1 ? '' : 's'} found</h3>
                  {totalBefore === 0 ? (
                    <p className="all-clear">Nothing flagged. This markup already passes every check Fixly runs.</p>
                  ) : (
                    <ul className="issue-list">
                      {planIssues.map((issue) => (
                        <IssueRow key={issue.id} issue={issue} />
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {fixedHtml && (
                <div className="stage-block">
                  <h3 className="stage-title">Fix — {appliedIds.length} repair{appliedIds.length === 1 ? '' : 's'} applied</h3>
                  <pre className="code-output"><code>{fixedHtml}</code></pre>
                </div>
              )}

              {reviewIssues && (
                <div className="stage-block">
                  <h3 className="stage-title">Review — {remainingAfter} issue{remainingAfter === 1 ? '' : 's'} remaining</h3>
                  {remainingAfter === 0 ? (
                    <p className="all-clear">Re-scan confirms every fixable issue is resolved.</p>
                  ) : (
                    <ul className="issue-list">
                      {reviewIssues.map((issue) => (
                        <IssueRow key={issue.id} issue={issue} resolved={false} />
                      ))}
                    </ul>
                  )}
                  {manualBefore > 0 && (
                    <p className="manual-note">
                      {manualBefore} item{manualBefore === 1 ? '' : 's'} above need a human judgment call —
                      Fixly flags them honestly instead of guessing.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <footer className="footer">
        Built for ChatGPT Codex India Hackathon 2026 · Theme 8, AI for Societal Good · runs entirely client-side
      </footer>
    </div>
  )
}
