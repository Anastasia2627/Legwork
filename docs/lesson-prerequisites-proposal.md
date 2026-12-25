# Optional teacher-approved lesson preparation references

This experiment adds presentation-only support for an optional public lesson field, `prerequisite_ids`, containing up to three existing public lesson IDs explicitly chosen and approved by the teacher. The current production API does not supply the field. No database migration, owner UI, production value or recommendation algorithm is included.

- The field must be authoritatively provided by the school's approved content workflow before production display. Do not automatically infer links from titles, levels, tags, equipment or purchase history.
- References are deduplicated; self-links, missing, unready, unpublished and separately unavailable lessons are omitted. No customer records, private lesson streams, playback identifiers or protected resources are used.
- The display is a compact “Suggested preparation” link list on the public lesson detail, distinct from generic related lessons. It is absent when no validated IDs remain. Links use the existing public lesson landing route; no purchase, enrollment, price or access policy is changed.
- This is advice from the teacher, not a safety certification, skill gate, mandatory purchase, medical advice or statement that exercise is appropriate for every learner.
- Before any backend field or authoring workflow is added, the school owner should confirm whether this label, maximum count and explicit review workflow fit the actual course design.
- Unit and browser fixtures in this branch use synthetic IDs only. 
