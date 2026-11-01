with open('frontend/src/store/useCapacityStore.ts', 'r', encoding='utf-8') as f:
    text = f.read()

target = "statusBanner: `Ambient Sound: ${soundNames[sound] || sound}`"
replacement = "statusBanner: 'Focus Sound: ' + (soundNames[sound] || sound)"

assert target in text, 'target string not found'
text = text.replace(target, replacement)
with open('frontend/src/store/useCapacityStore.ts', 'w', encoding='utf-8') as f:
    f.write(text)
print('Replaced string safely')
