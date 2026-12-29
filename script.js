"use strict";

/* ==========================================================================
   PR Ready — script.js
   Everything runs in the browser. The form is the source of truth:
   1. Read the fields
   2. Score four required checks (100 points total)
   3. Update the score card, checklist, and Markdown preview
   ========================================================================== */

/* --------------------------------------------------------------------------
   Settings & content
   -------------------------------------------------------------------------- */

const CHANGE_TYPES = [
  { value: "feature", label: "Feature" },
  { value: "bug", label: "Bug fix" },
  { value: "docs", label: "Documentation" },
  { value: "refactor", label: "Refactor" },
  { value: "performance", label: "Performance" },
  { value: "tests", label: "Tests" },
  { value: "chore", label: "Chore" }
];

const EXAMPLE_PR = {
  title: "fix: prevent checkout crash for empty carts",
  type: "bug",
  issue: "42",
  summary: "Guards the cart total calculation when no items are selected, so the checkout page no longer crashes for new shoppers.",
  testing: "Add an item to the cart, then remove it so the cart is empty.\nOpen the checkout page and confirm it loads without errors.\nRun the test suite with `npm test`."
};

// Scoring thresholds. These are shown to the user in the checklist tips.
const CONVENTIONAL_TITLE_PATTERN =
  /^(feat|fix|docs|style|refactor|perf|test|chore|build|ci)(?:\([^)]*\))?!?:\s*(.*)$/i;
const MIN_TITLE_CHARS = 12;
const MIN_TITLE_WORDS = 3;
const MIN_TITLE_MEANINGFUL_WORDS = 2;
const MIN_SUMMARY_CHARS = 60;
const MIN_SUMMARY_MEANINGFUL_WORDS = 3;
const MIN_TESTING_STEPS = 2;
const MIN_STEP_CHARS = 12;
const MIN_STEP_WORDS = 2;

const TITLE_EXAMPLE = "fix: prevent checkout crash on empty carts";
const SUMMARY_EXAMPLE = "Guards the cart total when it is empty so checkout no longer crashes.";
const TESTING_EXAMPLE = "“1. Open the settings page” and “2. Turn on Dark mode, then reload.”";

// Phrases that sound like a PR description but tell a reviewer almost nothing.
const VAGUE_TITLES = new Set([
  "bug", "bugs", "fix", "fix bug", "fix bugs", "fix the bug", "fixed bug", "fixed the bug",
  "bug fix", "bugfix", "bug fixes", "update", "updates", "update code", "update the code",
  "update readme", "updated readme", "readme", "change", "changes", "some changes",
  "minor changes", "minor fixes", "misc", "misc changes", "wip", "work in progress",
  "test", "testing", "docs", "documentation", "refactor", "feature", "feat", "new feature",
  "improve code", "code cleanup", "cleanup", "patch", "initial commit", "first commit",
  "ui", "ux", "ui ux", "web", "website", "app", "code", "files", "issue", "issues",
  "error", "errors"
]);

const VAGUE_SUMMARIES = new Set([
  "update code", "updates code", "updated code", "fixed bug", "fix bug", "fixes bug",
  "fixed the bug", "fixes the bug", "some changes", "made some changes", "minor changes",
  "changes", "updated files", "various fixes", "misc", "misc changes", "wip",
  "work in progress", "test", "testing", "done", "nothing", "none", "n a", "na"
]);

const VAGUE_TESTING = new Set([
  "tested", "tested locally", "tested it", "tested on my machine", "tested manually",
  "manual testing", "manual test", "works", "it works", "works fine", "works for me",
  "seems to work", "looks good", "lgtm", "none", "no tests", "not tested",
  "test", "testing", "ran tests", "ran the tests", "all tests pass", "n a", "na"
]);

// Past-tense or filler openers ("fixed", "updated", "changes") make a title
// generic even when it has a feat:/fix:/docs: prefix and enough words.
const GENERIC_TITLE_OPENERS =
  /^(?:fixed|fixes|fixing|updated|updates|updating|changed|changes|changing|modified|modifies|modifying|improved|improves|improving|refactored|refactors|refactoring|tweaked|tweaks|tweaking|adjusted|adjusts|adjusting|redesigned|redesigns|redesigning|reworked|reworks|reworking|made|did|worked on|wip|work in progress|various|some|minor|misc)\b/;

