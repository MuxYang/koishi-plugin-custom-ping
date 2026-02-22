import { Context, Schema, h } from 'koishi'
import { resolve } from 'path'
import { readFileSync, existsSync } from 'fs'

export const name = 'custom-ping'

export interface PingRule {
  keywords: string
  response: string | string[]
}

export interface Config {
  interval: number
  rules: PingRule[]
}

export const Config: Schema<Config> = Schema.object({
  interval: Schema.number()
    .default(0)
    .min(0)
    .description('调用间隔（单位：秒），0 表示无限制。'),
  rules: Schema.array(
    Schema.object({
      keywords: Schema.string()
        .required()
        .description('接收信息（关键词），多个关键词用英文逗号分隔。'),
      response: Schema.union([
        Schema.string(),
        Schema.array(Schema.string()),
      ])
        .required()
        .description(
          '返回信息。支持字符串或字符串数组（将从数组中随机选择一个）。支持变量：{name} 用户昵称、{id} 用户 ID、{image:"path/to/image"} 发送图片。',
        ),
    }),
  )
    .default([])
    .description('关键词与回复的映射列表。'),
})

/**
 * Parse the response template and replace variables / image tags.
 */
function renderResponse(
  template: string,
  userName: string,
  userId: string,
): (string | ReturnType<typeof h>)[] {
  const segments: (string | ReturnType<typeof h>)[] = []
  // Regex to match {name}, {id}, and {image:"..."} or {image:'...'}
  const tokenRegex = /\{name\}|\{id\}|\{image:\s*"([^"]+)"\}|\{image:\s*'([^']+)'\}/gi

  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tokenRegex.exec(template)) !== null) {
    // Push preceding plain text
    if (match.index > lastIndex) {
      segments.push(template.slice(lastIndex, match.index))
    }

    const token = match[0].toLowerCase()

    if (token === '{name}') {
      segments.push(userName)
    } else if (token === '{id}') {
      segments.push(userId)
    } else {
      // image tag
      const imagePath = match[1] ?? match[2]
      if (imagePath) {
        // Try to resolve as absolute or relative path
        const absPath = resolve(imagePath)
        if (existsSync(absPath)) {
          const buf = readFileSync(absPath)
          const base64 = buf.toString('base64')
          const ext = absPath.split('.').pop()?.toLowerCase() ?? 'png'
          const mime =
            ext === 'jpg' || ext === 'jpeg'
              ? 'image/jpeg'
              : ext === 'gif'
                ? 'image/gif'
                : ext === 'webp'
                  ? 'image/webp'
                  : 'image/png'
          segments.push(h.image(`data:${mime};base64,${base64}`))
        } else if (/^https?:\/\//.test(imagePath)) {
          segments.push(h.image(imagePath))
        } else {
          segments.push(`[图片未找到: ${imagePath}]`)
        }
      }
    }

    lastIndex = match.index + match[0].length
  }

  // Push remaining text
  if (lastIndex < template.length) {
    segments.push(template.slice(lastIndex))
  }

  return segments
}

export function apply(ctx: Context, config: Config) {
  // Per-user cooldown tracking: Map<userId, lastTriggerTime>
  const cooldowns = new Map<string, number>()

  // Build a lookup structure: keyword -> response template(s)
  const keywordMap = new Map<string, string | string[]>()

  for (const rule of config.rules) {
    const keywords = rule.keywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean)
    for (const kw of keywords) {
      keywordMap.set(kw, rule.response)
    }
  }

  if (keywordMap.size === 0) return

  ctx.middleware(async (session, next) => {
    const text = session.content?.trim()
    if (!text) return next()

    const userId = session.userId ?? ''
    if (!userId) return next()

    // Check if the text matches any keyword
    let matchedResponse: string | string[] | undefined
    for (const [keyword, response] of keywordMap) {
      if (text === keyword) {
        matchedResponse = response
        break
      }
    }

    if (!matchedResponse) return next()

    // If response is an array, randomly select one
    let selectedResponse: string
    if (Array.isArray(matchedResponse)) {
      selectedResponse = matchedResponse[Math.floor(Math.random() * matchedResponse.length)]
    } else {
      selectedResponse = matchedResponse
    }

    // Check cooldown
    if (config.interval > 0) {
      const now = Date.now()
      const last = cooldowns.get(userId)
      if (last && now - last < config.interval * 1000) {
        return next()
      }
      cooldowns.set(userId, now)
    }

    const userName =
      session.username ?? session.author?.nickname ?? session.author?.name ?? userId

    const segments = renderResponse(selectedResponse, userName, userId)

    // Build response: join text segments and element segments
    return segments
      .map((seg) => (typeof seg === 'string' ? seg : seg))
  })
}
