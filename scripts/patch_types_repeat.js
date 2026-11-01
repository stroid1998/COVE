const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, '../frontend/src/types/index.ts');
let content = fs.readFileSync(targetPath, 'utf8');

if (!content.includes('RepeatInterval')) {
  content = content.replace(
    "export type AmbientSound = 'SILENCE' | 'BROWN_NOISE' | 'RAIN' | 'WHITE_NOISE';",
    "export type AmbientSound = 'SILENCE' | 'BROWN_NOISE' | 'RAIN' | 'WHITE_NOISE';\nexport type RepeatInterval = 'NONE' | 'DAILY' | 'WEEKDAYS' | 'WEEKLY';"
  );
  content = content.replace(
    'isFixed?: boolean;',
    'isFixed?: boolean;\n  repeatInterval?: RepeatInterval;'
  );
  fs.writeFileSync(targetPath, content, 'utf8');
  console.log('Added RepeatInterval to frontend/src/types/index.ts');
}