// Short phrases like "fix bug in code" or "tested locally on my machine" are
// vague too, even when they are not caught by the exact-match sets above.
const VAGUE_TITLE_PATTERNS = [
  /^(?:fixes|fixed|fix) (?:a |the |some )?(?:bugs?|issues?|errors?|problems?)(?: (?:in|on|with|for) (?:the )?(?:code|app|project|files?|repo|website))?$/,
  /^(?:updates|updated|update|changes|changed|change|edits|edited|edit) (?:the )?(?:code|files?|project|app|repo|stuff|things?)$/,
  /^(?:improves|improved|improve|refactors|refactored|refactor|cleans|cleaned|clean) (?:up )?(?:the )?(?:code|files?|project|app|stuff)$/,
  /^(?:made|make|makes) (?:some |a few |several )?(?:changes?|fixes|updates|improvements?)(?: (?:to|in|for) (?:the )?(?:code|app|project|ui|website|files?))?$/,
  /^(?:worked|work|working) on (?:the )?(?:code|app|project|ui|website|files?|stuff|things?)$/
];

const VAGUE_SUMMARY_PATTERNS = [
  /^(?:updates|updated|update|changes|changed|change|fixes|fixed|fix|modifies|modified|modify|edits|edited|edit|improves|improved|improve|refactors|refactored|refactor) (?:the |some |a )?(?:code|files?|project|app|bugs?|issues?|stuff|things?)(?: (?:to fix|for|in) (?:the )?(?:bug|issue|code|app|project))?$/
];

const VAGUE_TESTING_PATTERNS = [
  /^(?:tested|checked|verified|ran) (?:everything |it |this |the (?:app|code|changes?|fix|tests?) |tests? )?(?:locally|manually|on my machine|and it works|and it worked)?$/
];

// Words that do not count as evidence of a specific change. For example,
// "updated the UI/UX of the web app to make it look better" has none.
const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "but", "for", "to", "of", "in", "on", "at", "by",
  "with", "from", "into", "onto", "over", "under", "so", "than", "then", "that",
  "this", "these", "those", "it", "its", "is", "are", "was", "were", "be", "been",
  "being", "as", "if", "when", "while", "after", "before", "we", "i", "you", "our",
  "my", "your", "their", "they", "them", "there", "here", "up", "out", "about",
  "across", "all", "also", "just", "very", "really", "more", "most", "new", "now",
  "no", "not", "can", "could", "should", "would", "will", "has", "have", "had",
  "where", "which", "who", "how", "why", "do", "does", "did", "done", "make",
  "makes", "made", "making", "ve", "re", "ll"
]);

const GENERIC_WORDS = new Set([
  "ui", "ux", "web", "website", "websites", "site", "sites", "webpage", "webpages",
  "app", "apps", "application", "applications", "code", "codes", "file", "files",
  "project", "projects", "repo", "repos", "repository", "repositories", "stuff",
  "thing", "things", "something", "anything", "everything", "work", "works",
  "worked", "working", "change", "changes", "changed", "changing", "update",
  "updates", "updated", "updating", "fix", "fixes", "fixed", "fixing", "bug", "bugs",
  "issue", "issues", "error", "errors", "problem", "problems", "feature", "features",
  "improvement", "improvements", "enhancement", "enhancements", "refactor",
  "refactoring", "cleanup", "tweak", "tweaks", "adjustment", "adjustments", "page",
  "pages", "layout", "layouts", "design", "designs", "style", "styles", "styling",
  "look", "looks", "looked", "looking", "better", "nicer", "cleaner", "modern",
  "overall", "general", "misc", "various", "some", "minor", "small", "add", "adds",
  "added", "adding", "improve", "improves", "improved", "improving", "modify",
  "modifies", "modified", "edit", "edits", "edited", "check", "checks", "checked",
  "checking", "test", "tests", "tested", "testing", "try", "tries", "tried", "trying",
  "use", "uses", "used", "using", "ensure", "ensures", "ensured", "quality",
  "functionality", "experience", "smoother", "smooth", "nice", "good", "feel",
  "feels", "aesthetic", "aesthetics", "visual", "visually", "redesign",
  "redesigned", "html", "css", "javascript", "js", "typescript", "ts", "react",
  "angular", "vue", "frontend", "backend", "fullstack", "python", "java", "php", "ruby"
]);

