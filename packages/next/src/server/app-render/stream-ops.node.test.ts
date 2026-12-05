import { PassThrough } from 'node:stream'
import { createFlightStreamNormalizationTransform } from './stream-ops.node'

const { createFromNodeStream } =
  // eslint-disable-next-line @next/internal/typechecked-require
  require('next/dist/compiled/react-server-dom-webpack/client.node') as typeof import('react-server-dom-webpack/client')

describe('createFlightStreamNormalizationTransform', () => {
  it('decodes a 0-byte Uint8Array header followed by a long RSC string row without throwing', async () => {
    const pt = createFlightStreamNormalizationTransform()
    const source = new PassThrough({ objectMode: true })
    source.pipe(pt)

    const longList = Array.from({ length: 40 }, () => 'x'.repeat(40))
    const longRow = `2:${JSON.stringify(longList)}\n`
    const promise = createFromNodeStream<{
      data: Uint8Array
      list: string[]
    }>(pt, {
      moduleLoading: null,
      moduleMap: {},
      serverModuleMap: null,
    })

    // Simulate React's writeChunk flushing currentView right after `1:o0,`
    // (0-byte Uint8Array omitted) and writing the long row as a string chunk.
    source.write(Buffer.from('0:{"data":"$1","list":"$2"}\n1:o0,', 'utf8'))
    source.write(longRow)
    source.end()

    const decoded = await promise
    expect(decoded.data).toBeInstanceOf(Uint8Array)
    expect(decoded.data.byteLength).toBe(0)
    expect(decoded.list).toEqual(longList)
  })

  it('converts a string chunk immediately following a trailing 0-byte binary header to Buffer', async () => {
    const pt = createFlightStreamNormalizationTransform()
    const output: Array<string | Uint8Array> = []
    pt.on('data', (chunk: string | Uint8Array) => output.push(chunk))

    const ended = new Promise<void>((resolve) => pt.on('end', resolve))
    pt.write(Buffer.from('2:o0,', 'utf8'))
    pt.write('3:["' + 'a'.repeat(2000) + '"]\n')
    pt.end()
    await ended

    expect(Buffer.isBuffer(output[0])).toBe(true)
    expect(Buffer.isBuffer(output[1])).toBe(true)
  })

  it('keeps long string rows as strings when not preceded by a dangling 0-byte header', async () => {
    const pt = createFlightStreamNormalizationTransform()
    const output: Array<string | Uint8Array> = []
    pt.on('data', (chunk: string | Uint8Array) => output.push(chunk))

    const ended = new Promise<void>((resolve) => pt.on('end', resolve))
    // Payload containing ":o0," inside a 4-byte binary row is NOT a dangling header.
    pt.write(Buffer.from('2:o4,:o0,', 'utf8'))
    const longRow = '3:["' + 'b'.repeat(2000) + '"]\n'
    pt.write(longRow)
    pt.end()
    await ended

    expect(output[1]).toBe(longRow)
  })

  it('handles an empty text header T0, followed by a long string row', async () => {
    const pt = createFlightStreamNormalizationTransform()
    const source = new PassThrough({ objectMode: true })
    source.pipe(pt)

    const longRow = '3:["' + 'c'.repeat(2000) + '"]\n'
    const promise = createFromNodeStream<string[]>(pt, {
      moduleLoading: null,
      moduleMap: {},
      serverModuleMap: null,
    })

    // Emit root model referencing row 2 (empty text) and row 3 (long array),
    // with row 2 ending in a dangling `2:T0,` header right before row 3.
    source.write(Buffer.from('0:["$2","$3"]\n2:T0,', 'utf8'))
    source.write(longRow)
    source.end()

    const decoded = await promise
    expect(decoded).toEqual(['', ['c'.repeat(2000)]])
  })
})
