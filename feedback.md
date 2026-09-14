# Remaining Pre-Implementation Feedback

The previous feedback is resolved in the updated README. The items below are the few remaining requirements that would reduce implementation risk; none needs to block project scaffolding.

## Medium Priority

### 1. List the exact first-release holiday set

"Bavaria-wide German public holidays" is directionally clear but is still an implementation interpretation. Name the included holidays in the rule dataset documentation and add a date-based test fixture for at least one common and one leap year.

This makes it unambiguous that the first release includes the Bavaria-wide dates such as Epiphany, Corpus Christi, and All Saints' Day, while excluding the municipality-specific Assumption Day and Augsburg Peace Festival. It also gives future maintainers a concrete review baseline when the dataset changes.

Relevant README section: Bavarian Holiday Rules.

### 2. Define merge behavior when leave records overlap

The README correctly de-duplicates *date exclusions* during import, but leave records have optional labels and can be ranges. Define what happens when imported and existing records overlap or represent the same date with different labels.

For example, choose whether import preserves both records while calculations use a de-duplicated date set, merges them into one range, or keeps one record according to a documented precedence rule. The UI should show the user a predictable result without silently discarding labels.

Relevant README sections: Workday countdown, Data, Privacy, and Reliability.

### 3. Specify bilingual language selection and fallback

The README requires German and English UI, but does not say how the user changes language or what happens when the operating-system language is neither German nor English. Define a persisted language setting, its initial default or OS-detection behavior, and the fallback language.

Relevant README section: User Experience Requirements.

### 4. Set retention expectations for automatic local backups

Replace imports create a local backup, but the location, naming, restore workflow, and retention policy are unspecified. A small policy, for example retaining the most recent fixed number of backups in the application-data directory, makes the safety behavior testable and avoids unbounded storage growth.

Relevant README section: Data, Privacy, and Reliability.

## Recommendation

Add decisions for findings 1 and 2 before implementing the holiday and persistence modules. Findings 3 and 4 can be captured as implementation decisions while the application is scaffolded.
