import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const ALLOWED_VERDICTS = new Set(['pass', 'partial', 'fail', 'blocked']);
const ALLOWED_LAYERS = new Set(['A', 'B-W', 'B-Y', 'C']);
const VERDICT_FILE_BY_LAYER = {
  A: 'layer-A-verdict.json',
  'B-W': 'layer-B-W-verdict.json',
  'B-Y': 'layer-B-Y-verdict.json',
  C: 'manual-verdict.json',
};

const HELP = `Usage:
  node scripts/write-video-research-verdict.mjs --layer A|B-W|B-Y|C --run-dir <dir> --verdict <pass|partial|fail|blocked> --reason <text>

Options:
  --layer A|B-W|B-Y|C
                      Research layer. Defaults to C for existing video run verdicts.
  --run-dir <dir>      Research run directory.
  --verdict <value>    pass, partial, fail, or blocked.
  --reason <text>      Manual review reason.
  --reviewer <name>    Reviewer label. Defaults to manual-review.
  --help              Show this help.
`;

const parseArgs = () => {
  const options = {
    layer: 'C',
    runDir: '',
    verdict: '',
    reason: '',
    reviewer: 'manual-review',
    help: false,
  };

  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = args[index + 1];
    if (arg === '--layer') {
      options.layer = next;
      index += 1;
    } else if (arg === '--run-dir') {
      options.runDir = path.resolve(next);
      index += 1;
    } else if (arg === '--verdict') {
      options.verdict = next;
      index += 1;
    } else if (arg === '--reason') {
      options.reason = next;
      index += 1;
    } else if (arg === '--reviewer') {
      options.reviewer = next;
      index += 1;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return options;
};

const readJsonIfExists = (filePath) => {
  if (!fs.existsSync(filePath)) return undefined;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
};

const writeJson = (filePath, data) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
};

const writeFile = (filePath, content) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
};

const toRelative = (filePath) => path.relative(ROOT, filePath);

const sha256FileIfExists = (filePath) =>
  fs.existsSync(filePath)
    ? crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex')
    : undefined;

const findVideoArtifacts = (runDir) => {
  if (!fs.existsSync(runDir)) return [];
  return fs.readdirSync(runDir)
    .filter((name) => /\.(mp4|webm|mov)$/i.test(name))
    .map((name) => {
      const filePath = path.join(runDir, name);
      return {
        path: toRelative(filePath),
        sha256: sha256FileIfExists(filePath),
      };
    });
};

const findContactSheets = (runDir) => {
  if (!fs.existsSync(runDir)) return [];
  const candidates = [
    path.join(runDir, 'contact-sheet.png'),
    path.join(runDir, 'review-contact-sheet.png'),
    path.join(runDir, 'review-frames/contact-sheet.png'),
  ];
  return candidates
    .filter((filePath) => fs.existsSync(filePath))
    .map((filePath) => ({
      path: toRelative(filePath),
      sha256: sha256FileIfExists(filePath),
    }));
};

const renderReviewMarkdown = (input) => {
  const frameLines = input.reviewFrames.length > 0
    ? input.reviewFrames.map((frame) => `- ${frame.requestedTime || frame.index}: \`${frame.path}\``).join('\n')
    : '- No review frames recorded.';
  const artifactLines = input.videoArtifacts.length > 0
    ? input.videoArtifacts.map((artifact) => `- \`${artifact.path}\` (${artifact.sha256})`).join('\n')
    : '- No video artifact recorded.';

  const contactSheetLines = input.contactSheets.length > 0
    ? input.contactSheets.map((artifact) => `- \`${artifact.path}\` (${artifact.sha256})`).join('\n')
    : '- No contact sheet recorded.';

  return `# Video Research Manual Verdict

Run: \`${input.runId}\`

Layer: \`${input.layer}\`

Verdict: \`${input.verdict}\`

Reviewer: \`${input.reviewer}\`

Reviewed at: \`${input.reviewedAt}\`

## Reason

${input.reason}

## Acceptance Target

The video must reach the approved nine-grid storyboard identity stability bar. "Less drift" is not enough.

## Video Artifacts

${artifactLines}

## Review Frames

${frameLines}

## Contact Sheets

${contactSheetLines}

## Request Summary

- model: \`${input.requestManifest?.model || 'unknown'}\`
- mode: \`${input.requestManifest?.mode || 'unknown'}\`
- seconds: \`${input.requestManifest?.seconds || 'unknown'}\`
- size: \`${input.requestManifest?.size || 'unknown'}\`
- promptLength: \`${input.requestManifest?.promptLength || 'unknown'}\`
`;
};

const main = () => {
  const options = parseArgs();
  if (options.help) {
    process.stdout.write(HELP);
    return;
  }

  if (!ALLOWED_LAYERS.has(options.layer)) {
    throw new Error(`--layer must be one of: ${[...ALLOWED_LAYERS].join(', ')}`);
  }
  if (!options.runDir) throw new Error('--run-dir is required');
  if (!ALLOWED_VERDICTS.has(options.verdict)) {
    throw new Error(`--verdict must be one of: ${[...ALLOWED_VERDICTS].join(', ')}`);
  }
  if (!options.reason.trim()) throw new Error('--reason is required');
  if (!fs.existsSync(options.runDir)) throw new Error(`Missing run dir: ${options.runDir}`);

  const requestManifest = readJsonIfExists(path.join(options.runDir, 'request-manifest.json'));
  const artifactManifest = readJsonIfExists(path.join(options.runDir, 'artifact-manifest.json'));
  const reviewFrameManifest = readJsonIfExists(path.join(options.runDir, 'review-frames/review-frame-manifest.json')) ||
    readJsonIfExists(path.join(options.runDir, 'review-frame-manifest.json'));
  const blockedRun = readJsonIfExists(path.join(options.runDir, 'blocked-run.json'));
  const reviewFrames = reviewFrameManifest?.frames || [];
  const videoArtifacts = artifactManifest?.artifact ? [artifactManifest.artifact] : findVideoArtifacts(options.runDir);
  const contactSheets = findContactSheets(options.runDir);

  if (options.layer === 'C' && options.verdict !== 'blocked' && reviewFrames.length === 0) {
    throw new Error('Layer C non-blocked verdict requires extracted review frames and contact sheet.');
  }
  if (options.layer === 'C' && options.verdict !== 'blocked' && contactSheets.length === 0) {
    throw new Error('Layer C non-blocked verdict requires extracted review frames and contact sheet.');
  }

  const reviewedAt = new Date().toISOString();
  const verdictPayload = {
    schemaVersion: 1,
    status: 'manual-reviewed',
    layer: options.layer,
    runId: path.basename(options.runDir),
    verdict: options.verdict,
    reason: options.reason,
    reviewer: options.reviewer,
    reviewedAt,
    acceptanceTarget: 'approved-nine-grid-storyboard-quality',
    requestManifest: requestManifest ? {
      model: requestManifest.model,
      mode: requestManifest.mode,
      seconds: requestManifest.seconds,
      size: requestManifest.size,
      promptLength: requestManifest.promptLength,
      requestFields: requestManifest.requestFields,
    } : undefined,
    blockedRun,
    videoArtifacts,
    reviewFrames,
    contactSheets,
  };

  const verdictPath = path.join(options.runDir, VERDICT_FILE_BY_LAYER[options.layer]);
  writeJson(verdictPath, verdictPayload);
  writeFile(path.join(options.runDir, 'review.md'), renderReviewMarkdown(verdictPayload));
  console.log(`manual_verdict: ${toRelative(verdictPath)}`);
};

main();
