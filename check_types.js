const ts = require('./backend/node_modules/typescript');
const configFile = ts.readConfigFile('frontend/tsconfig.json', ts.sys.readFile);
const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, 'frontend');

const targetFiles = parsed.fileNames.filter(f => 
  f.includes('ambientSoundEngine') || 
  f.includes('FocusScreen') || 
  f.includes('useCapacityStore')
);

const program = ts.createProgram(targetFiles, parsed.options);
const diagnostics = ts.getPreEmitDiagnostics(program);

let errCount = 0;
diagnostics.forEach(d => {
  if (d.file && targetFiles.includes(d.file.fileName)) {
    const { line, character } = d.file.getLineAndCharacterOfPosition(d.start);
    console.log(`${d.file.fileName} (${line + 1},${character + 1}): ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`);
    errCount++;
  }
});

if (errCount === 0) {
  console.log('✅ 0 TypeScript Errors in ambientSoundEngine, FocusScreen, and useCapacityStore!');
}
