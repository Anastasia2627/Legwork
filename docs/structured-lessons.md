# Structured private lessons

This is an additive classroom migration. Existing lesson IDs, enrollment, pricing, progress, homework, PDF attachments and the legacy single video remain unchanged.

## Staff workflow

1. Open Admin Studio and find **Lesson content**.
2. Select the existing lesson or first create the correct draft lesson using the regular lesson editor. Verify the lesson's course and title before entering any material. Do not reuse an ID belonging to a different sold lesson.
3. Choose the curriculum section (Prestart, Tutorial program or Unassigned).
4. Add introduction, preparation and recap, one or more main tutorials, homework instructions and examples, and closing text/videos. Video rows can be added, removed and reordered.
5. Optionally open **Import private lesson content** and select a local JSON file using the schema below. Choose a source lesson, load it into the selected lesson's editor and inspect every field. The import only fills unsaved fields. It does not create lessons or publish drafts.
6. Save the content. The server verifies the selected lesson, validates HTTPS YouTube URLs, limits input size and rejects an outdated revision (409). For a published lesson, saving makes the new content available immediately to authorized students; review it first.
7. Use the existing lesson publication controls for drafts, then check the classroom with an eligible student account.

### Import all first-time lesson content together

Under **Import private lesson content**, open **Review and import multiple lessons**. Select the course, review exact title matches, and manually choose targets when titles differ. Check only intended targets. Duplicate targets and already-filled structured lessons are blocked. Select at most 25 lessons and keep the request below 90 KB. For existing published lessons, explicitly confirm that enrolled students will see the changes immediately. The server validates and saves the complete batch atomically, or saves nothing. Review imported lessons before enabling sales; this operation does not publish drafts or change prices.

The source export is intentionally not committed: it includes paid videos. Keep the file in private storage; never copy it into public/ or preview/. The supplied main-program export includes 17 lessons; the full Prestart material is separate. The free preview is a copy of lesson 8 in the source, but creation/exclusion from progress is not automated in this migration.

## Import schema

```json
{
  "schema": "legwork-lesson-content-v1",
  "lessons": [
    {
      "title": "Example lesson",
      "content": {
        "group": "tutorial",
        "intro": "Introduction",
        "intro_videos": [],
        "preparation_notes": "",
        "preparation": [],
        "tutorial_notes": "",
        "tutorials": [],
        "homework": "Practice instructions",
        "examples": [],
        "closing": "",
        "closing_videos": []
      }
    }
  ]
}
```

A video entry has the shape `{"title":"Video title","url":"https://youtu.be/abcdefghijk"}` (dummy ID, not a published lesson). Up to twelve videos per section, 48,000 JSON characters per lesson. Text is rendered as plain text; existing YouTube URLs cannot be made unextractable for authorized viewers. Any imported historic Telegram, social media or external-resource instructions must be reviewed before publication.

## Storage and access

`lesson_content` is a separate SQLite table with a foreign key to the lesson and a revision counter. Both Node and Cloudflare use the same route registration. No private structured URLs are added to the public catalog, public course page or other syllabus entries. The current lesson API returns its content only after the existing entitlement check; admin reads/writes require administrator authorization. The portable backup dynamically enumerates this table along with other allowed application tables. A backup made before the migration does not contain the new data.

Run `npm test`, `npm run test:e2e` and `npm run cloudflare:check` before merging. Check the private lesson on a narrow viewport, test an unauthorized account and verify a recovery backup after deployment. The repository contains only synthetic test videos.
