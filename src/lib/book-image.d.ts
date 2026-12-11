export const BOOK_REF: RegExp
export type BookPage = { slug: string; page: number; read: string; phone: string; readSize: [number, number]; phoneSize: [number, number] }
export function bookPage(ref: string | undefined, books: Record<string, { version: string; pages: [number, number][] }>): BookPage | null | undefined
