export function normalizeMandarin(text:string):string{
 return text.normalize('NFKC').replace(/[\p{P}\p{Z}\s]/gu,'').toLowerCase()
}
export function transcriptMatch(expected:string,actual:string):boolean{
 const target=normalizeMandarin(expected)
 return target.length>0&&target===normalizeMandarin(actual)
}
