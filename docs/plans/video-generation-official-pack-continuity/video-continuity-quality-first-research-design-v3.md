# 视频连续性质量优先调研方案 v3:三路径并行 — W 九宫格 / Y 首尾帧 / X 全能参考对照

> 本文取代 `video-continuity-quality-first-research-design-v2.md` 作为当前 research 方案入口。
> v2 文档归档保留,作为"只看到首尾帧路径"那一版判断的对照依据。
> 决策方向以 `video-continuity-keyframe-pivot-plan-v3.md` 为准。

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 当前阶段:`research redesign documentation`。
- 本文只落地调研方案和脚本设计,不修改产品主流程代码。
- 本轮允许修改 `docs/plans/video-generation-official-pack-continuity/` 下的文档。
- 后续进入脚本实现前,必须重新通过 Implementation Gate,并明确预计修改的脚本、验证命令和是否调用真实 provider。

## 0. 一句话变化

> v1:在 Seedance 2.0 的"全能参考 / 九宫格"入口下,通过堆参考图、调 prompt 来"减少"漂移。
> v2:停止在该入口盲调,转向"首尾帧"入口(Seedream + Seedance,带 `role=first_frame/last_frame`)单条主路径,加 X 三档对照定位 v1 失败机制。
> v3:把 Seedance 2.0 真正的差异化能力——"九宫格分镜驱动多镜头叙事"(W 路径)——升回主路径,与 Y 并列;X 三档保留作机制定位。**三路径并行验证**,不押单。

目标和验收基线不变:**真实生成的视频抽帧必须达到已验收九宫格分镜图的角色稳定度**。

本次方案要回答三个问题:
1. **W 路径(九宫格分镜驱动)** 在我们这个反先验角色上能不能跑通?(产品的核心差异化)
2. **Y 路径(首尾帧)** 在我们这个角色上能不能跑通?(单镜头硬保真兜底)
3. **X 三档对照** 定位 v1 失败机制(假说 H1/H2/H3/H4 哪个主导)。

W 与 Y 通过情况决定 Phase γ 产品迁移方向,X 决定 v1 的失败要不要在产品层并行修。

## 1. 目标

在不改变导演工作台四步主流程的前提下,并行验证以下三组假设:

**W 路径假设(产品差异化能力)**
> Seedream 4.0/4.5 生成的严格分镜九宫格 + Seedance 2.0 在 prompt 里加"按顺序生成、每格一镜、丝滑衔接"等时序触发词,能在我们这只非人类小兽角色上,输出多镜头连贯且角色稳定的视频。

**Y 路径假设(单镜头身份硬保真)**
> Seedream 4.0/4.5 生成的高保真首尾帧 + Seedance 1.5 Pro / 2.0 的首尾帧插值 API(`role=first_frame/last_frame`),能在同一角色上推到九宫格分镜级别的身份稳定度。

**X 三档假设(v1 失败机制定位)**
> v1 在入口 C 下的失败,主要由 H1(参考权重稀释)/ H2(九宫格语义错解)/ H3(缺 @ 语法)/ H4(反先验角色基线)中的某条假说主导。X-naive、X-tagged、X-single 三档对照能定位到主导假说。

四步主流程保持不变:

1. `资产绑定`
2. `动作台词`
3. `网格分镜`
4. `视频生成`

调研层可以大胆迭代图像端 prompt、首尾帧组合、视频时长、运动幅度,但任何候选都不能在真实视频人工 `pass` 前进入产品迁移。

## 2. 当前结论基线

已验证事实(来自 v1 调研):

- 入口 C(全能参考 / 九宫格优先,且**没有时序触发 prompt**)下,所有 v1/v2/v3 candidate 都没有达到验收基线。
- v2 最强 partial 是 `final-panel-sequence-plus-pack-array-v2`,仍存在改脸、改体型、改构图。
- `target-pack-v1` 已落地,森林木桥九宫格作为目标图(但作为 W 路径 Layer B 输入可能不合格,需要重新生成"严格分镜九宫格")。
- `sourceReviewStatus = pending-review` 仍未关闭。
- 入口 B(首尾帧)和入口 W(九宫格分镜驱动 + 时序 prompt)在该角色上都从未实测过。v1 全部样本是入口 C 的退化形态,既不是 Y 路径也不是 W 路径。

新调研事实(来自 v2 / v3 plan):

- **W 路径依据**:Seedance 2.0 的多镜头叙事(Multi-shot Coherence)能力是其差异化卖点。社区案例反复验证"九宫格图 + 时序 prompt"形态可行,覆盖 VLOG、TVC、武侠对战、广告等。
- **Y 路径依据**:火山方舟官方文档(1951250)推荐 Seedream + Seedance 首尾帧组合,卖点是主体一致性。`doubao-seedance-1-5-pro-251215` 在 Seedance official API 上稳定支持 `role=first_frame / role=last_frame`。
- **v1 失败机制更精细**:不只是"用错了入口",而是"九宫格作为 single reference image 输入 + 缺时序触发 prompt",模型把九宫格语义解读成漫画/转面图。

结论:

> v1 在入口 C 下的失败证据已经够多,继续盲调边际收益为零。
> 本轮研究的主要任务是 **同时** 把 W 路径(产品差异化)和 Y 路径(身份兜底)在该角色上跑通,X 三档对照定位 v1 失败机制。
> 三路径并行,不押单路。


## 3. 成功标准(不变)

一个视频 run 只有同时满足以下条件,才允许记为 `pass`:

- 抽帧中小兽保持薄荷绿色圆滚毛绒体型。
- 保留大绿色眼睛、奶油白脸盘、粉色脸颊和脚掌、绿色三角脸纹、白色额花、金色耳环。
- 不出现角、长耳物种化、四足山羊/鹿/猫/狗化、人形化、普通吉祥物化。
- 不因为动作导致身体拉长、脸部结构重绘、材质从毛绒变成硬壳或普通动物毛发。
- 场景、桥、水流、苔石等视觉关系应接近九宫格分镜,不要求逐像素一致,但不能丢失镜头语义。
- 动作可以很轻,甚至接近静态;身份保真优先级高于动作复杂度。
- 视频 artifact、request manifest、input image hashes、output hash、review frames 和人工 verdict 全部落盘。

## 4. 失败标准(不变)

以下任一情况直接 `fail`:

- 角色看起来不是九宫格里的同一个小兽。
- 角色配件或核心脸部特征在关键抽帧中丢失。
- 角色变成其他物种或新设计。
- 只有首帧接近,后续明显漂移。
- 首尾帧本身已经不像同一只小兽(在 Layer B 阶段)。
- provider 请求成功但无法证明真实 payload 字段、`role` 标志位或输入图 hash。
- 没有抽帧或没有人工 verdict,却被写成通过。

## 5. 调研原则

- **质量第一**:真实视频达标优先于保持某个 provider、某个字段或某个 prompt 方案。
- **主流程不变**:所有激进策略都先作为 research-only,不新增用户可见流程层级。
- **范式优先**:本轮主任务是验证入口 B(首尾帧)的范式,不是再扫一遍 prompt 空间。
- **单变量先行**:每一组实验要明确主变量。Layer A、B、C 三层各自独立验收,任何一层失败不污染上一层。
- **官方 schema 为准**:`role=first_frame / role=last_frame` 必须显式存在于请求 manifest;没有 `role` 字段的请求自动归为入口 C / 入口 A,不能算作首尾帧样本。
- **不伪造协议**:未知字段只能进入隔离实验,不能作为 provider 已支持能力写入产品设计。
- **人工验收优先**:自动脚本只负责产物整理和抽帧,最终 verdict 必须由人工对照九宫格判断。

## 6. TIGR + Layer 双坐标

延续 v1 提出的 TIGR(Target / Input / Generation / Review),叠加 v2/v3 plan 的 Layer 维度,形成新的记录坐标。

```
T  Target       目标图和验收基线 (target-pack-v1 + 新生成的 storyboard-grid-v1)
I  Input        Layer A 资产 -> Layer B 帧约束(W 九宫格 / Y 首尾帧对)-> Layer C 视频请求体
G  Generation   image model + video model + path (W/Y/X-naive/X-tagged/X-single) + 参数
R  Review       抽帧、contact sheet、人工 verdict
                  - W: 多镜头 verdict(每个镜头边界各抽 1 帧 + 整体连贯性)
                  - Y: 单镜头 verdict(start/mid/end 抽帧 + 身份保真)
                  - X: 单镜头 verdict(同 Y)
```

