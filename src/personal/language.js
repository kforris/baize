import { combine } from './sources.js'
const verbs = {
  edit: '改代码|修改代码|改文件|编辑文件|edit(?: code| files)?',
  test: '测试|跑测试|运行测试|run tests|test',
  read: '读取资料|读文件|read',
  draft: '写草稿|起草|draft',
  deliver: '交付|交稿|deliver',
  publish: '公开发布|发布|publish',
  contact: '联系客户|发邮件|contact',
  share: '分享资料|对外分享|share',
  externalModel: '外部模型|使用外部模型|use external models',
  delegate: '委派|delegate',
  promise: '对外承诺|承诺|promise',
  spend: '花钱|付费|spend'
}
export function parsePreference(text) {
  if (typeof text !== 'string' || text.length > 3000) throw Error('请简短说明偏好。')
  const rows = []
  let skipped = 0
  for (const part of text
    .split(/[,，。；;.\n]/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean)) {
    let value, body
    const m = part.match(
      /^(允许|可以|可|禁止|不允许|不要|不得|不能|先问我再|allow |never |deny |ask before )(.+)$/
    )
    const ask = part.match(
      /^(.+?)(?:之?前|时|要)?(?:必须|请|需|须|要)?(?:先)?(?:问我|由我确认|征得我的同意|本人确认)$/
    )
    if (ask) {
      value = 'ask'
      body = ask[1]
    } else if (m) {
      value = /^(允许|可以|可|allow )$/.test(m[1])
        ? 'allow'
        : /^(先问|ask)/.test(m[1])
          ? 'ask'
          : 'deny'
      body = m[2].replace(/^自行/, '')
    } else {
      skipped++
      continue
    }
    const keys = body
      .split(/和|与|、| and /)
      .map((t) =>
        Object.keys(verbs).find((k) => new RegExp('^(?:' + verbs[k] + ')$').test(t.trim()))
      )
    if (keys.some((k) => !k)) {
      skipped++
      continue
    }
    for (const k of keys) rows.push({ rules: { [k]: value } })
  }
  if (skipped || !rows.length)
    return { rules: {}, conflicts: [], sources: ['text'], skipped, requiresClarification: true }
  return { ...combine(rows), sources: ['text'], skipped, requiresClarification: false }
}
