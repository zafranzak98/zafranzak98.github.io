import type { BoardData } from '../src/components/desktop/bin-board'
export const BOARD_CACHE: string
export const BOARD_PATH: string
export function readBoard(): BoardData | null
export function copyBoard(dist: string): BoardData | null
export function fetchBoard(options?: { accessCheck?: boolean }): Promise<'fetched' | 'none' | 'failed'>