// In a title, "page" still tells reviewers where the change is ("add login
// page"), even though it is too generic to carry a summary on its own.
const TITLE_GENERIC_WORDS = new Set([...GENERIC_WORDS].filter((word) => word !== "page" && word !== "pages"));

// Vague "testing" lines such as "Check the main page" or "Open the app".
const VAGUE_TESTING_STEPS = new Set([
  "test it", "test this", "test everything", "test the app", "test the page",
  "test the site", "test the website", "test the feature", "test the fix", "check it",
  "check this", "check everything", "check the main page", "check the home page",
  "check the homepage", "check the page", "check the app", "check the website",
  "check the site", "check the ui", "open the app", "open the page", "open the website",
  "open the site", "open the main page", "open the homepage", "open the home page",
  "verify the fix", "verify it works", "check that it works", "make sure it works",
  "it works", "works fine", "works for me", "looks good", "click around", "look around",
  "run the app", "run the tests", "run tests", "run the test suite", "ran tests",
  "tested locally", "tested manually", "tested it locally"
]);

const VAGUE_TESTING_STEP_PATTERNS = [
  /^(?:check|test|verify|try|review|inspect|look at|open|visit|run|launch|start) (?:the |a |my |this )?(?:main|home|homepage|landing|first|default|page|website|web|site|app|application|ui|interface|project|code|changes?|fix|feature|bug|everything|it)(?: (?:page|screen|view))?(?: works?| loads?| runs?)?(?: and (?:check|see|verify|make sure)(?: that)? (?:it|everything|things?)(?: works?| loads?)?)?$/,
  /^(?:check|test|verify|try|review|inspect) (?:the )?(?:settings|login|signup|profile|dashboard|checkout|search|home|main|landing|cart|menu|header|footer|navbar|button|form|modal)(?: (?:page|screen|form|flow|view|works?))?$/,
  /^(?:checked|tested|verified|tried|reviewed) (?:the |a |my |this )?(?:main|home|homepage|landing|page|website|web|site|app|application|ui|interface|project|code|changes?|fix|feature|bug|everything|it)(?: (?:page|screen|view))?(?: works?| loads?)?$/,
  /^(?:check|test|verify|try|make sure) (?:that )?(?:it|everything|things?|the (?:app|page|site|website|code|changes?|fix|feature)) works?(?: fine| properly| correctly| ok)?$/,
  /^(?:check|test|verify|try) (?:the )?(?:changes?|fix|feature|issue|bug)(?: (?:manually|locally|in the browser))?$/,
  /^(?:click|look|browse|explore|search|scroll) around(?: the (?:app|site|website|page|ui))?$/,
  /^(?:open|visit|load|launch|start|run) (?:the )?(?:app|application|website|web|site|page|project|code|tests?|test suite)$/,
  /^(?:run|execute) (?:the )?(?:tests?|test suite)(?: (?:locally|manually))?$/
];

const EMPTY_MARKDOWN_MESSAGE =
  "Your Markdown will appear here as you type.\n\nStart with a clear PR title, or load the example to see how it works.";

const RING_RADIUS = 54;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const COPY_FEEDBACK_MS = 2600;

/* --------------------------------------------------------------------------
   Element references
   -------------------------------------------------------------------------- */

const prForm = document.getElementById("pr-form");
const titleInput = document.getElementById("pr-title");
const typeSelect = document.getElementById("change-type");
const issueInput = document.getElementById("issue-number");
const summaryInput = document.getElementById("summary");
const testingInput = document.getElementById("testing");

const titleCount = document.getElementById("title-count");
const summaryCount = document.getElementById("summary-count");
const testingCount = document.getElementById("testing-count");

