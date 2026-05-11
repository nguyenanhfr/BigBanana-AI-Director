# 小兽视频连续性方案重整 v3:三路径并行 — 九宫格分镜、首尾帧、全能参考对照

状态:方案换路 / 决策版 / 不是已实现
适用范围:基于 BigBanana AI Director 二次开发的视频连续性问题
取代:`video-continuity-keyframe-pivot-plan-v2.md` (v2)
保留 v2:作为"只看到首尾帧路径"那一版判断的归档,作为本文修订的对照依据。

> v3 是 v2 的二次纠偏。v2 确认了首尾帧范式(Y 路径)被官方背书可行,这一点保留。
> 但 v2 把 Seedance 2.0 的"九宫格分镜"和"全能参考"混成同一个入口 C 处理,把九宫格降级为"v1 失败证据 + 对照基线",这是判断偏差。
> 实际上"九宫格分镜驱动"是 Seedance 2.0 真正的差异化能力(W 路径),社区案例已多次验证可行,产品 UI(图3 的"九宫格优先 ON")设计本身就是对标这条路径。
> 本次修订把 W 重新升格为主路径之一,与 Y 并列,X 三档保留作为"v1 失败机制定位"的对照实验。

## 0. TL;DR

- **范式不变**:身份保真问题压到图像端解决,视频端只做"在受约束的端点之间生成中间内容"。这个方向是对的。
- **路径升级**:从 v2 的"Y 主 + X 对照"两路径,扩展为 v3 的"W、Y 主路径并行 + X 三档对照"三路径模型。
- **W 路径(九宫格分镜驱动)**:Seedance 2.0 真正的差异化能力。一张九宫格图 + 时序 prompt("按顺序、每格一镜、丝滑衔接") → 模型输出多镜头连贯视频。社区已多次验证可行,你们产品 UI 已为此设计。
- **Y 路径(首尾帧)**:官方文档背书的"主体一致性"路径。startFrame + endFrame + `role` 字段,适合单镜头身份硬保真。Seedance 1.5 Pro 已稳定支持。
- **X 三档(全能参考对照)**:用于回答 v1 留下的反直觉问题——"为什么参考图越多反而漂移更严重"。X-naive / X-tagged / X-single 三档定位失败机制(假说 H1/H2/H3/H4)。
- **v1 失败的根因更新**:不只是"用错了入口",也包括"九宫格作为 single reference image 输入,没有用时序 prompt 触发分镜驱动语义"。模型把九宫格理解成"一张包含 9 个角色实例的图",而不是"9 个时序镜头"。
- **下一步**:不改产品代码,直接在 Seedance official API 层并行跑 W、Y、X,定位本角色对哪条路径敏感。

行动项:

1. 停止在产品 UI 当前的"九宫格优先(无时序 prompt)"模式上盲调。
2. Phase α 在 Seedance official API 层并行验证 W、Y 两条主路径,X 三档作为机制定位实验。
3. Phase α 通过 → Phase β 多镜头小批量,W/Y 各一组。
4. Phase γ 产品迁移方向取决于哪条路径更稳:W 通过为主则修分镜 prompt 拼装层,Y 通过为主则补 `role` 字段路由。

## 1. v3 相对 v2 的修订点

### 1.1 v2 说对的部分(保留)

- 身份保真应该压到图像端,视频端只在受约束的端点间补内容。这是对的。
- 三层 Layer 拆分(角色资产 → 关键帧 → 插值)是对的。
- Seedance 1.5 Pro 已支持 `role: first_frame/last_frame`,Y 路径不需要换 provider。
- 火山方舟官方文档(1951250)推荐的 Seedream + Seedance 首尾帧组合是 Y 路径的事实依据,这条不变。
- X 三档对照设计(X-naive / X-tagged / X-single)用于失败机制定位,这条也不变。

### 1.2 v2 说错或没说清的部分(本次修订)

