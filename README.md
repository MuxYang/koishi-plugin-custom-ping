# koishi-plugin-custom-ping

[![npm](https://img.shields.io/npm/v/koishi-plugin-custom-ping?style=flat-square)](https://www.npmjs.com/package/koishi-plugin-custom-ping)

检测关键词并返回用户设置的信息。

## 功能

- 自定义关键词触发自动回复
- 支持多个关键词映射到同一条回复（英文逗号分隔）
- **多个回复选项随机选择**：每个规则的响应可以是字符串或字符串数组，如果是数组将等概率随机选择其中一个
- 支持变量替换：
  - `{name}` — 用户昵称
  - `{id}` — 用户 ID
  - `{image:"path/to/image"}` — 发送图片（支持本地路径和网络 URL）
- 可配置调用间隔（冷却时间），防止刷屏

## 安装

通过 Koishi 插件市场搜索 **custom-ping** 安装，或手动安装：

```bash
npm install koishi-plugin-custom-ping
```

## 配置

| 配置项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `interval` | `number` | `0` | 调用间隔（秒），0 表示无限制 |
| `rules` | `PingRule[]` | `[]` | 关键词与回复的映射列表 |

### PingRule 字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `keywords` | `string` | 接收信息（关键词），多个关键词用英文逗号 `,` 分隔 |
| `response` | `string \| string[]` | 返回信息（可以是单个字符串或字符串数组），支持 `{name}`、`{id}`、`{image:"path"}` 变量 |

### 配置示例

```yaml
plugins:
  custom-ping:
    interval: 5
    rules:
      # 单个回复
      - keywords: "你好,hello,hi"
        response: "你好呀 {name}！欢迎！"
      
      # 多个回复，随机选择其一
      - keywords: "晚安,晚安"
        response:
          - "晚安 {name}，睡眠愉快！"
          - "晚安呀，{name}，明天见！"
          - "好梦，{name}！💤"
      
      # 变量用法
      - keywords: "我是谁"
        response: "你是 {name}，ID 为 {id}"
      
      # 图片用法
      - keywords: "logo"
        response: "这是我们的 logo：{image:\"./assets/logo.png\"}"
```

## 许可证

MIT