const clearButton = document.getElementById("clear-button");
const exampleButton = document.getElementById("example-button");

const scoreCard = document.getElementById("score-card");
const scoreRing = document.getElementById("score-ring");
const scoreRingProgress = document.getElementById("score-ring-progress");
const scoreNumber = document.getElementById("score-number");
const scoreTitle = document.getElementById("score-title");
const scoreMessage = document.getElementById("score-message");
const scoreStatus = document.getElementById("score-status");

const checklistCount = document.getElementById("checklist-count");
const checklistItems = {};
document.querySelectorAll(".check-item").forEach((item) => {
  checklistItems[item.dataset.check] = {
    root: item,
    hint: item.querySelector(".check-hint")
  };
});

const copyButton = document.getElementById("copy-button");
const copyButtonLabel = document.getElementById("copy-button-label");
const copyStatus = document.getElementById("copy-status");
const markdownPreview = document.getElementById("markdown-preview");
const markdownOutput = document.getElementById("markdown-output");
const copyHint = document.getElementById("copy-hint");
const copyHintText = document.getElementById("copy-hint-text");

let copyFeedbackTimer = null;

/* --------------------------------------------------------------------------
   Reading the form
   -------------------------------------------------------------------------- */

function getFormValues() {
  return {
    title: titleInput.value.trim(),
    type: typeSelect.value,
    issue: issueInput.value.trim(),
    summary: summaryInput.value.trim(),
    testing: testingInput.value.trim()
  };
}

function getSelectedType(value) {
  return CHANGE_TYPES.find((type) => type.value === value) || null;
}

function hasAnyInput() {
  return [titleInput.value, typeSelect.value, issueInput.value, summaryInput.value, testingInput.value]
    .some((value) => value.trim() !== "");
}

function countWords(text) {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

// Lowercase, strip punctuation, and collapse spaces so phrases can be compared.
function normalizePhrase(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// "I tested it locally", "tested it locally", and "this PR updates the code"
// should be judged on the action, not on who or what is doing it.
function stripLeadingSubject(text) {
  return text.replace(/^(?:(?:i|we)\s+(?:have\s+)?|this (?:pr|pull request)\s+)/, "");
}

function isVague(text, phrases, patterns) {
  return phrases.has(text) || patterns.some((pattern) => pattern.test(text));
}

// Count words that actually name something specific (not "updated", "ui", "code").
function getMeaningfulWords(text, genericWords = GENERIC_WORDS) {
  return stripLeadingSubject(normalizePhrase(text))
    .split(" ")
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word) && !genericWords.has(word));
}

function cleanTestingStep(line) {
  return line.trim().replace(/^(?:[-*•]|\d+[.)])\s*/, "");
}

function getTestingSteps(testing) {
  return testing
    .split(/\r?\n/)
    .map(cleanTestingStep)
    .filter((step) => step.length > 0);
}

function isVagueTestingStep(step) {
  const normalized = stripLeadingSubject(normalizePhrase(step));
  return (
    isVague(normalized, VAGUE_TESTING, VAGUE_TESTING_PATTERNS) ||
    VAGUE_TESTING_STEPS.has(normalized) ||
    VAGUE_TESTING_STEP_PATTERNS.some((pattern) => pattern.test(normalized))
  );
}

/* --------------------------------------------------------------------------
   Scoring
   Required fields add up to 100 points:
   title 25 + type 15 + summary 30 + testing 30.
   An issue link is optional and worth a separate zero-point check.

   A field only earns full points when it is genuinely useful to a reviewer:
   - Title: a feat:/fix:/docs: style prefix plus a specific, non-generic action.
   - Summary: 60+ characters that name the real change (not just "updated code").
   - Testing: at least 2 clear steps, one per line.
   -------------------------------------------------------------------------- */