| v2 说法 | 实际 | 来源 |
|---|---|---|
| 入口 C = 全能参考 = 九宫格优先,是同一条路径 | "九宫格分镜驱动"和"全能参考"虽然 schema 都是多图,但 prompt 语义和产品定位是两条不同路径 | 社区案例:即梦 / 字节官方教程,腾讯新闻 20260207 / 20260209 |
| 九宫格在 v1 失败 = 九宫格范式失败 | v1 失败的真实原因是"九宫格作为 single reference image 输入,没有用时序 prompt 触发分镜驱动语义";不是九宫格范式失败 | v1 `final-storyboard-whole-start-only-v2` 的 prompt 复盘 |
| Y 是唯一的主路径 | Y 适合单镜头身份硬保真;W 适合多镜头叙事。两条路径解决不同的产品问题,应该并行 | Seedance 2.0 多镜头叙事(Multi-shot Coherence)是其差异化卖点 |
| Seedance 2.0 选 Y 路径就够了 | 选 Y 等于放弃 Seedance 2.0 的差异化能力;Seedance 1.5 Pro 也支持 Y。**只有 W 才用上 2.0 的独占能力** | 同上 |

### 1.3 关键认知补充:Seedance 2.0 的入口至少有四种

火山方舟和社区文档拼起来看,Seedance 2.0 的产品入口至少包含:

```
入口 A: 图生视频 - 首帧            -> 1 张图 + prompt
入口 B: 图生视频 - 首尾帧          -> 2 张图 + role=first_frame/last_frame + prompt
入口 C: 多模态参考(全能参考)        -> 多张图 + 多视频 + 多音频,@图N 显式分配职责
入口 W: 九宫格分镜驱动              -> 1 张九宫格图(语义为时序分镜) + 时序 prompt
                                    "按顺序生成、每格一镜、丝滑衔接"
```

入口 W 在 schema 上和入口 A 类似(技术上就是一张图),但语义完全不同:

- 入口 A 把这张图当成"视频的第一帧",模型从这一帧出发生成视频。
- 入口 W 把这张图当成"9 个时序镜头的拼贴",模型先理解 9 个分镜的时间顺序,再连成一段视频。

触发入口 W 的关键不在 schema,而在 prompt:必须显式说"按顺序生成、每格对应一个镜头、各镜头丝滑衔接"。没有这种 prompt,同一张九宫格图会被当成入口 A 处理,模型输出"以这张九宫格为首帧的一段视频"——这就是 v1 失败的真实机制。

我们图3 产品 UI 的开关重新理解:

```
首帧支持 ON          -> 入口 A 可用
首尾帧支持 OFF       -> 入口 B 当前未启用
九宫格优先 ON        -> 入口 W 设计上启用,但当前 prompt 拼装层
                       没有显式发"按顺序生成"的时序 prompt,
                       实际可能退化为入口 A 或 入口 C 行为
```

这是一个**接入层 prompt 拼装的问题**,不是产品 UI 设计的问题。修复点在 prompt 拼装层补时序触发词。

## 2. 现在的真问题(更新)

### 2.1 v1 失败的真实机制(更精细)

v1 `final-storyboard-whole-start-only-v2` 把已验收九宫格作为单图扔进 input_reference,期望模型理解成"小兽的 9 个瞬间"。结果模型把它解读成:

- 假说 H2(九宫格语义错解):"一张含 9 个分格的图"被当成漫画 / 转面图 / 贴纸表
- 缺时序触发:prompt 里没有"按顺序生成、每格一镜",模型不知道这是时序表
- 结果:角色直接人形化,九宫格语义完全丢失

**关键:v1 失败不能证明"九宫格范式不行",只能证明"九宫格 + 缺时序 prompt"不行**。这是 v3 与 v2 最重要的认知差。

### 2.2 W 路径(九宫格分镜驱动)成立的依据

社区案例(腾讯新闻 20260207、知乎 20260209、CSDN 20260213 等)反复验证以下形态可行:

```
输入:一张 9 宫格分镜图(每格清晰对应一个镜头)
prompt:"根据九宫格分镜图,按顺序生成连续的 [类型] 视频,
        每个分镜使用不同的景别,保证每个镜头出现并丝滑衔接"
输出:Seedance 2.0 输出包含 9 段连贯镜头的视频,角色和场景在镜头间保持一致
```

成功案例覆盖:VLOG、电影 TVC、武侠对战、广告短片等。9 / 16 宫格被报告"足够表达 15 秒一个完整片段"。

W 路径要解决的产品问题是:**多镜头叙事下的连贯性**——这正是 BigBanana 二开产品的核心承诺(Phase 03 九宫格分镜预览本来就是为这个设计的)。

### 2.3 Y 路径(首尾帧)成立的依据

火山方舟官方文档 1951250 原话(节选,v2 已引用,v3 保留):

