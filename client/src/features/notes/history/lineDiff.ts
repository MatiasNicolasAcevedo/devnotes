export type DiffLine = { kind: 'equal' | 'removed' | 'added'; text: string }

export function lineDiff(before: string[], after: string[]): DiffLine[] {
  const ids = new Map<string, number>()
  const encode = (text: string) => {
    const id = ids.get(text)
    if (id !== undefined) return id
    ids.set(text, ids.size)
    return ids.size - 1
  }
  const oldLines = before.map(encode)
  const newLines = after.map(encode)
  const result: DiffLine[] = []
  let oldIndex = 0
  let newIndex = 0
  const emitUntil = (oldEnd: number, newEnd: number) => {
    while (oldIndex < oldEnd) result.push({ kind: 'removed', text: before[oldIndex++] })
    while (newIndex < newEnd) result.push({ kind: 'added', text: after[newIndex++] })
  }

  // Each pass stores one LCS row. Splitting at the best prefix/suffix junction
  // reconstructs the matches without keeping a quadratic table of cells.
  const scores = (aStart: number, aEnd: number, bStart: number, bEnd: number, step: 1 | -1) => {
    const width = Math.abs(bEnd - bStart)
    const row = new Uint32Array(width + 1)
    for (let a = aStart; a !== aEnd; a += step) {
      let diagonal = 0
      for (let offset = 1, b = bStart; offset <= width; offset++, b += step) {
        const above = row[offset]
        row[offset] = oldLines[a] === newLines[b] ? diagonal + 1 : Math.max(above, row[offset - 1])
        diagonal = above
      }
    }
    return row
  }

  const match = (a: number, b: number) => {
    emitUntil(a, b)
    result.push({ kind: 'equal', text: before[oldIndex++] })
    newIndex++
  }

  const visit = (aStart: number, aEnd: number, bStart: number, bEnd: number) => {
    while (aStart < aEnd && bStart < bEnd && oldLines[aStart] === newLines[bStart]) {
      match(aStart++, bStart++)
    }
    if (aStart === aEnd || bStart === bEnd) return
    if (aEnd - aStart === 1) {
      const b = newLines.indexOf(oldLines[aStart], bStart)
      if (b !== -1 && b < bEnd) match(aStart, b)
      return
    }
    const middle = aStart + Math.floor((aEnd - aStart) / 2)
    const width = bEnd - bStart
    const left = scores(aStart, middle, bStart, bEnd, 1)
    const right = scores(aEnd - 1, middle - 1, bEnd - 1, bStart - 1, -1)
    let best = 0
    let split = 0
    for (let offset = 0; offset <= width; offset++) {
      const total = left[offset] + right[width - offset]
      if (total > best) {
        best = total
        split = offset
      }
    }
    if (!best) return
    visit(aStart, middle, bStart, bStart + split)
    visit(middle, aEnd, bStart + split, bEnd)
  }

  // No LCS table is needed when the inputs have at most one unambiguous match.
  const afterIds = new Set(newLines)
  const shared = oldLines.filter((id) => afterIds.has(id))
  if (shared.length === 1) {
    const newMatch = newLines.indexOf(shared[0])
    if (newMatch === newLines.lastIndexOf(shared[0])) match(oldLines.indexOf(shared[0]), newMatch)
    else visit(0, before.length, 0, after.length)
  } else if (shared.length > 1) visit(0, before.length, 0, after.length)
  emitUntil(before.length, after.length)
  return result
}
