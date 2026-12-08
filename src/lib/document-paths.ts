// This manifest is generated from the same files used for the page routes at build time.
const { indexable, unlisted }: { indexable: string[]; unlisted: string[] } =
  JSON.parse(process.env.SCTA_DOCUMENT_PATHS!);

export const indexableDocumentPaths: readonly string[] = indexable;
export const documentPaths: ReadonlySet<string> = new Set([...indexable, ...unlisted]);