> 在「首尾帧生视频」的制作流程中,生成符合预期的首尾帧画面是输出高质量视频的关键。借助 Seedream 4.0 强大的图像生成与控制能力,您可以高效构建高质量的首尾帧内容。
>
> 出色的主体一致性:能够确保视频在首帧与尾帧之间,主体的样貌、服饰、妆造等细节高度统一。

Y 路径要解决的产品问题是:**单镜头内主体身份不漂移**——是 W 路径下每一个镜头内部稳定性的兜底。

### 2.4 W 与 Y 的关系:不是替代,是补充

| 维度 | W 路径(九宫格分镜) | Y 路径(首尾帧) |
|---|---|---|
| 适合场景 | 多镜头叙事(产品 Phase 03 默认形态) | 单镜头身份硬保真 |
| 模型 | **必须 Seedance 2.0**(独有能力) | Seedance 1.5 Pro / 2.0 都行 |
| 控制粒度 | 整段(9 个镜头一次性出) | 单镜头(每个镜头分别约束) |
| 首尾帧约束 | 无,模型自动衔接 | 强,逐镜头硬锁 |
| 失败回退 | 失败可以单独重跑某段 | 失败要重画首尾帧 |
| 产品迁移成本 | 修 prompt 拼装层 | 修 `videoService.ts` 加 `role` 字段 |

**理想终态**:产品默认 W 路径(更符合产品形态),W 路径失败的镜头(身份漂移、特定动作不稳)单独切到 Y 路径。这是一种"主路径 + 兜底"的工程组合,不是"二选一"。

### 2.5 真正的诊断(更新)

```
诊断 v3:
  1) v2 说"我们一直在 Seedance 2.0 入口 C 上调,从未启用入口 B"——这个判断不全对。
  2) 更精确的判断:我们一直在 Seedance 2.0 上调,但既没启用入口 B(首尾帧),
     也没真正启用入口 W(九宫格分镜驱动,需要时序 prompt)。
  3) 当前实际跑的是"入口 A 行为 + 一张九宫格当首帧"或"入口 C 全能参考行为"
     的退化形态,把 Seedance 2.0 两个核心能力都没用上。
  4) Plan v2 假设"切到 Y 即可"是其中一条解;v3 增加 W 作为另一条解。
     这两条解都没在该角色上验证过。
```

## 3. 三层硬约束(范式不变,执行细化)

```
Layer A: 角色资产层 (Character Asset)
  -> 一组高质量定妆图,涵盖正面/侧面/45度/姿态变化
  -> 由 Seedream 4.0/4.5 (Nano Banana Pro 备选) 生成,人工验收通过
  -> 验收基线 = 已通过的九宫格分镜
  -> W 和 Y 共享这一层

Layer B: 帧约束层 (Frame Constraint) — 重命名,容纳 W 和 Y 两种产物
  -> W 路径:用图像模型基于 Layer A 资产,生成一张严格意义的"分镜九宫格"
            (9 格清晰对应 9 个镜头,角色身份在 9 格内一致)
  -> Y 路径:用图像模型基于 Layer A 资产,生成每个镜头的 startFrame 和 endFrame 对
  -> 必须人工验收通过才进入 Layer C
  -> 推荐工具: Seedream 4.0(官方组合) / Nano Banana Pro(备选)

Layer C: 视频生成层 (Video Generation)
  -> W 路径:输入 Layer B 九宫格 + 时序驱动 prompt,Seedance 2.0 一次性输出多镜头连贯视频
  -> Y 路径:输入 Layer B 首尾帧对 + role 字段,Seedance 输出单镜头插值视频
  -> 模型: doubao-seedance-2-0-260128 (W 路径必须)
          doubao-seedance-1-5-pro-251215 (Y 路径首选,2.0 可选)
```

任何一层失败,只回退一层,不污染上面已经验收过的资产。

### 3.1 Layer A:角色资产(W、Y 共享)

不变(同 v2):

- `target-pack-v1`(九宫格 + 单 panel)保留为输入。
- 用 Seedream 4.0 基于已验收九宫格,生成一组结构化资产(正面/侧面/3/4/姿态)。
- 落盘成 `character-asset-pack-v1/`,作为 Layer B 的唯一资产源。

### 3.2 Layer B:帧约束层(W、Y 各自的产物)

#### W 路径产物:严格分镜九宫格

- 一张 1280×1280 或 1920×1920 的九宫格图,每格清晰对应一个镜头
- 9 格内角色身份必须一致(由 Layer A 资产驱动)
- 每格构图、景别、动作语义清晰可读
- **不一定能直接用现有 target-storyboard**——它是为人类挑构图设计的,不一定符合 W 路径的"模型可解析时序"要求,可能需要重新生成