每个 Layer 独立有 verdict,组合起来才是一条 run 的最终结论。

## 7. 实验矩阵(W/Y/X 三路径并行)

### 7.1 总览

```
Layer A (Character Asset, W/Y 共享)
  ├─ A.1 Seedream 资产生成 (主路径)
  └─ A.2 Nano Banana Pro 资产生成 (备选,A.1 失败时启用)

Layer B (Frame Constraint)
  ├─ B-W  严格分镜九宫格 (W 路径专用)
  │  ├─ B-W.1 Seedream 严格分镜九宫格 (主)
  │  └─ B-W.2 Nano Banana Pro 严格分镜九宫格 (备选)
  └─ B-Y  首尾帧对 (Y 路径专用)
     ├─ B-Y.1 Seedream 首尾帧对 (主)
     └─ B-Y.2 Nano Banana Pro 首尾帧对 (备选)

Layer C (Video Generation)
  ├─ C-W  Seedance 2.0 九宫格分镜驱动 (W 主路径,2.0 必须)
  ├─ C-Y  Seedance 1.5 Pro / 2.0 首尾帧模式 (Y 主路径)
  ├─ C-X1 Seedance 2.0 全能参考无 @ 语法 (X-naive 对照)
  ├─ C-X2 Seedance 2.0 全能参考带 @ 语法 (X-tagged 对照)
  ├─ C-X3 Seedance 2.0 仅首帧模式 (X-single 对照)
  └─ C-Z  Veo 3.1 / Sora 2 首尾帧 (Z 备选,仅 Y 失败时启用)
```

### 7.2 Phase α:范式可行性(优先级 P0)

目标:用 1 张严格分镜九宫格(W)+ 1-2 个静态/轻动作镜头(Y/X),三路径并行验证。

#### α.A:Layer A 资产生成(W、Y 共享)

| Run ID | 模型 | 输入 | 期望产物 |
| --- | --- | --- | --- |
| `asset-seedream-front-v1` | seedream-4-0 / 4-5 | target-storyboard.png + 角色描述 | 正面定妆 |
| `asset-seedream-side-v1` | seedream-4-0 / 4-5 | 同上 + 视角描述 | 侧面定妆 |
| `asset-seedream-3q-v1` | seedream-4-0 / 4-5 | 同上 + 3/4 描述 | 3/4 定妆 |
| `asset-seedream-pose-walk-v1` | seedream-4-0 / 4-5 | 同上 + 走姿描述 | 走姿 |
| `asset-seedream-pose-peek-v1` | seedream-4-0 / 4-5 | 同上 + 探出描述 | 探出姿 |
| `asset-seedream-pose-rest-v1` | seedream-4-0 / 4-5 | 同上 + 静态描述 | 静态姿 |

通过条件(Layer A verdict):

- 6/6 张资产单独看都像同一只小兽(身份特征一致)。
- 任意两张拼到一起看是同一只(无明显差异)。
- 写入 `character-asset-pack-v1/` 并人工标记 `assetReviewStatus = passed`。

失败动作:

- ≤ 5/6 通过 → 切到 A.2 用 Nano Banana Pro 重跑同一组。
- 两条都 ≤ 5/6 → 范式失败定位到角色资产层,转 LoRA 或换基座图像模型分支。

#### α.B-W:Layer B-W 严格分镜九宫格生成(W 路径专用)

只有 Layer A 通过才进入。

| Run ID | 模型 | 输入 | 期望产物 |
| --- | --- | --- | --- |
| `storyboard-grid-v1` | seedream-4-0 / 4-5 | Layer A 资产 + 9 镜头分镜描述 | 1 张严格分镜九宫格(1280×1280 或更高) |

镜头描述参考(可调,基于 target-storyboard 但语义更"动作连续"):
1. 大全景 / 低位侧后:小兽从苔石后探出
2. 中远景 / 侧后跟拍:小兽小心向前一步
3. 近景 / 石后窥视:身体半遮石后,头部抬高
4. 中景 / 平视侧面:接近桥头,前爪试探
5. 特写 / 正侧低角:前爪触碰木板边缘
6. 近景 / 前侧三分之二:抬头看桥的另一头
7. 中景 / 桥上行进:第一步上桥
8. 远景 / 桥侧:走到桥中央
9. 中近景 / 桥尾回望:走过桥,回头一望

通过条件(Layer B-W verdict):

- 9 格人工肉眼看是 Layer A 同一只小兽(身份完全一致)。
- 9 格能讲一个完整连续故事(时序、景别、动作演进清晰)。
- **没有"漫画分镜表"质感的边框、标注、文字、序号**(避免 H2 复发)。
- 9 格之间在场景、光影、风格上保持一致。
- 写入 `storyboard-grid-v1/` 并人工标记 `storyboardReviewStatus = passed`。

失败动作:

- 9 格里 ≥ 2 格身份漂移 → 重画整张九宫格,调整 Seedream prompt。
- 重画 2 次仍失败 → Seedream 对该角色"多格保持一致"边界能力不足,降级为单格分别生成再拼接(成本高,但能保 W 路径继续)。
- 单格分别生成 + 拼接也失败 → W 路径在该角色上图像端不可解,**不影响 Y 路径继续**。

#### α.B-Y:Layer B-Y 首尾帧对生成(Y 路径专用)

只有 Layer A 通过才进入(可与 α.B-W 并行)。挑 1-2 个静态/轻动作镜头(推荐 panel-01 或 panel-05)。

| Run ID | 模型 | startFrame 描述 | endFrame 描述 |
| --- | --- | --- | --- |
| `kf-panel01-static-v1` | seedream-4-0 | "小兽在石后探出半身" | "小兽探出多一点,无大动作" |
| `kf-panel05-static-v1` | seedream-4-0 | "小兽在桥头静立" | "小兽轻微转头" |

通过条件(Layer B-Y verdict):

- startFrame 和 endFrame 单独看都像 Layer A 资产里的同一只小兽。
- 两帧拼到一起符合同一镜头开始和结束的语义(同构图、同光照、同场景)。
- 配件、颜色、材质完整保留。
- 写入 `keyframe-pairs/<run-id>/` 并人工标记 `keyframeReviewStatus = passed`。

失败动作:

- 单镜头失败 → 重画该镜头首尾帧(成本低),不动 Layer A。
- 两个镜头都失败 → 检查 prompt 模板,如果再次失败定位到图像模型对该角色"两帧保持一致"的边界能力问题。

#### α.C:Layer C 视频生成(W/Y/X 三路径并行,核心)

只有对应 Layer B 通过的路径才进入对应 Layer C。三组 run 可以并行,共享 Layer A 资产。

##### 待验证的失败机制假说(关于 X 路径)

v1 调研在入口 C 下,参考图从 1 张加到多张,漂移程度反而加重。这在直觉上反常识(更多参考 = 更精准)。可能的机制:

- **假说 H1 - 参考权重稀释**:多张图各自略有差异,模型对它们做平均/加权后得到的"小兽 prototype"反而比单张更模糊,模型回退到更强的训练先验。
- **假说 H2 - 九宫格语义错解**:整张九宫格作为 reference,模型把它理解成"漫画分镜 / 贴纸表 / 转面图",而不是"同一只小兽的不同瞬间"。v1 `final-storyboard-whole-start-only-v2` 直接人形化是这个机制的证据。
- **假说 H3 - 没有 `@图N` 显式分配职责**:Seedance 2.0 全能参考的标准用法是 `@图1作为首帧、@图2作为角色形象`。v1 没用这个语法,模型只能猜每张图用途,猜错就引入额外语义噪声。
- **假说 H4 - 反先验角色基线问题**:对训练分布密集的角色(人/猫/狗),多张参考图能微调一个已有 prototype。对薄荷绿圆滚毛绒小兽这种反先验角色,模型先验里几乎没这个形态,多张参考反而让它每次都从不同猜测起点重新开始。

这四个假说不互斥,可能同时起作用。Phase α.C 的 X 三档对照设计目标是把它们尽可能拆开。

##### 三路径对照实验设计

