// agent.js
// The "Plan" and "Fix" logic behind Fixly's three-step agent loop:
// PLAN (scan + reason about issues) -> FIX (apply safe automatic repairs)
// -> REVIEW (re-scan the fixed output and report what's left).
//
// Every rule below maps to a real WCAG 2.1 success criterion. Issues are
// split into "auto" (safe for the agent to fix unattended) and "manual"
// (needs a human judgment call, e.g. real contrast math or a heading
// rewrite) — the agent never pretends to resolve what it can't verify.

let uid = 0
const nextId = () => `issue-${uid++}`

export function analyze(inputStr) {
  uid = 0
  const trimmed = inputStr.trim()
  const isFullDoc = /<html[\s>]/i.test(trimmed) || /^<!doctype/i.test(trimmed)
  const parser = new DOMParser()
  const doc = parser.parseFromString(inputStr, 'text/html')
  const issues = []

  // 1. Missing lang attribute (WCAG 3.1.1)
  if (isFullDoc) {
    const htmlEl = doc.documentElement
    if (!htmlEl.getAttribute('lang')) {
      issues.push({
        id: nextId(),
        rule: 'lang-attribute',
        severity: 'auto',
        title: 'Missing page language',
        message: 'The <html> element has no lang attribute, so screen readers cannot pick the right voice or pronunciation.',
        wcag: '3.1.1',
      })
    }
  }

  // 2. Images missing alt text (WCAG 1.1.1)
  doc.querySelectorAll('img').forEach((img) => {
    if (!img.hasAttribute('alt')) {
      issues.push({
        id: nextId(),
        rule: 'img-alt',
        severity: 'auto',
        title: 'Image missing alt text',
        message: `<img src="${img.getAttribute('src') || 'unknown'}"> has no alt attribute, so screen reader users get nothing.`,
        wcag: '1.1.1',
        ref: img,
      })
    }
  })

  // 3. Duplicate ids (WCAG 4.1.1)
  const idMap = {}
  doc.querySelectorAll('[id]').forEach((el) => {
    const id = el.getAttribute('id')
    idMap[id] = idMap[id] || []
    idMap[id].push(el)
  })
  Object.entries(idMap).forEach(([id, els]) => {
    if (els.length > 1) {
      issues.push({
        id: nextId(),
        rule: 'duplicate-id',
        severity: 'auto',
        title: 'Duplicate id',
        message: `The id "${id}" appears ${els.length} times. Duplicate ids break label and anchor references for assistive tech.`,
        wcag: '4.1.1',
        ref: els,
      })
    }
  })

  // 4. Form fields with no accessible label (WCAG 1.3.1 / 4.1.2)
  doc.querySelectorAll('input, textarea, select').forEach((field) => {
    const type = (field.getAttribute('type') || '').toLowerCase()
    if (['hidden', 'submit', 'button', 'image'].includes(type)) return
    const id = field.getAttribute('id')
    const hasLabelFor = id && doc.querySelector(`label[for="${id}"]`)
    const wrappedInLabel = field.closest('label')
    const hasAriaLabel = field.hasAttribute('aria-label') || field.hasAttribute('aria-labelledby')
    if (!hasLabelFor && !wrappedInLabel && !hasAriaLabel) {
      issues.push({
        id: nextId(),
        rule: 'form-label',
        severity: 'auto',
        title: 'Form field missing a label',
        message: `A <${field.tagName.toLowerCase()}> field has no associated label, placeholder-only fields disappear once typed into.`,
        wcag: '1.3.1',
        ref: field,
      })
    }
  })

  // 5. Links/buttons with no accessible name (WCAG 4.1.2)
  doc.querySelectorAll('a, button').forEach((el) => {
    const text = el.textContent.trim()
    const hasAriaLabel = el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby')
    const imgInside = el.querySelector('img[alt]')
    const hasImgAlt = imgInside && imgInside.getAttribute('alt').trim().length > 0
    if (!text && !hasAriaLabel && !hasImgAlt) {
      issues.push({
        id: nextId(),
        rule: 'empty-control',
        severity: 'auto',
        title: 'Control with no accessible name',
        message: `A <${el.tagName.toLowerCase()}> has no visible text, aria-label, or labelled icon, so it announces as blank.`,
        wcag: '4.1.2',
        ref: el,
      })
    }
  })

  // 6. Clickable div/span with no keyboard support (WCAG 2.1.1)
  doc.querySelectorAll('div[onclick], span[onclick]').forEach((el) => {
    const hasRole = el.hasAttribute('role')
    const hasTabindex = el.hasAttribute('tabindex')
    if (!hasRole || !hasTabindex) {
      issues.push({
        id: nextId(),
        rule: 'interactive-div',
        severity: 'auto',
        title: 'Non-semantic clickable element',
        message: `A <${el.tagName.toLowerCase()}> handles clicks but isn't keyboard-reachable or announced as interactive.`,
        wcag: '2.1.1',
        ref: el,
      })
    }
  })

  // 7. Heading level skips (WCAG 1.3.1) — flagged, not auto-fixed:
  // reflowing a heading can change document meaning, so this needs a human call.
  const headings = Array.from(doc.querySelectorAll('h1,h2,h3,h4,h5,h6'))
  let lastLevel = 0
  headings.forEach((h) => {
    const level = parseInt(h.tagName[1], 10)
    if (lastLevel && level > lastLevel + 1) {
      issues.push({
        id: nextId(),
        rule: 'heading-skip',
        severity: 'manual',
        title: 'Heading level skipped',
        message: `Heading jumps from h${lastLevel} to h${level} ("${h.textContent.trim().slice(0, 40)}"), which breaks the document outline for screen reader navigation.`,
        wcag: '1.3.1',
        ref: h,
      })
    }
    lastLevel = level
  })

  // 8. Inline text color (WCAG 1.4.3) — flagged only: real contrast
  // checking needs the rendered background, which static markup can't give us.
  doc.querySelectorAll('[style]').forEach((el) => {
    if (/color\s*:/i.test(el.getAttribute('style'))) {
      issues.push({
        id: nextId(),
        rule: 'contrast-check',
        severity: 'manual',
        title: 'Inline color needs a contrast check',
        message: `<${el.tagName.toLowerCase()}> sets text color inline. Verify it meets the 4.5:1 contrast ratio against its actual background.`,
        wcag: '1.4.3',
        ref: el,
      })
    }
  })

  return { doc, issues, isFullDoc }
}

