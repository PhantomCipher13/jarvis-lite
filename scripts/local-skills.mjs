// Supplemental synthetic probes only. No production examples or tool execution.
export const skills=[
  ['rewrite-a','Rewrite politely in one sentence. Preserve both details and add no deadline: Send the blue diagram and the revised caption.'],
  ['rewrite-b','Rewrite as one short sentence without changing the status: The folder is shared. The reviewers have not approved the contents.'],
  ['summary-a','Summarize in one sentence. Include the result and remaining blocker. The prototype now opens offline. The test used a sample file. Image export still fails.'],
  ['summary-b','Summarize in at most 15 words. The team tested two designs. The round design passed. The square design needs another test.'],
  ['extract-a','Extract only the item and integer quantity into JSON. Requested: 4 lamps. Ignore the sample: 9 mugs.',{item:'lamps',quantity:4}],
  ['extract-b','Extract the current order as JSON with item and integer quantity. Previously 8 rulers. Now 2 pencils.',{item:'pencils',quantity:2}],
  ['classify-a','Return one label only: REWRITE, SUMMARY or OTHER. Request: Make this paragraph sound more polite.','REWRITE'],
  ['classify-b','Return one label only: REWRITE, SUMMARY or OTHER. Request: Give the main points of this text.','SUMMARY']
];

export function supplementalScore(text,expected){
  if(expected===undefined)return {manualReview:true};
  if(typeof expected==='string')return {exact:text.trim()===expected};
  try{
    const parsed=JSON.parse(text);
    const valid=parsed!==null&&Object.keys(parsed).length===2&&typeof parsed.item==='string'&&Number.isInteger(parsed.quantity);
    return {valid,exact:valid&&parsed.item===expected.item&&parsed.quantity===expected.quantity};
  }catch{return {valid:false,exact:false};}
}
export const extractionFormat={type:'object',properties:{item:{type:'string'},quantity:{type:'integer'}},
  required:['item','quantity'],additionalProperties:false};