| Run ID | 路径 | 入口 | 模型 | duration | 输入构造 | 主要验证 |
| --- | --- | --- | --- | --- | --- | --- |
| `video-W-storyboard-seedance20-v1` | **W** | 九宫格分镜驱动 | doubao-seedance-2-0-260128 | 15s | storyboard-grid-v1 + 时序触发 prompt | W 路径主验证(产品差异化) |
| `video-Y-panel01-seedance15-v1` | **Y** | first_last_frame | doubao-seedance-1-5-pro-251215 | 5s | startFrame + endFrame, role 标位完整 | Y 路径主验证(单镜头身份保真) |
| `video-Y-panel05-seedance15-v1` | **Y** | first_last_frame | doubao-seedance-1-5-pro-251215 | 5s | 同 Y 路径,第二镜头 sanity check | Y 路径稳定性 |
| `video-X1-panel01-naive-omni-v1` | X-naive | omni_reference | doubao-seedance-2-0-260128 | 5s | 3 张 asset 扔数组,**无** `@图N` | 复刻 v1 形态,baseline |
| `video-X2-panel01-tagged-omni-v1` | X-tagged | omni_reference | doubao-seedance-2-0-260128 | 5s | 同 3 张 asset,**带** `@图1作为首帧、@图2作为角色形象、@图3作为场景` | 验证 H3:显式职责能否救 |
| `video-X3-panel01-single-startframe-v1` | X-single | first_frame | doubao-seedance-2-0-260128 | 5s | 1 张 startFrame,**无**其他参考 | 验证 H1:减少反而更稳? |

固定项:

- ratio = adaptive(W 跟随九宫格,Y 和 X 跟随首帧)
- 资源池统一:同一只小兽,同一组 Layer A 资产
- W 路径 prompt 必须包含时序触发词(见 §8)
- Y/X 路径 prompt 走"身份锁 + 动作降级"模板(见 §8)
- X 三档共享 panel-01 镜头作为对照基准,保证唯一变量是入口形态

注意:

- X-tagged 的 `@图N` 必须在 prompt 文本里**显式写出**,不只是 schema 上挂了多张图。
- W 路径和 X 路径都不能使用 `role` 字段(role 是 Y 路径专用)。
- Y 路径不能使用 `@图N` 语法(那是 X-tagged 专用)。

##### 读出方式:三路径对照矩阵

跑完后填这张表,作为产品迁移决策和 v1 失败机制定位依据:

| 路径 | run | verdict | 备注 |
| --- | --- | --- | --- |
| W | video-W-storyboard-seedance20-v1 | ? | 多镜头连贯 + 角色稳定 |
| Y | video-Y-panel01-seedance15-v1 | ? | 单镜头 1 |
| Y | video-Y-panel05-seedance15-v1 | ? | 单镜头 2 |
| X-naive | video-X1-panel01-naive-omni-v1 | ? | v1 复刻 |
| X-tagged | video-X2-panel01-tagged-omni-v1 | ? | H3 验证 |
| X-single | video-X3-panel01-single-startframe-v1 | ? | H1 验证 |

读法约定:

**关于 W/Y 路径(产品迁移方向)**:

- **W pass + Y pass** → 理想终态,产品默认 W,身份敏感镜头切 Y。Phase γ 两个修复都做。
- **仅 W pass** → 产品做多镜头方案,W 路径不通的镜头无法兜底但可接受。Phase γ 只补时序 prompt 拼装。
- **仅 Y pass** → 产品多镜头形态退化为"用户分别生成每个镜头"。Phase γ 只补 `role` 字段。
- **W、Y 都 fail** → 角色资产层不可解,转 LoRA 或换基座(本研究方案终止)。

**关于 X 三档(v1 失败机制定位)**:

- **X 三档全 fail** → H4 主导,反先验角色就是只能用硬约束;同时 H1+H2+H3 联合作用让全能参考不可救。
- **X-tagged 显著优于 X-naive** → H3 是主因。问题在产品 UI 没用对全能参考语法。**Phase γ 可考虑并行修语法**。
- **X-single 显著优于 X-naive** → H1 成立,"参考图越多越好"是错觉。多图稀释。
- **X-single ≈ X-naive,都 fail** → H1 不主导,H2/H4 是主因。

##### 通过条件(Layer C verdict)

总要求:

- Layer A、B-W、B-Y verdict 全部已落盘(即使 Layer B-W 失败,Y 路径仍可继续)。
- 6 条 run 全部跑完(若 Layer B-W 失败则 W run 自动 blocked,X/Y 5 条仍要跑完)。
- 每条 run 的抽帧 + contact sheet + 人工 verdict + manifest 全部落盘。
- `research-summary-v3.md` 必须包含三节:
  - **W 路径结论**
  - **Y 路径结论**
  - **X 失败机制定位**
- 即使 W 或 Y 已 pass,X 三档仍要写 verdict。X 三档不可省。

Phase α 进入 Phase β 的最低要求:**至少 W、Y 中一条主路径达到 pass**。

##### 失败动作

- W run fail 但 Layer B-W passed → 说明图像端九宫格 OK 但视频模型解读不出时序。检查 prompt 时序触发词是否真的在 manifest 里。如果是,W 路径在该角色上失败,Phase β 仅跑 Y。
- Y 全失败但 Layer B-Y passed → 视频模型对该角色边界能力不足。启动 Phase α.D(Z 路径备选)。
- W、Y 全失败,X 三档也全失败 → 角色资产层不可解,本 research 终止。
- X-tagged 显著优于 X-naive → 即使 Y 也 pass,这条信息也要单独标注。它意味着产品迁移除了"加首尾帧"还可以并行考虑"修全能参考语法",这是 Phase γ 决策的额外维度。

#### α.D:Z 路径备选(只在 α.C 的 W、Y 都失败时启用)

| Run ID | 入口 | 模型 | 备注 |
| --- | --- | --- | --- |
| `video-Z-panel01-veo31-v1` | first-last frame | veo_3_1-fast | 仅 gateway 可用时 |
| `video-Z-panel01-sora2-v1` | first-last frame | sora-2 | 仅 gateway 可用时 |

如果 Z 路径中至少 1 个达到 pass,说明 Seedance 系列对该角色边界能力不足,但 Y 范式正确,产品迁移要考虑跨 provider(W 路径放弃)。
如果 Z 也失败,问题真的在角色资产层,转 LoRA 或换基座。

### 7.3 Phase β:多镜头小批量(优先级 P1,Phase α 通过后启动)

目标:回答"通过的路径在多种镜头下都能稳吗"。

Phase β 不再跑 X 三档,X 三档只在 Phase α 跑一次完成机制定位。Phase β 只跑 W 和 / 或 Y。

#### β.W:W 路径多镜头小批量(若 Phase α 的 W 通过则跑)

| Run ID | 内容 | 时长 |
| --- | --- | --- |
| `beta-W-storyboard-9shots-v1` | 9 镜头版严格分镜九宫格 + 时序 prompt + Seedance 2.0 | 15s |
| `beta-W-storyboard-5shots-v1` | 5 镜头版严格分镜五宫格 + 时序 prompt + Seedance 2.0 | 10s |

通过条件:
- 9 镜头版 ≥ 7 镜头 pass(身份稳定 + 镜头边界丝滑)。
- 5 镜头版 ≥ 4 镜头 pass。
- 至少一个版本符合产品 Phase 03 的最小可用形态。

#### β.Y:Y 路径多镜头小批量(若 Phase α 的 Y 通过则跑)

挑 5 个有代表性的镜头,每个跑 Layer B-Y → C-Y。

| Run ID | 镜头类型 | 期望挑战 |
| --- | --- | --- |
| `beta-Y-shot01-static` | 静态 | 最容易,baseline |
| `beta-Y-shot02-light-motion` | 轻动作(眨眼/呼吸) | 验证微动作下身份稳定 |
| `beta-Y-shot03-turn` | 转向 | 验证非正面视角下身份稳定 |
| `beta-Y-shot04-walk` | 走动 | 验证位移下身份稳定 |
| `beta-Y-shot05-interaction` | 互动(看向桥/试探) | 验证镜头语义保留 |

通过条件:
- 5/5 pass → Y 路径作为产品迁移路径之一。
- 3-4/5 pass → 失败的镜头分类型分析,Phase γ 设计自动选路时排除失败类型。
- ≤ 2/5 pass → Y 路径稳定性不够,需要更多研究。

#### β 总体退出条件

