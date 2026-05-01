import fs from 'node:fs';
import path from 'node:path';

// Usage: node load-pdf.js path/to/document.pdf

const pdfPath = process.argv[2];

if (!pdfPath) {
  console.log('\n📄 PDF Loader Helper\n');
  console.log('Usage: node load-pdf.js <path-to-pdf>\n');
  console.log('Examples:');
  console.log('  node load-pdf.js document.pdf');
  console.log('  node load-pdf.js "C:/Users/tanis/Documents/resume.pdf"');
  process.exit(1);
}

if (!fs.existsSync(pdfPath)) {
  console.log(`\n❌ Error: File not found: ${pdfPath}\n`);
  process.exit(1);
}

const base64Content = fs.readFileSync(pdfPath, { encoding: 'base64' });
const docId = path.basename(pdfPath, '.pdf');
const fileSizeKB = (base64Content.length / 1024).toFixed(2);

console.log('\n✅ PDF Converted Successfully!\n');
console.log('Document ID:', docId);
console.log('File size:', fileSizeKB, 'KB\n');
console.log('═'.repeat(60));
console.log('COPY THIS COMMAND TO YOUR ASSISTANT:');
console.log('═'.repeat(60));
console.log(`\nLoad PDF with ID "${docId}" and base64: ${base64Content}\n`);
console.log('═'.repeat(60));
console.log('\nAfter loading, you can ask questions like:');
console.log(`  "What is in the ${docId} document?"`);
console.log(`  "Summarize ${docId}"`);
console.log(`  "Find information about X in ${docId}"`);
console.log('');