function analyzeTitle(title) {
  if (!title) {
    return {
      state: "missing",
      points: 0,
      hint: `Add a title like “${TITLE_EXAMPLE}”.`
    };
  }

  const prefixMatch = title.match(CONVENTIONAL_TITLE_PATTERN);
  const hasPrefix = Boolean(prefixMatch);
  const prefix = hasPrefix ? prefixMatch[1].toLowerCase() : "";
  const description = hasPrefix ? prefixMatch[2].trim() : title;
  const normalized = stripLeadingSubject(normalizePhrase(description));
  const meaningfulWords = getMeaningfulWords(description, TITLE_GENERIC_WORDS);
  const tooShort =
    normalized.length < MIN_TITLE_CHARS || countWords(normalized) < MIN_TITLE_WORDS;
  const clearlyGeneric =
    isVague(normalized, VAGUE_TITLES, VAGUE_TITLE_PATTERNS) ||
    GENERIC_TITLE_OPENERS.test(normalized) ||
    meaningfulWords.length === 0;
  const tooVague = clearlyGeneric || meaningfulWords.length < MIN_TITLE_MEANINGFUL_WORDS;

  if (hasPrefix && !tooShort && !tooVague) {
    return { state: "done", points: 25, hint: "Clear and specific — reviewers know what to expect." };
  }

  if (!hasPrefix) {
    if (tooVague) {
      return {
        state: "weak",
        points: 12,
        hint: `Avoid vague words like “updated” and start with a prefix (“feat:”, “fix:”, or “docs:”) — e.g. “${TITLE_EXAMPLE}”.`
      };
    }

    if (tooShort) {
      return {
        state: "weak",
        points: 12,
        hint: `Start with a prefix (“feat:”, “fix:”, or “docs:”) and add a few more words — e.g. “${TITLE_EXAMPLE}”.`
      };
    }

    return {
      state: "weak",
      points: 12,
      hint: `Start with a type prefix (“feat:”, “fix:”, or “docs:”) — e.g. “${TITLE_EXAMPLE}”.`
    };
  }

  if (!normalized) {
    return {
      state: "weak",
      points: 12,
      hint: `Add a description after “${prefix}:” — e.g. “${TITLE_EXAMPLE}”.`
    };
  }

  if (!clearlyGeneric && tooShort) {
    return {
      state: "weak",
      points: 12,
      hint: `Add a few more words after “${prefix}:” so reviewers know what changed — e.g. “${TITLE_EXAMPLE}”.`
    };
  }

  if (clearlyGeneric) {
    return {
      state: "weak",
      points: 12,
      hint: `Too vague. Replace generic words like “fixed”, “updated”, or “changes” with the specific change — e.g. “${TITLE_EXAMPLE}”.`
    };
  }

  return {
    state: "weak",
    points: 12,
    hint: `Too vague. Name the exact page, feature, or fix — e.g. “${TITLE_EXAMPLE}”.`
  };
}

function analyzeType(typeValue) {
  const type = getSelectedType(typeValue);

  if (!type) {
    return { state: "missing", points: 0, hint: "Pick the kind of change you’re making." };
  }

  return { state: "done", points: 15, hint: `Tagged as ${type.label}.` };
}

function analyzeSummary(summary) {
  if (!summary) {
    return {
      state: "missing",
      points: 0,
      hint: `Describe what changed and why (${MIN_SUMMARY_CHARS}+ characters).`
    };
  }

  const normalized = stripLeadingSubject(normalizePhrase(summary));
  const meaningfulWords = getMeaningfulWords(summary);
  const tooShort = summary.length < MIN_SUMMARY_CHARS;
  const tooVague =
    isVague(normalized, VAGUE_SUMMARIES, VAGUE_SUMMARY_PATTERNS) ||
    meaningfulWords.length < MIN_SUMMARY_MEANINGFUL_WORDS;

  if (!tooShort && !tooVague) {
    return { state: "done", points: 30, hint: "Explains the change clearly." };
  }

  if (tooShort && tooVague) {
    return {
      state: "weak",
      points: 15,
      hint: `Too short and too vague (${summary.length}/${MIN_SUMMARY_CHARS} characters). Say exactly what changed and why — e.g. “${SUMMARY_EXAMPLE}”`
    };
  }

  if (tooShort) {
    return {
      state: "weak",
      points: 15,
      hint: `Too short (${summary.length}/${MIN_SUMMARY_CHARS} characters). Add what changed and why — e.g. “${SUMMARY_EXAMPLE}”`
    };
  }

  return {
    state: "weak",
    points: 15,
    hint: `Too vague. Name the exact feature, file, or fix and why it matters — e.g. “${SUMMARY_EXAMPLE}”`
  };
}

