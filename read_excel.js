const xlsx = require('xlsx');
const path = require('path');

const workbook = xlsx.readFile(path.join(__dirname, 'AI问题收集.xlsx'));
const sheetName = workbook.SheetNames[0];
const sheet = workbook.Sheets[sheetName];
const data = xlsx.utils.sheet_to_json(sheet, {header: 1});

if (data.length > 0) {
    console.log("Columns in AI问题收集.xlsx:");
    console.log(Object.keys(data[0]));
    console.log("\nFirst 3 rows:");
    console.log(data.slice(0, 3));
} else {
    console.log("File is empty.");
}