验收标准(Layer B-W verdict):
- 9 格人工肉眼看是同一只小兽
- 9 格能讲一个完整的连续故事(时序、景别变化清晰)
- 没有"漫画分镜表"质感的边框/标注/文字(避免 H2 假说复发)

#### Y 路径产物:首尾帧对

(同 v2,未变)

- 每个镜头一对 (startFrame, endFrame)
- 输入:Layer A 资产 + 镜头描述 + 构图引导
- 验收:两帧单独看都像 Layer A 同一只小兽,拼到一起符合"同一镜头开始和结束"语义

### 3.3 Layer C:视频生成层

#### W 路径(细化到 API 级别)

模型:**必须 `doubao-seedance-2-0-260128`**(W 路径是 2.0 独占能力,1.5 Pro 不支持多镜头叙事自动衔接)。

API 调用形态:

```bash
curl -X POST "<seedance-official-task-create-endpoint>" \
  -H "Authorization: Bearer $SEEDANCE_OFFICIAL_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "doubao-seedance-2-0-260128",
    "content": [
      { "type": "text", "text": "根据九宫格分镜图,按顺序生成连续的视频,每格对应一个镜头,镜头间丝滑衔接,保持角色一致。<具体场景描述>" },
      { "type": "image_url", "image_url": { "url": "<storyboard-grid URL>" } }
    ],
    "ratio": "adaptive",
    "duration": 15,
    "resolution": "720p"
  }'
```

关键点:
- prompt 里的"按顺序生成、每格一镜、丝滑衔接"是触发 W 路径语义的关键触发词,缺一个都可能退化。
- 没有 `role` 字段(那是 Y 路径)。
- duration 推荐 15s(让 9 个镜头有足够时间展开,平均每镜头约 1.6s)。
- 可以选 10s,9 个镜头平均约 1.1s,会丢部分画面(社区报告)。

#### Y 路径(细化到 API 级别)

模型:首选 `doubao-seedance-1-5-pro-251215`,GA 后切 2.0。

API 调用形态(同 v2):

```bash
curl -X POST "<seedance-official-task-create-endpoint>" \
  -H "Authorization: Bearer $SEEDANCE_OFFICIAL_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "doubao-seedance-1-5-pro-251215",
    "content": [
      { "type": "text",      "text": "<动作描述,小幅度,锁住身份>" },
      { "type": "image_url", "image_url": { "url": "<startFrame URL>" }, "role": "first_frame" },
      { "type": "image_url", "image_url": { "url": "<endFrame URL>"   }, "role": "last_frame"  }
    ],
    "ratio": "adaptive",
    "duration": 5,
    "resolution": "720p"
  }'
```

关键点(同 v2):
- `role` 字段是 Y 路径标志位,缺了就退化为入口 A。
- duration ≤ 5s,动作小幅度,身份保真优先。

#### 验收

W 和 Y 都沿用现有 `extract-video-review-frames + contact-sheet + manual-verdict` 流程。
W 路径要额外抽取每个"镜头边界"附近的帧,验收镜头之间的衔接是否丝滑。

## 4. 入口对照:这次到底有几条路

| 路径 | 入口 | 输入 | 模型 | 主要承诺 | 当前状态 |
|---|---|---|---|---|---|
| **W 路径(主)** | W 九宫格分镜驱动 | 严格分镜九宫格 + 时序 prompt | **Seedance 2.0** | 多镜头叙事连贯 | 待跑,Phase α 核心 |
| **Y 路径(主)** | B 首尾帧 | startFrame + endFrame | Seedance 1.5 Pro / 2.0 | 单镜头身份硬保真 | 待跑,Phase α 核心 |
| X-naive(对照) | C 全能参考(无 @ 语法) | 多张资产扔数组 | Seedance 2.0 | 复刻 v1 形态作 baseline | 待跑,机制定位 |
| X-tagged(对照) | C 全能参考(带 @ 语法) | 多张资产 + `@图N作为...` | Seedance 2.0 | 验证 H3 假说 | 待跑,机制定位 |
| X-single(对照) | A 仅首帧 | 1 张 startFrame | Seedance 2.0 | 验证 H1 假说 | 待跑,机制定位 |
| Z(备选) | first-last frame | 同 Y 的首尾帧 | Veo 3.1 / Sora 2 | 仅 Y 失败时启用 | 备选 |

