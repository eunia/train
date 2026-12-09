import { readXlsx } from '../xlsx/readXlsx'
import { parseRoutine } from './parseRoutine'
import type { Routine } from './types'

/** Read and parse an .xlsx File entirely in the browser. */
export async function importRoutineFile(file: File): Promise<Routine> {
  const buffer = await file.arrayBuffer()
  return parseRoutine(readXlsx(buffer), { fileName: file.name })
}
