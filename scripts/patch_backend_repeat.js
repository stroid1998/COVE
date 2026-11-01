const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, '../backend/src/types/index.ts');
let content = fs.readFileSync(targetPath, 'utf8');

if (!content.includes('repeatInterval:')) {
  content = content.replace(
    'isFixed: z.boolean().optional()',
    "isFixed: z.boolean().optional(),\n  repeatInterval: z.enum(['NONE', 'DAILY', 'WEEKDAYS', 'WEEKLY']).optional()"
  );
  content = content.replace(
    'isFixed: z.boolean().optional().default(false),',
    "isFixed: z.boolean().optional().default(false),\n  repeatInterval: z.enum(['NONE', 'DAILY', 'WEEKDAYS', 'WEEKLY']).optional().default('NONE'),"
  );
  content = content.replace(
    'isFixed?: boolean;',
    "isFixed?: boolean;\n  repeatInterval?: 'NONE' | 'DAILY' | 'WEEKDAYS' | 'WEEKLY';"
  );
  fs.writeFileSync(targetPath, content, 'utf8');
  console.log('Added repeatInterval to backend/src/types/index.ts');
}
