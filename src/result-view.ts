export function renderUnknownResult(message: string): string {
  return [
    "<section>",
    "<h1>Unknown</h1>",
    `<p>${message}</p>`,
    "<p>Do not enter credentials. Review the link again later.</p>",
    "</section>",
  ].join("\n");
}
