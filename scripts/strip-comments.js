const fs = require('fs');
const path = require('path');

/**
 * Completely removes all JSDoc, block comments, and single-line comments 
 * at any indentation level, while safely preserving strings and template literals.
 */
function removeAllComments(code) {
  const regex = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|([^\S\r\n]*\/\*[\s\S]*?\*\/\s*[\r\n]?)|([^\S\r\n]*\/\/[^\r\n]*(?:[\r\n]|$))/g;

  return code.replace(regex, (match, stringLiteral, blockComment, lineComment) => {
    if (stringLiteral) {
      return stringLiteral;
    }
    return '';
  });
}

/**
 * Recursively gets all .js files from a directory or returns the file if it's a single file.
 */
function getTargetFiles(targetPath) {
  const resolvedPath = path.resolve(targetPath);
  
  if (!fs.existsSync(resolvedPath)) {
    console.warn(`[Skip] Path not found: ${targetPath}`);
    return [];
  }

  const stats = fs.statSync(resolvedPath);

  if (stats.isFile()) {
    return [resolvedPath];
  }

  if (stats.isDirectory()) {
    let filesList = [];
    const entries = fs.readdirSync(resolvedPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(resolvedPath, entry.name);
      if (entry.isDirectory()) {
        // Skip node_modules or .git folders automatically to save time/performance
        if (entry.name === 'node_modules' || entry.name === '.git') continue;
        filesList = filesList.concat(getTargetFiles(fullPath));
      } else if (entry.isFile() && entry.name.endsWith('.js')) {
        filesList.push(fullPath);
      }
    }
    return filesList;
  }

  return [];
}

// Get paths passed as command-line arguments
const args = process.argv.slice(2);

if (args.length === 0) {
  console.error('Please specify files or folders to process.');
  console.log('Usage:');
  console.log('  node strip-comments.js path/to/file.js');
  console.log('  node strip-comments.js path/to/src-folder');
  process.exit(1);
}

// Collect all target files from all provided arguments
let allFiles = [];
args.forEach(arg => {
  allFiles = allFiles.concat(getTargetFiles(arg));
});

// Remove duplicates if any overlapping paths were provided
allFiles = [...new Set(allFiles)];

if (allFiles.length === 0) {
  console.log('No JavaScript (.js) files found to process.');
  process.exit(0);
}

console.log(`Found ${allFiles.length} JavaScript file(s) to process...\n`);

// Process each file
allFiles.forEach(filePath => {
  try {
    const originalCode = fs.readFileSync(filePath, 'utf8');
    const cleanedCode = removeAllComments(originalCode);
    
    fs.writeFileSync(filePath, cleanedCode, 'utf8');
    console.log(`[Success] Stripped comments from: ${path.relative(process.cwd(), filePath)}`);
  } catch (err) {
    console.error(`[Error] Failed to process ${filePath}:`, err.message);
  }
});

console.log('\nAll done!');