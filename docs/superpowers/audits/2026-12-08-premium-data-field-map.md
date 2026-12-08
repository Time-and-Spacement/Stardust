# Stardust Premium data-field map

**Date:** 2026-12-08  
**Source inspected:** index.html on main (blob SHA 2e51af6149f255b3a30b2f53c95beb4357c6be89).  
**Status:** Repository-side map, not yet approved as a final database protection allowlist. Live schema and actual user payloads have not been inspected.

## 1. Confirmed fields in the stardust_data JSON

| Feature / data | Confirmed field or storage key | Observed behavior | Access classification to implement |
|---|---|---|---|
| Emotion tracker | moodEntries | Daily entries contain date, selected emotions/states, mood/body/mental scales, and note. | Premium. Preserve entries on downgrade; block new edits while Free. |
| Notes and blog entries | thoughts | One array stores entries with a collection value. Base notes and blog entries share this array. | Mixed: base notes Free; entries with collection "Мой блог" Premium. Never protect or strip the entire array. |
| Blog attachment metadata | thoughts[*].files | File IDs and metadata are stored with thought entries. Actual blobs live in IndexedDB StardustThoughtMedia / files, then sync through stardust-files. | Premium only when attached to a blog entry. Must protect metadata and associated Storage objects together. |
| User-created note categories | thoughtTypes | Array of categories added by the user. The current source's built-in categories are "Мысли", "Цитаты", "Фразы", "Слова", and "Темы для размышлений". | Premium for user-created categories; preserve names and their notes on downgrade. |
| Note-category order | thoughtTypeOrder, thoughtTypeOrderUpdatedAt | Custom order is persisted in the main data object; order applies to category buttons. | Mixed preference. Keep base-category ordering/editing Free; retain Premium category ordering without deleting it. |
| Additional lists | futureLists, deletedFutureListIds | User-created future lists are persisted in the main data object; deletion tombstones are also stored. | Premium for additional lists. Preserve lists and tombstones on downgrade. |
| Multiple study languages | enabledLanguages, activeLanguage, languageWords | English uses words; additional language vocabularies are held in languageWords. Supported additional language codes are normalized in the client. | Free keeps one study language. Preserve all other language data and preferences, but make extra languages inaccessible while Free. |
| Core English word cards | words | Default English vocabulary and card state. | Free. Do not gate this field. |
| Focus sessions and history | focus | Focus session history used by focus statistics. | Core focus history remains Free; advanced statistics are a UI/feature entitlement, not a reason to block this underlying history. |
| Personal Focus audio | IndexedDB StardustMusic / audio; entries are marked source: 'focus-loop' | Audio blobs and metadata are stored in the shared music IndexedDB store. The cloud asset manifest currently uploads music entries under kind: 'music'. | Premium for focus-loop uploads only. Ordinary user-added songs remain Free. This is outside the stardust_data JSON trigger and needs a separate server-side Storage/upload authorization design. |

## 2. Confirmed local-only preferences and media stores

| Key / store | Current behavior | Implication |
|---|---|---|
| stardustVisualTheme | Site-only localStorage preference; currently accepts cosmic-dark, cosmic-bright, nature-dark, nature-bright. The current boot default is cosmic-dark. | Theme choice is not currently included in the cloud preference manifest. The agreed Free default is a light cosmic theme, which differs from the current source default; resolve this intentionally during website implementation. |
| stardust_stars_enabled, stardust_celestial_effect, stardust_nature_effect | Local visual-effect preferences; some preferences are included in cloud sync, while stardustVisualTheme is not. | Treat as appearance preferences; do not assume they are already cross-device or Premium-protected. |
| StardustThoughtMedia / files | IndexedDB binary store for Thoughts/Blog attachments. | Blob ownership and access need to follow the classification of the parent entry. |
| StardustMusic / audio | IndexedDB store for music tracks and Focus-loop audio. Cloud sync uploads entries from this store. | Must distinguish source: 'focus-loop' from ordinary music; blanket-blocking the store would break Free music use. |
| __stardustCloudAssets | Internal manifest stored in the cloud row's data JSON. Contains asset IDs, kind, paths, size/type, and music metadata. | Protect asset manifest entries consistently with their parent feature; do not discard unrelated Free assets. |
| __stardustPrefs | Internal cloud preference envelope. Current code syncs stardust_last_music, stardust_stars_enabled, stardust_celestial_effect, and stardust_focus_session. | This is not a complete list of all local preferences. |

## 3. Important mixed-data constraints

1. thoughts is a mixed collection. A trigger that blocks the whole key would break Free notes. Protection must be record-aware and preserve the server's Premium records when a Free client submits stale local data.
2. thoughtTypes contains user-created categories, while the base categories are hard-coded in the current client. The agreed Free category set discussed for monetization does not exactly match the current source list. Do not silently change the product definition; reconcile the intended base categories before coding category filters.
3. futureLists is distinct from core task/habit lists and can be gated separately.
4. languageWords is keyed by language. Free access should not delete non-English vocabularies; it should restrict which languages can be actively used.
5. Focus-loop audio and ordinary songs share one IndexedDB store and the same cloud asset kind. A blanket restriction on all music assets would violate the Free song-library decision.
6. Theme selection is currently local-only and defaults to cosmic-dark; the agreed Free base is a light cosmic theme. Theme entitlement and cross-device preference handling need explicit implementation.
7. The diary name appears in an early boot-data presence check, but no active data.diary read/write path was found in the inspected source. Do not treat it as the current blog storage field without further evidence.
8. The health field appears in boot/data-presence checks; it was not classified as Premium because the approved feature matrix does not identify it as a Premium-only feature.

## 4. Other persisted data keys observed

The main data object also uses or initializes these keys, which must remain untouched unless a separate feature mapping proves otherwise:

tasks, untimedTasks, words, focus, thoughts, ideas, habits, wishes, projects, moodEntries, health, recentActivities, recurringTemplates, bonusDays, bonusDayState, habitRewards, focusCategories, thoughtTypes, thoughtTypeOrder, deletedTaskIds, deletedTaskRefs, deletedTaskKeys, deletedUntimedTaskIds, deletedIdeaIds, deletedThoughtIds, deletedProjectIds, deletedRecurringTemplateIds, deletedWishIds, deletedHabitIds, deletedHabitRecords, futureLists, deletedFutureListIds, pointEvents, readerDocument, languageWords, enabledLanguages, activeLanguage, points, and pointsBase.

## 5. Required follow-up before database guard implementation

- Inspect representative sanitized stardust_data.data rows or a staging copy to confirm actual historical shapes and legacy values.
- Inspect the complete media manifest and Storage object paths, including old entries that predate source: 'focus-loop'.
- Confirm the exact base note categories that should remain Free.
- Design and test a record-aware JSON guard plus a separate media-upload/Storage guard.
- Preserve the existing compare-and-swap update behavior in saveCloud().