function analyzeTesting(testing) {
  if (!testing) {
    return {
      state: "missing",
      points: 0,
      hint: "List at least 2 steps so reviewers can check your work."
    };
  }

  const steps = getTestingSteps(testing);

  if (steps.length === 0) {
    return {
      state: "weak",
      points: 15,
      hint: `Write at least 2 clear steps, one per line — e.g. ${TESTING_EXAMPLE}`
    };
  }

  const stepChecks = steps.map((step) => ({
    tooShort: step.length < MIN_STEP_CHARS || countWords(step) < MIN_STEP_WORDS,
    vague: isVagueTestingStep(step)
  }));

  if (steps.length < MIN_TESTING_STEPS) {
    if (stepChecks.some((step) => step.tooShort || step.vague)) {
      return {
        state: "weak",
        points: 15,
        hint: `Write at least 2 clear steps, one per line — e.g. ${TESTING_EXAMPLE}`
      };
    }

    return {
      state: "weak",
      points: 15,
      hint: "Almost there — add a 2nd line so reviewers have at least 2 steps to follow, e.g. “2. Confirm the page loads without errors”."
    };
  }

  const vagueStepIndex = stepChecks.findIndex((step) => step.vague);
  if (vagueStepIndex !== -1) {
    return {
      state: "weak",
      points: 15,
      hint: `Step ${vagueStepIndex + 1} is too vague. Say where to go and what should happen — e.g. “Open the checkout page with an empty cart”.`
    };
  }

  const shortStepIndex = stepChecks.findIndex((step) => step.tooShort);
  if (shortStepIndex !== -1) {
    return {
      state: "weak",
      points: 15,
      hint: `Step ${shortStepIndex + 1} is too short. Add what to do and what should happen — e.g. “Open the settings page and turn on Dark mode”.`
    };
  }

  return {
    state: "done",
    points: 30,
    hint: `${steps.length} clear steps — reviewers can follow these to verify the change.`
  };
}

function analyzeIssue(issue) {
  if (!issue) {
    return { state: "optional", points: 0, hint: "Optional — link an issue if one exists." };
  }

  return { state: "done", points: 0, hint: `Will add “Closes #${issue}” to your Markdown.` };
}

function evaluateForm(values) {
  return {
    title: analyzeTitle(values.title),
    type: analyzeType(values.type),
    summary: analyzeSummary(values.summary),
    testing: analyzeTesting(values.testing),
    issue: analyzeIssue(values.issue)
  };
}

function getScoreBand(score) {
  if (score === 0) {
    return {
      title: "Let’s get started",
      message: "Fill in the form to build your readiness score.",
      status: "Not started",
      color: "#b9c9c1"
    };
  }

  if (score < 60) {
    return {
      title: "Needs more detail",
      message: "You’ve made a start. The amber checks show what to strengthen next.",
      status: "Needs detail",
      color: "#ffb38c"
    };
  }

  if (score < 85) {
    return {
      title: "Getting close",
      message: "Good progress. A couple of gaps are still holding this PR back.",
      status: "In progress",
      color: "#ffd56b"
    };
  }

  if (score < 100) {
    return {
      title: "Almost reviewer-ready",
      message: "Just a few tweaks left and this PR will be easy to review.",
      status: "Almost ready",
      color: "#d7ee8e"
    };
  }

  return {
    title: "Ready to submit",
    message: "Everything a reviewer needs is here. Copy your Markdown and ship it.",
    status: "Ready to submit",
    color: "#c9f26f"
  };
}

/* --------------------------------------------------------------------------
   Building the Markdown
   -------------------------------------------------------------------------- */

// Turn each non-empty line into a numbered step, even if the user already
// typed numbers, dashes, or bullets.
function formatTestingSteps(testing) {
  return getTestingSteps(testing)
    .map((step, index) => `${index + 1}. ${step}`)
    .join("\n");
}