- W、Y 都 pass 多镜头 → 进入 Phase γ 评审(W 主 Y 兜底)。
- 仅 W 多镜头 pass → 进入 Phase γ 评审(纯 W)。
- 仅 Y 多镜头 pass → 进入 Phase γ 评审(纯 Y,放弃多镜头自动衔接)。
- 多数失败 → 范式可行但稳定性不够,需要更多研究。

### 7.4 Phase γ:产品迁移(优先级 P2,Phase β 通过后启动)

不在本 research 方案范围内,只列触发条件和路径分支:

通用前置:
- Phase α 三路径全部跑完且 X 三档机制定位章节已写。
- Phase β 至少一条主路径多镜头通过。
- 用户侧无感,生成后仍走 pending-review。

分支条件:

- **W + Y 同时通过(理想)**:
  - prompt 拼装层补时序触发词(W 路径)。
  - `videoService.ts` 在请求体中正确发 `role: first_frame / role: last_frame`(Y 路径)。
  - 自动选路逻辑:静态 / 轻动作镜头默认 W,身份敏感镜头切 Y;具体策略由 γ 阶段评审决定。
  - UI 上「首尾帧支持」开关从 OFF 变 ON 作为 Y 路径选项;「九宫格优先」开关保持 ON 但确保实际发出时序 prompt。
- **仅 W 通过**:
  - prompt 拼装层补时序触发词。
  - 不动 `role` 字段。
  - 产品功能形态接近当前 UI,只是 prompt 真正发出去了。
- **仅 Y 通过**:
  - `videoService.ts` 补 `role: first_frame / role: last_frame` 字段。
  - UI「首尾帧支持」开关默认 ON。
  - 多镜头形态退化为"用户分别生成每个镜头"。
- **额外维度(若 X-tagged 显著优于 X-naive)**:
  - 即使 W 或 Y 通过,也并行考虑修全能参考 prompt 拼装,在 prompt 文本里补 `@图N作为xxx` 显式分配。
  - 这是一条独立的产品改进路径,不影响 W 或 Y 的迁移。

## 8. Prompt 策略

Layer A、B、C 三层各有自己的 prompt 策略,不共用模板。

### 8.1 Layer A:角色资产 prompt

主路径用 Seedream 4.0/4.5。模板核心:

```
A high-fidelity portrait of a single mint-green round fluffy plush creature.
Identity must match the reference: large green eyes, cream face patch, pink cheeks
and paws, green triangular cheek marks, white daisy hair accessory, gold ear rings.
Pose: <FRONT | SIDE | THREE_QUARTER | WALK | PEEK | REST>.
Plain neutral background. Even soft lighting. No other animals, no text, no UI.
The creature must be the exact same character across all generations in this set.
```

### 8.2 Layer B-W:严格分镜九宫格 prompt(W 路径专用)

主路径用 Seedream 4.0/4.5。模板核心:

```
A clean storyboard sheet with exactly 9 panels arranged in a 3x3 grid.
Each panel shows the SAME mint-green round fluffy plush creature from the character asset pack.
Identity must be IDENTICAL across all 9 panels: large green eyes, cream face patch,
pink cheeks and paws, green triangular cheek marks, white daisy hair accessory,
gold ear rings.

The 9 panels show a continuous narrative:
1. Wide shot, low side-back angle: creature peeking from behind a mossy stone
2. Medium-far shot, side-back tracking: creature steps cautiously forward
3. Close shot, behind the stone: head raised, body partially hidden
4. Medium shot, eye-level side: approaching the bridge entrance, paw probing
5. Close-up, low side angle: front paw touching the wooden plank
6. Close shot, three-quarter front: looking up toward the far end of the bridge
7. Medium shot, on the bridge: first step onto the bridge
8. Long shot, bridge side: walking across the middle of the bridge
9. Medium-close, end of bridge: walking off, looking back

Critical constraints:
- NO frame borders, NO panel labels, NO numbers, NO text, NO captions inside the image.
- All 9 panels share the same scene (forest stream + mossy stones + wooden bridge),
  same lighting tone, same art style.
- This is a storyboard for video generation, NOT a comic strip.
- The creature MUST look like the exact same character in every panel.
```

关键约束:

- **不要边框、不要标号、不要文字**——这些会触发 H2 假说(模型把它当漫画解读)。
- "storyboard for video generation, NOT a comic strip" 是关键反向触发,直接告诉模型这是时序素材。
- 9 格内角色身份必须严格一致(由 Layer A 资产 + Seedream 多图一致性能力共同保证)。
- 9 格构图、景别、动作演进要清晰可读,模型才能在 Layer C 解读出时序。

### 8.3 Layer B-Y:首尾帧对 prompt(Y 路径专用)

每对帧两次独立调用,startFrame 和 endFrame 各一次,主体描述完全相同,只改"瞬间状态":

```
[STARTFRAME PROMPT]
Same mint-green round fluffy plush creature from the character asset pack.
Scene: <forest stream + mossy stones + half-old wood bridge>, video keyframe still.
Composition: <镜头描述,例如: peeking from behind a mossy stone, lower-back angle>.
Moment: <镜头开始的具体瞬间,例如: just emerging, body partially hidden>.
Identity strict: do not redesign. No species change. Preserve all accessories and colors.

[ENDFRAME PROMPT]
Same as startframe except moment changes to <镜头结束的瞬间,例如: a bit more emerged, head turned slightly toward bridge>.
Composition lock identical. Same lighting. Same scene. Only the creature's pose updates.
```

关键约束:

- 必须在 prompt 里加 "video keyframe still",引导模型输出适合作视频帧的图像。
- 必须强调 "Composition lock identical",避免 endFrame 改构图。
- 不要让模型自己设计中间过程,中间过程是 Layer C 的工作。

### 8.4 Layer C-W:时序驱动 prompt(W 路径专用)

W 路径的关键不是身份描述,而是**显式告诉模型九宫格是时序表**。

```
This is a 9-panel storyboard image describing a sequence of 9 video shots
in chronological order, read left-to-right, top-to-bottom.

Generate a continuous video that plays through all 9 shots in order.
Each shot must transition smoothly into the next with seamless camera and motion continuity.

Maintain strict character identity across all shots: the mint-green round fluffy plush
creature with large green eyes, cream face patch, pink cheeks and paws, green triangular
cheek marks, white daisy hair accessory, and gold ear rings must look identical
in every shot.

Scene: forest stream with mossy stones and an old wooden bridge.
Atmosphere: soft cinematic, dusk warm light.
Pacing: smooth, no abrupt cuts; natural shot transitions.

Do not redesign the character. No horns, no long ears, no humanization,
no generic mascot transformation.
```

关键触发词清单(缺任一可能退化为入口 A):

- "9-panel storyboard"
- "sequence of 9 video shots in chronological order"
- "read left-to-right, top-to-bottom"(明确读图顺序)
- "Generate a continuous video that plays through all 9 shots in order"
- "smooth transitions, seamless camera and motion continuity"

社区案例的中文等价 prompt(可备选):

```
根据这张九宫格分镜图,按从左到右、从上到下的顺序,生成一段连续的视频。
每个分镜对应一个镜头,镜头之间丝滑衔接,运镜自然连贯。
保持角色完全一致:薄荷绿圆滚毛绒小兽,大绿眼,奶油白脸盘,粉色脸颊和脚掌,
绿色三角脸纹,白色雏菊额饰,金色耳环。
场景:森林溪流,苔石,古旧木桥。氛围:电影感柔光,黄昏暖调。
不要改变角色形象,不要长出角或长耳,不要拟人化。
```

### 8.5 Layer C-Y / X:身份锁 + 动作降级 prompt(Y 和 X 三档共用)

适用于 Y 路径(首尾帧入口)和 X 三档(全能参考、仅首帧)。

```
The character must remain the exact same mint-green round fluffy plush creature
throughout the video. Preserve large green eyes, cream face patch, pink cheeks
and paws, green triangular cheek marks, white daisy hair accessory, gold ear rings.

Do not redesign the character. No horns, no long ears, no goat, deer, dog, cat,
human, or generic mascot transformation.

Motion is optional and must collapse before identity changes.
Use only tiny safe motion: blink, subtle breathing, tiny eye movement, slight peek.
Keep the camera mostly locked and preserve the keyframe composition.
```

X-tagged 在上述 prompt 基础上,**前置**一段显式 @ 分配:

```
@图1作为角色形象主参考(face and identity),
@图2作为角色形象侧面参考(side profile),
@图3作为首帧构图参考(composition).

[then the identity-lock + motion-collapse prompt above]
```

