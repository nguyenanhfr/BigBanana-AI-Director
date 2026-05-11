# AntSK And Xima Core Flow Execution Template

Use this template to record execution results for the core flow test design in `docs/superpowers/specs/2026-04-14-xima-antsk-core-flow-test-design.md`.

## Status Legend

- `Pass`
- `Pass with fallback`
- `Blocked by platform`
- `Configuration issue`
- `Product issue`

## Record Format

- `Case ID`
- `Platform`
- `Layer`
- `Preconditions`
- `Steps`
- `Expected Result`
- `Actual Result`
- `Evidence`
- `Attribution`

## A-L1-01

- `Platform:` `AntSK`
- `Layer:` `L1`
- `Preconditions:` App is running, `/account` is reachable, and the current session is ready for endpoint changes.
- `Steps:` Switch the endpoint to `https://api.antsk.cn`, save the configuration, and reload `/account`.
- `Expected Result:` The UI and shared config reflect the AntSK endpoint switch, and the next read path uses `https://api.antsk.cn`.
- `Actual Result:` Pending execution.
- `Evidence:` Screenshot of the endpoint setting, refreshed `/account` state, and any saved configuration text.
- `Attribution:` Pending execution.

## A-L1-04

- `Platform:` `AntSK`
- `Layer:` `L1`
- `Preconditions:` `ANTSK_API_KEY` is available in the local test environment and the selected endpoint is `https://api.antsk.cn`.
- `Steps:` Send a minimal direct chat probe directly to the AntSK chat endpoint.
- `Expected Result:` The chat call succeeds with a valid text response and no platform-level error.
- `Actual Result:` Pending execution.
- `Evidence:` Request summary, response payload, and any relevant UI or terminal output showing the direct chat call result.
- `Attribution:` Pending execution.

## X-L1-04

- `Platform:` `Xima`
- `Layer:` `L1`
- `Preconditions:` The default Xima endpoint is active and `XIMA_API_KEY` is available for local test use.
- `Steps:` Trigger the image path from the UI and capture the resulting image request outcome.
- `Expected Result:` The UI image path either succeeds or returns a clearly classified platform blocker such as `Blocked by platform`; it must not be left as an unclassified failure.
- `Actual Result:` Pending execution.
- `Evidence:` Error text or success payload, plus the model list or channel context used to classify the outcome.
- `Attribution:` Pending execution.

## X-L3-03

- `Platform:` `Xima`
- `Layer:` `L3`
- `Preconditions:` The text path has already completed, and the current run has a valid Director flow state for video generation.
- `Steps:` Trigger video generation from the Director flow and capture the resulting task or playback state in the Director UI.
- `Expected Result:` Video generation succeeds, or the failure is confirmed with evidence and attributed as `Blocked by platform` when the platform cannot provide the required video capability.
- `Actual Result:` Pending execution.
- `Evidence:` UI state, video task output, error text if any, and logs or task evidence showing the video generation result.
- `Attribution:` Pending execution.

## Self-Review

- Classification vocabulary matches the spec and report model: `Pass`, `Pass with fallback`, `Blocked by platform`, `Configuration issue`, and `Product issue`.
- Required record fields are present and ordered consistently for execution notes.
- The required cases are represented with platform and layer values that match the design doc.
- Xima image and video cases explicitly preserve platform-blocker attribution instead of leaving failures ambiguous.
