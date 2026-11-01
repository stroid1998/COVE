const fs = require('fs');
const path = require('path');

// 1. Patch TaskBlock.tsx with TaskEditModal and Repeat Badge
const taskBlockPath = path.join(__dirname, '../frontend/src/components/TaskBlock.tsx');
let tbContent = fs.readFileSync(taskBlockPath, 'utf8');

if (!tbContent.includes('TaskEditModal')) {
  tbContent = tbContent.replace(
    "import { THEME_PALETTES, CATEGORY_CONFIG, CAPACITY_METAPHORS } from '../constants/theme';",
    "import { THEME_PALETTES, CATEGORY_CONFIG, CAPACITY_METAPHORS } from '../constants/theme';\nimport { TaskEditModal } from './TaskEditModal';"
  );

  tbContent = tbContent.replace(
    'const [currentTimeMs, setCurrentTimeMs] = useState(Date.now());',
    'const [currentTimeMs, setCurrentTimeMs] = useState(Date.now());\n  const [isEditing, setIsEditing] = useState(false);'
  );

  // Add Recurring badge in statusBadgesRow
  const repeatBadge = `
        {task.repeatInterval && task.repeatInterval !== 'NONE' && (
          <View style={[styles.fixedBadge, { backgroundColor: 'rgba(0,0,0,0.08)' }]}>
            <Text style={[styles.fixedBadgeText, { color: primaryTextColor }]}>
              🔁 {task.repeatInterval === 'DAILY' ? 'Daily Habit' : task.repeatInterval === 'WEEKDAYS' ? 'Mon–Fri' : 'Weekly'}
            </Text>
          </View>
        )}
`;
  tbContent = tbContent.replace(
    '{task.isSurvivalTask && (',
    repeatBadge + '        {task.isSurvivalTask && ('
  );

  // Add Edit button in cardQuickActionsRow
  const editBtn = `
          <TouchableOpacity
            style={[styles.microActionBtn, { borderColor: primaryTextColor }]}
            onPress={() => setIsEditing(true)}
            accessibilityRole="button"
            accessibilityLabel="Edit task details"
          >
            <Text style={[styles.microActionText, { color: primaryTextColor }]}>
              ✏️ Edit
            </Text>
          </TouchableOpacity>
`;
  tbContent = tbContent.replace(
    '<TouchableOpacity\n            style={[styles.microActionBtn, { borderColor: primaryTextColor }]}\n            onPress={() => toggleTaskFixed(task.id)}',
    editBtn + '          <TouchableOpacity\n            style={[styles.microActionBtn, { borderColor: primaryTextColor }]}\n            onPress={() => toggleTaskFixed(task.id)}'
  );

  // Render TaskEditModal before the closing </TouchableOpacity>
  tbContent = tbContent.replace(
    '</TouchableOpacity>\n  );',
    `  <TaskEditModal
        task={task}
        visible={isEditing}
        onClose={() => setIsEditing(false)}
      />
    </TouchableOpacity>
  );`
  );

  fs.writeFileSync(taskBlockPath, tbContent, 'utf8');
  console.log('Successfully patched TaskBlock.tsx with TaskEditModal and Repeat Badge');
}

// 2. Patch UniversalInbox.tsx with Instant Search Filter
const univInboxPath = path.join(__dirname, '../frontend/src/components/UniversalInbox.tsx');
let uiContent = fs.readFileSync(univInboxPath, 'utf8');

if (!uiContent.includes('searchQuery')) {
  uiContent = uiContent.replace(
    "import React from 'react';",
    "import React, { useState } from 'react';\nimport { TextInput } from 'react-native';"
  );

  uiContent = uiContent.replace(
    'const inboxTasks = tasks.filter(\n    (t) => t.startTime === null && (!badDayMode || t.isSurvivalTask)\n  );',
    `const [searchQuery, setSearchQuery] = useState('');
  const inboxTasks = tasks.filter(
    (t) => t.startTime === null && (!badDayMode || t.isSurvivalTask)
  );
  const filteredTasks = inboxTasks.filter((t) =>
    searchQuery.trim() === '' ? true : t.title.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );`
  );

  // Insert search bar right below header
  const searchBarJsx = `
      {inboxTasks.length > 2 && (
        <View style={styles.searchWrap}>
          <TextInput
            style={[
              styles.searchInput,
              {
                backgroundColor: colors.background,
                color: colors.textPrimary,
                borderColor: colors.border
              }
            ]}
            placeholder="🔍 Filter parked tasks..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      )}
`;
  uiContent = uiContent.replace(
    '{/* Unscheduled Inbox Task Cards */}',
    searchBarJsx + '      {/* Unscheduled Inbox Task Cards */}'
  );

  uiContent = uiContent.replace('inboxTasks.map((task) => {', 'filteredTasks.map((task) => {');

  // Add styles for search
  const searchStyles = `
  searchWrap: {
    marginBottom: 10
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13
  },
`;
  uiContent = uiContent.replace('styles = StyleSheet.create({', 'styles = StyleSheet.create({' + searchStyles);

  fs.writeFileSync(univInboxPath, uiContent, 'utf8');
  console.log('Successfully patched UniversalInbox.tsx with Instant Search Filter');
}

// 3. Patch InboxScreen.tsx with Instant Search Filter
const inboxScreenPath = path.join(__dirname, '../frontend/src/screens/InboxScreen.tsx');
let isContent = fs.readFileSync(inboxScreenPath, 'utf8');

if (!isContent.includes('searchQuery')) {
  isContent = isContent.replace(
    "const [newInboxCat, setNewInboxCat] = useState<Category>('ADMIN');",
    "const [newInboxCat, setNewInboxCat] = useState<Category>('ADMIN');\n  const [searchQuery, setSearchQuery] = useState<string>('');"
  );

  isContent = isContent.replace(
    'const inboxTasks = tasks.filter(\n    (t) => t.startTime === null && (!badDayMode || t.isSurvivalTask)\n  );',
    `const inboxTasks = tasks.filter(
    (t) => t.startTime === null && (!badDayMode || t.isSurvivalTask)
  );
  const filteredTasks = inboxTasks.filter((t) =>
    searchQuery.trim() === '' ? true : t.title.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );`
  );

  const searchFilterInput = `
      {/* Search & Filter Bar */}
      {inboxTasks.length > 2 && (
        <View style={[styles.quickAddWrap, { backgroundColor: colors.background, borderColor: colors.border, marginTop: 8 }]}>
          <TextInput
            style={[styles.quickInput, { color: colors.textPrimary }]}
            placeholder="🔍 Filter parked tasks by keyword..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      )}
`;
  isContent = isContent.replace(
    '{/* Task List Container */}',
    searchFilterInput + '\n      {/* Task List Container */}'
  );

  isContent = isContent.replace('inboxTasks.map((task) => {', 'filteredTasks.map((task) => {');

  fs.writeFileSync(inboxScreenPath, isContent, 'utf8');
  console.log('Successfully patched InboxScreen.tsx with Instant Search Filter');
}