**通过情况层级(决定 Phase γ 产品迁移方向)**:

- W 通过 + Y 通过:理想终态,产品默认走 W,身份敏感镜头切 Y 兜底。
- 仅 W 通过:产品做多镜头方案,W 路径不通的镜头无法兜底——可接受,因为多数镜头能跑。
- 仅 Y 通过:产品做单镜头方案,放弃多镜头自动衔接,用户分别生成每个镜头。
- W、Y 都不通过、X 三档定位机制 → 视定位结果决定下一步:回到角色资产层,或换 Z 路径。

## 5. 和现有代码、现有产物的关系

### 5.1 必须确认的事(在 BigBanana 代码里)

- **W 路径**:`services/ai/videoService.ts` 在调用 Seedance official API 时,prompt 拼装是否真的带了"按顺序生成、每格一镜、丝滑衔接"等时序触发词?如果没有,即使产品 UI 显示"九宫格优先 ON",实际跑的也不是 W 路径。
- **Y 路径**:同 v2,请求体是否带 `role: first_frame / last_frame`?当前代码明确写了 endImage 会被忽略,说明接入层没发 `role`。
- Phase α / β 不需要修代码,直接拿 API key 在 Seedance 官方 API 上手跑。

### 5.2 现有产物的处理(更新)

| 产物 | 处理 |
|---|---|
| `target-pack-v1`(九宫格 + 单 panel) | 保留为 Layer A 输入;**注意**:作为 W 路径 Layer B 输入可能不合格,需要重新生成"严格分镜九宫格" |
| `runs-v1` 旧蓝底 | 归档 |
| `runs-v2` 全部 partial/fail | 归档为"九宫格语义错解 + 缺时序 prompt 的失败证据"(不是九宫格范式失败) |
| `runs-v3` 4 个未验收 MP4 | 归档,不再做抽帧验收 |
| `research-video-continuity-matrix.mjs` 等脚本 | 改造支持 W 路径(时序 prompt)、Y 路径(`role` 字段)、X 三档(@ 语法) |

### 5.3 主流程不新增用户可见层级

现有四步主流程已经留好了 W 和 Y 的口子:

- Phase 03 九宫格分镜预览 → 直接对应 W 路径的输入。
- Phase 03 已经有 Start Frame / End Frame 概念 → 对应 Y 路径输入。
- 产品迁移要做的是:
  - W 通过为主 → prompt 拼装层补时序触发词。
  - Y 通过为主 → `videoService.ts` 在请求体补 `role` 字段。
  - W、Y 都通过 → 视镜头类型默认走 W,身份敏感镜头切 Y。
- 用户层面看不出区别,只会觉得"视频更稳了"。

## 6. 执行路径

### Phase α:三路径并行验证(2-3 天,不动产品代码)

目标:回答"在我们这个角色上,W、Y 哪条路径能跑通,以及 X 三档定位 v1 失败机制"。

```
α-A   Layer A: Seedream 生成 6-8 张多角度小兽资产 + 人工验收
        (W、Y 共享)

α-B   Layer B 分两组:
       α-B.W  Seedream 生成 1 张严格分镜九宫格 + 人工验收
       α-B.Y  Seedream 生成 2 个镜头各一对 startFrame/endFrame + 人工验收

α-C   Layer C 三路径并行:
       α-C.W   九宫格 + 时序 prompt + Seedance 2.0,duration=15s
       α-C.Y1  首尾帧对 + role + Seedance 1.5 Pro,duration=5s,镜头 1
       α-C.Y2  首尾帧对 + role + Seedance 1.5 Pro,duration=5s,镜头 2
       α-C.X1  X-naive(无 @ 语法,多图)+ Seedance 2.0,镜头 1
       α-C.X2  X-tagged(带 @ 语法,多图)+ Seedance 2.0,镜头 1
       α-C.X3  X-single(仅 startFrame)+ Seedance 2.0,镜头 1

α-D   抽帧 + contact sheet + 人工 verdict (W 用多镜头 verdict,Y 用单镜头 verdict)

α-E   汇总 research-summary-v3.md:
       - W 是否 pass
       - Y 是否 pass
       - X 三档对照定位 v1 失败机制(H1/H2/H3/H4 哪个主导)
       - 哪条路径优先作为产品迁移目标
```

退出条件:

- W pass + Y pass → 进入 Phase β,W 主 Y 兜底,5 镜头小批量。
- 仅 W pass → 进入 Phase β,纯 W 多镜头小批量。
- 仅 Y pass → 进入 Phase β,纯 Y 单镜头小批量,放弃多镜头自动衔接。
- W、Y 都失败但 X 三档至少有一档 pass → 罕见情况,重新评估假设。
- 全失败 → 角色资产层不可解,转 LoRA / 换基座图像模型。

### Phase β:小批量验证(2-3 天)

目标:回答"通过的路径在多种镜头下都能稳吗"。

挑 5 个有代表性的镜头(静态、轻动作、转向、走动、互动)。

- 如果 Phase α 是 W pass:跑 1 张 5 镜头分镜九宫格(或 9 镜头,看 W 上限)。
- 如果 Phase α 是 Y pass:5 镜头分别跑 5 对首尾帧 + 5 个 Y run。
- 如果 W、Y 都 pass:同时跑两套,产出对比表,作为产品迁移决策依据。

退出条件:
- 多数镜头 pass → 进入产品迁移评审(Phase γ)。
- 半数以上失败 → 范式可行但稳定性不够,需要更多研究。

### Phase γ:产品迁移(过 Implementation Gate 之后)

迁移方向取决于 Phase α / β 哪条路径更稳:

- **W 主 Y 兜底**(理想):
  - prompt 拼装层默认补时序触发词(W 路径)。
  - `videoService.ts` 同时支持 `role` 字段路由(Y 路径)。
  - 产品对身份敏感镜头自动切 Y,默认 W。
- **仅 W**:
  - prompt 拼装层补时序触发词。
  - 不需要动 `role` 字段。
  - 产品功能形态接近当前 UI,只是 prompt 真正发出去了。
- **仅 Y**:
  - `videoService.ts` 补 `role` 字段。
  - 产品多镜头形态退化为"用户分别生成每个镜头"。

## 7. 为什么不是别的方案

### 7.1 为什么不只跑 Y 路径(v2 的方案)

- Y 解决"单镜头身份保真",但解决不了"多镜头叙事连贯"这个产品核心承诺。
- 选 Y 等于放弃 Seedance 2.0 的差异化能力(W 是 2.0 独占,Y 在 1.5 Pro 也支持)。
- 产品 UI 已为 W 路径设计("九宫格优先 ON"),纯 Y 方案需要重做 UI。
- 单镜头 Y 与多镜头 W 不冲突,W 通过的镜头中身份漂移的部分可以单独切 Y 兜底。

### 7.2 为什么不只跑 W 路径

- W 在反先验角色上还没验证过,可能失败。
- W 的镜头边界控制粒度粗(9 个镜头一次性出),失败重跑成本高。
- Y 路径是身份硬保真的兜底,W 失败镜头需要 Y 来救。

### 7.3 为什么不继续在入口 C(全能参考)上调

- v1/v2/v3 在入口 C 上的失败证据已经够多。
- X 三档对照只是为了定位 v1 失败机制(H1/H2/H3/H4),不是为了在 C 上调出 pass。
- 即使 X-tagged 接近 pass,也只是 C 路径的局部优化,不能替代 W 的多镜头叙事承诺。

### 7.4 为什么不直接换 Veo / Sora

(同 v2)Seedance 系列 Seedance 官方同平台原生支持 Y;W 是 Seedance 2.0 独占,Veo / Sora 没有完全等价的能力。

### 7.5 为什么不是 LoRA / 微调

(同 v2)太重,且如果 Layer A 用 Seedream 就能稳就不需要。微调是 Layer A 失败的备选。

## 8. Product Gate

```
Product Gate = closed
reason       = three paths identified, none validated on our character yet
next action  = run Phase α with W + Y + X-multi parallel
```

新 Gate 的通过标准:

1. Phase α 至少一条主路径(W 或 Y)通过。
2. Phase β 至少 4/5 镜头在该路径下 pass。
3. X 三档已跑完,research-summary-v3.md 已对 v1 失败机制(H1-H4)做出明确推断。
4. Pass run 不是单次偶然,Phase β 多镜头一致性已验证。
5. 接入层修复点已明确:
   - W 主 → prompt 拼装层补时序触发词
   - Y 主 → `videoService.ts` 补 `role` 字段
   - 两者都通过 → 两个修复都做,自动选路逻辑明确
6. 主流程不新增用户可见层级。

## 9. 风险与诚实声明