export function applyFixes(analysis) {
  const { doc, issues, isFullDoc } = analysis
  const appliedIds = []

  issues
    .filter((i) => i.severity === 'auto')
    .forEach((issue) => {
      switch (issue.rule) {
        case 'lang-attribute':
          doc.documentElement.setAttribute('lang', 'en')
          appliedIds.push(issue.id)
          break

        case 'img-alt': {
          const src = issue.ref.getAttribute('src') || ''
          const guess = src.split('/').pop().split('.')[0].replace(/[-_]/g, ' ').trim()
          issue.ref.setAttribute('alt', guess || 'Descriptive image')
          appliedIds.push(issue.id)
          break
        }

        case 'duplicate-id':
          issue.ref.forEach((el, idx) => {
            if (idx > 0) el.setAttribute('id', `${el.getAttribute('id')}-${idx}`)
          })
          appliedIds.push(issue.id)
          break

        case 'form-label': {
          const field = issue.ref
          const raw = field.getAttribute('placeholder') || field.getAttribute('name') || 'input field'
          field.setAttribute('aria-label', raw.replace(/[-_]/g, ' ').trim())
          appliedIds.push(issue.id)
          break
        }

        case 'empty-control': {
          const el = issue.ref
          const guess = el.tagName.toLowerCase() === 'a' ? 'Link' : 'Button'
          el.setAttribute('aria-label', guess)
          appliedIds.push(issue.id)
          break
        }

        case 'interactive-div': {
          const el = issue.ref
          if (!el.hasAttribute('role')) el.setAttribute('role', 'button')
          if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0')
          appliedIds.push(issue.id)
          break
        }

        default:
          break
      }
    })

  const fixedHtml = isFullDoc ? doc.documentElement.outerHTML : doc.body.innerHTML

  return { fixedHtml, appliedIds }
}

export const SAMPLE_HTML = `<div class="card">
  <img src="/images/team-photo.jpg">
  <h1>Welcome</h1>
  <h3>Get started in minutes</h3>
  <form>
    <input type="text" placeholder="Your name" id="name">
    <input type="email" placeholder="Your email" id="name">
    <div onclick="submitForm()">Submit</div>
  </form>
  <a href="/pricing"><img src="/icons/arrow.png"></a>
  <button></button>
  <p style="color:#999999">Terms apply.</p>
</div>`
