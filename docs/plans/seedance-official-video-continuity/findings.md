# Seedance 官方视频连续性发现记录

## 已确认

- 当前项目默认视频模型配置仍偏向 AntSK/Xima `/v1/videos` gateway。
- Seedance 官方视频生成任务 API 与当前 gateway route 的 request schema 不同。
- 首尾帧方式必须按官方 `content[]` 图片项发送，并标记 `role: "first_frame"` / `role: "last_frame"`。
- 九格方式不能自造未经确认的 role；默认应把九格图作为官方图片参考输入，并用 prompt 明确九格阅读顺序和输出不是拼贴。
- 用户提供的 API key 属于 secret，不得写入仓库。

## 待验证

- Seedance 官方 API 是否接受本地 data URL，还是必须先把图片转为公网/TOS URL。
- 官方任务 API 对 `camera_fixed`、`seed`、`return_last_frame` 在当前模型上的实际接受情况。
- 九格图作为单张图片参考时，模型是否理解为时间序列，而不是输出九宫格拼贴。
- 首尾帧 same-frame 是否能保住 Xiaoshou 身份。

## 风险

- 如果官方 API 需要图片公网 URL，runner 需要先解决临时上传或阻塞记录；不能把本地 file path 伪装成 provider 可访问 URL。
- 即使任务创建成功，也可能继续发生身份重设计；必须以抽帧人工 verdict 为准。
- 不能把 `first_frame` / `last_frame` 字段存在当成角色连续性通过。

## 默认建议

- 第一批只跑三条最小实验：
  - Y same-frame first/last。
  - Y panel08-to09 first/last。
  - W target-storyboard reference。
- 每条都生成 review frames 和 contact sheet 后再判断。