- **本方案仍没有真实生成证据支撑**。本文是基于官方文档 + 社区案例对范式的判断,提议三路径并行验证。三条路径都可能在我们这个角色上失败,Phase α 就是验证。
- **W 路径在反先验角色上的可行性是 v3 最大不确定项**。社区成功案例多数是人类、猫、虚拟偶像等先验密集角色;反先验小兽在 W 路径下表现未知。
- **W 路径的镜头边界控制粒度粗**。如果 W pass 但某些镜头身份漂移,产品需要"W + Y 自动选路"逻辑,工程复杂度比纯 Y 高。
- **Seedance 2.0 API GA 状态需要在 Phase α 实测确认**。如果 W 路径的 2.0 不可调,W 验证被阻塞,只能跑 Y。
- **本次决策是从 v2 的"单路径主"扩展为 v3 的"双路径主 + 对照"**,不是终点。

## 10. 给评审的 5 分钟版

1. v2 判断"切 Y 即可"过于狭窄。Seedance 2.0 还有一条独有能力——九宫格分镜驱动多镜头叙事(W 路径),v2 把它降级为"X-baseline 失败证据",这是判断偏差。
2. v1 在 W 路径下的失败,真实原因是"九宫格作为 single reference image 输入,缺时序 prompt 触发分镜驱动语义",不是九宫格范式失败。
3. W 路径解决"多镜头叙事连贯"(产品核心承诺),Y 路径解决"单镜头身份硬保真"。两条路径解决不同问题,应该并行验证。
4. v3 三路径模型:W、Y 主路径并行,X 三档对照定位 v1 失败机制。
5. Phase α 2-3 天在 Seedance official API 层并行跑三路径,不动产品代码。
6. 通过情况决定 Phase γ 的产品迁移方向:W 主 Y 兜底为最理想,仅 W 或仅 Y 也可。
7. 主流程不变,所有改动在接入层(prompt 拼装 + role 字段路由)。

## 11. 高频追问

**Q1: v2 投入算白做吗?**
不算。v2 的 Y 路径设计、X 三档对照设计、Layer A/B/C 拆分都保留。v3 只是在 v2 基础上把 W 加回来,作为并行主路径。

**Q2: W 和 Y 都验证,成本不会翻倍吗?**
Phase α 成本不翻倍。Layer A(资产生成)是 W、Y 共享。Layer B 多生成一张分镜九宫格(成本 1 张图)。Layer C 总共增加 1 个 W run(15s 视频)。整体 Phase α 多 5-10% 的成本,换"两条路径都摸到底"。Phase β 才决定是否两路并行还是只跑一路。

**Q3: 为什么 v2 没看出来 W 是独立路径?**
我把"九宫格 schema"和"九宫格语义"混在一起想了。两者的 schema 都是多图(或一张拼接图),但语义完全不同——W 是时序分镜,C 是分布参考。直到看了社区案例,才发现"按顺序生成、每格一镜"这个时序 prompt 是 W 的关键触发词,没有它就退化了。

**Q4: W 路径在我们这种反先验角色上能成吗?**
不知道。社区成功案例多数是人类、猫、虚拟偶像等训练分布密集的角色。反先验小兽是不是也行,只能 Phase α 实测。这是 v3 最大不确定项。

**Q5: 产品已经用了"九宫格优先"开关,为什么没真的跑 W?**
推断是接入层 prompt 拼装没补时序触发词。产品 UI 设计是 W 路径,但实际发出的请求可能退化为入口 A(把九宫格当首帧)或入口 C(全能参考)。需要去看 `services/ai/videoService.ts` 实际拼出来的 prompt 才能确认。

**Q6: 如果 W 通过 Y 也通过,产品要怎么自动选路?**
W 默认主路径,身份漂移敏感的镜头切 Y。具体策略可以是:
- 用户标注"这个镜头身份重要"→ 切 Y。
- 自动 heuristic:静态/轻动作镜头走 W,大幅动作镜头走 Y。
- 第一次跑用 W,身份漂移检测不通过时自动重跑 Y。
具体策略是 Phase γ 决策范围,Phase α / β 阶段只验证两条路径各自可行性。

**Q7: Seedance 2.0 W 路径不行,要不要等 Veo / Sora 也支持类似功能?**
不等。如果 Seedance 2.0 W 不行,直接跑 Y 路径,产品多镜头形态退化为"用户逐镜头生成"。Veo / Sora 没有完全等价的"九宫格分镜驱动"能力,产品迁移用 Z 路径只能实现 Y 等价物。

