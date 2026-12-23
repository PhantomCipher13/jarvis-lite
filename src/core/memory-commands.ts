import { attachable, fullText, journalFields, sameContent, type Importance, type JournalField, type MemoryEdit } from '../memory/intelligence.ts';
import { categories, type Category, type Changes, type Lease, type Repository } from '../memory/repository.ts';

const HELP = `Memory and sharing
/details ID — inspect text, permissions, source, dates and retention
/share ID gemini — allow relevant confirmed text to be attached automatically
/unshare ID — stop automatic sharing (one-off /ask still available)
/restrict ID — block every model attachment, including /ask
/unrestrict ID — allow one-off sharing again
/infer CATEGORY TEXT — save an unconfirmed interpretation locally
/confirm ID — confirm an inference (sharing is separate)
/topic ID KEY — group claims about one subject for conflict review
/importance ID low|normal|high — set retrieval priority
/retain ID DAYS|forever — archive after that many days, or keep indefinitely
/archive ID · /done ID · /restore ID · /archived [page]
/maintenance [page] — review possible duplicates, conflicts and stale items
/merge KEEP DUPLICATE — archive a matching duplicate, keeping both originals
/idea TEXT · /ideas [page] — park ideas outside active priorities
/journal OBJECTIVE · /journals [page] — record decisions
/journalset ID FIELD TEXT — objective, alternatives, assumptions, recommendation, choice, expected, actual or lessons
/feedback ID accepted|rejected|correction|lesson TEXT — record a separate local decision reflection
Use /view ID, /edit ID or /forget ID for saved records. Editing text revokes automatic sharing.`;

interface Reply { text: string; changes?: Changes }
const reply = (text: string): Reply => ({ text });
const mutation = (text: string, memory: MemoryEdit): Reply => ({ text, changes: { memory } });
const date = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0,10);
function tokens(text: string): [string,string] {
  const parts = /^(\S+)(?:\s+([\s\S]+))?$/.exec(text.trim());
  return [parts?.[1] ?? '',parts?.[2]?.trim() ?? ''];
}
function positive(text: string) {
  return /^[1-9]\d*$/.test(text) && Number.isSafeInteger(Number(text)) ? Number(text) : 0;
}

const idCommands = new Set(['/details','/share','/unshare','/restrict','/unrestrict','/confirm','/topic','/importance',
  '/retain','/archive','/restore','/done','/merge','/journalset','/feedback']);
const needsValue = new Set(['/share','/topic','/importance','/retain','/merge','/journalset','/feedback']);