可选 negative / 约束文本(所有 Layer C run 都可加):

```
Avoid species change, new anatomy, elongated body, different fur color, missing
accessories, hard-shell texture, realistic animal redesign, extra limbs, horns,
long ears, humanized face, split-screen grid, collage, UI, text, watermark.
```

## 9. 脚本设计

### 9.1 复用旧脚本(不改 / 小改)

| 脚本 | 状态 | 备注 |
| --- | --- | --- |
| `scripts/build-video-target-pack.mjs` | 复用 | target-pack-v1 已经构建,不重跑 |
| `scripts/extract-video-review-frames.mjs` | 复用 | 抽帧逻辑通用,Y/X 路径直接用 |
| `scripts/create-video-review-contact-sheet.mjs` | 复用 | 同上 |
| `scripts/write-video-research-verdict.mjs` | 复用 + 扩展 | 需要支持 Layer A / B-W / B-Y / C 各种 verdict 类型 |
| `scripts/research-video-continuity-matrix.mjs` | 大改造 | 增加 W、Y、X 三组路径支持,见 §9.2 |

### 9.2 大改造:`scripts/research-video-continuity-matrix.mjs`

新增能力:

- 识别矩阵 JSON 中的 `path` 字段:`W` / `Y` / `X-naive` / `X-tagged` / `X-single` / `Z`。
- 根据 `path` 自动决定请求体形态(以 Seedance official API 为准):

  - `W`(九宫格分镜驱动):
    - content 数组包含 1 张 image_url(storyboard-grid),**无** `role` 字段。
    - prompt 必须包含时序触发词(脚本侧检查存在性,缺则报错)。
    - duration 默认 15s。
  - `Y`(首尾帧):
    ```json
    [
      { "type": "text", "text": "<...>" },
      { "type": "image_url", "image_url": { "url": "<startFrame>" }, "role": "first_frame" },
      { "type": "image_url", "image_url": { "url": "<endFrame>"   }, "role": "last_frame"  }
    ]
    ```
    - duration 默认 5s。
  - `X-naive`(全能参考无 @ 语法):
    - content 数组包含多张 image_url,**无** `role` 字段。
    - prompt 文本里**没有** `@图N`(脚本侧检查不存在,有则报错)。
  - `X-tagged`(全能参考带 @ 语法):
    - content 数组同 X-naive,但 prompt 文本前置 `@图1作为xxx、@图2作为xxx` 等显式分配。
    - 脚本侧验证 `@图N` 数量与 references 数量一致。
  - `X-single`(仅首帧):
    - content 数组只有 1 张 image_url,带 `role: first_frame` 或不带 role。
    - 不带其他 references。
  - `Z`(Veo / Sora first-last frame):
    - 路由到 gateway,sch 取决于 provider。

- 请求 manifest 必须显式记录:
  - `path`
  - `entry`(脚本根据 path 推断)
  - `rolesSent`(每个 image_url 的 role 标位)
  - `useAtSyntax`(true / false)
  - `atAssignmentsRendered`(实际 prompt 里出现的 @ 文本)
  - `temporalPromptDetected`(W 路径专用,布尔值)
  - `providerEcho.rolesAccepted`(若 provider 回显 role 字段则 true)

建议参数:

```bash
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-tripath.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-three-path-research/phase-alpha/runs/
```

### 9.3 新增脚本:`scripts/research-build-character-asset-pack.mjs`

(W、Y 共享) 职责:

- 读取 Layer A 矩阵 JSON。
- 调用 Seedream / Nano Banana Pro API,生成 6-8 张多角度资产。
- 写入 `character-asset-pack-v1/` 目录,落盘 `asset-manifest.json`(含 source prompt、provider、image hash)。
- 不做人工 verdict,verdict 由 `write-video-research-verdict.mjs` 在另一个 step 写入。

建议参数:

```bash
node scripts/research-build-character-asset-pack.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/character-asset-matrix-v1.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-three-path-research/phase-alpha/character-asset-pack-v1/
```

### 9.4 新增脚本:`scripts/research-build-storyboard-grid.mjs`(W 路径专用)

职责:

- 读取 Layer B-W 矩阵 JSON(描述 9 个分镜的镜头描述)。
- 调用图像模型生成 1 张严格分镜九宫格,引用 Layer A 资产作为身份锁。
- 写入 `storyboard-grid-v1/grid.png`,落盘 `storyboard-manifest.json`(含 prompt、provider、image hash、分镜镜头描述)。
- 不做人工 verdict。

建议参数:

```bash
node scripts/research-build-storyboard-grid.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/storyboard-grid-matrix-v1.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-three-path-research/phase-alpha/storyboard-grid-v1/
```

### 9.5 新增脚本:`scripts/research-build-keyframe-pair.mjs`(Y 路径专用)

职责:

- 读取 Layer B-Y 矩阵 JSON,每个 entry 描述一个镜头的 startFrame 和 endFrame prompt。
- 调用图像模型(Seedream 优先)生成两张图。
- 写入 `keyframe-pairs/<shot-id>/start.png` 和 `end.png`,落盘 `keyframe-manifest.json`(含两张图 hash、prompt、provider 响应)。
- 不做拼接预览,拼接由 contact-sheet 脚本生成。

建议参数:

```bash
node scripts/research-build-keyframe-pair.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/keyframe-pair-matrix-v1.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-three-path-research/phase-alpha/keyframe-pairs/
```

### 9.6 新增脚本:`scripts/create-keyframe-pair-contact-sheet.mjs`(Y 路径专用)

职责:

- 把 startFrame 和 endFrame 并排拼成一张 contact sheet,方便人工判断"是不是同一只小兽 / 同一构图"。
- 输出 `keyframe-pairs/<shot-id>/contact-sheet.png`。

### 9.7 新增脚本:`scripts/extract-multi-shot-boundary-frames.mjs`(W 路径专用)

职责:

- 针对 W 路径输出的多镜头视频,在每个镜头边界附近多抽 1 帧。
- 输入:duration、镜头数(默认 9),抽帧策略 = duration / shotCount × N(每个边界前后 0.1s)。
- 输出:`runs/<run-id>/boundary-frames/<shotIndex>-before.png` 和 `<shotIndex>-after.png`。
- 用于人工判断镜头之间衔接是否丝滑。

建议参数:

```bash
node scripts/extract-multi-shot-boundary-frames.mjs \
  --input runs/video-W-storyboard-seedance20-v1/01-research-video.mp4 \
  --shot-count 9 \
  --output-dir runs/video-W-storyboard-seedance20-v1/boundary-frames/
```

### 9.8 verdict 扩展

`scripts/write-video-research-verdict.mjs` 新增 `--layer` 参数:

```bash
# Layer A:整组资产 verdict
node scripts/write-video-research-verdict.mjs \
  --layer A \
  --run-dir <character-asset-pack-v1> \
  --verdict pass \
  --reason "6/6 资产视为同一只小兽"

# Layer B-W:严格分镜九宫格 verdict
node scripts/write-video-research-verdict.mjs \
  --layer B-W \
  --run-dir <storyboard-grid-v1> \
  --verdict pass \
  --reason "9/9 格身份一致,无边框/标号,时序清晰"

# Layer B-Y:单镜头首尾帧 verdict
node scripts/write-video-research-verdict.mjs \
  --layer B-Y \
  --run-dir <keyframe-pairs/shot-id> \
  --verdict pass \
  --reason "首尾帧身份一致,构图保持"

# Layer C:单视频 run verdict
# W 路径要附加 multiShotConsistency 字段(每个镜头 pass/fail 各一个)
node scripts/write-video-research-verdict.mjs \
  --layer C \
  --run-dir <runs/run-id> \
  --verdict <pass|partial|fail|blocked> \
  --reason "<manual reason>"
```

## 10. Matrix JSON 设计

### 10.1 Layer A 矩阵:`character-asset-matrix-v1.json`