**Q8: 这是不是又一轮"文档很多、结果没有"?**
本文承诺 Phase α 2-3 天出结论,W、Y、X 三路径并行,失败定位明确。如果 Phase α 跑完仍然没有任何路径通过,需要回到角色资产层,记录为模型 limitation,不再写 v4。

## 12. 文件地图

```
docs/plans/video-generation-official-pack-continuity/
├─ video-continuity-keyframe-pivot-plan-v3.md       ← 本文(当前决策入口)
├─ video-continuity-keyframe-pivot-plan-v2.md       ← v2(纯 Y 路径,归档参考)
├─ video-continuity-keyframe-pivot-plan.md          ← v1(诊断有偏差,归档参考)
├─ video-continuity-readable-decision-design.md     ← v0(image-to-video 范式内的最终结论)
├─ seedance2-frame-video-model-explainer.md         ← API 形态科普
└─ artifacts-video-quality-research/
   ├─ target-pack-v1/                  保留,作为 Layer A 输入
   ├─ runs-v1/                         归档
   ├─ runs-v2/                         归档为"九宫格语义错解 + 缺时序 prompt 失败证据"
   └─ runs-v3/                         归档,不再花精力验收
```

新增建议目录(Phase α 落地后):

```
docs/plans/video-generation-official-pack-continuity/
└─ artifacts-three-path-research/
   ├─ phase-alpha/
   │  ├─ character-asset-pack-v1/         Layer A 产出 (Seedream)
   │  ├─ storyboard-grid-v1/              Layer B-W 产出 (严格分镜九宫格)
   │  ├─ keyframe-pairs/                  Layer B-Y 产出 (start/end frames)
   │  └─ runs/
   │     ├─ video-W-storyboard-seedance20-v1/      W 路径主 run
   │     ├─ video-Y-panel01-seedance15-v1/         Y 路径镜头 1
   │     ├─ video-Y-panel05-seedance15-v1/         Y 路径镜头 2
   │     ├─ video-X1-panel01-naive-omni-v1/        X-naive
   │     ├─ video-X2-panel01-tagged-omni-v1/       X-tagged
   │     └─ video-X3-panel01-single-startframe-v1/ X-single
   └─ phase-beta/
      └─ ...
```

## 13. 当前推荐结论

> 启动 Phase α-doc:把本文 v3、对应的 research v3、四份矩阵 JSON(Layer A、Layer B-W、Layer B-Y、Layer C)落地。
> 通过后启动 Phase α-impl:实现 / 改造 6-7 个脚本,dry-run 验证三路径的 prompt 拼装和字段注入。
> 通过后启动 Phase α-run:在 Seedance official API 上并行跑 W、Y 主路径 + X 三档对照。
> Phase α 通过则进入 Phase β 多镜头小批量(W、Y 各自小批量或合并);不通过按定位结论分别处理。
> Product Gate 维持关闭,直到 Phase β 验证完成。

## 14. 调研引用

本文修订的核心事实依据:

- **火山方舟官方文档 - Seedream 4.0 助力 Seedance 生视频最佳实践** (https://www.volcengine.com/docs/82379/1951250)
  - 明确写了 Seedream 生首尾帧 + Seedance 做插值是官方推荐组合(Y 路径依据)。
- **火山方舟 Seedance official Video API schema**(社区 / 第三方包装文档)
  - `role: first_frame / role: last_frame` 是 Seedance 1.5 Pro 已支持字段(Y 路径依据)。
- **Seedance 2.0 多镜头叙事(Multi-shot Coherence)能力**(腾讯新闻 20260207、知乎 20260209、CSDN 20260213 等)
  - 明确写了一张九宫格 + 时序 prompt → Seedance 2.0 自动衔接多镜头视频(W 路径依据)。
  - 成功案例覆盖 VLOG、电影 TVC、武侠对战、广告短片;9/16 宫格被报告"足够表达 15 秒一个完整片段"。
- **Seedance 2.0 全能参考 `@图N` 显式分配职责**(同上)
  - 明确写了多模态参考必须在 prompt 里用 `@图N作为xxx` 显式标注用途,否则模型会乱用(X-tagged 对照依据)。

如果在 Phase α 实操中发现 API schema 或 prompt 触发条件与本文有出入,以 Seedance 官方控制台的实际响应为准并回写本文。