function buildMarkdown(values) {
  const selectedType = getSelectedType(values.type);
  const sections = [];

  if (values.title) {
    sections.push(`# ${values.title}`);
  }

  const meta = [];
  if (selectedType) {
    meta.push(`**Type:** ${selectedType.label}`);
  }
  if (values.issue) {
    meta.push(`Closes #${values.issue}`);
  }
  if (meta.length > 0) {
    // Two trailing spaces create a line break in Markdown.
    sections.push(meta.join("  \n"));
  }

  if (values.summary) {
    sections.push(`## What changed\n${values.summary}`);
  }

  if (values.testing) {
    sections.push(`## How to test\n${formatTestingSteps(values.testing)}`);
  }

  return sections.join("\n\n");
}

/* --------------------------------------------------------------------------
   Rendering
   -------------------------------------------------------------------------- */

function updateCounters() {
  titleCount.textContent = String(titleInput.value.length);
  summaryCount.textContent = String(summaryInput.value.length);
  testingCount.textContent = String(testingInput.value.length);
}

function updateScore(score) {
  const band = getScoreBand(score);

  scoreNumber.textContent = String(score);
  scoreTitle.textContent = band.title;
  scoreMessage.textContent = band.message;
  scoreStatus.textContent = band.status;
  scoreRing.setAttribute("aria-label", `Readiness score: ${score} out of 100`);
  scoreCard.style.setProperty("--score-color", band.color);

  scoreRingProgress.style.strokeDasharray = String(RING_CIRCUMFERENCE);
  scoreRingProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - score / 100));
  scoreRingProgress.style.opacity = score === 0 ? "0" : "1";
}

function updateChecklist(checks) {
  const states = ["is-missing", "is-weak", "is-done", "is-optional"];

  Object.keys(checks).forEach((name) => {
    const check = checks[name];
    const item = checklistItems[name];

    item.root.classList.remove(...states);
    item.root.classList.add(`is-${check.state}`);
    item.hint.textContent = check.hint;
  });

  const doneCount = ["title", "type", "summary", "testing"]
    .filter((name) => checks[name].state === "done")
    .length;

  checklistCount.textContent = `${doneCount} / 4 done`;
  checklistCount.classList.toggle("is-complete", doneCount === 4);

  return doneCount;
}

function updateMarkdown(values, copyUnlocked, allChecksPassed) {
  const markdown = buildMarkdown(values);

  markdownOutput.textContent = markdown || EMPTY_MARKDOWN_MESSAGE;
  markdownPreview.classList.toggle("is-empty", markdown === "");
  copyButton.disabled = !copyUnlocked;

  copyHint.classList.remove("is-ready", "is-error");

  if (!copyUnlocked) {
    const filledCount = [values.title, values.type, values.summary, values.testing]
      .filter(Boolean)
      .length;
    copyHintText.textContent = `Complete all 4 required fields to enable copying (${filledCount} of 4 done).`;
    return;
  }

  copyHint.classList.add("is-ready");

  if (allChecksPassed) {
    copyHintText.textContent = "Looks great — paste this straight into your pull request.";
  } else {
    copyHintText.textContent = "Copy is unlocked. Polish the amber checks to make it even stronger.";
  }
}

function updateClearButton() {
  clearButton.disabled = !hasAnyInput();
}

function updateApp() {
  resetCopyFeedback();

  const values = getFormValues();
  const checks = evaluateForm(values);
  const score =
    checks.title.points +
    checks.type.points +
    checks.summary.points +
    checks.testing.points;

  // The Markdown can be copied once every required field has some content.
  // Quality hints (the checklist) still encourage a stronger description.
  const copyUnlocked = Boolean(values.title && values.type && values.summary && values.testing);

  updateCounters();
  updateScore(score);
  const doneCount = updateChecklist(checks);
  updateMarkdown(values, copyUnlocked, doneCount === 4);
  updateClearButton();
  typeSelect.classList.toggle("is-placeholder", values.type === "");
}

/* --------------------------------------------------------------------------
   Copy to clipboard
   -------------------------------------------------------------------------- */

