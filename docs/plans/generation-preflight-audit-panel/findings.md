# Audit Productization Findings

## Confirmed Baseline

- 当前可见 Audit 入口主要在：
  - `components/StageDirector/NineGridPreview.tsx`
  - `components/StageDirector/VideoGenerator.tsx`
- 当前 audit service 主要覆盖：
  - `storyboard-image`
  - `video`
- 当前产物 metadata / manifest 已支持部分 audit summary：
  - storyboard nine-grid
  - video interval success/failure
- 当前 `GenerationAuditTarget` 虽包含 `keyframe`，但没有 keyframe builder、UI 入口、metadata 写入闭环。

## Product Findings

- Audit 现在更像工程排查面板，不像创作者审计能力。
- 用户不需要先理解 `identityReference`、`frameRoute`、provider field、sourceAssetId、JSON，才能知道风险。
- Audit 不能成为新的生成 gate；它应解释风险，不额外阻断主流程。
- prompt 审计的关键不是协议层 `system/user`，而是来源和可控性。
- Audit 优化不能顺手优化主流程 prompt 能力；它只能解释现有 prompt / provider payload，不改变 prompt 模板、拼接方式、reference routing、model/provider options 或 fallback。
- 覆盖范围扩大后，UI 不能等比例增加可见审计入口；应采用后台记录 + compact indicator + on-demand drawer。
- Settings 需要提供 `显示生成审计提示` 总开关，关闭主流程非必要提示，但不能关闭 metadata / manifest / artifact review 所需记录。
- 必须能回答：
  - 哪些内容用户能改？
  - 哪些来自项目配置？
  - 哪些是系统固定规则？
  - 哪些是系统根据状态自动追加？
  - provider 最终实际收到什么？

## Coverage Findings

### `剧本与故事`

未覆盖：

- raw script / language / duration / visual style / model config source breakdown。
- `parseScriptStructure()` 的输入摘要、模型、结构化输出 diff。
- `enrichScriptDataVisuals()` / `generateVisualPrompts()` 的 visual prompt 生成 summary。
- `generateShotList()` 的 shot count、source story linkage、quality check state。
- `continueScript*()` / `rewriteScript*()` / `rewriteScriptSegment*()` 的操作记录和改动摘要。
- `inferVisualStyleFromImage()` 的 image digest、model、confidence、style prompt provenance。

### `角色与场景`

未覆盖：

- character / scene / prop image generation audit。
- scene no-people rule、prop object-only rule、character identity lock 的 prompt source breakdown。
- shape reference、turnaround reference、referencePackType 的 sent/candidate/source state。
- character casting upload metadata assessment 和 casting config provenance。
- character turnaround panel generation prompt source。
- character turnaround image generation 或 source-derived path 的 audit summary。
- official pack review provenance。
- library reuse source version and downstream impact。

### `导演工作台`

已覆盖：

- storyboard image audit。
- video audit。

未覆盖或不完整：

- keyframe audit。
- keyframe repair audit。
- nine-grid panel text generation lightweight prompt source。
- action suggestion / prompt optimization / nine-grid translation / rewrite lightweight records。
- Existing Audit UI is still too engineering-oriented.

### `成片与导出`

未覆盖或部分覆盖：

- dubbing parameter summary。
- export/report can render generation audit summaries, but upstream coverage is incomplete。
- manifest needs to show missing audit coverage explicitly.

## Technical Findings

- Existing prepared request boundary is valuable and should be kept.
- Full visual generation audit should continue to be built from prepared payload, not reconstructed in UI.
- Prepared request boundary 的目标是防止 audit 与真实请求分叉，不是借机重写 prompt assembly；如果抽取 builder，必须证明 provider payload 语义保持不变。
- UI visibility preference 应只影响组件渲染，不参与 audit builder、prepared request、metadata 写入或 manifest rendering。
- Pipeline audit for script and asset reuse should probably be lighter than generation audit.
- If `generationAuditService.ts` becomes too large, split script/asset/lightweight summaries into `services/pipelineAuditService.ts`.
- Sanitization remains mandatory:
  - no API keys
  - no headers
  - no full base64 image/audio
  - keep digest, source ids, prompt lengths, model ids, compact summaries

## Implementation Priorities

Recommended order:

1. Product-correct existing `GenerationAuditPanel`.
2. Add prompt source breakdown to existing storyboard/video audit.
3. Add keyframe full audit.
4. Add StageAssets full audit for character/scene/prop/turnaround/official pack.
5. Add StageScript pipeline audit.
6. Add lightweight records and manifest aggregation.

Reasoning:

- Steps 1-2 fix the user-visible confusion quickly.
- Keyframe and StageAssets are upstream of video identity, so they matter before broad manifest work.
- StageScript and lightweight records are important for full traceability but can ship incrementally.
