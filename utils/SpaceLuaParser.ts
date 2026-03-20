export interface LuaBlock {
  fullMatch: string;
  expression: string;
  index: number;
}

export const SpaceLuaParser = {
  /**
   * Findet alle Space Lua Blöcke in einem Markdown-Text.
   * Format: ${expression}
   */
  findBlocks(text: string): LuaBlock[] {
    const regex = /\${([^}]+)}/g;
    const blocks: LuaBlock[] = [];
    let match;

    while ((match = regex.exec(text)) !== null) {
      blocks.push({
        fullMatch: match[0],
        expression: match[1],
        index: match.index,
      });
    }

    return blocks;
  },

  /**
   * Ein sehr einfacher Parser für template.each Aufrufe.
   * Extrahiert den Query-Teil.
   * Beispiel: ${template.each([[from index.tag "page"]], "template/page")}
   */
  parseTemplateEach(expression: string): { query: string; template?: string } | null {
    if (!expression.startsWith('template.each')) return null;

    // Extrahiere Inhalt zwischen [[ und ]]
    const queryMatch = expression.match(/\[\[([\s\S]*?)\]\]/);
    if (!queryMatch) return null;

    // Extrahiere Template-Pfad (optional)
    const templateMatch = expression.match(/",\s*"([^"]+)"/);

    return {
      query: queryMatch[1].trim(),
      template: templateMatch ? templateMatch[1] : undefined,
    };
  }
};