export async function memoryCommand(command: string, args: string, lease: Lease, repo: Repository): Promise<Reply | undefined> {
  const { owner, memoryId } = lease;
  const [first, rest] = tokens(args);
  if (command === '/memoryhelp') return reply(HELP);
  if (command === '/idea' || command === '/journal' || command === '/infer') {
    const text = command === '/infer' ? rest : args.trim();
    if (!text || text.length > 1200) return reply('Supply 1–1,200 characters. See /memoryhelp for syntax.');
    if (command === '/infer') {
      if (!categories.includes(first as Category)) return reply('Choose a category: ' + categories.join(', ') + '.');
      return mutation('Saved unconfirmed #' + memoryId + ' locally. Review it before /confirm.', { op:'save', category:first as Category, text, source:'inference' });
    }
    if (command === '/idea') return mutation('Parked idea #' + memoryId + '. Use /ideas to revisit.', { op:'save', category:'idea', text });
    return mutation('Opened decision journal #' + memoryId + '. Use /journalset to record options, your choice and outcomes.', { op:'save', category:'decision', text, source:'journal' });
  }
  if (['/ideas','/journals','/archived','/maintenance'].includes(command)) {
    const page = args ? positive(args) : 1;
    if (!page || page > 1_000_000) return reply('Supply a positive page number.');
    if (command === '/maintenance') {
      const rows = await repo.maintenance(owner,page);
      if (!rows.length) return reply('No active memories on this review page.');
      const flags = rows.filter(row => row.issues.length).map(row => '#' + row.id + ' · ' + row.issues.join(' · '));
      return reply(['Reviewed ' + rows.length + ' active records (page ' + page + ').',
        ...flags, ...(flags.length ? ['Read /details ID before merging, completing or archiving.'] : ['No review flags on this page.']),
        ...(rows.length === 10 ? ['/maintenance ' + (page + 1) + ' for the next page.'] : [])].join('\n'));
    }
    const rows = await repo.memories(owner,{ page, category:command === '/ideas' ? 'idea' : undefined,
      source:command === '/journals' ? 'journal' : undefined, archived:command === '/archived' });
    if (!rows.length) return reply('No matching saved records on this page.');
    const lines = rows.map(row => '#' + row.id + ' · ' + row.text.replace(/\s+/g,' ').slice(0,120));
    if (rows.length === 10) lines.push(command + ' ' + (page + 1) + ' for the next page.');
    return reply(lines.join('\n'));
  }
  if (!idCommands.has(command)) return undefined;
  const id = positive(first);
  if (!id || (needsValue.has(command) ? !rest : Boolean(rest))) return reply('Check the arguments for ' + command + ' in /memoryhelp.');
  const row = await repo.detail(owner,id);
  if (!row) return reply('No saved record with that ID in your memory.');
  const label = '#' + id;
  switch (command) {
    case '/details':
      return reply([label + ' · ' + row.category + ' · ' + (row.archived ? 'archived (' + row.archived + ')' : 'active'),
        fullText(row), 'Source: ' + row.source + ' · ' + (row.confirmed ? 'confirmed' : 'unconfirmed interpretation'),
        'Sensitivity: ' + (row.restricted ? 'restricted' : 'standard') + ' · automatic sharing: ' + (row.share_provider ?? 'off'),
        'One-off /ask: ' + (!row.archived && !row.restricted && attachable(row) ? 'permitted with eligible provider' : 'blocked'),
        'Created: ' + date(row.created_at) + (row.source === 'legacy' ? ' (legacy last-edit estimate)' : '') + ' · updated: ' + date(row.updated_at),
        'Importance: ' + row.importance + ' · topic: ' + (row.topic || 'unset'),
        'Retention: ' + (row.archive_after ? 'archive on ' + date(row.archive_after) : 'keep until you change it')].join('\n'));
    case '/share':
      if (rest !== 'gemini') return reply('The available model provider is gemini. Use /share ID gemini.');
      if (row.archived || row.restricted || !row.confirmed || !await repo.canAsk(owner,id,rest)) {
        return reply('Sharing blocked. Review the sensitivity, confirmation and active status with /details.');
      }
      return mutation('Authorized relevant text from ' + label + ' for automatic use with Gemini. /unshare revokes this grant.',
        { op:'share', id, provider:rest });
    case '/unshare': return mutation('Automatic sharing off for ' + label + '. Use /restrict for a complete block.', { op:'unshare', id });
    case '/restrict': return mutation('Restricted ' + label + '. Model attachments and automatic sharing are blocked.', { op:'restrict', id, value:true });
    case '/unrestrict': return mutation('Removed the restriction on ' + label + '. Automatic sharing is off.', { op:'restrict', id, value:false });
    case '/confirm': return mutation('Confirmed ' + label + '.', { op:'confirm', id });
    case '/topic':
      if (rest.length > 60) return reply('Use a topic of up to 60 characters.');
      return mutation('Updated topic for ' + label + '.', { op:'topic', id, value:rest.toLowerCase().trim() });
    case '/importance':
      if (!['low','normal','high'].includes(rest)) return reply('Choose low, normal or high.');
      return mutation('Set importance for ' + label + '.', { op:'importance', id, value:rest as Importance });
    case '/retain': {
      const days = positive(rest);
      if (rest !== 'forever' && (!days || days > 3650)) return reply('Choose 1–3,650 days or forever.');
      if (row.archived) return reply('Restore this record before setting a new retention period.');
      return mutation(rest === 'forever' ? 'Removed the automatic archive date.' : 'Will archive ' + label + ' after ' + days + ' days.',
        { op:'retain', id, days:rest === 'forever' ? null : days });
    }
    case '/archive': return mutation('Archived ' + label + '. /restore brings it back locally.', { op:'archive', id, reason:'owner archived' });
    case '/done':
      if (!['project','task','goal','obligation'].includes(row.category)) return reply('Use /done for a task, project, obligation or goal.');
      return mutation('Marked ' + label + ' completed and archived it.', { op:'archive', id, reason:'owner marked complete' });
    case '/restore':
      if (!row.archived) return reply('This record is already active.');
      return mutation('Restored ' + label + ' with automatic sharing off.', { op:'restore', id });
    case '/merge': {
      const other = await repo.detail(owner,positive(rest));
      if (!other || row.archived || other.archived || !sameContent(row,other)) return reply('Merge requires two matching active records with the same content, category, source and sharing policy.');
      return mutation('Kept ' + label + ' and archived duplicate #' + other.id + '.',
        { op:'archive', id:other.id, reason:'consolidated into ' + label });
    }
    case '/journalset': {
      const [field,value] = tokens(rest);
      if (row.source !== 'journal' || row.archived) return reply('Choose an active decision journal from /journals.');
      if (!value || value.length > 700) return reply('Supply a journal field and 1–700 characters.');
      if (field === 'objective') return mutation('Updated the objective. Automatic sharing is off.', { op:'edit', id, text:value });
      if (!journalFields.includes(field as JournalField)) return reply('Choose objective, ' + journalFields.join(', ') + '.');
      return mutation('Recorded ' + field + ' for ' + label + '. Review before sharing the updated journal.',
        { op:'journalset', id, field:field as JournalField, value });
    }
    case '/feedback': {
      const [kind,text] = tokens(rest);
      if (row.category !== 'decision') return reply('Choose a saved decision or journal to attach feedback.');
      if (!['accepted','rejected','correction','lesson'].includes(kind) || !text || text.length > 1200)
        return reply('Use /feedback ID accepted|rejected|correction|lesson followed by 1–1,200 characters.');
      return mutation('Saved local feedback #' + memoryId + ' on ' + label + '. It has independent sharing controls.',
        { op:'save', category:'feedback', text, source:'feedback', details:{ decision:label, response:kind } });
    }
  }
}

