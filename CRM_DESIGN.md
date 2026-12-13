# CI Church CRM · Option 1 light design

Approved by the owner on December 12, 2026: the first displayed light proposal, with a forest sidebar and detailed volunteer table. No dark content theme. No login; device-local fictional test mode remains required.

This design applies only to `/crm` and its local people/follow-up views. ChurchCareHub's authenticated shell keeps its existing design and permissions.

## Visual language

- Background: warm light neutral `#f7f7f3`, continuous white work surface.
- Navigation/actions: deep evergreen `#103d2c`; sidebar active item `#2d5943`.
- Identity/current state: restrained gold `#f1c944`; selection wash `#fbf3d8`.
- Text: dark green ink `#20332b`, muted `#5c6b64`; fine rules `#dce2dc`.
- Font: existing self-hosted Plus Jakarta Sans. Desktop page heading 44px; selected ministry 29px; roster body 16px, headers 15px. Smaller responsive sizes are explicit.
- Controls: restrained 6px corners, no decorative lift or gradients. Native semantic controls and visible gold focus outline.

## Composition

A 256px desktop forest sidebar carries Ministries, People and Follow-up. A compact top utility row contains the breadcrumb, local-test disclosure and reset. The main ministry view joins a 260px index to the selected team's details, roster table and recent activity. New/archived ministry tools are retained without competing with Add volunteer.

The compact test disclosure explains that data is fictional and saved only in this browser or EXE. It replaces the oversized warning banner while keeping the data boundary clear. Sidebar profile copy also says the records are fictional and device-local.

At narrow widths, navigation becomes a closable drawer; ministry choices stack above details; roster cells become clearly labelled person rows. The People view switches between members and visitors, and direct care links stay in local test mode. Existing user test records are never rewritten merely to match a mockup.

Selected visual and comparison evidence are retained in the delivery workspace under `design-proposals/selected-option-1.png` and `evidence/redesign-option-1/`. The scoped final QA is `design-qa.md` in that workspace. The active styling is `src/sanctuary.css`; original ChurchCareHub styles remain scoped away from this shell.
