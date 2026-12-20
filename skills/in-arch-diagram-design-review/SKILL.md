---
name: in-arch-diagram-design-review
description: Design-review flow for updating PlantUML diagrams (C4, deployment, use cases, etc.) from documentation such as specs and user scenarios. Updates each diagram in place as a review version - added elements and arrows get a green border/line, removed ones stay in the picture with a red border/line, changed ones get a purple border - so the reviewer sees the whole change on one picture. After the review it finalizes the diagrams - drops everything marked removed and strips all review marks - so only the clean new diagrams remain. Learns from review remarks by recording them in its Lessons learned section. Use when the user asks to adapt, update or redesign diagrams based on specs, requirements or use cases for a new feature. Trigger phrases: "design review", "diagram design review", "adapt diagrams to specs", "update C4 by specs", "redesign diagrams for the feature", "дизайн-ревью диаграмм", "адаптируй диаграммы под ТЗ", "обнови C4 по спецификациям", "перерисуй диаграммы под фичу".
---

# Diagram design review

## Purpose

Update existing PlantUML diagrams to a new target state from the docs and let a human review the change **on the same diagram**, not on an old and a new copy. The flow is **redesign with marks → validate → review → finalize**. During the review the diagram shows the old and the new state together:

| Change | Element (box, person, db, participant, note) | Arrow |
|---|---|---|
| added | green border `#2E7D32` | green line and label |
| removed | red dashed border `#C62828`, kept in the picture | red dashed line and label |
| changed (same element, new text) | purple border `#8E24AA` | label text is updated, no extra colour |
| unchanged | as before | as before |

After the review the diagrams are finalized: removed elements and arrows are deleted, and every review mark is stripped. Only the clean new diagrams remain in the repository.

Never commit anything as part of this flow. Commits need a separate, explicit command from the user.

## Steps

### 1. Collect sources and targets

- **Sources:** documentation the diagrams must reflect, such as specs (`docs/specs/`) and user scenarios (`docs/use-cases/`). Use what the user attached with `@` mentions; ask only if nothing is given.
- **Targets:** the diagram folder(s) or files to update (e.g. `docs/c4/`, `docs/architecture/`).
- Read all sources, all target diagrams, the project's agent rules (`AGENTS.md` / `CLAUDE.md`: architecture and naming rules), and the relevant code to know the current state.
- Do not open secret files (`.env` and similar). Read the template (`.env.example`) to learn the key names.
- Read the **Lessons learned** section below and apply every lesson.
- Before editing, make sure every target diagram has no uncommitted changes (`git status --short <folder>`). If it has, ask the user whether those changes count as the "old" state. The old state is what `git diff` compares against during finalization.

### 2. Redesign the diagrams with review marks

Edit the diagrams **in place**:

- Keep their file names, folders, `!include` style (e.g. the `<C4/...>` stdlib or a remote include), label language and element IDs for elements that survive, so `git diff` stays readable. Do not move files into a new folder structure.
- Diagrams show the **target state** from the docs, even if the code still has the old behavior. Say that in the report.
- For C4 content rules (technology in the tech slot, what counts as a container, ports and the composition root, etc.), follow the `in-arch-c4-diagrams` / `in-arch-deployment-diagram` skills. This skill's placement rules override theirs: keep existing locations.
- Follow the project architecture from its agent rules for components: layers, object names, method signatures.

Mark every difference from the old state:

- **Added** element or arrow: mark it green.
- **Removed** element or arrow: do **not** delete it. Keep it and mark it red. A removed element keeps its arrows, and they are marked red too.
- **Renamed or replaced** element (new id): the old one is red, the new one is green.
- **Changed** element (same id, new description or technology): mark it purple. A changed arrow label gets no colour; list it in the report instead.
- **New diagram files** get no marks: everything in them is new. Name them in the report.

All style definitions for the marks go into one block right after the `!include` lines (or after `@startuml` when there is no include), so finalization can delete it in one piece:

```
' review-marks:begin
...
' review-marks:end
```

#### C4 diagrams

