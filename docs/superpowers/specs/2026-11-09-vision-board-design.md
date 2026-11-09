# Feature Implementation: Shared Vision Board

Implement a new **Shared Vision Board** feature in the existing application.

This is a collaborative, emotionally meaningful space for two people to collect and organise their dreams, future plans, photographs, memories, and experiences they want to share together.

It should feel like a beautiful shared digital scrapbook, not a productivity application.

## 1. First: Inspect the Existing Project

Before writing code:

1. Read `CLAUDE.md` completely.
2. Inspect the existing application architecture, routing, navigation, components, database schema, Supabase configuration, authentication and access-control policies.
3. Understand how the existing Letters feature works, particularly:
   - Home screen layout.
   - Shared relationship/bond access.
   - 30-second polling mechanism.
   - Past Chapters behaviour.
   - Existing design system and component conventions.
4. Inspect existing database migrations and seed/mock data.
5. Identify reusable components and patterns.

Do not rewrite or unnecessarily refactor existing functionality.

**Existing project rules are mandatory.** All instructions in `CLAUDE.md` take precedence over generic implementation preferences.

Letters must remain the application's home screen. The Vision Board must have its own navigation entry.

## 2. Product and Design Direction

Build a hybrid of:
- Pinterest-style visual gallery.
- Minimalist digital scrapbook.
- Editorial moodboard.

The board should feel:
- Warm and intimate.
- Nostalgic and timeless.
- Visually expressive.
- Calm and uncluttered.
- Personal rather than corporate.

Avoid:
- Kanban layouts.
- Productivity dashboards.
- Progress bars and completion percentages.
- Gamification, streaks and achievements.
- Excessive gradients, shadows and animations.
- Cartoonish hearts and childish decorations.
- Excessive toolbars and buttons.
- Generic AI-generated UI aesthetics.

Use the existing project's exact colour palette, typography and design conventions. Do not introduce a new design system.

## 3. Board Structure

Implement one fully shared board per relationship/bond.

Both partners:
- See all content.
- Can create and manage sections.
- Can add and manage items.
- Can reorder sections.
- Can reorder items within sections.

There are no private boards or private items.

The board should contain named sections with responsive visual card layouts.

Suggested initial sections:
- Places to Go
- Our Future Home
- Things to Experience
- Little Dreams

These are suggestions, not hardcoded restrictions. Users must be able to create, rename, reorder and delete sections.

New items should appear at the beginning of their section by default.

Support a responsive masonry-like or balanced grid layout where appropriate. Prioritise visual consistency and avoid layout instability.

## 4. Content Types

Implement the following item types.

### A. Photo

Fields:
- Image URL/storage path.
- Optional caption.
- Optional longer description.
- Creator.
- Created timestamp.
- Updated timestamp.

Display the photograph prominently with its caption when available.

### B. Note

Fields:
- Title (optional).
- Content (up to 5,000 characters).
- Creator.
- Created timestamp.
- Updated timestamp.

Support multiline text and longer paragraphs. Cards should have sensible previews, with a detail view or modal for longer content.

### C. Goal

Fields:
- Title.
- Description (optional).
- Optional target date.
- Completion status.
- Creator.
- Created timestamp.
- Updated timestamp.

Goals can be marked complete or incomplete by either partner.

Keep the presentation gentle. Do not introduce progress dashboards or percentage-based tracking.

### D. Heading

A visual section heading or divider used to organise content within a section.

Keep this lightweight. Do not overcomplicate the data model.

### E. Link

Fields:
- URL.
- Title.
- Optional description.
- Creator.
- Created timestamp.

Validate URLs and display them as clickable cards.

### F. Date / Milestone

Fields:
- Title.
- Date.
- Optional description.
- Creator.
- Created timestamp.

Use an appropriate date presentation.

## 5. Image Upload and Storage

Use Supabase Storage.

Requirements:

1. Compress images before uploading.
2. Prefer WebP output where browser support permits.
3. Maximum original upload size: 10 MB.
4. Target compressed image size: 300–500 KB.
5. Maximum dimensions: 1920px on the longest edge.
6. Generate appropriately sized thumbnails where practical.
7. Validate file types and sizes.
8. Show upload progress and useful error states.
9. Avoid storing image binaries directly in PostgreSQL.
10. Store storage paths and relevant metadata in the database.

Use the existing Supabase Storage conventions and configuration.

