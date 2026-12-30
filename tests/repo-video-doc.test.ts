// spec: UNDERSTORY-VIDEO-R001.1
// spec: UNDERSTORY-VIDEO-R001.2

// The onboarding video source states what the repository documents.
// Static contract test: it reads the committed JSON sources and the documents
// they echo, never the network. The digest check follows the scene content
// digest convention of PIPE-PAGES-R071: the SHA-256 of the canonical JSON
// of the two scene sources, keys sorted at every level, hashed in name order.

import { createHash } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(__dirname, '..')
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const MAX_SENTENCES = 40
const MAX_WORDS = 32
const SPEED_RANGE: [number, number] = [80, 260]
const PRIVATE_IPV4 = /\b(?:10(?:\.{1,3}){3}|192\.168(?:\.{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.{1,3}){2})\b/
const MACHINE_HOME = /\/(?:home|Users)\/[^/\s]+/i
const ENVIRONMENT_DNS = /\b(?:[A-Za-z0-9-]+\.)+(?:arpa|local)\b/i

const script = () => JSON.parse(read('docs/video/script.json'))
const scene = () => JSON.parse(read('docs/video/scene.json'))

// The canonical JSON of a value: object keys sorted at every level, arrays
// kept in order, no whitespace -- the same bytes the Python side hashes.
const canon = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canon)
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return Object.fromEntries(Object.keys(record).sort().map((k): [string, unknown] => [k, canon(record[k])]))
  }
  return value
}

const canonicalDigest = (): string => {
  const digest = createHash('sha256')
  for (const name of ['script.json', 'scene.json']) {
    const data = JSON.parse(read('docs/video/' + name))
    digest.update(JSON.stringify(canon(data)))
  }
  return digest.digest('hex')
}

describe('the onboarding video source', () => {
  test('the_video_source_shape_is_valid', () => {
    const data = script()
    expect(typeof data.voice).toBe('string')
    expect(data.voice.length).toBeGreaterThan(0)
    expect(data.speed).toBeGreaterThanOrEqual(SPEED_RANGE[0])
    expect(data.speed).toBeLessThanOrEqual(SPEED_RANGE[1])
    expect(data.sentences.length).toBeGreaterThanOrEqual(1)
    expect(data.sentences.length).toBeLessThanOrEqual(MAX_SENTENCES)
    for (const sentence of data.sentences) {
      expect(typeof sentence.text).toBe('string')
      expect(sentence.text.trim().length).toBeGreaterThan(0)
      expect(typeof sentence.source).toBe('string')
      // The beat is optional; when a beat is present it is a string.
      expect(sentence.beat === undefined || typeof sentence.beat === 'string').toBe(true)
    }
    const sc = scene()
    expect(typeof sc.title).toBe('string')
    // The palette holds exactly the five slots the row names.
    expect(Object.keys(sc.palette).length).toBe(5)
    for (const slot of ['bg1', 'bg2', 'accent', 'subject', 'text']) {
      expect(sc.palette[slot]).toMatch(/^#[0-9a-fA-F]{6}$/)
    }
  })

  test('the_video_source_stays_inside_the_sentence_ceiling', () => {
    for (const sentence of script().sentences) {
      expect(sentence.text.split(/\s+/).length).toBeLessThanOrEqual(MAX_WORDS)
    }
  })

  test('the_video_source_names_its_grounding', () => {
    for (const sentence of script().sentences) {
      expect(existsSync(join(ROOT, sentence.source))).toBe(true)
    }
  })

  test('the_video_source_holds_no_private_content', () => {
    for (const path of ['docs/video/script.json', 'docs/video/scene.json', 'docs/video/digest.json']) {
      const text = read(path)
      expect(PRIVATE_IPV4.test(text)).toBe(false)
      expect(MACHINE_HOME.test(text)).toBe(false)
      expect(ENVIRONMENT_DNS.test(text)).toBe(false)
    }
  })

  test('the_scene_content_digest_matches_the_sources', () => {
    const record = JSON.parse(read('docs/video/digest.json'))
    expect(record.digest).toBe(canonicalDigest())
  })

  test('the_readme_video_block_never_links_an_unpublished_video', () => {
    const text = read('README.md')
    expect(text).toContain('<!-- video:start -->')
    expect(text).toContain('<!-- video:end -->')
    const block = text.split('<!-- video:start -->')[1].split('<!-- video:end -->')[0]
    const record = JSON.parse(read('docs/video/digest.json'))
    if (block.trim()) {
      expect(block).toContain(`releases/download/${record.release_tag}/final.mp4`)
    }
  })
})