```plantuml
' review-marks:begin
AddElementTag("review_added", $borderColor="#2E7D32", $borderThickness="3", $legendText="added (review)")
AddElementTag("review_removed", $borderColor="#C62828", $borderThickness="3", $borderStyle=DashedLine(), $legendText="removed (review)")
AddElementTag("review_changed", $borderColor="#8E24AA", $borderThickness="3", $legendText="changed (review)")
AddRelTag("review_added", $textColor="#2E7D32", $lineColor="#2E7D32", $lineThickness="2", $legendText="added (review)")
AddRelTag("review_removed", $textColor="#C62828", $lineColor="#C62828", $lineStyle=DashedLine(), $lineThickness="2", $legendText="removed (review)")
' review-marks:end

Container(queue, "Queue", "pgmq", "Holds report jobs", $tags="review_added")
ContainerDb(cache, "Cache", "Redis", "Old rate cache", $tags="review_removed")
Rel(bot, queue, "Enqueues report job", "SQL", $tags="review_added")
Rel(bot, cache, "Reads cached rates", "TCP", $tags="review_removed")
```

- Define only the tags the diagram uses.
- If an element or arrow already has `$tags`, append the review tag with `+`: `$tags="v1+review_added"`. Then check the render: when both tags set the same property (e.g. `$borderColor` of a `port`), C4 does **not** merge them and the review colour is lost. In that case define one combined review tag with a plain name (letters and `_` only; `&` in a tag name breaks styling) that repeats the element's own style with the review border, put it inside the review-marks block, and use it alone: `$tags="port_review_added"`.
- Plain PlantUML arrows (e.g. the UML realization `..|>`) are marked like in sequence diagrams: `a .[#2E7D32,thickness=2].|> b : <color:#2E7D32>implements</color>`.
- A removed `Deployment_Node` / `System_Boundary` with children: tag the node, and also tag every child and every arrow to the children.
- `SHOW_LEGEND()` shows the review tags automatically. Do not add a legend if the diagram had none.

#### Sequence diagrams (use cases, dynamic diagrams without C4)

`participant`/`actor` do not accept `#line:` colours (PlantUML fails with "No such color"), so they get a stereotype:

```plantuml
' review-marks:begin
skinparam participant<<review_added>> {
  BorderColor #2E7D32
  BorderThickness 3
}
skinparam participant<<review_removed>> {
  BorderColor #C62828
  BorderThickness 3
}
skinparam participant<<review_changed>> {
  BorderColor #8E24AA
  BorderThickness 3
}
hide stereotype
' review-marks:end

participant "Queue" as queue <<review_added>>
bot -[#2E7D32,bold]> queue : <color:#2E7D32>Enqueues report job</color>
bot -[#C62828,dashed]> old : <color:#C62828>Old call</color>
bot -[#2E7D32,bold]-> user : <color:#2E7D32>Reply</color>
alt#2E7D32 New branch
note right of bot #line:2E7D32 : New note
note right of bot #line:C62828 : Removed note
```

- For `actor`, `database`, `queue` and other participant kinds, add a `skinparam <kind><<review_...>>` block of the same shape.
- `hide stereotype` hides all stereotypes. If the diagram already shows its own stereotypes, skip `hide stereotype`.
- Arrows: the colour goes inside the arrow (`-[#…]>`, `-[#…]->` for dashed returns), the label goes inside `<color:#…>…</color>`.
- Groups (`alt`, `opt`, `loop`, `group`, `else` branches): an added group gets `alt#2E7D32`, a removed one `alt#C62828`. Mark the messages inside it as well.
- Notes: `#line:<colour>` after the note position.

#### Other PlantUML diagrams

Apply the same idea with the syntax the diagram type supports: border (`#line:` or a stereotype with `skinparam`), arrow colour `-[#…]->`, label `<color:#…>`. Verify the result in step 3 by looking at the rendered PNG.

### 3. Validate syntax and the marks

Render every changed or new diagram to PNG in the session scratchpad (or another temp dir), never in the repo:

```bash
S=<scratchpad>/diagram-check && mkdir -p "$S" \
  && plantuml -tpng -failfast2 -o "$S" <folder>/*.puml && echo RENDER_OK
```

- Fix and re-render until all files pass.
- Open the PNGs of the marked diagrams and check that every mark is visible: green and red borders, coloured arrows and labels. A tag that renders without colour is a mistake.
- Delete `$S` afterwards.

### 4. Hand over for design review

Report to the user:

- the list of marked diagrams to open (the `.puml` files themselves, e.g. in the IDE preview), and the colour legend: green added, red removed, purple changed;
- new diagram files (no marks);
- a per-diagram summary of what changed, including changed arrow labels that have no colour;
- decisions the user may want to change (language, where logic sits, target state vs. current code);
- that nothing is committed and the marks will be removed at finalization.

### 5. Review loop

For each remark or correction from the user:

1. Apply it to the diagrams and keep the marks correct: an element that turns out not to change loses its mark; something newly dropped is kept and marked red. Keep related wording consistent across all levels (e.g. a renamed component is also renamed in container-level descriptions).
2. Re-run step 3 for the changed files.
3. **Decide whether the remark is a lesson.** It is a lesson when it would apply again to the next feature's design, not only to this one: a naming convention, a consistency rule between docs and diagrams, a recurring modelling mistake, a preference about the flow itself. It is not a lesson when it is a one-off fact about this feature or about one project only.
4. If it is a lesson, record it in **Lessons learned** in the same turn: one bullet with the rule, a short *Why*, and the example from the review. Merge with an existing bullet instead of duplicating it.
   - This skill is a team skill: its source of truth is `skills/in-arch-diagram-design-review/SKILL.md` in the `skills-and-agents` repo, and the installed copy (`~/.<tool>/skills/…`) is overwritten by the next `/in-sync-skills`. Write the lesson into the repo source; if you do not know where the repo is checked out, ask the user for the path. Also write it into the installed copy so it applies for the rest of this session.
   - A lesson about one project's own conventions belongs in that project's docs or agent rules, not here.
   - Tell the user where you added it and that the repo change needs a commit and a re-sync.

### 6. Finalize after the review

When the user says the review is done (or asks to remove the marks):

1. In every marked diagram:
   - delete each element, arrow, group, note and message marked **removed**, including the children of a removed node;
   - strip the marks from **added** and **changed** items: the `review_*` tag (and the `+` before it), a combined review tag replaced by the element's own tag (`port_review_added` → `port`), the `<<review_*>>` stereotype, the arrow colour `[#…]`, the `<color:#…>` wrapper, `#line:…` on notes, `#…` after group keywords;
   - delete the `' review-marks:begin` … `' review-marks:end` block.
2. Check that no marks are left:

   ```bash
   grep -rnE "review_|review-marks|2E7D32|C62828|8E24AA" <folder>
   ```

   The output must be empty.
3. Re-run step 3 for all finalized diagrams.
4. Show `git diff --stat <folder>` and confirm that the diff contains only the intended diagram changes. Do not commit.

## Lessons learned

Rules collected from past design reviews. Apply all of them in every run.

- **One diagram with colour marks, not before/after copies.** Show the change on the diagram itself: green for added, red for removed, purple for changed, for elements and arrows alike. Do not create `.before.svg` / `.before.puml` copies.
  *Why:* the reviewer found comparing two separate pictures inconvenient and asked to see old and new on the same diagram.
- **Changed is purple, never orange.** Keep the "changed" colour far from red and green: purple `#8E24AA`.
  *Why:* the reviewer could hardly tell an orange "changed" border from the red "removed" one.
- **Use case names follow the scenario file names.** When the project keeps one file per user scenario (e.g. `docs/use-cases/user/uc-<name>.puml`), the use case component is named after it: `uc-<name>.puml` → `<camelCaseName>UseCase`. Use the same wording on other levels too.
  *Why:* the reviewer asked to rename `defaultReplyUseCase` because `uc-unrecognized-message.puml` defines the scenario. The correct name was `unrecognizedMessageUseCase`, and the container diagram had to say "unrecognized message" instead of "default reply".
- **Split a crowded component diagram by scenario.** When a component diagram gets hard to read because many arrows run to shared elements (an API client, the router, the config), keep the existing component file as an overview (skeleton, no per-use-case details, shared links collapsed into a note) and add one file per scenario next to it (`<component-file>-<scenario>.puml`), grouping scenarios with the same structure into one file. Element names and ids stay identical across all of them.
  *Why:* after adding presenters a single diagram had about 40 arrows and the reviewer could not tell which component addresses whom. The split was 1 overview + 3 scenario files.
- **Ports and the composition root appear on C3 only when a port has several production implementations.** With one implementation, do not draw the port, the composition root or `implements`: the use case calls the adapter with a plain `Rel`, and the port is mentioned only in text. With several (chosen by env/flag at startup, switched at runtime, or working together; test fakes do not count), draw the port as an abstraction, every implementation with the realization arrow `..|>`, and the composition root with the selection condition on its arrows. Full rule and styling: `in-arch-c4-diagrams`, section "Inversion of control on C3".
  *Why:* the reviewer decided that a port with a single adapter and its wiring by the composition root are code-level noise on C3, and that when a port is drawn, a plain `Rel` "implements" from the adapter reads as a call.