function resetCopyFeedback() {
  if (copyFeedbackTimer !== null) {
    window.clearTimeout(copyFeedbackTimer);
    copyFeedbackTimer = null;
  }

  copyButton.classList.remove("is-copied");
  copyButtonLabel.textContent = "Copy Markdown";
  copyStatus.textContent = "";
  copyStatus.classList.remove("is-error");
}

function showCopiedFeedback() {
  copyButton.classList.add("is-copied");
  copyButtonLabel.textContent = "Copied!";
  copyStatus.classList.remove("is-error");
  copyStatus.textContent = "Copied to clipboard";

  copyFeedbackTimer = window.setTimeout(() => {
    copyButton.classList.remove("is-copied");
    copyButtonLabel.textContent = "Copy Markdown";
    copyStatus.textContent = "";
    copyFeedbackTimer = null;
  }, COPY_FEEDBACK_MS);
}

function showCopyError() {
  copyStatus.classList.add("is-error");
  copyStatus.textContent = "Copy failed";
  copyHint.classList.remove("is-ready");
  copyHint.classList.add("is-error");
  copyHintText.textContent = "Couldn’t copy automatically. Select the Markdown above and press Ctrl+C (⌘+C on Mac).";
}

// Older fallback for browsers that block the Clipboard API on local files.
function fallbackCopy(text) {
  const helper = document.createElement("textarea");
  helper.value = text;
  helper.setAttribute("readonly", "");
  helper.style.position = "fixed";
  helper.style.top = "0";
  helper.style.left = "0";
  helper.style.width = "1px";
  helper.style.height = "1px";
  helper.style.opacity = "0";
  helper.style.pointerEvents = "none";
  document.body.appendChild(helper);

  helper.focus();
  helper.select();
  helper.setSelectionRange(0, helper.value.length);

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch (error) {
    copied = false;
  }

  helper.remove();
  copyButton.focus({ preventScroll: true });
  return copied;
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      // Permission can be denied on local files; try the fallback below.
    }
  }

  return fallbackCopy(text);
}

async function handleCopyClick() {
  if (copyButton.disabled) {
    return;
  }

  // Re-render first so any old copy status or error message is cleared.
  updateApp();

  const copied = await copyTextToClipboard(markdownOutput.textContent);

  if (copied) {
    showCopiedFeedback();
  } else {
    showCopyError();
  }
}

/* --------------------------------------------------------------------------
   Example & clear actions
   -------------------------------------------------------------------------- */

function resetPreviewScroll() {
  markdownPreview.scrollTop = 0;
}

function loadExample() {
  titleInput.value = EXAMPLE_PR.title;
  typeSelect.value = EXAMPLE_PR.type;
  issueInput.value = EXAMPLE_PR.issue;
  summaryInput.value = EXAMPLE_PR.summary;
  testingInput.value = EXAMPLE_PR.testing;

  updateApp();
  resetPreviewScroll();

  // On stacked layouts, bring the freshly filled results into view.
  if (window.matchMedia("(max-width: 1020px)").matches) {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scoreCard.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }
}

function clearForm() {
  prForm.reset();
  typeSelect.value = "";
  issueInput.value = "";

  updateApp();
  resetPreviewScroll();
  titleInput.focus();
}

/* --------------------------------------------------------------------------
   Events & start-up
   -------------------------------------------------------------------------- */

prForm.addEventListener("submit", (event) => {
  event.preventDefault();
});

prForm.addEventListener("input", (event) => {
  // The issue field only accepts digits, so pasting "#123" works too.
  if (event.target === issueInput) {
    const digitsOnly = issueInput.value.replace(/\D/g, "").slice(0, 8);
    if (issueInput.value !== digitsOnly) {
      issueInput.value = digitsOnly;
    }
  }

  updateApp();
});

typeSelect.addEventListener("change", updateApp);
clearButton.addEventListener("click", clearForm);
exampleButton.addEventListener("click", loadExample);
copyButton.addEventListener("click", handleCopyClick);

scoreRingProgress.style.strokeDasharray = String(RING_CIRCUMFERENCE);
scoreRingProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
updateApp();
