const MAX_LENGTH = 500

/** The start of what a site answered, on one line and without the HTML markup, for the log. */
export async function responseExcerpt(response: Response): Promise<string> {
  if (response.bodyUsed) {
    return ''
  }
  let text: string
  try {
    text = await response.text()
  } catch {
    return ''
  }
  if ((response.headers.get('Content-Type') ?? '').includes('html')) {
    text = text.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
  }

  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH)
}