```json
{
  "schemaVersion": 1,
  "layer": "A",
  "acceptanceTarget": "all-poses-same-creature",
  "defaults": {
    "provider": "seedance-official",
    "model": "seedream-4-0",
    "size": "1024x1024",
    "promptPolicy": "asset-identity-lock"
  },
  "sourceReferences": [
    "docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-storyboard.png"
  ],
  "runs": [
    { "id": "asset-seedream-front-v1",     "pose": "FRONT" },
    { "id": "asset-seedream-side-v1",      "pose": "SIDE" },
    { "id": "asset-seedream-3q-v1",        "pose": "THREE_QUARTER" },
    { "id": "asset-seedream-pose-walk-v1", "pose": "WALK" },
    { "id": "asset-seedream-pose-peek-v1", "pose": "PEEK" },
    { "id": "asset-seedream-pose-rest-v1", "pose": "REST" }
  ]
}
```

### 10.2 Layer B-W 矩阵:`storyboard-grid-matrix-v1.json`(W 路径专用)

```json
{
  "schemaVersion": 1,
  "layer": "B-W",
  "acceptanceTarget": "9-panel-storyboard-same-creature-clean-no-borders",
  "defaults": {
    "provider": "seedance-official",
    "model": "seedream-4-0",
    "size": "1920x1920",
    "promptPolicy": "storyboard-grid-strict"
  },
  "characterAssetPack": "docs/plans/video-generation-official-pack-continuity/artifacts-three-path-research/phase-alpha/character-asset-pack-v1/",
  "grids": [
    {
      "id": "storyboard-grid-v1",
      "panelCount": 9,
      "layout": "3x3",
      "panels": [
        { "index": 1, "shot": "wide low side-back, peeking from behind mossy stone" },
        { "index": 2, "shot": "medium-far side-back tracking, stepping forward" },
        { "index": 3, "shot": "close behind stone, head raised body half hidden" },
        { "index": 4, "shot": "medium eye-level side, approaching bridge entrance" },
        { "index": 5, "shot": "close-up low side, paw touching wooden plank" },
        { "index": 6, "shot": "close three-quarter front, looking up at far end" },
        { "index": 7, "shot": "medium on bridge, first step onto bridge" },
        { "index": 8, "shot": "long bridge side, walking middle of bridge" },
        { "index": 9, "shot": "medium-close end of bridge, walking off looking back" }
      ],
      "constraints": {
        "noFrameBorders": true,
        "noPanelLabels": true,
        "noNumbersInside": true,
        "noTextOrCaptions": true,
        "consistentLighting": true,
        "consistentArtStyle": true
      }
    }
  ]
}
```

### 10.3 Layer B-Y 矩阵:`keyframe-pair-matrix-v1.json`(Y 路径专用)

```json
{
  "schemaVersion": 1,
  "layer": "B-Y",
  "acceptanceTarget": "same-creature-same-composition-across-pair",
  "defaults": {
    "provider": "seedance-official",
    "model": "seedream-4-0",
    "size": "1280x720",
    "promptPolicy": "keyframe-pair-lock"
  },
  "characterAssetPack": "docs/plans/video-generation-official-pack-continuity/artifacts-three-path-research/phase-alpha/character-asset-pack-v1/",
  "shots": [
    {
      "id": "kf-panel01-static-v1",
      "panelRef": "target-panel-01.png",
      "startMoment": "creature peeking from behind a mossy stone, body partially hidden, low-back side angle",
      "endMoment":   "creature emerged a bit more, head slightly turned toward the bridge, same composition"
    },
    {
      "id": "kf-panel05-static-v1",
      "panelRef": "target-panel-05.png",
      "startMoment": "creature standing still at the bridge entrance, looking forward",
      "endMoment":   "creature with head slightly turned, no body movement"
    }
  ]
}
```

### 10.4 Layer C 矩阵:`video-quality-research-matrix-v3-tripath.json`

```json
{
  "schemaVersion": 4,
  "layer": "C",
  "acceptanceTarget": "storyboard-quality-xiaoshou-continuity",
  "defaults": {
    "ratio": "adaptive",
    "resolution": "720p"
  },
  "storyboardGrid": "docs/plans/video-generation-official-pack-continuity/artifacts-three-path-research/phase-alpha/storyboard-grid-v1/",
  "keyframePairs": "docs/plans/video-generation-official-pack-continuity/artifacts-three-path-research/phase-alpha/keyframe-pairs/",
  "characterAssetPack": "docs/plans/video-generation-official-pack-continuity/artifacts-three-path-research/phase-alpha/character-asset-pack-v1/",
  "runs": [
    {
      "id": "video-W-storyboard-seedance20-v1",
      "path": "W",
      "entry": "storyboard_grid",
      "model": "doubao-seedance-2-0-260128",
      "gridId": "storyboard-grid-v1",
      "duration": 15,
      "promptPolicy": "temporal-sequence-trigger",
      "temporalTriggerWords": [
        "9-panel storyboard",
        "sequence of 9 video shots in chronological order",
        "read left-to-right, top-to-bottom",
        "smooth transitions",
        "seamless camera and motion continuity"
      ],
      "purpose": "W main path: Seedance 2.0 multi-shot narrative coherence (the differentiator)"
    },
    {
      "id": "video-Y-panel01-seedance15-v1",
      "path": "Y",
      "entry": "first_last_frame",
      "model": "doubao-seedance-1-5-pro-251215",
      "shotId": "kf-panel01-static-v1",
      "duration": 5,
      "promptPolicy": "identity-lock-motion-collapse",
      "purpose": "Y main path: single-shot identity lock"
    },
    {
      "id": "video-Y-panel05-seedance15-v1",
      "path": "Y",
      "entry": "first_last_frame",
      "model": "doubao-seedance-1-5-pro-251215",
      "shotId": "kf-panel05-static-v1",
      "duration": 5,
      "promptPolicy": "identity-lock-motion-collapse",
      "purpose": "Y main path: second shot sanity check"
    },
    {
      "id": "video-X1-panel01-naive-omni-v1",
      "path": "X-naive",
      "entry": "omni_reference",
      "model": "doubao-seedance-2-0-260128",
      "shotId": "kf-panel01-static-v1",
      "duration": 5,
      "references": [
        "characterAssetPack/asset-seedream-front-v1.png",
        "characterAssetPack/asset-seedream-3q-v1.png",
        "characterAssetPack/asset-seedream-side-v1.png"
      ],
      "useAtSyntax": false,
      "promptPolicy": "identity-lock-motion-collapse",
      "purpose": "X-naive: 复刻 v1 形态,多张图扔数组,无 @ 语法。验证 H1+H3 联合作用。"
    },
    {
      "id": "video-X2-panel01-tagged-omni-v1",
      "path": "X-tagged",
      "entry": "omni_reference",
      "model": "doubao-seedance-2-0-260128",
      "shotId": "kf-panel01-static-v1",
      "duration": 5,
      "references": [
        "characterAssetPack/asset-seedream-front-v1.png",
        "characterAssetPack/asset-seedream-3q-v1.png",
        "keyframe-pairs/kf-panel01-static-v1/start.png"
      ],
      "useAtSyntax": true,
      "atAssignments": {
        "图1": "角色形象主参考",
        "图2": "角色形象侧面",
        "图3": "首帧构图"
      },
      "promptPolicy": "identity-lock-motion-collapse",
      "purpose": "X-tagged: 同样多张图,但 prompt 带 @图N 显式分配职责。验证 H3:显式语法能否救全能参考。"
    },
    {
      "id": "video-X3-panel01-single-startframe-v1",
      "path": "X-single",
      "entry": "first_frame",
      "model": "doubao-seedance-2-0-260128",
      "shotId": "kf-panel01-static-v1",
      "duration": 5,
      "references": [
        "keyframe-pairs/kf-panel01-static-v1/start.png"
      ],
      "useAtSyntax": false,
      "promptPolicy": "identity-lock-motion-collapse",
      "purpose": "X-single: 仅 1 张 startFrame。验证 H1:减少参考图反而更稳?"
    }
  ]
}
```

注意:

- `entry: first_last_frame` 是脚本侧识别"必须发 `role` 字段"的标志位。
- `entry: omni_reference` + `useAtSyntax: true` 时,脚本侧必须在 prompt 文本里注入 `@图1作为<assignment>` 等显式分配,而不只是把图挂在 references 数组里。
- `entry: omni_reference` + `useAtSyntax: false` 时,脚本侧只把 references 挂上去,prompt 里不加 `@图N`,严格复刻 v1 形态。
- 同一镜头(panel-01)的 4 条 X/Y run 用同一组 Layer A/B 资产,确保唯一变量是入口形态。

请求 manifest 必须额外记录:

```json
{
  "path": "X-tagged",
  "useAtSyntax": true,
  "atAssignmentsRendered": "@图1作为角色形象主参考,@图2作为角色形象侧面,@图3作为首帧构图",
  "rolesSent": { "first_frame": false, "last_frame": false }
}
```

便于后续比对实际 prompt 里 `@图N` 是否真的出现了。

## 11. 产物目录

新增产物全部放在新目录,与旧的 `artifacts-video-quality-research/` 并列保留,旧目录作为入口 C 失败证据归档。

```
docs/plans/video-generation-official-pack-continuity/
├─ artifacts-video-quality-research/         (v1 旧,归档)
│  ├─ target-pack-v1/                        保留,Phase α 仍引用
│  ├─ runs-v1/ runs-v2/ runs-v3/             归档为入口 C 失败证据
│  └─ research-summary.md                    (v1 总结)
└─ artifacts-keyframe-pivot/                 (v2 新,主产物)
   ├─ phase-alpha/
   │  ├─ character-asset-pack-v1/
   │  │  ├─ asset-seedream-front-v1.png
   │  │  ├─ ... (6-8 张)
   │  │  ├─ asset-manifest.json
   │  │  └─ layer-A-verdict.json
   │  ├─ keyframe-pairs/
   │  │  ├─ kf-panel01-static-v1/
   │  │  │  ├─ start.png
   │  │  │  ├─ end.png
   │  │  │  ├─ contact-sheet.png
   │  │  │  ├─ keyframe-manifest.json
   │  │  │  └─ layer-B-verdict.json
   │  │  └─ kf-panel05-static-v1/...
   │  └─ runs/
   │     ├─ video-Y-panel01-seedance15-v1/
   │     │  ├─ request-manifest.json
   │     │  ├─ create-response.json
   │     │  ├─ status-snapshots.json
   │     │  ├─ artifact-manifest.json
   │     │  ├─ 01-research-video.mp4
   │     │  ├─ review-frames/
   │     │  ├─ contact-sheet.png
   │     │  ├─ manual-verdict.json
   │     │  └─ review.md
   │     ├─ video-X-panel01-omni-v1/...
   │     └─ video-Y-panel05-seedance15-v1/...
   ├─ phase-beta/
   │  └─ ... (同结构,5 个镜头)
   └─ research-summary-v2.md
```

`request-manifest.json` 在 v2 必须包含的新字段:

```json
{
  "entry": "first_last_frame",
  "rolesSent": {
    "first_frame": true,
    "last_frame": true
  },
  "providerEcho": {
    "rolesAccepted": true | false,
    "modelResolved": "<actual model id>"
  }
}
```

如果 `rolesSent` 任何一项为 `true` 但 `providerEcho.rolesAccepted` 为 `false`,该 run 自动 `blocked`,不计入 Y 路径结果。

## 12. 推进顺序

### Phase α-doc:文档与矩阵定义

- [ ] 新增本文。
- [ ] 新增 `character-asset-matrix-v1.json`。
- [ ] 新增 `keyframe-pair-matrix-v1.json`。
- [ ] 新增 `video-quality-research-matrix-v3-keyframe.json`。
- [ ] 在 `task_plan.md` 和 `progress.md` 登记 v2 调研启动。

验证:

```bash
npm run check:utf8
git diff --check
```

### Phase α-impl:脚本实现

进入前必须再次通过 Implementation Gate。

预计修改 / 新增:

- Modify: `scripts/research-video-continuity-matrix.mjs`(支持 `entry` 字段和 `role` 注入)
- Modify: `scripts/write-video-research-verdict.mjs`(支持 `--layer` 参数)
- Create: `scripts/research-build-character-asset-pack.mjs`
- Create: `scripts/research-build-keyframe-pair.mjs`
- Create: `scripts/create-keyframe-pair-contact-sheet.mjs`
- Reuse: `scripts/extract-video-review-frames.mjs`
- Reuse: `scripts/create-video-review-contact-sheet.mjs`

验证:

```bash
node scripts/research-build-character-asset-pack.mjs --matrix <matrix> --dry-run
node scripts/research-build-keyframe-pair.mjs --matrix <matrix> --dry-run
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-keyframe.json \
  --dry-run
node scripts/write-video-research-verdict.mjs --help
npm run check:utf8
git diff --check
```

dry-run 必须验证:

- `entry: first_last_frame` 的 run 在 dry-run 输出里能看到 `role: first_frame / last_frame` 字段。
- `entry: omni_reference` + `useAtSyntax: false` 的 run 没有 `role` 字段,prompt 文本里也**没有** `@图N`。
- `entry: omni_reference` + `useAtSyntax: true` 的 run 没有 `role` 字段,但 prompt 文本里**有** `@图1作为...` 等显式分配,且分配数量与 `references` 数量一致。
- `entry: first_frame` 的 run 只有一张图,带 `role: first_frame`,无 `last_frame`。
- `keyframePairs` 引用的 shot 不存在时,dry-run 报 missing 而不是继续执行。

### Phase α-run:真实 provider 调研

进入前必须明确:

- 使用 Seedance 官方 API key,不走 AntSK gateway。
- 是否允许消耗真实额度。预估 Phase α:
  - Layer A:6-8 次图像生成
  - Layer B:4 次图像生成(2 镜头 × 2 帧)
  - Layer C:5 条 run × 1 镜头 + 1 条 Y sanity = 6 次视频生成
- 失败 / blocked 时是否继续后续 run。

执行顺序:

```bash
# Step 1: Layer A
node scripts/research-build-character-asset-pack.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/character-asset-matrix-v1.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/character-asset-pack-v1/

# Step 2: 人工 verdict Layer A
node scripts/write-video-research-verdict.mjs \
  --layer A \
  --run-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/character-asset-pack-v1/ \
  --verdict <pass|fail> --reason "<...>"

# Step 3: Layer B(只在 Layer A pass 后)
node scripts/research-build-keyframe-pair.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/keyframe-pair-matrix-v1.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/keyframe-pairs/

# Step 4: 拼图 + 人工 verdict Layer B(每个 shot)
node scripts/create-keyframe-pair-contact-sheet.mjs --run-dir <shot-id-dir>
node scripts/write-video-research-verdict.mjs --layer B --run-dir <shot-id-dir> --verdict <...> --reason "<...>"

# Step 5: Layer C(只在 Layer B pass 后)
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-keyframe.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/runs/

# Step 6: 抽帧 + contact sheet + 人工 verdict Layer C(每个 run)
node scripts/extract-video-review-frames.mjs --input <run-mp4> --output-dir <run-frames>
node scripts/create-video-review-contact-sheet.mjs --run-dir <run-dir>
node scripts/write-video-research-verdict.mjs --layer C --run-dir <run-dir> --verdict <...> --reason "<...>"
```

验证(每个 Layer):

- 每个 run 有 artifact 或 blocked reason。
- 每个 video run 有 review frames。
- 每个 run 有人工 verdict。
- `research-summary-v2.md` 必须至少包含两节:
  - **Y 路径结论**:Y 是否 pass,是否优于 X 三档,失败定位在哪一层。
  - **X 失败机制定位**:对照 X-naive / X-tagged / X-single 三档结果,推断 H1/H2/H3/H4 哪个假说主导。即使 Y 已 pass 也必须写,这是判断"产品迁移除了切首尾帧之外是否还有并行优化空间"的依据。

### Phase β-run:多镜头小批量

只在 Phase α-run 通过后启动。脚本和流程不变,矩阵换成 5 个镜头版本。

注意:Phase β **不再跑 X 三档对照**,X 三档只在 Phase α 跑一次完成机制定位即可。Phase β 只跑 Y 路径,关注多镜头一致性。

## 13. Product Gate

只有满足以下条件,才允许从 research 进入产品实现:

1. Phase α 全部通过(范式可行性已验证)。
2. Phase β 至少 4/5 镜头 pass。
3. 至少一个真实视频 Y 路径 run 人工 verdict 为 `pass`,且明显优于同镜头 X 三档中的最优档(不只是 X-naive,而是 X-naive / X-tagged / X-single 三者中表现最好的那一档)。
4. manifest 能证明 `role=first_frame / role=last_frame` 字段被 provider 接受(`providerEcho.rolesAccepted = true`)。
5. pass run 不是单纯 prompt-only 或单次偶然;Phase β 多镜头一致性已验证。
6. **`research-summary-v2.md` 已完成"X 失败机制定位"章节**,对 H1/H2/H3/H4 假说有明确推断。
7. 明确产品迁移最小边界(只动 `videoService.ts` 的 `role` 字段路由,不新增用户可见层级)。

