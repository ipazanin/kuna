import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { sharedShotFiles, sharedShotFilesIn } from '../scripts/check-shot-names.mjs'

const made: string[] = []

function shardFolder(shards: Record<string, Record<string, Record<string, string[]>>>) {
  const folder = mkdtempSync(join(tmpdir(), 'kuna-shot-names-spec-'))
  made.push(folder)
  for (const [shard, outputs] of Object.entries(shards)) {
    for (const [output, index] of Object.entries(outputs)) {
      const path = join(folder, shard, output, 'shots.json')
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, JSON.stringify(index))
    }
  }
  return folder
}

afterEach(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true })
})

describe('a shot file listed under two flows across shards', () => {
  it('is found when two shards list one file under different flows', () => {
    const clashes = sharedShotFiles([
      { shard: 'shots-1', index: { 'statements-held': ['phone-sync-dark.png'] } },
      { shard: 'shots-2', index: { 'statements-sync': ['phone-sync-dark.png', 'phone-mail-dark.png'] } },
    ])

    expect(clashes).toEqual([
      {
        file: 'phone-sync-dark.png',
        flows: [
          { flow: 'statements-held', shards: ['shots-1'] },
          { flow: 'statements-sync', shards: ['shots-2'] },
        ],
      },
    ])
  })

  it('is found inside one shard too', () => {
    const clashes = sharedShotFiles([{ shard: 'shots-1', index: { one: ['a.png'], other: ['a.png'] } }])

    expect(clashes.map((clash) => clash.file)).toEqual(['a.png'])
  })

  it('is no clash when the same flow lists a file in two shards', () => {
    const clashes = sharedShotFiles([
      { shard: 'shots-1', index: { 'sidebar-flow': ['phone-sidebar.png'] } },
      { shard: 'shots-17', index: { 'sidebar-flow': ['phone-sidebar.png'] } },
    ])

    expect(clashes).toEqual([])
  })

  it('groups shard folders by the check in their name, wherever the shots.json sits inside', () => {
    const folder = shardFolder({
      'shots-visual-1': { '': { 'flow-a': ['phone-a.png'], 'flow-b': ['phone-b.png'] } },
      'shots-visual-2': { '': { 'flow-c': ['phone-b.png'] } },
      'shots-touch-17': { '': { 'touch-a': ['phone-a.png'] } },
    })

    expect(sharedShotFilesIn(folder)).toEqual([
      {
        check: 'visual',
        file: 'phone-b.png',
        flows: [
          { flow: 'flow-b', shards: ['shots-visual-1'] },
          { flow: 'flow-c', shards: ['shots-visual-2'] },
        ],
      },
    ])
  })

  it('finds a clash between touch shards whose shots.json sits at the folder top level', () => {
    const folder = shardFolder({
      'shots-touch-17': { '': { 'touch-a': ['phone-a.png'] } },
      'shots-touch-18': { 'visual-check/touch': { 'touch-b': ['phone-a.png'] } },
    })

    expect(sharedShotFilesIn(folder).map((clash) => [clash.check, clash.file])).toEqual([['touch', 'phone-a.png']])
  })

  it('passes shard folders whose flows write files of their own', () => {
    const folder = shardFolder({
      'shots-visual-1': { '': { 'flow-a': ['phone-a.png'] } },
      'shots-visual-2': { '': { 'flow-b': ['phone-b.png'] } },
    })

    expect(sharedShotFilesIn(folder)).toEqual([])
  })

  it('refuses a folder whose name does not say its check', () => {
    const folder = shardFolder({ 'shots-3': { '': { 'flow-a': ['phone-a.png'] } } })

    expect(() => sharedShotFilesIn(folder)).toThrow('shots-3')
  })

  it('refuses a folder with no shots.json, since a download that found nothing would pass', () => {
    const folder = shardFolder({})

    expect(() => sharedShotFilesIn(folder)).toThrow('No shots.json')
  })
})
