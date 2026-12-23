// Only explicit owner text reaches these operations. Free-form model output is never parsed as a command.
export function naturalMemory(text: string): [string, string] | undefined {
  const query = text.replace(/^(?:(?:please|could you|can you)\s+)+/i, '').trim();
  const idea = /^(?:save|park|remember|store) (?:this |my |an? )?idea(?:\s*[:–-]\s*|\s+)([\s\S]+)$/i.exec(query);
  if (idea) return ['/idea', idea[1]];
  const save = /^(?:remember|save a note|save this note|record a note)(?:\s+that|\s+this)?[\s:]+([\s\S]+)$/i.exec(query);
  if (save) {
    const typed = /^(?:my |our )?(goal|objective|priority|constraint|preference|project|lesson|task|obligation)(?:\s+is\s+|:\s*)([\s\S]+)$/i.exec(save[1]);
    return ['/remember', typed ? (typed[1].toLowerCase() === 'objective' ? 'goal' : typed[1].toLowerCase()) + ' ' + typed[2] : 'note ' + save[1]];
  }
  const browse = /^(?:show|list|recall|what are|what were|what's in)\s+(?:me\s+)?(?:my |our |saved |active |current |the )*(memories|projects|goals|priorities|tasks|constraints|ideas|idea vault|journal|decisions|preferences)[?.!]?$/i.exec(query);
  if (browse) {
    const category = browse[1].toLowerCase();
    if (category === 'ideas' || category === 'idea vault') return ['/ideas', ''];
    if (category === 'journal') return ['/journals', ''];
    if (category === 'memories' || category === 'projects') return ['/' + category, ''];
    return ['/category', category === 'priorities' ? 'priority' : category.slice(0,-1)];
  }
  const view = /^(?:read|show|recall) (?:memory|note) #?(\d+)[?.!]?$/i.exec(query);
  if (view) return ['/view', view[1]];
  const find = /^what do you remember about (.+?)\??$/i.exec(query);
  if (find) return ['/find', find[1]];
}