Keep the implementation within Supabase's free-tier constraints. Avoid unnecessary duplicate uploads and excessive storage transformations.

Ensure storage access follows the same relationship-level access rules as the database.

## 6. Collaboration and Editing

The board is completely collaborative.

Either partner can:
- Create any item.
- Edit any item, including items created by the other person.
- Delete any item, including items created by the other person.
- Create, edit, reorder and delete sections.
- Reorder items.

Maintain original creator attribution.

Every item should display subtle metadata:
- Who added it.
- When it was added.
- When it was last edited, when applicable.

### Deletion behaviour

Implement soft deletion where consistent with the existing architecture.

- Show a confirmation before deleting.
- Provide a short undo opportunity.
- Ensure deleted items are excluded from normal board views.
- Ensure restoration is possible during the undo period.
- Do not permanently delete uploaded storage objects prematurely.

Do not introduce unnecessary revision-history infrastructure.

## 7. Real-time Updates

Follow the existing Letters feature's 30-second polling mechanism.

The board should:
- Refresh when the other partner adds content.
- Reflect edits and deletions.
- Avoid unnecessary full-page reloads.
- Avoid duplicate requests.
- Clean up polling when the board is unmounted or inactive.

Add a subtle toast when the other partner adds a new item.

Do not show notifications for the current user's own actions.

Clicking the toast should navigate to or highlight the newly added item.

Do not introduce a separate notification system or paid infrastructure.

## 8. Relationship Lifecycle: Past Chapters

When a relationship/bond ends, the Vision Board should move into the existing Past Chapters experience, following the same lifecycle conventions as Letters.

Requirements:
- Preserve sections and their ordering.
- Preserve all items.
- Preserve photographs and captions.
- Preserve creator attribution and timestamps.
- Make archived boards read-only.
- Do not automatically delete archived content.

Reuse existing Past Chapters architecture rather than creating a parallel archival system.

## 9. Responsive Design

The feature must work exceptionally well on:

- Mobile phones.
- iPads and tablets.
- Desktop and laptop screens.

Mobile:
- Single or two-column visual layout depending on available width.
- Comfortable touch targets.
- Easy image uploads from the device.
- Bottom sheets or appropriately sized modals.
- No horizontal overflow.
- Editing controls accessible without clutter.

Tablet:
- Balanced two- or three-column layout.
- Comfortable spacing.
- Support touch interactions.

Desktop:
- Three- or four-column responsive gallery.
- Good use of available space.
- Comfortable reading widths.
- Keyboard-accessible interactions.

Do not simply shrink the desktop layout for mobile. Design each breakpoint intentionally.

## 10. Database and Access Control

Follow existing database conventions.

Before implementing migrations:
1. Inspect existing relationship and user tables.
2. Inspect how Letters associate content with a bond.
3. Reuse the existing relationship model.
4. Design the smallest sensible schema.

Potential entities:
- Vision board sections.
- Vision board items.

You may adapt this structure to the existing architecture.

Important requirements:
- Every record must be associated with the correct relationship/bond.
- Both authorised partners must be able to access shared content.
- Users outside the relationship must not access its records.
- Apply proper PostgreSQL Row Level Security policies.
- Apply equivalent access control to Supabase Storage.
- Do not rely exclusively on frontend checks.
- Prevent unauthorised cross-bond reads, writes and deletes.
- Add sensible indexes and foreign-key constraints.
- Ensure ordering is persisted.

All database scripts and migrations must be safe to re-run wherever the existing project conventions require it.

The mock data must accurately reflect the real database schema. Do not create mock-only fields or relationships.

## 11. Testing

Follow `CLAUDE.md`.

Tests should focus on logic rather than superficial UI snapshots.

Prioritise:
- Item validation.
- Image compression constraints.
- Section and item ordering.
- Goal completion.
- Soft deletion and restoration.
- Relationship access-control logic.
- Archived board read-only behaviour.
- Polling/update deduplication where applicable.

Do not add unnecessary tests for static presentation components.

Run the existing relevant checks and tests.

## 12. Implementation Quality

Keep the implementation maintainable.

- Reuse existing components.
- Keep components reasonably small.
- Separate data-access logic from presentation.
- Follow existing TypeScript conventions.
- Handle loading, empty, error and upload states.
- Avoid unnecessary dependencies.
- Avoid unnecessary abstractions.
- Do not break existing Letters functionality.
- Do not alter unrelated application features.