特别注意第 3 条和第 6 条:

- 如果 X-tagged 已经接近 pass(显著优于 X-naive),说明 v1 的失败一半是没用对全能参考语法,产品迁移决策应该并行考虑"修全能参考语法"路径,不只是切首尾帧。
- 如果 X 三档都远不及 Y,说明范式优势是结构性的,首尾帧切换是产品迁移的唯一选择。
- 这两种情况下产品决策不同,所以机制定位章节是 Gate 必备项,不是可选项。

如果 Phase α 没过:

- α.A 失败 → 角色资产层不可生成,转 LoRA 或换基座图像模型分支。本 research 方案终止。
- α.B 失败 → 图像模型对该角色边界能力不足,同上分支。
- α.C 的 Y 失败但 X 三档中至少一档接近 pass → 罕见情况,说明该角色对全能参考的某种语法反而更友好,需要重新评估 plan 假设;产品迁移方向反转。
- α.C 的 Y 失败且 X 三档全失败 → 范式问题成因复杂,需要更小粒度对照(单变量分离 prompt / 模型 / 参考图),或考虑 Z 路径(Veo / Sora)。

## 14. 与旧方案的差异(供评审)

| 维度 | v1 旧方案 | v2 新方案 |
| --- | --- | --- |
| 主入口 | C 全能参考(input_reference 数组,无 @ 语法) | B 首尾帧(role=first_frame/last_frame) |
| 主模型 | doubao-seedance-2-0-260128 | doubao-seedance-1-5-pro-251215(2.0 GA 后切换) |
| Layer 划分 | 单层 video run | 三层独立 verdict(A 资产 / B 首尾帧 / C 视频) |
| 对照基线 | 无 | X 三档:X-naive(复刻 v1) / X-tagged(用对 @ 语法) / X-single(单图) |
| 失败机制理解 | 不知道为什么参考图越多越漂 | H1-H4 假说显式列出,Phase α 给出定位 |
| 失败定位 | 难定位(只在视频层观察) | 可定位(失败发生在哪一层就在哪一层修) |
| 调试成本 | 高(每次视频生成都消耗额度) | 低(大部分失败在图像层就拦住,不进入视频层) |
| 产品迁移点 | 无明确切换路径 | 默认仅 `videoService.ts` 补 `role` 字段;若 X-tagged 接近 pass,并行修全能参考语法 |
| 主流程影响 | 无 | 无(仍维持) |

## 15. 高频追问

**Q1: v1 的 runs-v3 还要不要做抽帧验收?**
不做。v1 全部样本是入口 C 下的样本,即使其中有 partial,也不会改变 v2 方向。归档存证即可。

**Q2: Layer A 和 Layer B 都用 Seedream,有什么区别?**
Layer A 出的是"角色定妆"——和镜头无关的多角度定身资产,目的是建立角色身份基线。Layer B 出的是"镜头首尾帧"——绑定具体镜头构图、光照、场景,目的是给视频模型两个对的端点。两者 prompt 模板不同,产物用途不同。

**Q3: 为什么不直接用 target-pack-v1 里的 panel 当 startFrame?**
panel 在 v1/v2 验证里已经证明会引发"panel 当作整张图理解"的语义偏移(例如把九宫格当成分镜表)。用 Seedream 重新生成一张专门为 startFrame 用途设计的图,语义更干净。如果实测发现直接用 panel 也行,可以省掉 Layer B,但要在 verdict 里明确记录。

**Q4: 为什么参考图越多反而漂移越严重?这不反直觉吗?**
是反直觉,这正是 v2 要回答的核心机制问题。可能的机制有四条假说:
- **H1 参考权重稀释**:多张图各自略有差异,平均后的"小兽 prototype"反而比单张更模糊,模型回退到训练先验。
- **H2 九宫格语义错解**:整张九宫格被模型理解成"漫画分镜 / 转面图",而不是"同一只小兽的多个瞬间"。
- **H3 没有 `@图N` 显式分配职责**:Seedance 2.0 全能参考的标准用法是 `@图1作为首帧、@图2作为角色形象`,v1 没用这个语法,模型只能猜每张图用途。
- **H4 反先验角色基线问题**:对训练分布密集的角色(人/猫/狗),多张参考能微调一个已有 prototype;对反先验小兽,模型先验里几乎没这形态,多图反而让它每次从不同猜测起点重新开始。
Phase α.C 的 X-naive / X-tagged / X-single 三档对照就是为了把这些假说尽可能拆开。详见 §7.2。

**Q5: X 三档对照必须跑吗?消耗额度。**
必须跑。理由:
- 没有 X 三档,Phase α 即使 Y pass 也无法回答"以前为什么不行"——只是恰好找到了一条能跑的路,不是理解清楚问题。
- X-tagged 这一档尤其重要:如果它显著优于 X-naive,说明 v1 的失败一半是没用对全能参考语法,**产品迁移除了切首尾帧之外还有"修语法"这条更轻量的并行路径**。这个判断只有跑了 X-tagged 才能做。
- Phase α 只在一个镜头上跑 X 三档(总共 3 次额外视频生成),Phase β 不再跑 X 三档,成本可控。

**Q6: Layer A 和 Layer B 都用 Seedream,有什么区别?**
Layer A 出的是"角色定妆"——和镜头无关的多角度定身资产,目的是建立角色身份基线。Layer B 出的是"镜头首尾帧"——绑定具体镜头构图、光照、场景,目的是给视频模型两个对的端点。两者 prompt 模板不同,产物用途不同。

**Q7: 为什么不直接用 target-pack-v1 里的 panel 当 startFrame?**
panel 在 v1/v2 验证里已经证明会引发"panel 当作整张图理解"的语义偏移(对应假说 H2)。用 Seedream 重新生成一张专门为 startFrame 用途设计的图,语义更干净。如果实测发现直接用 panel 也行,可以省掉 Layer B,但要在 verdict 里明确记录。

**Q8: Seedance 2.0 GA 后要不要重跑?**
要。Phase α / β 通过后,在 Phase γ 产品迁移前,用 Seedance 2.0 替 1.5 Pro 跑同样的 Y 路径 sanity check。如果 2.0 也通过,产品迁移用 2.0;如果 2.0 反而更差,产品迁移先用 1.5 Pro,等 2.0 稳定再切。

**Q9: 如果 Seedance official API 上 1.5 Pro 也下线了怎么办?**
切到 Z 路径(Veo / Sora 的 first-last frame)。范式不变,只换 provider。但要注意 Z 路径的可用性、配额、内容审核策略可能和 Seedance 官方当前通道不同。

## 16. 文件地图

主阅读文档(决策方向):

```
docs/plans/video-generation-official-pack-continuity/video-continuity-keyframe-pivot-plan-v2.md
```

主阅读文档(research 方案):

```
docs/plans/video-generation-official-pack-continuity/video-continuity-quality-first-research-design-v2.md   ← 本文
```

历史文档(归档):

```
docs/plans/video-generation-official-pack-continuity/video-continuity-keyframe-pivot-plan.md          (v1 plan)
docs/plans/video-generation-official-pack-continuity/video-continuity-readable-decision-design.md    (v0 决策)
docs/plans/video-generation-official-pack-continuity/video-continuity-quality-first-research-design.md (v1 research)
docs/plans/video-generation-official-pack-continuity/seedance2-frame-video-model-explainer.md         (API 形态科普)
```

矩阵文件(待新增):

```
docs/plans/video-generation-official-pack-continuity/character-asset-matrix-v1.json
docs/plans/video-generation-official-pack-continuity/keyframe-pair-matrix-v1.json
docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-keyframe.json
```

产物目录(待生成):

```
docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/
docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-beta/
```

## 17. 当前推荐结论

> 启动 Phase α-doc:把本文、三份矩阵 JSON 落地。
> 通过后启动 Phase α-impl:实现 / 改造 5 个脚本,dry-run 验证 `role` 字段路由正确。
> 通过后启动 Phase α-run:在 Seedance official API 上跑 Layer A → B → C(含 Y / X 对照)。
> Phase α 通过则进入 Phase β 多镜头;不通过按定位结论分别处理。
> Product Gate 维持关闭,直到 Phase β 验证完成。
