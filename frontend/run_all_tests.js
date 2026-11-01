const fs = require('fs');
const path = require('path');
const ts = require('../backend/node_modules/typescript');

console.log('================================================================');
console.log('COVE AUTOMATED TEST SUITE: SYSTEM INVARIANTS & CLASSIFIER');
console.log('================================================================\n');

const norm = fs.readFileSync(path.join(__dirname, 'src/utils/energyNormalization.ts'), 'utf8');
const dateUtils = fs.readFileSync(path.join(__dirname, 'src/utils/dateUtils.ts'), 'utf8');
const backendDateUtils = fs.readFileSync(path.join(__dirname, '../backend/src/utils/dateUtils.ts'), 'utf8');
const parser = fs.readFileSync(path.join(__dirname, 'src/services/localParser.ts'), 'utf8');
const outbox = fs.readFileSync(path.join(__dirname, 'src/services/outboxProcessor.ts'), 'utf8');
const enc = fs.readFileSync(path.join(__dirname, 'src/services/encryptedStorage.ts'), 'utf8');

const stubs = `
const { xchacha20poly1305 } = require('@noble/ciphers/chacha.js');
const aesjs = require('aes-js');
const Platform = { OS: 'web' };
const SecureStore = { getItemAsync: async () => null, setItemAsync: async () => {} };
const AsyncStorage = { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} };
`;

function runTestFile(filePath, title) {
  console.log(`\n>>> RUNNING: ${title} (${filePath})`);
  const testCode = fs.readFileSync(path.join(__dirname, filePath), 'utf8');
  const combined = stubs + '\n' +
                   norm.replace(/export /g, '') + '\n' +
                   dateUtils.replace(/export /g, '').replace(/import .*/g, '') + '\n' +
                   backendDateUtils.replace(/export /g, '').replace(/import .*/g, '') + '\n' +
                   parser.replace(/export /g, '').replace(/import .*/g, '') + '\n' +
                   outbox.replace(/export /g, '').replace(/import .*/g, '') + '\n' +
                   enc.replace(/export /g, '').replace(/import .*/g, '') + '\n' +
                   testCode.replace(/import .*/g, '');
  const jsCode = ts.transpile(combined, { module: ts.ModuleKind.CommonJS });
  eval(jsCode);
}

runTestFile('src/services/survivalClassifierTest.ts', 'Classifier Regression & Self-Care Tests (81 Cases)');
runTestFile('src/services/systemInvariantsTest.ts', 'Comprehensive System Invariants Suite (Snowplow, Outbox, Deletion, Timezones, Isolation)');
runTestFile('src/services/hermesEncryptionTest.ts', 'Hermes Engine Base64 & XChaCha20-Poly1305 Security Suite');

console.log('\n================================================================');
console.log('ALL SUITES EXECUTED SUCCESSFULLY');
console.log('================================================================');