Pay particular attention to accessibility, keyboard navigation and touch interactions.

## 13. Suggested User Experience

The board's empty state should feel inviting rather than instructional.

Example:

"There's so much waiting for us."

"Start collecting the little things you'd love to experience together."

Provide one obvious action to add the first item.

Adding content should be simple:
1. Click/tap an unobtrusive Add button.
2. Choose a content type.
3. Fill in the relevant details.
4. Preview where appropriate.
5. Save.

Use contextual editing controls rather than displaying numerous buttons on every card.

Keep the main board visually focused on the content itself.

## 14. Deliverables

Implement the complete feature, not just a mockup.

When finished, provide:

1. Summary of implemented functionality.
2. Files created and modified.
3. Database migrations and RLS policies.
4. Supabase Storage configuration/policies.
5. New routes and navigation changes.
6. Components and composables introduced.
7. Tests executed and their results.
8. Any manual Supabase configuration required.
9. Any known limitations or remaining tasks.

## 15. Execution Instructions

Work in logical phases:

Phase 1: Project inspection and implementation plan.

Phase 2: Database schema, migrations and RLS policies.

Phase 3: Storage and image-compression workflow.

Phase 4: Core data-access and collaboration logic.

Phase 5: Board interface, sections and content cards.

Phase 6: Responsive layouts and interactions.

Phase 7: Polling, toasts and Past Chapters integration.

Phase 8: Testing, validation and polish.

You may proceed through these phases without requesting approval for every implementation decision.

However:
- Do not make destructive changes.
- Do not modify unrelated features.
- Do not invent existing schema details.
- Do not bypass existing security conventions.
- If an architectural conflict arises, explain it before making a potentially breaking decision.

**Final design principle:**

This is not another task manager. It is a shared space for two people to slowly build a picture of the life they hope to experience together.

Make it feel like somewhere they would genuinely enjoy returning to.
---

## 16. Decisions settled before planning (2026-11-09)

Settled in conversation after this document was written. Where this section
and the sections above disagree, this section wins.

**Decided by the owner**

- **Reordering uses `@dnd-kit`.** Drag-and-drop for both sections and items,
  on touch and pointer, with dnd-kit's keyboard sensor for accessibility. This
  is the one new runtime dependency the feature adds.
- **`CLAUDE.md`'s workflow governs execution.** Section 15 allows proceeding
  without approval. `CLAUDE.md` requires a reviewed plan and a review after
  each task, and section 1 says `CLAUDE.md` takes precedence.

**The builder's calls** (agreed in conversation; each one is open to revision)

1. **Storage.** The project has no Storage yet, so there are no conventions
   to follow. The SQL creates one private bucket and its `storage.objects`
   policies, idempotently, in the same scripts as everything else. Paths are
   `<bond_id>/<item_id>/full.webp` and `.../thumb.webp`. Either member of a
   bond, open or ended, may read that bond's objects. Only members of the
   OPEN bond may write. Images are served through long-lived signed URLs so
   the browser cache holds them and egress stays low.
2. **Thumbnails** are made in the browser at upload: a full image (≤1920px
   long edge) and a ~600px card thumbnail. Supabase image transformations
   are not on the free tier.
3. **Link cards** show the title and the domain, with no fetched preview
   image. Fetching one needs server-side code, which this project does not
   have.
4. **Suggested sections** (section 3) are seeded once, the first time a bond's
   board is opened, by an idempotent database function. A board whose
   sections were all deleted is not re-seeded.
5. **No bond, no board.** An unbonded user sees an inviting empty state saying
   the board begins once they are connected. There is no "held" board.
6. **Deletion.** A confirm, then an undo toast. Deleting a section
   soft-deletes its items with it, and the confirm says how many. Storage
   objects for items soft-deleted more than a few days earlier are removed
   by the client the next time either member opens the board, because there
   is no server-side scheduler.
7. **Concurrent edits.** Last write wins. There is no locking and no merge.
8. **Past chapters.** An ended chapter shows its board read-only alongside its
   letters. A new bond starts with a fresh, empty board.
9. **Account deletion.** Creator attribution survives. The creator's name is
   frozen onto the item, as letters already do with `sender_name`.
10. **The mock** implements Storage in memory (object URLs), so the app is
    fully usable on mock data. The mock must also reimplement every rule the
    RLS and storage policies enforce, per `CLAUDE.md`.
