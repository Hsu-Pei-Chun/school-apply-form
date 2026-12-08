// 把試算表（.xlsx）讀出的儲存格轉成 Tab 分隔文字，沿用「貼上 Excel」的同一套解析。純函式，client 也能用。
export function sheetToTsv(rows: ReadonlyArray<ReadonlyArray<unknown>>): string {
  return rows
    .map(r => r.map(c => (c === null || c === undefined ? '' : String(c)).replace(/[\t\r\n]+/g, ' ')).join('\t'))
    .join('\n');
}
