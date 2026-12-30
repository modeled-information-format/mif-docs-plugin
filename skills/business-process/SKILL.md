---
name: business-process
description: Write a readable business process document or standard operating procedure (SOP) that says who does what, in which order, how each decision is made, and what happens when things go differently, from notes, interviews, or an existing draft. Use whenever someone wants to write down, document, standardize, or hand over how people do recurring work, such as handling a return, approving a request, onboarding someone, or closing a till, even if they only say "write up how we do X". It marks everything that the source does not say as an open point and never invents it. Not for one firing alert (use sre-runbook), for coordinating a class of incidents (use playbook), or for telling a reader how to do a single task with a product (use diataxis-how-to).
---

# business-process

Produces one of two documents about recurring work that people do:

| Form | Use it when | Reader |
| --- | --- | --- |
| **Process document** | Several roles hand work to each other | Everyone in the process, and whoever is responsible for it |
| **SOP** | One role does one task, and each step has to be done the same way | The person who does the task |

If the request does not say which one, count the roles: more than one makes it a
process document. A process document can link to the SOPs for its steps.

## Write only what the source says

People follow this document, and others are judged by it. A plausible invention, such
as an approver, a limit, or a deadline, becomes a rule that nobody made. The reader
cannot tell it from the real ones. So a visible gap is worth more than a smooth text.

- **Take each fact from the source**: the user's words, their files, and their answers.
  This covers names, roles, limits, times, systems, and the order of steps.
- **Mark what is missing where it is missing**, as `**Open point 1:** nobody has said who
  approves this`. Give each a number, and list them all under *Open points*. Never
  write a likely answer into the text in place of the mark.
- **Check these every time**, because sources often leave them out: the person or role
  responsible for the process, who does each step, what starts it, the exact condition
  of each decision, what happens on every outcome, and who may make an exception.
- **Mark a gap where it matters**: where the reader cannot act without the answer, or where two
  people would act differently. Leave out details that nobody needs, such as the job title of
  someone who is named, and join questions that one answer settles. Twenty small questions hide
  the three that count.
- **An unclear step stays unclear.** Quote the source's words and say what they leave
  open. Do not turn "sort it out with the office" into a procedure.
- **Where sources disagree, give both versions** with who said which, as an open point.
  Do not choose one, average them, or take the later one.
- **Keep the order that the source gives.** If it does not say whether two steps depend on
  each other, that is an open point.
- **Keep your own ideas out of the document.** Improvements go in your reply, named as
  suggestions.

Write the document even when much is open. Do not hold it back to ask questions first: the
open points are your questions. If hardly anything is known, a short document that is
mostly open points is the right result.

## Pattern

Use these headings, in this order. Leave a section out only where the table allows it.

| Section | What it holds | Process document | SOP |
| --- | --- | --- | --- |
| **Purpose and scope** | What the process is for, where it starts and ends, what it does not cover, and who is responsible for it | Yes | Yes |
| **Process at a glance** | A small Mermaid flowchart of the steps and decisions. It shows nothing that the text does not say | Yes | Optional |
| **Roles** | Each role, what it does here, and what it may decide | Yes | The one role, and what it must know or be allowed to do |
| **Before you start** | What starts the work, what is needed, and what it produces | Yes | Yes, with tools and materials |
| **Steps** | Numbered steps | Yes | Yes |
| **Decisions** | Each decision with its condition and every outcome | Yes | If there are any |
| **Exceptions** | What is done when the normal way does not work, and who may allow it | Yes | Yes |
| **Records** | What is written down, where, and for how long | Yes | Yes |
| **Open points** | Each gap, its place, and what has to be answered | Yes | Yes |

**Steps.** Start each one with the role in bold, then a verb: "**Desk volunteer** writes the
damage on a red tag." An SOP has one role, so its steps start with the verb. One step is
one action by one role, and it says what the result is. In an SOP, that result is what the
person can see before going on: "The lamp turns green." A warning stands before the step
it is about, not after it.

**Decisions.** Give the condition so that two people would decide the same way: a value with
its unit, or a yes-or-no question. Give each outcome the step that follows it. "If it is
expensive" is an open point, not a condition.

**Open points.** Use a table with the number, the place, and the question. If there is
nothing open, write "None: the source answers every question above." Check that before you
write it.

## A draft until the people who do the work confirm it

Say under the title that the document is a draft and what it is based on. Approval, an
effective date, and a review date are facts about the organization: give them only if the
source does.

## MIF frontmatter

`type: procedural`. Reach the highest level that the source supports, and do not fill a field
with a guess to get there. Level 3 needs `temporal.validFrom`, the day since when the work is
done this way. Many sources do not say it. Then level 2 is the right result: leave out
`validFrom` alone. Level 2 needs `modified`, `namespace`, and `temporal` with `recordedAt`.
Check it with `mif-validate --level 2`.

The templates show the levels:

- `templates/good-l1.md` is the floor: `id`, `type`, and `created`. Check it with
  `mif-validate --level 1`.
- `templates/good.md` (process document) and `templates/good-sop.md` (SOP) are level 3. They
  add `namespace`, `temporal`, `provenance`, the document type `process-document`, and a
  link between the two. Check them with `mif-validate --level 3`.
- `templates/bad.md` shows what goes wrong: invented rules, steps without a role, and
  conditions that nobody can apply.

Frontmatter is part of the document, so the rule about facts holds there too. `created` is
the day of writing. `provenance.trustLevel` is `user_stated` for what the user said, and not
`verified` unless someone checked it. Link only to documents that exist.

## Before you hand it over

1. Go through each name, number, role, and deadline, and find it in the source. Remove what
   you cannot find, and mark the gap.
2. Compare the marks in the text with the table under *Open points*. They must match.
3. Follow each outcome of each decision to a step or an end.
4. In your reply, name the open points that matter most. Do not repeat the document.

## Where the pattern comes from

The sections for an SOP follow the United States Environmental Protection Agency's
[Guidance for Preparing Standard Operating Procedures, EPA QA/G-6](https://www.epa.gov/sites/default/files/2015-06/documents/g6-final.pdf)
(April 2007). It says itself that there is no one correct format. The process document adds
what work across several roles needs: hand-overs, decisions, and exceptions. *Open points* is
this skill's own section.
